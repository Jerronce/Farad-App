import logging
import uuid

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("prae_api")

# Only these statuses ever reach the client with a short, safe message.
# Anything else falls back to a generic internal error so raw provider/DB
# details never leak. detail values are authored to be safe already.
_SAFE_STATUS_MESSAGES = {
    status.HTTP_400_BAD_REQUEST: ("BAD_REQUEST", "The request payload is invalid."),
    status.HTTP_401_UNAUTHORIZED: ("UNAUTHORIZED", "Missing or invalid API key."),
    status.HTTP_402_PAYMENT_REQUIRED: ("PAYMENT_REQUIRED", "Payment is not verified yet."),
    status.HTTP_403_FORBIDDEN: ("FORBIDDEN", "This key is not allowed to perform that action."),
    status.HTTP_404_NOT_FOUND: ("NOT_FOUND", "The requested resource was not found."),
    status.HTTP_409_CONFLICT: ("CONFLICT", "The request conflicts with the current state."),
    status.HTTP_422_UNPROCESSABLE_ENTITY: ("VALIDATION_ERROR", "The request payload is invalid."),
    status.HTTP_429_TOO_MANY_REQUESTS: ("RATE_LIMITED", "API request limit reached."),
    status.HTTP_502_BAD_GATEWAY: ("PROVIDER_ERROR", "Provider request failed. Try again later."),
    status.HTTP_503_SERVICE_UNAVAILABLE: ("SERVICE_UNAVAILABLE", "This service is not configured yet."),
    status.HTTP_504_GATEWAY_TIMEOUT: ("PROVIDER_TIMEOUT", "Upstream provider timed out."),
}


def _error_payload(code: str, message: str, request_id: str) -> dict:
    return {"error": {"code": code, "message": message, "request_id": request_id}}


def error_response(
    status_code: int,
    request: Request | None = None,
    code: str | None = None,
    message: str | None = None,
) -> JSONResponse:
    default_code, default_message = _SAFE_STATUS_MESSAGES.get(status_code, ("INTERNAL_ERROR", "An unexpected error occurred."))
    request_id = getattr(request.state, "request_id", None) if request is not None else None
    request_id = request_id or uuid.uuid4().hex
    return JSONResponse(
        status_code=status_code,
        content=_error_payload(code or default_code, message or default_message, request_id),
        headers={"X-Request-ID": request_id},
    )


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        # FastAPI raises HTTPException (a subclass of StarletteHTTPException) with
        # detail strings written by us, so they are safe; but guard against leaks
        # anyway: statuses we do not explicitly whitelist get generic text.
        code, message = _SAFE_STATUS_MESSAGES.get(
            exc.status_code,
            ("INTERNAL_ERROR", "An unexpected error occurred."),
        )
        if exc.status_code in _SAFE_STATUS_MESSAGES and isinstance(exc.detail, str):
            message = exc.detail
        return error_response(exc.status_code, request, code=code, message=message)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        logger.info("validation_error", extra={"path": request.url.path, "errors": exc.errors()[:5]})
        return error_response(status.HTTP_422_UNPROCESSABLE_ENTITY, request)

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", uuid.uuid4().hex)
        logger.exception("unhandled_error", extra={"path": request.url.path, "request_id": request_id})
        return error_response(status.HTTP_500_INTERNAL_SERVER_ERROR, request)
