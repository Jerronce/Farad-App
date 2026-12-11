import hmac
import logging

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status

from app.auth.customer import Customer, current_customer
from app.config.plans import get_plan
from app.config.settings import settings
from app.models.schemas import CheckoutRequest, CheckoutResponse, SubscriptionResponse
from app.services.billing import get_or_verify_subscription, start_checkout
from app.billing.flutterwave import verify_payment
from app.services.keys import generate_api_key, hash_api_key
from app.services.storage import activate_subscription, get_checkout, provision_free_key

logger = logging.getLogger("prae_api")

router = APIRouter()


@router.post("/checkout", response_model=CheckoutResponse)
async def checkout(request: CheckoutRequest, customer: Customer = Depends(current_customer)) -> CheckoutResponse:
    if str(request.customer_email).lower() != customer.email:
        raise HTTPException(403, "Checkout must use your verified account email.")
    return await start_checkout(request)


@router.get("/subscription/{reference}", response_model=SubscriptionResponse)
async def subscription(reference: str, customer: Customer = Depends(current_customer)) -> SubscriptionResponse:
    row = get_checkout(reference)
    if row is None or str(row["customer_email"]).lower() != customer.email:
        raise HTTPException(404, "Checkout not found in your account.")
    return await get_or_verify_subscription(reference)


@router.post("/free-key")
async def free_key(customer: Customer = Depends(current_customer), customer_email: str | None = None, customer_name: str = "Developer") -> SubscriptionResponse:
    """Issue one free-tier key per email without payment."""
    if customer_email is not None and customer_email.lower() != customer.email:
        raise HTTPException(403, "Use your verified account email.")
    customer_email = customer.email
    plan = get_plan("free")
    if plan is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Free tier is not enabled.")
    issued = generate_api_key()
    try:
        provision_free_key(customer_email.strip().lower(), hash_api_key(issued))
    except ValueError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A free key already exists for this email.")
    return SubscriptionResponse(
        reference="free",
        status="active",
        plan_id=plan.id,
        plan_name=plan.name,
        requests_remaining=plan.monthly_requests,
        rate_limit_per_minute=plan.rate_limit_per_minute,
        api_key=issued,
    )


@router.post("/webhook/flutterwave")
async def flutterwave_webhook(
    request: Request,
    verif_hash: str | None = Header(default=None, alias="verif-hash"),
) -> dict:
    """Flutterwave webhooks include a verif-hash header equal to the secret
    configured in the dashboard. We verify it, then activate the subscription
    and issue the key, mirroring the pull-based verification."""
    secret = settings.flutterwave_webhook_secret
    if not secret:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Webhook secret is not configured.")
    if not verif_hash or not hmac.compare_digest(verif_hash, secret):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid webhook signature.")

    raw = await request.body()
    if len(raw) > 24000:
        raise HTTPException(413, "Webhook body too large.")
    payload = await request.json()
    data = payload.get("data", {}) if isinstance(payload, dict) else {}
    if data.get("status") != "successful":
        return {"received": True, "action": "ignored"}

    reference = str(data.get("tx_ref") or "")
    checkout = get_checkout(reference)
    if checkout is None:
        logger.info("webhook_unknown_reference reference=%s", reference)
        return {"received": True, "action": "ignored"}

    from decimal import Decimal, InvalidOperation
    try:
        amount = Decimal(str(data.get("amount") or 0))
    except InvalidOperation:
        return {"received": True, "action": "rejected"}
    currency = data.get("currency")
    if currency != "USD" or amount != checkout["amount_usd"]:
        logger.warning("webhook_amount_mismatch reference=%s", reference)
        return {"received": True, "action": "rejected"}

    if checkout["status"] != "active":
        transaction_id = await verify_payment(reference, checkout["amount_usd"])
        if not transaction_id or str(transaction_id) != str(data.get("id")):
            return {"received": True, "action": "rejected"}
        issued_key = generate_api_key()
        activate_subscription(reference, transaction_id, hash_api_key(issued_key))
        logger.info("webhook_activated reference=%s", reference)
    return {"received": True, "action": "activated"}
