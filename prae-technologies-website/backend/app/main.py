import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.settings import settings
from app.core.errors import install_error_handlers
from app.middleware.request_logging import setup_request_context
from app.routes import ai, billing, geocode, health, keys, maps, search, time as time_route, vision, weather
from app.routes import currency, text as text_route
from app.services.storage import init_db

logger = logging.getLogger("prae_api")

app = FastAPI(
    title="Prae API",
    version="1.1.0",
    description=(
        "Prae API is Prae Technologies' developer gateway: one key, clean JSON, "
        "and friendly errors over configured third-party providers. Provider "
        "services are not owned by Prae Technologies; upstream quotas apply."
    ),
    contact={"name": "Prae Technologies", "url": "https://praetechnologies.web.app"},
)

setup_request_context(app)
install_error_handlers(app)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Prae-API-Key", "X-Request-ID"],
    expose_headers=["X-Request-ID"],
)

app.include_router(health.router, prefix="/api/v1")
app.include_router(keys.router, prefix="/api/v1/account", tags=["account"])
app.include_router(billing.router, prefix="/api/v1/billing", tags=["billing"])
app.include_router(ai.router, prefix="/api/v1", tags=["ai"])
app.include_router(weather.router, prefix="/api/v1", tags=["weather"])
app.include_router(maps.router, prefix="/api/v1", tags=["maps"])
app.include_router(geocode.router, prefix="/api/v1", tags=["geocode"])
app.include_router(search.router, prefix="/api/v1", tags=["search"])
app.include_router(time_route.router, prefix="/api/v1", tags=["time"])
app.include_router(currency.router, prefix="/api/v1", tags=["currency"])
app.include_router(vision.router, prefix="/api/v1", tags=["vision"])
app.include_router(text_route.router, prefix="/api/v1", tags=["text"])


@app.on_event("startup")
async def startup() -> None:
    init_db()
    if settings.environment == "production" and (
        not settings.api_key_hash_secret or settings.api_key_hash_secret == "dev-only-change-me"
    ):
        raise RuntimeError("PRAE_API_KEY_HASH_SECRET must be set to a strong value in production.")
    logger.info("prae_api_startup environment=%s", settings.environment)
