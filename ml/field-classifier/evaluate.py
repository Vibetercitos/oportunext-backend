"""Single evaluation of the shipped model on the test set (design D9; task 4.2).

    .venv/bin/python evaluate.py
    .venv/bin/python evaluate.py --again "reason"   # only with a written reason

Runs once: the test set must not steer the model. A second run needs a reason,
which is appended to the report. Reads the shipped model.json (not sklearn
objects), test/field-eval/test-set.json (its SHA-256 must match splits.json),
data/vectors.json and data/rules.csv. Writes reports/test.md.

Reports: macro-F1 with a bootstrap 95 % CI, a paired bootstrap against the
rules, F1 per area, language and source, coverage and precision above
tau_review, the acceptance criteria, and up to 20 errors.
"""

from __future__ import annotations

import argparse
import json
import re
import time

import numpy as np
from sklearn.metrics import f1_score

from features import FIELDS, HybridModel
from jury import HERE, read_rules, read_splits
from train import MODEL_PATH, TEST_SET_PATH, load_vectors, to_matrix

REPORT = HERE / "reports" / "test.md"
BOOTSTRAP = 2000
SEED = 20261210
ES = re.compile(r"\b(de|del|en|y|la|el|los|las|para|con|máster|master universitario|maestría|ciencias)\b", re.I)
EN = re.compile(r"\b(of|and|in|the|for|with|masters?|joint|programme|program|studies|science)\b", re.I)


def language(title: str) -> str:
    return "es" if len(ES.findall(title)) > len(EN.findall(title)) else "en"


