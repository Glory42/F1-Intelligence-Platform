"""The one path that turns a fitted model into a stored Prediction: row shape, stale-row cleanup and
the committed-fit guard. Each job supplies a spec; none imports another job for its storage."""
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Optional

import numpy as np
from psycopg2.extras import Json

from src.utils.finishing_order import podium_probabilities
from src.utils.gp_features_v4 import gp_features
from src.utils.gp_model_v4 import CommittedFit, DriverPrediction, history_start, predict
from src.utils.race_history import RaceHistory, load_history
from src.utils.upsert import upsert

FieldOf = Callable[[RaceHistory, int], dict[int, dict[str, float]]]


@dataclass(frozen=True)
class PredictionWrite:
    version: str
    features_table: str
    predictions_table: Optional[str]
    podium: bool = False
    # pre-quali tags every driver row; the GP and sprint tag their single winner row.
    version_per_driver: bool = False


@dataclass(frozen=True)
class PredictionJob:
    write: PredictionWrite
    committed: CommittedFit
    field_of: FieldOf = gp_features


def model_rows(race_id: int, predictions: list[DriverPrediction]) -> list[dict[str, Any]]:
    """The row shape both v4-based models store: each feature's value and contribution, score, probability, rank."""
    return [
        {
            "race_id": race_id,
            "driver_id": p.driver_id,
            "features": Json({
                f: {"value": round(p.values[f], 5), "contribution": round(p.contributions[f], 5)} for f in p.values
            }),
            "raw_weighted_score": round(p.score, 6),
            "win_probability": round(p.probability, 5),
            "predicted_position": p.position,
        }
        for p in predictions
    ]


def prediction_rows(race_id: int, predictions: list[DriverPrediction]) -> list[dict[str, Any]]:
    podium = podium_probabilities(np.array([p.probability for p in predictions]), seed=race_id)
    return [{**row, "podium_probability": round(float(p), 5)} for row, p in zip(model_rows(race_id, predictions), podium)]


def write_prediction(
    conn: Any, race_id: int, predictions: list[DriverPrediction], write: PredictionWrite,
) -> None:
    """Every driver's row and, unless the version tags rows itself, the predicted winner, in one transaction."""
    rows = prediction_rows(race_id, predictions) if write.podium else model_rows(race_id, predictions)
    if write.version_per_driver:
        rows = [{**row, "model_version": write.version} for row in rows]
    upsert(conn, write.features_table, rows, ["race_id", "driver_id"], commit=False)
    with conn.cursor() as cur:
        cur.execute(
            f"DELETE FROM {write.features_table} WHERE race_id = %s AND NOT (driver_id = ANY(%s))",
            (race_id, [r["driver_id"] for r in rows]),
        )
    if write.predictions_table is not None:
        upsert(conn, write.predictions_table, [{
            "race_id": race_id,
            "predicted_winner_id": rows[0]["driver_id"],
            "computed_at": datetime.now(timezone.utc),
            "model_version": write.version,
        }], ["race_id"], commit=False)
    conn.commit()


def prediction_for(
    conn: Any, race_id: int, race: dict[str, Any], job: PredictionJob,
) -> Optional[list[DriverPrediction]]:
    """The committed-fit guard, history window, predict and write every live Prediction job shares."""
    if job.committed.is_in_sample(race["race_date"]):
        print(f"  [SKIP] race {race_id} is inside the committed fit (trained to {job.committed.trained_to}): "
              f"run scripts/backfill_all_predictions.py --from {race['year']} to rebuild it out-of-sample")
        return None
    history = load_history(conn, since=history_start(race["year"]), until=race["race_date"])
    predictions = predict(history, race_id, job.committed.model, job.field_of)
    write_prediction(conn, race_id, predictions, job.write)
    return predictions
