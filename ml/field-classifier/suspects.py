"""Suspicious training labels with cleanlab (Northcutt et al., 2021; task 3.10).

    .venv/bin/python suspects.py

Confident learning on out-of-fold probabilities of the hybrid model: a label is
suspicious when the model, trained without that row, disagrees with high
confidence. The test set is not used. Writes data/suspects.json, which the
labeling page shows in the "sospechosas" mode, and reports/sospechosas.md.
Suspicious labels are never fixed automatically: the human decides each one.
"""

from __future__ import annotations

import json
import time

import numpy as np
from cleanlab.multilabel_classification.filter import find_label_issues

from features import FIELDS, rule_vector
from jury import DATA, HERE, read_items, read_rules
from train import load_labels, load_vectors, out_of_fold_scores, platt, sigmoid, to_matrix

ALPHA = 1 / 64


def main() -> None:
    items = {r["id"]: r for r in read_items()}
    rows = [r for r in load_labels() if r["split"] == "train"]
    ids = [r["id"] for r in rows]
    y = to_matrix([r["fields"].split("|") for r in rows])
    vectors, rules = load_vectors(), read_rules()
    x = np.hstack([np.array([vectors[i] for i in ids]), np.array([rule_vector(rules.get(i, [])) for i in ids])])

    oof = out_of_fold_scores(x, y, ALPHA)
    calibration = platt(oof, y)
    probs = sigmoid(oof * np.array([a for a, _ in calibration]) + np.array([b for _, b in calibration]))
    labels = [[FIELDS.index(f) for f in r["fields"].split("|")] for r in rows]
    ranked = find_label_issues(labels=labels, pred_probs=probs, return_indices_ranked_by="self_confidence")

    suspects = []
    for i in ranked:
        suggestion = [FIELDS[k] for k in np.argsort(-probs[i]) if probs[i, k] >= 0.5][:2] or [FIELDS[int(np.argmax(probs[i]))]]
        if "any_field" in suggestion:
            suggestion = ["any_field"]
        suspects.append({
            "id": ids[i],
            "title": items[ids[i]]["title"],
            "current": rows[i]["fields"].split("|"),
            "currentMode": rows[i]["mode"],
            "suggestion": suggestion,
            "probabilities": {f: round(float(probs[i, k]), 3) for k, f in enumerate(FIELDS)},
        })
    (DATA / "suspects.json").write_text(json.dumps(
        {"createdAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "method": "cleanlab find_label_issues, "
         "multilabel, ranked by self_confidence, out-of-fold probabilities of the hybrid", "suspects": suspects},
        ensure_ascii=False, indent=1), encoding="utf-8")

    by_mode = {}
    for s in suspects:
        by_mode[s["currentMode"]] = by_mode.get(s["currentMode"], 0) + 1
    lines = [
        "# Etiquetas sospechosas del entrenamiento (cleanlab)",
        "",
        f"Generado el {time.strftime('%d/%m/%Y %H:%M')} por `suspects.py`. "
        f"{len(suspects)} de {len(rows)} convocatorias. Por origen de la etiqueta: "
        + ", ".join(f"{m} {n}" for m, n in sorted(by_mode.items())) + ".",
        "",
        "| Convocatoria | Etiqueta actual | Origen | El modelo sugiere |",
        "|---|---|---|---|",
    ]
    for s in suspects:
        lines.append(f"| {s['title'][:80]} | {', '.join(s['current'])} | {s['currentMode']} | {', '.join(s['suggestion'])} |")
    (HERE / "reports").mkdir(exist_ok=True)
    (HERE / "reports" / "sospechosas.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[2:3]))


if __name__ == "__main__":
    main()
