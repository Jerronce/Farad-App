import logging
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

logger = logging.getLogger("prae_api")


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Attach a request ID to every request and echo it back in a response header."""

    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        return response


def _setup_logging() -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(
        logging.Formatter(
            '{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}'
        )
    )
    root = logging.getLogger("prae_api")
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(logging.INFO)
    if not logging.getLogger("uvicorn.error").handlers:
        logging.getLogger("uvicorn.error").addHandler(handler)


def setup_request_context(app) -> None:
    _setup_logging()
    app.add_middleware(RequestContextMiddleware)
