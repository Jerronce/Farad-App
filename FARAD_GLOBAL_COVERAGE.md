# Global request coverage

Farad accepts country names and ISO two-letter codes from a single editable configuration: functions/logistics/countries.json. The backend no longer limits customers or driver applications to Nigeria. The UI, onboarding conversation and policy describe domestic requests across countries.

This does not create drivers or authorize transport operations in any jurisdiction. A driver must pass an authorized local review, opt in, match the selected country and vehicle, provide their own verified rates and accept a customer-approved request. Empty coverage returns no estimates. Pickup and destination must resolve precisely inside the selected country; cross-border journeys are rejected. Local transport rules, provider coverage, payment methods and restrictions still apply.

The pickup time zone starts with the customer device setting, can be changed in Trip details or by saying time zone Europe/London, and appears in quote review. Dates are validated in that selected zone. Existing Nigerian records without a zone retain Africa/Lagos; other older requests default to UTC for explicit review.

Prices remain USD29/USD39. Free access remains one-time 10 commands, 6 searches and 2 dispatches. Paid limits remain monthly 300/150/60. No customer record, subscription, usage counter, driver approval or merchant setting is rewritten by the coverage change.

The private TEST preview remains restricted to its two Lagos public landmarks and isolated fixtures. Those restrictions protect test isolation and are not the production country configuration.
