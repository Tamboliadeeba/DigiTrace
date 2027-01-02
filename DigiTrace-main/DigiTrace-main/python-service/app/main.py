"""Internal analysis service. Start with: python -m app.main"""
import subprocess
import sys
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.config import load_settings
from app.ml import model
from app.routes.analysis import router
from app.routes.rules import router as rules_router
from app.services.request_handler import authorized
from graph_analysis.router import router as graph_router
from report_generation.router import router as report_router


def create_app(settings=None):
    # No public documentation pages: only the Node backend calls this service.
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings or load_settings()
    # Loaded once at startup. Restart after training a new model.
    settings = app.state.settings
    app.state.model = model.load(settings.model_dir, settings.model_version) if settings.model_dir else None
    app.include_router(router)
    app.include_router(rules_router)
    app.include_router(graph_router)
    app.include_router(report_router)

    # Every internal route needs the shared secret.
    @app.middleware("http")
    async def require_secret(request: Request, call_next):
        if request.url.path.startswith("/internal/") and not authorized(
                request.headers.get("x-internal-secret"), app.state.settings.secret):
            return JSONResponse({"error": "Not allowed."}, status_code=401)
        return await call_next(request)

    @app.get("/health")
    def health():
        return {"status": "running"}

    return app


if __name__ == "__main__":
    import uvicorn

    config = load_settings()
    # First run: train a demo model on made-up data so that accounts get scores.
    if not any(Path(config.model_dir).glob("*.joblib")):
        subprocess.run([sys.executable, "-m", "app.ml.train", "--version", "v1", "--synthetic"],
                       check=True, cwd=Path(__file__).resolve().parents[1])
    uvicorn.run(create_app(config), host=config.host, port=config.port)
