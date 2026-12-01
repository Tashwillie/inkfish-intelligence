"""T-072. FR-AI-2 / FR-AI-7. Drop a sentence that fails any check. The draft never decides."""

import re

from app.draft import CITATION, Draft, SourceRecord, split_sentences

BANNED_LANGUAGE = re.compile(
    r"\b(excellent|poor|inadequate|outstanding|diagnosed|diagnosis|disorder|adhd|autism)\b",
    re.IGNORECASE,
)
DATE = re.compile(r"\b\d{4}-\d{2}-\d{2}\b")
PROPER_NAME = re.compile(r"\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b")


def validate_draft(
    text: str,
    records: list[SourceRecord],
    other_child_tokens: list[str],
    prompt_version: str,
    model_id: str,
) -> Draft:
    allowed = {record.id: record.text for record in records}
    kept: list[str] = []
    cited: list[str] = []
    dropped = 0
    others = [token.casefold() for token in other_child_tokens if token.strip()]
    for sentence in split_sentences(text):
        ids = [match for match in CITATION.findall(sentence) if match in allowed]
        if not ids:
            dropped += 1
            continue
        if BANNED_LANGUAGE.search(_without_citations(sentence)):
            dropped += 1
            continue
        if _mentions_other_child(sentence, others):
            dropped += 1
            continue
        source = " ".join(allowed[record_id] for record_id in ids)
        if not _entities_are_in_source(sentence, source):
            dropped += 1
            continue
        kept.append(sentence)
        for record_id in ids:
            if record_id not in cited:
                cited.append(record_id)
    if not kept:
        return Draft("Not recorded.", (), prompt_version, model_id, dropped)
    return Draft(" ".join(kept), tuple(cited), prompt_version, model_id, dropped)


def _without_citations(sentence: str) -> str:
    return CITATION.sub("", sentence)


def _mentions_other_child(sentence: str, others: list[str]) -> bool:
    folded = sentence.casefold()
    return any(token in folded for token in others)


def _entities_are_in_source(sentence: str, source: str) -> bool:
    plain = _without_citations(sentence)
    for date in DATE.findall(plain):
        if date not in source:
            return False
    for name in PROPER_NAME.findall(plain):
        if name not in source:
            return False
    return True
