from fastapi import APIRouter

from app.auth.api_key import ApiKeyDependency
from app.models.schemas import WeatherRequest
from app.providers.weather import get_weather

router = APIRouter()


@router.post("/weather")
async def weather(request: WeatherRequest, _customer=ApiKeyDependency) -> dict:
    return await get_weather(request.location)
