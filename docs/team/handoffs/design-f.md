# Handoff 🎨F — Friends, Chats and invites (13 Dec, late)

## State
| # | Item (Ivan, 13 Dec) | Commit | Where |
|---|---|---|---|
| 0 | Crew screen on keys and tokens (rule 0 / 12) | d1a1085 | in merge-queue ticket #60 |
| 1 | Clean is the only look; Warm, Pattern and the switch removed | 4250af5 | ticket #60 (Warm ticket #54 was cancelled, never landed) |
| 2 | Chats list like a messenger: search field → full-screen search, strip of faces (+ Add first, online dot), rows with Intl time and unread; a generated nickname is shown as a name (Masha), never the raw id | b4b1651 | local, ships after #60 |
| 3 | Add a friend page (exact-nickname lookup) + personal invite link (share / copy / QR / new link) + accepting a link (?inv=) with attribution | ef1d534 | local, ships after #60 |

`worker/invite.js`, its four route entries in `worker/index.js` and the three tables in `schema.sql` are 🛡's files: written by 🎨F on the coordinator's brief, **for 🛡 review** (rule 2 order, per-person limits, the same 404 for unknown / own / revoked / blocked links).

## Decisions
- Lookup answers an exact nickname only: no list of people, no partial search, never an email.
- Accepting an invite link makes both people friends at once (the inviter already said yes by sending the link), after one confirmation from the invitee.
- Attribution (`invite_attr`: invited_by, token, at) is written once, for an account at most 30 days old (`ATTR_NEW_DAYS`), and never changed. Referral rewards will read it.
- The pending invite token is kept in `ST.settings.invTok` through `save()` (it survives a Google sign-in reload). It syncs to the person's own other devices; it is cleared with `''`.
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

## Server spec still owed to 📸 (from the concept)
- GET `messages` returns `read_at` on one's own messages.
- POST `messages` takes `reply_to`; GET returns `reply`.
- `friends` returns `bio` (after legal review).
- `messages?with=` returns `with.ava`.
- VoiceOver gets a «Reply» action on each bubble.

## Tests to keep green
crew-look, crew-invite, worker-invite, friends-long-names, state-persists (chat background row).
