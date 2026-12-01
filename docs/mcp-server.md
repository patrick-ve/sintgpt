# SintGPT MCP server

The public MCP server at `https://sintgpt.com/mcp` lets people ask for a SintGPT poem in ChatGPT, Claude and other assistants (1 Dec 2026, the owner's choice: reach, live before pakjesavond).

## What it does

- One tool, `write_sinterklaas_poem`. It writes **no** poem. It returns a link to the home page with the form filled in (`utils/formPrefill.ts`); SintGPT writes the poem there, with the site's own free limit and payment.
- Why no poem in the tool: assistants call from their own servers, so the free limit per IP cannot tell one user from another. A link keeps the free limit, the payment and the cost on the site.
- The fields sit after the `#` (`/#poem-form?name=…`), so they never reach the server or analytics. The page reads them once and sets the address back to `#poem-form`.
- The server stores nothing. Analytics: `MCP connect` and `MCP tool` (detail: `chatgpt`, `claude` or `other`; the tool event also has the poem settings and the coarse form use). Visits from the link have `utm_source=mcp` and `utm_medium=<assistant>`.

## Protocol

`server/routes/mcp.ts` (HTTP) and `server/utils/mcp.ts` (JSON-RPC, unit-tested in `tests/unit/mcp.test.ts`). Streamable HTTP with JSON answers, no sessions, no event stream.

- **Two eras on one endpoint.** Legacy (2024-11-05 to 2025-11-25): `initialize` first. Modern (2026-07-28): no handshake; every request has `params._meta["io.modelcontextprotocol/protocolVersion"]` and `clientCapabilities`, the headers `MCP-Protocol-Version`, `Mcp-Method` (and `Mcp-Name` for `tools/call`) repeat the body, the server answers `server/discover`, and results carry `resultType: "complete"` (lists also `ttlMs`, `cacheScope`). Claude's documentation names only legacy versions (Dec 2026).
- GET with `Accept: text/html` redirects to `/ai-assistent`; other GETs and DELETE get 405. Notifications get 202. CORS is open (`*`): the server changes nothing.
- Limit: `MCP_BURST`, 300 requests a minute per IP (keyed hash). Generous, because many users of one assistant share its server IPs. Bodies over 64 KB get 413.
- Test by hand: `npx @modelcontextprotocol/inspector` and connect to `https://sintgpt.com/mcp` (Streamable HTTP).

## Listings (the owner does these steps)

Facts checked on 1 Dec 2026.

### Official MCP Registry

`server.json` in the repo root. The namespace `com.sintgpt/*` needs proof that we own sintgpt.com. Use the DNS proof: it needs no deploy, and Cloudflare's bot rules cannot block it.

1. Install the tools: `brew install mcp-publisher openssl@3` (macOS's own LibreSSL has no Ed25519).
2. Make a key pair **outside the repo**. The private key is a secret: never put it in git or in the chat.
   ```sh
   mkdir -p ~/.config/sintgpt && cd ~/.config/sintgpt
   /opt/homebrew/opt/openssl@3/bin/openssl genpkey -algorithm Ed25519 -out mcp-registry-key.pem
   echo "v=MCPv1; k=ed25519; p=$(/opt/homebrew/opt/openssl@3/bin/openssl pkey -in mcp-registry-key.pem -pubout -outform DER | tail -c 32 | base64)"
   ```
3. In Cloudflare DNS for sintgpt.com, add a TXT record on `sintgpt.com` (name `@`) with the `v=MCPv1; …` line from step 2.
4. Log in and publish from the repo root:
   ```sh
   cd ~/Projects/private/sintgpt
   mcp-publisher login dns --domain sintgpt.com --private-key "$(/opt/homebrew/opt/openssl@3/bin/openssl pkey -in ~/.config/sintgpt/mcp-registry-key.pem -noout -text | sed -n '/priv:/,/pub:/p' | sed '1d;$d' | tr -d ' :\n')"
   mcp-publisher validate
   mcp-publisher publish
   ```
   Check the flags with `mcp-publisher login dns --help` if they changed. For a new version, raise `version` in `server.json` and publish again.

### Directories

- **Glama**: picks up servers from the official registry every hour. Nothing to do after the registry.
- **Smithery**: `npx smithery@latest mcp publish https://sintgpt.com/mcp -n <your-org>/sintgpt` (needs a Smithery account), or the web form at smithery.ai/new ("URL").
- **mcp.so**: web form at https://mcp.so/submit. On 1 Dec 2026 it showed only a paid listing ($39 once). The owner decides.
- **PulseMCP**: submissions are paused (since Sep 2026); it says it will take servers from the official registry when it reopens.
- **Claude's connector directory**: submit at https://claude.ai/directory/manage (needs a paid Claude plan). Every tool must have a `title` and `readOnlyHint` or `destructiveHint`; ours has both.

## How people add it

The page `/ai-assistent` (`pages/ai-assistent.vue`, texts in `assistant` in the locales) has the steps for Claude, ChatGPT and Claude Code. On 1 Dec 2026:

- Claude (all plans, free: 1 custom connector): Customize > Connectors > Add > "Add custom connector", URL, Authentication "No sign-in".
- ChatGPT: Plugins > + > "Add custom MCP server", "No authentication", "Create as a plugin". Full custom MCP only on Business, Enterprise and Edu; Pro only read/fetch. ChatGPT respects `readOnlyHint`.
- Claude Code: `claude mcp add --transport http sintgpt https://sintgpt.com/mcp`.

Change the page, and the blog post `/blog/sinterklaasgedicht-chatgpt-claude` (same steps, written by hand), when these menus or plans change.
