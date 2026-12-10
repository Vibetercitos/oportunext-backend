"""Train the field classifier (design D2-D4, D9; task 4.1).

    node ml/field-classifier/embed.mjs          # data/vectors.json (once)
    .venv/bin/python train.py

Uses only the training rows of data/labels.csv (split=train); the test set is
never scored here (evaluate.py does it once). Steps:

1. Cross-validation, iterative stratification 5 folds x 3 repeats, comparing
   the keyword rules, the n-gram model of the original design, embeddings
   alone and the hybrid (embeddings + rule indicators) with an alpha grid.
2. With the best hybrid, out-of-fold scores: sigmoid (Platt) calibration per
   area, then tau_decision (max macro-F1 of the decision rule) and tau_review
   (lowest confidence with precision >= 0.85 on what the model classifies, or
   the most precise one with coverage >= 75 % when none reaches it).
3. Final model on all the training rows, calibration folded into the weights,
   exported to model.json with the parity fixtures.
4. test/field-eval/test-set.json: the frozen test set and its SHA-256.

Writes reports/cv.md.
"""

from __future__ import annotations

import csv
import json
import time

import numpy as np
from iterstrat.ml_stratifiers import MultilabelStratifiedKFold
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score

from features import FIELDS, RULES_WEIGHT, HybridModel, build_vocabulary, decide, rule_vector, text_of, vectorize
from jury import DATA, HERE, ids_hash, read_items, read_rules, read_splits

REPO = HERE.parent.parent
MODEL_DIR = REPO / "src/modules/opportunity/infrastructure/out/field-classifier"
MODEL_PATH = MODEL_DIR / "model.json"
FIXTURES_PATH = MODEL_DIR / "parity-fixtures.json"
TEST_SET_PATH = REPO / "test/field-eval/test-set.json"
VERSION = "fields-v1"
SEED = 20261210
ALPHA_GRID = [1 / 64, 1 / 256, 1 / 1024]
TAU_GRID = [round(x, 3) for x in np.arange(0.20, 0.801, 0.025)]
PRECISION_TARGET = 0.85
MIN_COVERAGE = 0.75
EMBEDDING = {
    "model": "Xenova/multilingual-e5-small",
    "revision": "761b726dd34fb83930e26aab4e9ac3899aa1fa78",
    "dtype": "q8",
    "pooling": "mean",
    "normalize": True,
    "input": "passage: {title}. {institution}",
    "dimensions": 384,
}


def load_labels() -> list[dict]:
    path = DATA / "labels.csv"
    if not path.exists():
        raise SystemExit("falta data/labels.csv: exporta desde la página de etiquetado")
    with open(path, newline="", encoding="utf-8") as file:
        return list(csv.DictReader(file))


def load_vectors() -> dict[str, list[float]]:
    path = DATA / "vectors.json"
    if not path.exists():
        raise SystemExit("falta data/vectors.json: corre `node ml/field-classifier/embed.mjs`")
    return json.loads(path.read_text())


def to_matrix(label_sets: list[list[str]]) -> np.ndarray:
    y = np.zeros((len(label_sets), len(FIELDS)), dtype=int)
    for row, fields in enumerate(label_sets):
        for field in fields:
            y[row, FIELDS.index(field)] = 1
    return y


def macro_f1(y_true: np.ndarray, predicted: list[list[str]]) -> float:
    return float(f1_score(y_true, to_matrix(predicted), average="macro", zero_division=0))


def fit(x, y: np.ndarray, alpha: float) -> list[LogisticRegression]:
    return [
        LogisticRegression(alpha=alpha, class_weight="balanced", max_iter=10000).fit(x, y[:, k])
        for k in range(len(FIELDS))
    ]


def scores(models: list[LogisticRegression], x) -> np.ndarray:
    return np.column_stack([m.decision_function(x) for m in models])


def sigmoid(z: np.ndarray) -> np.ndarray:
    return 1 / (1 + np.exp(-z))


def decide_all(probs: np.ndarray, tau: float) -> list[list[str]]:
    return [decide(dict(zip(FIELDS, row)), tau) for row in probs]


def folds(y: np.ndarray, repeat: int):
    splitter = MultilabelStratifiedKFold(n_splits=5, shuffle=True, random_state=SEED + repeat)
    return splitter.split(np.zeros(len(y)), y)


def best_tau_f1(probs: np.ndarray, y: np.ndarray) -> float:
    return max(macro_f1(y, decide_all(probs, t)) for t in (0.3, 0.4, 0.5, 0.6))


