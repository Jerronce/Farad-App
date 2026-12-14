# Social sign-in and store steps

Checked 14 December 2026. These are preparation and eligibility results, not store approvals or completed social sign-ins.

## What works now and what still needs setup

The owner Google account was checked against Firebase: the exact verified, Google-linked account already has the administrator claim. Other claims were preserved. No email address is hardcoded as an administrator in the app. No driver was approved.

Only Google is currently enabled in the Farad and corporate Firebase projects. Email/password remains in place. Native Google has a prepared adapter and public configuration; a real-device sign-in test is still required. An authenticated Google browser session does not create Facebook, Apple or other developer applications.

| Requested method | Website and immersive web | Native Android/iOS | Required next step |
|---|---|---|---|
| Google | Existing Firebase integration | Native adapter, existing Firebase app IDs | Register the exact final signing certificate; test on the actual phone |
| Apple | Prepared, disabled until configured | Prepared, disabled until configured | Existing eligible Apple Developer account, Service ID/key in Firebase, native entitlement/provisioning |
| Microsoft | Shared Firebase provider adapter | Firebase OAuth adapter | Register an Entra application and configure its callback/server secret in both Firebase projects |
| GitHub | Shared Firebase provider adapter | Firebase OAuth adapter | Register approved OAuth applications and callbacks; configure Firebase securely |
| X/Twitter | Shared Firebase provider adapter | Firebase OAuth adapter | Verify developer eligibility and cost first; configure provider keys in Firebase; no paid API plan is assumed |
| Yahoo | Shared Firebase provider adapter | Firebase OAuth adapter | Approved Yahoo application and Firebase provider configuration |
| Facebook | Shared Firebase adapter | Native Facebook SDK configuration is still required; fail-closed guard prevents pretending generic OAuth is ready | Approved Meta app, domain/callback review, native app IDs/redirects, SDK privacy setup and actual-device testing |
| LinkedIn | Prepared custom OIDC entry | Prepared Firebase OAuth entry | Approved LinkedIn OpenID Connect product, verified issuer/configuration and Firebase Identity Platform quota/cost review |
| Adobe / Behance | Prepared custom OIDC entry; not enabled | Prepared OAuth scopes; not enabled | Adobe approved user-authentication application and verified OIDC/broker compatibility. Behance uses Adobe identity; it is not represented as a separate, working login provider |
| Indeed | Not enabled or represented as a generic Farad login | Not enabled | Indeed's documented OAuth is a reviewed partner integration. A general-purpose Farad consumer-login entitlement has not been verified; obtain explicit Indeed approval before implementing it |
| Phone | Contact number in signed-in Settings | Existing accounts only is the required design; SMS remains off | Verified number linking, account-only gate and approved free/compliant delivery method. Firebase real SMS requires Blaze, which was not enabled |

Do not turn on a public button merely because an adapter exists. Enable a method only after the provider application, Firebase administration, account linking and real device/client tests pass. Provider secrets belong in server/provider settings, never source code, chat or an APK. Preserve existing UIDs when linking; never merge accounts only because emails match.

Owner setup links:

- Farad: https://console.firebase.google.com/project/farad-5bc61/authentication/providers
- Main hub: https://console.firebase.google.com/project/praehire-ai/authentication/providers
- Apple identifiers: https://developer.apple.com/account/resources/identifiers/list
- Microsoft: https://entra.microsoft.com/
- GitHub OAuth applications: https://github.com/settings/developers
- Meta applications: https://developers.facebook.com/apps/
- LinkedIn applications: https://www.linkedin.com/developers/apps
- Yahoo: https://developer.yahoo.com/apps/
- X: https://console.x.com/
- Adobe: https://developer.adobe.com/console/
- Indeed partner requirements: https://docs.indeed.com/getstarted/partner-console

See ACCOUNT_SETUP.md for exact Firebase return URLs and Apple fields.

## Driver separation

Customers cannot obtain driver access by choosing a tab, editing the URL or posting a vehicle profile. A registered driver document must exist. Driver signup creates a pending profile, not a verified driver. Human review and verified local coverage remain mandatory before receiving requests. Existing driver documents, customer records and subscriptions are preserved.

## Free and paid stores

