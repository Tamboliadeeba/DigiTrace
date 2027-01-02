"""Account-level and network-level metrics, all derived from real transactions."""
import networkx as nx

# Betweenness is O(nodes * edges); skip it for large networks.
BETWEENNESS_MAX_NODES = 1000


def simple_digraph(graph):
    """Unique directed links only; self-transfers are not a 'connection'."""
    simple = nx.DiGraph()
    simple.add_nodes_from(graph.nodes)
    simple.add_edges_from((u, v) for u, v in graph.edges() if u != v)
    return simple


def components(simple):
    """Weakly connected groups, largest first, with stable IDs C1, C2, ..."""
    groups = [sorted(c) for c in nx.weakly_connected_components(simple)]
    groups.sort(key=lambda g: (-len(g), g[0]))
    return {f"C{i}": g for i, g in enumerate(groups, start=1)}


def account_metrics(graph, frame, simple, groups):
    incoming = frame.groupby("to_account")["amount"].agg(["count", "sum"]).to_dict("index")
    outgoing = frame.groupby("from_account")["amount"].agg(["count", "sum"]).to_dict("index")
    group_of = {account: cid for cid, members in groups.items() for account in members}

    total_nodes = simple.number_of_nodes()
    betweenness = (nx.betweenness_centrality(simple)
                   if total_nodes <= BETWEENNESS_MAX_NODES else {})

    result = {}
    empty = {"count": 0, "sum": 0.0}
    for account in graph.nodes:
        into, out = incoming.get(account, empty), outgoing.get(account, empty)
        senders, receivers = set(simple.predecessors(account)), set(simple.successors(account))
        counterparties = senders | receivers
        cid = group_of[account]
        result[account] = {
            "incomingConnections": len(senders),
            "outgoingConnections": len(receivers),
            "totalDegree": len(senders) + len(receivers),
            "uniqueConnections": len(counterparties),
            "incomingCount": int(into["count"]),
            "outgoingCount": int(out["count"]),
            "totalIn": round(float(into["sum"]), 2),
            "totalOut": round(float(out["sum"]), 2),
            "totalVolume": round(float(into["sum"] + out["sum"]), 2),
            "degreeCentrality": round(len(counterparties) / (total_nodes - 1), 4)
            if total_nodes > 1 else 0.0,
            "betweennessCentrality": round(betweenness[account], 4) if betweenness else None,
            "componentId": cid,
            "componentSize": len(groups[cid]),
        }
    return result


def network_summary(frame, simple, groups):
    return {
        "accountCount": simple.number_of_nodes(),
        "transactionCount": int(len(frame)),
        "totalAmount": round(float(frame["amount"].sum()), 2),
        "density": round(nx.density(simple), 6),
        "componentCount": len(groups),
        "largestComponentSize": max((len(g) for g in groups.values()), default=0),
    }
