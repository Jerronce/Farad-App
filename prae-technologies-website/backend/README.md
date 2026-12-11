# Prae API backend

The existing FastAPI implementation remains available for local development. Production uses the small Supabase transport in adapters/supabase, sharing the website's src/data/apiPlans.json configuration. The old Vercel deployment stays paused; do not activate commercial hosting on an ineligible plan or use ephemeral SQLite for paid access.

## Production contract

Base URL: https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-api

- GET /api/v1/health is public. Available provider routes and purchasable plans are listed there.
- Account and billing routes require Authorization: Bearer FIREBASE_ID_TOKEN from the caller's verified PraeHire/PraChat account. No anonymous sign-up, checkout or key issuance.
- POST /api/v1/billing/free-key with an empty object creates a random customer key once. Only its SHA-256 hash is persisted. The raw key is returned once.
- POST /api/v1/billing/checkout with plan_id creates a hosted Flutterwave payment, only when a capacity reservation and verified payment configuration permit it.
- POST /api/v1/billing/verify with reference and optional transaction_id checks Flutterwave on the server. Exact amount, USD, application, plan, owner and reference must match. Replayed transactions cannot extend access or reveal a key again.
- GET /api/v1/billing/subscription/{reference} is owner-only. GET /api/v1/account returns the current account.
- POST /api/v1/account/keys/rotate revokes the old key. DELETE /api/v1/account/keys revokes without replacement. Usage belongs to the account and survives key rotation and plan upgrades.
- Provider calls use X-Prae-API-Key. Supported: POST /api/v1/text (operation uppercase, lowercase or word-count), GET /api/v1/time?time_zone=Africa/Lagos, GET /api/v1/currency?base=USD&target=EUR&amount=10. AI is paid-only, subject to provider capacity. Unconfigured weather/maps/geocode/search/vision routes return a friendly unavailable error and do not pretend to work.

## Prices and capacity

Prices/allowances remain Free0/2,000, Starter9/10,000, Developer29/50,000, Pro79/200,000 and Business199/750,000 requests. These API plans are separate from the unchanged USD29/USD39 product subscriptions. Each verified paid API payment gives 30 days; automatic merchant renewal is not started. Free requests use UTC calendar months. Admission is limited to 20 free pilot accounts. Shared API capacity is 240,000 requests/month and 9,000/day, with 40,000 monthly requests reserved for the free cohort. Business is unavailable on current free infrastructure. Paid admission reserves capacity before a payable checkout. Plan-wide quotas do not guarantee every upstream provider's full availability. AI also has a shared75/day,3/minute limit. No unlimited usage or SLA is promised.

Currency conversion uses Frankfurter v2 blended reference rates under its published commercial-use permission. Rates are indicative, not trading/payment quotes. Cache contains public currency pairs only. No customer amount, prompt, result or medical data is shared-cached.

## Server settings (names only)

SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are built-in server bindings. Existing approved bindings: FARAD_PRODUCTION_PRAEHIRE_SERVICE_ACCOUNT_JSON, FARAD_PRODUCTION_FLUTTERWAVE_SECRET_KEY, FARAD_PRODUCTION_GROQ_API_KEY and FARAD_PRODUCTION_GROQ_FREE_TIER_CONFIRMED. PRAE_API_LIVE_PAYMENTS_VERIFIED must remain false until independent hosted TEST/provider verification passes. Staging additionally uses FLUTTERWAVE_SECRET_KEY (TEST only) and PRAE_API_STAGE_ALLOWED_UIDS_SHA256. Never export any of these to Vite or clients. No merchant webhook is changed by this adapter; payment verification is pull-based. Refunds/disputes require support review; automatic recurring billing is not implemented.

001_api_records.sql creates only prae_api_* PostgreSQL objects, enables RLS, denies anon/authenticated access and permits only service-role RPC. Staging/live records are namespaced. Existing product records, subscriptions, Firebase rules and authentication remain untouched. Only expired API rate counters are cleaned up; purchase/key records are retained.

## Local checks

Node22: node --test backend/tests/supabase-api.test.mjs tests/xr.test.mjs (from website). Bundle using cached esbuild, without installing new dependencies. FastAPI: python -m pytest tests -q (from backend), python -m uvicorn app.main:app --reload. Local-only SQLite is supported; production PostgreSQL failure fails closed. Signed webhooks still require authoritative provider verification. Credential samples contain names only.

## Founder

Jeremiah Adedurin is a B.Sc. Computer Science graduate, Magna Cum Laude (High Honors), University of the People; AI Engineer, Software Engineer and Founder of Prae Technologies, the public brand of Prae Automation Systems.
