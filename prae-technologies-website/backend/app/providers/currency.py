import httpx
from fastapi import HTTPException, status

from app.config.settings import settings
from app.providers.base import provider_error, with_retry


async def convert_currency(base: str, target: str, amount: float = 1.0) -> dict:
    """Currency conversion via Frankfurter (ECB reference rates, free, keyless).
    Rates are reference rates and may lag; this is not a trading API."""
    base = base.strip().upper()[:3]
    target = target.strip().upper()[:3]
    amount = max(0.0, min(float(amount), 1_000_000_000))

    if base == target:
        return {"provider": "frankfurter", "base": base, "target": target, "amount": amount, "rate": 1.0, "result": amount}

    async def request() -> dict:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds, follow_redirects=True) as client:
            response = await client.get(
                "https://api.frankfurter.dev/v1/latest",
                params={"base": base, "symbols": target},
            )
        if response.status_code >= 400:
            raise provider_error()
        try:
            payload = response.json()
        except ValueError:
            raise provider_error()
        rates = payload.get("rates", {})
        if target not in rates:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown or unsupported currency code.")
        rate = float(rates[target])
        return {
            "provider": "frankfurter",
            "base": base,
            "target": target,
            "amount": amount,
            "rate": rate,
            "result": round(amount * rate, 6),
            "rate_date": payload.get("date"),
        }

    return await with_retry(request)