def macro(y: np.ndarray, p: np.ndarray) -> float:
    return float(f1_score(y, p, average="macro", zero_division=0))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--again", metavar="REASON", help="run again, recording why")
    args = parser.parse_args()
    if REPORT.exists() and not args.again:
        raise SystemExit("reports/test.md ya existe: la prueba se evalúa una sola vez (usa --again \"motivo\")")

    test = json.loads(TEST_SET_PATH.read_text(encoding="utf-8"))
    splits = read_splits()
    if test["sha256Ids"] != splits["sha256"]["test"]:
        raise SystemExit("el conjunto de prueba no coincide con splits.json (hash distinto)")
    model = json.loads(MODEL_PATH.read_text(encoding="utf-8"))
    shipped = HybridModel(model)
    vectors, rules = load_vectors(), read_rules()
    items = test["items"]

    y = to_matrix([it["fields"] for it in items])
    predicted, confidence = [], []
    for it in items:
        fields, conf = shipped.predict(vectors[it["id"]], rules.get(it["id"], []))
        predicted.append(fields)
        confidence.append(conf)
    p_model = to_matrix(predicted)
    p_rules = to_matrix([rules.get(it["id"], []) for it in items])

    f1_model, f1_rules = macro(y, p_model), macro(y, p_rules)
    rng = np.random.default_rng(SEED)
    boot_model, diffs = [], []
    for _ in range(BOOTSTRAP):
        idx = rng.integers(0, len(items), len(items))
        m, r = macro(y[idx], p_model[idx]), macro(y[idx], p_rules[idx])
        boot_model.append(m)
        diffs.append(m - r)
    ci = np.percentile(boot_model, [2.5, 97.5])
    ci_diff = np.percentile(diffs, [2.5, 97.5])
    p_value = float(np.mean(np.array(diffs) <= 0))

    per_area_model = f1_score(y, p_model, average=None, zero_division=0)
    per_area_rules = f1_score(y, p_rules, average=None, zero_division=0)

    langs = np.array([language(it["title"]) for it in items])
    by_lang = {lg: macro(y[langs == lg], p_model[langs == lg]) for lg in ("es", "en")}
    sources = sorted({it["source"] for it in items})
    by_source = {s: (int(sum(it["source"] == s for it in items)),
                     macro(y[[it["source"] == s for it in items]], p_model[[it["source"] == s for it in items]]))
                 for s in sources}

    tau_review = model["thresholds"]["review"]
    above = [i for i in range(len(items)) if predicted[i] and confidence[i] >= tau_review]
    coverage = len(above) / len(items)
    pa = p_model[above]
    precision_above = int((pa & y[above]).sum()) / pa.sum() if pa.sum() else 0.0
    main_ok = float(np.mean([y[i, FIELDS.index(predicted[i][0])] for i in range(len(items)) if predicted[i]]))
    size_kb = MODEL_PATH.stat().st_size / 1024

    criteria = [
        ("F1 macro mayor que el de las reglas, p < 0,05", f"{f1_model:.3f} vs {f1_rules:.3f}, p = {p_value:.3f}",
         f1_model > f1_rules and p_value < 0.05),
        ("Ningún área con F1 < 0,50 sin justificación",
         ", ".join(f"{f} {v:.2f}" for f, v in zip(FIELDS, per_area_model) if v < 0.5) or "ninguna",
         all(v >= 0.5 for v in per_area_model)),
        ("Brecha de F1 entre español e inglés ≤ 0,15", f"es {by_lang['es']:.3f}, en {by_lang['en']:.3f}",
         abs(by_lang["es"] - by_lang["en"]) <= 0.15),
        ("Cobertura ≥ 75 % con precisión ≥ 0,80", f"{coverage:.0%} con precisión {precision_above:.3f}",
         coverage >= 0.75 and precision_above >= 0.80),
        ("Paridad Python y TypeScript", "la verifica la prueba unitaria de JsonFieldClassifier", None),
        ("model.json < 1 MB", f"{size_kb:.0f} KB", size_kb < 1024),
    ]

    errors = [i for i in range(len(items)) if set(predicted[i]) != set(items[i]["fields"])]
    lines = [
        "# Evaluación única sobre el conjunto de prueba",
        "",
        f"Generado el {time.strftime('%d/%m/%Y %H:%M')} por `evaluate.py`.",
        "",
        f"- **Modelo:** `{model['version']}`, entrenado el {model['training']['trainedAt']}.",
        f"- **Prueba:** {len(items)} convocatorias etiquetadas a ciegas por Shamir, sha256 `{test['sha256Ids']}`.",
        f"- **Bootstrap:** {BOOTSTRAP} remuestreos, semilla {SEED}.",
        "",
        "## Resultado",
        "",
        "| | F1 macro | IC 95 % |",
        "|---|---|---|",
        f"| Modelo híbrido | **{f1_model:.3f}** | {ci[0]:.3f}–{ci[1]:.3f} |",
        f"| Reglas de palabras clave | {f1_rules:.3f} | — |",
        "",
        f"Diferencia modelo − reglas: {f1_model - f1_rules:+.3f}, IC 95 % {ci_diff[0]:+.3f} a {ci_diff[1]:+.3f}. "
        f"*Bootstrap* pareado: p = {p_value:.3f}, una cola: proporción de remuestreos donde el modelo no supera a las reglas.",
        "",
        f"El área principal predicha es correcta en el {main_ok:.0%} de las convocatorias clasificadas.",
        "",
        "**Advertencia:** las reglas se escribieron viendo los títulos de las 480 convocatorias, incluidas las de "
        "prueba. Su F1, y en parte el del híbrido, que las usa como rasgo, son optimistas.",
        "",
        "## F1 por área",
        "",
        "| Área | Casos | Modelo | Reglas |",
        "|---|---|---|---|",
    ]
    for k, field in enumerate(FIELDS):
        lines.append(f"| `{field}` | {int(y[:, k].sum())} | {per_area_model[k]:.2f} | {per_area_rules[k]:.2f} |")
    lines += ["", "## Por idioma y fuente", "", "| Grupo | Casos | F1 macro |", "|---|---|---|"]
    for lg in ("es", "en"):
        lines.append(f"| Idioma {lg} | {int((langs == lg).sum())} | {by_lang[lg]:.3f} |")
    for s, (n, v) in by_source.items():
        lines.append(f"| Fuente {s} | {n} | {v:.3f} |")
    lines += [
        "",
        f"Cuando un grupo tiene pocos casos, su F1 macro es inestable: un área sin casos cuenta como 0.",
        "",
        "## Cobertura",
        "",
        f"Con `τ_revisión` = {tau_review}, el {coverage:.0%} queda clasificado sin pasar por revisión, con precisión "
        f"{precision_above:.3f}. El resto va a la cola de revisión del administrador.",
        "",
        "## Criterios de aceptación",
        "",
        "| Criterio | Valor | Cumple |",
        "|---|---|---|",
    ]
    for name, value, ok in criteria:
        lines.append(f"| {name} | {value} | {'pendiente' if ok is None else ('sí' if ok else '**no**')} |")
    lines += ["", f"## Errores ({len(errors)} de {len(items)}; se muestran hasta 20)", "",
              "| Convocatoria | Persona | Modelo | Confianza |", "|---|---|---|---|"]
    for i in errors[:20]:
        lines.append(f"| {items[i]['title'][:80]} | {', '.join(items[i]['fields'])} | "
                     f"{', '.join(predicted[i]) or '— (sin clasificar)'} | {confidence[i]:.2f} |")
    if args.again:
        lines += ["", f"**Nueva ejecución** ({time.strftime('%d/%m/%Y %H:%M')}): {args.again}"]
    REPORT.parent.mkdir(exist_ok=True)
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[8:16] + lines[lines.index("## Criterios de aceptación"):lines.index("## Criterios de aceptación") + 10]))


if __name__ == "__main__":
    main()
