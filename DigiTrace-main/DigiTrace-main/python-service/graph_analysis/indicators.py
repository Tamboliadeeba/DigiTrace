"""Transparent network observations for investigator review.

These are NOT risk scores and NOT evidence of fraud on their own. Each one
states its rule, its numbers and the accounts involved. Account risk comes
only from Phase 09 and is never changed here.
"""
import numpy as np

HIGH_RISK_PER_GROUP = 2        # HIGH accounts needed inside one connected group
MIN_CONNECTIONS = 5            # floor for "unusually high" connectivity
CONNECTIVITY_PERCENTILE = 95   # and at or above this percentile of the dataset
ACCOUNT_AMOUNT_SHARE = 0.25    # one account touches >= 25% of all money moved
MIN_ACCOUNTS_FOR_SHARE = 5     # shares are meaningless in tiny datasets
GROUP_AMOUNT_SHARE = 0.50      # one group holds >= 50% of all money moved
MIN_GROUPS_FOR_SHARE = 3
HIGH_RISK_NEIGHBOURS = 2       # direct links to this many HIGH accounts


def _indicator(kind, explanation, accounts, evidence, component_id=None):
    return {
        "type": kind,
        "explanation": explanation,
        "accountIds": sorted(accounts),
        "evidence": evidence,
        "componentId": component_id,
    }


def find_indicators(frame, simple, groups, metrics, risk):
    found = []
    total = float(frame["amount"].sum())
    high = {a for a in metrics if risk.get(a, {}).get("riskLevel") == "HIGH"}

    group_of = {a: cid for cid, members in groups.items() for a in members}
    group_amount = dict.fromkeys(groups, 0.0)
    for source, amount in zip(frame["from_account"], frame["amount"]):
        group_amount[group_of[source]] += amount

    for cid, members in groups.items():
        flagged = high.intersection(members)
        if len(flagged) >= HIGH_RISK_PER_GROUP:
            found.append(_indicator(
                "MULTIPLE_HIGH_RISK_IN_GROUP",
                f"Connected group {cid} of {len(members)} accounts contains "
                f"{len(flagged)} accounts rated HIGH.",
                flagged, {"groupSize": len(members), "highRiskCount": len(flagged)}, cid))

        share = group_amount[cid] / total if total else 0.0
        if (len(groups) >= MIN_GROUPS_FOR_SHARE and len(members) > 1
                and share >= GROUP_AMOUNT_SHARE):
            found.append(_indicator(
                "HIGH_VOLUME_GROUP",
                f"Connected group {cid} carries {share:.0%} of the money moved in this dataset.",
                members, {"amount": round(group_amount[cid], 2), "share": round(share, 4)}, cid))

    counts = np.array([m["uniqueConnections"] for m in metrics.values()])
    threshold = max(MIN_CONNECTIONS, float(np.percentile(counts, CONNECTIVITY_PERCENTILE)))

    # A self-transfer is in both totalIn and totalOut; count it only once.
    loops = frame[frame["from_account"] == frame["to_account"]]
    own = loops.groupby("from_account")["amount"].sum().to_dict()

    for account in sorted(metrics):
        m = metrics[account]
        cid = m["componentId"]
        if m["uniqueConnections"] >= threshold:
            found.append(_indicator(
                "HIGH_CONNECTIVITY",
                f"{account} is directly linked to {m['uniqueConnections']} accounts "
                f"(dataset threshold: {threshold:g}).",
                [account], {"uniqueConnections": m["uniqueConnections"],
                            "threshold": threshold}, cid))

        share = (m["totalVolume"] - own.get(account, 0.0)) / total if total else 0.0
        if len(metrics) >= MIN_ACCOUNTS_FOR_SHARE and share >= ACCOUNT_AMOUNT_SHARE:
            found.append(_indicator(
                "CONCENTRATED_ACTIVITY",
                f"{account} is sender or receiver of {share:.0%} of the money moved.",
                [account], {"share": round(share, 4)}, cid))

        linked = high.intersection(set(simple.predecessors(account))
                                   | set(simple.successors(account)))
        if len(linked) >= HIGH_RISK_NEIGHBOURS:
            found.append(_indicator(
                "LINKED_TO_MULTIPLE_HIGH_RISK",
                f"{account} transacts directly with {len(linked)} accounts rated HIGH.",
                [account, *linked], {"account": account,
                                     "highRiskNeighbours": sorted(linked)}, cid))
    return found
