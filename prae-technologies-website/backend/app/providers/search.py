import httpx

from app.config.settings import settings
from app.providers.base import provider_error, require_provider_key, with_retry


async def web_search(query: str) -> dict:
    api_key = require_provider_key(settings.brave_search_api_key, "Search")

    async def request() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            response = await client.get(
                "https://api.search.brave.com/res/v1/web/search",
                headers={"X-Subscription-Token": api_key},
                params={"q": query, "count": 5},
            )
        if response.status_code >= 400:
            raise provider_error()
        payload = response.json()
        results = [
            {"title": item.get("title"), "url": item.get("url"), "description": item.get("description")}
            for item in payload.get("web", {}).get("results", [])
        ]
        return {"provider": "brave-search", "query": query, "results": results}

    return await with_retry(request)
