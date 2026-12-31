"""Minimal FastAPI app used only by the end-to-end test.
Needs graph_analysis (Phase 10) next to report_generation."""
import sys
from pathlib import Path

from fastapi import FastAPI

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "python-service"))
from report_generation import router  # noqa: E402

app = FastAPI()
app.include_router(router)
