"""Stub drafts. Every sentence must cite a supplied record, or it is dropped."""

import re
from dataclasses import dataclass

CITATION = re.compile(r"\[rec:([0-9a-zA-Z-]+)\]")


@dataclass(frozen=True)
class SourceRecord:
    id: str
    text: str


@dataclass(frozen=True)
class Draft:
    text: str
    cited_record_ids: tuple[str, ...]
    prompt_version: str
    model_id: str
    dropped_sentences: int


def keep_cited_sentences(text: str, allowed_ids: set[str]) -> tuple[str, tuple[str, ...], int]:
    kept: list[str] = []
    cited: list[str] = []
    dropped = 0
    for sentence in split_sentences(text):
        ids = [match for match in CITATION.findall(sentence) if match in allowed_ids]
        if not ids:
            dropped += 1
            continue
        kept.append(sentence)
        for record_id in ids:
            if record_id not in cited:
                cited.append(record_id)
    if not kept:
        return "Not recorded.", (), dropped
    return " ".join(kept), tuple(cited), dropped


def stub_draft(records: list[SourceRecord], prompt_version: str) -> Draft:
    if not records:
        return Draft("Not recorded.", (), prompt_version, "stub", 0)
    sentences = []
    for record in records:
        snippet = " ".join(record.text.split())
        if not snippet:
            continue
        sentences.append(f"{snippet.rstrip('.')} [rec:{record.id}].")
    allowed = {record.id for record in records}
    text, cited, dropped = keep_cited_sentences(" ".join(sentences), allowed)
    return Draft(text, cited, prompt_version, "stub", dropped)


def split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [part for part in parts if part]
