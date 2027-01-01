from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from app.services.request_handler import analyze, authorized

router = APIRouter()


def error(status, message):
    return JSONResponse({"error": message}, status_code=status)


@router.post("/internal/analyze")
async def analyze_route(request: Request):
    settings = request.app.state.settings
    # Checked before the body is read.
    if not authorized(request.headers.get("x-internal-secret"), settings.secret):
        return error(401, "Not allowed.")
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > settings.max_body_bytes:
            return error(413, "The request is too large.")
    status, result = await run_in_threadpool(analyze, bytes(body), request.app.state.model)
    return JSONResponse(result, status_code=status)
