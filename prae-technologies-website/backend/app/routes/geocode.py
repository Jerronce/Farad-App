from fastapi import APIRouter

from app.auth.api_key import ApiKeyDependency
from app.models.schemas import GeocodeRequest
from app.providers.maps import geocode as geocode_provider

router = APIRouter()


@router.post("/geocode")
async def geocode(request: GeocodeRequest, _customer=ApiKeyDependency) -> dict:
    return await geocode_provider(request.query)
