from fastapi import APIRouter, Query

from app.auth.api_key import ApiKeyDependency
from app.providers.currency import convert_currency

router = APIRouter()


@router.get("/currency")
async def currency(
    base: str = Query(min_length=3, max_length=3),
    target: str = Query(min_length=3, max_length=3),
    amount: float = Query(default=1.0, ge=0, le=1_000_000_000),
    _customer=ApiKeyDependency,
) -> dict:
    return await convert_currency(base, target, amount)
