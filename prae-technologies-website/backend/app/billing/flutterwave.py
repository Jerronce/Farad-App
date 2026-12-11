import secrets
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException, status

from app.config.plans import Plan
from app.config.settings import settings
from app.models.schemas import CheckoutRequest


def make_reference() -> str:
    return f"prae_api_{secrets.token_urlsafe(16)}"


async def create_payment_link(reference: str, plan: Plan, request: CheckoutRequest) -> str:
    if not settings.flutterwave_secret_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Flutterwave secret key is not configured on the backend.",
        )

    async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
        response = await client.post(
            "https://api.flutterwave.com/v3/payments",
            headers={"Authorization": f"Bearer {settings.flutterwave_secret_key}"},
            json={
                "tx_ref": reference,
                "amount": plan.price_usd,
                "currency": "USD",
                "redirect_url": request.redirect_url or f"{settings.public_base_url}/api/v1/billing/return",
                "customer": {"email": request.customer_email, "name": request.customer_name},
                "customizations": {
                    "title": "Prae API monthly access",
                    "description": f"{plan.name} plan - monthly API access",
                },
                "meta": {"plan_id": plan.id, "product": "prae_api"},
            },
        )
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Unable to start payment checkout.")
    payload = response.json()
    link = payload.get("data", {}).get("link")
    if not link:
        raise HTTPException(status_code=502, detail="Payment checkout did not return a usable link.")
    parsed = urlsplit(link)
    if parsed.scheme != "https" or not any(parsed.hostname == host or (parsed.hostname or "").endswith("." + host) for host in ("flutterwave.com", "dev-flutterwave.com")):
        raise HTTPException(502, "Payment checkout URL is not supported.")
    return link


async def fetch_verified_payment(reference: str) -> dict | None:
    """Return the verified Flutterwave transaction data for a reference, or None."""
    if not settings.flutterwave_secret_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Flutterwave secret key is not configured on the backend.",
        )

    async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
        response = await client.get(
            "https://api.flutterwave.com/v3/transactions/verify_by_reference",
            headers={"Authorization": f"Bearer {settings.flutterwave_secret_key}"},
            params={"tx_ref": reference},
        )
    if response.status_code == 404:
        return None
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Unable to verify payment right now.")
    data = response.json().get("data") or {}
    if data.get("status") == "successful" and data.get("currency") == "USD":
        return data
    return None


async def verify_payment(reference: str, expected_amount: int) -> str | None:
    if not settings.flutterwave_secret_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Flutterwave secret key is not configured on the backend.",
        )

    async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
        response = await client.get(
            "https://api.flutterwave.com/v3/transactions/verify_by_reference",
            headers={"Authorization": f"Bearer {settings.flutterwave_secret_key}"},
            params={"tx_ref": reference},
        )
    if response.status_code == 404:
        return None
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Unable to verify payment right now.")
    data = response.json().get("data") or {}
    try:
        amount = Decimal(str(data.get("amount") or 0))
    except InvalidOperation:
        return None
    currency = data.get("currency")
    status_value = data.get("status")
    if status_value == "successful" and currency == "USD" and amount == expected_amount and data.get("tx_ref") == reference:
        return str(data.get("id") or reference)
    return None
