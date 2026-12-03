# Farad production release — 3 December 2026

The reviewed Farad frontend and Firestore rules were released to https://farad.web.app on the commercially permitted Free infrastructure already approved by the owner. Payment processing runs in the separate Supabase function, not Netlify or the shared Vercel deployments.

- Hosting version: `sites/farad/versions/4886d382d15b1b33`
- Hosting release: `sites/farad/releases/1796291046876000`
- Retained rollback: `sites/farad/versions/b8c192fbb46d5179`
- Backend: `https://ghilioncpsqcaixzppid.supabase.co/functions/v1/farad-production/api/farad`
- Reviewed backend source SHA256: `25fbeea2b21bdbb5dc5578be76346ee88f36b619a475208ca2109499de25f39d`
- Active production function revision: `26`; provider-compiled runtime archive SHA256: `f6e4f9960285afe3c58199ce556f2b6dd606b6238b8ce3f8faadac04f23b8f32`

All eleven published static files matched the reviewed release artifact. Live checks confirmed the homepage, customer and driver sign-in controls, password-reset screen, persistent dark preference, mobile light layout without horizontal overflow, the About navigation label, global coverage wording and the unchanged prices. Browser console errors were absent. A fresh production Google OAuth completion, delivered reset email, hardware voice/VR session and real trip were not performed or claimed in this verification.

The active backend rejects unsigned/wrong-hash webhooks, anonymous or invalid-token access and untrusted origins. A correctly signed notification for an unknown product reference is acknowledged without granting access or modifying other products. The owner-saved Live webhook receiver and private hash were verified after reload. The map-key replacement works and the exposed predecessor was revoked. No credentials belong in this repository.

USD29 and USD39 plans retain monthly 300 messages, 150 searches and 60 trip requests. Free access remains one-time 10/6/2, never a monthly reset. Existing records and usage were not migrated, reset or deleted. Real TEST USD29/USD39 payment verification and isolated prompt/quote/driver-acceptance/receipt/tracking evidence are retained. No real charge, customer booking, notification or paid hosting was used for release validation.

## Optional extra-use packs

The USD5 pack is implemented in `functions/logistics/credit-packs.json`: 50 messages, 25 searches and 10 requests. Customers and drivers on either free or paid access can use the same account wallet. The server owns pricing, verified funding, idempotency and atomic spending. See `FARAD_SERVICE_CREDITS.md`.

The real USD5 TEST checkout passed on 3 December 2026. Independent provider verification matched the exact payment binding; the fixture wallet received exactly 50/25/10 before harness verification, and concurrent authenticated webhook replays did not duplicate funding. Production credit purchases are now enabled after deployed staging and production verification. Existing USD29/USD39 subscription checkout remains enabled. Credits buy Farad functionality, not Groq account access or transferable model tokens.

## Dashboard and checkout follow-up — 3 December 2026

The client now validates JSON response contracts before replacing trip lists or account state. Returning customers with missing or legacy cached API configuration use the approved production API, and the runtime configuration URL is versioned. This prevents the reproducible undefined trip-list access shown in the owner's screenshot. The exact response from that browser session was not captured; a stale runtime configuration remains an inference rather than a confirmed network trace.

Checkout returns containing only a reference are resolved by authenticated ownership checks and an already-verified server transaction, followed by independent provider verification. Pending intents cannot grant access. The frontend remains compatible with the previous backend during rollout and does not tell customers to pay again. Staging checkout redirects return to staging.

The reference-only backend enhancement is deployed and verified through the official Supabase Management API. Deployed staging validated Free/USD29/USD39 synthetic compatibility, secure reference-only returns, foreign-owner rejection, pending callbacks and replay protection. Production account/subscription/usage/wallet snapshots and unrelated credential digests stayed unchanged. The optional USD5 pack is enabled. No CLI installation, new Firebase key or real charge was needed. The API exports a provider-compiled ESZIP runtime; its version/archive and behavior were checked without claiming byte-identical original-source readback.

## Operating limits

International requests require approved, available drivers with verified areas covering both endpoints; country selection does not create a fleet or authorize local operations. Geoapify lookup is limited to user-approved public landmarks and application quotas. No external fleet, driver payout system or private document upload service is connected. The Supabase backend now uses verified Groq-assisted intent proposals with a local fallback. The model cannot authorize trips, prices, driver approval or payments. Optional voice and VR depend on browser/device support. Free infrastructure has quotas, outages and possible inactivity pausing, not a production SLA.

## Reproduce the reviewed build

Use Node22 and the existing cached dependencies. From the repository root: `npm run build`, `npm run build:worker`, `npm run build:netlify`, `node scripts/build-staging.cjs`, `node scripts/build-supabase.cjs`. The production backend artifact is `supabase-dist/production.mjs`; `supabase-dist/index.mjs` is isolated TEST staging. Deploy only reviewed artifacts to the explicit Farad Firebase site/project. The checked-in frontend API origin and CSP match the deployed production backend. Credentials and activation gates remain in encrypted server configuration.

Do not deploy legacy Flutter workflows over this site, promote TEST credentials/fixtures, enable new paid infrastructure, change other Prae products, or infer payment success from browser callbacks.


The final release checkpoint has 207 passing local tests, zero failures/skips and five passing builds. No additional owner configuration is required for this release. The existing Free project and all other products remain unchanged.


Groq was activated after an actual provider check and authenticated deployed staging interpretation passed. See `FARAD_GROQ_SETUP.md`. The owner confirmed Groq Free. Vercel and unrelated products were unchanged. Live payment credentials/webhook bindings remain verified without a real card charge. Two driver registrations remain unapproved; operating coverage requires independent human verification.


The route-context correction passed an actual production Groq request after the initial live check exposed empty route proposals. The reviewed source is d0f17283601b6a70b262f02d149494ea8b58e027. The production smoke preserved account usage/credits, and the conversational reply contained no emoji or Markdown. The final checkpoint has 207 passing tests and five passing builds. Real driver coverage still requires independent review and the driver opting into availability.
