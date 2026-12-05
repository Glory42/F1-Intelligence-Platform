from src.jobs.data_quality_checks import extended_issues
from tests.support.fake_db import FakeConnection


def _race(**over):
    base = dict(
        id=1, round_number=5, name="Test GP", status="completed", event_format="conventional",
        season_id=1, year=2024, race_date="2024-05-19", race_date_utc="2024-05-19T13:00:00Z",
        qualifying_date="2024-05-18T13:00:00Z", sprint_date=None, sprint_qualifying_date=None,
        weather="dry", result_count=20,
    )
    base.update(over)
    return base


def _codes(issues):
    return {(i["table_name"], i["check_name"]) for i in issues}


def test_a_clean_completed_race_has_no_extended_issues():
    conn = FakeConnection([
        {"n": 0},                                                      # points
        {"rows": 20, "distinct_positions": 20, "first": 1, "last": 20},  # finish positions
        {"rows": 0, "distinct_positions": 0, "first": None, "last": None},  # no sprint
        {"n": 0},                                                      # lap outliers
        {"n": 40},                                                     # stints
    ])

    assert extended_issues(conn, _race()) == []


def test_bad_points_positions_laps_stints_and_weather_are_all_reported():
    conn = FakeConnection([
        {"n": 2},
        {"rows": 20, "distinct_positions": 19, "first": 1, "last": 20},
        {"rows": 18, "distinct_positions": 18, "first": 1, "last": 18},
        {"n": 3},
        {"n": 0},
    ])

    issues = extended_issues(conn, _race(weather=None))

    assert {
        ("race_results", "points_consistency"),
        ("race_results", "position_sequence"),
        ("lap_times", "outliers"),
        ("race_stints", "coverage"),
        ("races", "weather"),
    } <= _codes(issues)
    assert all(i["fixable"] for i in issues if i["table_name"] != "races" or i["check_name"] != "weather")


def test_a_stale_status_is_flagged_and_repairable():
    conn = FakeConnection([{"stale": True}])

    issues = extended_issues(conn, _race(status="qualifying_done", year=2024))

    stale = [i for i in issues if i["check_name"] == "stale_status"]
    assert stale and stale[0]["fixable"] is False
    assert conn.cursors[0].executed[0][0].count("FROM races") == 1


def test_missing_session_dates_are_reported_for_a_sprint_weekend():
    conn = FakeConnection([])

    issues = extended_issues(conn, _race(
        status="scheduled", event_format="sprint", race_date_utc=None,
        qualifying_date=None, sprint_date=None, sprint_qualifying_date=None,
    ))

    dates = [i for i in issues if i["check_name"] == "session_dates"]
    assert len(dates) == 3  # race_date_utc, sprint_date, sprint_qualifying_date


def test_sprint_shootout_uses_the_same_sprint_predicate():
    issues = extended_issues(FakeConnection([]), _race(
        status="scheduled", event_format="sprint_shootout", race_date_utc=None,
        qualifying_date=None, sprint_date=None, sprint_qualifying_date=None,
    ))

    dates = [i for i in issues if i["check_name"] == "session_dates"]
    assert len(dates) == 3  # race_date_utc, sprint_date, sprint_qualifying_date


def test_duplicate_sprint_positions_are_reported():
    conn = FakeConnection([
        {"n": 0},
        {"rows": 20, "distinct_positions": 20, "first": 1, "last": 20},
        {"rows": 18, "distinct_positions": 17, "first": 1, "last": 18},
        {"n": 0},
        {"n": 20},
    ])

    issues = extended_issues(conn, _race(event_format="sprint", sprint_date="2024-05-18T11:00:00Z",
                                         sprint_qualifying_date="2024-05-17T15:30:00Z"))

    assert ("sprint_results", "position_sequence") in _codes(issues)
