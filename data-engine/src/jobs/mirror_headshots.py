"""Mirrors the current grid's headshots into the public R2 bucket at 64 and 160 px WebP.

The source is a live formula1.com URL; pages must never depend on that host. The mirror is fixed for
the life of a driver row, so re-running is a no-op. Without the R2_* variables (local dev, CI) the
job logs a skip instead of failing the chain.
"""
import io
import json
import os
from dataclasses import dataclass

import requests
from PIL import Image
from psycopg2.extras import execute_batch

from src.db.client import get_conn
from src.utils.logging_utils import log_job_ok

JOB = "mirror_headshots"
SIZES = (64, 160)
TIMEOUT_SECONDS = 20
MAX_SOURCE_BYTES = 8_000_000
QUALITY = 82


@dataclass(frozen=True)
class R2Config:
    endpoint: str
    access_key: str
    secret_key: str
    bucket: str


def r2_config() -> R2Config | None:
    values = (
        os.environ.get("R2_ENDPOINT_URL", ""),
        os.environ.get("R2_ACCESS_KEY_ID", ""),
        os.environ.get("R2_SECRET_ACCESS_KEY", ""),
        os.environ.get("R2_BUCKET", ""),
    )
    return R2Config(*values) if all(values) else None


def headshot_key(driver_id: int) -> str:
    return f"drivers/{driver_id}"


def top_square_webp(source: bytes, size: int) -> bytes:
    """Headshots are portrait and the head sits at the top, so crop the top square (the UI's object-top)."""
    with Image.open(io.BytesIO(source)) as image:
        image.load()
        width, height = image.size
        side = min(width, height)
        left = (width - side) // 2
        square = image.crop((left, 0, left + side, side)).resize((size, size), Image.LANCZOS)
        keeps_alpha = "A" in square.getbands() or "transparency" in image.info
        output = io.BytesIO()
        square.convert("RGBA" if keeps_alpha else "RGB").save(output, format="WEBP", quality=QUALITY, method=4)
        return output.getvalue()


def upload(config: R2Config, key: str, images: dict[int, bytes]) -> None:
    import boto3

    client = boto3.client(
        "s3",
        endpoint_url=config.endpoint,
        region_name="auto",
        aws_access_key_id=config.access_key,
        aws_secret_access_key=config.secret_key,
    )
    for size, body in images.items():
        client.put_object(
            Bucket=config.bucket,
            Key=f"{key}/{size}.webp",
            Body=body,
            ContentType="image/webp",
            CacheControl="public, max-age=31536000, immutable",
        )


def _pending_drivers(year: int) -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT d.id, d.headshot_url FROM drivers d JOIN seasons s ON s.id = d.season_id "
                "WHERE s.year = %s AND d.headshot_key IS NULL AND d.headshot_url LIKE 'http%' "
                "ORDER BY d.id",
                (year,),
            )
            return list(cur.fetchall())
    finally:
        conn.close()


def _mark_mirrored(updates: list[tuple[str, int]]) -> None:
    if not updates:
        return
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            execute_batch(cur, "UPDATE drivers SET headshot_key = %s WHERE id = %s", updates)
        conn.commit()
    finally:
        conn.close()


def run(year: int) -> None:
    config = r2_config()
    if config is None:
        print(json.dumps({"job": JOB, "status": "skipped", "year": year, "reason": "R2 not configured"}))
        return

    updates: list[tuple[str, int]] = []
    failed = 0
    for row in _pending_drivers(year):
        try:
            response = requests.get(row["headshot_url"], timeout=TIMEOUT_SECONDS)
            response.raise_for_status()
            if len(response.content) > MAX_SOURCE_BYTES:
                raise ValueError("source image too large")
            key = headshot_key(row["id"])
            upload(config, key, {size: top_square_webp(response.content, size) for size in SIZES})
            updates.append((key, row["id"]))
        except Exception as error:  # one dead photo must not hold back the rest of the grid
            failed += 1
            print(json.dumps({"job": JOB, "status": "failed", "driver_id": row["id"], "error": str(error)}))

    _mark_mirrored(updates)
    log_job_ok(JOB, year=year, mirrored=len(updates), failed=failed)
