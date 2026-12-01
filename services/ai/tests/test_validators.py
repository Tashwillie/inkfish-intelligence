from app.draft import SourceRecord
from app.validators import validate_draft

RECORDS = [SourceRecord(id="log-1", text="Home from school on 2026-11-30 with Morgan Lee.")]


def _check(text: str, others: list[str] | None = None):
    return validate_draft(text, RECORDS, others or [], "system-v1", "stub")


def test_keeps_a_cited_sentence_whose_facts_are_in_the_record() -> None:
    draft = _check("Home from school on 2026-11-30 with Morgan Lee [rec:log-1].")
    assert "Morgan Lee" in draft.text
    assert draft.cited_record_ids == ("log-1",)
    assert draft.dropped_sentences == 0


def test_drops_a_sentence_without_a_citation() -> None:
    draft = _check("Home from school [rec:log-1]. Something else happened.")
    assert "Something else" not in draft.text
    assert draft.dropped_sentences == 1


def test_drops_a_date_that_is_not_in_the_cited_record() -> None:
    draft = _check("Home from school on 2026-01-01 [rec:log-1].")
    assert draft.text == "Not recorded."
    assert draft.dropped_sentences == 1


def test_drops_another_childs_name() -> None:
    draft = _check("Home from school with avery [rec:log-1].", ["avery"])
    assert draft.text == "Not recorded."


def test_drops_grading_and_clinical_language() -> None:
    graded = _check("The day was excellent [rec:log-1].")
    clinical = _check("The child was diagnosed with a disorder [rec:log-1].")
    assert graded.text == "Not recorded."
    assert clinical.text == "Not recorded."
