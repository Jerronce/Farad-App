import base64

import httpx

from app.config.settings import settings
from app.providers.base import provider_error, require_provider_key, with_retry

_MAX_IMAGE_BYTES = 4 * 1024 * 1024


async def analyze_image(image_url: str) -> dict:
    api_key = require_provider_key(settings.openai_api_key, "Vision")

    async def fetch_and_describe() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds, follow_redirects=True) as client:
            image_response = await client.get(image_url)
        if image_response.status_code >= 400:
            raise provider_error()
        image_bytes = image_response.content
        if len(image_bytes) > _MAX_IMAGE_BYTES:
            raise httpx.HTTPError("image too large")
        content_type = image_response.headers.get("content-type", "image/jpeg")
        if not content_type.startswith("image/"):
            raise httpx.HTTPError("url is not an image")
        data_url = f"data:{content_type};base64,{base64.b64encode(image_bytes).decode('ascii')}"

        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds * 2) as client:
            response = await client.post(
                f"{settings.openai_base_url.rstrip('/')}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": settings.openai_model,
                    "messages": [
                        {
                            "role": "user",
                            "content": [
                                {"type": "text", "text": "Describe this image concisely for a developer API response."},
                                {"type": "image_url", "image_url": {"url": data_url}},
                            ],
                        }
                    ],
                    "max_tokens": 300,
                },
            )
        if response.status_code >= 400:
            raise provider_error()
        payload = response.json()
        text = payload.get("choices", [{}])[0].get("message", {}).get("content", "")
        return {"provider": "openai-compatible", "model": settings.openai_model, "description": text}

    return await with_retry(fetch_and_describe)
