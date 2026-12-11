"""Persistence for Prae API.

Two interchangeable drivers, chosen by environment (never code changes):

- SQLite (default): zero-config local development and tests.
- PostgreSQL: production durability when PRAE_DATABASE_URL is set.
  Use a POOLED connection string on serverless (Neon/Vercel Postgres).

Every public function keeps its original signature; callers cannot tell the
drivers apart. DDL runs idempotently on first use.
"""
import logging
import os
import sqlite3
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, Iterator

from app.services.database import ph

logger = logging.getLogger("prae_api")

_POSTGRES_DSN = os.environ.get("PRAE_DATABASE_URL")
_USING_POSTGRES = False
_pool: Any = None

if _POSTGRES_DSN:
    try:
        import psycopg  # type: ignore[import-not-found]
        from psycopg.rows import dict_row  # type: ignore[import-not-found]

        from psycopg_pool import ConnectionPool  # type: ignore[import-not-found]

        _pool = ConnectionPool(_POSTGRES_DSN, min_size=0, max_size=4, open=True, kwargs={"autocommit": False, "row_factory": dict_row})
        _USING_POSTGRES = True
        logger.info("storage_driver=postgres")
    except Exception:
        logger.error("postgres_unavailable")
        if os.environ.get("PRAE_ENV") == "production":
            raise RuntimeError("Configured production database is unavailable.") from None
        _pool = None
        _USING_POSTGRES = False


def utc_now() -> str:
    return datetime.now(UTC).isoformat()


def _now() -> "str | datetime":
    """ISO string for SQLite, aware datetime for Postgres timestamptz binding."""
    return datetime.now(UTC) if _USING_POSTGRES else datetime.now(UTC).isoformat()


def month_start_dt() -> "datetime":
    now = datetime.now(UTC)
    return now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def month_start_iso() -> str:
    return month_start_dt().isoformat()


@contextmanager
def connect() -> Iterator[Any]:
    if _USING_POSTGRES and _pool is not None:
        with _pool.connection() as conn:
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
        return

    if os.environ.get("PRAE_ENV") == "production":
        raise RuntimeError("A persistent PostgreSQL database is required in production.")
    path = Path(os.environ.get("PRAE_DATABASE_PATH", "prae_api.sqlite3"))
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def _row_get(row: Any, key: str) -> Any:
    """Row access for sqlite3.Row and psycopg dict rows."""
    if row is None:
        return None
    if isinstance(row, dict):
        return row.get(key)
    try:
        return row[key]
    except (TypeError, KeyError, IndexError):
        return getattr(row, key, None)


