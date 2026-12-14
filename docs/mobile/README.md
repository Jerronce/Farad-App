# Farad native mobile preview

This is an additive native flow in the existing Flutter project, not a WebView of the website. Default `lib/main.dart` delegates to `lib/mobile/main.dart`. The previous prototype remains available as `lib/legacy_main.dart` and is not the release entry point. The Vite site, Firebase customer UIDs, databases, Supabase backend and Flutterwave merchant configuration are preserved.

## Implemented in this branch

- Native customer and driver sign-in screens; email/password and the configured Google provider. Password reveal, password-reset email, optional contact number in Settings and authenticated provider linking.
- Apple web/native adapter preparation. Firebase currently enables **Google only** in both identity projects. Apple and other unconfigured methods do not pretend to work.
- Prompt-first customer proposals, follow-up questions, public-landmark consent, real backend driver search, estimate review, explicit booking approval and receipt/status validation.
- Explicit permission before trip messages go to Groq. Changing accounts clears the workspace and rejects requests or delayed replies belonging to the previous session.
- Driver conversation for vehicle onboarding, availability and assigned trips; all consequential actions need confirmation and existing server authorization. Driver verification remains a human decision.
- Native Trips view and foreground, opt-in location updates for an assigned active trip. Stops on backgrounding, sign-out, disposal or failed uploads. No background-location permission.
- Persistent light/dark/device appearance, adaptive phone/tablet layout, large-text tests, optional voice drafts and opt-in device sounds. Voice never sends a request automatically.
- Original decorative journey artwork and a separate driver welcome image; existing Farad logo preserved. The artwork is labelled decorative and is not evidence of actual drivers or service coverage.
- Same authoritative server balances, lifetime free allowance and existing paid plans, read from `functions/logistics/plans.json`. No usage reset or subscription migration.

## Build on the existing project

```sh
flutter pub get
flutter analyze lib/mobile test/mobile
flutter test test/mobile --reporter expanded --timeout 2m
flutter build appbundle --release --target lib/mobile/main.dart --dart-define=FARAD_STORE_CHANNEL=play
flutter build ios --release --no-codesign --target lib/mobile/main.dart --dart-define=FARAD_STORE_CHANNEL=apple
```

The iOS command needs macOS/Xcode. The dedicated GitHub workflow uses standard runners in this public repository so these SDK downloads do not use the owner's Airtel connection. It never deploys Hosting, updates a backend, accepts store agreements or submits an app. Review artifacts expire after one day.

The AAB is **unsigned** unless protected upload-signing environment variables are supplied. Preview APKs are explicitly labelled **Farad Preview**, optimized but signed using an ephemeral debug certificate. They are not production-signed store releases. Never submit a debug-signed preview to a store or replace an existing published signing identity.

## Release gates still required

The 14 December 2026 preview passed native analysis and 28 behavior, privacy and layout tests. Android split APKs, an unsigned Android bundle and an unsigned iOS compilation succeeded on build commit `4a78272ed2ef43afac0f3ef04e3b9c0073fd1d2e`. Build evidence: https://github.com/Jerronce/Farad-App/actions/runs/49197115653. Successful compilation is not store approval or a completed real-device sign-in test. The current APK certificate is registered with the existing Firebase Android app; it is an ephemeral preview certificate, not a production upload identity.

Customer accounts cannot enter the driver workspace merely by changing the selected role. An existing driver registration is required on the web, native app and vehicle-profile API. Driver registration remains pending until authorized review; no driver was automatically approved. The owner account's verified Google identity already held the administrator claim, which was preserved without granting new privileges or changing other claims.

1. Configure and validate Apple and any additional identity provider in Firebase. Check native Google signing-certificate registration and test actual device sign-in. Mock and widget tests do not prove native OAuth completed.
2. Real SMS remains disabled. Current Firebase SMS requires Blaze, which has not been enabled. Do not implement phone login by looking up an unverified contact number or by silently creating a new phone-only identity. Firebase's standard phone sign-in is sign-up-or-sign-in; an existing-account-only verification gate must be validated before activation.
3. Confirm the final store application identifier and existing ownership. This preview preserves the existing `com.example.farad` registrations. Configure the owner's production upload signing, Apple team/profiles, App Store/Play/Samsung/Meta publisher records and required verifications.
4. Implement and verify native store billing and receipt validation for digital features before exposing digital checkout. Existing Flutterwave web subscriptions and USD29/USD39 prices remain unchanged. Physical rides/deliveries have different store rules; no native payment activation is included here.
5. Complete self-service account deletion and documented data-retention handling before allowing a store release with account creation. A support email alone is not represented as meeting store deletion requirements.
6. Test on real Android and Apple devices, verify microphone/location denial and revocation, backgrounding, Google/Apple redirect return, existing Free/paid users and actual authorized drivers. No real charges or trips should be made during review validation.
7. Real dispatch and driver payouts remain controlled by existing backend operational gates. This branch does not activate them. Existing volunteer beta remains simulated.

## Headsets

The phone app remains a native 2D Flutter app. The existing Farad website now also has a separate **immersive WebXR preview**: stereoscopic VR, transparent AR/MR where supported, a stationary spatial workspace, controller/hand target-ray selection, large keyboard, optional voice and explicit return to the normal screen for sign-in and consequential confirmations. It uses the same authenticated forms and role checks. This is distinct from a native OpenXR or visionOS release, and headset hardware behavior is not verified. Meta officially supports packaging WebXR PWAs, but publisher setup, production signing and device tests are still required. See SOCIAL_AND_STORE_STEPS.md. Quest does not provide ordinary Google Play Services; do not represent the Android Google SDK as a verified Quest login path.

## Security

Firebase/provider server credentials are never packaged in apps. Native files contain only public Firebase configuration and OAuth client IDs. Firebase and the existing API enforce account isolation and plan limits. No native route can approve drivers, verify payments, refund funds or expose private administrative tools. No sensitive request bodies or bearer tokens are logged. Contact-phone updates modify only the signed-in account's contact field, never authentication ownership or billing state.

The current APK is a developer preview connected to the existing production API; it is not a separate simulated customer/driver environment. Existing operational restrictions remain enforced. Do not use it to make real trips or charges during validation. The existing web volunteer beta at https://farad.web.app/beta.html remains the isolated simulation path.
