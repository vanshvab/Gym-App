# Handoff 🎨F — Friends, Chats and invites (14 Dec)

The source of truth is the repo: `docs/team/handoffs/design-f.md`. This page is a short mirror of it.

**Status:** wave 2 is paused. Groups, the referral ledger and share-profile wait until the coordinator wakes this chat.

## In main
| Item | Hashes |
|---|---|
| Crew screen on t() keys and kit tokens (Cyrillic literals 102 → 0) | d1a1085 |
| Clean is the only look (Ivan, 13 Dec 21:31) | 3dc6fb3 |
| (2) Chats list like a messenger | adaad84 |
| (3a) Add page, personal invite link with QR, accept | 45059d9 |
| Invite tables erased with the account (GDPR Art. 17) | 59c6558 |
| **P0 14 Dec: invite link opened with no account** (`claude/qa/bug-2026-12-14-invite-link.md`) | **a94c3c4**, live on overhuman.app |

## P0 fix (a94c3c4)
**Storage:**
- The pending invite (`?add=` or `?inv=`) is kept in `ST.invite` through `save()` for 7 days.
- It survives a reload and the email or Google sign-in.
- It is not synced. `syncApply` keeps it when the account's copy comes down from the server; the test caught a real wipe there.

**The invitation screen:**
- It is the first screen, before the first run, with no app bar and no tab bar.
- Signed out, it shows "Create account or sign in". After sign-in, the request or the accept is sent automatically.
- Signed in, one tap: "Add @nickname".
- Own link, an ended link, a blocked person and "already friends" are each said once and send nothing.
- Inside the Telegram, Instagram or Facebook browser, a line says to open the link in Safari or Chrome, with a Copy link button.

**Server:** a public `GET invite/who`, limited to 30 calls per 15 minutes per network. It returns the name behind a live token only. For `?add=` the name shown comes from the link itself, so names cannot be looked up by guessing nicknames.

**Tests:**
- `test/invite-landing.test.js`: 30/30. It runs on the real Worker with a real email code, in en and uk, and reloads mid sign-in. Mutation checks are red.
- Full suite: 347/347.

**Shots:** 60 screens, 0 findings. Sheets for Ivan: `Invite-landing-dark-en.jpg` and `Invite-landing-light-uk.jpg`.

**For 🛡 review:** the new public route `invite/who` (also added to the public list in `worker-routes-table`) and the `RATE.invite` bucket.

## Next (when woken)
1. **(3b) Connect contacts.** Needs 🛡.
2. **(4) Referral ledger.** Waiting for Ivan's numbers: days per invite and N active days.
3. **(5) Share my profile.**
4. **(6) Group chats.**
