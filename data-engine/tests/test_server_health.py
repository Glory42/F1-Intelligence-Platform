from datetime import datetime, timedelta, timezone

from src.health import HEALTH_MAX_AGE_SECONDS, health_state

NOW = datetime(2026, 11, 29, 12, 0, tzinfo=timezone.utc)


def test_fresh_worker_is_healthy():
    status, payload = health_state({"last_success": (NOW - timedelta(minutes=5)).isoformat()}, NOW)

    assert status == 200
    assert payload["status"] == "ok"


def test_stale_worker_is_503():
    status, payload = health_state(
        {"last_success": (NOW - timedelta(seconds=HEALTH_MAX_AGE_SECONDS + 1)).isoformat()}, NOW
    )

    assert status == 503
    assert payload["status"] == "stale"


def test_worker_still_starting_is_healthy_within_the_grace_window():
    status, payload = health_state({"last_check": (NOW - timedelta(minutes=5)).isoformat()}, NOW)

    assert status == 200
    assert payload["status"] == "starting"


def test_worker_with_no_success_or_recent_check_is_503():
    status, payload = health_state({}, NOW)

    assert status == 503
    assert payload["status"] == "unknown"
