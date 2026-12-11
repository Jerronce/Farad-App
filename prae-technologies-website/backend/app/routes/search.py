from fastapi import APIRouter

from app.auth.api_key import ApiKeyDependency
from app.models.schemas import SearchRequest
from app.providers.search import web_search

router = APIRouter()


@router.post("/search")
async def search(request: SearchRequest, _customer=ApiKeyDependency) -> dict:
    return await web_search(request.query)
