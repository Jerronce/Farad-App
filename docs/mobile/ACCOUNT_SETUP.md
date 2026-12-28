# Identity provider setup and verified limits

Read-only audit on 13 December 2026: only `google.com` is enabled in `farad-5bc61` and `praehire-ai`; phone authentication is disabled. No provider secrets, existing subscriptions or Live Flutterwave settings were modified.

## Apple — account-owner setup

Use the existing Apple Developer account if eligible. Do not buy a membership or start a paid service automatically.

- Farad Firebase Authentication: https://console.firebase.google.com/project/farad-5bc61/authentication/providers
- Corporate hub identity project: https://console.firebase.google.com/project/praehire-ai/authentication/providers
- Apple identifiers: https://developer.apple.com/account/resources/identifiers/list
- Apple signing keys: https://developer.apple.com/account/resources/authkeys/list

Apple web sign-in needs an Apple Developer primary App ID with Sign in with Apple, associated Service ID, Team ID, Key ID and a server-side signing key. Configure those **inside Firebase/Apple administration**, never in frontend code or chat.

Register the Firebase return URLs:

```
https://farad-5bc61.firebaseapp.com/__/auth/handler
https://praehire-ai.firebaseapp.com/__/auth/handler
```

Use `farad.praetechnologies.online` / `farad.web.app` and `praetechnologies.online` / `praetechnologies.web.app` as the corresponding website domains where Apple requires them. Preserve existing Firebase authorized domains. Configure Apple's private email relay for the actual Firebase email senders if relay users must receive verification/reset messages.

Native Apple login also needs the app's confirmed bundle ID, a provisioning profile and Sign in with Apple entitlement. After configuration, re-run the provider audit, enable only the verified provider in the public presentation config, test a new identity and an explicitly linked existing identity, and verify the original Firebase UID and subscription are preserved. Do not merge accounts just because emails look related; Apple may use a relay address.

## Other providers

| Provider | Needed secure setup | Current status |
|---|---|---|
| Google | Existing Firebase provider; Android signing SHA certificate and iOS public client/redirect configuration | Provider enabled; fresh public mobile configs recovered; actual mobile sign-in still needs device validation |
| Microsoft | Microsoft Entra app, authorized callback and Firebase server client configuration | Not configured |
| GitHub | GitHub OAuth application, Firebase callback and server secret | Not configured |
| X | Eligible X developer application and Firebase-supported OAuth configuration | Not configured; do not assume free eligibility |
| Yahoo | Yahoo developer app, callback and server configuration | Not configured |
| Facebook | Approved Meta app, Firebase configuration and native Facebook SDK adapter | Not configured |
| LinkedIn | Eligible LinkedIn OpenID Connect app; supported Firebase OIDC/custom integration and quota review | Not configured; not a default Firebase social provider |

Each service needs its own registered OAuth application. A Flutterwave key or Groq API key cannot enable social sign-in. Use provider-specific client IDs publicly and keep provider client secrets only in server administration. Read and accept legal/provider account agreements only through the authorized owner process.

The public SHA-1/SHA-256 fingerprints of a verified preview APK have been registered with the existing Farad Android Firebase app, preserving earlier fingerprints. Preview cloud builds use temporary debug certificates; register the certificate of the exact APK being tested. Production uses the owner's stable upload/Play app-signing identity, not a preview certificate. No Firebase service-account key was created or exported.

## Phone — existing accounts only

The website now collects an optional contact number in signed-in Settings, not in signup. Saving it does **not** prove ownership and does not authorize login. Current Firebase verification SMS requires paid billing. Neither Blaze nor another paid SMS service was enabled. The native phone-login entry explains availability and does not start phone registration.

Before activation, require verified linking to the existing UID, collision protection, a trusted existing-account-only gate, anti-abuse checks, rate limits, recovery, phone-change/recycling handling and test-number/device verification. Do not use a public account lookup or treat the editable Firestore `phone` field as an authentication credential.

## Sources checked

- Firebase Apple: https://firebase.google.com/docs/auth/web/apple
- Apple web capability: https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web
- Firebase native social authentication: https://firebase.google.com/docs/auth/flutter/federated-auth
- Firebase SMS limits: https://firebase.google.com/docs/auth/limits
- Firebase phone sign-in semantics: https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/signInWithPhoneNumber