_DDL = [
    """
    CREATE TABLE IF NOT EXISTS checkouts (
      reference VARCHAR(120) PRIMARY KEY,
      plan_id VARCHAR(40) NOT NULL,
      customer_email VARCHAR(254) NOT NULL,
      customer_name VARCHAR(120) NOT NULL,
      amount_usd INTEGER NOT NULL,
      status VARCHAR(20) NOT NULL,
      flutterwave_transaction_id VARCHAR(80),
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS api_keys (
      id SERIAL PRIMARY KEY,
      reference VARCHAR(120) NOT NULL,
      key_hash VARCHAR(64) NOT NULL UNIQUE,
      plan_id VARCHAR(40) NOT NULL,
      customer_email VARCHAR(254) NOT NULL,
      status VARCHAR(20) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS usage_events (
      id SERIAL PRIMARY KEY,
      key_hash VARCHAR(64) NOT NULL,
      route VARCHAR(120) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_usage_key_time ON usage_events(key_hash, created_at)",
    "CREATE INDEX IF NOT EXISTS idx_keys_email ON api_keys(customer_email)",
]

_ddl_done = False


def init_db() -> None:
    global _ddl_done
    if _ddl_done:
        return
    with connect() as conn:
        for statement in _DDL:
            conn.execute(statement)
    _ddl_done = True


def create_checkout(reference: str, plan_id: str, customer_email: str, customer_name: str, amount_usd: int) -> None:
    now = _now()
    with connect() as conn:
        conn.execute(
            ph(
                """
                INSERT INTO checkouts(reference, plan_id, customer_email, customer_name, amount_usd, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)
                """
            ),
            (reference, plan_id, customer_email, customer_name, amount_usd, now, now),
        )


def get_checkout(reference: str) -> Any:
    with connect() as conn:
        return conn.execute(ph("SELECT * FROM checkouts WHERE reference = ?"), (reference,)).fetchone()


def activate_subscription(reference: str, transaction_id: str, key_hash: str) -> None:
    checkout = get_checkout(reference)
    if checkout is None:
        raise ValueError("checkout not found")
    now = _now()
    with connect() as conn:
        conn.execute(
            ph("UPDATE checkouts SET status = 'active', flutterwave_transaction_id = ?, updated_at = ? WHERE reference = ?"),
            (transaction_id, now, reference),
        )
        conn.execute(
            ph(
                """
                INSERT INTO api_keys(reference, key_hash, plan_id, customer_email, status, created_at)
                VALUES (?, ?, ?, ?, 'active', ?)
                ON CONFLICT (key_hash) DO NOTHING
                """
            ),
            (reference, key_hash, checkout["plan_id"], checkout["customer_email"], now),
        )


def get_subscription(reference: str) -> Any:
    with connect() as conn:
        return conn.execute(
            ph(
                """
                SELECT c.*, k.status AS key_status, k.key_hash
                FROM checkouts c
                LEFT JOIN api_keys k ON k.reference = c.reference AND k.status = 'active'
                WHERE c.reference = ?
                """
            ),
            (reference,),
        ).fetchone()


def provision_free_key(customer_email: str, key_hash: str) -> None:
    now = _now()
    with connect() as conn:
        existing = conn.execute(
            ph("SELECT 1 FROM api_keys WHERE customer_email = ? AND reference = 'free' AND status = 'active'"),
            (customer_email,),
        ).fetchone()
        if existing:
            raise ValueError("free key already exists")
        conn.execute(
            ph(
                """
                INSERT INTO api_keys(reference, key_hash, plan_id, customer_email, status, created_at)
                VALUES ('free', ?, 'free', ?, 'active', ?)
                """
            ),
            (key_hash, customer_email, now),
        )


def get_key_by_hash(key_hash: str) -> Any:
    with connect() as conn:
        return conn.execute(
            ph("SELECT * FROM api_keys WHERE key_hash = ? AND status = 'active'"), (key_hash,)
        ).fetchone()


def record_usage(key_hash: str, route: str) -> None:
    with connect() as conn:
        conn.execute(
            ph("INSERT INTO usage_events(key_hash, route, created_at) VALUES (?, ?, ?)"),
            (key_hash, route, _now()),
        )


def count_usage_since(key_hash: str, iso_since: str) -> int:
    with connect() as conn:
        row = conn.execute(
            ph("SELECT COUNT(*) AS count FROM usage_events WHERE key_hash = ? AND created_at >= ?"),
            (key_hash, iso_since),
        ).fetchone()
    return int(_row_get(row, "count"))


def revoke_key(key_hash: str) -> int:
    with connect() as conn:
        cursor = conn.execute(
            ph("UPDATE api_keys SET status = 'revoked', revoked_at = ? WHERE key_hash = ? AND status = 'active'"),
            (_now(), key_hash),
        )
    return _rowcount(cursor)


def rotate_key(old_key_hash: str, new_key_hash: str) -> int:
    """Replace the active key row in place: same reference/plan/email, new hash."""
    with connect() as conn:
        cursor = conn.execute(
            ph(
                """
                UPDATE api_keys
                SET key_hash = ?, created_at = ?, revoked_at = NULL
                WHERE key_hash = ? AND status = 'active'
                """
            ),
            (new_key_hash, _now(), old_key_hash),
        )
    return _rowcount(cursor)


def _rowcount(cursor: Any) -> int:
    try:
        return int(cursor.rowcount or 0)
    except (TypeError, ValueError):
        return 0


def get_key_usage_summary(key_hash: str) -> dict:
    day_ago = (datetime.now(UTC) - timedelta(days=1)).isoformat()
    with connect() as conn:
        day_row = conn.execute(
            ph("SELECT COUNT(*) AS count FROM usage_events WHERE key_hash = ? AND created_at >= ?"),
            (key_hash, day_ago),
        ).fetchone()
        month_row = conn.execute(
            ph("SELECT COUNT(*) AS count FROM usage_events WHERE key_hash = ? AND created_at >= ?"),
            (key_hash, month_start_iso()),
        ).fetchone()
    return {
        "requests_last_24h": int(_row_get(day_row, "count")),
        "requests_this_month": int(_row_get(month_row, "count")),
    }
