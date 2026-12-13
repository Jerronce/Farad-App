# Connecting an AI client

Prae Technologies is the public brand of **Prae Automation Systems**. Use an existing supported client; do not purchase or activate a trial for these instructions.

## Endpoint and permissions

Production MCP URL:

`https://mcp.praetechnologies.online/mcp`

Transport: **Streamable HTTP**, official MCP SDK 2.5.0. This is not the former JSON-RPC-lite or custom SSE stream. Current SDK traffic and compatible 2025 Streamable HTTP clients use the same endpoint. Legacy SSE-only clients must update; `/sse` is not advertised as a legacy SSE session transport.

OAuth is recommended for personal product tools. It uses your own verified PraeHire/PraChat Firebase account, PKCE S256, one-use codes and revocable opaque credentials. A Farad account must already exist with the same verified email before Farad delegation can work. Connecting does not create a Farad account or change any plan.

| Scope | Permission |
|---|---|
| `catalog:read` | Public product information, public assistant and health checks |
| `tasks:assist` | AI career drafts from text you choose to share |
| `prachat:assist` | Your own PraChat allowance/account and text you choose to send to PraChat AI; no saved medical-note retrieval |
| `farad:plan` | Trip interpretation using your own allowance; no booking, payment or dispatch |
| `offline_access` | Revocable, rotating refresh tokens for continued access |

Initial discovery requests public access and offline access. Additional product permissions require a separate authorization step when used. Review the consent page; only approve an app you recognize. Existing product agreements and quotas still apply. Private administrative tools and JerryAI are never exposed.

## Public installation

