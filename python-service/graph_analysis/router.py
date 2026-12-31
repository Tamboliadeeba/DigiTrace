"""Internal FastAPI route. Called by the Node backend only."""
import logging

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from .builder import GraphDataError
from .filters import AccountNotFound
from .service import analyse_graph

router = APIRouter()
log = logging.getLogger("digitrace.graph")


def _error(status, message, code=None):
    body = {"error": message}
    if code:
        body["code"] = code
    return JSONResponse(body, status_code=status)


@router.post("/internal/graph")
async def internal_graph(request: Request):
    try:
        body = await request.json()
    except ValueError:
        return _error(400, "Body must be valid JSON")
    if not isinstance(body, dict):
        return _error(400, "Body must be a JSON object")
    try:
        return await run_in_threadpool(
            analyse_graph, body.get("transactions"), body.get("accounts"), body.get("filters"))
    except GraphDataError as exc:
        return _error(400, str(exc))
    except AccountNotFound:
        return _error(404, "Account not found in this dataset", "ACCOUNT_NOT_FOUND")
    except Exception:
        log.exception("Graph generation failed for dataset %s", body.get("datasetId"))
        return _error(500, "Graph analysis failed")
