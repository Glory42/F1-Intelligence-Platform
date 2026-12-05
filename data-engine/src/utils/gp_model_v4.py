"""weighted-v4, the GP winner model: the only place that turns "races before X" into fitted weights and
win probabilities. The live feature job, the backfill, the fit script and the backtest all go through
`training_races` → `fit` → `predict`, so the leak-free rule for weights is the one `before` filter in `fit`.
The committed fit (src/models/gp_v4.json) is written by scripts/fit_model_v4.py and reviewed like code."""
import json
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any, Callable, Optional, Sequence

import numpy as np

from src.utils.conditional_logit import LogitModel, fit_conditional_logit
from src.utils.gp_features_v4 import GP_V4_FEATURES, LEGACY_FEATURES, PRE_QUALI_FEATURES, gp_features
from src.utils.race_history import RaceHistory

GP_V4_MODEL_VERSION = "weighted-v4"
MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "gp_v4.json"
PRE_QUALI_MODEL_VERSION = "pre-quali-v1"
PRE_QUALI_MODEL_PATH = MODEL_PATH.with_name("gp_v4_prequali.json")
# A season opener has no races this season: the pre-quali features run over the new entry list.
PRE_SEASON_MODEL_VERSION = "pre-season-v1"
# 2010–2017 predictions: no lap data, so a smaller feature set and an earlier training start.
LEGACY_MODEL_VERSION = "weighted-legacy-v1"
SPRINT_MODEL_VERSION = "sprint-v3"
LEGACY_TRAIN_FROM_YEAR = 2006
# The 2010+ points table: older eras score finishes differently, so form features start here.
TRAIN_FROM_YEAR = 2010
DEFAULT_L2 = 1.0
# Form looks back up to 40 races and the circuit safety-car rate further: three seasons covers both.
HISTORY_SEASONS = 3


@dataclass(frozen=True)
class ModelSpec:
    """One model version's feature list. docs/models.json is the shared copy the tests pin."""

    features: tuple[str, ...]
    legacy: bool = False


# The only table that names a version's features: the fit, the loader, the backfill and the API's
# mirror all read it, so a version can't be scored with a feature list the other side doesn't know.
MODEL_SPECS: dict[str, ModelSpec] = {
    GP_V4_MODEL_VERSION: ModelSpec(GP_V4_FEATURES),
    LEGACY_MODEL_VERSION: ModelSpec(LEGACY_FEATURES, legacy=True),
    SPRINT_MODEL_VERSION: ModelSpec(GP_V4_FEATURES),
    PRE_QUALI_MODEL_VERSION: ModelSpec(PRE_QUALI_FEATURES),
    PRE_SEASON_MODEL_VERSION: ModelSpec(PRE_QUALI_FEATURES),
}

Field = dict[int, dict[str, float]]  # driver_id → named feature values


def history_start(first_year: int) -> date:
    """Where to start loading history so features for races from `first_year` on see their full lookback."""
    return date(first_year - HISTORY_SEASONS, 1, 1)


@dataclass(frozen=True)
class TrainingRace:
    race_id: int
    race_date: date
    year: int
    field: Field
    winner: int  # driver_id

    def matrix(self, features: tuple[str, ...]) -> np.ndarray:
        return np.array([[self.field[d][f] for f in features] for d in self.field], dtype=float)


def training_races(history: RaceHistory, from_year: int = TRAIN_FROM_YEAR) -> list[TrainingRace]:
    """Every completed GP from `from_year` whose winner is on its qualifying sheet, with its field's
    features computed once, oldest first. Callers narrow it with `fit(..., before=)`."""
    races = sorted(
        (r for r in history.races.values() if r["status"] == "completed" and r["year"] >= from_year),
        key=lambda r: r["race_date"],
    )
    out = []
    for race in races:
        winner = next((r["driver_id"] for r in history.results.get(race["id"], []) if r["finish_position"] == 1), None)
        if winner is None or not history.quali.get(race["id"]):
            continue
        field = gp_features(history, race["id"])
        if winner in field:
            out.append(TrainingRace(race["id"], race["race_date"], race["year"], field, winner))
    return out


def eligible(training: Sequence[TrainingRace], before: Optional[date]) -> list[TrainingRace]:
    return [t for t in training if before is None or t.race_date < before]


