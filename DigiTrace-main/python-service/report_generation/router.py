"""Internal FastAPI route. Called by the Node backend only."""
import logging

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from .generator import ReportDataError, generate_report

router = APIRouter()
log = logging.getLogger("digitrace.report")


@router.post("/internal/report")
async def internal_report(request: Request):
    try:
        data = await request.json()
    except ValueError:
        return JSONResponse({"error": "Body must be valid JSON"}, status_code=400)
    try:
        pdf = await run_in_threadpool(generate_report, data)
    except ReportDataError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    except Exception:
        log.exception("Report generation failed")
        return JSONResponse({"error": "Report generation failed"}, status_code=500)
    return Response(pdf, media_type="application/pdf")
