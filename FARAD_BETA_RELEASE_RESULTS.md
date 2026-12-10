# Volunteer beta release validation

10 December 2026. Scope: real volunteer sign-in accounts, simulated practice trips only. The owner explicitly selected simulation first.

- Added `/beta.html` within the existing Farad Vite site, and a separate `farad-beta` Supabase function using the same existing Firebase credentials. No additional application, Firebase project, service account or key was created.
- Participant consent, email verification, nickname, customer/driver role, organizer approval/revocation, optional voice/sounds, persistent light/dark/system theme, practice requests, explicit acceptance and simulated trip stages, qualified simulation receipt, feedback and withdrawal.
- All beta reads/writes use `beta_20261210_*` collections. Beta nicknames replace account names in practice requests. No production usage, profile, subscription or trip migration/reset.
- Server blocks payments, webhooks, refunds, production driver reviews/profile editing and exact GPS tracking in the beta. Example estimates are not payable. Volunteer approval is expressly distinct from real road-driver verification.
- Maximum 30 cohort registrations. Initial scenario: a car ride or small delivery between two supplied Lagos public landmarks. No claim of global live supply, real road routing, actual movement, driver onboarding verification or real paid transactions.
- Existing USD 29 / USD 39 plans, paid limits, production credit purchases and one-time free 10/6/2 allowance remain unchanged. PraeHire's webhook, Vercel and other products were not edited.

## Verification

- 213 release tests passed, zero failed/skipped, including actual local Firestore emulator tests and the new beta security/booking/HTTP boundaries. The six beta contracts were rerun after tightening nickname privacy and passed.
- Five production builds passed: frontend, Worker, Netlify adapter, isolated staging adapter and Supabase adapters. The final frontend was rebuilt after browser fixes.
- Headless Chrome against the actual built frontend and local Firebase Auth/Firestore emulators passed the paired customer/driver flow, organizer approval, email sign-in, password reveal, natural-language follow-up, feedback and no production profile writes. No page JavaScript errors. Light/dark widths 320, 390, 768 and 1440 had no horizontal overflow; saved theme persisted.
- Separate deployed beta backend revision 2 verified using the existing owner's real Firebase authentication/admin claim. Anonymous/invalid-token and untrusted-origin requests rejected; unapproved core use rejected; payment/review endpoints blocked. No volunteer was impersonated or enrolled in production by automated tests.
- Production backend remained revision 26 with unchanged runtime archive SHA256 `f6e4f9960285afe3c58199ce556f2b6dd606b6238b8ce3f8faadac04f23b8f32`. All existing server-secret digests unchanged. No secret values printed.
- Four previously unavailable OneDrive source/config files are now readable: `vite.config.js`, `functions/package.json`, `.firebaserc`, `src/services/monitoring.js`. None replaced the recovered, deployed source.

The public entry point is `https://farad.web.app/beta.html` once Hosting publication is verified. Exact commit, CI, Hosting identifiers and live hash checks are recorded separately in the dated release evidence outside the production repository. Previous Hosting artifact/version and backend archives are retained for rollback.

Google OAuth and email delivery depend on the existing Firebase provider configuration and browser/account permissions; this release does not claim a fresh real Google consent flow or real email delivery was completed by a volunteer. No real volunteer sessions, physical trips, Live charges, new payment tests, messages or notifications to customers were performed. No paid service, download, plan change or card addition was requested by the release.

Start with one paired customer and driver; see `FARAD_VOLUNTEER_BETA.md` for onboarding, consent, test steps, feedback, withdrawal and stopping conditions. Production real-driver approval and service coverage remain separate.
