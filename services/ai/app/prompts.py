"""Versioned prompt files. A change here needs the evaluation set (T-07A)."""

from pathlib import Path

PROMPT_VERSION = "system-v1"
PROMPT_DIR = Path(__file__).resolve().parents[1] / "prompts"


def load_system_prompt(version: str = PROMPT_VERSION) -> str:
    path = PROMPT_DIR / f"{version}.md"
    if not path.is_file():
        raise FileNotFoundError(f"Prompt {version} is not in the repository")
    return path.read_text(encoding="utf-8")
