"""One function per report section. Text states only what the data shows."""
from reportlab.platypus import Spacer

from .helpers import NOT_RECORDED, bullets, fields, heading, money, para, table, when

LEVELS = ("HIGH", "MEDIUM", "LOW")
MAX_DETAILED = 100    # accounts described with reasons
MAX_ROWS = 200        # rows in the risk table
MAX_INDICATORS = 40
MAX_CONNECTIVITY = 20
INDICATOR_ORDER = ["MULTIPLE_HIGH_RISK_IN_GROUP", "HIGH_VOLUME_GROUP", "CONCENTRATED_ACTIVITY",
                   "LINKED_TO_MULTIPLE_HIGH_RISK", "HIGH_CONNECTIVITY"]
ANOMALY_NOTE = ("A risk score indicates unusual behaviour found by anomaly detection. "
                "It does not by itself establish that an account or transaction is fraudulent.")


def _label(key):
    spaced = "".join(" " + c.lower() if c.isupper() else c for c in str(key).replace("_", " "))
    return spaced.strip().capitalize()


def _band(score):
    return "HIGH" if score >= 70 else "MEDIUM" if score >= 40 else "LOW"


def key_findings(ctx):
    counts, stats, graph = ctx["counts"], ctx["stats"], ctx["graph"]
    items = [f"{stats['count']} transactions between {stats['accounts']} accounts, "
             f"totalling {money(stats['total'])}.",
             f"Stored risk levels: {counts['HIGH']} HIGH, {counts['MEDIUM']} MEDIUM, "
             f"{counts['LOW']} LOW."]
    if ctx["unscored"]:
        items.append(f"{ctx['unscored']} accounts have no stored risk result.")
    high = [r for r in ctx["ranked"] if r["riskLevel"] == "HIGH"]
    if high:
        names = ", ".join(f"{r['accountId']} ({r['riskScore']:g})" for r in high[:5])
        items.append(f"Highest-scoring HIGH accounts: {names}.")
    else:
        items.append("No account in this dataset is rated HIGH.")
    items.append(f"{len(graph['indicators'])} network indicators were identified for review.")
    return items


def executive_summary(ctx):
    c, data = ctx["clean"], ctx["data"]
    case, complaint = data["case"], data["complaint"]
    return [*heading("1. Executive Summary"), fields(c, [
        ("Case ID", case["caseId"]), ("Case status", case["status"]),
        ("Complaint", f"{complaint['complaintId']}: {complaint.get('title') or NOT_RECORDED}"),
        ("Dataset", data["dataset"]["datasetId"]),
        ("Analysed transactions", ctx["stats"]["count"]),
        ("Analysed accounts", ctx["stats"]["accounts"]),
        ("High-risk accounts", ctx["counts"]["HIGH"]),
        ("Medium-risk accounts", ctx["counts"]["MEDIUM"]),
        ("Low-risk accounts", ctx["counts"]["LOW"]),
    ]), para(c, "Findings", "h2"), *bullets(c, key_findings(ctx))]


def case_and_complaint(ctx):
    c, data = ctx["clean"], ctx["data"]
    case, complaint = data["case"], data["complaint"]
    amount = complaint.get("amount")
    return [*heading("2. Case and Complaint Information"), fields(c, [
        ("Case ID", case["caseId"]), ("Investigation status", case["status"]),
        ("Case created", when(case.get("createdAt"))),
        ("Complaint ID", complaint["complaintId"]),
        ("Complaint title", complaint.get("title")),
        ("Category", complaint.get("category")),
        ("Reported amount", money(amount) if amount is not None else None),
        ("Incident date", when(complaint.get("incidentDate"))),
        ("Reported transaction ID", complaint.get("transactionId")),
        ("Complaint status", complaint.get("status")),
    ]), para(c, "Complaint description (as submitted by the complainant)", "h2"),
        para(c, complaint.get("description"))]


def dataset_information(ctx):
    c, dataset = ctx["clean"], ctx["data"]["dataset"]
    filename = dataset.get("filename")
    if filename:  # never print a server path
        filename = str(filename).replace("\\", "/").rsplit("/", 1)[-1]
    return [*heading("3. Dataset Information"), fields(c, [
        ("Dataset ID", dataset["datasetId"]), ("Original filename", filename),
        ("Upload date", when(dataset.get("uploadedAt"))),
        ("Uploaded by", dataset.get("uploadedBy")),
        ("Transaction records", ctx["stats"]["count"]),
        ("Processing status", dataset.get("status")),
        ("Analysis completed", when(dataset.get("completedAt"))),
    ])]


