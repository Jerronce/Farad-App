# Optional Farad extra use

Existing monthly plans remain USD29 and USD39, with 300 messages, 150 driver searches and 60 trip requests. Free access remains one-time 10/6/2. Driver onboarding and receiving assigned jobs do not require a purchase.

`functions/logistics/credit-packs.json` is the single editable pack-price configuration: USD5 buys 50 extra messages, 25 searches and 10 requests. The same account wallet works for customers and drivers, free or subscribed. Included allowances are used first. Purchased balances do not reset, expire, transfer or activate a subscription. Trip fares and provider availability are separate.

The server creates a hosted Flutterwave checkout using its own price/quantity snapshot. A browser callback never grants credits. Provider GET verification checks the transaction, exact USD amount, reference and owner binding. The existing global transaction ledger and an atomic wallet update prevent duplicate funding. Clients cannot read or write wallets directly; authenticated account summaries return only their own balances. Malformed balances fail closed. Concurrent spending cannot overdraw a wallet.

New purchases default to disabled. `FARAD_CREDIT_PURCHASES_ENABLED=true` enables isolated TEST staging; `FARAD_PRODUCTION_CREDIT_PURCHASES_ENABLED=true` is a separate production switch. Keep the latter false until a real USD5 TEST checkout, provider webhook, verification and replay have passed on the deployed new adapter. Subscriptions remain available independently. Changing this flag does not revoke already purchased balances.

Credits buy Farad functionality, not Groq account access or transferable model tokens. Groq's Services Agreement section 3 permits application integration and prohibits reselling account access: https://console.groq.com/docs/legal/services-agreement . Organization-wide model quotas still apply: https://console.groq.com/docs/rate-limits . No Groq account upgrade or paid inference was enabled. The current Supabase deployment uses local intent extraction; no working Groq model connection is claimed.

Balances are capped at one million purchased units per category pending support review. Refunds require support review and must account for consumed credits; there is no automatic refund or driver payout operation. A production credit purchase has not been certified merely because offline tests pass.
