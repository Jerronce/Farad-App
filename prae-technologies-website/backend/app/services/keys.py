import hashlib
import hmac
import secrets

from app.config.settings import settings


def generate_api_key() -> str:
    return f"prae_live_{secrets.token_urlsafe(32)}"


def hash_api_key(api_key: str) -> str:
    return hmac.new(
        settings.api_key_hash_secret.encode("utf-8"),
        api_key.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
