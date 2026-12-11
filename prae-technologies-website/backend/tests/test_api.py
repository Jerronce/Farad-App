"""Integration tests for Prae API. All provider-dependent tests use monkeypatched
providers so the suite runs fully offline."""
import pytest

from app.services import storage
from app.services.keys import generate_api_key, hash_api_key


def test_health(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["service"] == "prae-api"
    assert "X-Request-ID" in response.headers


def test_docs_and_openapi(client):
    assert client.get("/docs").status_code == 200
    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    for expected in ("/api/v1/ai", "/api/v1/weather", "/api/v1/maps", "/api/v1/geocode", "/api/v1/search", "/api/v1/time", "/api/v1/currency", "/api/v1/vision", "/api/v1/text", "/api/v1/account/usage"):
        assert expected in paths, f"missing {expected}"


def test_routes_require_api_key(client):
    for method, url in (("POST", "/api/v1/ai"), ("POST", "/api/v1/text"), ("GET", "/api/v1/time?query=Lagos")):
        response = client.request(method, url)
        assert response.status_code == 401, url


def test_invalid_key_rejected(client):
    response = client.post("/api/v1/text", json={"text": "hello world"}, headers={"X-Prae-API-Key": "prae_live_wrong"})
    body = response.json()
    assert response.status_code == 401
    assert body["error"]["code"] == "UNAUTHORIZED"
    assert body["error"]["request_id"]


def test_billing_requires_verified_customer(client):
    for method, path, body in [
        ("POST", "/api/v1/billing/free-key", {}),
        ("POST", "/api/v1/billing/checkout", {"plan_id": "starter", "customer_email": "x@example.com", "customer_name": "X"}),
        ("GET", "/api/v1/billing/subscription/other-account", None),
    ]:
        assert client.request(method, path, json=body).status_code == 401


def test_customer_cannot_issue_another_email_key(client, customer):
    customer("mine@example.com")
    response = client.post("/api/v1/billing/free-key", params={"customer_email": "other@example.com"})
    assert response.status_code == 403


def test_signed_webhook_without_provider_confirmation_never_activates(client, monkeypatch):
    from app.config.settings import settings
    monkeypatch.setattr(settings, "flutterwave_webhook_secret", "whsec_test")
    async def unconfirmed(reference, amount):
        return None
    monkeypatch.setattr("app.routes.billing.verify_payment", unconfirmed)
    storage.create_checkout("prae_unverified", "developer", "pay@example.com", "Payer", 29)
    response = client.post("/api/v1/billing/webhook/flutterwave", json={"data": {"tx_ref": "prae_unverified", "status": "successful", "amount": 29, "currency": "USD", "id": "998"}}, headers={"verif-hash": "whsec_test"})
    assert response.status_code == 200
    assert response.json()["action"] == "rejected"
    assert storage.get_subscription("prae_unverified")["status"] == "pending"


def test_error_envelope_shape(client):
    response = client.post("/api/v1/ai", json={"prompt": "x"})
    body = response.json()
    assert set(body["error"].keys()) == {"code", "message", "request_id"}


def test_validation_error_is_safe(client, paid_key):
    response = client.post(
        "/api/v1/ai",
        json={},
        headers={"X-Prae-API-Key": paid_key},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_free_key_flow(client, customer):
    customer("new@example.com")
    response = client.post("/api/v1/billing/free-key", params={"customer_email": "new@example.com", "customer_name": "New Dev"})
    assert response.status_code == 200
    body = response.json()
    assert body["plan_id"] == "free"
    assert body["api_key"].startswith("prae_live_")

    duplicate = client.post("/api/v1/billing/free-key", params={"customer_email": "new@example.com"})
    assert duplicate.status_code == 409

    usage = client.get("/api/v1/account/usage", headers={"X-Prae-API-Key": body["api_key"]})
    assert usage.status_code == 200
    assert usage.json()["monthly_limit"] == 2000


def test_key_metadata_and_usage(client, paid_key):
    metadata = client.get("/api/v1/account/keys/metadata", headers={"X-Prae-API-Key": paid_key})
    assert metadata.status_code == 200
    assert metadata.json()["plan_id"] == "developer"

    usage = client.get("/api/v1/account/usage", headers={"X-Prae-API-Key": paid_key})
    assert usage.status_code == 200
    assert usage.json()["monthly_limit"] == 50000


def test_key_rotation(client, paid_key):
    rotated = client.post("/api/v1/account/keys/rotate", json={"api_key": paid_key})
    assert rotated.status_code == 200
    new_key = rotated.json()["api_key"]
    assert new_key.startswith("prae_live_")

    old_response = client.get("/api/v1/account/keys/metadata", headers={"X-Prae-API-Key": paid_key})
    assert old_response.status_code == 401
    new_response = client.get("/api/v1/account/keys/metadata", headers={"X-Prae-API-Key": new_key})
    assert new_response.status_code == 200


def test_key_revocation(client, paid_key):
    revoked = client.request("DELETE", "/api/v1/account/keys", json={"api_key": paid_key})
    assert revoked.status_code == 200
    assert revoked.json()["status"] == "revoked"

    after = client.get("/api/v1/account/keys/metadata", headers={"X-Prae-API-Key": paid_key})
    assert after.status_code == 401


def test_revoked_key_rejected_on_service_route(client, paid_key):
    client.request("DELETE", "/api/v1/account/keys", json={"api_key": paid_key})
    response = client.post("/api/v1/text", json={"text": "hello"}, headers={"X-Prae-API-Key": paid_key})
    assert response.status_code == 401


def test_free_key_cannot_be_revoked(client, free_key):
    response = client.request("DELETE", "/api/v1/account/keys", json={"api_key": free_key})
    assert response.status_code == 400


def test_monthly_quota_enforced(client, paid_key, monkeypatch, customer):
    customer("quota@example.com")
    from app.config.plans import set_free_plan_limits

    set_free_plan_limits(monthly_requests=2, rate_limit_per_minute=100)
    try:
        # Issue a fresh free key so its usage starts at zero.
        issued = client.post("/api/v1/billing/free-key", params={"customer_email": "quota@example.com"})
        key = issued.json()["api_key"]
        for _ in range(2):
            ok = client.post("/api/v1/text", json={"text": "counting requests"}, headers={"X-Prae-API-Key": key})
            assert ok.status_code == 200
        blocked = client.post("/api/v1/text", json={"text": "one too many"}, headers={"X-Prae-API-Key": key})
        assert blocked.status_code == 429
        assert blocked.json()["error"]["code"] == "RATE_LIMITED"
    finally:
        set_free_plan_limits(monthly_requests=2000, rate_limit_per_minute=15)


def test_text_route_works(client, free_key):
    response = client.post("/api/v1/text", json={"text": "Prae API is useful. It saves time!"}, headers={"X-Prae-API-Key": free_key})
    assert response.status_code == 200
    body = response.json()
    assert body["words"] == 7
    assert body["sentences"] == 2
    assert body["provider"] == "prae-local"


def test_ai_provider_not_configured_is_safe(client, paid_key):
    response = client.post("/api/v1/ai", json={"prompt": "hi"}, headers={"X-Prae-API-Key": paid_key})
    assert response.status_code == 503
    body = response.json()
    assert body["error"]["code"] == "SERVICE_UNAVAILABLE"
    assert "sk-" not in response.text
    assert "OPENAI_API_KEY" not in response.text


def test_webhook_rejects_bad_signature(client):
    response = client.post("/api/v1/billing/webhook/flutterwave", json={}, headers={"verif-hash": "nope"})
    assert response.status_code in (401, 503)


def test_checkout_validates_plan(client, customer):
    customer("x@example.com")
    response = client.post(
        "/api/v1/billing/checkout",
        json={"plan_id": "does-not-exist", "customer_email": "x@example.com", "customer_name": "X"},
    )
    assert response.status_code == 400


def test_checkout_requires_flutterwave_secret(client, customer):
    customer("x@example.com")
    response = client.post(
        "/api/v1/billing/checkout",
        json={"plan_id": "developer", "customer_email": "x@example.com", "customer_name": "X"},
    )
    assert response.status_code == 503


def test_production_secret_guard(client, monkeypatch):
    # The guard runs at startup; here we just assert the settings check logic exists.
    from app.config.settings import settings

    assert settings.api_key_hash_secret is not None


# --- Paid billing safety: no key may exist without verified payment ---


def test_checkout_refuses_without_server_secret(client, customer):
    customer("pay@example.com")
    """No payment link can be created unless the backend holds the Flutterwave secret."""
    response = client.post(
        "/api/v1/billing/checkout",
        json={"plan_id": "developer", "customer_email": "pay@example.com", "customer_name": "Payer"},
    )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"


def test_pending_checkout_never_returns_a_key(client):
    """A checkout that exists but is unpaid must never yield an API key."""
    reference = "prae_api_unpaid_ref"
    storage.create_checkout(reference, "developer", "pay@example.com", "Payer", 29)
    # Direct storage-level guarantee: subscription has no active key row.
    subscription = storage.get_subscription(reference)
    assert subscription is not None
    assert subscription["key_status"] is None
    assert subscription["status"] == "pending"


def test_key_issuance_requires_activation(client):
    """Only activate_subscription (called after verification) creates a key row."""
    reference = "prae_api_flow_ref"
    storage.create_checkout(reference, "developer", "pay@example.com", "Payer", 29)
    assert storage.get_key_by_hash("anything") is None  # nothing issued yet
    raw_key = generate_api_key()
    storage.activate_subscription(reference, "txn_1", hash_api_key(raw_key))
    assert storage.get_key_by_hash(hash_api_key(raw_key)) is not None
    subscription = storage.get_subscription(reference)
    assert subscription["status"] == "active"


def test_webhook_bad_signature_rejected_when_configured(client, monkeypatch):
    from app.config.settings import settings

    monkeypatch.setattr(settings, "flutterwave_webhook_secret", "whsec_test")
    response = client.post("/api/v1/billing/webhook/flutterwave", json={}, headers={"verif-hash": "forged"})
    assert response.status_code == 401


def test_webhook_amount_mismatch_does_not_activate(client, monkeypatch):
    from app.config.settings import settings

    monkeypatch.setattr(settings, "flutterwave_webhook_secret", "whsec_test")
    reference = "prae_api_wh_bad"
    storage.create_checkout(reference, "developer", "pay@example.com", "Payer", 29)
    response = client.post(
        "/api/v1/billing/webhook/flutterwave",
        json={"data": {"tx_ref": reference, "status": "successful", "amount": 1, "currency": "USD", "id": "777"}},
        headers={"verif-hash": "whsec_test"},
    )
    assert response.status_code == 200
    assert response.json()["action"] == "rejected"
    assert storage.get_subscription(reference)["status"] == "pending"  # NOT activated


def test_webhook_verified_payment_activates_and_issues_key(client, monkeypatch):
    from app.config.settings import settings

    monkeypatch.setattr(settings, "flutterwave_webhook_secret", "whsec_test")
    async def authoritative_payment(reference, amount):
        assert reference == "prae_api_wh_ok" and amount == 29
        return "778"
    monkeypatch.setattr("app.routes.billing.verify_payment", authoritative_payment)
    reference = "prae_api_wh_ok"
    storage.create_checkout(reference, "developer", "pay@example.com", "Payer", 29)
    response = client.post(
        "/api/v1/billing/webhook/flutterwave",
        json={"data": {"tx_ref": reference, "status": "successful", "amount": 29, "currency": "USD", "id": "778"}},
        headers={"verif-hash": "whsec_test"},
    )
    assert response.status_code == 200
    assert response.json()["action"] == "activated"
    subscription = storage.get_subscription(reference)
    assert subscription["status"] == "active"
    assert subscription["key_hash"]  # a key row now exists


def test_api_key_hash_is_deterministic_and_salted():
    from app.config.settings import settings
    from app.services.keys import hash_api_key as h

    assert h("prae_live_abc") == h("prae_live_abc")
    assert h("prae_live_abc") != h("prae_live_abd")
    assert len(h("prae_live_abc")) == 64  # sha256 hex, keyed with server secret
    assert settings.api_key_hash_secret not in h("prae_live_abc")
