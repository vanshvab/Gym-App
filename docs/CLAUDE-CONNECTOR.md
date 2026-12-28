# Claude connector (worker/mcp.js)

People connect their own Claude (claude.ai, Desktop, mobile, Claude Code) to their OVERHUMAN account and ask Claude about their data. With a permission of its own, off by default, Claude can also add a program, food, water, weight or a finished workout (Ivan, 27 Dec: only what the person can do in the app, nothing more).

## For the person
1. In the app: Settings → Integrations → Claude → Connect Claude. It opens Claude's install link (`https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=OVERHUMAN&connectorUrl=…`), the dialog filled in; Claude Desktop / Code: add a custom connector with `https://overhuman.app/mcp` by hand.
2. Confirm in Claude (Claude always asks; an install link cannot skip it).
3. Connect → the app opens on "Claude asks for access to your account": what it sees, what it never sees, and the switch "Allow changes" → Allow → back in Claude.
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
| "Allow changes" of one connection, turned in the app | `POST /api/claude/write` |
| "Let it see my cycle", turned in the app | `POST /api/claude/cycle` |
| Changes that wait for the app, and its answer | `GET /api/claude/changes`, `POST /api/claude/changes` |
| The app's advice, left for Claude | `POST /api/claude/advice` |

Paths outside `/api` are in `run_worker_first` in wrangler.toml (both blocks).

The app's service worker leaves these addresses to the server (public/sw.js): it once answered `/oauth/authorize` itself and the person got a dark screen (27 Dec). A person who signs in through Google, Apple or the letter on the way is asked after it: the request id waits on the phone for its 10 minutes (ui/screen-claude.js claudeKept).

Reading tools (`readOnlyHint`): `get_overview`, `get_workouts`, `get_exercise_history` (Epley e1RM), `get_nutrition`, `get_body`, `get_recovery`, `get_programs`, `get_water`, `get_advice`, `find_exercises`, `get_changes`. They read the account's synced snapshot (`user_state`), skip tombstoned records, and never return friends, drafts, settings or the private store (not in the snapshot), nor anything that came through a connection (`via`, worker/own-data.js). Dates that are no day are refused; an answer over 200,000 characters is refused whole. 300 tool calls per connection per hour.

What an answer says about itself (27 Dec, `test/worker-mcp-oddities.test.js`): `get_recovery` and `get_overview` count the days and activities held back because a connection brought them (`held_back`, never their readings), so an empty range does not read as a stopped sync; the default range is N whole days of the person's own calendar in any time zone (UTC−12 to UTC+14); `get_changes` reads `undone` when the synced state holds the tombstone of the record a change made; every program exercise carries its rest and whether it is its own or Settings' (`rest_from`); a block carries the week it is in, counted by workouts as `mesoWeek` counts it (`block`); a workout names catalogue movements as the catalogue does and marks a block done for time `counted: false`; `get_advice` keeps the rows of a note's sheet (`items`: muscle, sets, landmark).

Changing tools (`destructiveHint`, worker/mcp-write.js): `create_program`, `log_food`, `log_water`, `log_weight`, `log_workout`. The server checks what Claude sent and never writes the state: the change waits in `mcp_changes` (30 at most, 30 days), `GET /api/pulse` tells the app, and public/js/data/claude-changes.js puts it in with the app's own functions. Record ids come from the change's id, so two phones cannot double it. The content is wiped when the app answers. The Claude screen lists the last 30 days with Undo. A program arrives switched off.

`terms` on a connection is the wording of the consent it was given under. 2 names sex, birth year, height, goal, exercise notes, programs, water, advice and changes; an older connection gets none of those until the person connects again. Raise it with every new kind of data. Only an account of 18 and over, by its date of birth, may connect, and it is asked again on every call.

`get_cycle` works only with `can_cycle`, a third answer on the consent screen, offered to who tracks a cycle and keeps it in the account. Off by default. Wellbeing and the pregnancy mark are never given.

Checked 27 Dec 2026 before the cycle was opened (Ivan: "if it does not go against the stores' rules and the law"); not a lawyer's opinion:
- App Store Review Guidelines 5.1.2(i): sharing personal data with third-party AI has to be disclosed and explicitly permitted first (https://developer.apple.com/app-store/review/guidelines/). The switch names Anthropic and what goes.
- The same, 5.1.3: health data goes to a third party only with permission and never for advertising. Anything read through HealthKit has to be looked at again before it reaches the connector.
- Google Play, User Data: health data is sensitive; disclosure inside the app and an affirmative action first (https://support.google.com/googleplay/android-developer/answer/10144311).
- Anthropic's Software Directory Policy: no ban on health data; only what the function needs, with a privacy policy (https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy).
- GDPR Art. 9(2)(a): explicit, separate, informed, as easy to take back as to give. Hence a switch of its own, off at first, that says what the dates can show.

Tokens are stored only as SHA-256. Tables: `mcp_clients` (not personal), `mcp_requests`, `mcp_grants`, `mcp_tokens`, `mcp_changes`, `mcp_advice` — erased with the account.

Tests: test/worker-mcp.test.js (the whole OAuth flow as Claude's documentation describes it, the tools, isolation between accounts, rotation, erase), test/claude-screen.test.js, test/claude-connect-sw.test.js (a browser that already has the app).

Not done yet: CIMD (Claude falls back to DCR, which works); a coach's or nutritionist's clients (those accounts do not exist yet: docs/team/specs/coach-accounts.md).
