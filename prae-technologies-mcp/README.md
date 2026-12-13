# Prae Technologies MCP

Public agent tools for Prae Technologies, the public brand of **Prae Automation Systems**. Existing architecture upgraded to the official MCP SDK 2.5.0 and Streamable HTTP.

Founded by Jeremiah Adedurin, B.Sc. Computer Science, Magna Cum Laude (High Honors), University of the People; AI Engineer, Software Engineer and Product Builder.

## Supported capabilities

- Live public product endpoint checks and natural-language routing to Prae Technologies, PraeHire, Farad AI, PraChat and Mexty.
- Real Groq company/public-persona assistance and career drafts through a clearly identified shared AI adapter; not fabricated job search or access to private PraeHire/Mexty records.
- The actual PraChat account and support APIs using the caller’s own verified identity, product consent and allowance. Saved medical notes are not retrieved.
- Actual Farad intent interpretation for an existing verified account; no booking, dispatch, payments or driver administration.
- No private assistant, JerryAI memory, administrative tools, unsolicited messages or external write actions.

## Security and privacy

Authentication fails closed. Public-only machine keys support existing Bearer, X-API-Key and X-Prae-API-Key header formats and are stored hashed. Personal tools require OAuth with PKCE S256, strict redirect/client/resource binding, explicit scoped consent, one-use codes and revocable opaque tokens. Refresh tokens rotate; replay revokes their family. Firebase signatures, audience, account status and revocation are checked. Product identities are verified again during delegation.

No shared tool-result cache, prompt/medical-history cache or request-body logging. Only bounded auth/rate records are persisted in separate server-owned collections. Staging records have their own namespace and owner-only grant approval. Expiry fields enforce denial; they do not claim that paid Firestore TTL deletion has been enabled.

The existing PraChat urgent-help helper is reused. Medical support remains educational, not diagnosis, treatment or emergency care. The public company chat redirects recovery questions without sending clinical details to its general company model.

## Hosting and cost

The company frontend stays on Firebase Hosting. The production MCP endpoint uses the existing approved Supabase Free project. No new paid plan, provider account, service-account key, card or trial is required. [Vercel Hobby prohibits commercial use](https://vercel.com/docs/limits/fair-use-guidelines#commercial-usage); a Node/Vercel adapter is retained, but commercial activation there requires an eligible existing plan or provider permission. Do not enable a paid plan automatically.

MCP admission is capped at 600 requests/day and 30 requests/minute per authenticated identity, with lower public registration/model limits. Shared AI drafts are capped at 3/minute and 75/day, with 10/day per identity; provider Free-tier quotas can also apply. PraChat/Farad tool calls retain each product’s existing limits. No product price or subscription is changed by MCP.

## Build and check

```sh
npm ci --no-audit --no-fund
npm test
npm run build
```

The build produces secret-scanned production/staging bundles and a deterministic source release ID served by health. Source and compiled archive hashes are recorded separately; compiled readback is not represented as byte-identical source.

The original local Node entry point remains available through `npm start`; configure the server environment before trying protected tools. Missing credentials never open a development bypass. See `.env.example` for binding names only. Do not copy server secrets into frontend configuration.

## Client setup

See [CLIENTS.md](./CLIENTS.md) for exact OAuth fields, Grok CIMD/callbacks, platform configurations, authentication limits and honest verification status. The older custom SSE stream has been replaced; use the documented Streamable HTTP URL.

## Release boundaries

Farad/PraChat/PraeHire/Mexty deployments, customer data, live Flutterwave webhooks and subscriptions are outside this release. Existing USD29/USD39 product pricing and product allowances remain unchanged. Developer API pricing is separate and unchanged. The company API gateway requires verified account sign-in, hashed customer keys and authoritative server payment verification; directory installation never grants a paid plan. The owner confirmed native ChatGPT, Grok and Claude connections on 11 December 2026; automated protocol checks remain distinct from native tool-case review.

## Public distribution

Registry metadata is maintained in [server.json](./server.json) for `io.github.Jerronce/prae-technologies`. The scoped publication workflow validates the production endpoint and public policy pages before using short-lived GitHub OIDC credentials. No provider key is included in the listing. Curated OpenAI, GitHub/VS Code and Claude listings have their own eligibility and review requirements.

Public materials: [installation](https://praetechnologies.online/ai-integrations/), [privacy](https://praetechnologies.online/mcp/privacy/), [terms](https://praetechnologies.online/mcp/terms/), [support](https://praetechnologies.online/mcp/support/). Connecting the MCP has no separate fee; connected product allowances and optional product/API purchases apply. No MCP tool initiates a purchase, booking or administrative action.


## Corporate domain and checkout recovery (11 December 2026)

The verified company website is https://praetechnologies.online. The original Firebase hostname remains available. Corporate sign-in is allowed by Firebase and backend CORS. MCP custom-host transport is additive: see hosting/netlify/README.md. Do not replace working client connections until DNS, TLS, public access and the full OAuth flow have passed at the new hostname. OpenAI domain proof still requires the real portal challenge; a diagnostic file is not proof.

API checkout resumes an existing pending session for the same plan. Customers may select another supported plan without losing the prior order, key or usage. Every order still requires exact server-side Flutterwave verification. Old hosted links remain payable, so their capacity reservations are retained conservatively. Ambiguous provider timeouts do not release capacity; after a short retry delay a new unique reference can recover a missing link. No card charge is initiated by creating a hosted checkout. Business stays unavailable on current free capacity; other paid plans are admission-controlled. No product prices, automatic-renewal configuration or merchant webhook is changed.


## Corporate public identity —12 December 2026

Primary MCP: https://mcp.praetechnologies.online/mcp (Streamable HTTP). Public support: support@praetechnologies.online. Product websites use the verified branded domains linked by the catalog.

Existing installations remain supported at https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-mcp/mcp . That legacy resource retains its issuer https://praetechnologies.web.app and existing grants; the new hostname uses issuer https://mcp.praetechnologies.online with separate consent. Do not rewrite old tokens or remove old account permissions. Both entrances share existing account/provider limits. Native client compatibility is separate from protocol tests; no marketplace approval or partnership is claimed.

Public customer support: support@praetechnologies.online. No additional connection fee is charged; optional product/API purchases retain their published terms and limits.


## Native client verification — 13 December 2026

Real public catalog/status calls passed in VS Code/Copilot, Cursor/Grok Build 3.34.14 and Google Antigravity CLI 1.5.30, following their native sign-in and scoped OAuth flows. Existing Claude and Grok web connections also have selected native-call verification. See [CLIENTS.md](./CLIENTS.md) and [public verification evidence](./docs/native-client-verification-2026-12-13.json) for precise limits. Only public data was used; no private records, charges, bookings or dispatch were involved.

Google retired consumer Gemini CLI service in June 2026; use its current Antigravity CLI for personal Google accounts. Its exact official metadata and documented callbacks are supported with PKCE and existing resource/scope checks. Current installation downloads are at https://praetechnologies.online/ai-integrations/. Registry version 2.0.1 and the submitted OpenAI package remain unchanged.
