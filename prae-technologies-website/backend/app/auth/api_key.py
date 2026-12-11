from datetime import UTC, datetime, timedelta

from fastapi import Depends, Header, HTTPException, Request, status

from app.config.plans import get_plan
from app.services.keys import hash_api_key
from app.services.storage import count_usage_since, get_key_by_hash, record_usage


class ApiCustomer:
    def __init__(self, key_hash: str, plan_id: str, customer_email: str):
        self.key_hash = key_hash
        self.plan_id = plan_id
        self.customer_email = customer_email


async def require_api_key(
    request: Request,
    x_prae_api_key: str | None = Header(default=None, alias="X-Prae-API-Key"),
) -> ApiCustomer:
    if not x_prae_api_key:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing X-Prae-API-Key header.")

    key_hash = hash_api_key(x_prae_api_key)
    row = get_key_by_hash(key_hash)
    if row is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked API key.")

    plan = get_plan(row["plan_id"])
    if plan is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="API key is linked to an unknown plan.")

    now = datetime.now(UTC)
    minute_count = count_usage_since(key_hash, (now - timedelta(minutes=1)).isoformat())
    if minute_count >= plan.rate_limit_per_minute:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Rate limit exceeded.")

    month_count = count_usage_since(key_hash, (now - timedelta(days=30)).isoformat())
    if month_count >= plan.monthly_requests:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Monthly request quota exceeded.")

    record_usage(key_hash, request.url.path)
    return ApiCustomer(key_hash=key_hash, plan_id=row["plan_id"], customer_email=row["customer_email"])


ApiKeyDependency = Depends(require_api_key)
