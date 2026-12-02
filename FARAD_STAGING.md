# Isolated non-payment staging

The actual app and prebuilt Node API are deployed to an isolated Netlify Free project. The default private-project Netlify login is retained. It is not the production Farad website. Existing Farad Hosting and its rollback remain unchanged.

Staging project: https://farad-staging-21725079.netlify.app
Release PR: https://github.com/Jerronce/Farad-App/pull/1. Staging infrastructure source was published in commit 8c1acb0; its landmark-validation follow-up is part of this PR.

## Boundaries

- A real Firebase ID token must pass signature, project, expiry, revocation and disabled-account checks. The server then restricts access to the existing verified owner UID configured privately.
- Test personas are bounded to Free, USD 29, USD 39 and driver. Their IDs are virtual fixture identities derived from the verified owner; they are not new Firebase customer accounts. Their admin claim is always false.
- Every service-store read, query and transaction uses a validated staging collection prefix. Original user, driver, usage, subscription and payment records are not modified.
- Synthetic entitlements and driver data are marked fixtureOnly. They do not claim a payment or a real approved driver.
- The staging frontend loads profiles through the protected API. It does not use client-side production Firestore writes or listeners. Stage status refresh uses a bounded 15-second foreground poll.
- All payment keys, the payment-policy activation flag and foreign-product credentials are rejected in this non-payment stage. The existing PraeHire Live webhook is unchanged.
- Public map lookup is restricted to exactly two public test landmarks: Maryland Mall, Lagos and Ikeja City Mall, Lagos. A shared reservation, cache and identifying User-Agent remain. Private addresses/GPS are rejected before an upstream request.
- No card, paid plan, trial, recharge or paid provider is enabled. Free hosting capacity is finite.

## Private configuration

Only the required Farad replacement credential is configured in the staging project's private server environment. Netlify Free uses its standard all-scope environment-variable feature. Its paid granular/unreadable-secret controls are not enabled: an authorized account owner can read ordinary private values through Netlify. No Git-linked build, untrusted preview build or plugin is connected, and the prebuilt static upload does not contain server credentials. Do not publish environment exports or weaken the private-project protection.

PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON remains privately saved locally and is intentionally not uploaded into the non-payment stage. This avoids unnecessary cross-product access.

Server-only names are FARAD_FIREBASE_SERVICE_ACCOUNT_JSON, FARAD_FIREBASE_PROJECT_ID, FARAD_DEPLOYMENT_ENV, FARAD_STAGING_NAMESPACE, FARAD_STAGING_OWNER_UIDS, FARAD_ALLOWED_ORIGINS, FARAD_PAYMENT_POLICY_CONFIRMED, FARAD_NOMINATIM_ENABLED, FARAD_RELEASE_ID and AWS_LAMBDA_JS_RUNTIME. The first credential and owner configuration are never included in frontend variables.

## Deployed checks

After the owner completes normal Netlify and Google/Farad sign-in, the staging-only Run isolated sandbox checks button exercises the actual deployed backend. It checks all three synthetic plans, prompt interpretation, constrained public landmark lookup, a test-driver estimate, explicit sandbox request, driver acceptance, receipt, simulated tracking sample and ordered journey states. It also requires payments to fail closed.

This is real hosted-runtime testing with clearly identified synthetic actors. It is not a real driver onboarding, ride, customer notification or payment test. It cannot satisfy Flutterwave TEST verification, merchant webhook compatibility, real customer entitlement reconciliation or production readiness by itself. Hardware voice/VR and production Google/inbox checks remain distinct.

The owner completed normal Google sign-in on the private hosted preview. The deployed non-payment check passed for all three plan fixtures, prompt interpretation, public landmark estimates, explicit request approval, assigned test-driver acceptance, receipt, simulated tracking and journey completion. Payment routes failed closed. The initial run exposed a valid-landmark rejection: Nominatim represents both malls as compact named retail polygons at rank 24. The follow-up accepts that bounded type, rejects broad/unnamed areas and versions the geocoding cache. Its reviewed Lambda artifact is already deployed to staging as 6b0ef03d3904718de1a84102. These are functional checks, not hosting benchmarks or proof of real driver/payment operations.

## Source checks

139 local tests pass: 72 business/actual Firestore rules, 18 Worker/REST adapters, 9 actual Firebase integrations and 40 additional contracts including staging isolation and the landmark regression. The relevant 75-test subset and all builds passed after the TEST checkout guard fix. Earlier successful tests are preserved rather than rerun without cause. The production frontend, Worker, Netlify and staging Lambda builds pass. Existing production-mode Chrome regression checks pass.

The new GitHub workflow uses a standard public-repository Linux runner, read-only permissions, no secrets and no deployment steps. Its landmark run succeeded; the TEST checkout follow-up runs 93 credential-free contracts and the builds. Those checks do not replace the real emulator, provider or release gates. The retired Flutter publishers remain disabled.

## Payment eligibility

Netlify payment-data clearance is not confirmed. PCI SSC guidance about properly truncated PAN does not grant a Netlify-specific exception or establish the safety of reusable card tokens. Flutterwave V3 verification and webhooks can include card-related fields. Do not assume that deleting fields after receipt avoids processing them, invent a response-field filter, or activate the policy flag without authoritative clearance.

No real Flutterwave TEST transaction or webhook/replay has been verified in this staging release. Exposed TEST secrets must not be reused. The prepared private configuration template and local verifier remain outside this repository. Keep USD 29/USD 39 pricing, one-time Free 10/6/2 and monthly paid 300/150/60 unchanged.

The owner subsequently saved TEST configuration privately. A local read-only call authenticated successfully with Flutterwave, and a local hosted-checkout request returned its sandbox URL. The adapter now permits the exact checkout-v2.dev-flutterwave.com host and /v3/hosted/pay/ path only for TEST credentials. Live keys, unsuccessful response envelopes, user-info/port tricks and lookalike hosts are rejected. This fix is source-only: no payment credentials were uploaded to the existing non-payment staging project and its preserved deployed artifact remains unchanged. A generated link and accepted API key are not a completed transaction or real webhook test. The pasted policy-assistant reply explicitly disclaimed authority; payment-policy clearance remains unresolved.
