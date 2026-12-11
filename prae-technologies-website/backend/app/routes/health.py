from fastapi import APIRouter

from app.config.settings import settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict:
    return {
        "status": "ok",
        "service": "prae-api",
        "billing_configured": bool(settings.flutterwave_secret_key),
        "providers": {
            "ai_vision": bool(settings.openai_api_key),
            "weather": bool(settings.openweathermap_api_key),
            "maps_geocoding": bool(settings.mapbox_api_key),
            "search": bool(settings.brave_search_api_key),
            "time": True,  # Open-Meteo: keyless
            "currency": True,  # Frankfurter (ECB): keyless
            "text": True,  # runs locally, no provider
        },
    }
