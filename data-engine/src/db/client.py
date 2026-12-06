import os
from typing import Any
import psycopg2
import psycopg2.extras
import psycopg2.pool
from src.config import DATABASE_URL

# A hung query must fail the job instead of blocking the worker cycle. Long local backfills opt
# out with DB_STATEMENT_TIMEOUT_MS=0, the only supported way to disable the guard.
DB_CONNECT_TIMEOUT_S = max(1, int(os.getenv("DB_CONNECT_TIMEOUT_S", "15")))
DB_STATEMENT_TIMEOUT_MS = max(0, int(os.getenv("DB_STATEMENT_TIMEOUT_MS", "30000")))
DB_APPLICATION_NAME = os.getenv("DB_APPLICATION_NAME", "f1-data-engine")

_pool: psycopg2.pool.SimpleConnectionPool | None = None


def direct_database_url(url: str) -> str:
    """Neon's PgBouncer rejects the statement_timeout startup option, and this pool keeps
    its own sessions: use the direct host instead of the pooler."""
    return url.replace("-pooler.", ".") if "neon.tech" in url else url


def connection_options() -> dict[str, Any]:
    """Connection kwargs shared by the pool: identify the client and bound every query."""
    options: dict[str, Any] = {
        "connect_timeout": DB_CONNECT_TIMEOUT_S,
        "application_name": DB_APPLICATION_NAME,
    }
    if DB_STATEMENT_TIMEOUT_MS > 0:
        options["options"] = f"-c statement_timeout={DB_STATEMENT_TIMEOUT_MS}"
    return options


def _get_pool() -> psycopg2.pool.SimpleConnectionPool:
    global _pool
    if _pool is None:
        _pool = psycopg2.pool.SimpleConnectionPool(
            1,
            5,
            direct_database_url(DATABASE_URL),
            cursor_factory=psycopg2.extras.RealDictCursor,
            **connection_options(),
        )
    return _pool


class _PooledConnection:
    """conn.close() returns the connection to the pool instead of tearing down the
    TCP/TLS session: every job already calls close() in a finally block."""

    def __init__(self, pool: psycopg2.pool.SimpleConnectionPool, conn: Any) -> None:
        self._pool = pool
        self._conn = conn

    def close(self) -> None:
        self._pool.putconn(self._conn)

    def __getattr__(self, name: str) -> Any:
        return getattr(self._conn, name)


def _is_alive(conn: Any) -> bool:
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
        return True
    except psycopg2.OperationalError:
        return False


def get_conn() -> Any:
    """Neon closes idle connections between auto_runner cycles; validate before handing
    one out and discard+replace it rather than surfacing an SSL error on first query."""
    pool = _get_pool()
    for _ in range(pool.maxconn):
        conn = pool.getconn()
        if _is_alive(conn):
            return _PooledConnection(pool, conn)
        pool.putconn(conn, close=True)
    raise psycopg2.OperationalError("Could not obtain a live database connection")


def close_pool() -> None:
    """Called after every worker cycle: an idle socket between cycles is worth nothing, since Neon drops it anyway."""
    global _pool
    if _pool is not None:
        _pool.closeall()
        _pool = None
