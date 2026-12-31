"""Internal analysis service. Start with: python -m app.main"""
from fastapi import FastAPI

from app.config import load_settings
from app.routes.analysis import router


def create_app(settings=None):
    # No public documentation pages: only the Node backend calls this service.
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings or load_settings()
    app.include_router(router)

    @app.get("/health")
    def health():
        return {"status": "running"}

    return app


if __name__ == "__main__":
    import uvicorn

    config = load_settings()
    uvicorn.run(create_app(config), host=config.host, port=config.port)
