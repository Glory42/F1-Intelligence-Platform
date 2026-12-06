from unittest.mock import patch

import pytest

from src.db import client


@pytest.fixture(autouse=True)
def _reset_pool(monkeypatch):
    monkeypatch.setattr(client, "_pool", None)
    yield
    client._pool = None


def test_pool_identifies_the_client_and_bounds_queries(monkeypatch):
    monkeypatch.setenv("DB_CONNECT_TIMEOUT_S", "9")
    monkeypatch.setenv("DB_STATEMENT_TIMEOUT_MS", "45000")
    monkeypatch.setenv("DB_APPLICATION_NAME", "f1-test")
    monkeypatch.setattr(client, "DB_CONNECT_TIMEOUT_S", 9)
    monkeypatch.setattr(client, "DB_STATEMENT_TIMEOUT_MS", 45000)
    monkeypatch.setattr(client, "DB_APPLICATION_NAME", "f1-test")

    with patch.object(client.psycopg2.pool, "SimpleConnectionPool") as pool:
        client._get_pool()

    args, kwargs = pool.call_args
    assert kwargs["connect_timeout"] == 9
    assert kwargs["application_name"] == "f1-test"
    assert kwargs["options"] == "-c statement_timeout=45000"


def test_a_long_backfill_can_opt_out_of_the_statement_timeout(monkeypatch):
    monkeypatch.setattr(client, "DB_STATEMENT_TIMEOUT_MS", 0)

    with patch.object(client.psycopg2.pool, "SimpleConnectionPool") as pool:
        client._get_pool()

    assert "options" not in pool.call_args.kwargs


def test_connection_options_are_always_bounded_by_default():
    assert client.DB_CONNECT_TIMEOUT_S >= 1
    assert client.DB_STATEMENT_TIMEOUT_MS > 0


def test_pool_connects_to_the_direct_neon_host(monkeypatch):
    monkeypatch.setattr(
        client,
        "DATABASE_URL",
        "postgresql://u:p@ep-test-pooler.c-3.eu-central-1.aws.neon.tech/neondb",
    )

    with patch.object(client.psycopg2.pool, "SimpleConnectionPool") as pool:
        client._get_pool()

    assert pool.call_args.args[2] == "postgresql://u:p@ep-test.c-3.eu-central-1.aws.neon.tech/neondb"


def test_a_non_neon_url_is_used_as_is():
    assert client.direct_database_url("postgresql://f1:f1@localhost:5435/f1_dev") == (
        "postgresql://f1:f1@localhost:5435/f1_dev"
    )
