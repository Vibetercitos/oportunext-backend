"""Gemini annotator of the labeling jury (design D8/D9).

    python3 ml/field-classifier/annotate_gemini.py [--limit N]

Reads data/items.csv (id, title, institution only), the guide and the prompt,
and writes one raw JSON file per batch in raw/gemini/. Batches already written
are skipped, so the script can be resumed. The API key is read from
~/.config/oportunext/gemini.env (GEMINI_API_KEY) and never printed.

Only the standard library is used.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import pathlib
import time
import urllib.error
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
MODEL = "gemini-3.6-flash"  # pinned: never a -latest alias; "gemini-3.5-flash" resolved to 3.6 on 10/12/2026
BATCH_SIZE = 50
FIELDS = [
    "natural_sciences",
    "engineering",
    "medical_sciences",
    "agricultural_sciences",
    "social_sciences",
    "humanities",
    "any_field",
]
ENDPOINT = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"


def api_key() -> str:
    env = pathlib.Path.home() / ".config" / "oportunext" / "gemini.env"
    for line in env.read_text().splitlines():
        if line.startswith("GEMINI_API_KEY="):
            return line.split("=", 1)[1].strip()
    raise SystemExit(f"GEMINI_API_KEY no está en {env}")


def response_schema() -> dict:
    return {
        "type": "ARRAY",
        "items": {
            "type": "OBJECT",
            "properties": {
                "id": {"type": "STRING"},
                "fields": {
                    "type": "ARRAY",
                    "items": {"type": "STRING", "enum": FIELDS},
                    "minItems": 1,
                    "maxItems": 2,
                },
                "doubt": {"type": "BOOLEAN"},
                "note": {"type": "STRING"},
                "reason": {"type": "STRING"},
            },
            "required": ["id", "fields", "doubt", "note", "reason"],
            "propertyOrdering": ["id", "fields", "doubt", "note", "reason"],
        },
    }


def call(prompt: str, key: str) -> dict:
    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0,
            "responseMimeType": "application/json",
            "responseSchema": response_schema(),
        },
    }
    request = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
    )
    # Free tier: 5 requests per minute and 20 per day, and failed requests also count.
    # So at most 3 attempts with long pauses, and a 429 stops the run instead of burning the daily quota.
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=180) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            detail = error.read()[:300]
            if error.code == 429:
                raise SystemExit(f"Gemini: cuota agotada (HTTP 429). Reintentar después del reinicio diario. {detail!r}")
            if error.code in (500, 503) and attempt < 2:
                time.sleep(60)
                continue
            raise SystemExit(f"Gemini respondió HTTP {error.code}: {detail!r}")
        except (urllib.error.URLError, ConnectionError, TimeoutError) as error:
            if attempt < 2:
                time.sleep(60)
                continue
            raise SystemExit(f"Gemini no respondió: {error}")
    raise SystemExit("Gemini no respondió tras 3 intentos")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=None, help="only the first N items (smoke test)")
    parser.add_argument("--chunk", type=int, default=BATCH_SIZE,
                        help="items per request; a batch file still holds BATCH_SIZE items (smaller requests get through when the model is overloaded)")
    args = parser.parse_args()

    with open(HERE / "data" / "items.csv", newline="") as file:
        items = [{"id": r["id"], "title": r["title"], "institution": r["institution"]} for r in csv.DictReader(file)]
    if args.limit:
        items = items[: args.limit]
    guide = (HERE / "GUIA_ETIQUETADO.md").read_text()
    template = (HERE / "prompts" / "annotator.md").read_text()
    out_dir = HERE / "raw" / "gemini"
    out_dir.mkdir(parents=True, exist_ok=True)
    key = api_key()

    for start in range(0, len(items), BATCH_SIZE):
        batch = items[start : start + BATCH_SIZE]
        target = out_dir / f"batch-{start // BATCH_SIZE:03d}.json"
        if target.exists():
            continue
        labels, usage, model_version = [], [], None
        for offset in range(0, len(batch), args.chunk):
            chunk = batch[offset : offset + args.chunk]
            prompt = template.replace("{{GUIDE}}", guide).replace(
                "{{ITEMS}}", json.dumps(chunk, ensure_ascii=False, indent=1)
            )
            reply = call(prompt, key)
            text = reply["candidates"][0]["content"]["parts"][0]["text"]
            labels += json.loads(text)
            usage.append(reply.get("usageMetadata"))
            model_version = reply.get("modelVersion")
            if offset + args.chunk < len(batch):
                time.sleep(15)
        if [label["id"] for label in labels] != [item["id"] for item in batch]:
            raise SystemExit(f"{target.name}: los id de la respuesta no coinciden con el lote")
        target.write_text(
            json.dumps(
                {
                    "model": MODEL,
                    "modelVersion": model_version,
                    "itemsPerRequest": args.chunk,
                    "temperature": 0,
                    "guideVersion": guide.split("Versión ", 1)[1].split(" ", 1)[0] if "Versión " in guide else None,
                    "createdAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                    "usage": usage[0] if len(usage) == 1 else usage,
                    "labels": labels,
                },
                ensure_ascii=False,
                indent=1,
            )
        )
        print(f"{target.name}: {len(labels)} etiquetas")
        time.sleep(15)  # stay under 5 requests per minute


if __name__ == "__main__":
    main()
