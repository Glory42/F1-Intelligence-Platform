import src.jobs.compute_prediction_accuracy as job
from tests.support.fake_db import FakeConnection


def _gp_item(race_id: int, status: str, predicted: int, winner: int | None, year: int = 2025) -> dict:
    return {
        "race_id": race_id, "race_date": f"{year}-09-07", "status": status, "year": year,
        "predicted_winner_id": predicted, "winner_id": winner,
    }


def _run(monkeypatch, gp: list[dict], sprint: list[dict] | None = None, seasons: list[dict] | None = None) -> dict:
    conn = FakeConnection([gp, sprint or [], [], [], [], seasons or [{"id": 20, "year": 2025}]])
    monkeypatch.setattr(job, "get_conn", lambda: conn)
    written: dict = {}
    monkeypatch.setattr(
        job, "upsert",
        lambda conn, table, rows, conflict_cols: written.update({"table": table, "rows": rows, "conflict": conflict_cols}),
    )
    job.run()
    return written


def _payloads(written: dict) -> list[dict]:
    return [row["payload"].adapted for row in written["rows"]]


class TestRun:
    def test_writes_one_row_per_season_with_the_api_payload(self, monkeypatch):
        written = _run(monkeypatch, [_gp_item(1, "completed", 10, 10), _gp_item(2, "completed", 11, 10)])

        assert written["table"] == "prediction_accuracy"
        assert written["conflict"] == ["season_id"]
        assert written["rows"][0]["season_id"] == 20
        payload = _payloads(written)[0]
        assert payload["year"] == 2025
        assert payload["gp"] == {"races": 2, "correct": 1, "accuracyPct": 50}
        assert payload["overall"] == {"races": 2, "correct": 1, "accuracyPct": 50}
        assert payload["calibration"] is None

    def test_does_not_score_a_race_whose_session_has_not_run(self, monkeypatch):
        written = _run(monkeypatch, [_gp_item(1, "qualifying_done", 10, None)])

        # A season with nothing decided is not written at all.
        assert written["rows"] == []

    def test_scores_a_sprint_once_its_session_is_done(self, monkeypatch):
        written = _run(monkeypatch, [], [{
            "race_id": 3, "race_date": "2025-05-03", "status": "sprint_done", "year": 2025,
            "predicted_winner_id": 11, "winner_id": 11,
        }])

        payload = _payloads(written)[0]
        assert payload["sprint"] == {"races": 1, "correct": 1, "accuracyPct": 100}
        assert payload["overall"]["races"] == 1
