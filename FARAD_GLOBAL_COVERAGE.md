# Global request coverage

Farad accepts country names and ISO two-letter codes from a single editable configuration: functions/logistics/countries.json. The backend no longer limits customers or driver applications to Nigeria. The UI, onboarding conversation and policy describe domestic requests across countries.

This does not create drivers or authorize transport operations in any jurisdiction. A driver must pass an authorized local review, opt in, match the selected country and vehicle, provide their own verified rates and accept a customer-approved request. Empty coverage returns no estimates. Pickup and destination must resolve precisely inside the selected country; cross-border journeys are rejected. Local transport rules, provider coverage, payment methods and restrictions still apply.

The pickup time zone starts with the customer device setting, can be changed in Trip details or by saying time zone Europe/London, and appears in quote review. Dates are validated in that selected zone. Existing Nigerian records without a zone retain Africa/Lagos; other older requests default to UTC for explicit review.

Prices remain USD29/USD39. Free access remains one-time 10 commands, 6 searches and 2 dispatches. Paid limits remain monthly 300/150/60. No customer record, subscription, usage counter, driver approval or merchant setting is rewritten by the coverage change.

The private TEST preview remains restricted to its two Lagos public landmarks and isolated fixtures. Those restrictions protect test isolation and are not the production country configuration.


## Verified city coverage and free landmark path — 2 December 2026

International address support is separate from operational availability. Approval now requires verified city service areas stored by the administrator as country, public city centre and radius (1–100 km, up to 20 areas). Driver-declared city names cannot grant service. Both endpoints must be covered by that driver’s approved areas. Coverage is rechecked at quote creation, booking and assigned-driver acceptance. No existing customer/driver/subscription record is migrated or reset; older drivers without area approval need review before new work. Ongoing confirmed journey updates remain available. No external logistics partner is configured.

For this limited Free release the developer deliberately selected user-triggered public-landmark lookups under https://operations.osmfoundation.org/policies/nominatim/. The customer must explicitly confirm public landmarks; private GPS, obvious private residential/contact input, automatic/background geocoding and autocomplete are blocked or absent. Attribution and a policy link appear in the flow. Cache duration is 24 hours and an app-wide Firestore quota reservation spaces requests by at least 1.1 seconds across the separate staging and production caches. The technical collection farad_public_geocoder_quota contains only the provider reservation time; it is shared infrastructure, not customer or fixture account data. It has no client write permission. Busy/unresolved coverage fails closed. Provider base URL remains swappable server configuration. This is a limited public-landmark path, not unlimited mapping or private-address coverage.


### Cloud map provider correction — 2 December 2026
The connected Supabase runtime received HTTP 403 from public Nominatim. This is recorded as a failed gate, not evaded. The Supabase adapters now deliberately select the separate Photon public API, whose published project-use permission is bounded by reasonable request volume: https://github.com/komoot/photon#demo-server . This is not a commercial SLA or unlimited geocoding. The shared server-side limit is one request per 1.1 seconds and at most 500 uncached requests per UTC day across staging and production, with 24-hour caching, no autocomplete and no private GPS/residential/contact queries. There is no automatic retry through another provider after a denial. Existing Nominatim adapters remain available for separately configured deployments. Public landmark consent, country validation, precise-point checks and verified-city driver gates still apply.
