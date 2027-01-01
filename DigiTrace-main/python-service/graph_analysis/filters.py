"""Read-only view filters. Metrics and indicators always use the full dataset."""

DEFAULT_EDGE_LIMIT = 5000


class AccountNotFound(LookupError):
    pass


def _neighbourhood(edges, start, depth, direction):
    """Breadth-first search; returns (nodes, edges walked)."""
    forward, backward = {}, {}
    for e in edges:
        forward.setdefault(e["source"], []).append(e)
        backward.setdefault(e["target"], []).append(e)

    seen, frontier, walked = {start}, [start], {}
    for _ in range(depth):
        nxt = []
        for node in frontier:
            steps = []
            if direction in ("out", "both"):
                steps += [(e, e["target"]) for e in forward.get(node, [])]
            if direction in ("in", "both"):
                steps += [(e, e["source"]) for e in backward.get(node, [])]
            for edge, other in steps:
                walked[edge["id"]] = edge
                if other not in seen:
                    seen.add(other)
                    nxt.append(other)
        frontier = nxt
    return seen, list(walked.values())


def apply_filters(nodes, edges, filters):
    """nodes: {id: node}. edges: list sorted oldest first."""
    account = filters.get("accountId")
    levels = set(filters.get("risk") or [])
    low, high = filters.get("minAmount"), filters.get("maxAmount")
    limit = filters.get("limit") or DEFAULT_EDGE_LIMIT

    if account is not None and account not in nodes:
        raise AccountNotFound(account)

    kept = [e for e in edges
            if (low is None or e["amount"] >= low) and (high is None or e["amount"] <= high)]
    visible = set(nodes)
    if low is not None or high is not None:
        visible = {e["source"] for e in kept} | {e["target"] for e in kept}

    if account is not None:
        visible, kept = _neighbourhood(
            kept, account, filters.get("depth") or 1, filters.get("direction") or "both")
    if levels:
        visible = {a for a in visible if nodes[a]["riskLevel"] in levels}
    if account is not None:
        visible.add(account)  # the selected account is always shown

    kept = [e for e in kept if e["source"] in visible and e["target"] in visible]
    kept.sort(key=lambda e: (e["_epoch"], e["id"]))

    truncated = len(kept) > limit
    if truncated:  # keep the most recent transactions
        kept = kept[-limit:]
        visible = {e["source"] for e in kept} | {e["target"] for e in kept}
        if account is not None:
            visible.add(account)

    return [nodes[a] for a in sorted(visible)], kept, truncated
