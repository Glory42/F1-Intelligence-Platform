from dataclasses import dataclass

import numpy as np

from src.session_kind import SPRINT_FORMATS, is_pending


def sample_finishing_orders(win_probs: np.ndarray, n: int, rng: np.random.Generator) -> np.ndarray:
    """Plackett–Luce draws via the Gumbel-max trick: sorting log(p) + Gumbel noise yields a
    full finishing order whose winner follows p: one vectorised argsort, cheap at Render's 0.1 CPU.
    Returns (n, drivers) indices, best finisher first."""
    with np.errstate(divide="ignore"):
        log_p = np.log(win_probs)
    keys = log_p + rng.gumbel(size=(n, len(win_probs)))
    return np.argsort(-keys, axis=1)


GP_POINTS = (25, 18, 15, 12, 10, 8, 6, 4, 2, 1)
SPRINT_POINTS = (8, 7, 6, 5, 4, 3, 2, 1)
# Only 2021 paid the top three; 2022 on pays the top eight. docs/championship-points.json pins both.
SPRINT_POINTS_2021 = (3, 2, 1)


def sprint_points(year: int) -> tuple[int, ...]:
    return SPRINT_POINTS_2021 if year <= 2021 else SPRINT_POINTS


@dataclass(frozen=True)
class RemainingRace:
    win_probs: np.ndarray
    points: tuple[int, ...]
    # One point for the fastest lap, 2019–2024 only; the pick must also finish in the top ten.
    fastest_lap_point: int = 0


@dataclass(frozen=True)
class TitleOdds:
    title_probability: np.ndarray
    expected_points: np.ndarray
    points_p10: np.ndarray
    points_p90: np.ndarray


@dataclass(frozen=True)
class SeasonSimulation:
    totals: np.ndarray      # (n, drivers) final points
    finishes: np.ndarray    # (n, drivers, places) finish counts, the countback for a tie on points


def _fastest_lap_picks(orders: np.ndarray, win_probs: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """The fastest-lap point can only go to a top-ten finisher; weight that pick by win probability so
    it usually lands on a front-running car, as in the real series."""
    top = orders[:, : min(len(GP_POINTS), orders.shape[1])]
    weights = np.maximum(win_probs[top], 0.0)
    total = weights.sum(axis=1, keepdims=True)
    draw = rng.random((len(orders), 1)) * np.where(total > 0, total, 1.0)
    index = np.clip((np.cumsum(weights, axis=1) < draw).sum(axis=1), 0, top.shape[1] - 1)
    return top[np.arange(len(orders)), index]


def simulate_season(current_points: np.ndarray, races: list[RemainingRace], n: int, seed: int) -> SeasonSimulation:
    """Final points and finish counts for each of `n` simulated seasons."""
    rng = np.random.default_rng(seed)
    drivers = len(current_points)
    totals = np.tile(current_points.astype(float), (n, 1))
    finishes = np.zeros((n, drivers, drivers), dtype=np.int32)
    rounds = np.arange(n)
    for race in races:
        orders = sample_finishing_orders(race.win_probs, n, rng)
        award = np.zeros(drivers)
        award[: min(len(race.points), drivers)] = race.points[:drivers]
        np.add.at(totals, (rounds[:, None], orders), award)
        for place in range(drivers):
            np.add.at(finishes, (rounds, orders[:, place], place), 1)
        if race.fastest_lap_point:
            picks = _fastest_lap_picks(orders, race.win_probs, rng)
            np.add.at(totals, (rounds, picks), race.fastest_lap_point)
    return SeasonSimulation(totals=totals, finishes=finishes)


def _champion_mask(totals: np.ndarray, finishes: np.ndarray) -> np.ndarray:
    """Ties on points are settled on countback: most wins, then seconds, thirds, and so on."""
    is_champion = totals == totals.max(axis=1, keepdims=True)
    for place in range(finishes.shape[2]):
        if is_champion.sum(axis=1).max() <= 1:
            break
        counts = finishes[:, :, place]
        best = np.where(is_champion, counts, -1).max(axis=1, keepdims=True)
        is_champion &= counts == best
    return is_champion


def summarize_simulation(simulation: SeasonSimulation) -> TitleOdds:
    champion = _champion_mask(simulation.totals, simulation.finishes)
    title_share = champion / champion.sum(axis=1, keepdims=True)
    return TitleOdds(
        title_probability=title_share.mean(axis=0),
        expected_points=simulation.totals.mean(axis=0),
        points_p10=np.percentile(simulation.totals, 10, axis=0),
        points_p90=np.percentile(simulation.totals, 90, axis=0),
    )


def simulate_title_odds(current_points: np.ndarray, races: list[RemainingRace], n: int, seed: int) -> TitleOdds:
    return summarize_simulation(simulate_season(current_points, races, n, seed))

FORM_WINDOW = 5
# A driver absent from recent predictions (e.g. a mid-season replacement) keeps a token chance:
# zero would make the Gumbel sampler place them last in every simulated race.
_MIN_WIN_PROB = 0.001


def form_win_probs(history: list[dict[int, float]], driver_ids: list[int], fallback: np.ndarray) -> np.ndarray:
    """Win probabilities for a race the model hasn't predicted yet (features only exist after
    qualifying): each driver's mean predicted win probability over the last FORM_WINDOW races."""
    recent = history[-FORM_WINDOW:]
    if not recent:
        return fallback / fallback.sum()
    probs = np.array([np.mean([race.get(d, 0.0) for race in recent]) for d in driver_ids])
    probs = np.maximum(probs, _MIN_WIN_PROB)
    return probs / probs.sum()


_SPRINT_PENDING = {"scheduled", "sprint_qualifying_done"}


def _vector(prediction: dict[int, float], driver_ids: list[int]) -> np.ndarray:
    probs = np.maximum(np.array([prediction.get(d, 0.0) for d in driver_ids]), _MIN_WIN_PROB)
    return probs / probs.sum()


def build_remaining_races(
    races: list[dict],
    gp_predictions: dict[int, dict[int, float]],
    sprint_predictions: dict[int, dict[int, float]],
    driver_ids: list[int],
    year: int = 0,
) -> list[RemainingRace]:
    """Races in round order → the sessions still to run. A session with its own prediction
    (features exist once qualifying is in) uses it; later ones fall back to recent GP form."""
    ordered = sorted(races, key=lambda r: r["round_number"])
    history = [gp_predictions[r["id"]] for r in ordered if r["id"] in gp_predictions]
    form = form_win_probs(history, driver_ids, fallback=np.ones(len(driver_ids)))
    fastest_lap = 1 if 2019 <= year <= 2024 else 0

    remaining: list[RemainingRace] = []
    for race in ordered:
        if not is_pending(race["status"]):
            continue
        if race["event_format"] in SPRINT_FORMATS and race["status"] in _SPRINT_PENDING:
            sprint = sprint_predictions.get(race["id"])
            remaining.append(RemainingRace(_vector(sprint, driver_ids) if sprint else form, sprint_points(year)))
        gp = gp_predictions.get(race["id"])
        remaining.append(RemainingRace(
            _vector(gp, driver_ids) if gp else form, GP_POINTS, fastest_lap_point=fastest_lap))
    return remaining
