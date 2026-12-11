import httpx

from app.config.settings import settings
from app.providers.base import provider_error, require_provider_key, with_retry


async def get_weather(location: str) -> dict:
    api_key = require_provider_key(settings.openweathermap_api_key, "Weather")

    async def request() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            response = await client.get(
                "https://api.openweathermap.org/data/2.5/weather",
                params={"q": location, "appid": api_key, "units": "metric"},
            )
        if response.status_code >= 400:
            raise provider_error()
        payload = response.json()
        return {
            "provider": "openweathermap",
            "location": payload.get("name", location),
            "temperature_c": payload.get("main", {}).get("temp"),
            "summary": (payload.get("weather") or [{}])[0].get("description"),
            "wind_mps": payload.get("wind", {}).get("speed"),
        }

    return await with_retry(request)
