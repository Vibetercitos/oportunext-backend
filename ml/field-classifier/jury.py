"""Shared helpers to read the dataset and the jury outputs (design D8).

Only the standard library, so the labeling server runs without the venv.
"""

from __future__ import annotations

import csv
import hashlib
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE / "data"
RAW = HERE / "raw"

FIELDS = [
    "natural_sciences",
    "engineering",
    "medical_sciences",
    "agricultural_sciences",
    "social_sciences",
    "humanities",
    "any_field",
]


def read_items() -> list[dict]:
    with open(DATA / "items.csv", newline="", encoding="utf-8") as file:
        return list(csv.DictReader(file))


def read_rules() -> dict[str, list[str]]:
    with open(DATA / "rules.csv", newline="", encoding="utf-8") as file:
        return {r["id"]: [f for f in r["rule_fields"].split("|") if f] for r in csv.DictReader(file)}


def read_annotator(name: str) -> tuple[dict[str, dict], dict]:
    """Labels by id and the run metadata of one LLM annotator (raw/<name>/batch-*.json)."""
    labels: dict[str, dict] = {}
    meta: dict = {}
    for path in sorted((RAW / name).glob("batch-*.json")):
        batch = json.loads(path.read_text(encoding="utf-8"))
        meta = {k: v for k, v in batch.items() if k not in ("labels", "usage")}
        for label in batch["labels"]:
            labels[label["id"]] = label
    return labels, meta


def validate_fields(fields: list[str]) -> str | None:
    """None when the label follows the guide, otherwise the reason."""
    if not 1 <= len(fields) <= 2:
        return "debe tener 1 o 2 áreas"
    if len(set(fields)) != len(fields):
        return "áreas repetidas"
    if any(f not in FIELDS for f in fields):
        return "área fuera del catálogo"
    if "any_field" in fields and len(fields) > 1:
        return "any_field va sola"
    return None


def ids_hash(ids: list[str]) -> str:
    return hashlib.sha256("\n".join(sorted(ids)).encode()).hexdigest()


def read_splits() -> dict | None:
    path = DATA / "splits.json"
    return json.loads(path.read_text()) if path.exists() else None
