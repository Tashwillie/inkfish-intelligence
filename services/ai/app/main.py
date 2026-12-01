"""HTTP entry point. The service returns drafts; it never writes compliance status."""

import os

from fastapi import FastAPI
from pydantic import BaseModel

from app.draft import SourceRecord, stub_draft
from app.gateway import create_gateway
from app.prompts import PROMPT_VERSION, load_system_prompt
from app.validators import validate_draft


class HealthResponse(BaseModel):
    status: str
    service: str
    provider: str
    prompt_version: str


class DraftRecord(BaseModel):
    id: str
    text: str


class DraftRequest(BaseModel):
    records: list[DraftRecord]
    other_child_tokens: list[str] = []


class DraftResponse(BaseModel):
    text: str
    cited_record_ids: list[str]
    prompt_version: str
    model_id: str
    dropped_sentences: int
    status: str


def create_app() -> FastAPI:
    gateway = create_gateway(
        provider=os.environ.get("AI_PROVIDER", "stub"),
        region=os.environ.get("BEDROCK_REGION", "eu-west-2"),
        model_id=os.environ.get("BEDROCK_MODEL_ID", ""),
    )
    app = FastAPI(title="Inkfish Intelligence AI", version="0.0.1")

    @app.get("/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            service="ai",
            provider=gateway.provider_name,
            prompt_version=PROMPT_VERSION,
        )

    @app.post("/drafts", response_model=DraftResponse)
    def drafts(body: DraftRequest) -> DraftResponse:
        # The gateway is constructed so a non-UK provider fails at startup.
        _ = load_system_prompt(PROMPT_VERSION)
        sources = [SourceRecord(id=record.id, text=record.text) for record in body.records]
        stubbed = stub_draft(sources, PROMPT_VERSION)
        draft = validate_draft(
            stubbed.text,
            sources,
            body.other_child_tokens,
            PROMPT_VERSION,
            stubbed.model_id,
        )
        return DraftResponse(
            text=draft.text,
            cited_record_ids=list(draft.cited_record_ids),
            prompt_version=draft.prompt_version,
            model_id=draft.model_id,
            dropped_sentences=draft.dropped_sentences,
            status="draft",
        )

    return app


app = create_app()
