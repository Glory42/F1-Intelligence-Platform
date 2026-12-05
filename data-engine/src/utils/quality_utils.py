from typing import Any

from src.session_kind import is_sprint_weekend
from src.weekend_pipeline import repair_steps

# Severity -> points deducted from a per-race 100 health baseline.
SEVERITY_POINTS = {"high": 8, "medium": 4, "low": 1}


class AuditContext:
    """One race's audit: the issue row shape, its queries, and the canonical Sprint predicate."""

    def __init__(self, conn: Any, race: dict[str, Any]) -> None:
        self.conn = conn
        self.race = race
        self.is_sprint = is_sprint_weekend(race.get("event_format"))
        self.issues: list[dict[str, Any]] = []

    def add(self, table_name: str, check_name: str, severity: str, detail: str) -> None:
        self.issues.append({
            "race_id": self.race["id"], "round_number": self.race["round_number"], "year": self.race["year"],
            "table_name": table_name, "check_name": check_name,
            "severity": severity, "detail": detail,
            "fixable": is_fixable(table_name, check_name),
            "is_sprint": self.is_sprint,
        })

    def query(self, sql: str, params: tuple = ()) -> list[dict[str, Any]]:
        with self.conn.cursor() as cur:
            cur.execute(sql, params)
            return list(cur.fetchall())

    def scalar(self, sql: str, params: tuple = ()) -> Any:
        rows = self.query(sql, params)
        if not rows:
            return None
        return rows[0][list(rows[0].keys())[0]]


def health_from_issues(issues: list[dict[str, Any]]) -> float:
    """Per-race health: start at 100 and subtract severity points, floor 0."""
    penalty = sum(SEVERITY_POINTS.get(i["severity"], 0) for i in issues)
    return max(0.0, 100.0 - min(penalty, 100.0))


def is_fixable(table_name: str, check_name: str) -> bool:
    """A check is fixable exactly when data_quality_repair has a path for it, so the audit's
    `fixable` flag and the repair can't drift apart."""
    return bool(repair_steps(table_name, check_name))
