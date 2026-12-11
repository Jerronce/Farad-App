from fastapi import HTTPException, status

from app.billing.flutterwave import create_payment_link, fetch_verified_payment, make_reference, verify_payment
from app.config.plans import get_plan
from app.models.schemas import CheckoutRequest, CheckoutResponse, SubscriptionResponse
from app.services.keys import generate_api_key, hash_api_key
from app.services.storage import activate_subscription, create_checkout, get_checkout, get_subscription


async def start_checkout(request: CheckoutRequest) -> CheckoutResponse:
    plan = get_plan(request.plan_id)
    if plan is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown API plan.")

    reference = make_reference()
    create_checkout(reference, plan.id, request.customer_email, request.customer_name, plan.price_usd)
    payment_link = await create_payment_link(reference, plan, request)
    return CheckoutResponse(reference=reference, payment_link=payment_link)


async def get_or_verify_subscription(reference: str) -> SubscriptionResponse:
    checkout = get_checkout(reference)
    plan_id = checkout["plan_id"] if checkout is not None else ""

    # Serverless-safe: if the pending checkout row was lost (ephemeral /tmp
    # database on Vercel), reconstruct it from Flutterwave's verified payment
    # data instead of failing. The payment provider remains the source of truth.
    if checkout is None:
        verified = await fetch_verified_payment(reference)
        if verified is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription reference not found.")
        meta = verified.get("meta") or {}
        plan_id = str(meta.get("plan_id") or "")
        plan = get_plan(plan_id)
        if plan is None or int(float(verified.get("amount") or 0)) != plan.price_usd:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown API plan.")
        customer = verified.get("customer") or {}
        create_checkout(
            reference,
            plan.id,
            str(customer.get("email") or "unknown@example.com"),
            str(customer.get("name") or customer.get("email") or "Customer"),
            plan.price_usd,
        )
        checkout = get_checkout(reference)

    plan = get_plan(plan_id)
    if plan is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown API plan.")

    issued_key: str | None = None
    if checkout["status"] != "active":
        transaction_id = await verify_payment(reference, plan.price_usd)
        if transaction_id:
            issued_key = generate_api_key()
            activate_subscription(reference, transaction_id, hash_api_key(issued_key))

    subscription = get_subscription(reference)
    if subscription is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription reference not found.")

    status_value = subscription["status"]
    if status_value != "active":
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail="Payment is not verified yet.")

    return SubscriptionResponse(
        reference=reference,
        status=status_value,
        plan_id=plan.id,
        plan_name=plan.name,
        requests_remaining=plan.monthly_requests,
        rate_limit_per_minute=plan.rate_limit_per_minute,
        api_key=issued_key,
    )
