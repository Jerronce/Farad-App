# Farad production release gates

Current 2 December checkpoint: 175 local/emulator tests and five adapter/frontend
builds pass. The owner-approved Supabase Free TEST function is deployed and
connected to an isolated Farad fixture namespace. It independently verified real
USD29/USD39 TEST transactions and rejected unsigned/bad-hash/unknown-reference
webhooks; signed harness replays did not extend fixture access. Fresh TEST
checkouts after merchant configuration activated only their pending fixtures
through provider-delivered webhooks. Actual function logs show HTTP200 for
delivery and provider-requested retries; fixture access did not increase.
No Live billing secret or PraeHire credential was
uploaded there, and its ecosystem activation is synthetic. Existing production
Hosting and merchant Live settings remain unchanged. The navigation label is
now About. See SUPABASE_STAGING.md for the exact isolation/authentication model
and FARAD_PRODUCTION_SETUP.md for the separately locked production adapter.

The old Flutter publishers in `.github/workflows/` are retired. They are
manual-only and their jobs are explicitly disabled. Their original settings are
retained for comparison; they must not publish the older Flutter build over the
current Farad site. Merging source does not authorize activating payments.

The reviewed website builds with Node 22 and `npm run build`. The existing
Worker and optional Netlify Node adapter reuse the same business/security core.
Keep the existing Firebase Spark database, accounts, USD 29/USD 39 plans and
one-time Free 10/6/2 and monthly paid 300/150/60 limits. Do not reset records or usage.

Before any production release, verify all of the following:

- A commercially permitted Free host with no card, paid plan, trial or paid
  fallback; actual runtime and capacity checks, not only a local build.
- Authorized private server configuration, project identity and permissions.
  Credentials must never appear in frontend variables, Git or logs.
- Authoritative payment-data eligibility for the exact provider verification
  and webhook responses. Keep `FARAD_PAYMENT_POLICY_CONFIRMED=false` until then.
- Real Flutterwave TEST verification and authenticated webhook/replay checks,
  independently matching owner, amount, USD currency, intent and reference.
- Existing account/entitlement/renewal compatibility, plus the isolated fixture,
  rules, authentication, driver, conversational UI and responsive theme checks.
- Correct verified API origin/CSP, exact production artifacts, preserved current
  Firebase Hosting rollback and an explicit release decision.

Deploy the verified backend before connecting a new frontend to it. Use only
the existing Firebase site/project configuration after the backend is proven.
Do not deploy an offline fixture or a frontend that disables working checkout
because its new backend is incomplete. Do not modify PraeHire/PraChat or the
merchant's Live credentials, webhook or existing subscriptions as a shortcut.

Synthetic payment fixtures never prove real provider success. Prompt replies
are presentation: they cannot authorize a booking, charge, driver approval or
subscription. Plain conversation and both themes are available to customer and
driver flows without introducing a paid model dependency.

Exact private GPS lookup requires a suitable configured geocoder. Public Nominatim is disabled by default, rate limited across all instances and must never receive private GPS points. Its policy is https://operations.osmfoundation.org/policies/nominatim/ (no personal/confidential material, no autocomplete, limited aggregate capacity). Use a provider permitted for this workload; no tracking reverse-geocoding loop is implemented.

## Global coverage and approved production preparation — 2 December 2026

The owner approved the separate production function and private upload of the existing Farad/PraeHire Firebase credentials and Live Flutterwave key. The deployed function is locked; health returns production-locked and protected operations return 503. All activation flags remain false. The TEST function and customer databases are unchanged.

The country configuration now accepts recognized ISO country/territory codes and English country names. Requests still require precise pickup/destination matches in the same country and approved, opted-in local drivers. Global account/request capability is not evidence of an operating fleet, payment-method availability or local licensing in every country. Cross-border journeys remain unsupported. Pickup time zones are selected explicitly and shown before customer approval. Historical Nigerian media references are retained.

The current merchant Live receiver is not yet verified. Browser automation stopped because Chrome’s current URL could not be verified. Do not assume the receiver is empty, overwrite PraeHire settings or unlock production. Authenticated connected frontend checks and a permitted production geocoder remain release gates.


## Verified city coverage and free landmark path — 2 December 2026

International address support is separate from operational availability. Approval now requires verified city service areas stored by the administrator as country, public city centre and radius (1–100 km, up to 20 areas). Driver-declared city names cannot grant service. Both endpoints must be covered by that driver’s approved areas. Coverage is rechecked at quote creation, booking and assigned-driver acceptance. No existing customer/driver/subscription record is migrated or reset; older drivers without area approval need review before new work. Ongoing confirmed journey updates remain available. No external logistics partner is configured.