def transaction_analysis(ctx):
    c, s = ctx["clean"], ctx["stats"]

    def summary(title, rows):
        return [para(c, title, "h2"), table(
            c, ["Account", "Transactions", "Total amount"],
            [(a, n, money(v)) for a, n, v in rows], [233, 100, 150])]

    observations = [
        f"Activity runs from {when(s['first'])} to {when(s['last'])}.",
        f"Accounts that both received and sent money: {s['passThrough']}.",
        f"Sender-receiver pairs with more than one transaction: {s['repeatedPairs']}.",
    ]
    if s["selfTransfers"]:
        observations.append(f"{s['selfTransfers']} transactions have the same sender and receiver.")
    return [*heading("4. Transaction Analysis Summary"), fields(c, [
        ("Total transactions", s["count"]), ("Total amount", money(s["total"])),
        ("Average amount", money(s["average"])), ("Maximum amount", money(s["maximum"])),
        ("Minimum amount", money(s["minimum"])), ("Unique accounts", s["accounts"]),
    ]), para(c, "Activity observations", "h2"), *bullets(c, observations),
        *summary("Outgoing: largest senders (up to 10)", s["senders"]),
        *summary("Incoming: largest receivers (up to 10)", s["receivers"])]


def risk_assessment(ctx):
    c, ranked = ctx["clean"], ctx["ranked"]
    version = sorted({str(r["modelVersion"]) for r in ranked if r.get("modelVersion")})
    story = [*heading("5. AI/ML Risk Assessment"), para(c, ANOMALY_NOTE),
             para(c, "Classification: LOW 0-39, MEDIUM 40-69, HIGH 70-100. "
                     f"Model version: {', '.join(version) or NOT_RECORDED}.", "small")]
    mismatched = [r["accountId"] for r in ranked if _band(r["riskScore"]) != r["riskLevel"]]
    if mismatched:
        story.append(para(c, f"Data check: {len(mismatched)} stored levels do not match their "
                             f"score band (for example {mismatched[0]}). Stored values are shown."))
    story.append(table(c, ["Account", "Score", "Level"],
                       [(r["accountId"], f"{r['riskScore']:g}", r["riskLevel"])
                        for r in ranked[:MAX_ROWS]], [283, 80, 120]))
    if len(ranked) > MAX_ROWS:
        story.append(para(c, f"{len(ranked) - MAX_ROWS} lower-scoring accounts are not listed.",
                          "small"))

    detailed = [r for r in ranked if r["riskLevel"] in ("HIGH", "MEDIUM")]
    if detailed:
        story.append(para(c, "Detection reasons for HIGH and MEDIUM accounts", "h2"))
    for r in detailed[:MAX_DETAILED]:
        story.append(para(c, f"{r['accountId']}  |  {r['riskLevel']}  |  score "
                             f"{r['riskScore']:g}", "label"))
        reasons = r.get("reasons") or []
        reasons = reasons if isinstance(reasons, list) else [reasons]
        story += bullets(c, reasons or ["No detection reasons are stored for this account."])
        features = r.get("indicators")
        if isinstance(features, dict) and features:
            text = "; ".join(f"{_label(k)}: {v}" for k, v in features.items())
            story.append(para(c, f"Behavioural indicators: {text}", "small"))
        story.append(Spacer(1, 5))
    if len(detailed) > MAX_DETAILED:
        story.append(para(c, f"Reasons for {len(detailed) - MAX_DETAILED} further accounts "
                             "are available in DigiTrace.", "small"))
    return story