def cross_validate(texts, emb, hybrid, rules_pred, y) -> tuple[dict, float]:
    """F1 macro per fold. Learned models use the best of 4 thresholds per fold
    (the same treatment for all of them; the shipped threshold comes from step 2)."""
    results: dict[str, list[float]] = {"Reglas de palabras clave": [], "N-gramas (diseño original)": [],
                                       "Embeddings solos": []}
    results.update({f"Híbrido, alpha=1/{round(1 / a)}": [] for a in ALPHA_GRID})
    for repeat in range(3):
        for tr, va in folds(y, repeat):
            results["Reglas de palabras clave"].append(macro_f1(y[va], [rules_pred[i] for i in va]))
            vocab = build_vocabulary([texts[i] for i in tr], 2)
            x_tr, x_va = vectorize([texts[i] for i in tr], vocab), vectorize([texts[i] for i in va], vocab)
            results["N-gramas (diseño original)"].append(
                best_tau_f1(sigmoid(scores(fit(x_tr, y[tr], 1 / 64), x_va)), y[va]))
            results["Embeddings solos"].append(
                best_tau_f1(sigmoid(scores(fit(emb[tr], y[tr], 1 / 1024), emb[va])), y[va]))
            for a in ALPHA_GRID:
                results[f"Híbrido, alpha=1/{round(1 / a)}"].append(
                    best_tau_f1(sigmoid(scores(fit(hybrid[tr], y[tr], a), hybrid[va])), y[va]))
    best = max(ALPHA_GRID, key=lambda a: np.mean(results[f"Híbrido, alpha=1/{round(1 / a)}"]))
    return results, best


def out_of_fold_scores(x: np.ndarray, y: np.ndarray, alpha: float) -> np.ndarray:
    oof = np.zeros(y.shape)
    for tr, va in folds(y, 0):
        oof[va] = scores(fit(x[tr], y[tr], alpha), x[va])
    return oof


def platt(oof: np.ndarray, y: np.ndarray) -> list[tuple[float, float]]:
    """p = sigmoid(a * score + b) per area, fitted on out-of-fold scores."""
    params = []
    for k in range(len(FIELDS)):
        cal = LogisticRegression(alpha=1e-4, max_iter=10000).fit(oof[:, [k]], y[:, k])
        params.append((float(cal.coef_[0, 0]), float(cal.intercept_[0])))
    return params


def precision_of(y_true: np.ndarray, predicted: list[list[str]]) -> float:
    pred = to_matrix(predicted)
    return int((pred & y_true).sum()) / pred.sum() if pred.sum() else 0.0


def thresholds(probs: np.ndarray, y: np.ndarray) -> dict:
    tau_decision = max(TAU_GRID, key=lambda t: (round(macro_f1(y, decide_all(probs, t)), 6), -abs(t - 0.5)))
    predicted = decide_all(probs, tau_decision)
    confidence = probs.max(axis=1)
    # Lowest confidence whose classified items reach the precision target; if
    # none does, the most precise one that still keeps >= MIN_COVERAGE.
    curve = []
    for t in [x for x in TAU_GRID if x >= tau_decision]:
        keep = [i for i in range(len(predicted)) if predicted[i] and confidence[i] >= t]
        p = precision_of(y[keep], [predicted[i] for i in keep]) if keep else 0.0
        curve.append((t, len(keep) / len(predicted), p))
    reaching = [c for c in curve if c[2] >= PRECISION_TARGET]
    tau_review, coverage, precision = (reaching[0] if reaching else
                                       max((c for c in curve if c[1] >= MIN_COVERAGE), key=lambda c: c[2]))
    classified = [i for i in range(len(predicted)) if predicted[i]]
    return {
        "decision": tau_decision,
        "review": tau_review,
        "oof": {
            "macroF1": macro_f1(y, predicted),
            "classified": len(classified) / len(predicted),
            "precisionClassified": precision_of(y[classified], [predicted[i] for i in classified]),
            "coverageAboveReview": coverage,
            "precisionAboveReview": precision,
        },
    }


def export(x: np.ndarray, y: np.ndarray, alpha: float, calibration, taus, train_ids) -> dict:
    models = fit(x, y, alpha)
    weights, bias = {}, {}
    dims = EMBEDDING["dimensions"]
    for k, field in enumerate(FIELDS):
        a, b = calibration[k]
        coef = models[k].coef_[0] * a
        weights[field] = {"embedding": [round(float(w), 8) for w in coef[:dims]],
                          "rules": [round(float(w), 8) for w in coef[dims:]]}
        bias[field] = round(float(models[k].intercept_[0] * a + b), 8)
    return {
        "version": VERSION,
        "fields": FIELDS,
        "embedding": EMBEDDING,
        "rules": "ml/field-classifier/rules.mjs (indicator per area marked by the rules)",
        "rulesWeight": RULES_WEIGHT,
        "classifier": {"type": "one-vs-rest logistic regression, sigmoid calibration folded in",
                       "alpha": alpha, "classWeight": "balanced"},
        "thresholds": {"decision": taus["decision"], "review": taus["review"]},
        "training": {"rows": len(train_ids), "sha256Ids": ids_hash(train_ids),
                     "trainedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z")},
        "weights": weights,
        "bias": bias,
    }


