# Reviewed production configuration

The `farad-production` Supabase function reuses the existing gateway and billing core. It reads only `FARAD_PRODUCTION_*` settings and never falls back to TEST keys, staging namespaces or synthetic ecosystem access. Missing approvals/configuration return `PRODUCTION_SETUP_PENDING`; the public health response explicitly says `production-locked`.

Build with `node scripts/build-supabase.cjs`. The production artifact is `supabase-dist/production.mjs`; the isolated TEST artifact remains `supabase-dist/index.mjs`. Neither includes credentials. Production settings must be entered into encrypted server configuration after owner approval:

- `FARAD_PRODUCTION_FIREBASE_SERVICE_ACCOUNT_JSON`: existing Farad credential.
- `FARAD_PRODUCTION_PRAEHIRE_SERVICE_ACCOUNT_JSON`: existing PraeHire credential for genuine USD39 ecosystem activation.
- `FARAD_PRODUCTION_FLUTTERWAVE_SECRET_KEY`: existing verified Live V3 key.
- `FARAD_PRODUCTION_FLUTTERWAVE_WEBHOOK_SECRET`: strong hash matching the approved Live receiver configuration.
- `FARAD_PRODUCTION_RELEASE_ID`: reviewed bundle SHA256.
- `FARAD_PRODUCTION_ENABLED`, `FARAD_PRODUCTION_POLICY_CONFIRMED`, `FARAD_PRODUCTION_WEBHOOK_ROUTING_CONFIRMED`: remain false until the corresponding release checks and owner approvals are complete.
- `FARAD_PRODUCTION_NOMINATIM_ENABLED=true` is the retained maps opt-in name; the Supabase adapter now deliberately selects Geoapify. `FARAD_PRODUCTION_GEOAPIFY_API_KEY` must contain the owner-authorized server-only Free key. Missing map opt-in/key keeps production locked. It never falls back to the staging key. The optional base URL must match Geoapify's pinned HTTPS origin. Private-address coverage is not implied.

The proposed shared merchant receiver is `/functions/v1/farad-production/api/farad/payments/webhook`. It authenticates the V3 merchant hash before handling any notification. Non-payment events and unknown server-owned references are acknowledged without changing other product data. A known Farad intent must still pass independent provider verification, ownership/intent binding, exact USD amount/reference/transaction checks and duplicate protection. Only the verified USD39 purchase can activate the existing ecosystem bridge. This does not replace PraeHire's checkout or shared Vercel verification endpoint.

The merchant is shared. Do not overwrite any existing Live webhook or change its hash without explicit owner approval and a verified preservation/routing plan. A historically blank field is not proof of its current state. The current Live destination must be inspected after normal owner authentication before any change. If it is occupied, stop that configuration step and preserve it. No provider subscription is cancelled, recreated or repriced by this release.

Before pointing Firebase Hosting at this function: verify the deployed production artifact/configuration, Firebase authentication, protected subscription access, frontend API origin/CSP, actual owner-authenticated staging workflow and the preserved Hosting rollback. No real customer booking, charge or notification is needed or permitted during validation. A successful TEST stage or an enabled environment flag alone does not establish production readiness.

## Current approved state

On 2 December 2026 the owner approved deploying the separate locked production function, uploading the existing production credentials privately and preparing a shared receiver only if the current Live destination is confirmed empty. The function and its nine production settings are saved. All activation flags remain false. No Hosting release or Live merchant setting was changed. Browser URL verification stopped the current Live routing inspection; normal owner authentication and supported browser inspection are required before continuing that step.

Country selection now uses functions/logistics/countries.json. It defines recognized request locations, not a promise of operational/legal coverage in every territory. Approved local drivers, provider restrictions and local requirements determine actual availability. Exact private pickup lookup still needs a permitted provider; no public Nominatim enablement is implied by country support.


## Verified city coverage and free landmark path — 2 December 2026

International address support is separate from operational availability. Approval now requires verified city service areas stored by the administrator as country, public city centre and radius (1–100 km, up to 20 areas). Driver-declared city names cannot grant service. Both endpoints must be covered by that driver’s approved areas. Coverage is rechecked at quote creation, booking and assigned-driver acceptance. No existing customer/driver/subscription record is migrated or reset; older drivers without area approval need review before new work. Ongoing confirmed journey updates remain available. No external logistics partner is configured.

For this limited Free release the developer deliberately selected user-triggered public-landmark lookups under https://operations.osmfoundation.org/policies/nominatim/. The customer must explicitly confirm public landmarks; private GPS, obvious private residential/contact input, automatic/background geocoding and autocomplete are blocked or absent. Attribution and a policy link appear in the flow. Cache duration is 24 hours and an app-wide Firestore quota reservation spaces requests by at least 1.1 seconds across the separate staging and production caches. The technical collection farad_public_geocoder_quota contains only the provider reservation time; it is shared infrastructure, not customer or fixture account data. It has no client write permission. Busy/unresolved coverage fails closed. Provider base URL remains swappable server configuration. This is a limited public-landmark path, not unlimited mapping or private-address coverage.


## Release verification — 3 December 2026

The replacement Geoapify credential authenticates and the exposed predecessor returns HTTP401 after owner-approved revocation. The owner-saved shared Live receiver and prepared hash were privately verified in the official merchant dashboard, including persistence after reload; no credential value was printed and the agent did not change merchant settings. The current provider is Geoapify, not the earlier public demo endpoints described in historical checkpoints. Existing real TEST USD29/USD39 and isolated journey evidence are retained. The new optional USD5 extra-use pack is independently disabled in production until its own real TEST checkout/webhook/replay is verified; subscriptions are not disabled by that feature flag. Production activation and Hosting verification are recorded separately and must not be inferred from this document. See FARAD_SERVICE_CREDITS.md for exact limits and provider/model limitations.
