import httpx

from app.config.settings import settings
from app.providers.base import provider_error, require_provider_key, with_retry


async def geocode(query: str) -> dict:
    api_key = require_provider_key(settings.mapbox_api_key, "Maps/geocoding")

    async def request() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            response = await client.get(
                f"https://api.mapbox.com/geocoding/v5/mapbox.places/{query}.json",
                params={"access_token": api_key, "limit": 5},
            )
        if response.status_code >= 400:
            raise provider_error()
        payload = response.json()
        results = [
            {
                "name": item.get("place_name"),
                "longitude": (item.get("center") or [None, None])[0],
                "latitude": (item.get("center") or [None, None])[1],
            }
            for item in payload.get("features", [])
        ]
        return {"provider": "mapbox", "query": query, "results": results}

    return await with_retry(request)


async def route(origin: str, destination: str) -> dict:
    origin_data = await geocode(origin)
    destination_data = await geocode(destination)
    if not origin_data["results"] or not destination_data["results"]:
        return {"provider": "mapbox", "summary": "Route unavailable for supplied locations.", "routes": []}

    start = origin_data["results"][0]
    end = destination_data["results"][0]
    coords = f"{start['longitude']},{start['latitude']};{end['longitude']},{end['latitude']}"

    async def request() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            response = await client.get(
                f"https://api.mapbox.com/directions/v5/mapbox/driving/{coords}",
                params={"access_token": settings.mapbox_api_key, "overview": "false"},
            )
        if response.status_code >= 400:
            raise provider_error()
        payload = response.json()
        routes = [
            {"distance_m": item.get("distance"), "duration_s": item.get("duration")}
            for item in payload.get("routes", [])
        ]
        return {"provider": "mapbox", "origin": start["name"], "destination": end["name"], "routes": routes}

    return await with_retry(request)