def main() -> None:
    items = {r["id"]: r for r in read_items()}
    labels = load_labels()
    splits = read_splits()
    test_ids = set(splits["test"])
    train = [r for r in labels if r["split"] == "train"]
    if any(r["id"] in test_ids for r in train):
        raise SystemExit("labels.csv tiene filas de prueba marcadas como entrenamiento")
    if any(r["doubt"] == "true" for r in train):
        raise SystemExit("quedan dudas sin resolver en el entrenamiento")
    if len(train) != len(splits["train"]):
        raise SystemExit(f"faltan etiquetas: {len(train)} de {len(splits['train'])} del entrenamiento")
    rules = read_rules()
    vectors = load_vectors()

    train_ids = [r["id"] for r in train]
    y = to_matrix([r["fields"].split("|") for r in train])
    rules_pred = [rules.get(i, []) for i in train_ids]
    texts = [text_of(items[i]["title"], items[i]["institution"]) for i in train_ids]
    emb = np.array([vectors[i] for i in train_ids])
    hybrid = np.hstack([emb, np.array([rule_vector(r) for r in rules_pred])])

    print(f"entrenamiento: {len(train_ids)} filas")
    results, alpha = cross_validate(texts, emb, hybrid, rules_pred, y)
    oof = out_of_fold_scores(hybrid, y, alpha)
    calibration = platt(oof, y)
    probs = sigmoid(oof * np.array([a for a, _ in calibration]) + np.array([b for _, b in calibration]))
    taus = thresholds(probs, y)

    model = export(hybrid, y, alpha, calibration, taus, train_ids)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    MODEL_PATH.write_text(json.dumps(model, separators=(",", ":")), encoding="utf-8")
    size_kb = MODEL_PATH.stat().st_size / 1024

    shipped = HybridModel(model)
    fixture_ids = train_ids[:: max(1, len(train_ids) // 20)][:20]
    fixtures = []
    for i in fixture_ids:
        probs_i = shipped.probabilities(vectors[i], rules.get(i, []))
        fixtures.append({"title": items[i]["title"], "institution": items[i]["institution"],
                         "vector": vectors[i], "ruleFields": rules.get(i, []), "probabilities": probs_i,
                         "fields": decide(probs_i, model["thresholds"]["decision"])})
    FIXTURES_PATH.write_text(json.dumps({"version": VERSION, "tolerance": 1e-6, "cases": fixtures},
                                        ensure_ascii=False), encoding="utf-8")

    test_rows = [r for r in labels if r["split"] == "test"]
    TEST_SET_PATH.parent.mkdir(parents=True, exist_ok=True)
    TEST_SET_PATH.write_text(json.dumps({
        "sha256Ids": ids_hash([r["id"] for r in test_rows]),
        "items": [{"id": r["id"], "title": items[r["id"]]["title"], "institution": items[r["id"]]["institution"],
                   "source": items[r["id"]]["source"], "fields": r["fields"].split("|")} for r in test_rows],
    }, ensure_ascii=False, indent=1), encoding="utf-8")

    o = taus["oof"]
    lines = [
        "# Validación cruzada del clasificador por área",
        "",
        f"Generado el {time.strftime('%d/%m/%Y %H:%M')} por `train.py`.",
        "",
        f"- **Datos:** {len(train_ids)} convocatorias del entrenamiento. La prueba no se usa.",
        "- **Método:** estratificación iterativa, 5 particiones × 3 repeticiones. Las mismas particiones para todos los modelos.",
        "- **Métrica:** F1 macro de las 7 áreas, con la regla de decisión D4.",
        "- **Umbral:** en cada partición, cada modelo aprendido usa el mejor de cuatro (0,3 a 0,6). El umbral definitivo se fija después, con predicciones fuera de partición.",
        "",
        "| Modelo | F1 macro (media) | Desv. estándar |",
        "|---|---|---|",
    ]
    for name, values in results.items():
        mark = " ← elegido" if name == f"Híbrido, alpha=1/{round(1 / alpha)}" else ""
        lines.append(f"| {name}{mark} | {np.mean(values):.3f} | {np.std(values):.3f} |")
    lines += [
        "",
        "## Calibración y umbrales (predicciones fuera de partición)",
        "",
        f"- Calibración sigmoide por área. Umbrales: `τ_decisión` = {taus['decision']}, `τ_revisión` = {taus['review']}.",
        f"- F1 macro con `τ_decisión`: {o['macroF1']:.3f}.",
        f"- Clasifica (no deja `[]`) el {o['classified']:.0%}, con precisión {o['precisionClassified']:.2f}.",
        f"- Por encima de `τ_revisión` queda el {o['coverageAboveReview']:.0%}, con precisión "
        f"{o['precisionAboveReview']:.3f} (objetivo: ≥ {PRECISION_TARGET}; si no se alcanza, el umbral más preciso "
        f"con cobertura ≥ {MIN_COVERAGE:.0%}).",
        "",
        "## Modelo exportado",
        "",
        f"- `{MODEL_PATH.relative_to(REPO)}` ({VERSION}), {size_kb:.0f} KB.",
        f"- `{FIXTURES_PATH.relative_to(REPO)}`: {len(fixtures)} casos para la prueba de paridad con TypeScript.",
        f"- `{TEST_SET_PATH.relative_to(REPO)}`: {len(test_rows)} convocatorias, "
        f"sha256 `{ids_hash([r['id'] for r in test_rows])}`.",
    ]
    (HERE / "reports").mkdir(exist_ok=True)
    (HERE / "reports" / "cv.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[8:]))


if __name__ == "__main__":
    main()
