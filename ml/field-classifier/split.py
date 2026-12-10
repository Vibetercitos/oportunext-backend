"""Choose the test set and the pilot (design D8, task 3.5).

    .venv/bin/python split.py

- Test set: TEST_SIZE items chosen by iterative stratification (Sechidis et al.,
  2011; iterstrat) over the jury labels. Per item the jury label is the union of
  the Claude and Gemini areas: it is used only to pick a balanced sample, the
  human labels the test set blind and that label is the reference.
- Pilot: PILOT_SIZE items at random from the rest (the training set).

Writes data/splits.json with the seed, the ids of each set and their SHA-256.
Refuses to overwrite an existing file: the test set is chosen once.
"""

from __future__ import annotations

import json
import random
import sys
import time

import numpy as np
from iterstrat.ml_stratifiers import MultilabelStratifiedShuffleSplit

from jury import DATA, FIELDS, ids_hash, read_annotator, read_items

SEED = 20261210
TEST_SIZE = 96  # requested; iterstrat returned 98 with this seed (balancing the areas)
PILOT_SIZE = 50


def main() -> None:
    target = DATA / "splits.json"
    if target.exists() and "--force" not in sys.argv:
        raise SystemExit(f"{target.name} ya existe: el conjunto de prueba se elige una sola vez")

    items = read_items()
    ids = [item["id"] for item in items]
    claude, claude_meta = read_annotator("claude")
    gemini, gemini_meta = read_annotator("gemini")
    claude_only = "--claude-only" in sys.argv
    missing = [i for i in ids if i not in claude or (not claude_only and i not in gemini)]
    if missing:
        raise SystemExit(f"faltan etiquetas del jurado para {len(missing)} convocatorias")

    y = np.zeros((len(ids), len(FIELDS)), dtype=int)
    for row, item_id in enumerate(ids):
        fields = set(claude[item_id]["fields"])
        if not claude_only:
            fields |= set(gemini[item_id]["fields"])
        for field in fields:
            y[row, FIELDS.index(field)] = 1

    splitter = MultilabelStratifiedShuffleSplit(n_splits=1, test_size=TEST_SIZE, random_state=SEED)
    train_idx, test_idx = next(splitter.split(np.zeros(len(ids)), y))
    test = sorted(ids[i] for i in test_idx)
    train = sorted(ids[i] for i in train_idx)
    pilot = sorted(random.Random(SEED).sample(train, PILOT_SIZE))

    def share(index) -> dict:
        return {f: round(float(y[index, k].mean()), 3) for k, f in enumerate(FIELDS)}

    splits = {
        "seed": SEED,
        "createdAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "method": "iterstrat MultilabelStratifiedShuffleSplit over "
        + ("the Claude areas only (Gemini was unavailable, HTTP 503)" if claude_only
           else "the union of Claude and Gemini areas"),
        "jury": {"claude": claude_meta} if claude_only else {"claude": claude_meta, "gemini": gemini_meta},
        "test": test,
        "train": train,
        "pilot": pilot,
        "sha256": {"test": ids_hash(test), "train": ids_hash(train), "pilot": ids_hash(pilot)},
        "areaShare": {"test": share(test_idx), "train": share(train_idx)},
    }
    assert not set(test) & set(train) and set(pilot) <= set(train)
    target.write_text(json.dumps(splits, ensure_ascii=False, indent=1))
    print(f"prueba {len(test)}, entrenamiento {len(train)} (piloto {len(pilot)})")
    print("proporción por área (prueba / entrenamiento):")
    for field in FIELDS:
        print(f"  {field:<22} {splits['areaShare']['test'][field]:.3f} / {splits['areaShare']['train'][field]:.3f}")
    print(f"sha256 prueba: {splits['sha256']['test']}")


if __name__ == "__main__":
    main()
