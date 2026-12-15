# Body, photos, friends — handoff

## State (15 Dec)

- A notice of a new message, tapped, opens that person's thread (Ivan, 15 Dec, P0: «якщо вилітає сповіщення, я
  натисну на нього, я відразу в чаті з людиною»). Branch `claude/notif-open-chat`.
  - System push: `public/sw.js` `noticeOpen(url)` tells an open window first and focuses it after (a refused
    `focus()` used to stop the message, so the app came forward and stayed where it was). No window: `openWindow`;
    if that fails the tap is kept a minute and a page that starts asks for it (`{notice:'ask'}`).
  - The banner inside the app (no push permission): the whole banner opens the thread (`toast` `action.whole`).
  - Back: a thread opened from a notice while the app was somewhere sits over that place (`openChat(h, true)`),
    Back returns there; a cold start (`?open=chat:<h>`, a kept tap, or a message reaching a page just started and not
    touched) opens over the chat list. `chatGone()` closes `CHAT` once no thread is on the stack.
  - Unread: the server marks the thread read on open; the pulse after takes the badge down.
  - Test: `test/notice-opens-chat.test.js` (real service worker, real Worker over the real schema).

## Open

- Group chats do not exist on the server (only 1:1 `messages`); a group thread id in the payload waits for them.
- Needs a real iPhone (home-screen app): tap with the app closed, in the background and open.
