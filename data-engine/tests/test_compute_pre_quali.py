from datetime import date

import numpy as np
import pytest

from src.jobs import compute_pre_quali
from src.utils import prediction_run
from src.utils.conditional_logit import LogitModel
from src.utils.gp_features_v4 import PRE_QUALI_FEATURES, pre_quali_features, preseason_features
from src.utils.gp_model_v4 import PRE_SEASON_MODEL_VERSION, CommittedFit
from tests.support.fake_db import FakeConnection
from tests.support.race_history import race_row, sample_history

NEXT_RACE = {"id": 3, "race_date": date(2026, 4, 1), "year": 2026, "round_number": 2}
OPENER = {"id": 4, "race_date": date(2027, 3, 1), "year": 2027, "round_number": 1}


def _model() -> LogitModel:
    k = len(PRE_QUALI_FEATURES)
    return LogitModel(PRE_QUALI_FEATURES, np.zeros(k), np.ones(k), np.linspace(0.3, 0.9, k))


def _run(monkeypatch, next_race=NEXT_RACE, trained_to=date(2026, 3, 20)):
    conn = FakeConnection([next_race, []])
    upserts: list[tuple] = []
    monkeypatch.setattr(compute_pre_quali, "get_conn", lambda: conn)
    monkeypatch.setattr(compute_pre_quali, "load_pre_quali", lambda: CommittedFit(_model(), 1.0, trained_to))
    monkeypatch.setattr(prediction_run, "load_history", lambda c, since, until: sample_history())
    monkeypatch.setattr(prediction_run, "upsert",
                        lambda conn, table, rows, conflict, commit=True: upserts.append((table, rows, conflict, commit)))
    compute_pre_quali.run(2)
    return conn, upserts


class TestRun:
    def test_forecasts_the_next_race_over_the_lineup_just_raced(self, monkeypatch):
        conn, upserts = _run(monkeypatch)

        [(table, rows, conflict, commit)] = upserts
        assert (table, conflict, commit) == ("pre_quali_predictions", ["race_id", "driver_id"], False)
        assert {r["race_id"] for r in rows} == {3}
        assert {r["model_version"] for r in rows} == {"pre-quali-v1"}
        expected = _model().probabilities(pre_quali_features(sample_history(), 3))
        assert {r["driver_id"]: r["win_probability"] for r in rows} == pytest.approx(expected, abs=1e-5)
        assert set(rows[0]["features"].adapted) == set(PRE_QUALI_FEATURES)
        assert [r["predicted_position"] for r in rows] == [1, 2, 3]
        assert conn.commits == 1 and conn.closed is True

    def test_drops_drivers_no_longer_in_the_lineup(self, monkeypatch):
        conn, _ = _run(monkeypatch)

        query, params = conn.cursors[-1].executed[-1]
        assert query.startswith("DELETE FROM pre_quali_predictions")
        assert params[0] == 3 and sorted(params[1]) == [1, 2, 3]

    def test_no_race_after_the_final_fixture_does_nothing(self, monkeypatch, capsys):
        conn, upserts = _run(monkeypatch, next_race=None)

        assert upserts == [] and conn.commits == 0
        assert "season's last race" in capsys.readouterr().out

    def test_a_race_inside_the_committed_fit_is_left_alone(self, monkeypatch, capsys):
        _, upserts = _run(monkeypatch, trained_to=date(2026, 4, 1))

        assert upserts == []
        assert "backfill_all_predictions.py --from 2026" in capsys.readouterr().out

    def test_a_season_opener_uses_the_new_entry_list_with_softer_weights(self, monkeypatch):
        history = sample_history()
        history.races[OPENER["id"]] = race_row(4, OPENER["race_date"], status="scheduled", year=2027)
        lineup = [
            {"driver_id": 1, "team_id": 10}, {"driver_id": 2, "team_id": 10},
            {"driver_id": 3, "team_id": 20}, {"driver_id": 4, "team_id": 20},
        ]
        conn = FakeConnection([OPENER, lineup, []])
        upserts: list[tuple] = []
        monkeypatch.setattr(compute_pre_quali, "get_conn", lambda: conn)
        monkeypatch.setattr(compute_pre_quali, "load_pre_quali",
                            lambda: CommittedFit(_model(), 1.0, date(2026, 10, 11)))
        monkeypatch.setattr(prediction_run, "load_history", lambda c, since, until: history)
        monkeypatch.setattr(prediction_run, "upsert",
                            lambda conn, table, rows, conflict, commit=True: upserts.append((table, rows, conflict, commit)))

        compute_pre_quali.run(3)

        [(_, rows, _, _)] = upserts
        assert {r["model_version"] for r in rows} == {PRE_SEASON_MODEL_VERSION}
        field = preseason_features(history, 4, [
            {**r, "grid_position": None,
             **{c: None for c in ("q1_time_ms", "q2_time_ms", "q3_time_ms")}}
            for r in lineup
        ])
        expected = _model().probabilities(field)
        assert {r["driver_id"]: r["win_probability"] for r in rows} == pytest.approx(expected, abs=1e-5)
