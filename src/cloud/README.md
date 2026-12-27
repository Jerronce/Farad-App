# Farad private cloud client

This module connects owner-approved Farad account reviews to the existing private cloud API. It uses the reviewed Supabase PKCE/MFA session, a fixed same-origin Farad transport and private cloud image IDs. It never writes profile details, image bytes or access/refresh tokens to browser storage. Temporary image URLs are revoked when the view closes or sign-in changes.

The separate migration callback displays the review after MFA. A trusted Farad membership and the backend feature gate are still required; ordinary sign-in never grants driver approval. Driver applications and edited vehicles remain pending review. Profile and vehicle edits are confirmed explicitly and checked against server revisions. Natural requests open the appropriate review area without silently changing data.

The production Firebase app, other products, public domains and native packages remain unchanged by this draft. This is one migration component; it is not a claim that the complete Farad product has cut over. Conversation, allowance, payment and existing-data parity are separate release gates.

Validation: cloud client/transport and existing PKCE tests; a clean headless Chrome test with fictional profiles, binary photo uploads, vehicle references, confirmation/cancellation, deletion, storage checks and widths from 320 to 2560 pixels. The browser test uses `PLAYWRIGHT_CORE_MODULE` pointing to pinned `playwright-core@1.66.1` and an existing Chrome installation. It does not reuse an authenticated browser or test real OAuth grants. Hosted backend tests are tracked privately in Prae-Backend.
