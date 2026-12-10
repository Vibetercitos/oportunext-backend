"""Features and decision rule of the field classifier (design D2-D4).

Shipped model (hybrid, D2): per area
    p = sigmoid(bias + sum_i w_i * v_i + sum_k u_k * RULES_WEIGHT * r_k)
where v is the e5 vector (384, from embed.mjs or the API embedder) and r_k is 1
when the keyword rules (rules.mjs) mark area k. Calibration is folded into w, u
and bias. JsonFieldClassifier (TypeScript) reproduces HybridModel; the parity
fixtures check both agree within 1e-6 (same summation order: vector, rules, bias).

The n-gram functions below are kept only for the comparison baseline in train.py
(the original design): text = title + " · " + institution, normalized with NFD,
character n-grams 3..5 per padded word and words 1..2, binary L2-normalized.
"""

from __future__ import annotations

import json
import math
import re
import unicodedata

FIELDS = [
    "natural_sciences",
    "engineering",
    "medical_sciences",
    "agricultural_sciences",
    "social_sciences",
    "humanities",
    "any_field",
]
CHAR_MIN, CHAR_MAX = 3, 5
_NON_ALNUM = re.compile(r"[^a-z0-9]+")


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if not 0x300 <= ord(ch) <= 0x36F)
    return _NON_ALNUM.sub(" ", text.lower()).strip()


def text_of(title: str, institution: str) -> str:
    return normalize(f"{title} · {institution}")


def extract(text: str) -> set[str]:
    """Feature names of an already normalized text."""
    features: set[str] = set()
    words = text.split()
    for word in words:
        padded = f" {word} "
        for n in range(CHAR_MIN, CHAR_MAX + 1):
            for start in range(max(1, len(padded) - n + 1)):
                features.add("c:" + padded[start : start + n])
    tokens = [w for w in words if len(w) >= 2]
    features.update("w:" + t for t in tokens)
    features.update(f"w:{a} {b}" for a, b in zip(tokens, tokens[1:]))
    return features


def build_vocabulary(texts: list[str], min_df: int) -> list[str]:
    counts: dict[str, int] = {}
    for text in texts:
        for feature in extract(text):
            counts[feature] = counts.get(feature, 0) + 1
    return sorted(f for f, c in counts.items() if c >= min_df)


def vectorize(texts: list[str], vocabulary: list[str]):
    """Sparse CSR matrix (scipy) of L2-normalized binary features."""
    from scipy.sparse import csr_matrix

    index = {f: i for i, f in enumerate(vocabulary)}
    rows, cols, vals = [], [], []
    for row, text in enumerate(texts):
        found = sorted(index[f] for f in extract(text) if f in index)
        if found:
            value = 1 / math.sqrt(len(found))
            rows += [row] * len(found)
            cols += found
            vals += [value] * len(found)
    return csr_matrix((vals, (rows, cols)), shape=(len(texts), len(vocabulary)))


def binary(texts: list[str], vocabulary: list[str]):
    """Same features without normalization (for Naive Bayes)."""
    matrix = vectorize(texts, vocabulary)
    matrix.data[:] = 1.0
    return matrix


def sigmoid(z: float) -> float:
    return 1 / (1 + math.exp(-z)) if z >= 0 else math.exp(z) / (1 + math.exp(z))


def decide(probs: dict[str, float], tau_decision: float) -> list[str]:
    """Decision rule D4: any_field alone, or up to 2 areas with p >= tau; [] when unsure."""
    ranked = sorted(FIELDS, key=lambda f: (-probs[f], FIELDS.index(f)))
    if ranked[0] == "any_field" and probs["any_field"] >= tau_decision:
        return ["any_field"]
    return [f for f in ranked if f != "any_field" and probs[f] >= tau_decision][:2]


RULES_WEIGHT = 0.3


def rule_vector(rule_fields: list[str]) -> list[float]:
    return [RULES_WEIGHT if f in rule_fields else 0.0 for f in FIELDS]


class HybridModel:
    """Predicts from model.json exactly as the TypeScript side will."""

    def __init__(self, model: dict) -> None:
        self.model = model

    @classmethod
    def load(cls, path) -> "HybridModel":
        return cls(json.loads(open(path, encoding="utf-8").read()))

    def probabilities(self, vector: list[float], rule_fields: list[str]) -> dict[str, float]:
        weight = self.model["rulesWeight"]
        probs = {}
        for field in FIELDS:
            w = self.model["weights"][field]
            z = 0.0
            for wi, vi in zip(w["embedding"], vector):
                z += wi * vi
            for k, other in enumerate(FIELDS):
                if other in rule_fields:
                    z += w["rules"][k] * weight
            z += self.model["bias"][field]
            probs[field] = sigmoid(z)
        return probs

    def predict(self, vector: list[float], rule_fields: list[str]) -> tuple[list[str], float]:
        probs = self.probabilities(vector, rule_fields)
        return decide(probs, self.model["thresholds"]["decision"]), max(probs.values())
