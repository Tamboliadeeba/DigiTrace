"""Pipeline: records -> graph -> metrics -> Phase 09 risk -> indicators -> view."""
from .builder import GraphDataError, build_graph, to_frame
from .filters import apply_filters
from .indicators import find_indicators
from .metrics import account_metrics, components, network_summary, simple_digraph


def _risk_map(accounts):
    if not isinstance(accounts, list):
        raise GraphDataError("accounts must be a list")
    risk = {}
    for item in accounts:
        if not isinstance(item, dict) or not isinstance(item.get("accountId"), str):
            raise GraphDataError("each account result needs an accountId")
        risk[item["accountId"]] = item
    return risk


def analyse_graph(transactions, accounts, filters=None):
    """accounts = Phase 09 results: [{accountId, riskScore, riskLevel}]."""
    frame = to_frame(transactions)
    risk = _risk_map(accounts)
    graph = build_graph(frame)
    simple = simple_digraph(graph)
    groups = components(simple)
    metrics = account_metrics(graph, frame, simple, groups)

    nodes = {
        a: {"id": a,
            "riskLevel": risk.get(a, {}).get("riskLevel"),   # None = not scored
            "riskScore": risk.get(a, {}).get("riskScore"),
            **m}
        for a, m in metrics.items()
    }
    edges = [
        {"id": key, "source": u, "target": v, "amount": d["amount"],
         "timestamp": d["timestamp"], "_epoch": d["epoch"]}
        for u, v, key, d in graph.edges(keys=True, data=True)
    ]

    view_nodes, view_edges, truncated = apply_filters(nodes, edges, filters or {})
    shown = {n["id"] for n in view_nodes}
    indicators = [i for i in find_indicators(frame, simple, groups, metrics, risk)
                  if shown.intersection(i["accountIds"])]

    return {
        "nodes": view_nodes,
        "edges": [{k: v for k, v in e.items() if k != "_epoch"} for e in view_edges],
        "indicators": indicators,
        "summary": network_summary(frame, simple, groups),
        "meta": {
            "returnedNodes": len(view_nodes),
            "returnedEdges": len(view_edges),
            "truncated": truncated,
            "unscoredAccounts": sum(1 for a in metrics if a not in risk),
        },
    }
