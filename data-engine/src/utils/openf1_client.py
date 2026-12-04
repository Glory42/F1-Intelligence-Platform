import json
import random
import time
from datetime import date, datetime
from typing import Any, Callable
from urllib.parse import quote

import requests

BASE_URL = "https://api.openf1.org/v1"
_TIMEOUT_S = 10
_MAX_DATE_DRIFT_DAYS = 1  # covers night races (e.g. Las Vegas) crossing into the next UTC day
_MAX_ATTEMPTS = 3
_RETRY_BACKOFF_S = (1.0, 2.0)
_RETRY_JITTER_S = 0.3
# 403 can be a WAF/rate verdict, not only a permanent denial: retry it with the rest.
_RETRYABLE_STATUS = {403, 429, 500, 502, 503, 504}
_USER_AGENT = "F1-Intelligence-Platform/1.0 (+https://f1.gorkemkaryol.dev; data-engine)"
_HEADERS = {"User-Agent": _USER_AGENT, "Accept": "application/json"}

# OpenF1's free tier allows ~30 requests/min; a cycle that needs more (e.g. telemetry)
# must resume next cycle instead of bursting past the limit.
DEFAULT_REQUEST_BUDGET = 25

_MIN_REQUEST_INTERVAL_S = 2.0

_sleep = time.sleep
_monotonic = time.monotonic
_remaining_requests: int | None = None
_budget_limit: int | None = DEFAULT_REQUEST_BUDGET
_spent_requests = 0
_last_request_at: float | None = None


class OpenF1BudgetExceeded(RuntimeError):
    pass


def reset_request_budget(limit: int | None = DEFAULT_REQUEST_BUDGET) -> None:
    """None = unlimited (manual CLI runs); pacing still keeps those under the rate limit."""
    global _remaining_requests, _budget_limit, _spent_requests
    _remaining_requests = limit
    _budget_limit = limit
    _spent_requests = 0


def remaining_requests() -> int | None:
    return _remaining_requests


def budget_snapshot() -> dict[str, int | None]:
    return {"spent": _spent_requests, "remaining": _remaining_requests, "limit": _budget_limit}


def log_budget(log_func: Callable[[str], None] = print) -> dict[str, int | None]:
    """One structured line per worker cycle: spent/remaining OpenF1 requests."""
    payload: dict[str, int | None] = {"event": "openf1_budget", **budget_snapshot()}
    log_func(json.dumps(payload))
    return payload


def _spend_request() -> None:
    global _remaining_requests, _spent_requests, _last_request_at
    if _remaining_requests is not None:
        if _remaining_requests <= 0:
            raise OpenF1BudgetExceeded("OpenF1 request budget for this cycle is spent")
        _remaining_requests -= 1
    _spent_requests += 1
    if _last_request_at is not None:
        wait = _MIN_REQUEST_INTERVAL_S - (_monotonic() - _last_request_at)
        if wait > 0:
            _sleep(wait)
    _last_request_at = _monotonic()


def _backoff(attempt: int) -> float:
    return _RETRY_BACKOFF_S[attempt] + random.uniform(0, _RETRY_JITTER_S)


def _get(path: str, params: dict[str, Any], operator_filters: str = "") -> Any:
    """OpenF1 returns 404 {"detail": "No results found."} (not 200 + []) for any query
    that matches zero rows, on every endpoint we use. Treat that as an empty list rather
    than an error; every caller here expects a list back regardless."""
    for attempt in range(_MAX_ATTEMPTS):
        last_attempt = attempt == _MAX_ATTEMPTS - 1
        _spend_request()
        try:
            resp = requests.get(
                f"{BASE_URL}/{path}{operator_filters}", params=params, headers=_HEADERS, timeout=_TIMEOUT_S,
            )
        except (requests.exceptions.ConnectionError, requests.exceptions.Timeout):
            if last_attempt:
                raise
            _sleep(_backoff(attempt))
            continue
        if resp.status_code not in _RETRYABLE_STATUS or last_attempt:
            break
        _sleep(_backoff(attempt))
    if resp.status_code == 404:
        return []
    resp.raise_for_status()
    return resp.json()


def _as_date(value: Any) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return datetime.strptime(str(value), "%Y-%m-%d").date()


def _closest_session(sessions: list[dict], target: date) -> dict | None:
    if not sessions:
        return None
    closest = min(sessions, key=lambda s: abs((datetime.fromisoformat(s["date_start"]).date() - target).days))
    drift = abs((datetime.fromisoformat(closest["date_start"]).date() - target).days)
    return closest if drift <= _MAX_DATE_DRIFT_DAYS else None


def find_weekend_session_key(year: int, race_date: Any, session_names: tuple[str, ...]) -> int:
    """The weekend is found by its Race's date, then the session by name within that meeting, so
    every session of a weekend resolves from races.race_date alone. One request for the year."""
    sessions = [s for s in _get("sessions", {"year": year}) if not s.get("is_cancelled")]
    target = _as_date(race_date)
    race = _closest_session([s for s in sessions if s["session_name"] == "Race"], target)
    if race is None:
        raise ValueError(f"No OpenF1 race weekend found for year={year} date={target}")
    for session in sessions:
        if session["meeting_key"] == race["meeting_key"] and session["session_name"] in session_names:
            return session["session_key"]
    raise ValueError(f"OpenF1 has no {'/'.join(session_names)} session for the {year} weekend of {target}")


def fetch_session_data(endpoint: str, session_key: int) -> list[dict]:
    return _get(endpoint, {"session_key": session_key})


def _time_window(start: datetime, end: datetime) -> str:
    """OpenF1 range filters are `date>=X` / `date<=Y` (operator, no `=` separator), which requests'
    params would encode as `date>==X`: so they're appended to the path pre-encoded."""
    return f"?date%3E%3D{quote(start.isoformat(), safe=':')}&date%3C%3D{quote(end.isoformat(), safe=':')}"


def fetch_lap_samples(endpoint: str, session_key: int, driver_number: int, start: datetime, end: datetime) -> list[dict]:
    """car_data or location for one car between two instants."""
    return _get(endpoint, {"session_key": session_key, "driver_number": driver_number}, _time_window(start, end))
