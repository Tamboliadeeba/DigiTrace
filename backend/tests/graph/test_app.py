"""Minimal FastAPI app used only by the end-to-end test."""
import sys
from pathlib import Path

from fastapi import FastAPI

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "python-service"))
from graph_analysis import router  # noqa: E402

app = FastAPI()
app.include_router(router)
