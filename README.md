# Farad AI

Farad helps people prepare a ride, delivery or goods journey in their own words. It is made by [Prae Autonomous Systems](https://praetechnologies.online). Website: [farad.praetechnologies.online](https://farad.praetechnologies.online). The existing [farad.web.app](https://farad.web.app) address is supported. Support: [support@praetechnologies.online](mailto:support@praetechnologies.online).

## Current availability

The 2.2.3 remediation release provides journey planning. **No verified transport operators or live operating regions are available.** It does not book real transport, dispatch a driver, guarantee a fare or provide road navigation. Existing customer records and historical trips are preserved. Volunteer practice trips are simulations.

Read [what Farad can do](https://farad.praetechnologies.online/service-availability.html), [account-deletion instructions](https://farad.praetechnologies.online/account-deletion.html) and [privacy/terms](https://farad.praetechnologies.online/#policies).

The native phone app includes an offline planner for public-place notes: describe or edit a journey, review missing details, save on this device with confirmation, copy or clear local plans. It does not upload these notes to the Farad account service or claim that a booking occurred. Account features use Firebase authentication and the secured backend. Voice is optional and platform-dependent.

The existing USD 29 Farad and USD 39 Ecosystem Pass prices, one-time free allowances and customer entitlements are preserved. Native digital checkout remains disabled while store-specific billing is reviewed. A subscription does not promise an available driver.

## Build and test

Web: use the existing public Firebase configuration, then `npm ci`, `npm test` and `npm run build`. Private inference, payment, webhook, service-account and signing credentials belong only in protected server settings or GitHub Secrets. Never place a private provider key in a `VITE_` variable or browser bundle.

Native builds use pinned Flutter 3.38.7 and the existing Android signing identity. The manual `farad-remediation.yml` workflow runs regression/security/Flutter checks, creates platform packages and keeps review files in unpublished GitHub drafts. Scope options retry affected platforms independently. A compiled file or valid Android signature is not store approval or a completed physical-device test.

Backend bundles are built with `node scripts/build-supabase.cjs`. Firebase bearer validation, revocation, account isolation, strict request bodies, allowances and existing payment verification remain enforced. New live bookings fail closed pending operational clearance. Account-deletion intake requires recent sign-in and records a request for review; it does not claim that erasure or shared-account deletion is complete.

## Publication gates

The verified website security/availability update is deployed with rollback retained. Native Android, Linux, Windows, macOS, iPhone, Wear OS and Apple simulator candidates are separate review outputs. Windows and Mac/iPhone archives remain unsigned where no eligible trusted identity is configured. Watch/visionOS outputs are simulator prototypes. Headset features remain capability-dependent and need physical tests.

See [signing and platform gates](docs/FARAD_SIGNING_AND_PLATFORM_GATES.md) for the free Microsoft Store route, Apple requirements, experimental platforms and remaining tests. Do not publish an unsigned desktop candidate, invent transport availability, disable OS security, generate a replacement Android key or resubmit a rejected listing before its requirements are met. No paid service is activated by these build workflows.