from fastapi import APIRouter, Header, HTTPException, status

from app.config.plans import get_plan
from app.models.schemas import KeyActionRequest, KeyMetadataResponse, KeyRotateRequest, KeyRotateResponse, UsageResponse
from app.services.keys import generate_api_key, hash_api_key
from app.services.storage import (
    get_key_by_hash,
    get_key_usage_summary,
    revoke_key,
    rotate_key,
)


def _load_customer(api_key: str | None) -> tuple:
    if not api_key or len(api_key) < 10:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing or invalid API key.")
    key_hash = hash_api_key(api_key)
    row = get_key_by_hash(key_hash)
    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked API key.")
    plan = get_plan(row["plan_id"])
    if plan is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="API key is linked to an unknown plan.")
    return row, plan


router = APIRouter()


def _usage_payload(row, plan) -> UsageResponse:
    summary = get_key_usage_summary(row["key_hash"])
    remaining = max(0, plan.monthly_requests - summary["requests_this_month"])
    return UsageResponse(
        requests_last_24h=summary["requests_last_24h"],
        requests_this_month=summary["requests_this_month"],
        monthly_limit=plan.monthly_requests,
        rate_limit_per_minute=plan.rate_limit_per_minute,
        remaining=remaining,
    )


@router.get("/keys/metadata", response_model=KeyMetadataResponse)
async def key_metadata(x_prae_api_key: str | None = Header(default=None, alias="X-Prae-API-Key")) -> KeyMetadataResponse:
    row, plan = _load_customer(x_prae_api_key)
    return KeyMetadataResponse(
        status=row["status"],
        plan_id=row["plan_id"],
        plan_name=plan.name,
        customer_email=row["customer_email"],
        created_at=row["created_at"],
        revoked_at=row["revoked_at"],
    )


@router.get("/keys/usage", response_model=UsageResponse)
async def key_usage(x_prae_api_key: str | None = Header(default=None, alias="X-Prae-API-Key")) -> UsageResponse:
    row, plan = _load_customer(x_prae_api_key)
    return _usage_payload(row, plan)


@router.get("/usage", response_model=UsageResponse)
async def account_usage(x_prae_api_key: str | None = Header(default=None, alias="X-Prae-API-Key")) -> UsageResponse:
    row, plan = _load_customer(x_prae_api_key)
    return _usage_payload(row, plan)


@router.post("/keys/rotate", response_model=KeyRotateResponse)
async def rotate_customer_key(request: KeyRotateRequest) -> KeyRotateResponse:
    row, _plan = _load_customer(request.api_key)
    new_key = generate_api_key()
    rotate_key(row["key_hash"], hash_api_key(new_key))
    return KeyRotateResponse(
        status="active",
        plan_id=row["plan_id"],
        api_key=new_key,
        message="New key issued. The old key no longer works; save the new key now.",
    )


@router.delete("/keys", response_model=KeyMetadataResponse)
async def revoke_customer_key(request: KeyActionRequest) -> KeyMetadataResponse:
    row, plan = _load_customer(request.api_key)
    if row["reference"] == "free":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Free keys cannot be revoked; rotate instead.")
    revoke_key(row["key_hash"])
    return KeyMetadataResponse(
        status="revoked",
        plan_id=row["plan_id"],
        plan_name=plan.name,
        customer_email=row["customer_email"],
        created_at=row["created_at"],
        revoked_at=row["revoked_at"],
    )
