"""Additional audit checks that run after the core per-race audit.

Kept separate from _audit_race so its long, order-sensitive test suite stays stable; the audit's
public behaviour (issues + health) includes both sets.
"""
from typing import Any

from src.utils.quality_utils import is_fixable

# A race more than three days past its date without a terminal status is stuck.
STALE_DAYS = 3
# A lap over 3x the race's median is a timing/aggregation outlier, not a slow lap.
LAP_OUTLIER_FACTOR = 3.0


def _query(conn, sql: str, params=()) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute(sql, params)
        return list(cur.fetchall())


def _scalar(conn, sql: str, params=()) -> Any:
    rows = _query(conn, sql, params)
    if not rows:
        return None
    return rows[0][list(rows[0].keys())[0]]


def extended_issues(conn, race: dict) -> list[dict[str, Any]]:
    """Status/date/points/position/lap/stint checks for one race row."""
    issues: list[dict[str, Any]] = []
    race_id = race["id"]
    status = race["status"]
    year = race["year"]
    is_sprint = race["event_format"] == "sprint"
    completed = status == "completed"

    def add(table_name: str, check_name: str, severity: str, detail: str) -> None:
        issues.append({
            "race_id": race_id, "round_number": race["round_number"], "year": year,
            "table_name": table_name, "check_name": check_name,
            "severity": severity, "detail": detail,
            "fixable": is_fixable(table_name, check_name),
            "is_sprint": is_sprint,
        })

    if status not in ("completed", "cancelled") and race.get("race_date") is not None:
        stale = _scalar(conn, """
            SELECT race_date < CURRENT_DATE - make_interval(days => %s)
            FROM races WHERE id = %s
            """, (STALE_DAYS, race_id))
        if stale:
            add("races", "stale_status", "medium",
                f"status is {status} more than {STALE_DAYS} days after {race['race_date']}")

    if year >= 2018 and not race.get("race_date_utc"):
        add("races", "session_dates", "low", "race_date_utc is missing")
    if year >= 2018 and status in ("qualifying_done", "completed") and not race.get("qualifying_date"):
        add("races", "session_dates", "medium", "qualifying_date is missing")
    if is_sprint and not race.get("sprint_date"):
        add("races", "session_dates", "medium", "sprint_date is missing on a sprint weekend")
    if is_sprint and not race.get("sprint_qualifying_date"):
        add("races", "session_dates", "medium", "sprint_qualifying_date is missing on a sprint weekend")

    if completed:
        bad_points = _scalar(conn, """
            SELECT COUNT(*) FROM race_results
            WHERE race_id = %s AND (
                points < 0
                OR (finish_position BETWEEN 1 AND 10 AND points = 0)
                OR (finish_position > 10 AND points > 1)
            )
            """, (race_id,)) or 0
        if bad_points:
            add("race_results", "points_consistency", "medium",
                f"{bad_points} rows have points inconsistent with their finish position")

        positions = _query(conn, """
            SELECT COUNT(*) AS rows, COUNT(DISTINCT finish_position) AS distinct_positions,
                   MIN(finish_position) AS first, MAX(finish_position) AS last
            FROM race_results WHERE race_id = %s AND finish_position IS NOT NULL
            """, (race_id,))[0] if race.get("result_count") else None
        if positions and (
            positions["rows"] != positions["distinct_positions"]
            or positions["first"] != 1
            or positions["last"] != positions["rows"]
        ):
            add("race_results", "position_sequence", "medium",
                f"finish positions are not contiguous 1..{positions['rows']}")

        sprint_positions = _query(conn, """
            SELECT COUNT(*) AS rows, COUNT(DISTINCT finish_position) AS distinct_positions,
                   MIN(finish_position) AS first, MAX(finish_position) AS last
            FROM sprint_results WHERE race_id = %s AND finish_position IS NOT NULL
            """, (race_id,))[0]
        if sprint_positions["rows"] and (
            sprint_positions["rows"] != sprint_positions["distinct_positions"]
            or sprint_positions["first"] != 1
            or sprint_positions["last"] != sprint_positions["rows"]
        ):
            add("sprint_results", "position_sequence", "medium",
                f"sprint positions are not contiguous 1..{sprint_positions['rows']}")

        if year >= 2018:
            outliers = _scalar(conn, """
                SELECT COUNT(*) FROM lap_times
                WHERE race_id = %s AND lap_time_ms > 0 AND lap_time_ms > %s * (
                    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY lap_time_ms)
                    FROM lap_times WHERE race_id = %s AND lap_time_ms > 0
                )
                """, (race_id, LAP_OUTLIER_FACTOR, race_id)) or 0
            if outliers:
                add("lap_times", "outliers", "low", f"{outliers} laps are over {LAP_OUTLIER_FACTOR:g}x the median")

            stints = _scalar(conn, "SELECT COUNT(*) FROM race_stints WHERE race_id = %s", (race_id,)) or 0
            if stints == 0:
                add("race_stints", "coverage", "medium", "completed race has no stint rows")

            if not race.get("weather"):
                add("races", "weather", "low", "completed race has no weather summary")

    return issues
