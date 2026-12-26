# Claude connector (worker/mcp.js)

People connect their own Claude (claude.ai, Desktop, mobile, Claude Code) to their OVERHUMAN account and ask Claude about their data. Read only.

## For the person
1. In the app: Settings → Integrations → Claude → Connect Claude. It opens Claude's install link (`https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OVERHUMAN&connectorUrl=…`), the dialog filled in; Claude Desktop / Code: add a custom connector with `https://overhuman.app/mcp` by hand.
2. Confirm in Claude (Claude always asks; an install link cannot skip it).
3. Connect → the app opens on "Claude asks to read your account" → Allow → back in Claude.
4. Withdraw: Settings → Integrations → Claude → Disconnect in the app, or remove the connector in Claude.

Nothing to configure on the server: no secrets, no keys.

## How it works
| Step | Endpoint |
|---|---|
| No token → `401` with `WWW-Authenticate: Bearer resource_metadata=…` | `POST /mcp` |
| Protected resource metadata (RFC 9728) | `/.well-known/oauth-protected-resource` and `…/mcp` |
| Authorization server metadata (RFC 8414), issuer `https://overhuman.app` | `/.well-known/oauth-authorization-server` |
| Dynamic client registration (RFC 7591), public clients, https or loopback redirects | `POST /oauth/register` |
| Authorize: PKCE S256 required; the request is kept 10 min and the browser goes to `/?claude=<id>` | `GET /oauth/authorize` |
| The app: what is asked, allow / refuse (signed in) | `GET /api/claude/request`, `POST /api/claude/decide` |
| Code (60 s, once) → access token (1 h) + refresh token (60 days, rotated; a replayed one revokes the connection) | `POST /oauth/token` (form) |
| Revocation (RFC 7009) | `POST /oauth/revoke` |
| The app's list and Disconnect | `GET /api/claude/grants`, `POST /api/claude/revoke` |

Paths outside `/api` are in `run_worker_first` in wrangler.toml (both blocks).

The app's service worker leaves these addresses to the server (public/sw.js): it once answered `/oauth/authorize` itself and the person got a dark screen (27 Dec). A person who signs in through Google, Apple or the letter on the way is asked after it: the request id waits on the phone for its 10 minutes (ui/screen-claude.js claudeKept).

Tools (all `readOnlyHint`): `get_overview`, `get_workouts`, `get_exercise_history` (Epley e1RM), `get_nutrition`, `get_body`, `get_recovery`. They read the account's synced snapshot (`user_state`), skip tombstoned records, and never return friends, drafts, settings or the private store (not in the snapshot). 300 tool calls per connection per hour.

Tokens are stored only as SHA-256. Tables: `mcp_clients` (not personal), `mcp_requests`, `mcp_grants`, `mcp_tokens` — erased with the account.

Tests: test/worker-mcp.test.js (the whole OAuth flow as Claude's documentation describes it, the tools, isolation between accounts, rotation, erase), test/claude-screen.test.js, test/claude-connect-sw.test.js (a browser that already has the app).

Not done yet: CIMD (Claude falls back to DCR, which works); write tools.
