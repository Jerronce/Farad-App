"""Driver and dialect selection for storage.

PostgreSQL (production) when PRAE_DATABASE_URL is set; SQLite (local dev and
tests) otherwise. Queries are written once in ANSI SQL with ? placeholders
and converted per dialect by ph().
"""
import os


def is_postgres() -> bool:
    return bool(os.environ.get("PRAE_DATABASE_URL"))


def ph(query: str) -> str:
    """Convert ? placeholders to the active dialect's placeholder style."""
    return query.replace("?", "%s") if is_postgres() else query
