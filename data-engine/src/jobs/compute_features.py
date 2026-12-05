"""weighted-v4 GP Prediction for one race: the committed fit applied to gp_features_v4, written as one
transaction (each driver's feature values and contributions, win probability and rank, and the predicted
winner), so a reader never sees features without probabilities or a field with a dropped driver in it."""
from src.db.client import get_conn
from src.utils.gp_model_v4 import GP_V4_MODEL_VERSION, load_committed
from src.utils.prediction_run import PredictionJob, PredictionWrite, prediction_for

GP_WRITE = PredictionWrite(
    version=GP_V4_MODEL_VERSION,
    features_table="driver_prediction_features",
    predictions_table="race_predictions",
    podium=True,
)


def run(race_id: int) -> None:
    print(f"[compute_features] race_id={race_id}")
    committed = load_committed()
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT race_date, EXTRACT(YEAR FROM race_date)::int AS year FROM races WHERE id = %s",
                        (race_id,))
            race = cur.fetchone()
        if not race:
            raise ValueError(f"Race {race_id} not found")
        predictions = prediction_for(conn, race_id, race, PredictionJob(GP_WRITE, committed))
        if predictions is None:
            return
        top = predictions[0]
        print(f"  {len(predictions)} drivers ({GP_V4_MODEL_VERSION}); predicted winner driver_id={top.driver_id} "
              f"(p={top.probability:.3f})")
    finally:
        conn.close()
