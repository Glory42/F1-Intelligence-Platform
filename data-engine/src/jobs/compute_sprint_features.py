"""sprint-v3: weighted-v4's committed GP weights applied to the sprint's own grid and SQ pace
(gp_features_v4.sprint_features), written with the predicted sprint winner in one transaction.
scripts/backtest_sprint.py chose it: refitting on sprints didn't beat it, and the hand-weighted sprint-v2
scored 1.2 log loss per sprint worse (ADR 0014)."""
from src.db.client import get_conn
from src.utils.gp_features_v4 import sprint_features
from src.utils.gp_model_v4 import SPRINT_MODEL_VERSION, load_committed
from src.utils.prediction_run import PredictionJob, PredictionWrite, prediction_for

SPRINT_WRITE = PredictionWrite(
    version=SPRINT_MODEL_VERSION,
    features_table="driver_sprint_features",
    predictions_table="sprint_predictions",
)


def run(race_id: int) -> None:
    print(f"[compute_sprint_features] race_id={race_id}")
    committed = load_committed()
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT race_date, EXTRACT(YEAR FROM race_date)::int AS year FROM races WHERE id = %s",
                        (race_id,))
            race = cur.fetchone()
        if not race:
            raise ValueError(f"Race {race_id} not found")
        predictions = prediction_for(conn, race_id, race, PredictionJob(SPRINT_WRITE, committed, sprint_features))
        if predictions is None:
            return
        top = predictions[0]
        print(f"  {len(predictions)} drivers ({SPRINT_MODEL_VERSION}); predicted sprint winner "
              f"driver_id={top.driver_id} (p={top.probability:.3f})")
    finally:
        conn.close()
