"""Builds the API URL list for a one-burst snapshot-cache warm-up (see scripts/warm_api_cache.py)."""
from datetime import date
from typing import Any, Iterable
from urllib.parse import quote

STATIC_URLS = (
    "/api/home",
    "/api/seasons",
    "/api/search",
    "/api/status",
    "/api/sitemap",
    "/api/races/circuits",
    "/api/predictions/model-info",
    "/api/predictions/upcoming",
    "/api/predictions/pre-quali/upcoming",
    "/api/predictions/accuracy",
    "/api/sprint/upcoming",
    "/api/history/records",
    "/api/history/milestones",
    "/api/history/lineages",
)

SEASON_URLS = (
    "/api/races?year={year}",
    "/api/drivers?year={year}",
    "/api/teams?year={year}",
    "/api/drivers/standings?year={year}",
    "/api/teams/standings?year={year}",
    "/api/teams/pit-stops?year={year}",
    "/api/predictions/history?year={year}",
    "/api/predictions/title-odds?year={year}",
    "/api/predictions/standings?year={year}",
    "/api/predictions/accuracy/breakdowns?year={year}",
    "/api/drivers/racecraft?year={year}",
)

RACE_URLS = (
    "/api/races/{id}",
    "/api/races/{id}/page?session=race",
    "/api/races/{id}/race-story",
    "/api/races/{id}/recap",
    "/api/races/{id}/strategy",
    "/api/races/{id}/strategy-insights",
    "/api/races/{id}/race-control",
    "/api/races/{id}/overtakes",
    "/api/races/{id}/team-radio",
    "/api/races/{id}/long-runs",
    "/api/races/{id}/telemetry?session=Q",
)

SPRINT_URLS = (
    "/api/races/{id}/page?session=sprint",
    "/api/races/{id}/race-story?session=sprint",
    "/api/races/{id}/strategy?session=sprint",
    "/api/races/{id}/strategy-insights?session=sprint",
    "/api/races/{id}/race-control?session=sprint",
    "/api/races/{id}/overtakes?session=sprint",
    "/api/races/{id}/team-radio?session=sprint",
    "/api/races/{id}/telemetry?session=SQ",
)


def warm_urls(sitemap: dict[str, Any], seasons: Iterable[int], today: date | None = None) -> list[str]:
    """Every sitemap-derived public API URL, deduplicated, for a single warm-up burst."""
    urls: list[str] = []
    seen: set[str] = set()

    def add(url: str) -> None:
        if url not in seen:
            seen.add(url)
            urls.append(url)

    for url in STATIC_URLS:
        add(url)
    day = today or date.today()
    add(f"/api/history/on-this-day?date={day:%m-%d}")
    for year in sorted({int(year) for year in seasons}):
        for template in SEASON_URLS:
            add(template.format(year=year))
    for race in sitemap.get("races", []):
        race_id = int(race["id"])
        for template in RACE_URLS:
            add(template.format(id=race_id))
        if race.get("hasSprint"):
            for template in SPRINT_URLS:
                add(template.format(id=race_id))
    for prediction in sitemap.get("predictions", []):
        add(f"/api/predictions/race/{int(prediction['raceId'])}")
    for prediction in sitemap.get("sprintPredictions", []):
        race_id = int(prediction["raceId"])
        add(f"/api/sprint/race/{race_id}")
        add(f"/api/sprint/race/{race_id}/detail")
    for driver in sitemap.get("drivers", []):
        driver_id = int(driver["id"])
        add(f"/api/drivers/{driver_id}")
        add(f"/api/drivers/{driver_id}/career")
        add(f"/api/drivers/{driver_id}/history")
        add(f"/api/drivers/{driver_id}/teammate-battle")
    for team in sitemap.get("teams", []):
        team_id = int(team["id"])
        add(f"/api/teams/{team_id}")
        add(f"/api/teams/{team_id}/career")
        add(f"/api/teams/{team_id}/pit-stops")
        add(f"/api/teams/{team_id}/history")
    for circuit in sitemap.get("circuits", []):
        key = quote(str(circuit["circuitKey"]), safe="")
        add(f"/api/races/circuit/{key}")
        add(f"/api/races/circuit/{key}/telemetry")
    for driver in sitemap.get("historyDrivers", []):
        add(f"/api/history/drivers/{quote(str(driver['f1dbId']), safe='')}")
    for constructor in sitemap.get("historyConstructors", []):
        add(f"/api/history/constructors/{quote(str(constructor['f1dbId']), safe='')}")
    return urls
