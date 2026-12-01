# Farad AI secure prompt-first release candidate

Updated 1 December 2026. Local candidate only: NOT deployed or pushed. The current public deployment must remain in place until the critical gates below pass.

## Scope and preservation

The recovered working copy is C:/Users/Jeremiah Adedurin/Documents/Farad-Production-Recovery/app, outside OneDrive. Its verified remote is https://github.com/Jerronce/Farad-App, with local release branch release/farad-secure-logistics based on main 68058dca057379b5277a0896378f42379937073e. No release commit has been made.

All 19 original upgraded files are preserved under ../preserved/upgraded and match the original source-manifest hashes. The richer saved frontend and existing production assets are preserved separately. The existing production rollback target is recorded outside the repository. Other Prae products, credentials, customer records and subscriptions have not been changed.

## Infrastructure decision

Existing Vite, Firebase authentication/database/hosting and logistics business modules are retained. Functions implementations remain in source and are tested locally, but the default firebase.json intentionally does not deploy billable Functions or Storage. Firebase must remain Spark.

A small Cloudflare Worker adapter reuses the logistics core and provider contracts. It replaces only trusted Farad API execution for a candidate zero-paid-infrastructure deployment. No database or user-account migration is implemented or required. The authenticated Cloudflare dashboard confirmed Workers Free at USD 0; its runtime limits still require actual staging measurements.

The existing Vercel team and shared backend were inspected read-only on 1 December. Protected production variable names confirm the existing Farad/PraeHire/PraChat service-account and Flutterwave configuration is in project vercel-ai-proxy, whose public alias is https://vercel-ai-proxy-omega.vercel.app. The similarly named vercel-ai-proxy-omega project is a different deployment and must not be confused with it. No dedicated Farad or PraeHire Vercel project appeared in the accessible five-project inventory.

The authenticated Vercel account is Hobby. Its current Terms restrict Hobby to personal or non-commercial use: https://vercel.com/legal/terms#hobby-plan. Therefore Vercel Hobby is not an eligible release choice for Farad's paid subscriptions under the current requirements. No upgrade, account change, secret transfer or new Worker has been performed. Existing shared deployments remain untouched.

Cloudflare Free is not yet confirmed eligible for the complete Flutterwave payment path. Self-Serve Subscription Agreement section 2.2.1(h) restricts credit-card information on Free Services; provider verification/webhook examples can contain card metadata and tokens. Hosted checkout alone does not resolve that server-side data path. The Worker now blocks payment routes until FARAD_PAYMENT_POLICY_CONFIRMED=true after documented clearance. No payment credential has been uploaded. See workers/ENVIRONMENT.md.

## Pricing and quotas

functions/logistics/plans.json is the single source for prices and limits:

| Plan | USD per 30-day verified access period | AI commands / searches / dispatches per UTC calendar month |
| --- | --- | --- |
| Free | 0 | 10 / 6 / 2 |
| Farad AI Enterprise | 29 | 300 / 150 / 60 |
| Prae Ecosystem Pass | 39 | 300 / 150 / 60 |

Drivers do not pay a subscription fee. Existing plans are not cancelled. New checkout remains Flutterwave-hosted; Farad does not collect card credentials. A browser callback or AI text never activates access. Automatic recurring debits are not implemented by this candidate; no existing provider-side recurring plan is changed.

The monthly counter is persisted and transacted on the server. Upgrade, downgrade and expiry do not erase prior monthly usage. Paid access requires a valid server-owned entitlement. Existing legacy records need verified compatibility reconciliation before rollout; their unverified fields are not silently trusted or deleted.

## Modules

