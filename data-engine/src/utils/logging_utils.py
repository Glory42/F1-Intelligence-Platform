import json
import os
import resource
import time

import requests

ALERT_COOLDOWN_SECONDS = 60 * 60
_last_alert_at: dict[str, float] = {}


def _alert_key(payload: dict) -> str:
    return f"{payload.get('job')}:{payload.get('race_id', '')}:{payload.get('round', '')}"


def _send_alert(payload: dict) -> None:
    """Best-effort webhook, one per job/race per hour: a retry storm must not page the owner hourly."""
    url = os.environ.get("ALERT_WEBHOOK_URL")
    if not url:
        return
    key = _alert_key(payload)
    now = time.monotonic()
    last = _last_alert_at.get(key)
    if last is not None and now - last < ALERT_COOLDOWN_SECONDS:
        return
    _last_alert_at[key] = now
    message = f"F1 data engine: {payload['job']} failed — {payload['error']}"
    try:
        requests.post(url, json={"content": message, "text": message, **payload}, timeout=5)
    except requests.RequestException:
        pass


def log_job_failure(job: str, error: Exception, **context) -> None:
    """Structured failure log per CLAUDE.md: {"job": ..., "status": "failed", "error": ...}."""
    payload = {"job": job, "status": "failed", "error": str(error), **context}
    print(json.dumps(payload))
    _send_alert(payload)


def peak_rss_mb() -> int:
    """Process high-water mark (Linux reports KB); Render Free kills the service at 512 MB."""
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024


def log_job_ok(job: str, **context) -> None:
    payload = {"job": job, "status": "ok", "peak_rss_mb": peak_rss_mb(), **context}
    print(json.dumps(payload))
