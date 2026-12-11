from fastapi import APIRouter

from app.auth.api_key import ApiKeyDependency
from app.models.schemas import MapsRequest
from app.providers.maps import route

router = APIRouter()


@router.post("/maps")
async def maps(request: MapsRequest, _customer=ApiKeyDependency) -> dict:
    return await route(request.origin, request.destination)
