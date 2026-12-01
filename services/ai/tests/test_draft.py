from fastapi.testclient import TestClient

from app.draft import SourceRecord, keep_cited_sentences, stub_draft
from app.main import create_app
from app.prompts import PROMPT_VERSION, load_system_prompt


def test_prompt_file_is_versioned() -> None:
    text = load_system_prompt()
    assert PROMPT_VERSION == "system-v1"
    assert "Not recorded" in text
    assert "cite" in text.lower()


def test_uncited_sentences_are_dropped() -> None:
    text, cited, dropped = keep_cited_sentences(
        "Home from school [rec:log-1]. The child was graded excellent.",
        {"log-1"},
    )
    assert "Home from school" in text
    assert "graded" not in text
    assert cited == ("log-1",)
    assert dropped == 1


def test_stub_only_cites_supplied_records() -> None:
    draft = stub_draft([SourceRecord(id="log-1", text="Home from school")], PROMPT_VERSION)
    assert draft.model_id == "stub"
    assert draft.cited_record_ids == ("log-1",)
    assert "[rec:log-1]" in draft.text


def test_empty_input_says_not_recorded() -> None:
    draft = stub_draft([], PROMPT_VERSION)
    assert draft.text == "Not recorded."
    assert draft.cited_record_ids == ()


def test_http_draft_is_a_draft() -> None:
    client = TestClient(create_app())
    response = client.post(
        "/drafts",
        json={"records": [{"id": "log-1", "text": "Home from school"}]},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "draft"
    assert body["prompt_version"] == "system-v1"
    assert body["cited_record_ids"] == ["log-1"]
