> Live checkpoint — 3 December 2026: Groq is enabled in production after 207 local checks, five builds, CI and actual deployed staging and production inference passed. The privately supplied key and owner-confirmed Free plan are configured in scoped server settings. Existing Vercel projects, Live payment settings and customer allowances are unchanged.

# Farad Groq integration

The existing Vercel project `vercel-ai-proxy` contains a protected `GROQ_API_KEY`. Its API returns metadata with `decrypted=false`, without the value. Existing private local Vercel exports also contain no usable key. Do not weaken its protection, add a secret-export endpoint, or redeploy other products to recover it. Vercel Hobby is not the commercially permitted Farad runtime.

Farad now has a Groq adapter in the existing Supabase gateway. It is disabled until a private key, explicit AI activation and confirmed Free-account configuration are supplied. No new service or paid dependency is required. Retain Vercel and other products unchanged; place a separately authorized private copy of the same key in Farad's server settings when available.

Staging configuration: `FARAD_AI_ENABLED=true`, `FARAD_AI_PROVIDER=groq`, `GROQ_API_KEY`, `FARAD_GROQ_MODEL`, `FARAD_GROQ_FREE_TIER_CONFIRMED=true`.

Production configuration is separate: `FARAD_PRODUCTION_AI_ENABLED=true`, `FARAD_PRODUCTION_GROQ_API_KEY`, `FARAD_PRODUCTION_GROQ_MODEL`, `FARAD_PRODUCTION_GROQ_FREE_TIER_CONFIRMED=true`. Production never inherits the generic TEST/staging key. The default model is `openai/gpt-oss-20b`; verify availability with the configured Free account before activation. The confirmation flag records an account-owner billing check; it cannot convert a paid Groq account into Free or guarantee future provider eligibility.

The model may propose trip fields only. JSON validation rejects invalid types and discards model-supplied fares, driver IDs, approvals, bookings, payments or consent. Explicit local fields remain authoritative. User approval, verified driver availability and backend payment verification remain required. Replies continue through the existing conversational renderer.

Requests use Groq's fixed HTTPS chat endpoint, a six-second timeout, strict JSON output and bounded completion/response sizes. Shared Farad model attempts are capped at three per minute and 200 per UTC day, with separate staging/production counters. These are upstream protection caps; customer Free10/6/2 and paid300/150/60 allowances and USD29/USD39 prices do not change. Other apps can consume the same Groq organization quota. No paid fallback or automatic generation retry is enabled. If inference is unavailable or capped, the local parser remains available with a plain-language notice.

Groq receives the submitted trip text and previous proposed details when enabled. Never submit passwords, card details, API keys or identity documents in chat. Provider limits, privacy handling and availability apply. See [Groq structured outputs](https://console.groq.com/docs/structured-outputs), [rate limits](https://console.groq.com/docs/rate-limits) and [Vercel secret protection](https://vercel.com/docs/environment-variables/sensitive-environment-variables).

Before promotion: run `node --test tests/groq.test.cjs`, all relevant release suites and the five existing builds; verify an actual synthetic staging request reports `engine=model-assisted-proposal`; recheck unchanged usage/billing/driver boundaries; preserve the current runtime rollback. Do not claim Groq is active from the mere presence of an environment-variable name.


Route context is supplied as the latest natural-language request plus nonempty prior fields. Blank previous pickup/destination values cannot obscure a newly stated route. A regression test and actual production public-landmark request verify this behavior.
