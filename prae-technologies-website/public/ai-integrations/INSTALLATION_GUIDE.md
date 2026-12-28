# Connect Prae Autonomous Systems to your AI

Verified endpoint: https://mcp.praetechnologies.online/mcp
Transport: Streamable HTTP. OAuth issuer: https://mcp.praetechnologies.online
Support: support@praetechnologies.online
Updated 13 December 2026. Installation instructions and protocol checks are not native-client certification or marketplace approval.

## Claude and Claude Desktop

Use Customize → Connectors → Add custom connector, enter the endpoint and choose OAuth. Automatic registration (DCR) is supported. Use the same remote connector on Desktop; this download is connection information, not a stdio claude_desktop_config.json file. Client and organization eligibility apply. The current official guide allows a limited custom connector on Free; directory submission requires an existing eligible paid account. No purchase is needed or performed for these instructions.

Official setup: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
Directory requirements: https://claude.com/docs/connectors/building/submission

## Grok and xAI

Open https://grok.com/connectors, choose New Connector → Custom and use OAuth. Prefer discovery; manual issuer is https://mcp.praetechnologies.online, authorization /oauth/authorize, token /oauth/token, client ID https://grok.com/oauth/mcp-client.json, client secret blank, PKCE S256. Initial scope catalog:read offline_access; resource is the full /mcp endpoint. The official web callback ends /connectors-oauth-exchange-code/; preserve its trailing slash. Business teams may require an administrator.

The xAI developer API is a separate, potentially billable service. The xai-remote-mcp.json file is a tool-definition template, not a runnable anonymous connection. A developer must supply their own xAI authentication and their own scoped Prae OAuth bearer at runtime. No inference, paid API call or credential is included.

Official guidance: https://docs.grok.com/grok/connectors and https://docs.grok.com/developers/tools/remote-mcp

## VS Code and GitHub Copilot

Use the installation button to open a review preview, or Chat: Open Customizations → MCP Servers → Add Server. Current native Copilot configuration uses mcpServers in a workspace .mcp.json or the user's .copilot/mcp-config.json. Merge copilot-mcp.json without replacing existing entries. The starter file exposes four public read-only tools; add other permitted tools only after reviewing their scopes. OAuth is managed by the connected client.

For editor-managed compatibility, vscode-mcp.json uses servers and type http in .vscode/mcp.json. It is a different format. Local/editor-managed flows are being deprecated; use the native Copilot format for new configurations. A supported Copilot account and organization policy are still required; adding JSON does not prove an actual Copilot tool call.

Official setup: https://code.visualstudio.com/api/extension-guides/ai/mcp

## Cursor and compatible editors

Merge cursor-mcp.json into your MCP settings, preserving unrelated entries. Remote entry: url=https://mcp.praetechnologies.online/mcp. Use the editor's Connect/OAuth control. The official Cursor documentation currently redirects to Grok Build's Agents Window documentation; follow your installed editor's current interface. The supplied cursor: link uses the documented base64 install-link format and is optional; downloading JSON is the reliable fallback. No legacy SSE /sse endpoint is provided.

Official guidance: https://cursor.com/docs/context/mcp and https://docs.grok.com/build/agents-window/mcp/install-links

## Google Antigravity CLI and legacy Gemini CLI

Google ended consumer Gemini CLI/Code Assist service on 18 June 2026. For existing personal Google accounts, use the current official Antigravity CLI. A successful old Gemini Google login does not restore retired model service. Do not create a billed Cloud project or buy an API key to work around this restriction.

Merge antigravity-mcp.json into the current client's workspace .agents/mcp_config.json or global ~/.gemini/config/mcp_config.json. Its remote field is serverUrl; legacy httpUrl/sseUrl are unsupported in the new client. Start with the four public tools in this configuration. Sign in using the official client's Google flow, then open /mcp, select prae-technologies and choose Authenticate. Complete Prae sign-in and review the requested scopes. The official client may ask you to paste its one-time authorization code directly into the client; never send codes or tokens to support or commit them. Keep permission prompts enabled.

Prae accepts the exact official https://antigravity.google/oauth/client-metadata.json public-client document. Documented callbacks are https://antigravity.google/oauth-callback and https://antigravity.google.com/oauth/callback; each must also match the fetched document. PKCE S256, account verification, consent, resource binding and rotating revocable tokens remain required. Google account eligibility, free quotas and any client setup agreement apply. Installing this file does not enable a paid plan.

Official current configuration and OAuth: https://antigravity.google/docs/mcp/
Consumer migration notice: https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/

The preserved gemini-settings.json is for the legacy Gemini CLI, whose OAuth to Prae was verified with eleven-tool discovery and real catalog/status responses. Keep its httpUrl and trust=false. Consumer Google model calls in that old client are retired; do not mistake SDK verification of its native OAuth token for a native model-driven tool call.

## First checks and permissions

Ask Which Prae products can I use? The catalog contains five products; discovery exposes eleven tools. Start with catalog:read and offline_access. Career drafts need tasks:assist; own PraChat assistance needs prachat:assist and product consent; Farad planning needs farad:plan and an existing verified same-email Farad account. Existing allowances and free-provider capacity apply. Connecting never creates a paid plan.

No tool books or dispatches transport, charges payments, approves drivers, sends applications, retrieves saved medical notes or exposes private assistants. Medical support is educational, not diagnosis/treatment/emergency care. Never share customer records, secrets or identifiable medical information in prompts.

## Public distribution

Official MCP Registry: io.github.Jerronce/prae-technologies v2.0.1 is active. GitHub's curated registry, Claude's directory and other listings have separate review/eligibility processes. A public endpoint, protocol check or installation link is not approval by those platforms.

Privacy: https://praetechnologies.online/mcp/privacy/
Terms: https://praetechnologies.online/mcp/terms/