The public [AI integrations page](https://praetechnologies.online/ai-integrations/) includes installation guides and downloadable configurations. The Official MCP Registry metadata is [server.json](./server.json), under `io.github.Jerronce/prae-technologies`. Registry publication and curated directory approval are separate; consult the live listing rather than assuming approval from a working connection.

On 11 December 2026 the owner confirmed native ChatGPT, Grok and Claude connections. Automated OAuth/SDK tests are reported separately and do not certify every native-client workflow. Free client features, workspace policies and connector eligibility can vary. No subscription upgrade is required by this server.

## Grok / xAI — exact OAuth fields

Grok's official [client metadata](https://grok.com/oauth/mcp-client.json) declares a public client with authentication method `none`. The deployed server resolves this document and begins its PKCE authorization flow; the owner also confirmed a native connection.

| Field | Value |
|---|---|
| MCP/server URL | `https://mcp.praetechnologies.online/mcp` |
| OAuth issuer | `https://mcp.praetechnologies.online` |
| Authorization URL | `https://mcp.praetechnologies.online/oauth/authorize` |
| Token URL | `https://mcp.praetechnologies.online/oauth/token` |
| Client ID, when requested | `https://grok.com/oauth/mcp-client.json` |
| Client secret | Leave blank; public client, method `none` |
| PKCE | Required, `S256` |
| Initial scopes | `catalog:read offline_access` |
| Resource/audience, when requested | The full production MCP URL above, including `/mcp` |
| Grok callback | `https://grok.com/connectors-oauth-exchange-code/` |
| xAI console callback | `https://console.x.ai/connectors-oauth-exchange-code/` |

Prefer automatic OAuth discovery/CIMD. The callback must match the official document exactly, including its trailing slash. Use the current custom-connector interface; do not put a provider key in Client secret or in a URL. If a client insists on a confidential client, register that separate client through `/oauth/register` with its exact official callback and registered authentication method; do not reuse an unrelated client secret.

## ChatGPT

In the current Plugins experience, use **Plugins → + → Add custom MCP server**, enter the HTTPS MCP URL and select OAuth. Review the risk notice and complete the permission screen. Availability and workspace permissions depend on the existing account; no upgrade is performed here. Older interfaces may expose this under Apps. Follow [OpenAI's current connection instructions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt).

Use a new chat to test “Which Prae product helps with interview preparation?” Refresh the discovered tool list after changing an existing connection. A Custom GPT OpenAPI Action is a different integration and is not a substitute for an MCP connection.

## Claude

Use the existing account's custom **Web** connector with the production MCP URL and OAuth. Choose Claude's CIMD or automatic registration if offered. For an explicitly registered client, the official callback is `https://claude.ai/api/mcp/auth_callback`. Account/organization permissions apply; do not start a trial. See [Claude's connector instructions](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

## Cursor / compatible Grok Build editor

Use the supported remote-server entry in the editor's `mcp.json`:

```json
{
  "mcpServers": {
    "prae-technologies": {
      "url": "https://mcp.praetechnologies.online/mcp"
    }
  }
}
```

Complete OAuth when prompted. The current [Cursor documentation URL](https://cursor.com/docs/context/mcp) redirects to the [Grok Build MCP documentation](https://docs.grok.com/build/agents-window/mcp); preserve the configuration format supported by the installed editor. Do not replace unrelated server entries.

## VS Code

For the editor-managed `.vscode/mcp.json` format:

```json
{
  "servers": {
    "prae-technologies": {
      "type": "http",
      "url": "https://mcp.praetechnologies.online/mcp"
    }
  }
}
```

For the current portable `.mcp.json` format, use the `mcpServers` wrapper instead. Let OAuth discovery register the client; do not put a client secret in JSON. See [Microsoft's configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

## Machine-key and bearer compatibility

Public-only integrations can send a rotated key in one of these headers:

```http
Authorization: Bearer YOUR_ROTATED_KEY
X-API-Key: YOUR_ROTATED_KEY
X-Prae-API-Key: YOUR_ROTATED_KEY
```

Use one header. Store the value in the client's secret storage or private environment configuration. Never commit a populated header or put a key in the URL. The server holds only its SHA-256 hash. Old plaintext `MCP_API_KEYS`/`MCP_BEARER_TOKENS` configuration is not accepted by this upgrade. A shared machine key cannot access any personal product account.

## What has and has not been verified

The official SDK was used against the actual deployed staging service: authentication, tool discovery/calls, real Firebase identity, real PraChat account delegation, a real Groq reply, concurrent code replay rejection and refresh rotation/replay revocation passed. Grok's actual public metadata resolved from the deployed server. The owner separately confirmed native ChatGPT, Grok and Claude connections. Subsequent native checks on 13 December 2026 completed VS Code/Copilot and Cursor/Grok Build sign-in and real public catalog/status calls; account eligibility, workspace approval and client permissions still apply.

No tool can take payment, dispatch a vehicle, approve a driver, submit an application, send a notification, retrieve medical notes or access private memory. Continue consequential workflows in the relevant product and explicitly review them there. Never treat a draft, parsed intent, reachable homepage or AI sentence as confirmation of an external action.

## ChatGPT CIMD compatibility correction

Fixed 10 December 2026. ChatGPT publishes token_endpoint_auth_methods_supported as an array, currently including none and private_key_jwt, while the legacy singular preference says private_key_jwt. This server advertises none (PKCE public clients), client_secret_post and client_secret_basic; it now selects the supported intersection rather than rejecting the legacy preference. It does not advertise or silently accept private_key_jwt assertions. No per-client secret or provider key belongs in the ChatGPT form.

Official stable document: https://chatgpt.com/oauth/client.json. Callback-specific documents: https://chatgpt.com/oauth/{callback_id}/client.json. Each fetched document must identify its exact URL and publish the exact callback being requested. Stable callback: https://chatgpt.com/connector_platform_oauth_redirect; callback-specific: https://chatgpt.com/connector/oauth/{callback_id}. Never substitute a sample callback ID for the one ChatGPT displays.

Codex stable metadata https://chatgpt.com/oauth/codex/client.json and callback-specific /oauth/codex/{callback_id}/client.json are accepted. Native metadata that registers a loopback URI without a port may use its selected ephemeral port; host, path and query remain exact, and the actual callback is bound into the one-use code and token exchange. Registered web/confidential callbacks remain exact.

DCR remains available at the advertised registration_endpoint. Existing Grok registration, scopes, tokens and callbacks are preserved; the owner confirmed that native Grok is connected. Real deployed tests exercise official ChatGPT stable and callback-specific metadata, owner consent, issuer/state/resource binding, PKCE, token/refresh exchange and revocation. These are automated protocol checks, not a claim that the native ChatGPT Connect screen finished.

References: [OpenAI authentication](https://developers.openai.com/plugins/build/auth), [official ChatGPT metadata](https://chatgpt.com/oauth/client.json), [Codex metadata](https://chatgpt.com/oauth/codex/client.json).

### OpenAI submission portal resource default

Observed 12 December 2026: the native OpenAI submission portal sends its official callback-specific CIMD authorization request without a `resource` parameter. The branded transport accepts that omission only after validating an official `https://chatgpt.com/oauth/.../client.json` identity and its exact callback. It defaults to this transport's single configured MCP resource, as permitted by RFC 8707 section 2.1. Token and refresh exchanges retain that fixed audience; explicit wrong, empty or null resources still fail. All other clients, including Grok and dynamic registrations, continue to require their explicit resource. PKCE, user consent, scopes, client checks and token audience verification remain enforced.

The native submission portal then completed sign-in and public-catalog consent with a dedicated synthetic non-administrator reviewer account. The existing draft displayed Configured, Authorized, Domain verified, eleven discovered tools and No findings in the latest MCP scan. This is verified draft setup, not final review submission or publication. Sixty-one automated security/regression tests also passed. The original Supabase transport and unrelated product backends were not redeployed.


## Corporate domain and checkout recovery (11 December 2026)

The verified company website is https://praetechnologies.online. The original Firebase hostname remains available. Corporate sign-in is allowed by Firebase and backend CORS. MCP custom-host transport is additive: see hosting/netlify/README.md. Do not replace working client connections until DNS, TLS, public access and the full OAuth flow have passed at the new hostname. OpenAI domain proof still requires the real portal challenge; a diagnostic file is not proof.

API checkout resumes an existing pending session for the same plan. Customers may select another supported plan without losing the prior order, key or usage. Every order still requires exact server-side Flutterwave verification. Old hosted links remain payable, so their capacity reservations are retained conservatively. Ambiguous provider timeouts do not release capacity; after a short retry delay a new unique reference can recover a missing link. No card charge is initiated by creating a hosted checkout. Business stays unavailable on current free capacity; other paid plans are admission-controlled. No product prices, automatic-renewal configuration or merchant webhook is changed.


## Corporate public identity —12 December 2026

Primary MCP: https://mcp.praetechnologies.online/mcp (Streamable HTTP). Public support: support@praetechnologies.online. Product websites use the verified branded domains linked by the catalog.

Existing installations remain supported at https://ghilioncpsqcaixzppid.supabase.co/functions/v1/prae-mcp/mcp . That legacy resource retains its issuer https://praetechnologies.web.app and existing grants; the new hostname uses issuer https://mcp.praetechnologies.online with separate consent. Do not rewrite old tokens or remove old account permissions. Both entrances share existing account/provider limits. Native client compatibility is separate from protocol tests; no marketplace approval or partnership is claimed.


## Native client verification — 13 December 2026

VS Code 1.149.1 completed its official-CIMD OAuth browser flow and authenticated successfully. A real model-driven Copilot conversation then executed prae_list_products and prae_status, returning the five-product catalog and version 2.0.1. The initial stale catalog failed; reconnecting and allowing each public tool succeeded. Only existing included access was used; no upgrade or trial. The separate VS Code native tool-API fixture test also passed and its temporary grant was revoked.

### Google client compatibility

Google ended consumer Gemini CLI/Code Assist service on 18 June 2026. For existing personal Google accounts, use the current official Antigravity CLI. A successful old Gemini Google login does not restore retired model service. Do not create a billed Cloud project or buy an API key to work around this restriction.

Merge antigravity-mcp.json into the current client's workspace .agents/mcp_config.json or global ~/.gemini/config/mcp_config.json. Its remote field is serverUrl; legacy httpUrl/sseUrl are unsupported in the new client. Start with the four public tools in this configuration. Sign in using the official client's Google flow, then open /mcp, select prae-technologies and choose Authenticate. Complete Prae sign-in and review the requested scopes. The official client may ask you to paste its one-time authorization code directly into the client; never send codes or tokens to support or commit them. Keep permission prompts enabled.

Prae accepts the exact official https://antigravity.google/oauth/client-metadata.json public-client document. Documented callbacks are https://antigravity.google/oauth-callback and https://antigravity.google.com/oauth/callback; each must also match the fetched document. PKCE S256, account verification, consent, resource binding and rotating revocable tokens remain required. Google account eligibility, free quotas and any client setup agreement apply. Installing this file does not enable a paid plan.

Official current configuration and OAuth: https://antigravity.google/docs/mcp/
Consumer migration notice: https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/

The preserved gemini-settings.json is for the legacy Gemini CLI, whose OAuth to Prae was verified with eleven-tool discovery and real catalog/status responses. Keep its httpUrl and trust=false. Consumer Google model calls in that old client are retired; do not mistake SDK verification of its native OAuth token for a native model-driven tool call.


The compatible Google metadata/callback addition passed 67 security/regression tests, a cached-dependency build, isolated deployed PKCE/token/public-tool tests, and branded production authorization checks. Only the branded MCP transport and isolated staging transport changed; the legacy Supabase function, account scopes, eleven tools, product restrictions, Registry 2.0.1 and submitted OpenAI ZIP remain unchanged. The separate native Google check subsequently passed: Antigravity CLI 1.5.30 completed the official OAuth flow, connected with catalog-only scopes and called the real catalog/status tools using the existing Starter quota and Gemini 4 Hydrogen Low.


### Verified native Cursor / Grok Build result

On 13 December 2026, the official current installer (3.34.14, valid Anysphere signature) restored the existing client. The existing account showed Free Plan; no upgrade or trial was selected. In an isolated public test workspace, the native client completed Prae OAuth with catalog:read and offline_access, discovered eleven tools and executed prae_list_products and prae_status using Grok 4.7. Both raw tool responses were expanded and verified: five public products, server version 2.0.1 and all five safety flags false. The native Google CLI and VS Code/Copilot also executed these two public tools. These selected calls do not claim that every account/medical/planning tool was tested in every client, and do not imply directory approval. See docs/native-client-verification-2026-12-13.json.
