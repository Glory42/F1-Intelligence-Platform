"""Walk-forward backtest of the season-opener forecast against the local snapshot. Each opener is
predicted from earlier races only: the pre-quali feature set is refit before it, and the field is the
new season's entry list with form from the seasons before it. Writes nothing.

Usage: python scripts/backtest_preseason.py [--from 2018] [--to 2026] [--json]
"""
import argparse
import datetime
import json
import os
import pathlib
import sys
from collections import defaultdict
from typing import Any

import psycopg2
import psycopg2.extras

sys.path.insert(0, ".")

from src.utils.backtest import paired_difference, race_metrics, summarize
from src.utils.gp_features_v4 import PRE_QUALI_FEATURES, preseason_features
from src.utils.gp_model_v4 import fit, history_start, training_races
from src.utils.race_history import RaceHistory, load_history

BACKTEST_DATABASE_URL = os.environ.get(
    "BACKTEST_DATABASE_URL", "postgresql://f1:f1@localhost:5434/f1_backtest"
)
RESULTS_DIR = pathlib.Path("cache/backtest")
TEMPERATURES = (1.0, 1.5, 2.0)


def connect() -> Any:
    if "neon.tech" in BACKTEST_DATABASE_URL:
        raise SystemExit("Refusing to backtest against Neon: point BACKTEST_DATABASE_URL at the local snapshot.")
    conn = psycopg2.connect(BACKTEST_DATABASE_URL, cursor_factory=psycopg2.extras.RealDictCursor)
    conn.set_session(readonly=True, autocommit=True)
    return conn


def season_lineup(conn: Any, year: int) -> list[dict[str, Any]]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT d.id AS driver_id, d.team_id FROM drivers d JOIN seasons s ON s.id = d.season_id "
            "WHERE s.year = %s ORDER BY d.id",
            (year,),
        )
        rows = cur.fetchall()
    return [
        {"driver_id": r["driver_id"], "team_id": r["team_id"], "grid_position": None,
         "q1_time_ms": None, "q2_time_ms": None, "q3_time_ms": None}
        for r in rows
    ]


def run(conn: Any, years: range) -> dict[str, Any]:
    history: RaceHistory = load_history(conn, since=history_start(2010))
    training = training_races(history, from_year=2010)
    per_race: dict[str, list] = defaultdict(list)
    scores: dict[str, dict[int, float]] = defaultdict(dict)
    openers = sorted(
        (r for r in history.races.values()
         if r["year"] in years and r["round_number"] == 1 and r["status"] == "completed"),
        key=lambda r: r["race_date"],
    )
    for race in openers:
        winner = next(
            (r["driver_id"] for r in history.results.get(race["id"], []) if r["finish_position"] == 1), None,
        )
        lineup = season_lineup(conn, race["year"])
        if winner is None or not lineup:
            continue
        field = preseason_features(history, race["id"], lineup)
        model = fit(training, before=race["race_date"], features=PRE_QUALI_FEATURES)
        forecasts = {
            f"pre-season T={t}": model.probabilities(field, t) for t in TEMPERATURES
        }
        forecasts["uniform"] = {d: 1 / len(field) for d in field}
        for name, probs in forecasts.items():
            metrics = race_metrics(probs, winner)
            per_race[name].append({"race_id": race["id"], "year": race["year"], **metrics})
            scores[name][race["id"]] = metrics["log_loss"]
    return {
        "openers": len(openers),
        "summary": {name: summarize(rows) for name, rows in per_race.items()},
        "vs_uniform": {
            name: paired_difference(ll, scores["uniform"]) for name, ll in scores.items() if name != "uniform"
        },
    }


def report(out: dict[str, Any]) -> None:
    print(f"\nSeason openers: {out['openers']}")
    print(f"{'model':<20} {'races':>5} {'log loss':>9} {'Brier':>7} {'top-1':>7} {'top-3':>7}")
    for name, s in out["summary"].items():
        if s["races"]:
            print(f"{name:<20} {s['races']:>5} {s['log_loss']:>9.4f} {s['brier']:>7.4f} "
                  f"{s['top1']:>7.1%} {s['top3']:>7.1%}")
    print("\nLog loss vs uniform, paired per opener (negative = better; ±2 SE ≈ noise):")
    for name, d in out["vs_uniform"].items():
        if d:
            print(f"  {name:<28} {d['mean']:+.4f} ± {2 * d['se']:.4f}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--from", dest="start", type=int, default=2018)
    parser.add_argument("--to", dest="end", type=int, default=datetime.date.today().year)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    conn = connect()
    try:
        out = run(conn, range(args.start, args.end + 1))
    finally:
        conn.close()
    report(out)
    if args.json:
        RESULTS_DIR.mkdir(parents=True, exist_ok=True)
        path = RESULTS_DIR / f"preseason-{datetime.datetime.now():%Y%m%d-%H%M}.json"
        path.write_text(json.dumps(out, indent=2, default=str))
        print(f"\nSaved {path}")


if __name__ == "__main__":
    main()
