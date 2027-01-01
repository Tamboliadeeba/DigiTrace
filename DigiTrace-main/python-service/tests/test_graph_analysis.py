import copy
import csv
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from graph_analysis import analyse_graph, router  # noqa: E402
from graph_analysis.builder import GraphDataError, build_graph, to_frame  # noqa: E402
from graph_analysis.filters import AccountNotFound  # noqa: E402


def txn(i, a, b, amount, minute=0):
    return {"transaction_id": i, "from_account": a, "to_account": b, "amount": amount,
            "timestamp": f"2026-12-20T10:{minute:02d}:00+05:30"}


def load_sample():
    path = ROOT.parent / "samples" / "phase10_sample.csv"
    with open(path, newline="") as handle:
        return [{**r, "amount": float(r["amount"])} for r in csv.DictReader(handle)]


TXNS = load_sample()
RISK = [{"accountId": a, "riskScore": s, "riskLevel": lvl} for a, s, lvl in [
    ("ACC_M", 91, "HIGH"), ("ACC_B", 78, "HIGH"), ("ACC_C", 75, "HIGH"),
    ("ACC_D", 50, "MEDIUM"), ("ACC_E", 60, "MEDIUM"), ("ACC_V1", 10, "LOW"),
    ("ACC_V2", 10, "LOW"), ("ACC_X", 5, "LOW"), ("ACC_Y", 5, "LOW"),
    ("ACC_P", 5, "LOW"), ("ACC_Q", 5, "LOW")]]


def run(filters=None, txns=TXNS, risk=RISK):
    return analyse_graph(txns, risk, filters)


def node(result, account):
    return next(n for n in result["nodes"] if n["id"] == account)


def ids(items):
    return {i["id"] for i in items}


def test_direction_nodes_and_edges():
    result = run()
    assert len(result["nodes"]) == 11 and len(result["edges"]) == 10
    edge = result["edges"][0]
    assert (edge["id"], edge["source"], edge["target"]) == ("TXN001", "ACC_V1", "ACC_M")
    assert edge["amount"] == 50000 and edge["timestamp"] == "2026-12-20T10:00:00+05:30"
    assert ids(result["edges"]) == {t["transaction_id"] for t in TXNS}


def test_repeated_transactions_are_kept_separately():
    graph = build_graph(to_frame(TXNS))
    assert set(graph["ACC_M"]["ACC_B"]) == {"TXN003", "TXN004"}
    assert not graph.has_edge("ACC_B", "ACC_M")


def test_account_metrics():
    m = node(run(), "ACC_M")
    assert (m["incomingConnections"], m["outgoingConnections"], m["totalDegree"]) == (2, 3, 5)
    assert m["uniqueConnections"] == 5
    assert (m["incomingCount"], m["outgoingCount"]) == (2, 4)
    assert (m["totalIn"], m["totalOut"], m["totalVolume"]) == (80000, 78000, 158000)
    assert m["degreeCentrality"] == 0.5 and m["betweennessCentrality"] > 0


def test_components_and_density():
    result = run()
    summary = result["summary"]
    assert summary["componentCount"] == 3 and summary["largestComponentSize"] == 7
    assert summary["density"] == round(9 / 110, 6)
    assert node(result, "ACC_X")["componentSize"] == 2


def test_risk_comes_from_phase_09_and_missing_is_not_invented():
    result = run(risk=RISK[:1])
    assert node(result, "ACC_M")["riskScore"] == 91
    assert node(result, "ACC_B")["riskLevel"] is None
    assert result["meta"]["unscoredAccounts"] == 10


def test_indicators():
    found = run()["indicators"]
    by_type = {}
    for item in found:
        by_type.setdefault(item["type"], []).append(item)
        assert item["explanation"] and item["accountIds"] and "score" not in item
    assert by_type["MULTIPLE_HIGH_RISK_IN_GROUP"][0]["accountIds"] == ["ACC_B", "ACC_C", "ACC_M"]
    assert by_type["HIGH_CONNECTIVITY"][0]["accountIds"] == ["ACC_M"]
    assert any(i["accountIds"] == ["ACC_M"] for i in by_type["CONCENTRATED_ACTIVITY"])
    assert by_type["HIGH_VOLUME_GROUP"][0]["componentId"] == "C1"
    linked = {i["evidence"]["account"] for i in by_type["LINKED_TO_MULTIPLE_HIGH_RISK"]}
    assert linked == {"ACC_M", "ACC_E"}


def test_connectivity_alone_does_not_change_risk():
    star = [txn(f"T{i}", "HUB", f"N{i}", 100) for i in range(8)]
    result = run(txns=star, risk=[{"accountId": "HUB", "riskScore": 3, "riskLevel": "LOW"}])
    assert node(result, "HUB")["riskLevel"] == "LOW"


def test_neighbourhood_direction_and_depth():
    out1 = run({"accountId": "ACC_M", "direction": "out"})
    assert ids(out1["nodes"]) == {"ACC_M", "ACC_B", "ACC_C", "ACC_D"}
    into = run({"accountId": "ACC_M", "direction": "in"})
    assert ids(into["edges"]) == {"TXN001", "TXN002"}
    out2 = run({"accountId": "ACC_M", "direction": "out", "depth": 2})
    assert "ACC_E" in ids(out2["nodes"]) and "ACC_V1" not in ids(out2["nodes"])


def test_amount_and_risk_filters_keep_full_metrics():
    result = run({"minAmount": 25000, "maxAmount": 30000})
    assert ids(result["edges"]) == {"TXN002", "TXN005", "TXN007"}
    assert node(result, "ACC_M")["totalOut"] == 78000
    high = run({"risk": ["HIGH"]})
    assert ids(high["nodes"]) == {"ACC_M", "ACC_B", "ACC_C"}
    assert ids(high["edges"]) == {"TXN003", "TXN004", "TXN005"}


def test_limit_reports_truncation():
    result = run({"limit": 3})
    assert ids(result["edges"]) == {"TXN008", "TXN009", "TXN010"}
    assert result["meta"]["truncated"] is True
    assert result["summary"]["transactionCount"] == 10


def test_unknown_account():
    with pytest.raises(AccountNotFound):
        run({"accountId": "NOPE"})


def test_input_is_not_modified():
    before = copy.deepcopy(TXNS)
    run({"minAmount": 1000})
    assert TXNS == before


def test_self_transfer_is_not_a_connection():
    result = run(txns=[txn("S1", "A", "A", 10)], risk=[])
    assert node(result, "A")["uniqueConnections"] == 0 and len(result["edges"]) == 1


@pytest.mark.parametrize("bad", [
    [], None,
    [txn("T1", "A", "B", -1)],
    [txn("T1", "A", "B", "10")],
    [txn("T1", "", "B", 10)],
    [txn("T1", "A", "B", 10), txn("T1", "B", "C", 10)],
    [{**txn("T1", "A", "B", 10), "timestamp": "2026-12-20T10:00:00"}],
])
def test_bad_data_is_rejected(bad):
    with pytest.raises(GraphDataError):
        analyse_graph(bad, [])


def test_internal_route():
    app = FastAPI()
    app.include_router(router)
    client = TestClient(app)
    ok = client.post("/internal/graph", json={"transactions": TXNS, "accounts": RISK})
    assert ok.status_code == 200 and len(ok.json()["edges"]) == 10
    bad = client.post("/internal/graph", json={"transactions": [], "accounts": []})
    assert bad.status_code == 400 and "error" in bad.json()
    assert client.post("/internal/graph", content=b"{x").status_code == 400
