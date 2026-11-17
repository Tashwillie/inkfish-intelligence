"""HTTP entry point. The service returns drafts; it never writes compliance status."""

import os

from fastapi import FastAPI
from pydantic import BaseModel

from app.gateway import create_gateway


class HealthResponse(BaseModel):
    status: str
    service: str
    provider: str


def create_app() -> FastAPI:
    gateway = create_gateway(
        provider=os.environ.get("AI_PROVIDER", "stub"),
        region=os.environ.get("BEDROCK_REGION", "eu-west-2"),
        model_id=os.environ.get("BEDROCK_MODEL_ID", ""),
    )
    app = FastAPI(title="Inkfish Intelligence AI", version="0.0.1")

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(status="ok", service="ai", provider=gateway.provider_name)

    return app


app = create_app()
