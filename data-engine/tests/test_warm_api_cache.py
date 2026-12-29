import importlib.util
from pathlib import Path
from types import SimpleNamespace

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "warm_api_cache.py"
spec = importlib.util.spec_from_file_location("warm_api_cache", SCRIPT)
assert spec is not None and spec.loader is not None
warm = importlib.util.module_from_spec(spec)
spec.loader.exec_module(warm)


def test_run_requires_purge_token(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    monkeypatch.delenv("CACHE_PURGE_TOKEN", raising=False)

    assert warm.run("https://api.test", 1, 1.0, 10.0) == 1
    assert "CACHE_PURGE_TOKEN is required" in capsys.readouterr().err


def test_assert_refresh_requires_bypass_header() -> None:
    with pytest.raises(RuntimeError, match="edge refresh bypass"):
        warm._assert_refresh(SimpleNamespace(headers={}), "https://api.test/x")
    warm._assert_refresh(SimpleNamespace(headers={"x-edge-refresh": "1"}), "https://api.test/x")


def test_headers_sends_bearer_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CACHE_PURGE_TOKEN", "warm-secret")

    assert warm._headers()["Authorization"] == "Bearer warm-secret"
