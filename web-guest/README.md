Website introductions
=====================

This separate endpoint provides three introductory messages per opaque browser session and product. It does not read product accounts, paid allowances, private history, medical notes, driver records or payment data. It has no action tools. Existing authenticated product endpoints keep their own authentication and entitlements. PraChat urgent-help replies bypass the ordinary introduction allowance.

Anonymous tokens are generated on the server and stored in the browser. Only token hashes, counts, request status and timestamps are saved in separate Firestore collections. Prompts and replies are not saved there; they are sent to the existing approved Groq service for a reply. Browser clearing can create a fresh anonymous session; daily issuance and shared inference caps contain abuse. This is not a promise of three messages per person across every device.

The Mexty member route verifies the caller's Firebase signature, issuer, audience, expiry and current account status against mexty101. Google's self-account lookup uses that caller's ID token and the public project configuration; no Mexty Admin key or new IAM grant is needed. It only answers public-persona questions. Its operational fair-use cap is 30 messages per account per UTC day, within the shared service capacity.

Production prefix: intro_web_v1_. Isolated test prefix: intro_stage_20261221_. Current production capacity: 60 inference attempts per UTC day and 3 per minute across introductions and this Mexty route; 500 new anonymous sessions per day. Provider failures refund the personal message count, not the global attempt budget. Capacity exhaustion returns a temporary busy response. These caps neither reset nor replace existing signed-in product allowances or subscriptions.

The existing Supabase Free project receives no new payment credentials. entry.mjs reads only existing Farad Firebase/Groq server configuration. staging.mjs uses separate fixture counters. Build with the cached esbuild dependency using node web-guest/build.cjs. Deploy as a separate function with its own opaque-token/Firebase verification; do not replace existing product, webhook or MCP functions.

Tests: node --test web-guest/service.test.cjs web-guest/runtime.test.mjs web-guest/browser.test.mjs. Real test evidence and Hosting rollback checkpoints are in the owner's Documents/Prae-Web-Social-Guest-VR-2026-12-21 folder. Never include server credentials or local reviewer accounts in public source.