For this limited Free release the developer deliberately selected user-triggered public-landmark lookups under https://operations.osmfoundation.org/policies/nominatim/. The customer must explicitly confirm public landmarks; private GPS, obvious private residential/contact input, automatic/background geocoding and autocomplete are blocked or absent. Attribution and a policy link appear in the flow. Cache duration is 24 hours and an app-wide Firestore quota reservation spaces requests by at least 1.1 seconds across the separate staging and production caches. The technical collection farad_public_geocoder_quota contains only the provider reservation time; it is shared infrastructure, not customer or fixture account data. It has no client write permission. Busy/unresolved coverage fails closed. Provider base URL remains swappable server configuration. This is a limited public-landmark path, not unlimited mapping or private-address coverage.

The final city-coverage build passes 174 local/emulator tests and all five build commands. The three selected public landmarks in the US, UK and Kenya resolved precisely in their selected countries using the actual free provider and isolated test caches. Both Supabase adapters have been refreshed. Production remains locked with a configured public-landmark path; current Live webhook routing and the connected frontend still require verification. The dashboard redeploy path can reset its legacy JWT setting: recheck and restore the approved Firebase-auth delegation after redeploy, then verify locked health and protected endpoints.

## Connected browser checkpoint

The owner-authenticated Chrome preview was restored and the real staged workflow passed the three plan-persona boundaries, fixture-driver availability and deployed prompt interpretation. It then stopped at an upstream map-provider failure before quote/booking creation. Do not report this journey as passed or deploy Hosting. Supabase dashboard authentication expired before the new secret-safe provider-status diagnostic could be deployed. The diagnostic adds a truthful app Referer and logs only provider name/status/error code, never query strings, coordinates, upstream bodies or credentials. It passes the full 175-test local/emulator suite and five builds; deploying it and completing the connected journey still require normal owner authentication. Live merchant routing remains unchanged and unverified. No new TEST payment is required.


### Cloud map provider correction — 2 December 2026
The connected Supabase runtime received HTTP 403 from public Nominatim. This is recorded as a failed gate, not evaded. The Supabase adapters now deliberately select the separate Photon public API, whose published project-use permission is bounded by reasonable request volume: https://github.com/komoot/photon#demo-server . This is not a commercial SLA or unlimited geocoding. The shared server-side limit is one request per 1.1 seconds and at most 500 uncached requests per UTC day across staging and production, with 24-hour caching, no autocomplete and no private GPS/residential/contact queries. There is no automatic retry through another provider after a denial. Existing Nominatim adapters remain available for separately configured deployments. Public landmark consent, country validation, precise-point checks and verified-city driver gates still apply.


### Credentialed Free map provider — 2 December 2026
Both public demo providers returned HTTP 403 from the actual Supabase runtime. They are not automatically retried or bypassed. The Supabase release now selects Geoapify with an owner-provided server-only key, documented commercial Free use and required attribution (https://www.geoapify.com/pricing/). Its adapter enforces 500 uncached lookups per UTC day across staging/production, one request per 1.1 seconds and 24-hour caching, without automatic retries. The Free vendor allowance is currently 3,000 credits/day and 5 requests/second; this application cap leaves headroom but does not cover use by other applications sharing that account. Only explicitly approved public landmark names are sent; precise GPS and residential/contact input remain blocked. Exact country, finite point, amenity result, full match and confidence checks fail closed. Missing credentials or maps opt-in keep production locked. Staging uses GEOAPIFY_API_KEY; production uses separate FARAD_PRODUCTION_GEOAPIFY_API_KEY, with no staging-key fallback. No key belongs in frontend configuration. No card or paid plan was added. Cloud end-to-end results must be recorded separately; local success alone does not authorize release.


## Release verification — 3 December 2026

The replacement Geoapify credential authenticates and the exposed predecessor returns HTTP401 after owner-approved revocation. The owner-saved shared Live receiver and prepared hash were privately verified in the official merchant dashboard, including persistence after reload; no credential value was printed and the agent did not change merchant settings. The current provider is Geoapify, not the earlier public demo endpoints described in historical checkpoints. Existing real TEST USD29/USD39 and isolated journey evidence are retained. The new optional USD5 extra-use pack is independently disabled in production until its own real TEST checkout/webhook/replay is verified; subscriptions are not disabled by that feature flag. Production activation and Hosting verification are recorded separately and must not be inferred from this document. See FARAD_SERVICE_CREDITS.md for exact limits and provider/model limitations.
