# Farad signing and platform release gates

This strategy applies to Farad. Reuse the tooling for other Prae Autonomous Systems products only with their own existing identifiers, signing material and release authorization. Never copy Farad's identity to another product.

## Android

Preserve `com.example.farad` and certificate SHA-256 `9AEC6AD8E161A6D96D2B95108C326A258A84E9491B4B77181E4DAAC0562E79AC`. Phone APKs and AABs use the original protected `farad-signing` environment. No key replacement is needed. A valid signature does not establish device usability, privacy compliance or Uptodown acceptance. The new Wear OS prototype has a separate package ID and is not a substitute for a device-tested production watch app.

## Windows

The workflow locates the installed Visual Studio C++ runtime through Microsoft's `vswhere` and verifies Microsoft signatures before packaging app-local runtime files. It creates an unsigned MSIX with a clearly unverified engineering identity until Partner Center assigns the real app identity and publisher. Supply that exact identity through protected configuration; do not invent ownership or create a self-signed root for customers. The MSIX version reserves the fourth component as zero (`2.2.25.0` for app 2.2.3 build 25).

Microsoft's current documentation describes free company onboarding and Store-managed MSIX signing after certification. Identity/business verification, eligible account setup and app reservation are still required. A Store-signed MSIX does not automatically provide an Authenticode signature for Uptodown's portable EXE. No free trusted certificate has been established for this proprietary hosted product. SignPath Foundation requires qualifying open-source licensing; do not relicense the product or claim eligibility without its owner's decision and the Foundation's acceptance. Azure Artifact Signing is paid and its documented organization regions exclude Nigeria; it is not enabled.

Sources: https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options , https://learn.microsoft.com/en-us/windows/apps/publish/partner-center/open-a-developer-account , https://signpath.org/terms.html

## Apple

Unsigned Mac archives and iOS device archives are engineering outputs, not publicly installable signed releases. Watch and visionOS archives are simulator-only until developer eligibility, platform provisioning, account flows, accessibility and physical-device tests are verified. A free personal Apple account is not public Developer ID distribution. Developer Program membership normally costs USD 99 per year, with limited eligibility-based waivers. No purchase or enrollment is authorized here.

`scripts/remediation/notarize-macos.mjs` is an inactive adapter for an existing, authorized protected Mac keychain. It requires Developer ID Application identity, matching team, `APPLE_NOTARY_KEYCHAIN_PROFILE` and explicit `FARAD_MACOS_SIGNING_ENABLED=true`; it signs nested code, enables the hardened runtime, requires Apple's Accepted notarization result, staples the ticket and checks Gatekeeper. Missing prerequisites fail closed. No credential is generated or committed. This adapter has only been syntax-checked until an eligible identity is available; it must not be advertised as a completed notarization test.

Existing `automation/release/apple-sign.mjs` remains the separate protected iOS provisioning/export adapter. Apple signing/store activation stays disabled. No new Apple identity, provisioning profile or paid membership is created.

Sources: https://developer.apple.com/help/account/membership/program-enrollment/ , https://developer.apple.com/help/account/membership/fee-waivers/ , https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution

## Linux and additional platforms

The native Linux planner supports local public-place notes, with account functions explicitly on the existing website. Ubuntu 24.04 amd64 `.deb` and AppImage are built and smoke-tested in CI; wider distribution compatibility remains unverified. Do not present a file hash as a publisher signature or silently install an unsigned update. Existing desktop update verification remains fail-closed for unsigned/replayed packages.

Wear OS, watchOS and visionOS are separate limited prototypes, not completed cross-device production services. TV, CarPlay and Android Auto store approval is not established. Generic journey chat must not be mislabeled as navigation; do not enable chat while driving. Native car categories require platform eligibility and actual driver-safety tests. WebXR remains capability-dependent and experimental; no universal hardware compatibility claim is justified.

Sources: https://developer.android.com/docs/quality-guidelines/car-app-quality , https://developer.apple.com/carplay/ , https://developer.android.com/training/wearables/apps/auth-wear

## Store and privacy readiness

Uptodown's Android minimum-quality rejection is broad; no exact granular failure was supplied. Its desktop messages separately require trusted signing and a concrete, truthful service scope. The current release plans journeys; it has no verified live transport regions or operators. Do not advertise bookings, guaranteed fares or partnerships. Native digital checkout remains disabled; existing web subscriptions, prices and customer entitlements are preserved.

Deletion intake is not completed erasure: requests are authenticated, recent-sign-in-only, self-scoped and idempotent. Fulfilment needs a documented operator process and retention decisions, including the shared Firebase identity and payment records. Public store submission remains blocked until this and relevant physical-device checks are resolved. Never test erasure against a real customer.

Sources: https://support.uptodown.com/hc/en-us/articles/360052792972-Uptodown-s-app-publication-criteria , https://support.google.com/googleplay/android-developer/answer/13327111 , https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion
