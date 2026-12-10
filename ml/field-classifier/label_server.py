"""Labeling page for the human annotator (design D8, task 3.6).

    python3 label_server.py            # http://127.0.0.1:8765

Modes:
- etiquetar: pilot, then test set, blind. The server never sends jury labels
  in this mode, not even in the JSON the page receives.
- resolver: training items where the jury disagrees. Shows every proposal.
- revisar: a random 10 % of what the jury accepted. If more than 10 % of that
  sample is corrected, the queue grows to everything accepted.
- sospechosas: training labels flagged by cleanlab (suspects.py writes
  data/suspects.json). The current label comes selected; Enter keeps it.

resolver and revisar open only after agreement.py writes data/jury.json
(which LLMs stay in the jury after the pilot).

Every save is appended to data/human.jsonl (the last entry per id and mode
wins), so progress survives restarts. "Exportar" writes data/labels.csv.

Only the standard library; it listens on 127.0.0.1 only.
"""

from __future__ import annotations

import csv
import io
import json
import math
import random
import time
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from jury import DATA, FIELDS, HERE, read_annotator, read_items, read_rules, read_splits, validate_fields

PORT = 8765
SEED = 20261210
REVIEW_SHARE = 0.10
HUMAN_LOG = DATA / "human.jsonl"
GUIDE = HERE / "GUIA_ETIQUETADO.md"


def guide_version() -> str | None:
    text = GUIDE.read_text(encoding="utf-8")
    return text.split("Versión ", 1)[1].split(" ", 1)[0] if "Versión " in text else None


def read_human() -> dict[tuple[str, str], dict]:
    entries: dict[tuple[str, str], dict] = {}
    if HUMAN_LOG.exists():
        for line in HUMAN_LOG.read_text(encoding="utf-8").splitlines():
            if line.strip():
                entry = json.loads(line)
                entries[(entry["mode"], entry["id"])] = entry
    return entries


def read_suspects() -> list[dict]:
    path = DATA / "suspects.json"
    return json.loads(path.read_text(encoding="utf-8"))["suspects"] if path.exists() else []


MODES = ("etiquetar", "resolver", "revisar", "sospechosas")


def read_jury() -> dict | None:
    path = DATA / "jury.json"
    return json.loads(path.read_text()) if path.exists() else None


class Dataset:
    """Everything the queues need, rebuilt on each request (small files)."""

    def __init__(self) -> None:
        self.items = {item["id"]: item for item in read_items()}
        self.splits = read_splits()
        self.jury = read_jury()
        self.claude, _ = read_annotator("claude")
        self.gemini, _ = read_annotator("gemini")
        self.rules = read_rules()
        self.human = read_human()
        self.suspects = {s["id"]: s for s in read_suspects()}

    def jury_fields(self, item_id: str) -> dict[str, list[str]]:
        proposals = {"claude": self.claude.get(item_id), "gemini": self.gemini.get(item_id)}
        return {name: p["fields"] for name, p in proposals.items() if p}

    def agreed(self, item_id: str) -> list[str] | None:
        """The accepted label when the jury members agree, otherwise None."""
        members = self.jury["members"]
        first = self.jury_fields(item_id).get(members[0]) or []
        votes = [sorted(self.jury_fields(item_id).get(m) or []) for m in members]
        if len(members) == 1:  # a single LLM left: it must agree with the rules
            votes.append(sorted(self.rules.get(item_id, [])))
        # keep the first member's order: its first area is the main one
        return list(first) if first and all(v == votes[0] for v in votes) else None

    def pool(self) -> list[str]:
        """Training items labeled by the jury (the pilot is labeled blind by the human)."""
        pilot = set(self.splits["pilot"])
        return [i for i in self.splits["train"] if i not in pilot]

    def queue(self, mode: str) -> list[str]:
        if mode == "etiquetar":
            pilot = list(self.splits["pilot"])
            test = list(self.splits["test"])
            random.Random(SEED).shuffle(pilot)
            random.Random(SEED + 1).shuffle(test)
            return pilot + test
        if mode == "resolver":
            return [i for i in self.pool() if self.agreed(i) is None]
        if mode == "revisar":
            accepted = [i for i in self.pool() if self.agreed(i) is not None]
            sample = random.Random(SEED).sample(accepted, math.ceil(len(accepted) * REVIEW_SHARE))
            done = [self.human[("revisar", i)] for i in sample if ("revisar", i) in self.human]
            if len(done) == len(sample) and sum(e["corrected"] for e in done) > REVIEW_SHARE * len(sample):
                return sample + [i for i in accepted if i not in set(sample)]
            return sample
        if mode == "sospechosas":
            return list(self.suspects)
        raise ValueError(mode)

    def card(self, mode: str, item_id: str) -> dict:
        item = self.items[item_id]
        card = {
            "id": item_id,
            "title": item["title"],
            "institution": item["institution"],
            "source": item["source"],
            "set": "prueba" if mode == "etiquetar" and item_id in set(self.splits["test"]) else
                   "piloto" if mode == "etiquetar" else "entrenamiento",
            "saved": self.human.get((mode, item_id)),
        }
        if mode == "resolver":
            card["proposals"] = [
                {"by": name, "fields": p["fields"], "reason": p.get("reason", ""), "doubt": p.get("doubt", False)}
                for name, p in (("Claude", self.claude.get(item_id)), ("Gemini", self.gemini.get(item_id))) if p
            ] + [{"by": "Reglas", "fields": self.rules.get(item_id, []), "reason": "palabras clave", "doubt": False}]
        if mode == "revisar":
            card["juryFields"] = self.agreed(item_id)
        if mode == "sospechosas":
            suspect = self.suspects[item_id]
            card["juryFields"] = self.current_label(item_id)
            card["proposals"] = [
                {"by": "Actual", "fields": card["juryFields"], "reason": f"etiqueta de «{suspect['currentMode']}»",
                 "doubt": False},
                {"by": "Modelo", "fields": suspect["suggestion"],
                 "reason": "probabilidades: " + ", ".join(f"{f} {p:.2f}" for f, p in sorted(
                     suspect["probabilities"].items(), key=lambda kv: -kv[1])[:3]), "doubt": False},
            ]
        return card

    def current_label(self, item_id: str) -> list[str]:
        """The label before the suspects review (human entry, else the jury's)."""
        for mode in ("etiquetar", "resolver", "revisar"):
            if (mode, item_id) in self.human:
                return self.human[(mode, item_id)]["fields"]
        return self.agreed(item_id) or []

    def state(self) -> dict:
        modes = {}
        for mode in MODES:
            if (self.splits is None or (mode != "etiquetar" and self.jury is None)
                    or (mode == "sospechosas" and not self.suspects)):
                modes[mode] = {"open": False, "total": 0, "done": 0}
                continue
            queue = self.queue(mode)
            done = [i for i in queue if (mode, i) in self.human]
            modes[mode] = {
                "open": True,
                "total": len(queue),
                "done": len(done),
                "doubts": sum(1 for i in done if self.human[(mode, i)]["doubt"]),
            }
            if mode in ("revisar", "sospechosas"):
                modes[mode]["corrected"] = sum(1 for i in done if self.human[(mode, i)]["corrected"])
        return {"modes": modes, "guideVersion": guide_version(), "fields": FIELDS}

    def final_labels(self) -> tuple[list[dict], int]:
        """One row per item with its reference label, and how many are still pending."""
        rows, pending = [], 0
        test = set(self.splits["test"])
        for item_id in self.items:
            split = "test" if item_id in test else "train"
            entry = (self.human.get(("sospechosas", item_id)) or self.human.get(("etiquetar", item_id))
                     or self.human.get(("resolver", item_id)) or self.human.get(("revisar", item_id)))
            if entry:
                rows.append({"id": item_id, "fields": "|".join(entry["fields"]), "doubt": str(entry["doubt"]).lower(),
                             "note": entry["note"], "split": split, "mode": entry["mode"],
                             "labeled_at": entry["labeledAt"]})
                continue
            accepted = self.agreed(item_id) if self.jury and split == "train" else None
            if accepted and item_id not in set(self.splits["pilot"]):
                rows.append({"id": item_id, "fields": "|".join(accepted), "doubt": "false", "note": "",
                             "split": split, "mode": "jurado", "labeled_at": ""})
            else:
                pending += 1
        return rows, pending


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args) -> None:  # keep the console quiet
        pass

    def send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def json(self, payload, status: int = HTTPStatus.OK) -> None:
        self.send(status, json.dumps(payload, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def do_GET(self) -> None:
        path, _, query = self.path.partition("?")
        params = dict(p.split("=", 1) for p in query.split("&") if "=" in p)
        if path == "/":
            self.send(HTTPStatus.OK, (HERE / "labeler.html").read_bytes(), "text/html; charset=utf-8")
        elif path == "/guide":
            self.send(HTTPStatus.OK, GUIDE.read_bytes(), "text/plain; charset=utf-8")
        elif path == "/api/state":
            self.json(Dataset().state())
        elif path == "/api/queue":
            data, mode = Dataset(), params.get("mode", "")
            if mode not in MODES or not data.state()["modes"][mode]["open"]:
                return self.json({"error": "modo no disponible"}, HTTPStatus.BAD_REQUEST)
            self.json([data.card(mode, i) for i in data.queue(mode)])
        else:
            self.send(HTTPStatus.NOT_FOUND, b"not found", "text/plain")

    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        if self.path == "/api/label":
            data = Dataset()
            mode, item_id = body.get("mode"), body.get("id")
            if mode not in MODES or item_id not in data.queue(mode):
                return self.json({"error": "convocatoria fuera de la cola"}, HTTPStatus.BAD_REQUEST)
            fields = list(body.get("fields") or [])
            problem = validate_fields(fields)
            if problem:
                return self.json({"error": problem}, HTTPStatus.BAD_REQUEST)
            entry = {
                "id": item_id,
                "mode": mode,
                "fields": fields,
                "doubt": bool(body.get("doubt")),
                "note": str(body.get("note") or "").strip(),
                "labeledAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                "guideVersion": guide_version(),
            }
            if mode == "revisar":
                entry["corrected"] = sorted(fields) != sorted(data.agreed(item_id) or [])
            if mode == "sospechosas":
                entry["corrected"] = sorted(fields) != sorted(data.current_label(item_id))
            with open(HUMAN_LOG, "a", encoding="utf-8") as log:
                log.write(json.dumps(entry, ensure_ascii=False) + "\n")
            self.json({"saved": entry, "state": Dataset().state()})
        elif self.path == "/api/export":
            data = Dataset()
            if data.splits is None:
                return self.json({"error": "falta data/splits.json"}, HTTPStatus.BAD_REQUEST)
            rows, pending = data.final_labels()
            buffer = io.StringIO()
            writer = csv.DictWriter(buffer, fieldnames=["id", "fields", "doubt", "note", "split", "mode", "labeled_at"])
            writer.writeheader()
            writer.writerows(rows)
            (DATA / "labels.csv").write_text(buffer.getvalue(), encoding="utf-8")
            self.json({"rows": len(rows), "pending": pending,
                       "doubts": sum(1 for r in rows if r["doubt"] == "true")})
        else:
            self.send(HTTPStatus.NOT_FOUND, b"not found", "text/plain")


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Página de etiquetado en http://127.0.0.1:{PORT}  (Ctrl+C para salir)")
    server.serve_forever()


if __name__ == "__main__":
    main()