- functions/logistics/core.cjs: validated intent, real driver quotes, consent, idempotency, pending holds, driver acceptance receipts, ordered tracking/status, payment verification and review-only refunds.
- functions/logistics/usage.cjs: atomic monthly quotas from the shared plan configuration.
- functions/logistics/providers.cjs: replaceable geocoding/Flutterwave/legacy inference contracts with bounded failure behavior.
- functions/logistics/http.cjs: Firebase-token boundary, per-user rate reservations, validation, CORS and secret-safe logs.
- workers/google.cjs: server-only Google service-account OAuth, signed Firebase JWT verification, account disable/revocation and current admin-claim checks.
- workers/firestore.cjs: typed Firestore REST adapter and atomic commits with version preconditions. Concurrent changes trigger bounded retries. Conditional no-op dependencies retain original wire fields; an absent-document condition cannot delete an existing document. Large integers, coordinates, references, byte values and precise timestamps are retained when updating an existing profile.
- workers/ecosystem.cjs: matches verified email to the actual foreign project UID, preserves unrelated fields and uses a unique transaction ledger to prevent duplicate extensions. Requires privately configured credentials and real compatibility validation.
- workers/index.mjs: 16 KB streamed input limit, safe errors, CORS, optional free Workers AI binding and optional cached/rate-limited Nominatim. These upstream options stay off until verified.
- src/prompt/: customer and driver conversation views/controllers, explicit action review, optional quiet sound/voice/spoken replies and lazy WebXR visualization with a 2D alternative.
- scripts/stage-worker.mjs: optional dependency-free configuration check and test-key-only candidate uploader. It never creates credentials, upgrades plans or replaces Firebase Hosting. No candidate upload has been run.

## Workflow and authority

Customer prompt → proposed fields and missing questions → explicit search → validated precise locations and real approved available drivers → driver-rate/straight-line estimate → explicit quote approval → server pending request → assigned driver acceptance → server receipt → ordered journey status and optional one-time location sample.

AI cannot invent driver records, approve a driver, book automatically, settle payment or grant subscriptions. Drivers can submit a pending profile, inspect their own assigned requests, review availability changes and accept/reject or update their own trips. Unknown explicit trip identifiers require clarification. A failed profile submission produces an error rather than a success claim.

Only real authenticated actors may operate the API. Firestore client rules deny changes to payment, subscription, trip lifecycle, role and driver approval fields. Administrative access requires a signed current claim. Transaction IDs are independently verified with Flutterwave against the server-owned plan/amount/currency/reference/customer and recorded once. Authenticated webhooks also require independent provider verification. Safe verification GETs can retry within bounds; uncertain checkout creation POSTs are not blindly retried.

## Available and unavailable integrations

The credential-free parser and local/emulated workflow are tested. Actual Workers AI inference, production geocoding, external logistics suppliers, driver onboarding operations, driver payouts and push notifications are not verified or connected by this release. Estimates are not road/traffic prices. No continuous GPS data or completed bookings are invented.

New private document uploads remain disabled under the zero-Blaze constraint. The separately preserved Storage policy passed actual emulator tests, including overwrite denial, but is not deployed to the shared production project. Existing stored files are not deleted. A real review/approved-driver onboarding process is still required.

See workers/ENVIRONMENT.md for exact private configuration names and staging requirements. Never commit or print secret values. A variable name/presence is not proof that its credential is valid or entitled to a free provider quota.

## Validation evidence

Outside-repository evidence: ../evidence/free-tier-phase-2026-12-01/.

- 71 business/security groups passed with the actual Firestore emulator; zero skipped.
- 9 actual Firebase Auth/Functions/Firestore/Storage integration groups passed with local sandbox identities.
- 18 Worker/prompt/media regression groups passed, including real REST emulator concurrency, data preservation, cross-project UID mapping, replay, RSA verification/revocation and bounded input streaming.
- Production frontend build and Worker bundle passed using cached dependencies.
- Actual built frontend browser checks passed at 320, 390, 768, 1440 and 1920 px without horizontal overflow. Customer/driver login, server quota, no automatic booking, explicit availability approval, truthful earnings, keyboard skip navigation and reduced motion were checked. No external requests were permitted during browser QA.
- First-contentful-paint measurement is recorded in PROMPT_BROWSER_QA.json for this loopback desktop test only; it is not a slow-mobile-network or production measurement.
- No real upstream sandbox payment was verified: required dedicated test credential/transaction metadata are absent from the local test process. Provider mocks do not pass this release gate.
- WebXR is an optional progressive implementation; no physical-headset test is claimed.