def relationship_analysis(ctx, draw):
    c, graph, s = ctx["clean"], ctx["graph"], ctx["stats"]
    summary = graph["summary"]
    nodes = sorted(graph["nodes"], key=lambda n: (-n["uniqueConnections"], -n["totalVolume"],
                                                  n["id"]))
    connected = sum(1 for n in nodes if n["uniqueConnections"])
    story = [*heading("6. Account Relationship Analysis"), fields(c, [
        ("Connected accounts", connected),
        ("Connected groups", summary["componentCount"]),
        ("Largest group", f"{summary['largestComponentSize']} accounts"),
        ("Network density", f"{summary['density']:g}"),
    ])]
    drawing, drawn = draw(graph, c)
    story += [para(c, "Network diagram", "h2"), drawing,
              para(c, f"Shows {drawn} of {summary['accountCount']} accounts, chosen by risk level "
                      "and network indicators. Arrows show the direction of money; "
                      "xN means N transactions.", "small"),
              para(c, "Account connectivity (most connected first)", "h2"),
              table(c, ["Account", "Senders", "Receivers", "In", "Out", "Group"],
                    [(n["id"], n["incomingConnections"], n["outgoingConnections"],
                      n["incomingCount"], n["outgoingCount"], n["componentId"])
                     for n in nodes[:MAX_CONNECTIVITY]], [198, 57, 62, 55, 55, 56]),
              para(c, "Largest transaction relationships", "h2"),
              table(c, ["From", "To", "Transactions", "Total amount"],
                    [(a, b, n, money(v)) for a, b, n, v in s["pairs"]], [160, 160, 70, 93]),
              para(c, "Network indicators", "h2"),
              para(c, "These are observations about network structure. They are not risk "
                      "scores and are not proof of fraud.", "small")]
    indicators = sorted(graph["indicators"],   # group findings first, then larger ones
                        key=lambda i: (INDICATOR_ORDER.index(i["type"])
                                       if i["type"] in INDICATOR_ORDER else len(INDICATOR_ORDER),
                                       -len(i["accountIds"])))
    if not indicators:
        story.append(para(c, "No network indicator rule was met for this dataset."))
    for item in indicators[:MAX_INDICATORS]:
        ids = item["accountIds"]
        more = f" and {len(ids) - 15} more" if len(ids) > 15 else ""
        story.append(para(c, item["explanation"], "bullet", bulletText="\u2022"))
        story.append(para(c, f"{_label(item['type'].lower())}. Accounts: "
                             f"{', '.join(ids[:15])}{more}", "small"))
    if len(indicators) > MAX_INDICATORS:
        story.append(para(c, f"{len(indicators) - MAX_INDICATORS} further indicators are "
                             "available in DigiTrace.", "small"))
    return story


def investigation_history(ctx):
    c = ctx["clean"]
    history = ctx["data"]["history"]
    story = [*heading("7. Investigation History")]
    if not history:
        return story + [para(c, "No history entries are recorded for this case.")]
    story.append(para(c, "Oldest first.", "small"))
    for index, entry in enumerate(history):
        latest = "  (latest activity)" if index == len(history) - 1 else ""
        by = entry.get("by") or "Identity withheld"
        story += [para(c, f"{when(entry.get('at'))}  |  {_label(entry['action'].lower())}  |  "
                          f"{by}{latest}", "label"),
                  para(c, entry.get("remark") or "No remark.")]
    return story


def conclusion(ctx):
    c, data = ctx["clean"], ctx["data"]
    s, graph = ctx["stats"], ctx["graph"]
    kinds = {}
    for item in graph["indicators"]:
        name = _label(item["type"].lower())
        kinds[name] = kinds.get(name, 0) + 1
    indicator_text = "; ".join(f"{k} ({v})" for k, v in kinds.items()) or "none"
    observed = [
        f"Transaction pattern: accounts that both received and sent money: {s['passThrough']}; "
        f"sender-receiver pairs with more than one transaction: {s['repeatedPairs']}.",
        f"Risk assessment: {ctx['counts']['HIGH']} HIGH and {ctx['counts']['MEDIUM']} MEDIUM "
        "accounts according to the stored model results.",
        f"Network indicators: {indicator_text}.",
        f"Case status at the time of this report: {data['case']['status']}.",
    ]
    return [*heading("8. Conclusion"), para(c, "Observations", "h2"), *bullets(c, observed),
            para(c, "Confirmed findings", "h2"),
            para(c, "This report does not confirm fraud by any account or person. "
                    "Investigator remarks appear in section 7. " + ANOMALY_NOTE),
            para(c, "An authorised investigator should verify these observations against "
                    "bank records and other evidence before any action is taken.")]
