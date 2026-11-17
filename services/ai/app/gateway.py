"""Model gateway. Local and CI use the stub. Bedrock stays in eu-west-2 (DECISION-14)."""

from dataclasses import dataclass


class GatewayError(ValueError):
    """The requested provider cannot be used."""


@dataclass(frozen=True)
class ModelGateway:
    provider_name: str
    region: str


def create_gateway(provider: str, region: str, model_id: str) -> ModelGateway:
    name = provider.strip() or "stub"
    if name == "stub":
        return ModelGateway(provider_name="stub", region=region)
    if name != "bedrock":
        raise GatewayError(f"Unknown AI provider: {name}")
    if region != "eu-west-2":
        raise GatewayError("Bedrock calls must stay in eu-west-2")
    if not model_id:
        raise GatewayError("BEDROCK_MODEL_ID is required for the bedrock provider")
    # DECISION-14: do not call Bedrock until in-region access is confirmed.
    raise GatewayError("Bedrock provider is not enabled in this build")