## Exact local commands

Use the cached Node 22 executable at ../tools/node22/node.exe from this app directory. No package installation is required for the current local working copy.

~~~powershell
$faradNode = 'C:/Users/Jeremiah Adedurin/Documents/Farad-Production-Recovery/tools/node22/node.exe'
Set-Location 'C:/Users/Jeremiah Adedurin/Documents/Farad-Production-Recovery/app'
& $faradNode node_modules/vite/bin/vite.js build
& $faradNode scripts/build-worker.cjs
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:18080'
& $faradNode scripts/test-offline.cjs --with-emulator
& $faradNode --test tests/worker-adapters.test.cjs
& $faradNode --test ../evidence/firebase.integration.test.cjs
& $faradNode ../evidence/free-tier-phase-2026-12-01/prompt_full_browser_qa.cjs
& $faradNode scripts/stage-worker.mjs
~~~

These tests require the already cached local emulator suite, started with demo-farad-security and firebase.emulator.json. Never deploy that emulator configuration or QA fixture. The configuration check prints missing names only. Its candidate-upload mode must not be run until approved credentials, a separately confirmed Free account, explicit isolated-staging approval and payment-data eligibility clearance are available.

## Critical release gates still blocking publication

1. Resolve Cloudflare Free payment-data eligibility, obtain separate explicit approval for candidate staging, then privately configure an eligible free server backend using reviewed least-privilege Firebase service accounts and Flutterwave verification/webhook secrets. Do not expose credentials, create broader permissions silently or migrate other products.
2. Verify a real Flutterwave test transaction, authenticated webhook delivery, duplicate handling and cross-product subscription behavior in sandbox mode without charges or real bookings.
3. Verify existing customer/legacy subscription compatibility and preserve access using trusted records. Aggregate counts of a few fields are not sufficient evidence.
4. Verify actual Worker CPU/subrequest limits, provider free quotas, geocoding, enabled AI behavior and real approved-driver staging flow.
5. Set the frontend to the verified API origin and narrowly update the existing CSP; rerun full staging checks. A compile-successful frontend with an unconfigured API must not replace production.
6. Review only the Farad allowlist and secret scan, create a reviewable release commit, then push/deploy only after these gates pass. The partial checkout must never be staged with git add -A: unrelated tracked files are intentionally absent from this working copy.

Current decision: STOP before production publication. No paid hosting, billing account, card charge, production booking, notification, data deletion, GitHub push or production deployment has occurred.

## Restart and optional media follow-up

On 1 December 2026, all 49 reviewed files and 19 preserved originals matched the saved checkpoint before further edits. The original 94 tests remain covered; four new optional-media regression groups bring the current verified total to 98 (71 business/rules + 18 Worker/prompt/media + 9 actual Firebase integration groups), with no failures or skips. Frontend/Worker builds and actual-built-browser checks pass.

Voice now has an explicit Stop control, handles denied startup without breaking typing, ignores stale transcripts and cancels recording on navigation/hidden pages or sign-out. Optional sound/spoken settings remain off by default and preserve keyboard focus when toggled. VR exits through Escape or its exit button, removes overlays, stops frames, releases graphics resources and restores focus. Browser speech was simulated for lifecycle tests; no physical microphone service or VR headset validation is claimed.

Farad is the only product modified. Read-only inspection confirms the authenticated Praehire merchant, matching Live public checkout key and V3 Live webhook contract. Both displayed webhook URL fields are blank; Live retries and metadata delivery are off. The settled Test form has no explicit version label. No setting, hash or key was changed. Actual signed delivery, server-secret validity, legacy renewals and customer compatibility remain unverified. Keep all existing PraeHire Live/Test webhook settings unchanged. A shared router is a conditional design, not a verified deployed feature. Detailed private evidence and exact manual actions are outside this repository.
