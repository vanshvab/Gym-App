# P0 (just shipped feature): invite link does not add a friend (Ivan, 14 Dec 08:41)

Owner: 🎨F (13815c89) — wave 2, but this is a defect in its shipped invite (45059d97). Fix now.

## What happened
Ivan sent https://overhuman.app/?add=vanshvab in Telegram and opened it (Telegram's in-app browser, iPhone). The app showed onboarding "No program chosen / Where to start" — no word about the invite, no sign-in prompt, no friend request. "It should have added me as a friend."

## Root cause (coordinator read of main, public/js/ui/screen-crew.js:226-245)
- `inviteFromUrl()` strips `?add=` from the URL at once and keeps the handle only in the in-memory variable `ADDWANT`. `inviteFlush()` acts only when `CL().token && CL().user` exist.
- In a browser without a session (Telegram in-app browser has its own storage; a new user has no account) the handle waits in memory; the sign-in round trip (email code / Google OAuth redirect) reloads the page → `ADDWANT` is lost and the URL no longer has `?add=`. Rule 8 violation (state only in memory).
- Nothing on screen tells the person they were invited; onboarding takes over.

## Required fix
1. Persist the pending invite (handle + when) in the shared state layer/storage until it is used or 7 days pass; survive reload and the OAuth/email round trip.
2. Invite landing first, before onboarding: avatar/name of @vanshvab (public fields only) + "Ivan invited you to OVERHUMAN" + primary "Sign in / Create account" (or "Add @vanshvab" when signed in). After sign-in → send the request automatically (or show the add sheet prefilled) → toast "Request sent" / "You are now friends".
3. In-app browsers (Telegram, Instagram, Facebook): detect and show a one-line hint "Open in Safari to use your account" with a copy/open button; the invite still works after signing in there.
4. Own link → "This is your own link" (exists).
5. Personal invite links from crew-look.js (clInvFlush) follow the same persistence.
6. Tests (Playwright, iPhone 13): open /?add=<handle> logged out → landing shown → sign in (real flow with test account) → reload in between → request exists for the right pair; already-friends; own link; invalid handle; blocked user; en/uk; rule 16 shots to Ivan.
