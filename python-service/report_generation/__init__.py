"""DigiTrace Phase 12: PDF investigation reports (needs graph_analysis, Phase 10)."""
from .generator import ReportDataError, generate_report
from .router import router

__all__ = ["generate_report", "ReportDataError", "router"]
