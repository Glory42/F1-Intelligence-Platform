"""Recomputes the scorecard's per-season accuracy and calibration into one small row per season.

The API reads `prediction_accuracy` instead of reloading every prediction and feature row on a cold
cache; the raw history endpoint is untouched. Runs after each race (all seasons, ~10 rows, ~4 KB each).
"""
from datetime import datetime, timezone

from psycopg2.extras import Json

from src.db.client import get_conn
from src.utils.logging_utils import log_job_ok
from src.utils.prediction_accuracy import accuracy_by_season, calibration_by_season
from src.utils.upsert import upsert

JOB = "compute_prediction_accuracy"

# A prediction scores once its session has run (the API's isDone per session kind).
GP_DONE = ("completed",)
SPRINT_DONE = ("sprint_done", "qualifying_done", "completed")

_GP_ITEMS = (
    "SELECT r.id AS race_id, r.race_date::text AS race_date, r.status, s.year, "
    "rp.predicted_winner_id, w.driver_id AS winner_id "
    "FROM race_predictions rp "
    "JOIN races r ON r.id = rp.race_id "
    "JOIN seasons s ON s.id = r.season_id "
    "LEFT JOIN race_results w ON w.race_id = rp.race_id AND w.finish_position = 1"
)
_SPRINT_ITEMS = (
    "SELECT r.id AS race_id, r.race_date::text AS race_date, r.status, s.year, "
    "sp.predicted_winner_id, w.driver_id AS winner_id "
    "FROM sprint_predictions sp "
    "JOIN races r ON r.id = sp.race_id "
    "JOIN seasons s ON s.id = r.season_id "
    "LEFT JOIN sprint_results w ON w.race_id = sp.race_id AND w.finish_position = 1"
)
_PROBABILITIES = (
    "SELECT f.race_id AS \"raceId\", s.year, f.driver_id AS \"driverId\", f.win_probability AS \"winProbability\" "
    "FROM driver_prediction_features f "
    "JOIN races r ON r.id = f.race_id "
    "JOIN seasons s ON s.id = r.season_id "
    "WHERE r.status = 'completed'"
)
_WINNERS = (
    "SELECT res.race_id AS \"raceId\", res.driver_id AS \"driverId\" "
    "FROM race_results res JOIN races r ON r.id = res.race_id "
    "WHERE r.status = 'completed' AND res.finish_position = 1"
)
_POLES = (
    "SELECT q.race_id AS \"raceId\", q.driver_id AS \"driverId\" "
    "FROM qualifying_results q JOIN races r ON r.id = q.race_id "
    "WHERE r.status = 'completed' AND q.grid_position = 1"
)


def _items(rows: list[dict], done: tuple[str, ...], is_sprint: bool) -> list[dict]:
    items = []
    for row in rows:
        decided = row["status"] in done and row["winner_id"] is not None
        items.append({
            "raceDate": row["race_date"],
            "isSprint": is_sprint,
            "correct": (row["predicted_winner_id"] == row["winner_id"]) if decided else None,
        })
    return items


def run() -> None:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(_GP_ITEMS)
            items = _items(list(cur.fetchall()), GP_DONE, is_sprint=False)
            cur.execute(_SPRINT_ITEMS)
            items += _items(list(cur.fetchall()), SPRINT_DONE, is_sprint=True)
            cur.execute(_PROBABILITIES)
            probabilities = list(cur.fetchall())
            cur.execute(_WINNERS)
            winners = list(cur.fetchall())
            cur.execute(_POLES)
            poles = list(cur.fetchall())
            cur.execute("SELECT id, year FROM seasons")
            season_ids = {row["year"]: row["id"] for row in cur.fetchall()}
    finally:
        conn.close()

    calibration = calibration_by_season(probabilities, winners, poles)
    now = datetime.now(timezone.utc)
    rows = [
        {"season_id": season_ids[season["year"]], "year": season["year"], "payload": Json(season), "computed_at": now}
        for season in accuracy_by_season(items, calibration)
        if season["year"] in season_ids
    ]

    conn = get_conn()
    try:
        upsert(conn, "prediction_accuracy", rows, ["season_id"])
    finally:
        conn.close()
    log_job_ok(JOB, seasons=len(rows))
