# Farad production release gates

Current 2 December checkpoint: 166 local/emulator tests and five adapter/frontend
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
