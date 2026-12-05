"""Walk-forward backtest of the GP winner model against the local snapshot (scripts/backtest_snapshot.py),
never Neon. Every race is predicted from races before it only: features come from race_history as of the
race, and each candidate is refit before every test race on earlier races (from --train-from). Writes
nothing. The v3 baseline numbers this replaced are in docs/prediction-model.md § Backtest.
--places also scores weighted-v4's P(podium) / P(points) (utils/finishing_order) at each PLACE_DISCOUNTS value
against the grid baseline. Usage: python scripts/backtest.py [--from 2018] [--to 2026] [--train-from 2010]
[--reference NAME] [--places] [--json]"""
import argparse
import datetime
import json
import os
import pathlib
import sys
from collections import defaultdict
from dataclasses import dataclass
from typing import Any

import numpy as np
import psycopg2
import psycopg2.extras

sys.path.insert(0, ".")

from src.utils.backtest import (
    GridPlaceRates, GridWinRates, calibration_table, paired_difference, place_metrics, race_metrics, summarize,
)
from src.utils.finishing_order import PODIUM_PLACES, finishing_order_forecast
from src.utils.gp_features_v4 import GP_V4_FEATURES, LEGACY_FEATURES, PRE_QUALI_FEATURES
from src.utils.gp_model_v4 import DEFAULT_L2, eligible, fit, history_start, training_races
from src.utils.race_history import RaceHistory, load_history
from src.utils.title_odds import GP_POINTS

BACKTEST_DATABASE_URL = os.environ.get(
    "BACKTEST_DATABASE_URL", "postgresql://f1:f1@localhost:5434/f1_backtest"
)
RESULTS_DIR = pathlib.Path("cache/backtest")
# The API serves this artifact with model info; the Scorecard's drift monitor reads it.
PUBLISH_PATH = pathlib.Path(__file__).resolve().parents[2] / "apps/api/src/common/backtest-baselines.json"

Probabilities = dict[int, float]


@dataclass(frozen=True)
class Candidate:
    """A conditional logit over a subset of gp_features_v4.CANDIDATE_FEATURES: try a new feature by
    adding a Candidate with it, then compare with --reference weighted-v4."""

    name: str
    features: tuple[str, ...]
    l2: float = DEFAULT_L2


CANDIDATES: list[Candidate] = [
    Candidate("weighted-v4", GP_V4_FEATURES),
    # Before qualifying (ADR 0015): scored over the qualifying sheet's drivers, with features qualifying can't set.
    Candidate("pre-quali", PRE_QUALI_FEATURES),
    Candidate("pre-quali+FP2", PRE_QUALI_FEATURES + ("long_run_pace",)),
    Candidate("form only", ("driver_points",)),
    Candidate("legacy-2010s", LEGACY_FEATURES),
]
# A fitted model needs some history before its first prediction.
MIN_TRAINING_RACES = 20
# Henery exponents tried for the places after the win; 1.0 is plain Plackett–Luce.
PLACE_DISCOUNTS = (1.0, 0.9, 0.8, 0.7, 0.6, 0.4)
PLACE_MODEL = "weighted-v4"


def connect() -> Any:
    if "neon.tech" in BACKTEST_DATABASE_URL:
        raise SystemExit("Refusing to backtest against Neon: point BACKTEST_DATABASE_URL at the local snapshot.")
    conn = psycopg2.connect(BACKTEST_DATABASE_URL, cursor_factory=psycopg2.extras.RealDictCursor)
    conn.set_session(readonly=True, autocommit=True)
    return conn


def load(conn: Any, train_from: int) -> dict[str, Any]:
    with conn.cursor() as cur:
        cur.execute("SELECT race_id, driver_id, win_probability FROM driver_prediction_features")
        stored: dict[int, Probabilities] = defaultdict(dict)
        for r in cur.fetchall():
            stored[r["race_id"]][r["driver_id"]] = float(r["win_probability"] or 0)
    history = load_history(conn, since=history_start(train_from))
    return {"history": history, "stored": stored}


