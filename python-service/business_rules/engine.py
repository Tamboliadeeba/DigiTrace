import json
from pathlib import Path
import networkx as nx
import pandas as pd

DEFAULT_RULES = json.loads(Path(__file__).with_name("rules.json").read_text())
ORDER = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
POINTS = {"LOW": 5, "MEDIUM": 10, "HIGH": 20, "CRITICAL": 30}
COLUMNS = ["transaction_id", "from_account", "to_account", "amount", "timestamp"]


def clean(transactions):
    df = pd.DataFrame(transactions).reindex(columns=COLUMNS)
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce")
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce", utc=True, format="ISO8601")
    valid = df.dropna()
    valid = valid[(valid.amount > 0) & (valid.amount != float("inf"))].drop_duplicates("transaction_id")
    return valid.sort_values("timestamp"), len(df) - len(valid)


def hit(rows, **observed):
    return {"transactionIds": [str(i) for i in rows.transaction_id][:100], "observed": observed}


# Each rule returns a hit or None. t = this account's transactions, oldest first.
def amount(acc, t, p, ctx):
    baseline = t.amount.expanding().median().shift()
    mask = (t.amount.expanding().count() > p["minHistory"]) & (t.amount >= p["minAmount"]) & (t.amount > p["multiplier"] * baseline)
    if mask.any():
        return hit(t[mask], largestAmount=float(t[mask].amount.max()))


def frequency(acc, t, p, ctx):
    window = pd.Timedelta(minutes=p["windowMinutes"])
    for end in t.timestamp:
        burst = t[(t.timestamp > end - window) & (t.timestamp <= end)]
        if len(burst) < p["minCount"]:
            continue
        prior = t[t.timestamp <= end - window]
        if len(prior):
            windows = max((end - window - prior.timestamp.iloc[0]) / window, 1)
            if len(burst) < p["factor"] * len(prior) / windows:
                continue
        return hit(burst, count=len(burst), windowMinutes=p["windowMinutes"])


def distribution(acc, t, p, ctx):
    window = pd.Timedelta(minutes=p["windowMinutes"])
    outgoing = t[(t.from_account == acc) & (t.to_account != acc)]
    for r in t[(t.to_account == acc) & (t.from_account != acc)].itertuples():
        out = outgoing[(outgoing.timestamp > r.timestamp) & (outgoing.timestamp <= r.timestamp + window)]
        if out.to_account.nunique() >= p["minDestinations"] and out.amount.sum() >= p["minShare"] * r.amount:
            found = hit(out, received=float(r.amount), sent=float(out.amount.sum()), destinations=int(out.to_account.nunique()))
            found["transactionIds"].insert(0, str(r.transaction_id))
            return found


def network(acc, t, p, ctx):
    group = ctx["components"].get(acc, set())
    if len(group) >= p["minAccounts"]:
        inside = t[t.from_account.isin(group) & t.to_account.isin(group)]
        return hit(inside, connectedAccounts=len(group))


def pass_through(acc, t, p, ctx):
    inn = t[(t.to_account == acc) & (t.from_account != acc)]
    out = t[(t.from_account == acc) & (t.to_account != acc)]
    if min(len(inn), len(out)) < p["minEachSide"] or inn.amount.sum() < p["minInflow"]:
        return None
    ratio = min(inn.amount.sum(), out.amount.sum()) / max(inn.amount.sum(), out.amount.sum())
    if ratio >= p["minRatio"]:
        return hit(t, totalIn=float(inn.amount.sum()), totalOut=float(out.amount.sum()))


def dormant(acc, t, p, ctx):
    for start in t[t.timestamp.diff() >= pd.Timedelta(days=p["dormantDays"])].timestamp:
        burst = t[(t.timestamp >= start) & (t.timestamp < start + pd.Timedelta(hours=p["windowHours"]))]
        if len(burst) >= p["minCount"] and burst.amount.sum() >= p["minAmount"]:
            return hit(burst, count=len(burst), total=float(burst.amount.sum()))


CHECKS = {"BR001": amount, "BR002": frequency, "BR003": distribution,
          "BR004": network, "BR005": pass_through, "BR006": dormant}


def level(score):
    return "HIGH" if score >= 70 else "MEDIUM" if score >= 40 else "LOW"


def assess(ml_score, triggered):
    """Strongest rule per group counts once. One group alone cannot raise a score to HIGH,
    except a HIGH or CRITICAL money-forwarding match."""
    groups = {}
    for r in triggered:
        groups[r["group"]] = max(groups.get(r["group"], 0), POINTS[r["severity"]])
    combined = None
    if ml_score is not None:
        combined = min(100, ml_score + min(40, sum(groups.values())))
        forward = next((r for r in triggered if r["group"] == "flow" and POINTS[r["severity"]] >= POINTS["HIGH"]), None)
        if forward:
            # High starts at 70; each further matched rule is extra evidence.
            combined = max(combined, min(100, 70 + 5 * (len(triggered) - 1)))
            seen = forward.get("observed", {})
            note = " This strong money-forwarding pattern places the account in High risk."
            if "destinations" in seen:
                note = f" Received INR {seen['received']:,.0f}, then sent INR {seen['sent']:,.0f} to {seen['destinations']} accounts." + note
            triggered = [{**r, "explanation": r["explanation"] + note} if r is forward else r for r in triggered]
        elif len(groups) < 2 and ml_score < 70:
            combined = min(combined, 69)
    return {
        "triggeredCount": len(triggered),
        "highestSeverity": max((r["severity"] for r in triggered), key=ORDER.index, default=None),
        "combinedScore": combined,
        "combinedLevel": None if combined is None else level(combined),
        "triggered": triggered,
    }


def enrich(payload, ml_response):
    """Adds ruleAssessment to each account. ML fields are left unchanged."""
    rules = payload.get("rules")
    rules = DEFAULT_RULES if rules is None else rules
    df, skipped = clean(payload.get("transactions", []))
    graph = nx.DiGraph(list(zip(df.from_account, df.to_account)))
    ctx = {"components": {a: c for c in nx.strongly_connected_components(graph) for a in c}}
    rows = {}
    for column in ("from_account", "to_account"):
        for acc, index in df.groupby(column).indices.items():
            rows.setdefault(acc, set()).update(index)

    errors, failed, accounts = [], set(), []
    for account in ml_response.get("accounts", []):
        acc = account["accountId"]
        t = df.iloc[sorted(rows.get(acc, []))]
        triggered = []
        for rule in rules:
            rule_id = rule.get("ruleId")
            if not rule.get("enabled") or rule_id in failed:
                continue
            try:
                found = CHECKS[rule_id](acc, t, rule["params"], ctx) if len(t) else None
                if found:
                    triggered.append({**{k: rule[k] for k in ("ruleId", "name", "group", "severity", "explanation")}, **found})
            except Exception as exc:
                failed.add(rule_id)
                errors.append({"ruleId": rule_id, "error": type(exc).__name__})
        accounts.append({**account, "ruleAssessment": assess(account.get("riskScore"), triggered)})
    return {**ml_response, "accounts": accounts, "ruleErrors": errors, "skippedRows": skipped}
