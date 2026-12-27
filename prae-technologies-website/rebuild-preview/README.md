# Prae Autonomous Systems — clean rebuild (review only)

A distinctly new, responsive, dependency-free corporate home and developer portal in `site/`. This is a direct-upload candidate for an isolated Cloudflare Pages **preview branch**, not the production website or a Firebase replacement by itself.

Run `node --test prae-technologies-website/rebuild-preview/portal.test.mjs` from the repository root (Node 20+). For a local preview, serve only the `site/` directory (for example, an HTTP static server of your choice). There is no build, package install, provider call, developer account operation, checkout, backend write, or authentication call in this artifact. All UI scripts and CSS are same-origin, and the Pages `_headers` policy blocks API/network calls. The public support email and four canonical public product links use the existing source catalog. The published product catalog does not include private JerryAI; its own separate redesign needn't create a public entry without approval.

## What works
- Responsive, accessible homepage, persistent navigation and product cards with existing product identities.
- Local, explicit keyword finder accepts example natural-language goals, keeps matching products visible, and explains unknown goals instead of pretending to use AI.
- Reference-only developer tabs and clipboard copying of documented endpoint samples with placeholder customer keys.
- Account portal clearly indicates verification not connected. Existing portal remains reachable. No fabricated keys, usage, subscriptions, prices or purchases.

## Before production cutover
1. Keep old website, existing Firebase identity source and all live routes unchanged until reconciled and tested.
2. Independently verify the existing developer account subject in legacy `praehire-ai` and the new Supabase/Prae Backend session, require explicit identity binding/consent and AAL2, verify exact owned records, preserve the existing `prae_api_records` including keys, subscriptions, billing references and counters. Never match on email alone. Do not create replacement keys, reset usage or grant roles.
3. Company backend currently stores account/API records in Supabase, but legacy identity verification must be replaced for the new session; test owner-scoped read parity, logout/session revocation, cross-account negative cases, subscription/billing and idempotency before enabling reads, key operations or hosted checkouts. Real credentials remain server side.
4. Migrate the remaining public pages (including MCP integration/privacy/terms/support, authorized sign-in and OAuth pages), preserve external clients and canonical deep links, and review the privacy policy for actual data flow after the architecture changes. In the review these links intentionally go to the existing site; they are not deploy-ready replacements.
5. Verify DNS and email forwarding continuity separately; never switch apex/custom domains before the exact preview, all product routes, account verification and email are independently ready. Preserve rollback path and no paid hosting.
6. Retire Firebase only after all remaining products and shared identity, quota, storage, billing and API dependencies have the verified replacements. Don't delete historical backups or customer data.

No source outside this isolated preview directory is modified. No production deploy, DNS changes, actual account operation, payments, real AI requests, private record reads or erasure.
