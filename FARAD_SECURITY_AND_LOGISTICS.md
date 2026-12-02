# Farad AI transportation and delivery release candidate

Updated 1 December 2026. Reviewed source is published on the release/farad-secure-logistics branch of https://github.com/Jerronce/Farad-App (draft PR #1). Production is not deployed. The current live version and rollback remain unchanged until the external release gates pass.

## Product and preservation

Farad supports planning rides, transport and deliveries through conversation. It does not claim to be a world first, an autonomous cab, an emergency service or globally operational. Current configured service coverage is Nigeria and requires real approved available drivers. No driver, fare, booking or payment success is invented.

The existing logo, Light/Dark/System themes, email/Google accounts, Flutterwave integration contracts and USD 29/USD 39 prices remain. Other Prae products and merchant Live settings are unchanged. The original 19 upgraded files remain privately backed up. The working copy is partial; never stage absent unrelated files or use git add -A.

## Prices and allowances

functions/logistics/plans.json remains the single source of numeric prices and limits.

| Plan | Price | Messages / driver searches / trip requests | Renewal |
| --- | --- | --- | --- |
| Free | USD 0 | 10 / 6 / 2 | Once per account; never resets |
| Farad AI Enterprise | USD 29 | 300 / 150 / 60 | UTC calendar month while verified paid access remains active |
| Prae Ecosystem Pass | USD 39 | 300 / 150 / 60 | UTC calendar month while verified paid access remains active |

Drivers do not pay a subscription. Trip fares are separate. Paid access lasts 30 days per verified payment. This candidate does not introduce automatic recurring debits or cancel provider subscriptions.

The server transacts a separate farad_lifetime_usage ledger for free use. Paid use continues to use the existing farad_monthly_usage ledger. A month boundary, expiry or downgrade does not grant another free allowance. Earlier trusted monthly usage is carried forward once, without changing historical rows. Older monthly records lack a reliable free/paid split, so initial carry-forward is conservative and includes all earlier trusted counts; later paid use does not consume the free balance. Invalid data or 50-plus historical rows fail closed for support review. Client-local counters are not proof of authoritative historical usage.

## Conversation and accounts

Customer and driver conversations use simple plain English without markdown headings, numbered lists, hashtags, emoji or smileys. Numeric prices, weights and addresses remain intact. Proposed actions require approval; conversation cannot grant driver approval, access, payment or a booking.

Customer/driver signup password fields are wired to their own forms. Both forms support accessible Show/Hide controls. Google signup and login use distinct intents; login cannot silently create a platform profile. Driver signup creates a pending profile only. Password reset has a separate email dialog and a generic response to avoid disclosing registration status. Firebase handles reset delivery. Actual production email/Google providers and Farad authorized domains were inspected read-only and are enabled. Real Google OAuth and email inbox delivery still need final production smoke checks; emulator tests are not claims about Google servers.

## Location, driver notifications and tracking

No location request happens automatically. The customer may ask the browser for a point, review it and choose it, or type another pickup. A selected point is proposed trip data, not a confirmed booking.

Authenticated Firestore listeners constrain both queries to the signed-in rider/driver UID. Only participants can read trips and notifications. Drivers receive in-app updates for real assigned requests. Optional browser alerts depend on permission and an open connected app; there is no background push service.

The assigned driver may explicitly start live sharing for a confirmed active trip. Browser samples are throttled to at most one per 15 seconds, validated and authorized by the server. Only participants can read them. Sharing stops on hiding/closing/navigation, account change, terminal trip state, permission failure or failed save; it also has an explicit Stop control. Last-sample time is shown and stale samples are identified. No always-on tracking or fabricated ETA is claimed.

Private GPS points are never forwarded to public Nominatim. Exact pickup reverse lookup needs a suitable configured private provider through FARAD_GEOCODER_BASE_URL; until then the app asks for a public landmark instead. The public provider remains disabled by default. Its aggregate rate reservation, cache and identifying User-Agent remain; no autocomplete or tracking reverse-geocoding loop is implemented. Read https://operations.osmfoundation.org/policies/nominatim/ before enabling any public usage. Its restrictions include personal/confidential data, aggregate capacity and specific geocoding/tracking workloads. Attribution is displayed. Reverse lookup may return a nearby object, not an exact street address: https://nominatim.org/release-docs/latest/api/Reverse/.

