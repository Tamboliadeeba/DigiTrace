"""Writes a clearly labelled TEST report. Usage: python make_sample_report.py
Needs graph_analysis (Phase 10) next to report_generation in python-service/."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "python-service"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from report_generation import generate_report  # noqa: E402
from sample_data import sample_data  # noqa: E402

out = Path(__file__).with_name("SAMPLE_TEST_report.pdf")
out.write_bytes(generate_report(sample_data(), test_label="SAMPLE - TEST DATA ONLY"))
print(out)
