import pytest

from src.utils import logging_utils


@pytest.fixture(autouse=True)
def reset_alerts(monkeypatch):
    monkeypatch.setattr(logging_utils, "_last_alert_at", {})
    monkeypatch.delenv("ALERT_WEBHOOK_URL", raising=False)


def sent(monkeypatch):
    calls = []
    monkeypatch.setattr(logging_utils.requests, "post", lambda url, json, timeout: calls.append((url, json)))
    return calls


def test_no_webhook_configured_sends_nothing(monkeypatch):
    calls = sent(monkeypatch)

    logging_utils.log_job_failure("ingest_race", RuntimeError("boom"), race_id=1)

    assert calls == []


def test_failure_is_sent_once_per_job_and_race(monkeypatch):
    monkeypatch.setenv("ALERT_WEBHOOK_URL", "https://hooks.example/test")
    calls = sent(monkeypatch)

    logging_utils.log_job_failure("ingest_race", RuntimeError("boom"), race_id=1)
    logging_utils.log_job_failure("ingest_race", RuntimeError("boom"), race_id=1)
    logging_utils.log_job_failure("ingest_race", RuntimeError("boom"), race_id=2)

    assert [payload["race_id"] for _, payload in calls] == [1, 2]
    assert "ingest_race failed" in calls[0][1]["content"]


def test_a_webhook_outage_does_not_fail_the_job(monkeypatch):
    monkeypatch.setenv("ALERT_WEBHOOK_URL", "https://hooks.example/test")

    def down(*_args, **_kwargs):
        raise logging_utils.requests.RequestException("down")

    monkeypatch.setattr(logging_utils.requests, "post", down)

    logging_utils.log_job_failure("ingest_race", RuntimeError("boom"), race_id=1)
