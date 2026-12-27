# New Farad experience — standalone review candidate

This is a fresh responsive design, not the old Firebase page recreated. It is an **independent preview** and does not replace the current Farad product or the existing migration-preview branch.

Run Node 22 or later:
- `node --test fresh-farad-tests/*.test.mjs` (pure planner and exact entry-module DOM harness)
- `node fresh-farad-tests/build.mjs` (creates **dist-farad-fresh/** with seven byte-identical assets; external checksum report)
- A separate GitHub Actions job only builds/tests/uploads artifacts; it never deploys.

The parent/operator may review and upload only `dist-farad-fresh/` to a **distinct nonproduction fresh-redesign-preview branch** of the existing `prae-farad-ai` Pages project; leave current migration-preview, production-reviewed and DNS untouched. No Firebase code, provider SDK or old UI copied in this frontend. No service worker, user session, analytics, network calls, quotes, real dispatch or payments. A restrictive preview CSP prevents browser submission/fetch and indexing.

The actual entrypoint accepts simple prompts, distinguishes ride/parcel/cargo, dates and vehicle preferences, allows reviews and manual corrections, and requires a deliberate confirmation. Confirmation is display-only in memory; never calls a quote or account save. The abstract route diagram is an illustration, not a real route or map.

Login points to the exact separately deployed existing `https://migration-preview.prae-farad-ai.pages.dev/migration-preview` (existing approved staging Google/GitHub/Yahoo PKCE, MFA). This link **does not transfer a token or session** to this design or link accounts. Existing live service remains available. No new sign-in redirects or keys are introduced. Do not paste tokens or passwords into this design.

Release gates: bind existing verified target session and exact Farad membership on the reviewed production domain; preserve current account rights; verify legacy identity proof without linking by email alone; reconcile user data, driver vehicle evidence and durable private storage; integrate owner-scoped typed request/quote/booking API and explicit server readback; validate accurate map/routing and AI capacity/quota behavior; reconcile payments/subscriptions/usage; verify same-origin OAuth callback, accessibility and actual native clients with retained package identities and signing keys. Nothing here approves drivers or makes real trips possible. No payments or data changes. See backend PRs 6 and 13 for existing rehearsal/evidence, not production authorization.
