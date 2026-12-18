"""Small client for supported Prae API routes. No third-party dependencies."""
import json
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlencode, urlparse
from urllib.error import HTTPError, URLError

DEFAULT = "https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-api"

class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None

class PraeError(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code
        super().__init__("The API request could not finish. Check your access, input and service availability.")

class PraeClient:
    def __init__(self, api_key=None, base_url=DEFAULT, timeout=25):
        parsed = urlparse(base_url)
        if parsed.username or parsed.password or parsed.query or parsed.fragment or not (parsed.scheme == "https" or parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1")):
            raise ValueError("Use an HTTPS API address.")
        self.base, self.key, self.timeout = base_url.rstrip("/"), api_key, min(max(timeout, 1), 60)

    def request(self, path, body=None, account_token=None):
        if not path.startswith("/api/v1/") or ".." in path or "%2e" in path.lower() or "//" in path or ":" in path:
            raise ValueError("Use a documented API path.")
        headers = {"Accept": "application/json"}
        if account_token:
            headers["Authorization"] = "Bearer " + account_token
        elif self.key:
            headers["X-Prae-API-Key"] = self.key
        data = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(body).encode()
        request = Request(self.base + path, data=data, headers=headers)
        try:
            with build_opener(_NoRedirect()).open(request, timeout=self.timeout) as response:
                # Do not send customer credentials through a redirected request.
                if response.geturl() != self.base + path:
                    raise PraeError(0, "REDIRECT_REJECTED")
                if "application/json" not in response.headers.get("Content-Type", ""):
                    raise PraeError(response.status, "INVALID_REPLY")
                value = response.read(1048577)
                if len(value) > 1048576:
                    raise PraeError(response.status, "INVALID_REPLY")
                return json.loads(value)
        except HTTPError as error:
            raise PraeError(error.code, "REQUEST_FAILED") from None
        except (URLError, TimeoutError, ValueError):
            raise PraeError(0, "CONNECTION_OR_REPLY_FAILED") from None

    def health(self):
        return self.request("/api/v1/health")
    def text(self, text, operation="word-count"):
        return self.request("/api/v1/text", {"text": text, "operation": operation})
    def time(self, time_zone="UTC"):
        return self.request("/api/v1/time?" + urlencode({"time_zone": time_zone}))
    def currency(self, base, target, amount=1):
        return self.request("/api/v1/currency?" + urlencode({"base": base, "target": target, "amount": amount}))
    def ai(self, body):
        return self.request("/api/v1/ai", body)
    def account_usage(self, firebase_id_token):
        return self.request("/api/v1/account/usage", account_token=firebase_id_token)
