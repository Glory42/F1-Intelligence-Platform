"""Season accuracy and GP calibration, mirroring the API's accuracy/calibration helpers.

The ETL writes what the API used to compute on every cold cache miss. `docs/accuracy-cases.json`
pins both implementations to the same numbers; a change on one side must change the fixture.
"""
import math

BANDS = 10
# Probabilities are stored to 5 decimals: a winner rounded to 0 would make the log loss infinite.
MIN_PROBABILITY = 0.00001


def _round4(value: float) -> float:
    # JS Math.round is floor(x + 0.5); Python's round() is banker's rounding, so mirror JS exactly.
    return math.floor(value * 10_000 + 0.5) / 10_000


def _round_int(value: float) -> int:
    return math.floor(value + 0.5)


def _bucket(items: list[dict]) -> dict:
    decided = [item for item in items if item["correct"] is not None]
    correct = sum(1 for item in decided if item["correct"] is True)
    return {
        "races": len(decided),
        "correct": correct,
        "accuracyPct": _round_int(correct / len(decided) * 100) if decided else None,
    }


def accuracy_by_season(items: list[dict], calibration: dict[int, dict] | None = None) -> list[dict]:
    calibration = calibration or {}
    by_year: dict[int, dict[str, list[dict]]] = {}
    for item in items:
        year = int(str(item["raceDate"])[:4])
        bucket = by_year.setdefault(year, {"gp": [], "sprint": []})
        bucket["sprint" if item.get("isSprint") else "gp"].append(item)

    seasons = []
    for year, buckets in by_year.items():
        gp, sprint = buckets["gp"], buckets["sprint"]
        season = {
            "year": year,
            "gp": _bucket(gp),
            "sprint": _bucket(sprint),
            "overall": _bucket(gp + sprint),
            "calibration": calibration.get(year),
        }
        # A season with predictions but no race run yet has nothing to report.
        if season["overall"]["races"] > 0:
            seasons.append(season)
    return sorted(seasons, key=lambda season: -season["year"])


def _score(field: dict[int, float], winner_id: int) -> dict:
    brier = sum((probability - (1 if driver_id == winner_id else 0)) ** 2 for driver_id, probability in field.items())
    return {"brier": brier, "logLoss": -math.log(max(field.get(winner_id, 0), MIN_PROBABILITY))}


def _uniform_field(field: dict[int, float]) -> dict[int, float]:
    return {driver_id: 1 / len(field) for driver_id in field}


def _pole_field(field: dict[int, float], pole_id: int | None, pole_win_rate: float) -> dict[int, float]:
    if pole_id is None or pole_id not in field or len(field) < 2:
        return _uniform_field(field)
    rest = (1 - pole_win_rate) / (len(field) - 1)
    return {driver_id: pole_win_rate if driver_id == pole_id else rest for driver_id in field}


def _bins(races: list[dict]) -> list[dict]:
    bands = [
        {"from": index / BANDS, "predictions": 0, "wins": 0, "probabilitySum": 0.0}
        for index in range(BANDS)
    ]
    for race in races:
        for driver_id, probability in race["field"].items():
            band = bands[min(BANDS - 1, int(math.floor(probability * BANDS + 1e-9)))]
            band["predictions"] += 1
            band["wins"] += 1 if driver_id == race["winnerId"] else 0
            band["probabilitySum"] += probability
    return [
        {**band, "probabilitySum": _round4(band["probabilitySum"])}
        for band in bands
        if band["predictions"] > 0
    ]


def _mean(races: list[dict], forecast) -> dict:
    scores = [_score(forecast(race), race["winnerId"]) for race in races]
    return {
        "brier": _round4(sum(score["brier"] for score in scores) / len(scores)),
        "logLoss": _round4(sum(score["logLoss"] for score in scores) / len(scores)),
    }


def calibration_by_season(probabilities: list[dict], winners: list[dict], poles: list[dict]) -> dict[int, dict]:
    winner_of = {row["raceId"]: row["driverId"] for row in winners}
    pole_of = {row["raceId"]: row["driverId"] for row in poles}
    fields: dict[int, dict] = {}
    for row in probabilities:
        race = fields.setdefault(row["raceId"], {"year": row["year"], "field": {}})
        race["field"][row["driverId"]] = float(row["winProbability"])

    races = []
    for race_id, race in fields.items():
        winner_id = winner_of.get(race_id)
        if winner_id is not None and winner_id in race["field"]:
            races.append({
                "year": race["year"],
                "field": race["field"],
                "winnerId": winner_id,
                "poleId": pole_of.get(race_id),
            })

    with_pole = [race for race in races if race["poleId"] is not None]
    pole_win_rate = (
        sum(1 for race in with_pole if race["poleId"] == race["winnerId"]) / len(with_pole)
        if with_pole else 0.0
    )

    by_year: dict[int, list[dict]] = {}
    for race in races:
        by_year.setdefault(race["year"], []).append(race)

    return {
        year: {
            "races": len(season_races),
            "poleWinRate": _round4(pole_win_rate),
            "bins": _bins(season_races),
            "model": _mean(season_races, lambda race: race["field"]),
            "pole": _mean(season_races, lambda race: _pole_field(race["field"], race["poleId"], pole_win_rate)),
            "uniform": _mean(season_races, lambda race: _uniform_field(race["field"])),
        }
        for year, season_races in by_year.items()
    }
