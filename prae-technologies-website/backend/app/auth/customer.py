"""Verified customer identity for the existing FastAPI account/billing adapter."""
import base64
import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated

import httpx
from fastapi import Header, HTTPException

from app.config.settings import settings


@dataclass(frozen=True)
class Customer:
    uid: str
    email: str


async def current_customer(authorization: Annotated[str | None, Header(alias="Authorization")] = None) -> Customer:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Sign in or create a Prae account first.")
    token = authorization.split(" ", 1)[1]
    if len(token) > 10000:
        raise HTTPException(401, "Invalid sign-in.")
    try:
        encoded = token.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))
        if not isinstance(claims, dict):
            raise ValueError()
        if claims.get("aud") != "praehire-ai" or claims.get("iss") != "https://securetoken.google.com/praehire-ai" or float(claims.get("exp", 0)) <= time.time():
            raise ValueError()
    except (ValueError, IndexError, TypeError):
        raise HTTPException(401, "Invalid sign-in.") from None
    api_key = settings.firebase_web_api_key
    if not api_key:
        try:
            api_key = json.loads((Path(__file__).resolve().parents[3] / "src/data/firebase-public.json").read_text())["apiKey"]
        except (OSError, KeyError, ValueError):
            raise HTTPException(503, "Customer authentication is not configured.") from None
    # Firebase validates the complete signed ID token; decoded claims alone never authorize access.
    try:
        async with httpx.AsyncClient(timeout=8, follow_redirects=False) as client:
            response = await client.post("https://identitytoolkit.googleapis.com/v1/accounts:lookup", params={"key": api_key}, json={"idToken": token})
    except httpx.HTTPError:
        raise HTTPException(503, "The sign-in service is temporarily unavailable.") from None
    if response.status_code != 200:
        raise HTTPException(401, "Your sign-in has expired.")
    rows = response.json().get("users") or []
    row = rows[0] if rows else {}
    if not row.get("localId") or row.get("localId") != claims.get("sub") or row.get("disabled") or float(row.get("validSince") or 0) > float(claims.get("auth_time") or 0):
        raise HTTPException(401, "Your sign-in has expired.")
    if not row.get("emailVerified") or not row.get("email"):
        raise HTTPException(403, "Verify your email first.")
    return Customer(uid=row["localId"], email=row["email"].lower())
