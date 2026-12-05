"""Additional audit checks that run after the core per-race audit.

Kept separate from _audit_race so its long, order-sensitive test suite stays stable; both sets write
through the same AuditContext, so the issue shape and Sprint predicate cannot drift.
"""
from src.utils.quality_utils import AuditContext

# A race more than three days past its date without a terminal status is stuck.
STALE_DAYS = 3
# A lap over 3x the race's median is a timing/aggregation outlier, not a slow lap.
LAP_OUTLIER_FACTOR = 3.0


def extended_issues(conn, race: dict) -> list[dict]:
    """Status/date/points/position/lap/stint checks for one race row."""
    ctx = AuditContext(conn, race)
    append_extended_issues(ctx)
    return ctx.issues


def append_extended_issues(ctx: AuditContext) -> None:
    race = ctx.race
    race_id = race["id"]
    status = race["status"]
    year = race["year"]
    is_sprint = ctx.is_sprint
    completed = status == "completed"

    if status not in ("completed", "cancelled") and race.get("race_date") is not None:
        stale = ctx.scalar("""
            SELECT race_date < CURRENT_DATE - make_interval(days => %s)
            FROM races WHERE id = %s
            """, (STALE_DAYS, race_id))
        if stale:
            ctx.add("races", "stale_status", "medium",
                    f"status is {status} more than {STALE_DAYS} days after {race['race_date']}")

    if year >= 2018 and not race.get("race_date_utc"):
        ctx.add("races", "session_dates", "low", "race_date_utc is missing")
    if year >= 2018 and status in ("qualifying_done", "completed") and not race.get("qualifying_date"):
        ctx.add("races", "session_dates", "medium", "qualifying_date is missing")
    if is_sprint and not race.get("sprint_date"):
        ctx.add("races", "session_dates", "medium", "sprint_date is missing on a sprint weekend")
    if is_sprint and not race.get("sprint_qualifying_date"):
        ctx.add("races", "session_dates", "medium", "sprint_qualifying_date is missing on a sprint weekend")

    if completed:
        bad_points = ctx.scalar("""
            SELECT COUNT(*) FROM race_results
            WHERE race_id = %s AND (
                points < 0
                OR (finish_position BETWEEN 1 AND 10 AND points = 0)
                OR (finish_position > 10 AND points > 1)
            )
            """, (race_id,)) or 0
        if bad_points:
            ctx.add("race_results", "points_consistency", "medium",
                    f"{bad_points} rows have points inconsistent with their finish position")

        positions = ctx.query("""
            SELECT COUNT(*) AS rows, COUNT(DISTINCT finish_position) AS distinct_positions,
                   MIN(finish_position) AS first, MAX(finish_position) AS last
            FROM race_results WHERE race_id = %s AND finish_position IS NOT NULL
            """, (race_id,))[0] if race.get("result_count") else None
        if positions and (
            positions["rows"] != positions["distinct_positions"]
            or positions["first"] != 1
            or positions["last"] != positions["rows"]
        ):
            ctx.add("race_results", "position_sequence", "medium",
                    f"finish positions are not contiguous 1..{positions['rows']}")

        sprint_positions = ctx.query("""
            SELECT COUNT(*) AS rows, COUNT(DISTINCT finish_position) AS distinct_positions,
                   MIN(finish_position) AS first, MAX(finish_position) AS last
            FROM sprint_results WHERE race_id = %s AND finish_position IS NOT NULL
            """, (race_id,))[0]
        if sprint_positions["rows"] and (
            sprint_positions["rows"] != sprint_positions["distinct_positions"]
            or sprint_positions["first"] != 1
            or sprint_positions["last"] != sprint_positions["rows"]
        ):
            ctx.add("sprint_results", "position_sequence", "medium",
                    f"sprint positions are not contiguous 1..{sprint_positions['rows']}")

        if year >= 2018:
            outliers = ctx.scalar("""
                SELECT COUNT(*) FROM lap_times
                WHERE race_id = %s AND lap_time_ms > 0 AND lap_time_ms > %s * (
                    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY lap_time_ms)
                    FROM lap_times WHERE race_id = %s AND lap_time_ms > 0
                )
                """, (race_id, LAP_OUTLIER_FACTOR, race_id)) or 0
            if outliers:
                ctx.add("lap_times", "outliers", "low",
                        f"{outliers} laps are over {LAP_OUTLIER_FACTOR:g}x the median")

            stints = ctx.scalar("SELECT COUNT(*) FROM race_stints WHERE race_id = %s", (race_id,)) or 0
            if stints == 0:
                ctx.add("race_stints", "coverage", "medium", "completed race has no stint rows")

            if not race.get("weather"):
                ctx.add("races", "weather", "low", "completed race has no weather summary")
