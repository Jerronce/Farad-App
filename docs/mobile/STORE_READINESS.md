# Store preparation — not a submission or approval

Updated 14 December 2026. The Android preview APKs and unsigned bundle compiled successfully; iOS compiled without signing. Native analysis and all 28 tests passed. Farad and the corporate website updates are live, including the driver-access restriction and immersive web preview. No native store listing, signed iOS package, native visionOS/OpenXR release or actual headset/device certification is claimed. The APK is suitable for authorized private testing, not store submission.

| Target | Prepared | Unverified or required before submission |
|---|---|---|
| Google Play | Native Flutter entry, API36 target, release bundle build workflow, large-text layout tests | Production signing, final identifier ownership, native Google/Apple/phone setup, receipt-verified Play billing for digital features, in-app/web account deletion, Data Safety, device/closed tests and publisher review |
| Samsung Galaxy Store | Android native source and optimized APK workflow | Production signing, Galaxy device tests, Seller Portal eligibility, current payment requirements and publisher review |
| Apple App Store | iPhone/iPad native source, Google redirect configuration, voice/location purpose strings, unsigned macOS build workflow | Apple team/program eligibility, signing/entitlements, actual Apple login, StoreKit receipt verification, account deletion, privacy manifest/data answers, Apple-device tests and review |
| Meta Horizon Store | Immersive WebXR source and manifest; separate native Android 2D preview | Official PWA packaging, Quest device/controller/hand tests, browser-based authentication, publisher configuration/signing and review; no approved Quest binary yet |
| Apple Vision Pro | WebXR preview where Safari supports the requested session; adaptive iPad-window candidate | Actual headset checks, signed compatible iPad build and owner eligibility; native immersive visionOS not implemented |

## Payment separation

Existing web Flutterwave subscription integration stays intact. Farad's USD29 monthly plan and USD39 Prae Ecosystem Pass, existing paid balances, lifetime free limits and driver access are unchanged.

Digital AI subscriptions/credits in store-distributed apps generally require the store's billing system and server receipt validation. Flutterwave hosted checkout for physical transport/delivery is a different category and must still obey the existing operational and payment-security gates. Regional exceptions or external-link entitlements are not assumed. This preview offers no digital purchase button, card form, payment-token storage or automatic charge.

## Copy-ready draft listing

**Name:** Farad

**Short description:** Plan rides and deliveries in your own words. Review every important step.

**Description:** Tell Farad where you want to go or what you need to move. Farad helps you prepare the details, review available driver estimates and follow your trip requests. Customers and drivers have their own simple workspace. Type or choose optional voice input, use light or dark appearance, and keep control of every important action. Available transport depends on approved drivers and local service coverage. A request is confirmed only after the assigned driver accepts. Farad is not an emergency service or a self-driving taxi.

Do not publish this description until all stated capabilities pass native device and operational checks. The current preview is not represented as store-ready or an approved transport operation.

**Support:** support@praetechnologies.online

**Website:** https://farad.praetechnologies.online

**Current combined policy page:** https://farad.praetechnologies.online/#policies

**Publisher brand:** Prae Technologies, public brand of Prae Automation Systems. Owner must supply verified legal/publisher details and attestations; no registration number or entity suffix is invented.

## Privacy and review checklist

Account data: Firebase UID, email, name and optional contact number. Driver onboarding: own vehicle/service-area/rate details. Trip requests and statuses go to the existing authenticated backend. Optional foreground location goes only to authorized trip participants through the existing API; no background permission is requested. Optional speech may use the device provider. AI prompts may be processed by Groq; public-landmark lookup requires consent to Geoapify. Preferences are stored locally. Firebase/Supabase retain service records. No card details, upstream keys or medical records are included in this app.

The owner must verify actual collection/retention against the running services and current store forms. Do not answer “no data collected” or claim in-app deletion exists. No fake riders, driver ratings, fares, completed trips or payment confirmations belong in screenshots or reviewer demos. Use restricted, authorized sample accounts and real saved results.

## Official requirements checked

- Play target API36: https://support.google.com/googleplay/android-developer/answer/11926878
- Play payments: https://support.google.com/googleplay/android-developer/answer/9858738
- Apple review and payments/login/deletion: https://developer.apple.com/app-store/review/guidelines/
- Samsung IAP guidance: https://seller.samsungapps.com/guidePopup.as?localeLanguage=en&numcid=0302010000&viewmore=0302010200
- Meta platforms: https://developers.meta.com/vr/discover/platforms/
- Meta submission: https://developers.meta.com/vr/resources/publish-submit/
- Apple compatibility: https://developer.apple.com/documentation/visionOS/making-your-app-compatible-with-visionos
- Public standard-runner billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions
