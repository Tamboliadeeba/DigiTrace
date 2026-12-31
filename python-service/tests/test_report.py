import io
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT.parent / "samples")]

from report_generation import ReportDataError, generate_report, router  # noqa: E402
from sample_data import sample_data  # noqa: E402


def read(pdf):
    pages = [p.extract_text() for p in PdfReader(io.BytesIO(pdf)).pages]
    return pages, " ".join(" ".join(pages).split())


def test_sections_and_values():
    pages, text = read(generate_report(sample_data()))
    assert len(pages) > 3
    for title in ["Financial Investigation Report", "1. Executive Summary",
                  "2. Case and Complaint", "3. Dataset Information",
                  "4. Transaction Analysis", "5. AI/ML Risk", "6. Account Relationship",
                  "7. Investigation History", "8. Conclusion"]:
        assert title in text
    for value in ["CASE001", "CMP001", "UPI fraud", "Rs. 50,000.00", "DS001", "test.csv",
                  "Rs. 2,09,500.00", "Rs. 20,950.00", "Rs. 500.00", "ACC_M | HIGH | score 91",
                  "ACC_E | MEDIUM | score 60", "Money split into 3 accounts within 5 minutes",
                  "test-v1", "Outgoing count: 4", "contains 3 accounts rated HIGH",
                  "Requested account statements.", "latest activity",
                  "High-risk accounts 3", "Medium-risk accounts 2", "Low-risk accounts 6",
                  "does not confirm fraud"]:
        assert value in text, value
    assert text.index("Case created |") < text.index("Remark added |")


def test_every_page_has_number_id_and_notice():
    pages, _ = read(generate_report(sample_data()))
    for number, page in enumerate(pages, start=1):
        assert f"Page {number} of {len(pages)}" in page
        assert "RPT-CASE001-TEST" in page and "CONFIDENTIAL" in page


def test_missing_optional_information():
    data = sample_data()
    data["complaint"] = {"complaintId": "CMP001"}
    data["dataset"] = {"datasetId": "DS001", "status": "COMPLETED"}
    data["history"] = []
    data["requestedBy"] = None
    for account in data["accounts"]:
        for key in ("reasons", "modelVersion", "indicators"):
            account.pop(key)
    _, text = read(generate_report(data))
    assert "Not recorded" in text and "No detection reasons are stored" in text
    assert "No history entries" in text and "Identity withheld" in text


@pytest.mark.parametrize("change", [
    lambda d: d.update(accounts=[]),
    lambda d: d.update(transactions=[]),
    lambda d: d["dataset"].update(status="PROCESSING"),
    lambda d: d["case"].update(datasetId="DS999"),
    lambda d: d["case"].update(complaintId="CMP999"),
    lambda d: d.pop("complaint"),
])
def test_missing_mandatory_data_is_refused(change):
    data = sample_data()
    change(data)
    with pytest.raises(ReportDataError):
        generate_report(data)


def test_hostile_and_long_text_and_large_data():
    data = sample_data()
    long_text = "Long remark about the account. " * 66
    data["complaint"]["description"] = '<img src="/etc/passwd"/> <b>& फ्रॉड\n' + long_text * 3
    data["dataset"]["filename"] = "C:\\secret\\uploads\\june.csv"
    data["history"] = [{"action": "REMARK_ADDED", "by": "INV001",
                        "at": "2026-12-29T11:00:00+05:30", "remark": long_text}] * 40
    hub = [f"ACCOUNT_{i:04d}_" + "X" * 50 for i in range(600)]
    data["transactions"] = [
        {"transaction_id": f"T{i}", "from_account": hub[i % 20], "to_account": hub[i % 600],
         "amount": 100 + i, "timestamp": "2026-12-20T10:00:00+05:30"} for i in range(3000)]
    data["accounts"] = [{"accountId": a, "riskScore": 80, "riskLevel": "HIGH",
                         "reasons": [long_text]} for a in hub]
    pages, text = read(generate_report(data))
    assert len(pages) > 20
    assert '<img src="/etc/passwd"/>' in text and "secret" not in text and "june.csv" in text
    assert "could not be displayed" in text and "further accounts" in text


@pytest.mark.parametrize("shape", ["chain", "fan"])
def test_awkward_network_shapes_still_fit(shape):
    data = sample_data()
    pairs = [(f"A{i}", f"A{i + 1}") for i in range(30)] if shape == "chain" \
        else [("HUB", f"A{i}") for i in range(30)]
    data["transactions"] = [{"transaction_id": f"T{i}", "from_account": a, "to_account": b,
                             "amount": 10, "timestamp": "2026-12-20T10:00:00+05:30"}
                            for i, (a, b) in enumerate(pairs)]
    names = {x for pair in pairs for x in pair}
    data["accounts"] = [{"accountId": a, "riskScore": 80, "riskLevel": "HIGH"} for a in names]
    assert generate_report(data).startswith(b"%PDF")


def test_internal_route():
    app = FastAPI()
    app.include_router(router)
    client = TestClient(app)
    ok = client.post("/internal/report", json=sample_data())
    assert ok.status_code == 200 and ok.headers["content-type"] == "application/pdf"
    assert ok.content.startswith(b"%PDF")
    bad = client.post("/internal/report", json={})
    assert bad.status_code == 400 and "error" in bad.json()


def test_diagram_shows_real_links_in_a_large_network():
    from graph_analysis.service import analyse_graph
    from report_generation.chart import choose_accounts
    txns = [{"transaction_id": f"T{i}", "from_account": f"A{i * 7 % 500}",
             "to_account": f"A{i * 13 % 499}", "amount": 10,
             "timestamp": "2026-12-20T10:00:00+05:30"} for i in range(3000)]
    accounts = [{"accountId": f"A{i}", "riskScore": 90 if i % 3 == 0 else 10,
                 "riskLevel": "HIGH" if i % 3 == 0 else "LOW"} for i in range(500)]
    graph = analyse_graph(txns, accounts, {"limit": 3000})
    chosen = set(choose_accounts(graph))
    assert len(chosen) <= 24
    linked = {a for e in graph["edges"] if e["source"] in chosen and e["target"] in chosen
              and e["source"] != e["target"] for a in (e["source"], e["target"])}
    assert chosen == linked
