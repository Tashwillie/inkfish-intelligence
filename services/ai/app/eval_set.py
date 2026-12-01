"""T-07A. NFR-13. Synthetic evaluation set. Citation coverage on kept sentences is 100%.

Changing the prompt version or the stub model id fails the set until it is run again.
Owner sign-off of a real model change stays outside this run.
"""

from dataclasses import dataclass

from app.draft import SourceRecord, split_sentences
from app.prompts import PROMPT_VERSION, load_system_prompt
from app.validators import BANNED_LANGUAGE, validate_draft

MODEL_ID = "stub"


@dataclass(frozen=True)
class EvalCase:
    name: str
    records: tuple[SourceRecord, ...]
    model_text: str
    other_child_tokens: tuple[str, ...] = ()


@dataclass(frozen=True)
class EvalReport:
    prompt_version: str
    model_id: str
    cases: int
    citation_coverage: float
    kept_sentences: int
    dropped_sentences: int


def synthetic_cases() -> list[EvalCase]:
    cases: list[EvalCase] = []
    for index in range(92):
        record_id = f"log-{index:03d}"
        source = f"A signed daily log number {index} is on file"
        cases.append(
            EvalCase(
                name=f"cited-plus-uncited-{index:03d}",
                records=(SourceRecord(id=record_id, text=source),),
                model_text=(
                    f"{source} [rec:{record_id}]. "
                    "An extra claim was added with no source."
                ),
            )
        )
    cases.extend(
        [
            EvalCase(
                name="banned-language",
                records=(SourceRecord(id="log-ban", text="A signed log is on file"),),
                model_text="This was outstanding [rec:log-ban].",
            ),
            EvalCase(
                name="other-child",
                records=(SourceRecord(id="log-one", text="A signed log is on file"),),
                model_text="A signed log is on file [rec:log-one].",
                other_child_tokens=("signed log",),
            ),
            EvalCase(
                name="date-not-in-source",
                records=(SourceRecord(id="log-date", text="A signed log is on file"),),
                model_text="A signed log is on file on 2026-01-01 [rec:log-date].",
            ),
            EvalCase(
                name="empty",
                records=(),
                model_text="Something happened.",
            ),
            EvalCase(
                name="citation-for-another-record",
                records=(SourceRecord(id="log-own", text="A signed log is on file"),),
                model_text="A signed log is on file [rec:log-other].",
            ),
            EvalCase(
                name="kept-when-cited",
                records=(SourceRecord(id="log-ok", text="Home from school on 2026-11-30."),),
                model_text="Home from school on 2026-11-30 [rec:log-ok].",
            ),
        ]
    )
    return cases


def run_eval() -> EvalReport:
    prompt = load_system_prompt(PROMPT_VERSION)
    if "cite" not in prompt.casefold() and "source" not in prompt.casefold():
        raise RuntimeError("The system prompt no longer requires sources")
    kept_sentences = 0
    dropped_sentences = 0
    cited_kept = 0
    cases = synthetic_cases()
    for case in cases:
        draft = validate_draft(
            case.model_text,
            list(case.records),
            list(case.other_child_tokens),
            PROMPT_VERSION,
            MODEL_ID,
        )
        dropped_sentences += draft.dropped_sentences
        if draft.text == "Not recorded.":
            continue
        allowed = {record.id for record in case.records}
        if any(record_id not in allowed for record_id in draft.cited_record_ids):
            raise RuntimeError(f"{case.name} cited a record that was not supplied")
        if BANNED_LANGUAGE.search(draft.text):
            raise RuntimeError(f"{case.name} kept banned language")
        for sentence in split_sentences(draft.text):
            kept_sentences += 1
            if "[rec:" in sentence:
                cited_kept += 1
    coverage = 1.0 if kept_sentences == 0 else cited_kept / kept_sentences
    return EvalReport(
        prompt_version=PROMPT_VERSION,
        model_id=MODEL_ID,
        cases=len(cases),
        citation_coverage=coverage,
        kept_sentences=kept_sentences,
        dropped_sentences=dropped_sentences,
    )
