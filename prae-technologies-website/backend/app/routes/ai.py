from fastapi import APIRouter

from app.auth.api_key import ApiKeyDependency
from app.models.schemas import AIRequest
from app.providers.ai import create_ai_response

router = APIRouter()


@router.post("/ai")
async def ai(request: AIRequest, _customer=ApiKeyDependency) -> dict:
    return await create_ai_response(request.prompt)
