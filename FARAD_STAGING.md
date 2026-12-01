# Isolated non-payment staging

The actual app and prebuilt Node API are deployed to an isolated Netlify Free project. The default private-project Netlify login is retained. It is not the production Farad website. Existing Farad Hosting and its rollback remain unchanged.

Staging project: https://farad-staging-21725079.netlify.app
Source base: 8937bd31a34fd0ac4c0c3c55334e9da6ff755f82, release PR #1.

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

## Source checks

137 local tests pass: 71 business/actual Firestore rules, 18 Worker/REST adapters, 9 actual Firebase integrations and 39 additional contracts including staging isolation. The production frontend, Worker, Netlify and staging Lambda builds pass. Existing production-mode Chrome regression checks pass.

The new GitHub workflow uses a standard public-repository Linux runner, read-only permissions, no secrets and no deployment steps. It runs 91 credential-free contracts and the builds. Those checks do not replace the real emulator, provider or release gates. The retired Flutter publishers remain disabled.

## Payment eligibility

Netlify payment-data clearance is not confirmed. PCI SSC guidance about properly truncated PAN does not grant a Netlify-specific exception or establish the safety of reusable card tokens. Flutterwave V3 verification and webhooks can include card-related fields. Do not assume that deleting fields after receipt avoids processing them, invent a response-field filter, or activate the policy flag without authoritative clearance.

No real Flutterwave TEST transaction or webhook/replay has been verified in this staging release. Exposed TEST secrets must not be reused. The prepared private configuration template and local verifier remain outside this repository. Keep USD 29/USD 39 pricing, one-time Free 10/6/2 and monthly paid 300/150/60 unchanged.
