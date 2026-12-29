from datetime import date

from src.utils.api_warm import warm_urls

SITEMAP = {
    "races": [
        {"id": 1, "raceDate": "2026-03-01", "hasSprint": False, "status": "completed"},
        {"id": 2, "raceDate": "2026-04-01", "hasSprint": True, "status": "completed"},
    ],
    "drivers": [{"id": 3}],
    "teams": [{"id": 4}],
    "circuits": [{"circuitKey": "monza"}],
    "predictions": [{"raceId": 1}],
    "sprintPredictions": [{"raceId": 2}],
    "historyDrivers": [{"f1dbId": "max verstappen"}],
    "historyConstructors": [{"f1dbId": "mclaren"}],
}


def test_warm_urls_covers_every_sitemap_entity_once() -> None:
    urls = warm_urls(SITEMAP, [2025, 2026], today=date(2026, 6, 20))

    assert len(urls) == len(set(urls))
    assert "/api/sitemap" in urls
    assert "/api/history/on-this-day?date=06-20" in urls
    assert "/api/races?year=2025" in urls
    assert "/api/races?year=2026" in urls
    assert "/api/races/1/page?session=race" in urls
    assert "/api/races/1/telemetry?session=Q" in urls
    assert "/api/predictions/race/1" in urls
    assert "/api/sprint/race/2/detail" in urls
    assert "/api/drivers/3/teammate-battle" in urls
    assert "/api/teams/4/pit-stops" in urls
    assert "/api/races/circuit/monza/telemetry" in urls
    assert "/api/history/drivers/max%20verstappen" in urls
    assert "/api/history/constructors/mclaren" in urls


def test_only_sprint_weekends_get_sprint_variants() -> None:
    urls = warm_urls(SITEMAP, [], today=date(2026, 6, 20))

    assert "/api/races/2/page?session=sprint" in urls
    assert "/api/races/2/telemetry?session=SQ" in urls
    assert "/api/races/1/page?session=sprint" not in urls
    assert "/api/races/1/telemetry?session=SQ" not in urls
