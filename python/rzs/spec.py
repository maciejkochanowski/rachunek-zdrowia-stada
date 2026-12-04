"""Load the versioned model specification (spec/model-spec.json)."""
import json
import os
from functools import lru_cache
from pathlib import Path

_PACKAGED = Path(__file__).resolve().parent / "data" / "model-spec.json"
_REPO = Path(__file__).resolve().parents[2] / "spec" / "model-spec.json"


def spec_path():
    """RZS_SPEC environment variable, else the repository copy, else the copy shipped in the package."""
    env = os.environ.get("RZS_SPEC")
    if env:
        return Path(env)
    return _REPO if _REPO.exists() else _PACKAGED


@lru_cache(maxsize=None)
def load(path=None):
    with open(path or spec_path(), encoding="utf-8") as f:
        return json.load(f)


def value(entry):
    """Spec entries are either plain values or {'value': ..., 'status': ...}."""
    return entry["value"] if isinstance(entry, dict) and "value" in entry else entry


def core_assumptions(spec=None):
    """{'k', 'mj'} as used by the v1.1 model."""
    s = spec or load()
    return {"k": value(s["core"]["k_dead_share"]), "mj": value(s["core"]["feed_energy_mj_me_per_kg"])}
