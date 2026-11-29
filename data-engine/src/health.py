from datetime import datetime, timezone
from typing import Optional

# The idle poll is 6 h; eight hours leaves one cycle of slack before UptimeRobot should alert.
HEALTH_MAX_AGE_SECONDS = 8 * 60 * 60


def health_state(state: dict, now: Optional[datetime] = None) -> tuple[int, dict]:
    """200 while the worker is fresh, 503 once its last successful cycle is too old."""
    now = now or datetime.now(timezone.utc)
    last_success = state.get("last_success")
    if last_success:
        age = (now - datetime.fromisoformat(last_success)).total_seconds()
        status = "ok" if age <= HEALTH_MAX_AGE_SECONDS else "stale"
        return (200 if status == "ok" else 503), {
            "status": status, "last_success": last_success, "age_seconds": int(age),
        }

    last_check = state.get("last_check")
    if last_check:
        age = (now - datetime.fromisoformat(last_check)).total_seconds()
        if age <= HEALTH_MAX_AGE_SECONDS:
            return 200, {"status": "starting", "last_check": last_check, "age_seconds": int(age)}

    return 503, {"status": "unknown", "last_success": None}
