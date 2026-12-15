# Body, photos, friends — handoff

## State (15 Dec)

- The Feed like Hevy (Ivan, 15 Dec: «Ці ок»): the post card (who and when, ⋯, title with a records chip, Time / Volume /
  Sets with each name over its figure, the first 3 movements as mannequin rows, "N more", likes and comments in words,
  icon actions), the «Знайди атлетів» strip and screen (`viewAthletes`, route `athletes`), and the choice «Хто бачить
  твої тренування» (`ST.settings.feedVis={v,at,teen}`, SYNC_DECISIONS; asked once on the first Feed visit, then
  Settings → Privacy `#p_vis`). Server: `worker/social.js` (`follows`, `social_prefs`), the feed and likes/comments
  through `canSeeWorkouts`. Under 18 (Ivan, 15 Dec, «Це ок», as on Instagram): friends of friends list them as usual,
  Active athletes only once they turn «Показувати мене серед активних атлетів» on, the same-city list never; every
  follow of a non-adult waits for approval. Tests: `test/feed-hevy.test.js`, `test/worker-social.test.js`.
- Decided without Ivan's word (in the PR): an account with no age on record counts as not adult; an unanswered
  account is closed and never listed; unfollow on tap, no confirm; the card's message icon stands where Hevy has
  share (none existed); the stim column stays as a 4th; athlete search is the exact nickname, as friends.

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

- Next (approved 15 Dec): the post DETAIL screen (mockup `scratchpad/postmock/`), and messaging only after follow +
  approval («має бути підписка, потім апрув, потім чат»), each its own PR.

- Group chats do not exist on the server (only 1:1 `messages`); a group thread id in the payload waits for them.
- Needs a real iPhone (home-screen app): tap with the app closed, in the background and open.
