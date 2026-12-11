import asyncio
from collections.abc import Awaitable, Callable
from typing import TypeVar

import httpx
from fastapi import HTTPException, status

from app.config.settings import settings

T = TypeVar("T")


def require_provider_key(value: str | None, provider_name: str) -> str:
    if not value:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"{provider_name} provider is not configured.",
        )
    return value


async def with_retry(operation: Callable[[], Awaitable[T]]) -> T:
    last_error: Exception | None = None
    attempts = max(1, settings.provider_retries + 1)
    for attempt in range(attempts):
        try:
            return await operation()
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            last_error = exc
            if attempt < attempts - 1:
                await asyncio.sleep(0.25 * (attempt + 1))
    raise HTTPException(status_code=504, detail="Upstream provider timed out or is unavailable.") from last_error


def provider_error() -> HTTPException:
    return HTTPException(status_code=502, detail="Provider request failed. Try again later.")