## Accessibility and optional media

Theme preference persists and follows system changes in System mode. Keyboard navigation, skip link, focus restoration, password labels and reduced motion are retained. Responsive browser checks cover 320, 390, 768, 1440 and 1920 px in both themes.

The original lightweight transport illustration is local SVG, not an image of a real Farad fleet. Sounds and spoken replies are off by default. The short two-note chime uses Web Audio only when supported and allowed by the browser. Voice uses browser speech recognition and retains typing as a fallback. Lightweight VR is an optional route visualization; no physical headset or microphone hardware compatibility is claimed.

## Infrastructure and payment gates

Keep Firebase Spark Hosting/Auth/Firestore. Firebase Functions and Storage implementations are retained and tested locally, not deployed through a paid plan. The Node Netlify adapter and Cloudflare Worker reuse the same security core. Netlify credit-based Free is the preferred commercially permitted candidate; its exact payment-data eligibility and actual deployed runtime remain unverified. Cloudflare is a conditional alternative. The existing shared Vercel Hobby backend stays untouched.

FARAD_PAYMENT_POLICY_CONFIRMED remains false until documented clearance for the exact Flutterwave V3 verification/webhook payload. A flag alone is not clearance. No exposed credentials are used. No payment key is placed in frontend variables. Browser callbacks do not activate subscriptions. The backend verifies transaction status, owner, reference, amount and USD currency, authenticates webhooks, prevents duplicates and preserves subscription fields.

Private Firebase replacement credentials for the existing accounts were separately approved, created and verified outside Git. No old key was revoked, IAM grant changed or existing consumer updated. Any consumer rotation needs verified mapping to avoid outages.

No real Flutterwave TEST verification/delivery/replay has passed yet. Synthetic tests cannot satisfy that gate. The exposed TEST credentials need controlled TEST-only rotation and private sandbox configuration. PraeHire's Live webhook must not be overwritten. Existing provider-side renewals/legacy entitlements require reconciliation before release.

## Validation

137 tests pass: 71 business/actual Firestore rules, 18 Worker/REST adapters, 9 actual Auth/Functions/Firestore/Storage integrations and 39 additional theme/conversation/Google-contract/lifetime/location/Netlify/synthetic compatibility tests. All use isolated sandbox fixtures; no real customer record, booking, notification or charge is created.

Frontend, Worker and Netlify bundles pass with cached Node 22 dependencies. Built Chrome QA covers customer/driver registration and login, password visibility/reset, local voice callbacks, themes, one-time quota, pickup consent, actual sandbox request notification, prompt acceptance, customer receipt, participant location and Stop control. Real payment, physical hardware and production browser smoke checks remain external gates.

Private evidence and manual actions are kept outside this production repository. Never publish credentials, logs or private audit files.

## Run locally

Use Node 22. The existing working copy already has cached dependencies.

~~~powershell
npm run build
npm run build:worker
npm run build:netlify
$env:GCLOUD_PROJECT='demo-farad-security'
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:18080'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:19099'
node scripts/test-offline.cjs --with-emulator
npm run test:worker
npm run test:release-local
~~~

Start the actual local demo emulator suite with firebase.emulator.json first. Never deploy that configuration or an offline fixture. The reviewed backend must be deployed and verified on an eligible Free host before setting the frontend API origin/CSP and publishing Hosting. Current decision: stop before production deployment until all payment, runtime, provider and compatibility gates pass.

## Isolated staging checkpoint

An owner-only non-payment Netlify Free project is now deployed. See FARAD_STAGING.md. Netlify private-preview authentication remains enabled; authenticated hosted-runtime testing requires the owner’s normal sign-in. No new production release is deployed and payment eligibility is not confirmed. Private server configuration and test-persona storage are isolated; other products and live customer records remain unchanged.