def score_places(
    out: dict[str, list], race: dict[str, Any], probs: Probabilities, grid: dict[int, Any], results: list[dict],
    grid_rates: dict[str, GridPlaceRates],
) -> None:
    finish = {r["driver_id"]: r["finish_position"] for r in results}
    placed = {
        "podium": {d for d, f in finish.items() if f is not None and f <= PODIUM_PLACES},
        "points": {d for d, f in finish.items() if f is not None and f <= len(GP_POINTS)},
    }
    drivers = list(probs)
    win = np.array([probs[d] for d in drivers])

    def add(name: str, forecasts: dict[str, dict[int, float]]) -> None:
        for kind, p in forecasts.items():
            out[f"{kind} {name}"].append(
                {"race_id": race["id"], "pairs": [(p[d], d in placed[kind]) for d in drivers],
                 **place_metrics(p, placed[kind])})

    for discount in PLACE_DISCOUNTS:
        fc = finishing_order_forecast(win, GP_POINTS, seed=race["id"], discount=discount)
        add(f"v4 x{discount}", {"podium": dict(zip(drivers, fc.podium)), "points": dict(zip(drivers, fc.points_finish))})
    add("grid", {kind: rates.probabilities({d: grid.get(d) for d in drivers}) for kind, rates in grid_rates.items()})


def summarize_places(rows: dict[str, list]) -> dict[str, Any]:
    return {
        name: {
            "races": len(r),
            "log_loss": sum(x["log_loss"] for x in r) / len(r),
            "brier": sum(x["brier"] for x in r) / len(r),
            "calibration": calibration_table(p for x in r for p in x["pairs"]),
        }
        for name, r in rows.items() if r
    }


def run(
    data: dict[str, Any], years: range, train_from: int, candidates: list[Candidate], reference: str = "grid-history",
    places: bool = False,
) -> dict[str, Any]:
    history: RaceHistory = data["history"]
    per_race: dict[str, list] = defaultdict(list)
    calibration: dict[str, list] = defaultdict(list)
    grid_rates = GridWinRates()
    place_rates = {"podium": GridPlaceRates(PODIUM_PLACES), "points": GridPlaceRates(len(GP_POINTS))}
    place_rows: dict[str, list] = defaultdict(list)
    weights: dict[str, Any] = {}
    training = training_races(history, from_year=train_from)
    scored = {t.race_id: t for t in training}

    def score(name: str, race: dict[str, Any], probs: Probabilities, winner: int) -> None:
        per_race[name].append({"race_id": race["id"], "year": race["year"], **race_metrics(probs, winner)})
        calibration[name].extend((p, d == winner) for d, p in probs.items())

    completed = sorted((r for r in history.races.values() if r["status"] == "completed"), key=lambda r: r["race_date"])
    for race in completed:
        results = history.results.get(race["id"], [])
        target = scored.get(race["id"])
        if target is not None and race["year"] in years:
            grid = {q["driver_id"]: q["grid_position"] for q in history.quali.get(race["id"], [])}
            # fit(before=) is the same leak-free cut the live job and the backfill use.
            if len(eligible(training, race["race_date"])) >= MIN_TRAINING_RACES:
                for c in candidates:
                    model = fit(training, before=race["race_date"], features=c.features, l2=c.l2)
                    weights[c.name] = model
                    probs = model.probabilities(target.field)
                    score(c.name, race, probs, target.winner)
                    if places and c.name == PLACE_MODEL:
                        score_places(place_rows, race, probs, grid, results, place_rates)
            score("grid-history", race, grid_rates.probabilities(grid), target.winner)
            score("uniform", race, {d: 1 / len(grid) for d in grid}, target.winner)
            stored = data["stored"].get(race["id"])
            if stored and sum(stored.values()) > 0:
                score("stored in DB", race, stored, target.winner)
        # Recorded after scoring, so the baseline only ever knows earlier races.
        grid_rates.record((r["grid_position"], r["finish_position"] == 1) for r in results)
        for rates in place_rates.values():
            rates.record((r["grid_position"], r["finish_position"]) for r in results)

    log_loss = {name: {r["race_id"]: r["log_loss"] for r in rows} for name, rows in per_race.items()}
    return {
        "summary": {name: summarize(rows) for name, rows in per_race.items()},
        "vs_reference": {
            "reference": reference,
            **{name: paired_difference(ll, log_loss[reference]) for name, ll in log_loss.items() if name != reference},
        },
        "by_year": {
            name: {y: summarize([r for r in rows if r["year"] == y]) for y in sorted({r["year"] for r in rows})}
            for name, rows in per_race.items()
        },
        "calibration": {name: calibration_table(pairs) for name, pairs in calibration.items()},
        "weights": {
            name: {f: round(float(c), 3) for f, c in zip(m.features, m.coef)} for name, m in weights.items()
        },
        "places": summarize_places(place_rows),
    }


