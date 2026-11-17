import pytest

from app.gateway import GatewayError, create_gateway


def test_stub_is_the_local_provider() -> None:
    gateway = create_gateway(provider="stub", region="eu-west-2", model_id="")
    assert gateway.provider_name == "stub"


def test_bedrock_outside_london_is_rejected() -> None:
    with pytest.raises(GatewayError, match="eu-west-2"):
        create_gateway(provider="bedrock", region="us-east-1", model_id="anthropic.claude")


def test_bedrock_is_not_enabled_yet() -> None:
    with pytest.raises(GatewayError, match="not enabled"):
        create_gateway(
            provider="bedrock",
            region="eu-west-2",
            model_id="anthropic.claude",
        )


def test_unknown_provider_is_rejected() -> None:
    with pytest.raises(GatewayError, match="Unknown AI provider"):
        create_gateway(provider="other", region="eu-west-2", model_id="")
