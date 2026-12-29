"""Warms the API's R2 snapshot cache in one burst so crawler traffic finds copies instead of waking
Neon all day. Run after a SNAPSHOT_VERSION bump / manual purge, or from warm-api-cache.yml.
Usage: python scripts/warm_api_cache.py [--api-url https://f1-api.gorkemkaryol.dev] [--concurrency 8]"""
import argparse
import os
import sys
import threading
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests

sys.path.insert(0, ".")

from src.utils.api_warm import warm_urls

USER_AGENT = "F1-Intelligence-Platform-Warmup/1.0"
_local = threading.local()


def _headers() -> dict[str, str]:
    headers = {"User-Agent": USER_AGENT}
    token = os.environ.get("CACHE_PURGE_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


class _Throttle:
    """Keeps the warm run under the zone's 100 requests/10 s per-IP rate limit."""

    def __init__(self, rate: float) -> None:
        self.interval = 1.0 / rate if rate > 0 else 0.0
        self.next_at = 0.0
        self.lock = threading.Lock()

    def wait(self) -> None:
        if not self.interval:
            return
        with self.lock:
            now = time.monotonic()
            start = max(now, self.next_at)
            self.next_at = start + self.interval
        delay = start - time.monotonic()
        if delay > 0:
            time.sleep(delay)


def _assert_refresh(response: requests.Response, url: str) -> None:
    if response.headers.get("x-edge-refresh") != "1":
        raise RuntimeError(
            f"{url}: edge refresh bypass did not apply; check CACHE_PURGE_TOKEN matches the API Worker secret"
        )


def _get_json(session: requests.Session, url: str, timeout: float) -> object:
    response = session.get(url, timeout=timeout)
    response.raise_for_status()
    _assert_refresh(response, url)
    payload = response.json()
    if payload.get("error"):
        raise RuntimeError(f"{url}: {payload['error']}")
    return payload.get("data")


def _fetch(url: str, timeout: float, throttle: _Throttle) -> int:
    throttle.wait()
    session = getattr(_local, "session", None)
    if session is None:
        session = requests.Session()
        session.headers.update(_headers())
        _local.session = session
    response = session.get(url, timeout=timeout)
    _assert_refresh(response, url)
    return response.status_code


def _fallback_seasons(sitemap: dict[str, object]) -> list[int]:
    races = sitemap.get("races", [])
    if not isinstance(races, list):
        return []
    return sorted({int(str(race["raceDate"])[:4]) for race in races if "raceDate" in race})


def run(api_url: str, concurrency: int, timeout: float, rate: float) -> int:
    if not os.environ.get("CACHE_PURGE_TOKEN", "").strip():
        print("CACHE_PURGE_TOKEN is required so warm requests bypass fresh edge copies.", file=sys.stderr)
        return 1
    base = api_url.rstrip("/")
    with requests.Session() as session:
        session.headers.update(_headers())
        sitemap = _get_json(session, f"{base}/api/sitemap", timeout)
        try:
            seasons_data = _get_json(session, f"{base}/api/seasons", timeout)
            rows = seasons_data if isinstance(seasons_data, list) else []
            seasons = [int(row["year"]) for row in rows if isinstance(row, dict) and "year" in row]
        except Exception:
            seasons = _fallback_seasons(sitemap) if isinstance(sitemap, dict) else []
    if not isinstance(sitemap, dict):
        raise RuntimeError("sitemap response is not an object")
    urls = warm_urls(sitemap, seasons)
    print(f"warming {len(urls)} API URLs at {base} (concurrency {concurrency}, rate {rate}/s)", flush=True)
    statuses: Counter[int] = Counter()
    failures: list[str] = []
    throttle = _Throttle(rate)
    with ThreadPoolExecutor(max_workers=concurrency) as pool:
        futures = {pool.submit(_fetch, f"{base}{path}", timeout, throttle): path for path in urls}
        for index, future in enumerate(as_completed(futures), start=1):
            path = futures[future]
            try:
                statuses[future.result()] += 1
            except Exception as error:  # network failures must fail the run
                failures.append(f"{path}: {error}")
            if index % 2000 == 0:
                print(f"  {index}/{len(urls)} done", flush=True)
    print("status tally: " + ", ".join(f"{code}={count}" for code, count in sorted(statuses.items())), flush=True)
    bad = sum(count for code, count in statuses.items() if code >= 500 or code in (403, 429))
    if failures or bad:
        for line in failures[:10]:
            print(line, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--api-url", default=os.environ.get("API_URL", "https://f1-api.gorkemkaryol.dev"))
    parser.add_argument("--concurrency", type=int, default=8)
    parser.add_argument("--timeout", type=float, default=30.0)
    parser.add_argument("--rate", type=float, default=8.0, help="requests per second (stay under 100/10 s)")
    args = parser.parse_args()
    raise SystemExit(run(args.api_url, args.concurrency, args.timeout, args.rate))
