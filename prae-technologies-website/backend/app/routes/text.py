from fastapi import APIRouter

from app.auth.api_key import ApiKeyDependency
from app.models.schemas import TextStatsRequest
from app.providers.text import compute_text_stats

router = APIRouter()


@router.post("/text")
async def text_stats(request: TextStatsRequest, _customer=ApiKeyDependency) -> dict:
    return compute_text_stats(request.text)