| Destination | Current cost/eligibility check | Prepared material / exact remaining step |
|---|---|---|
| Uptodown | Official guide permits free publishing | https://developers.uptodown.com/ — register/verify publisher ownership, then upload a production-signed release and accurate privacy/review information after release gates pass |
| Microsoft Store | Current official onboarding offers free Individual and Company registration | https://storedeveloper.microsoft.com/ — use the true legal account type, complete identity/business verification; package/test the PWA or a supported Windows app. Do not upload an Android APK as a Windows app |
| Samsung Galaxy Store | Commercial seller status is required for both free and paid Android apps; account eligibility must be verified | https://seller.samsungapps.com/ — register the correct country/entity and complete commercial-seller review, then upload a signed APK. A Google browser login alone is not Samsung seller verification |
| Huawei AppGallery | Developer identity verification is required; account-specific commercial terms must be checked | https://developer.huawei.com/consumer/en/appgallery — verify publisher, then test a non-GMS-capable login flow on Huawei before submission |
| Meta Horizon Store | WebXR PWA distribution is officially supported; verified organization, packaging and headset testing remain required | https://developers.meta.com/horizon/manage/ — create/reuse the authorized app, package the HTTPS XR manifest with Meta's official Bubblewrap CLI, choose immersive mode, test on a headset, then complete review |
| SideQuest | A relevant XR directory; current account/terms and listing eligibility still need confirmation | https://sidequestvr.com/ — use the tested immersive build/HTTPS experience; do not mislabel the phone APK as a verified Quest build |
| F-Droid | The main repository prohibits proprietary Firebase/Google Play dependencies | Not eligible in the current form. A separately reviewed FLOSS build would be necessary; do not remove working authentication merely to submit |
| Google Play | Official registration is USD25 once if no existing eligible account | https://play.google.com/console/ — leave enrollment/payment to the owner; unsigned AAB and debug-signed preview are not store releases |
| Apple iPhone/iPad/Mac/Vision Pro | Eligible Apple Developer membership is normally USD99/year | https://appstoreconnect.apple.com/ — leave paid enrollment to the owner; requires signing, provider configuration, native billing/deletion/privacy checks and device review |
| Desktop browser installation | Existing HTTPS PWA route; no store fee | Install from a supported browser's app menu after the validated web release. This is not a native macOS/Linux/Windows store approval |
| AI app directories | The existing Prae Technologies OpenAI submission is under review | Keep it unchanged. An Android APK is not an MCP/ChatGPT plugin package. No duplicate submission was created |

No store listing was submitted. Developer portal access could not be inspected because supported Chrome automation continued to report its window as minimized after the restore attempt. No terms, identity attestations, bank details, paid service or publisher eligibility were accepted or invented.

## The shortest owner checklist

1. Keep the current preview for private testing. Do not upload a debug-signed APK or unsigned AAB to a store.
2. Finish the chosen sign-in provider applications in the links above. Start with Apple if an eligible membership already exists; otherwise keep Google/email while avoiding a purchase.
3. Use the Infinix phone for actual login, microphone, location-denial and theme tests. Keep Play Protect on. Normal installation/source warnings are not proof of a virus, and this work cannot promise that every device will show no warning.
4. Borrow a compatible headset or arrange an authorized device test before an XR submission. Desktop ray/keyboard tests and a WebXR build cannot certify physical headset behavior.
5. Before any store release: complete production signing/identifier ownership, in-app account deletion/retention, store-compliant digital billing/receipts, real-device existing-customer tests and publisher verification. Existing web Flutterwave USD29/USD39 plans stay intact.

## Immersive package preparation

The same authenticated Farad website now has an immersive VR session and a transparent mixed-reality session where the browser supports them, controller/hand target-ray input, large keyboard, optional voice and explicit return to the normal screen for sign-in and consequential confirmations. It is stationary; it does not claim real-world navigation, obstacle detection or road guidance.

Manifest after the validated web deployment: `https://farad.praetechnologies.online/xr.webmanifest`.

Meta's official packaging command (run only after publisher/signing/device gates are ready):

```sh
npm install --global @meta-quest/bubblewrap-cli@1.24.1
bubblewrap init --manifest=https://farad.praetechnologies.online/xr.webmanifest --metaquest
```

Choose **immersive** mode. Supply the existing confirmed package/signing identity; do not create a conflicting identity. Do not enable Horizon digital billing without a configured store SKU and server receipt verification. This packaging tool may download SDKs; use a cloud build or size-check downloads before using Airtel data. No Meta package, native visionOS build or hardware certification is claimed from this preparation alone.

## Official sources checked

- Firebase methods and Apple: https://firebase.google.com/docs/auth/flutter/federated-auth and https://firebase.google.com/docs/auth/web/apple
- SMS cost restriction: https://firebase.google.com/docs/auth/limits
- Adobe user authentication: https://developer.adobe.com/developer-console/docs/guides/authentication/UserAuthentication/
- Indeed partner review: https://docs.indeed.com/getstarted/partner-console
- Meta immersive PWA: https://developers.meta.com/vr/documentation/web/pwa-webxr/
- Meta packaging: https://developers.meta.com/vr/documentation/web/pwa-packaging/
- Samsung eligibility: https://developer.samsung.com/galaxy-store/prepare.html
- Microsoft free onboarding: https://learn.microsoft.com/en-us/windows/apps/publish/partner-center/partner-center-developer-account
- Uptodown free publishing: https://support.uptodown.com/hc/en-us/articles/4424141383181-Basic-guide-to-register-and-publish-apps-on-Uptodown
- F-Droid restrictions: https://f-droid.org/en/docs/Inclusion_Policy/
- Google enrollment: https://support.google.com/googleplay/android-developer/answer/6112435
- Apple membership: https://developer.apple.com/help/account/membership/program-enrollment/
