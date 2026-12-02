import io

import pytest
from PIL import Image

import src.jobs.mirror_headshots as mirror
from tests.support.fake_db import FakeConnection


def png_bytes(width: int = 200, height: int = 300) -> bytes:
    image = Image.new("RGB", (width, height), (200, 30, 30))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


class FakeResponse:
    def __init__(self, content: bytes, status: int = 200):
        self.content = content
        self.status = status

    def raise_for_status(self) -> None:
        if self.status >= 400:
            raise mirror.requests.HTTPError(f"{self.status}")


def set_r2_env(monkeypatch) -> None:
    monkeypatch.setenv("R2_ENDPOINT_URL", "https://account.r2.cloudflarestorage.com")
    monkeypatch.setenv("R2_ACCESS_KEY_ID", "key")
    monkeypatch.setenv("R2_SECRET_ACCESS_KEY", "secret")
    monkeypatch.setenv("R2_BUCKET", "f1-public")


class TestTopSquare:
    def test_crops_the_top_square_and_resizes_to_webp(self):
        with Image.open(io.BytesIO(mirror.top_square_webp(png_bytes(200, 300), 64))) as image:
            assert image.format == "WEBP"
            assert image.size == (64, 64)

    def test_keeps_transparency(self):
        source = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
        buffer = io.BytesIO()
        source.save(buffer, format="PNG")

        with Image.open(io.BytesIO(mirror.top_square_webp(buffer.getvalue(), 160))) as image:
            assert image.mode in ("RGBA", "RGB")
            assert image.size == (160, 160)


class TestRun:
    def test_skips_without_r2_configuration_and_never_touches_the_database(self, monkeypatch, capsys):
        for name in ("R2_ENDPOINT_URL", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"):
            monkeypatch.delenv(name, raising=False)
        monkeypatch.setattr(mirror, "get_conn", lambda: pytest.fail("no database access when unconfigured"))

        mirror.run(2026)

        assert '"status": "skipped"' in capsys.readouterr().out

    def test_mirrors_a_pending_driver_and_records_the_key(self, monkeypatch):
        set_r2_env(monkeypatch)
        conn = FakeConnection([[{"id": 7, "headshot_url": "https://media.formula1.com/ver.png"}]])
        monkeypatch.setattr(mirror, "get_conn", lambda: conn)
        uploaded: list[tuple[str, list[int]]] = []
        monkeypatch.setattr(mirror, "upload", lambda config, key, images: uploaded.append((key, sorted(images))))
        updates: list[tuple[str, int]] = []
        monkeypatch.setattr(mirror, "execute_batch", lambda cur, statement, params: updates.extend(params))
        monkeypatch.setattr(mirror.requests, "get", lambda url, timeout: FakeResponse(png_bytes()))

        mirror.run(2026)

        assert uploaded == [("drivers/7", [64, 160])]
        assert updates == [("drivers/7", 7)]
        assert conn.commits == 1

    def test_one_dead_photo_does_not_hold_back_the_grid(self, monkeypatch):
        set_r2_env(monkeypatch)
        conn = FakeConnection([[
            {"id": 7, "headshot_url": "https://media.formula1.com/gone.png"},
            {"id": 8, "headshot_url": "https://media.formula1.com/lec.png"},
        ]])
        monkeypatch.setattr(mirror, "get_conn", lambda: conn)
        monkeypatch.setattr(mirror, "upload", lambda config, key, images: None)
        updates: list[tuple[str, int]] = []
        monkeypatch.setattr(mirror, "execute_batch", lambda cur, statement, params: updates.extend(params))

        def get(url: str, timeout: int) -> FakeResponse:
            return FakeResponse(b"", 404) if "gone" in url else FakeResponse(png_bytes())

        monkeypatch.setattr(mirror.requests, "get", get)

        mirror.run(2026)

        assert updates == [("drivers/8", 8)]

    def test_a_second_run_finds_nothing_to_mirror(self, monkeypatch):
        set_r2_env(monkeypatch)
        conn = FakeConnection([[]])
        monkeypatch.setattr(mirror, "get_conn", lambda: conn)
        monkeypatch.setattr(mirror, "upload", lambda config, key, images: pytest.fail("nothing to upload"))
        monkeypatch.setattr(mirror, "execute_batch", lambda *args: pytest.fail("nothing to update"))

        mirror.run(2026)

        assert conn.closed