def report(out: dict[str, Any], candidates: list[Candidate]) -> None:
    print(f"\n{'model':<20} {'races':>5} {'log loss':>9} {'Brier':>7} {'top-1':>7} {'top-3':>7}")
    for name, s in out["summary"].items():
        if s["races"]:
            print(f"{name:<20} {s['races']:>5} {s['log_loss']:>9.4f} {s['brier']:>7.4f} "
                  f"{s['top1']:>7.1%} {s['top3']:>7.1%}")

    ref = out["vs_reference"]["reference"]
    print(f"\nLog loss vs {ref}, paired per race (negative = better; ±2 SE ≈ noise):")
    for name, d in out["vs_reference"].items():
        if name != "reference" and d:
            print(f"  {name:<28} {d['mean']:+.4f} ± {2 * d['se']:.4f}")

    print("\nBy season (log loss / top-1):")
    names = list(out["by_year"])
    years = sorted({y for by in out["by_year"].values() for y in by})
    print(f"{'year':<6}" + "".join(f"{n[:18]:>22}" for n in names))
    for y in years:
        cells = []
        for n in names:
            s = out["by_year"][n].get(y)
            cells.append(f"{s['log_loss']:.3f} / {s['top1']:.0%}" if s else "-")
        print(f"{y:<6}" + "".join(f"{c:>22}" for c in cells))

    for name, coef in out["weights"].items():
        print(f"\nLast fitted weights, {name} (per standard deviation):")
        for f, c in sorted(coef.items(), key=lambda kv: -abs(kv[1])):
            print(f"  {f:<28} {c:+.3f}")

    if out["places"]:
        print(f"\n{'podium / points forecast':<26} {'races':>5} {'log loss':>9} {'Brier':>7}")
        for name, s in out["places"].items():
            print(f"{name:<26} {s['races']:>5} {s['log_loss']:>9.4f} {s['brier']:>7.4f}")
        for name in ("podium v4 x1.0", "podium grid"):
            print(f"\nCalibration, {name} (predicted P(podium) vs actual podium rate):")
            for b in out["places"].get(name, {}).get("calibration", []):
                print(f"  [{b['lo']:.2f}, {b['hi']:.2f})  n={b['n']:>5}  mean p={b['mean_p']:.3f}  "
                      f"placed={b['win_rate']:.3f}")

    for name in [c.name for c in candidates]:
        print(f"\nCalibration, {name} (predicted p vs actual win rate):")
        for b in out["calibration"].get(name, []):
            print(f"  [{b['lo']:.2f}, {b['hi']:.2f})  n={b['n']:>5}  mean p={b['mean_p']:.3f}  won={b['win_rate']:.3f}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--from", dest="start", type=int, default=2018)
    parser.add_argument("--to", dest="end", type=int, default=datetime.date.today().year)
    parser.add_argument("--train-from", type=int, default=2010)
    parser.add_argument("--reference", default="grid-history", help="model the others are paired against")
    parser.add_argument("--places", action="store_true", help="also score P(podium) / P(points) for weighted-v4")
    parser.add_argument("--json", action="store_true", help="also save the full result under cache/backtest/")
    parser.add_argument("--publish", action="store_true", help="also write the drift baselines the API serves")
    args = parser.parse_args()

    conn = connect()
    try:
        data = load(conn, args.train_from)
    finally:
        conn.close()

    out = run(data, range(args.start, args.end + 1), args.train_from, CANDIDATES, args.reference, args.places)
    report(out, CANDIDATES)
    if args.json:
        RESULTS_DIR.mkdir(parents=True, exist_ok=True)
        path = RESULTS_DIR / f"results-{datetime.datetime.now():%Y%m%d-%H%M}.json"
        path.write_text(json.dumps(out, indent=2, default=str))
        print(f"\nSaved {path}")
    if args.publish:
        summary = out["summary"]["weighted-v4"]
        baseline = {
            "modelVersion": "weighted-v4",
            "seasons": {
                str(year): {"logLoss": season["log_loss"], "brier": season["brier"]}
                for year, season in out["by_year"]["weighted-v4"].items()
            },
            "allSeasons": {"logLoss": summary["log_loss"], "brier": summary["brier"]},
            "tolerance": 0.2,
            "minRaces": 10,
        }
        PUBLISH_PATH.write_text(json.dumps(baseline, indent=2) + "\n")
        print(f"Published {PUBLISH_PATH}")


if __name__ == "__main__":
    main()
