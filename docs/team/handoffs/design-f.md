# Handoff 🎨F — Friends, Chats and invites (14 Dec)

## State
| # | Item (Ivan, 13 Dec) | Commit | Where |
|---|---|---|---|
| 0 | Crew screen on keys and tokens (rule 0 / 12) | d1a1085 | main |
| 1 | Clean is the only look; Warm, Pattern and the switch removed | 3dc6fb3 | main |
| 2 | Chats list like a messenger: search field → full-screen search, strip of faces (+ Add first, online dot), rows with Intl time and unread; a generated nickname is shown as a name (Masha), never the raw id | adaad84 | main |
| 3 | Add a friend page (exact-nickname lookup) + personal invite link (share / copy / QR / new link) + accepting a link (?inv=) with attribution | 45059d9, 59c6558 | main |
| 3c | P0 14 Dec: an invite link opened with no account (Telegram) was forgotten. Now the invitation is the first screen and survives reloads and sign-in | a94c3c4 | test/invite-landing.test.js |
| 3d | P1 14 Dec, the live 1:1 chat: composer on the bottom edge (no band), reply / edit / delete / copy from a held message, a tapped notification lands in the chat cold and warm | 1620990 (local, waits for Ivan's OK on the pictures) | test/chat-actions.test.js, test/worker-messages.test.js |
| 3e | Item 5, motion: arriving / own message, swipe arrow + spring, press, menu pop, reply bar, delete fade; reduce-motion off. Fixed: the swipe borrowed the toggle switch's class `.sw` and shrank the bubble to a 51 px pill | local, same wait | test/chat-actions.test.js |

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

## Chat (P1, 14 Dec)
- Messages live in `worker/messages.js` (moved out of index.js): `reply_to` (same thread only), `edited_at` (own, within `EDIT_WINDOW` = 15 min), `deleted_at` (own; words wiped, row kept so a reply to it says "deleted"; left out of every list and of the unread count). `read_at` goes to the sender only. Errors are `msg.*` codes. Older DBs get the columns on first use (`msgTables`).
- The client: a message held 450 ms (or a right click / contextmenu) opens one sheet — Reply, Copy, and for one's own Edit (15 min) and Delete (asks in the same sheet). Swipe right still replies. The quote is a button that scrolls to the original and lights it up. The visit-only `CLREPLIES` workaround is gone.
- The composer: `.chatv` is `top:0; bottom:0` and `chatFit()` sets an explicit top/height only while the keyboard is up. Before, it always took `visualViewport.height`, which an iPhone home-screen app can report short of the screen: that was the empty band. Composer padding is `max(8px, safe-area)`.
- A tapped notification: `sw.js` writes the target to the `oh-open` cache before focusing (focus may throw on iOS) or opening a window; `pulse-ui.js openPending()` takes it at start, on `visibilitychange` and on the worker's message, once, if under 10 min old.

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

## Server spec still owed to 📸 (from the concept)
- GET `messages` returns `read_at` on one's own messages.
- POST `messages` takes `reply_to`; GET returns `reply`.
- `friends` returns `bio` (after legal review).
- `messages?with=` returns `with.ava`.
- VoiceOver gets a «Reply» action on each bubble.

## Tests to keep green
crew-look, crew-invite, worker-invite, friends-long-names, state-persists (chat background row).
