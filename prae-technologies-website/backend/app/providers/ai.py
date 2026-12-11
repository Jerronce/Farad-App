import httpx

from app.config.settings import settings
from app.providers.base import provider_error, require_provider_key, with_retry


async def create_ai_response(prompt: str) -> dict:
    api_key = require_provider_key(settings.openai_api_key, "AI")

    async def request() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            response = await client.post(
                f"{settings.openai_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": settings.openai_model,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.4,
                },
            )
        if response.status_code >= 400:
            raise provider_error()
        payload = response.json()
        content = payload.get("choices", [{}])[0].get("message", {}).get("content", "")
        return {"provider": "openai-compatible", "model": settings.openai_model, "text": content}

    return await with_retry(request)
