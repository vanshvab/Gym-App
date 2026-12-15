# Handoff 🎨F — Friends, Chats and invites (14 Dec, 19:20 — chat stopped; work moves to Claude Code)

## State
| # | Item (Ivan, 13 Dec) | Commit | Where |
|---|---|---|---|
| 0 | Crew screen on keys and tokens (rule 0 / 12) | d1a1085 | main |
| 1 | Clean is the only look; Warm, Pattern and the switch removed | 3dc6fb3 | main |
| 2 | Chats list like a messenger: search field → full-screen search, strip of faces (+ Add first, online dot), rows with Intl time and unread; a generated nickname is shown as a name (Masha), never the raw id | adaad84 | main |
| 3 | Add a friend page (exact-nickname lookup) + personal invite link (share / copy / QR / new link) + accepting a link (?inv=) with attribution | 45059d9, 59c6558 | main |
| 3c | P0 14 Dec: an invite link opened with no account (Telegram) was forgotten. Now the invitation is the first screen and survives reloads and sign-in | a94c3c4 | main |
| 3f | P1 14 Dec: "Share your link" gave `/?add=<nickname>` (a request the inviter had to accept); now the personal `/?inv=<token>` link, friends at once. `?add=` stays request-only. Note under the button reworded (en/uk) | this PR | test/share-link-befriends.test.js |

## OPEN PICKS for Ivan (nothing of these is in main)
1. **Chat fixes 1–5** — draft PR **#26**, branch `draft/chat-fixes-1-5` (commits 14487c2 items 1–4, 92b49a6 item 5 motion).
   - 1: the composer stands on the bottom edge; there was an empty band because `.chatv` took `visualViewport.height`.
   - 2–3: a held message opens a sheet with Reply / Copy / Edit (15 min) / Delete; swipe still replies; tapping a quote jumps to the message; edited messages show "edited".
   - 4: a tapped notification opens the chat — `sw.js` keeps the target in the `oh-open` cache and the page picks it up, cold or warm.
   - 5: motion.
   - Server: `worker/messages.js` (`reply_to`, `edited_at`, `deleted_at`, `read_at` shown to the sender only). This also covers the "server spec owed to 📸" below.
   - Tests: chat-actions 48, worker-messages 17.
   - Pictures on that branch: `docs/qa/pictures-2026-12-14/Chat-actions-{dark-en,light-uk}.jpg` and `Chat-motion-{dark-en,light-uk}.jpg`.
   - **After Ivan's yes:** drop the pictures commit (5e882c0), then run `scripts/ship-pr.sh` on that branch.
2. **Share previews, directions A–D** (step 1 of `claude/tasks/share-link-preview-spec.md`; inventory and notes in project doc `claude/tasks/share-inventory-variants.md`).
   - Boards on the same branch: `docs/qa/pictures-2026-12-14/Share-{A,B,C,D}-{dark-en,light-uk}.jpg`.
   - The generator (HTML card plus Playwright) is in `/home/claude/qa/share` on the old session machine only.
   - Recommendation: B for invite previews, C for workout / PR / week, D if one look must cover all, A as the fallback.
   - Step 2 waits for his pick.

`worker/invite.js`, its four route entries in `worker/index.js` and the three tables in `schema.sql` are 🛡's files: written by 🎨F on the coordinator's brief, **for 🛡 review** (rule 2 order, per-person limits, the same 404 for unknown / own / revoked / blocked links).

## Decisions
- Lookup answers an exact nickname only: no list of people, no partial search, never an email.
- Accepting an invite link makes both people friends at once (the inviter already said yes by sending the link), after one confirmation from the invitee.
- Attribution (`invite_attr`: invited_by, token, at) is written once, for an account at most 30 days old (`ATTR_NEW_DAYS`), and never changed. Referral rewards will read it.
- A pending invite (`?add=<nickname>` or `?inv=<token>`) is `ST.invite = {k, v, at, go}`, written through `save()`, kept 7 days, NOT synced (`SYNC_SKIP`, and `syncApply` keeps it when the account's copy comes down). It replaces the old in-memory `ADDWANT` and `ST.settings.invTok` (moved over once).
- While it waits, `viewInvite()` (ui/crew-look.js) is the first screen, before the first run and any screen put back; no app bar, no tab bar. Signed out: "Create account or sign in" sets `go`, and after sign-in the request (or the accept) is sent by itself. Signed in: one tap, "Add @nickname" / "Become friends". Then the first run, then the rest.
- For `?add=` the landing names the nickname from the link only (no server call), so nobody can look up names by guessing nicknames. For `?inv=`, `GET invite/who` (public, 30 per 15 min per network) answers the name behind a LIVE token only.
- Inside Telegram / Instagram / Facebook browsers the landing says to open the link in Safari or Chrome, with Copy link (iOS cannot be made to open Safari).
- QR: qrcode-generator 2.0.4 (MIT), vendored, loaded only when the invite sheet opens.

## Open (in order)
4. **Connect contacts.**
   - Android Contact Picker; identifiers hashed on the device with a per-request pepper.
   - Raw contacts are never sent or stored.
   - iOS gets one honest line and Invite instead.
   - New route under rule 2 order, reviewed by 🛡.
4b. **Referral ledger: free Pro days.**
   - Table `referral_rewards`: who, invite_attr link, `reward_type` (`premium_days` | `revenue_share`), amount/rate, `source_payment_id`, status (pending / qualified / used / revoked), `earned_at`.
   - `revenue_share`: at most one per invited user, tied to their FIRST payment; a refund or chargeback revokes it.
   - Qualified only after N active days. Anti-abuse: one device / email, no self-invites.
   - The days per invite and N go in `[vars]` of BOTH wrangler envs. **Values to come from Ivan via the coordinator.**
   - Copy: "You have X free Pro days — they start when Pro launches". No launch date promised.
   - Only the free-days path now; no payouts (they need a payment provider plus tax and legal review).
5. **Share my profile.** A public link plus a share card. The person chooses what is shown (name, avatar, streak, PRs, programme); never health, body or cycle data; off by default; revocable.
6. **Group chats.**
   - Tables: `groups`, `group_members` (with a role), `group_id` on messages.
   - Every route checks membership (a non-member gets 404).
   - Max members in `[vars]` of both envs.
   - Admin and owner rules; mute; report and block.
   - Push respects mute.

## Server spec once owed to 📸 (from the concept) — read_at and reply are done in draft PR #26
- GET `messages` returns `read_at` on one's own messages.
- POST `messages` takes `reply_to`; GET returns `reply`.
- `friends` returns `bio` (after legal review).
- `messages?with=` returns `with.ava`.
- VoiceOver gets a «Reply» action on each bubble.

## Tests to keep green
crew-look, crew-invite, worker-invite, friends-long-names, state-persists (chat background row).
