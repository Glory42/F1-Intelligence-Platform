from src.server import LOGIN_MAX_ATTEMPTS, LOGIN_LOCKOUT_SECONDS, login_locked, record_failure


def test_five_failures_lock_the_client_then_expire():
    now = 1_000.0
    failures: list[float] = []
    for _ in range(LOGIN_MAX_ATTEMPTS):
        failures = record_failure(failures, now)

    assert login_locked(failures, now) is True
    assert login_locked(failures, now + LOGIN_LOCKOUT_SECONDS + 1) is False


def test_recording_prunes_old_failures():
    now = 1_000.0
    failures = [now - LOGIN_LOCKOUT_SECONDS - 1]

    assert record_failure(failures, now) == [now]
