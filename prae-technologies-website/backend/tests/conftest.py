import os
import tempfile

import pytest

os.environ.setdefault("PRAE_DATABASE_PATH", os.path.join(tempfile.gettempdir(), "prae_api_test.sqlite3"))
os.environ.setdefault("PRAE_API_KEY_HASH_SECRET", "test-secret-not-for-production")

from fastapi.testclient import TestClient  # noqa: E402

from app.config.plans import PLANS, set_free_plan_limits  # noqa: E402
from app.main import app  # noqa: E402
from app.services import storage  # noqa: E402
from app.services.keys import generate_api_key, hash_api_key  # noqa: E402
from app.auth.customer import Customer, current_customer


@pytest.fixture()
def customer(client):
    """Only tests explicitly requesting this fixture receive a verified identity."""
    def select(email):
        app.dependency_overrides[current_customer] = lambda: Customer(uid="test-customer", email=email)
    yield select
    app.dependency_overrides.pop(current_customer, None)


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_path = tmp_path / "test.sqlite3"
    monkeypatch.setenv("PRAE_DATABASE_PATH", str(db_path))
    monkeypatch.delenv("PRAE_DATABASE_URL", raising=False)
    storage._ddl_done = False  # re-run DDL against this test's fresh database
    storage.init_db()
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def paid_key():
    """Insert an activated paid checkout + key, returning the raw key."""
    reference = "prae_api_test_reference"
    storage.create_checkout(reference, "developer", "dev@example.com", "Dev Tester", 29)
    raw_key = generate_api_key()
    storage.activate_subscription(reference, "txn_123", hash_api_key(raw_key))
    return raw_key


@pytest.fixture()
def free_key():
    storage.provision_free_key("free-user@example.com", "placeholder-hash")
    raw_key = generate_api_key()
    from app.services.storage import rotate_key

    rotate_key("placeholder-hash", hash_api_key(raw_key))
    return raw_key


def test_free_plan_defaults():
    assert PLANS["free"].price_usd == 0
    set_free_plan_limits(100, 5)
    assert PLANS["free"].monthly_requests == 100
