import json
from pathlib import Path

from src.utils.gp_model_v4 import MODEL_SPECS

CATALOG = Path(__file__).resolve().parents[2] / "docs" / "models.json"


def test_model_specs_match_the_shared_catalog():
    """docs/models.json is the copy the API and the web also read: a version's features live there."""
    payload = json.loads(CATALOG.read_text())
    actual = {
        version: {"features": list(spec.features), "legacy": spec.legacy}
        for version, spec in MODEL_SPECS.items()
    }

    assert actual == payload
