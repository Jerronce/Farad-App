from fastapi import APIRouter, Query

from app.auth.api_key import ApiKeyDependency
from app.providers.time import get_time

router = APIRouter()


@router.get("/time")
async def time_info(query: str = Query(min_length=1, max_length=160), _customer=ApiKeyDependency) -> dict:
    return await get_time(query)
