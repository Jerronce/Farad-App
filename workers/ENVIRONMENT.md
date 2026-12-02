# Farad free-tier backend configuration

Prepared candidate only. Production hosting remains unchanged until all release gates pass.

## Existing customer plans

The only pricing/limit source is functions/logistics/plans.json. Farad AI Enterprise stays USD 29 per 30 days; the Prae Ecosystem Pass stays USD 39 per 30 days. Free customers keep 10 messages, 6 driver searches and 2 trip requests once per account; this allowance never resets. Drivers have no subscription fee. Do not cancel, erase or silently migrate existing subscriptions.

## Payment-data eligibility gate

The complete Flutterwave flow is not yet confirmed eligible for Workers Free. Cloudflare's Self-Serve Subscription Agreement section 2.2.1(h) restricts credit-card information on Free Services. Flutterwave V3 verification/webhook examples contain card metadata and card tokens, even with hosted checkout. The Developer Platform service-specific terms reviewed on 1 December 2026 contain no explicit exception for this flow. This is an unresolved applicability question, not a determination that every hosted checkout is prohibited.

Keep FARAD_PAYMENT_POLICY_CONFIRMED=false. Payment routes return PAYMENT_SETUP_PENDING and health reports billingConfigured=false until this flag is explicitly enabled after a documented permitted path or Cloudflare confirmation. Discarding fields after receipt does not establish that the upstream response is allowed. Do not add Flutterwave credentials while this gate is unresolved. Do not send an external support message without the owner's authorization.

The optional uploader also requires FARAD_CANDIDATE_UPLOAD_APPROVED=true following separate explicit approval for isolated staging; it refuses external requests otherwise. Its current upload mode includes payment credentials and therefore additionally requires FARAD_PAYMENT_POLICY_CONFIRMED=true. Neither flag is a secret or evidence by itself: preserve the actual approval and eligibility record outside the public repository. The rejected Hello World bootstrap must not be retried indirectly.

## Required private server configuration

Configure values in an approved server environment or encrypted Cloudflare Worker secret bindings. Never put them in frontend configuration, public runtime scripts, source control, chat, or logs.

- FARAD_FIREBASE_SERVICE_ACCOUNT_JSON: existing approved Firebase service-account JSON for farad-5bc61. It needs Firebase Authentication account lookup and Firestore access. A credential with broader permissions must not be copied casually; use a reviewed least-privilege account. Creating credentials or new grants requires approval.
- PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON: approved bridge credential for praehire-ai, where PraeHire/PraChat customer accounts are stored. Same verified email is resolved to that project's actual UID. This is needed to safely sell the USD 39 cross-product plan. Do not alter the other applications.
- FLUTTERWAVE_SECRET_KEY: Flutterwave server verification key. Use a dedicated test-only key for candidate validation. Preserve the existing live key and existing subscriptions.
- FLUTTERWAVE_WEBHOOK_SECRET: existing server webhook authentication secret, configured to match the Flutterwave webhook setup. No raw provider response is returned to customers.

For API upload without installing Wrangler, the optional scripts/stage-worker.mjs helper also requires CLOUDFLARE_API_TOKEN. The already-verified, nonsecret account ID is recorded in wrangler.json and may be overridden with CLOUDFLARE_ACCOUNT_ID. Token access should be limited to Worker script deployment in the reviewed account, with short expiry. Do not paste a token into chat. Its creation is a separate security-sensitive action requiring approval; this helper never creates credentials.

## Nonsecret configuration

- FARAD_FIREBASE_PROJECT_ID=farad-5bc61
- PRAEHIRE_FIREBASE_PROJECT_ID=praehire-ai
- FARAD_ALLOWED_ORIGINS: optional comma-separated reviewed HTTPS frontend origins; the two existing Farad Firebase origins are already allowed.
- FARAD_GEOCODER_BASE_URL: optional reviewed HTTPS private Nominatim-compatible provider. Private GPS lookup is rejected on the public OSM host.
- FARAD_NOMINATIM_ENABLED=false until the shared cache/rate limiter, identifying User-Agent and OpenStreetMap attribution are verified in staging. No key is needed for this provider.
- FARAD_AI_ENABLED=false until the account's free AI binding and its limits are verified. An optional Workers AI binding named AI uses the model configured in workers/index.mjs. No paid AI fallback is allowed.
- FARAD_INFRA_TIER=free. Never upgrade the Cloudflare plan or attach Firebase billing.
- FARAD_PAYMENT_POLICY_CONFIRMED=false until the specific Flutterwave data path is documented as permitted. This flag gates all Worker payment routes.

