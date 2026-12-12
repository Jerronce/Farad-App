# Farad volunteer beta — simulation first

Prepared 10 December 2026. The owner chose simulated trips only for the first beta.

## Entry and approval

The prepared entry point is `https://farad.praetechnologies.online/beta.html`. Use it only after the release report confirms deployment. The existing homepage and paid service continue separately.

1. Invite a small group of adults you know, starting with one volunteer driver and one customer. No invitations or messages are sent automatically.
2. Each person signs in with their own Google or email account, verifies their email, chooses a nickname and one role, and accepts the simulation rules.
3. As the owner, sign in on the same beta page and open **Review participants**. If the organizer controls are missing, sign out and back in to refresh the previously approved administrator claim.
4. Approve simulation participation only. This does not verify a driving licence, insurance, vehicle, commercial permission or real service coverage. Do not approve production road operations using this beta screen.
5. Participants refresh after approval. Start with one pair before expanding; this cohort has a server-enforced maximum of 30 registrations, including pending and withdrawn participants. There is no automated cohort reset.

Existing Firebase Authentication is reused. New beta signups create genuine sign-in accounts only; the beta does not call production user/driver provisioning helpers. All participant, practice trip, allowance, feedback and audit records are in `beta_20261210_*` collections. Existing production profiles, subscriptions and usage are not reset or copied. Participants must not use each other's accounts.

## First paired practice

Keep both people in touch through a channel you already use. Stay where you are throughout.

1. Driver: choose **Available for practice**, or type “I am available” and confirm the proposed action.
2. Customer: choose **Use a practice example**. Ask for a car between **Maryland Mall, Lagos** and **Ikeja City Mall, Lagos**, tomorrow morning, for a passenger or a small parcel. These are fixed example points, not live geocoding or road directions. Nigeria is the initial simulation scenario; it is not a global operating-coverage claim.
3. Customer: check/edit the proposed places, date, time and passenger/parcel. Confirm these are the public test places. Search for an available volunteer driver.
4. Review the illustrative estimate. It is not a fare and nothing is payable. Send the practice request only after reviewing it.
5. Driver: refresh trips or wait for the visible page to refresh. Accept the request. Only that assigned driver can accept.
6. Driver: use the buttons, or say/type the equivalent instruction and confirm, to pretend to head to pickup, arrive, start and finish the trip. Do not drive or transport anything.
7. Customer: confirm that the status updates and simulation receipt appear. The receipt is not a payment receipt or travel ticket.
8. Use the second request to try cancellation or rejection. Do not use real addresses, live GPS, phone numbers, card details or identity documents.

The beta uses the same one-time allowance pattern: 10 messages, 6 searches, 2 requests, stored separately. There are no beta purchases, renewal or refill promises. The existing USD 29 / USD 39 monthly plans, paid limits and production credit packs are unchanged. The beta blocks payment/webhook/refund and precise-location tracking endpoints, even if called directly.

## Accessibility and feedback

Try light, dark and system themes; keyboard navigation; a narrow phone screen; password show/hide; email reset; Google login; and optional microphone and sounds. Speech support depends on the browser. Typing and buttons remain available. No autoplay or new media downloads are required. Existing production VR remains unchanged; the beta does not simulate headset tracking or prove device-wide VR compatibility.

Submit one short feedback message after testing. The latest message replaces the previous beta feedback for that participant. The organizer can review it beside the participant list. Report confusing wording, inaccessible controls, mismatched statuses and errors. Do not include private account details or secrets.

## Withdrawal, oversight and stopping

Participants can choose **Leave beta**; access closes and a driver becomes unavailable. The organizer can revoke access. Revoking does not erase history or cancel a partner's active practice request automatically. Resolve it with the partner or temporarily restore the participant to finish/cancel it. Do not delete or alter production records to clean up beta data.

Review beta records at the end of the test and arrange a deliberate owner-approved retention/removal process. No automatic deletion schedule is promised. Authentication accounts remain real Farad identities and are not deleted when a participant leaves this beta.

Stop invitations and revoke beta access if any production data is affected, an unapproved participant can use core actions, someone sees an unrelated participant's trip, payments become reachable, or the free hosting/provider quotas are close to exhaustion. No plan upgrade or paid service is authorized. Keep the previous Hosting release as rollback.

## Copy-ready invitation (not sent)

“I’m inviting a few volunteers to help test Farad. We’ll practice asking for rides or small deliveries and responding as drivers, entirely on screen. There are no real trips, deliveries or payments. You must be 18 or older. Use your own account and a nickname, choose customer or volunteer driver, and wait for my approval. Please use only the supplied public test places and share no private details. You can leave whenever you want. Beta link: https://farad.praetechnologies.online/beta.html”

## Before physical trials

Real rides/deliveries require a separate reviewed launch: verified identity, licence, vehicle and capacity, insurance and local permissions, truthful approved city/country coverage, real driver opt-in, operational support, incident handling and appropriate commercial/legal checks. Volunteer participation alone satisfies none of those gates. The simulation beta does not enable physical trips or change PraeHire's webhook.


Public customer support: support@praetechnologies.online. Product correspondence: farad@praetechnologies.online. The original Firebase URL remains supported.
