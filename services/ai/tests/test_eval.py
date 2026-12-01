from app.eval_set import run_eval
from app.prompts import PROMPT_VERSION


def test_evaluation_set_has_full_citation_coverage() -> None:
    report = run_eval()
    assert report.cases >= 90
    assert report.prompt_version == PROMPT_VERSION
    assert report.model_id == "stub"
    assert report.citation_coverage == 1.0
    assert report.kept_sentences >= 1
    assert report.dropped_sentences >= 1