For the frontend, VITE_FARAD_API_BASE_URL must be the actual verified backend HTTPS URL plus /api/farad. Add that exact origin to connect-src in the existing Firebase CSP only after the URL has been verified. Existing Firebase public client configuration is retained. No provider secret belongs in VITE_* variables.

## Sandbox payment verification

The outside-repository evidence/verify_flutterwave_sandbox.cjs script makes only a verification GET. It refuses a credential without the FLWSECK_TEST- prefix and requires these environment variables:

FLUTTERWAVE_TEST_SECRET_KEY
FARAD_SANDBOX_TRANSACTION_ID
FARAD_SANDBOX_EXPECTED_REFERENCE
FARAD_SANDBOX_EXPECTED_AMOUNT_USD
FARAD_SANDBOX_CUSTOMER_EMAIL

Use an existing sandbox transaction. This does not charge a card. Sandbox provider verification, authenticated webhook delivery/replay, cross-product access and existing customer compatibility must pass before production release.

## Free-service limits and unsupported features

Cloudflare's authenticated dashboard confirmed Workers Free at USD 0 on 1 December 2026: 100,000 requests/day, 10 ms CPU/request and 50 subrequests/request. Node/emulator passing tests do not prove compliance with the deployed Worker CPU limit; staging measurement is still required. No card was added and no upgrade was selected.

Firebase remains Spark. Its shared database quotas can stop service when exhausted. New private document uploads remain disabled: Firebase Storage now requires Blaze, which is prohibited here. Existing stored files are not removed. Driver review can remain pending; no automated or invented verification is allowed. The preserved Storage policy is tested but not deployed to the shared production project.

Geocoding/estimates need a configured legitimate provider and real, approved available drivers. Estimates use straight-line distance and the driver's own USD rates; no external fleet supplier is connected. Driver payouts and server push notifications are not connected. The driver assistant reports verified customer payments as payment records, never as a payout balance.

Optional browser voice, quiet sound and spoken replies start off. VR loads only on request and requires supported secure-context WebXR hardware. The accessible 2D flow remains available; no headset validation is claimed.

## Release order

1. Preserve the existing production deployment and original 19-file evidence.
2. Resolve the payment-data eligibility question, obtain separate approval for isolated staging, and privately configure only the reviewed candidate. Then verify actual runtime limits, Firebase tokens/revocation, sandbox payments/webhooks and driver/customer workflows.
3. Resolve verified existing-customer entitlement compatibility without changing prices or deleting records. Current production aggregate reads alone are insufficient.
4. Review the complete allowlisted Git diff and secret scan. The partial working copy must never be staged with git add -A.
5. Build the frontend with the verified API URL and narrowly updated CSP; rerun end-to-end checks.
6. Only after all critical gates pass, push the reviewed release and deploy Farad Hosting and separately validated shared Firestore rules. Do not deploy billable Functions or enable Blaze.

Primary references: https://www.cloudflare.com/terms/ ; https://www.cloudflare.com/service-specific-terms-developer-platform/ ; https://developer.flutterwave.com/v3.0.0/docs/webhooks ; https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/workers-ai/platform/pricing/ ; https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024 ; https://operations.osmfoundation.org/policies/nominatim/

## Shared merchant preservation

The authenticated dashboard confirms merchant Praehire, and its Live public checkout key matches the published PraeHire checkout. The Live form is V3 with v3 delivery and JSON enabled, but its URL field is blank as displayed; retries and metadata delivery are off. The Test URL field is also blank on the settled form, and that page does not label a separate delivery version. No endpoint, hash, preference or API key was changed. Secret values stayed hidden.

Current Farad webhook handling implements V3 verif-hash plus independent transaction verification, which matches the selected Live contract; actual provider delivery, existing renewals/customer compatibility and the validity of any secret remain unverified. Do not overwrite merchant settings, switch versions/hashes or cancel subscriptions. A router must resolve server-owned payment intents/trusted ledgers and preserve legacy consumers; metadata or reference prefixes alone cannot grant access. Metadata is currently disabled, so routing must not require it. A raw-payload router does not resolve Cloudflare Free payment-data eligibility. No router, separate merchant account or payment route has been activated.
