"""Agreement of the jury with the human, and jury decision (design D8, task 3.7).

    python3 agreement.py --set test     # decides the jury (reports/acuerdo-prueba.md, data/jury.json)
    python3 agreement.py --set pilot    # informative only (reports/acuerdo-piloto.md): the pilot labels were
                                        # corrected after seeing the LLM labels, so it is not an independent measure

The pilot round 1 (guide v1.0) is kept as reports/piloto-ronda1.md. After it the
guide was clarified (v1.1) and, by Shamir's decision, the jury is measured on the
test set: blind human labels, and LLM labels that never enter training.

Compares each annotator against the human (blind labels from data/human.jsonl,
mode "etiquetar"):

- Krippendorff's alpha with the MASI distance (Passonneau, 2006), for set labels;
- Cohen's kappa per area (binary: has the area or not);
- whether Claude and Gemini fail on the same items (correlated errors, Kim et al. 2025).

An LLM with alpha < 0.667 (Krippendorff's lowest acceptable value) leaves the jury.
Writes reports/piloto.md and data/jury.json. Only the standard library.
"""

from __future__ import annotations

import argparse
import itertools
import json
import time

from jury import DATA, FIELDS, HERE, read_annotator, read_items, read_rules, read_splits

ALPHA_MIN = 0.667


def masi(a: frozenset, b: frozenset) -> float:
    """MASI distance: 1 - Jaccard * monotonicity."""
    if not a and not b:
        return 0.0
    jaccard = len(a & b) / len(a | b)
    if a == b:
        m = 1.0
    elif a <= b or b <= a:
        m = 0.67
    elif a & b:
        m = 0.33
    else:
        m = 0.0
    return 1 - jaccard * m


def alpha(pairs: list[tuple[frozenset, frozenset]]) -> float:
    """Krippendorff's alpha for two coders, every unit coded by both."""
    observed = sum(masi(a, b) for a, b in pairs) / len(pairs)
    values = [v for pair in pairs for v in pair]
    total = sum(masi(x, y) for x, y in itertools.permutations(values, 2))
    expected = total / (len(values) * (len(values) - 1))
    return 1.0 if expected == 0 else 1 - observed / expected


def kappa(xs: list[bool], ys: list[bool]) -> float | None:
    n = len(xs)
    po = sum(x == y for x, y in zip(xs, ys)) / n
    px, py = sum(xs) / n, sum(ys) / n
    pe = px * py + (1 - px) * (1 - py)
    return None if pe == 1 else (po - pe) / (1 - pe)


