import io
import sys
from pathlib import Path

import pytest
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT.parent / "samples")]

from report_generation import ReportDataError, generate_report  # noqa: E402
from sample_data import sample_data  # noqa: E402


def read(data):
    pages = PdfReader(io.BytesIO(generate_report(data))).pages
    return len(pages), " ".join(" ".join(p.extract_text() for p in pages).split())


def test_sections_and_values():
    count, text = read(sample_data())
    assert count <= 2
    for value in ["Report Information", "Complaint Details", "Suspect Account", "Reason for Suspicion",
                  "Money Trail", "CASE001", "CMP001", "ACC_M", "91 / 100", "Rs. 50,000.00",
                  "does not constitute proof of fraud"]:
        assert value in text, value


def test_missing_information():
    data = sample_data()
    data["suspect"] = {"account": None, "riskScore": None, "riskLevel": None}
    data["trail"] = []
    _, text = read(data)
    assert "Not Scored" in text and "No transfers are available" in text


def test_largest_trail_fits_two_pages():
    data = sample_data()
    stage = data["trail"][0]
    data["trail"] = [{**stage, "rows": stage["rows"] * 6, "more": 3} for _ in range(3)]
    assert read(data)[0] <= 2


def test_invalid_data():
    with pytest.raises(ReportDataError):
        generate_report({})
