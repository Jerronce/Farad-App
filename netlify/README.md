# Farad Node backend candidate

This adapter reuses the existing Farad business core, Google/Firebase adapters,
authentication, bounded request parsing and payment-policy guard. The website
stays on Firebase Hosting. No other Prae product is moved or modified.

Run `npm run build:netlify` with Node 22 and cached dependencies. This creates
`netlify-dist/farad.mjs` locally. It does not deploy anything. `netlify.toml` is
for an isolated backend project, not a replacement frontend deployment.

Only use a verified commercially permitted Free plan. Payments remain blocked
unless `FARAD_PAYMENT_POLICY_CONFIRMED=true`, which must only be set after the
actual Flutterwave data path has received policy clearance. A flag or hosted
checkout callback is not payment verification. Real TEST verification, signed
webhook delivery, replay and compatibility checks remain release requirements.

Private server secret names:

- `FARAD_FIREBASE_SERVICE_ACCOUNT_JSON`
- `PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON`
- `FLUTTERWAVE_SECRET_KEY` (TEST value in isolated staging)
- `FLUTTERWAVE_WEBHOOK_SECRET` (matching TEST contract)

Project defaults remain `farad-5bc61` and `praehire-ai`. Optional public settings
are `FARAD_ALLOWED_ORIGINS` (exact HTTPS origins), `FARAD_RELEASE_ID` (reviewed
artifact SHA-256) `FARAD_GEOCODER_BASE_URL` (reviewed private HTTPS provider), and `FARAD_NOMINATIM_ENABLED` (off by default). Keep provider
secrets out of frontend configuration and logs. This adapter does not expose
Cloudflare Workers AI; the credential-free prompt parser remains available.

Use the Functions secret/environment mechanism privately with only the required
server scope. Keep production secrets out of previews. Do not enable billing,
paid services, credit purchases or a card. Free allowance exhaustion can pause
the backend; there is no claim of unlimited capacity or a Free uptime SLA.

The synthetic fixtures in `tests/fixtures/synthetic.cjs` are test-only. Their
emulator check refuses production projects and non-loopback endpoints. They
must never be imported by production code, uploaded as customer records or
represented as real drivers, subscribers or payment-provider confirmations.
