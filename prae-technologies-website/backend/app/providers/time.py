import httpx

from app.config.settings import settings
from app.providers.base import provider_error, with_retry


async def get_time(query: str) -> dict:
    """World time for a place. Open-Meteo geocoding needs no API key and is
    free for non-commercial use, which makes a clean keyless default."""

    async def request() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            geo = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": query, "count": 1},
            )
        if geo.status_code >= 400:
            raise provider_error()
        results = geo.json().get("results") or []
        if not results:
            return {"provider": "open-meteo", "query": query, "found": False}
        place = results[0]
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            forecast = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": place["latitude"],
                    "longitude": place["longitude"],
                    "current": "temperature_2m",
                    "timezone": "auto",
                },
            )
        if forecast.status_code >= 400:
            raise provider_error()
        payload = forecast.json()
        return {
            "provider": "open-meteo",
            "query": query,
            "found": True,
            "place": place.get("name"),
            "country": place.get("country"),
            "timezone": payload.get("timezone"),
            "utc_offset_seconds": payload.get("utc_offset_seconds"),
            "local_time": payload.get("current", {}).get("time"),
        }

    return await with_retry(request)