def fmt(value: float | None) -> str:
    return "—" if value is None else f"{value:.2f}"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--set", choices=["test", "pilot"], default="test")
    which = parser.parse_args().set
    splits = read_splits()
    if splits is None:
        raise SystemExit("falta data/splits.json (corre split.py)")
    pilot = splits[which]  # the items measured (named "pilot" below for history)
    set_name = "conjunto de prueba" if which == "test" else "piloto"
    human = {}
    for line in (DATA / "human.jsonl").read_text(encoding="utf-8").splitlines() if (DATA / "human.jsonl").exists() else []:
        entry = json.loads(line)
        if entry["mode"] == "etiquetar" and entry["id"] in pilot:
            human[entry["id"]] = entry
    missing = [i for i in pilot if i not in human]
    if missing:
        raise SystemExit(f"faltan {len(missing)} de {len(pilot)} convocatorias del {set_name} por etiquetar")

    claude, _ = read_annotator("claude")
    gemini, _ = read_annotator("gemini")
    rules = read_rules()
    gold = {i: frozenset(human[i]["fields"]) for i in pilot}
    annotators = {
        "Claude": {i: frozenset(claude[i]["fields"]) for i in pilot},
        "Gemini": {i: frozenset(gemini[i]["fields"]) for i in pilot},
        "Reglas": {i: frozenset(rules.get(i, [])) for i in pilot},
    }

    lines = [
        f"# Acuerdo de los etiquetadores con la persona: {set_name}",
        "",
        f"Generado el {time.strftime('%d/%m/%Y %H:%M')} por `agreement.py`. "
        f"{len(pilot)} convocatorias del {set_name}, etiquetadas a ciegas por Shamir "
        f"({sum(1 for e in human.values() if e['doubt'])} con duda).",
        "",
        "## Acuerdo global",
        "",
        "α de Krippendorff con distancia MASI. Umbral para quedarse en el jurado: α ≥ 0,667.",
        "",
        "| Etiquetador | α (MASI) | Coincidencia exacta | Queda en el jurado |",
        "|---|---|---|---|",
    ]
    results = {}
    for name, labels in annotators.items():
        a = alpha([(gold[i], labels[i]) for i in pilot])
        exact = sum(gold[i] == labels[i] for i in pilot) / len(pilot)
        results[name] = {"alpha": round(a, 4), "exact": round(exact, 4)}
        verdict = ("no participa (línea base)" if name == "Reglas" else "—" if which == "pilot"
                   else ("sí" if a >= ALPHA_MIN else "**no**"))
        lines.append(f"| {name} | {a:.3f} | {exact:.0%} | {verdict} |")
    a_llm = alpha([(annotators["Claude"][i], annotators["Gemini"][i]) for i in pilot])
    lines += ["", f"Entre Claude y Gemini: α = {a_llm:.3f}.", "", "## κ de Cohen por área", "",
              "| Área | Casos (persona) | Claude | Gemini | Reglas |", "|---|---|---|---|---|"]
    for field in FIELDS:
        truth = [field in gold[i] for i in pilot]
        row = [kappa(truth, [field in annotators[n][i] for i in pilot]) for n in annotators]
        lines.append(f"| `{field}` | {sum(truth)} | " + " | ".join(fmt(k) for k in row) + " |")

    wrong = {n: {i for i in pilot if annotators[n][i] != gold[i]} for n in ("Claude", "Gemini")}
    both = wrong["Claude"] & wrong["Gemini"]
    same = {i for i in both if annotators["Claude"][i] == annotators["Gemini"][i]}
    expected_both = len(wrong["Claude"]) * len(wrong["Gemini"]) / len(pilot)
    lines += [
        "", "## ¿Fallan en las mismas convocatorias?", "",
        f"- Claude falla en {len(wrong['Claude'])} y Gemini en {len(wrong['Gemini'])}.",
        f"- Fallan los dos en {len(both)} (si fueran independientes, se esperarían {expected_both:.1f}).",
        f"- En {len(same)} de esas, los dos dan **la misma** etiqueta equivocada: el jurado la aceptaría sin "
        "pasar por la persona. Por eso se revisa al azar el 10 % de lo aceptado.",
        "", "### Desacuerdos con la persona", "",
        "| Convocatoria | Persona | Claude | Gemini |", "|---|---|---|---|",
    ]
    titles = {r["id"]: r["title"] for r in read_items()}
    for i in sorted(wrong["Claude"] | wrong["Gemini"]):
        cell = lambda s: ", ".join(sorted(s)) or "—"
        lines.append(f"| {titles[i][:70]} | {cell(gold[i])} | {cell(annotators['Claude'][i])} | {cell(annotators['Gemini'][i])} |")

    members = [n.lower() for n in ("Claude", "Gemini") if results[n]["alpha"] >= ALPHA_MIN]
    lines += ["", "## Decisión", ""]
    if which == "pilot":
        lines.append("Informativo: el jurado se decide sobre el conjunto de prueba (`--set test`).")
        members = []
    elif not members:
        lines.append("Ningún LLM llega al umbral: se revisa la guía con los desacuerdos de arriba y se repite el piloto. "
                     "`data/jury.json` no se escribe.")
    else:
        lines.append(f"Quedan en el jurado: {', '.join(members)}. "
                     + ("Se aceptan las coincidencias entre los dos; los desacuerdos los resuelve Shamir."
                        if len(members) == 2 else
                        "Con un solo LLM, se acepta solo cuando coincide con las reglas; el resto lo resuelve Shamir."))
        (DATA / "jury.json").write_text(json.dumps(
            {"members": members, "alphaMin": ALPHA_MIN, "pilot": results, "createdAt": time.strftime("%Y-%m-%dT%H:%M:%S%z")},
            indent=1))
    (HERE / "reports").mkdir(exist_ok=True)
    report = HERE / "reports" / ("acuerdo-prueba.md" if which == "test" else "acuerdo-piloto.md")
    report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[:14]))
    print(f"\nInforme completo en reports/{report.name}; jurado: {members or 'sin decidir'}")


if __name__ == "__main__":
    main()
