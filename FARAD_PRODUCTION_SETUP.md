# Reviewed production configuration

The `farad-production` Supabase function reuses the existing gateway and billing core. It reads only `FARAD_PRODUCTION_*` settings and never falls back to TEST keys, staging namespaces or synthetic ecosystem access. Missing approvals/configuration return `PRODUCTION_SETUP_PENDING`; the public health response explicitly says `production-locked`.

Build with `node scripts/build-supabase.cjs`. The production artifact is `supabase-dist/production.mjs`; the isolated TEST artifact remains `supabase-dist/index.mjs`. Neither includes credentials. Production settings must be entered into encrypted server configuration after owner approval:

- `FARAD_PRODUCTION_FIREBASE_SERVICE_ACCOUNT_JSON`: existing Farad credential.
- `FARAD_PRODUCTION_PRAEHIRE_SERVICE_ACCOUNT_JSON`: existing PraeHire credential for genuine USD39 ecosystem activation.
- `FARAD_PRODUCTION_FLUTTERWAVE_SECRET_KEY`: existing verified Live V3 key.
- `FARAD_PRODUCTION_FLUTTERWAVE_WEBHOOK_SECRET`: strong hash matching the approved Live receiver configuration.
- `FARAD_PRODUCTION_RELEASE_ID`: reviewed bundle SHA256.
- `FARAD_PRODUCTION_ENABLED`, `FARAD_PRODUCTION_POLICY_CONFIRMED`, `FARAD_PRODUCTION_WEBHOOK_ROUTING_CONFIRMED`: remain false until the corresponding release checks and owner approvals are complete.
- Optional `FARAD_PRODUCTION_NOMINATIM_ENABLED`, `FARAD_PRODUCTION_GEOCODER_BASE_URL`: use only a permitted location-data path. Public Nominatim is limited to appropriate public queries and must not receive private GPS points. Private-location coverage is not implied.

The proposed shared merchant receiver is `/functions/v1/farad-production/api/farad/payments/webhook`. It authenticates the V3 merchant hash before handling any notification. Non-payment events and unknown server-owned references are acknowledged without changing other product data. A known Farad intent must still pass independent provider verification, ownership/intent binding, exact USD amount/reference/transaction checks and duplicate protection. Only the verified USD39 purchase can activate the existing ecosystem bridge. This does not replace PraeHire's checkout or shared Vercel verification endpoint.

The merchant is shared. Do not overwrite any existing Live webhook or change its hash without explicit owner approval and a verified preservation/routing plan. A historically blank field is not proof of its current state. The current Live destination must be inspected after normal owner authentication before any change. If it is occupied, stop that configuration step and preserve it. No provider subscription is cancelled, recreated or repriced by this release.

Before pointing Firebase Hosting at this function: verify the deployed production artifact/configuration, Firebase authentication, protected subscription access, frontend API origin/CSP, actual owner-authenticated staging workflow and the preserved Hosting rollback. No real customer booking, charge or notification is needed or permitted during validation. A successful TEST stage or an enabled environment flag alone does not establish production readiness.

## Current approved state

On 2 December 2026 the owner approved deploying the separate locked production function, uploading the existing production credentials privately and preparing a shared receiver only if the current Live destination is confirmed empty. The function and its nine production settings are saved. All activation flags remain false. No Hosting release or Live merchant setting was changed. Browser URL verification stopped the current Live routing inspection; normal owner authentication and supported browser inspection are required before continuing that step.

Country selection now uses functions/logistics/countries.json. It defines recognized request locations, not a promise of operational/legal coverage in every territory. Approved local drivers, provider restrictions and local requirements determine actual availability. Exact private pickup lookup still needs a permitted provider; no public Nominatim enablement is implied by country support.
