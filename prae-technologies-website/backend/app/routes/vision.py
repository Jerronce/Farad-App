from fastapi import APIRouter

from app.auth.api_key import ApiKeyDependency
from app.models.schemas import VisionRequest
from app.providers.vision import analyze_image

router = APIRouter()


@router.post("/vision")
async def vision(request: VisionRequest, _customer=ApiKeyDependency) -> dict:
    return await analyze_image(request.image_url)
