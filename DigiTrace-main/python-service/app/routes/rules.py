"""Business fraud rules, run after the model. Called by the Node backend only."""
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from business_rules.engine import enrich

router = APIRouter()


@router.post("/internal/rules")
async def rules_route(request: Request):
    try:
        data = await request.json()
        result = await run_in_threadpool(
            enrich, {"transactions": data["transactions"], "rules": data.get("rules")}, {"accounts": data["accounts"]})
    except (ValueError, KeyError, TypeError):
        return JSONResponse({"error": "Invalid rules request"}, status_code=400)
    return result