def fit(
    training: Sequence[TrainingRace],
    *,
    before: Optional[date] = None,
    features: tuple[str, ...] = GP_V4_FEATURES,
    l2: float = DEFAULT_L2,
) -> LogitModel:
    """Weights fitted only on races dated before `before` (all of them when None)."""
    races = eligible(training, before)
    if not races:
        raise ValueError(f"No completed GPs to fit on before {before}")
    return fit_conditional_logit(
        [(t.matrix(features), list(t.field).index(t.winner)) for t in races], features, l2=l2
    )


@dataclass(frozen=True)
class DriverPrediction:
    driver_id: int
    values: dict[str, float]
    contributions: dict[str, float]
    probability: float
    position: int

    @property
    def score(self) -> float:
        return sum(self.contributions.values())


def predict(
    history: RaceHistory, race_id: int, model: LogitModel, field_of: Callable[[RaceHistory, int], Field] = gp_features,
    temperature: float = 1.0,
) -> list[DriverPrediction]:
    """Every driver on the race's grid sheet (qualifying's, or the sprint's with sprint_features), most likely
    winner first. Temperature > 1 widens the forecast for a season opener."""
    field = field_of(history, race_id)
    probabilities = model.probabilities(field, temperature)
    ranked = sorted(field, key=lambda d: probabilities[d], reverse=True)
    return [
        DriverPrediction(
            driver_id=d,
            values={f: field[d][f] for f in model.features},
            contributions=model.contributions(field[d]),
            probability=probabilities[d],
            position=i + 1,
        )
        for i, d in enumerate(ranked)
    ]


def importance_percentages(model: LogitModel) -> dict[str, int]:
    """Each feature's share of the summed |weight per SD|, as whole percentages that add up to 100
    (largest remainder): what the prediction page shows as the model's weights."""
    total = sum(abs(c) for c in model.coef)
    raw = {f: abs(c) / total * 100 for f, c in zip(model.features, model.coef)}
    out = {f: int(v) for f, v in raw.items()}
    for f in sorted(raw, key=lambda f: out[f] - raw[f])[: 100 - sum(out.values())]:
        out[f] += 1
    return out


@dataclass(frozen=True)
class CommittedFit:
    model: LogitModel
    l2: float
    # The last race the committed weights were fitted on: predicting it or anything earlier is in-sample.
    trained_to: date

    def is_in_sample(self, race_date: date) -> bool:
        return race_date <= self.trained_to


def save_model(
    model: LogitModel, trained_on: dict[str, Any], l2: float, path: Path = MODEL_PATH, version: str = GP_V4_MODEL_VERSION,
) -> None:
    payload = {
        "model_version": version,
        "l2": l2,
        "trained_on": trained_on,
        "features": [
            {"name": f, "mean": float(m), "scale": float(s), "coef": float(c)}
            for f, m, s, c in zip(model.features, model.mean, model.scale, model.coef)
        ],
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) + "\n")


def load_committed(
    path: Path = MODEL_PATH, version: str = GP_V4_MODEL_VERSION, expected: Optional[tuple[str, ...]] = None,
) -> CommittedFit:
    """Refuses a file fitted for a different feature list or model version, so a feature added to the
    code without a refit fails loudly instead of being scored with a missing or misplaced weight."""
    spec = MODEL_SPECS.get(version)
    if spec is None:
        raise ValueError(f"No model spec for {version}")
    expected = expected or spec.features
    payload = json.loads(path.read_text())
    if payload.get("model_version") != version:
        raise ValueError(f"{path.name} holds {payload.get('model_version')}, the code is {version}")
    features = tuple(f["name"] for f in payload["features"])
    if features != expected:
        raise ValueError(f"{path.name} was fitted for {features}, the code computes {expected}: refit it")
    model = LogitModel(
        features=features,
        mean=np.array([f["mean"] for f in payload["features"]]),
        scale=np.array([f["scale"] for f in payload["features"]]),
        coef=np.array([f["coef"] for f in payload["features"]]),
    )
    return CommittedFit(model, float(payload["l2"]), date.fromisoformat(payload["trained_on"]["to_date"]))


def load_pre_quali() -> CommittedFit:
    return load_committed(PRE_QUALI_MODEL_PATH, PRE_QUALI_MODEL_VERSION)
