# Friends: Clean look only + Chats screen like the reference + connect contacts / invite (Ivan, 13 Dec 21:31–21:39)

Owner: 🎨F (13815c89). Its dropped ticket "Crew look B (Warm) is the beta default" (dropped 20:21 on index.html conflict) must CHANGE.

## 1. Clean only (21:31, circled "Clean" on live): "Цей лишити інше все прибрати"
Replaces the earlier Warm pick. Clean is the only Crew look; remove Warm and Pattern code, assets, strings and the "Now · Clean · Warm · Pattern" switcher row (it is also broken: selected pill overlaps "Clean", "Pattern" clipped). Dead code removed, not hidden.

## 2. Chats list like Ivan's reference (21:39, screenshot of a messenger: "Let's Stay Connected")
Structure to take (in Clean style, kit tokens, our type and colours — not a copy of the reference's gradient/branding):
- Top: search field (tapping opens the full-screen search page — rule 9/11, never inline results in a sheet), compact.
- Horizontal avatar row: first item "+ Add", then recent/active friends (photo or initials, name under, online dot when active now); scrolls sideways, cut-off last avatar signals more.
- Chat rows: avatar 48–56 px with online dot, name (bold), last message one line with ellipsis, time on the right ("Just now", "3:24 pm", "Yesterday", "Sep 12" via Intl), unread count badge; tap opens the chat.
- (Line withheld from the public mirror: a real person's private message and account id. Full text in the claude.ai project.)
- Empty state: "No chats yet" + Invite button.

## 3. Connect contacts + invite (21:39): "Також треба кнопка, підключити контакти та запросити когось сюди"
- "+ Add" opens a full-screen page: search by name/username, "Connect contacts", "Invite".
- Invite: personal invite link (one per user, revocable) shared via the native share sheet (Web Share API), with copy-link fallback and a QR code for in-person; accepting the link after sign-up makes both friends (with confirmation).
- Connect contacts — honest platform limits for a PWA:
  - Android Chrome: Contact Picker API — she/he picks contacts manually; only the chosen emails/phones are used.
  - iOS Safari/PWA: no contact access for web apps → button explains it in one line and offers Invite / search instead (no fake button).
  - Matching privacy: chosen identifiers are hashed on the device (salted SHA-256 with a server-provided pepper per request) and matched server-side; raw contacts never stored or sent; non-members are not stored; result = "N friends already here" + "invite the rest".
  - Server: new /api route follows rule 2 order (auth → limit → validation), rate-limited, D1 table in schema.sql idempotent if needed (both DBs).
- Privacy settings: "Let people find me by email" (default on/off decided with 🛡 — propose off by default), block/report from the friend page.

## 4. Order and tests
1) Clean only + switcher removed (resubmit after the queue fix lands). 2) Chats list layout + display-name fix. 3) Add page with Invite (link + share + QR). 4) Connect contacts (Android picker + hashing; iOS explanation) with 🛡 review of the endpoint.
Tests: switcher not rendered; chat rows show display names (regression for the raw id); invite link accept flow end-to-end in Playwright; contact matching never sends raw identifiers (assert request body); layout lint SE/13/Pro Max, dark/light, en/uk; rule 16 screenshots.
