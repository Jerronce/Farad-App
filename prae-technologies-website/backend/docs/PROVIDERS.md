# Active Supabase transport

Production uses adapters/supabase, as documented in ../README.md. Text is local; time uses IANA Intl data; currency uses commercially permitted Frankfurter v2 blended rates; paid AI uses the configured Groq Free organization within shared quotas. Weather, maps, geocoding, search and vision are unavailable in the production adapter. Existing prices/allowances remain unchanged.

The historical FastAPI provider catalogue below is retained for local development. It is not a statement that those providers are enabled in production. In particular, the old Open-Meteo time/geocoding adapter must not be activated for commercial API redistribution under its non-commercial free terms. No paid upstream tier is activated automatically.

# Prae API — Provider & Limit Disclosures

Prae API is an **aggregation/developer platform**. It does **not** own or operate
any third-party model, map, weather, or search infrastructure. Upstream
providers keep their own quotas, pricing, availability, and terms — your Prae
plan does not grant unlimited upstream usage.

## Routes and upstreams

| Route | Upstream | Keyless? | Upstream limits / costs | Prae handling |
| --- | --- | --- | --- | --- |
| `POST /api/v1/text` | none (runs in-process) | n/a | none | Pure Python; cheapest route |
| `GET /api/v1/time` | Open-Meteo geocoding+forecast | yes | Free for non-commercial use; fair-use applies | 12s timeout, 1 retry, 502 on upstream error |
| `GET /api/v1/currency` | Frankfurter (ECB reference rates) | yes | Free; ECB reference rates, may lag; not a trading API | 12s timeout, 1 retry |
| `POST /api/v1/ai` | OpenAI-compatible chat completions | no (`OPENAI_API_KEY`) | **Metered per token, billed by the provider** | Key stays server-side; generic 502/503 errors only |
| `POST /api/v1/vision` | OpenAI-compatible vision model | no | **Metered per token/image**; image downloaded then described | 4 MB image cap, 12s timeouts |
| `POST /api/v1/weather` | OpenWeatherMap | no | Provider free/paid tiers; quota resets per provider policy | 12s timeout, 1 retry |
| `POST /api/v1/maps`, `/api/v1/geocode` | Mapbox | no | Provider monthly free tier then per-use billing | 12s timeout, 1 retry |
| `POST /api/v1/search` | Brave Search API | no | Provider free/paid tiers with query quotas | 12s timeout, 1 retry |

## Error behavior

- Upstream failures never leak provider payloads, keys, or stack traces.
  Clients receive `{"error": {"code", "message", "request_id"}}` only.
- A route whose provider is not configured returns `503 SERVICE_UNAVAILABLE`.
- Upstream HTTP 4xx/5xx maps to `502 PROVIDER_ERROR`; timeouts to
  `504 PROVIDER_TIMEOUT`.

## Prae-side controls (per API key)

- Monthly request quota and per-minute rate limit enforced per plan.
- Every request is logged as a usage event (hash only — raw keys are never
  stored).
- Provider timeouts/retries configurable via `PRAE_PROVIDER_TIMEOUT_SECONDS`
  and `PRAE_PROVIDER_RETRIES`.

## What this means for pricing

Paid plans meter *your* usage of Prae API. Because AI/vision/weather/maps/
search routes consume metered upstream quota that Prae Technologies pays for,
fair-use limits apply. The free tier is limited to the keyless routes'
expected volumes plus overall quota — heavy upstream consumption belongs on
paid tiers or custom arrangements.
