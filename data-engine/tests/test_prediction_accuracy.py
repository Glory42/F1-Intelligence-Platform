import json
from pathlib import Path

from src.utils.prediction_accuracy import accuracy_by_season, calibration_by_season

CASES = json.loads((Path(__file__).resolve().parents[2] / 'docs' / 'accuracy-cases.json').read_text())


def _calibration() -> dict:
    return calibration_by_season(
        CASES['calibration']['probabilities'],
        CASES['calibration']['winners'],
        CASES['calibration']['poles'],
    )


class TestCalibration:
    def test_scores_a_season_exactly_as_the_api_does(self):
        calibration = {str(year): season for year, season in _calibration().items()}

        assert calibration == CASES['expected']['calibration']

    def test_keeps_the_pole_win_rate_global_across_seasons(self):
        assert _calibration()[2024]['poleWinRate'] == 1


class TestAccuracy:
    def test_buckets_and_attaches_calibration_like_the_api(self):
        seasons = accuracy_by_season(CASES['history'], _calibration())

        assert seasons == CASES['expected']['seasons']

    def test_drops_a_season_with_no_decided_race(self):
        seasons = accuracy_by_season(CASES['history'])

        assert [season['year'] for season in seasons] == [2025, 2024]
