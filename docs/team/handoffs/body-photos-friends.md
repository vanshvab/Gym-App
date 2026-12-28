# Body, photos, friends — handoff

## State (27 Dec): reply, edit and delete a message

- Ivan, 27 Dec, of «на повідомлення можна лише поставити реакцію. Додати відповідь, редагування й видалення?»: «Виправляй все,
  що виглядає на ок, а працює на ок». Old draft #26 (14 Dec) was not reused as such: its look predates the no-ovals rule.
- Hold a message (or tap twice): the emoji bar over it, as before, and now a menu under it (`clActs`, `ui/crew-look.js`):
  Reply, Copy; one's own message also Edit and Delete, for one hour after sending (`CL_EDIT` = `EDIT_WINDOW`; Ivan, 27 Dec:
  «видалятися лише для всіх … одну годину … Після однієї години все лишається»). Delete asks first and is for both sides only.
  Edit puts the words in the field with an «Editing» bar and a tick; Cancel puts back what was being typed.
- Server: `worker/messages.js` (rules) + routes in `worker/index.js` (`messages/edit`, `messages/delete`, `reply_to` on POST).
  Deleted = `body ''` + `deleted_at`, left out of the thread, the list, unread, the badge, reports and reactions; its pack
  and reactions go with it; a report filed before keeps its copy. Tests: `test/worker-messages.test.js`, `test/chat-actions.test.js`.
- Decided without Ivan's word: a deleted message leaves no "deleted" stub in the thread (only a
  quote of it says so); the words are wiped on the server (no copy kept for moderation unless already reported).

## State (27 Dec): what others see in one's profile

- Ivan's words and the rules are in `docs/ground-rules.md` §5. Screen: `ui/screen-profvis.js`; the profile a friend, a follower
  or a stranger opens: `ui/profile-view.js`; choice and what is sent: `domain/profile-vis.js`, `data/profile-push.js`; the server
  cuts what is hidden on every route: `worker/profile.js`. Tests: `test/worker-profile.test.js`, `test/profile-vis.test.js`.
- A new thing shown to others takes a key in `PV_KEYS`, an eye on the screen and a row in both tests.
- Open: the coach's tab comes with coach accounts (`docs/team/specs/coach-accounts.md`); the app asks at the first contact.

## State (23 Dec): Friends on More is a strip of cards

- Ivan, 23 Dec, of three pictures: «Мені подобається варіант 1. Але його треба покращити… якщо там дівчина, повинен бути
  жіночий силует… я повинен мати змогу відразу написати комусь звідси… Або перейти на профіль людини.»
- `ui/more-friends.js`: one card per friend (`frOne`), latest workout first. Face → profile, workout and mannequin → the
  post, «Message» → the chat. The heart likes the workout, «⋯» (`frMore`) compares lifts, saves the
  workout as a programme, opens the profile (Ivan, 23 Dec: «3 + лайк»). No workout in the feed: a narrow card. Requests stand above the strip.
- The mannequin's sex travels as `payload.fig` with a shared workout (`toPayload`), and `GET feed` / `GET workout` give
  it to a friend only. When it changes, the five newest shared workouts go once more (`cloudFig`). Until a friend's app
  is updated their workout stands on the reader's own mannequin. In privacy.html.

## State (22 Dec): the "⋯" of a post

- Ivan, 22 Dec: «Ти повинен заблокувати користувача, коли ти переходиш на нього, не з поста. Пост ти можеш або
  приховати, або не показувати і вибрати чому… why am I seeing this, not interested, report.»
- A post's sheet is `safPost()` in `ui/screen-crew.js`: Save as my program, Compare lifts, Open profile; Why am I seeing
  this, Mute their posts, Not interested, Report last. No Block there. The face and name on a post are a button to the
  profile, where "⋯" has Mute, Report, Block and Unfriend or Unfollow; this also works for someone only followed
  (`viewFriend` with `follow:true`).
- Server: `feed_hides` (`worker/safety.js`, routes `feed/hide` and `feed/mute`): one person's own hidden posts and muted
  people, taken out of `GET feed` by `feedShownSql`. It goes with the post, with a block and with either account.
- Reasons: `MOD_LIST_POST` for a post (his nine; "I just don't like it" only hides), `MOD_LIST` for a person, a comment
  and a message. A new code goes into the union `MOD_REASONS` and needs its `crew.why.*` and `crew.whyd.*`.
- Tests: `test/post-menu.test.js`; lint sheets `sheet:post …`, `sheet:friend menu`, `sheet:followed menu`.

Open:
- A post has no link of its own, so the sheet offers no "Copy link" and no share.

## State (22 Dec): one figure in the whole app

- Ivan, 22 Dec: «Нові фігури так, вони дуже подобаються»; the filter close-ups: «саме то, що я очікував»; the week, the
  legs filter, Progress and Injuries: «Да, окей, дуже гарно… Погоджено, молодець»; the profile: «Крутий - Новий манекен
  збоку: для фото прогресу і підказки в камері»; everywhere: «Старого ніде не має бути. Все повинно заміститися новим».
- `public/js/ui/body-figure.js` (what draws it), `public/js/data/body-figure.js` (where each piece lies, written with the
  pictures), `public/img/body/{thumb,map,part,sore,front,back,small,side}-{man,woman}-{dark,light}-2.webp`. A changed
  picture takes a new number in its name (`BPL_VER`): the service worker keeps `/img/body/` for good.
- Until a file has loaded its place waits: a silhouette (map, first run, poses) or a shimmering tile, of the same size;
  still when the file cannot be had, asked for again when the phone is online (`bplStill`, `bplMissed`). The drawing of
  before 22 Dec is on no screen; `data/body-male.js` and `body-female.js` stay for which side a muscle is on.
- Offline: after the first look `bplKeep` fetches the person's own figure, both themes, and `sw.js` holds the pictures in
  a store of their own (`overhuman-pics`) that a new version does not empty.
- The light on a lit muscle (Ivan, 22 Dec: «світло на м'язах… не природнє, не є таким, як всюди в інших місцях апки»):
  its lightness is the graphite's own, its colour the violet of the cardio mannequins (`img/eq/cardio`), no white, no glow.
  The bands of the week are shares of that one picture, so there is no `week-*` sheet any more.
- Light sheets for a screen that opens first: `bplBody(side, w, sex, cls, 'lite')` (one side, crown to below the hips,
  1.5 px per unit; about 100 KB) and `'small'` (both whole bodies, 0.6: the poses, the first run's two figures). The svg
  that comes after its silhouette has the class `bplin`. The source plates are about one pixel to a unit.
- Rules from Ivan's words: clothes are never coloured (glutes are lit on the skin beside the brief); no flat paint, every
  shade is the figure's own picture; helper-only is clearly weaker than own sets.
- Never half a body (Ivan's iPhone, 22 Dec 17:23: everything above the knee missing, there after 5-10 s): a piece is an
  `<image>` in an svg of its own, not a `<pattern>` fill, and the figure stands only when its sheets are decoded. The cut
  was reproduced in WebKitGTK 2.52, not on iOS. The map's two sheets also come as `.avif` (`BPL_AVIF`, about 57 % of the
  webp and nearer the drawing; the webp stands for Safari before 16). `bplKeep` fetches the person's sheets two seconds
  after start and gives the line up to a waiting screen; `overhuman-pics` (sw.js) keeps them across deploys.
- Tests: `test/body-figure.test.js` (every muscle on both figures, the shades measured on rendered pictures),
  `test/old-figure-gone.test.js` (every screen and sheet, his and hers; no pictures → a quiet place, then nothing moves).

Open:
- The goal pictures (`public/img/goal`) are another rendering of the mannequin, approved on their own.
- The layered sources the pictures were cut from are not in the repository.

## State (21 Dec): «Body composition» (Склад тіла), version 3

- Ivan, 21 Dec: «мені візуально подобається варіант Б, смуги діапазонів… Що змінилося?… професійніше», then version 3
  of `nut-ideas/v2/3a-sklad-tila.jpg` and the states of `3b-sklad-tila-stany.jpg`; his additions (~10:04–10:07):
  a trend line, tips against measuring error behind a tap, an encouraging line only when a band backs it, when a
  change would show, the check-in on a cut with the weight standing (why / two weeks of each choice / wait a week),
  and (i) growing with the card. Spec: `docs/redesign/nutrition-ideas-2026-12-21.md` § 3.
- Domain, `public/js/domain/bodyfat.js`: `bfRecomp(o)` (window `rcWindow`, lines `rcLine`, the Navy slope
  `rcNavyGrad` / `rcBfSd`, strength `rcStrength`, R6 `rcIsRecomp`, the forecast of "visible" `rcNext`), plus
  `rcAhead` (two weeks of a choice from the energy model as it is) and `rcStallCause` (carbs jump / sleep).
  Constants `RC_*` → `docs/science/sources.md` S171–S174. `RC_SIGNALS` maps every signal to its (i) line.
- UI, `public/js/ui/screen-bfai.js`: `bodyRecomp()` (card), `rcPerSheet()` (period, `viewOf('recomp.per')`),
  `rcInfo()` («How I calculate»), `rcTips()`, `rcCheckBlock(c)` (the check-in block). One line each in
  `ui/screen-body.js` (foodui) and `ui/screen-health.js` (health) to draw the card under Body fat; the check-in
  sheet (`ui/screen-checkin.js`, ours) draws the block and its three choices replace «Прийняти цілі / Лишити як є»
  in that state only. `domain/nutrition.js` and the energy model are not touched.
- Tests: `test/recomp.test.js` (real Hevy workouts + measurements, Ivan's tape → «ще не видно», every number by hand,
  each checked by putting the defect back), a row in `test/state-persists.test.js` for the period.

## Open (21 Dec)

- The check-in block lives in the check-in SHEET; the mock drew it on the Food diary's check-in card
  (`ui/screen-food.js`, foodui). Moving it there is a foodui ticket.
- Salt is not named as a cause: the food log carries no sodium for most entries. Carbohydrate and sleep are; the
  cycle's water days are named for women.
- The weekly report line «склад тіла» and the AI coach context (rule E d) are not wired; the coach gets nothing new,
  so privacy.html is unchanged.
- The verdict state («Схоже на рекомпозицію») has no window in the owner's real history; it is tested band by band.

## State (15 Dec)

- The Feed like Hevy (Ivan, 15 Dec: «Ці ок»): the post card (who and when, ⋯, title with a records chip, Time / Volume /
  Sets with each name over its figure, the first 3 movements as mannequin rows, "N more", likes and comments in words,
  icon actions), the «Знайди атлетів» strip and screen (`viewAthletes`, route `athletes`), and the choice «Хто бачить
  твої тренування» (`ST.settings.feedVis={v,at,teen}`, SYNC_DECISIONS; asked once on the first Feed visit, then
  Settings → Privacy `#p_vis`). Server: `worker/social.js` (`follows`, `social_prefs`), the feed and likes/comments
  through `canSeeWorkouts`. Under 18 (Ivan, 15 Dec, «Це ок», as on Instagram): friends of friends list them as usual,
  Active athletes only once they turn «Показувати мене серед активних атлетів» on, the same-city list never; every
  follow of a non-adult waits for approval. Tests: `test/feed-hevy.test.js`, `test/worker-social.test.js`. Merged: #157, d422e467.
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

- Reports (Ivan, 15 Dec: «Мають бути репорти на людей. Якщо вони щось продають чи спамлять, чи пропагандою
  займаються, ображають інших і так далі»). Rules in `public/js/domain/moderation.js`, shared by the phone and
  `worker/safety.js`:
  - Ten reasons (`MOD_REASONS`): the six old values kept (abuse is now worded "Insults or harassment"), plus selling,
    propaganda, impersonation, minor. Each has a one-line description in the sheet (`crew.whyd.*`).
  - `safMenu(o, opt)` (screen-crew.js) is the one "⋯" for a person or their content; it opens `safMore`. Used by the
    friend and request rows and the people found by nickname (crew-look.js). The feed card, the post screen, its comments,
    Find athletes and both kinds of request use it too. A chat's ⋯ has "Report a message" (pick one of the last 8 they sent).
    For the new feed card, post screen, Find athletes and chat requests: call `safMenu({handle, kind, id})`.
  - Hidden at once for the reporter (`notHiddenSql` in feed, comments, a thread). 3 different people in 7 days
    (`MOD_HOLD_*`, S112) send the owner an urgent letter and hide nothing (Ivan, 15 Dec: «не може людина забанити
    когось просто так… Баню повністю я»; «Це ок» to the proposal). Only a report with reason `minor` or `sexual`
    (`MOD_HOLD_REASONS`) holds it from everyone but its author (`mod_holds`) at once, with an urgent letter and a
    `hold` notice to the author.
  - Owner: remove | warn | suspend (7 days) | ban | dismiss; warn/suspend/ban also take the content down. Each is a
    stamped `mod_actions` row with its rule; the person reads it as a notice when the crew opens (`GET mod/notice`)
    and when the server refuses a post (`mod.suspended` / `mod.banned`), with hello@overhuman.app to appeal.
    Suspended or banned: `modRefusal` on workouts, comments, messages POST; `discoverableSql` in `users/lookup`
    (a friend still finds a friend). Discovery lists built later must add `discoverableSql('u.id')`.
  - A notice never names a reporter, and shows no text for a message or a profile report (`ownWords`).
  - Per reporter: 30 reports a day, 5 a day about one person (`REPORTS_PER_PERSON_DAY`).
  - Tests: `test/moderation.test.js` (Worker), `test/report-everywhere.test.js` (app + Worker), `test/crew-safety.test.js`.

- Messaging only after follow + approval (Ivan, 15 Dec: «Всім писати треба лише після підписки», «має бути підписка,
  потім апрув, потім чат»). `worker/social.js`: `chat_perms(asker_id, owner_id, status pending|ok|no, at)`,
  `canMessage` (friends at once; otherwise the asker follows the owner and the owner said yes; a non-adult side must
  itself follow the other — a stranger only reads "closed", never why), `chatStateOf` → friend|ok|pending|ask|follow|
  closed. Routes `chat/ask` (50 a day), `chat/respond {handle, allow, at}` (newer `at` wins), DELETE `chat` (take the
  yes back: new messages stop both ways, the old thread stays readable). Approving a follow on a closed account is
  also the yes. Requests sit on the Friends tab («Хочуть писати тобі» · Дозволити / Відхилити · ⋯). Whoever may write
  may react (`messages/react` checks `canMessage`). Tests: `test/worker-chat-gate.test.js`, `test/chat-gate.test.js`. Merged: #183, 5ab2c71b.
- The post screen (Ivan, 15 Dec: «Екран 1, як у Hevy. Моя порада - ок»): the whole card body is one button
  (`postOpen`), route `post` → `viewPost()`: title, author, programme on its own line, Time / Volume / Sets /
  Stim. reps, liked-by, like / comment / message, each movement a card with every set (W / F / D marks, «★ Рекорд»
  once per dominance), comments with the field pinned in the kit bar (draft `cm:<id>` survives a reload). Server:
  GET `workout?id=` (only where the feed would serve it, `canSee`; sets carry w / r / kind / pr, never body weight).
  The comments popup is gone from `test/no-popup-input` (`openComments` opens the post at its comments).
  Tests: `test/post-screen.test.js`, `test/worker-post.test.js`. Screenshots: scratchpad `postbuild/`.
- Decided without Ivan's word: a declined chat request looks "sent" to the asker and cannot be asked again; friends
  keep their chats (grandfathered); taking a yes back is in the chat's ⋯ with a confirm; old posts without set rows
  show the movement headers only; no share button (the message icon stands in its place).
- 18+ content is stopped (Ivan, 15 Dec: «Контент 18+ має присікатись. Так само і поширені фото користувачами.», then
  «Це ок» to the plan). One PR, `18+ moderation: on-device and server photo checks, text filter, owner review`.
  - Held only because nobody could check it (`MOD_OUTAGE`: key refused, provider down, no key): `photoRecheck()` on the
    15-minute cron asks again, 5 a run, until there is a verdict; the owner may decide first. A refused key here also
    sends the owner's letter (25 Dec; the key was refused on 24 Dec and a photo check would have said nothing).
  - Server, the check nobody skips: `worker/moderation.js` (new, zone body in owners.md). Every photo others can see
    goes through `photoModerate()`: written unpublished to `photo_mod` first, verdict from Claude Haiku 5.5 through the
    shared ledger (`aiReserve` → ai-guard ceilings and breaker; `ai_cache` by SHA-256, 30 days, a separate key for
    minors), strict JSON `{verdict, category}`; allow → published (avatars / workout_photos), block → 422
    `photo.blocked` {category, appeal}, nothing kept; unsure, no key, down, refused, unreadable, over a ceiling → held
    for the owner. Not consent-gated (a safety function); minors: child-safety brief first, `ai_minor_log` codes
    (`call`, verdict). Sexual + minor (model says so, or the account is 16/17) → urgent owner letter by hash.
  - Routes: `GET /api/avatar` (own status), `POST|GET /api/photo` (a workout's photo, through the same door — no
    client uses it yet), `POST /api/reports/photo` (owner: allow | remove); `GET /api/reports` now carries `photos`
    and lists `sexual` reports first after the urgent ones; the owner's count on the friends tab includes held photos.
  - Words: `sexualText()` — a short en/uk(+ru spellings) list; comments, messages, name and nickname refused with
    `text.sexual` (api.js turns it into `body.mod.text`); a workout title is shared blank and named in `untitled` (`refused` is #159's: ids that are someone else's).
  - Phone: `data/body-photocheck.js` + `domain/photo-nsfw.js` (NSFWJS MobileNetV2 on TF.js, vendored, lazy; blocks only at porn or hentai ≥ 0.97, S131 — calibrated on 873 free-exercise-db photos).
    `avaPush` checks before sending; `settings.avaMod` '' | 'held' | 'blocked' drives the line under the photo in the
    profile sheet (`#avamod`, one insertion in ui/screen-profile.js). Note: tf.min.js needs `regeneratorRuntime`
    declared first or it trips the CSP (no unsafe-eval) — done in `phcScript`, tested under the real policy.
  - Owner queue: held photos with their picture at the top of the Reports sheet (screen-crew.js `safPhotos`).
  - privacy.html: the photo check and its legal basis (Art. 6(1)(c)/(f)), en and uk — for Ivan's / legal review.
  - Tests: `test/worker-moderation.test.js`, `test/photo-check.test.js`; `worker-avatar` and `avatar-friends` now
    stand Claude in answering allow.

- Friend competitions (Ivan, 20 Dec: Compare «Мені подобається варіант A», the board B, the week result r3-4, the
  whole list expanding in place «Я б обрав би B», «Номер місця кожному», the plan «Лише за згодою.», the fixed
  pictures «Молодець, добре.»). Files: `worker/compete.js`, `public/js/domain/compete.js`,
  `public/js/ui/screen-compete.js`, `public/js/data/strings/compete.js`; routes `compete`, `vs`.
  - Board: tabs «План тижня» / «Ріст сили» (`compete.tab`), all friends open in place (`compete.all`), a place for
    everyone, ties share it, no data reads «—» with no number (`cpShowPlace` is the one line for the old top-3 rule).
    Everyone is ranked by % of their own week: their plan if they agreed to share it, otherwise their usual week
    (the mean of the weeks with training among the 4 before, at least 2; S132), and such a row and podium name say
    «звичний тиждень». Strength growth: best e1RM (Epley, S15) of the last 28 days vs the 28 before, base lifts.
  - Week result: shows by itself Mon–Tue until «Рейтинг тижня» (`compete.seen`), any day from the «Минулий
    тиждень» row; share uses the share sheet or the clipboard. Compare: heaviest working set per lift over all
    shared workouts, `canSee` rule, warm-ups and assisted help left out.
  - Plan consent: `ST.settings.planShare={v,at}` (SYNC_DECISIONS), asked by a card on the first board open,
    switch in Settings → Privacy (`cpShareSheet`); mirrored to the consent kind `plan`. The server refuses
    `compete/plan` without it (403 consent.plan); withdrawal and account erasure delete `compete_plan`. privacy.html
    (en, uk) names the category, purpose, recipients, consent basis, ≤ 14 weeks, withdrawal.
  - Avatars: only the shared `avaFor` / `.fava`, so the shared new look reaches the board without a change here.
  - Tests: `test/compete.test.js`, `test/worker-compete.test.js`, `test/compete-board.test.js` (app + real Worker,
    both consent paths); rows in state-persists, reads-dont-write, layout-lint, ia-map.

## Open

- A real iPhone has not seen the post screen, Find athletes or the chat requests.
- Chat photos and a shared progress photo do not exist on the server yet; when they come they must call
  `photoModerate()` (add a publisher in `PUBLISH`) — nothing else may write a photo others can see.
- Avatars uploaded before this PR were never checked and stay visible.
- A sexual photo of a minor is not kept (no evidence copy); the letter carries hash, account and time. Whether a
  preservation duty applies (and the police report itself) is Ivan's / legal's call.
- The Claude verdict prompt has no recorded real reply yet: replace the stand-in envelope with the first real one.
- Share workout (Ivan, 15 Dec: cards for a finished workout; «всі дизайни круті»; for D «слони прям цікаво… але треба
  ще візуалізація»). Shipped.
  - The finish screen has a Share workout row (`shareFinRow`, in `screen-finish.js`, training zone, one line) that
    opens a sheet: card Photo (A) / New best (C) / Fun fact (D), format 9:16 / 4:5 / 1:1, which photo. Choices are
    view keys `share.kind`, `share.fmt`, `share.photo`. The sheet opens at once; the picture goes in when drawn.
  - D: `domain/share-things.js`, 41 objects with sourced masses (S77–S108, S110, S260–S267), counted 1–20 times
    (`SHARE_FIT_MAX`, S109); with every picture in, every total from 100 kg to 50,000 t has at least three.
  - D's pictures (Ivan, 22 Dec: «в стилі сайту… в стилі манекенів», «більше фіолетового… якийсь прикол», «Додавай
    вагу»): 41 of one set — satin graphite like the figures, one violet gym joke each, plates and kettlebells with
    their weight, no maker's name. Made with Recraft (nano_banana_3), the lettering, the Eiffel scene and the toning by
    our own scripts. Shipped 22 Dec on Ivan's word («дуже класно, дуже круто, дуже креативно. Мені дуже подобається»).
    He asked for more («Зроби більше таких різних варіацій»): second pictures of the same objects are in work.
    To replace one: a square transparent PNG ≥512 px named after its id in a folder, then
    `node scripts/things-import.js <folder>` (cuts it to the object, 800 px at most, under 60 kB, writes
    `data/body-things-art.js`). They are fetched when a card needs one, never by the service worker's install.
  - One whole object, never a row and never a half (Ivan: «не обрізай їх наполовину»): the number says how many.
    `shareArtFit` (ui/share-art.js) gives it the largest place its own outline allows, beside the words but not on
    them. The story's year row carries its own object small.
  - Asked and not decided: the object large on the recap's tonnes screens, and the giants (Eiffel, Pisa, Titanic,
    carrier, no total reaches them) as a share of the way on Statistics. The recap files are the recap worker's.
  - New on 22 Dec: giraffe, gorilla, lion, moose, camel, great white shark, T. rex, orca. Left out because no source
    page could be opened: motorcycle, tractor, vending machine, bicycle.
  - The photo card with no photo shows the workout's big numbers (volume, time, sets) at the top.
  - Body weight is on no card, so there is no switch for it. The feed post is left out: the workout already
    posts itself (cloudPush), and photos cannot go to the feed yet.
  - Tests: `test/share-things.test.js`, `test/share-card.test.js`; rows in state-persists, ia-map, the lint sweep
    (`sheet:share workout`).

## Open

- Share: B (level and percentile) ships later; pictures only. Objects: 41 now; next pass toward 60.
- Share: the pictures of the Boeing 747, Saturn V and An-225 are out (Ivan, 22 Dec: «це не подоб, просто видали»). Their
  masses and names stay in the list, so the card never offers them until a picture he accepts is added: 38 are offered.
- Share: masses opened and read on 22 Dec: 28 of 41 (Labrador 33, piano 483, humpback 36 t, blue whale 150 t
  corrected). Still from web search only: barbell, plate, cow, helicopter, horse, car (1,540 kg, the EU's average new
  car), bus, locomotive, 747, Eiffel, Pisa, Titanic, carrier (403 or not on the network allowlist).
- Share: the finish screen is not in the layout-lint sweep; added, it shows 22 earlier violations (soreness chips
  38 px, body-map switch, a bento caption) — training zone.

- Competitions: no real iPhone has seen them. The board loads friends' workouts of up to 100 days on every open
  (no cache); with many friends this may need paging.

- Group chats do not exist on the server (only 1:1 `messages`); a group thread id in the payload waits for them.
- Needs a real iPhone (home-screen app): tap with the app closed, in the background and open.
- Reports: an appeal is by email only; there is no in-app way for the owner to lift a ban or a suspension early
  (today: a row in `mod_actions`). The friend profile's and the chat header's ⋯ still call `safMore` directly. The owner's
  queue lists one card per reporter, not one per reported thing. The notice is asked for when the crew opens, not
  at app start. Account erasure removes `mod_actions`, so a banned person who erases and signs up again starts clean.

## 20 Dec — consent switches reach where the decision is kept

- Body fat from photos: Agree / ⋯ → Turn off now also write the account's `bodyai` consent (`bfaiTell`,
  `consentSet('bodyai', …)`); `consentLoad` reads `bodyai`; `bfaiConsentSettle` at start settles the phone and the
  account by the later answer (a phone turned off before the fix tells the account; an off on another device
  switches this phone off). A grant on the account never switches a phone on by itself.
- Program import with AI (import zone, cross-zone by the coordinator's ticket): `settings.aiImport` is now `{v, at}` in
  SYNC_DECISIONS, the old `true` is dated in `normalizeAiImport()` where the state arrives (the field's own stamp, or 1),
  and Settings → Private has the switch «Read programs with AI» (Ivan, 20 Dec: «це те, про що я просив»).
- Tests: `test/consent-withdraw.test.js`; rows in state-persists and reads-dont-write; one ui-inventory key.
- Open: `screen-body.js`'s "Body fat from photos" row reads `bfAiOn` alone (it follows once the settle has run).

## 21 Dec — Share your week: the card editor

- Ivan, 21 Dec: «Дуже погано і не професійно з share» (Competition → Share sent one bare line), then «Я б дав би
  людині можливість редагувати, поділитися»: keep B, refine A and C, «B можна теж трошки покращити», «Пробуй.»
- Share under the week result opens the screen `cpShare` (`viewCpShare`, `ui/screen-compete.js`): a live preview,
  style B Number (default) / A Ring / C Poster, Story / Post / Square (`SHARE_FMT`), six switches (rank, sets,
  workouts, vs usual, records, dates; only those with a value). Choices: `share.cp.style`, `share.cp.fmt`,
  `share.cp.off` (view keys, `state-persists` row). Share sends one PNG plus words (percent, place, link); with no
  system share sheet the PNG downloads and the words go to the clipboard. Only the sharer's own week; never a friend.
- Painting: `shareCompeteCanvas` in `ui/share-card.js` (one painter per style, laid out by measuring first).
  Text is placed by its ink, so the outer padding is exact; `L.boxes` keeps every text's ink box per block, and
  `test/share-card.test.js` holds 3 styles × 3 shapes × 8 switch sets × 5 edge weeks for frame, cut, overlap and
  foot/head position. `test/compete-share.test.js`: the regression ("Share from Competition sent bare text"), Back,
  and on SE / 13 / Pro Max × dark / light × every shape 44 px switches and an uncropped preview.
- Cross-zone: one route line in `app.js` (coordinator's leave); `.cp-acts` buttons wrap instead of squeezing.
- Open: `test/strings.test.js` strips block comments by a regex that also matches `/*` inside a string (share-card's
  file input took `'image/'+'*'` for that) — the test's owner may want a real tokenizer.
- 22 Dec, ready avatars (Ivan: «оце прям прикольно»): Settings → Profile → the photo link opens a sheet with your own photo and
  the animals (`AVA_SET` in `ui/screen-profile.js`, `public/img/ava/*.jpg`, 256 px, own artwork). A chosen one is stored as
  `profile.avatar`, so sync, backup and friends need nothing new. Each animal its own gear, no animal twice;
  the wide-eyed cartoon octopus is rejected for good, the serious one stays. Cross-zone: `screen-profile.js` (interface).
  Test: `test/avatar-set.test.js`.
- 22 Dec, fun fact card: `img/things/eiffel.webp` is redrawn. The gorilla on the tower is now carved smooth like the
  lion and the other animals (Ivan, of the second version: «мені подобається… ми її лишаємо»). Same file name, size and mass.

## 27 Dec — the heart on a workout no longer moves the screen

- Ivan sent a recording («Що за хрінь? Нафіга?»): each tap of the heart on a friend's workout put a line with his own name
  above the buttons and pushed the workout down. The line names other people only now (`GET workout` leaves the reader out
  of `likers`); the reader's own like is the heart in `--bad`, an outline as he decided on 21 Dec, at the tap with the feed's Pop.
- `.pd-acts .fact` had been overriding the liked colour. A like the server refuses goes back on the workout and in the feed
  (the redraw skips markup that did not change, so `feedPop(id, !on)` does it by hand). Test: `test/post-like-steady.test.js`.
- The same day, «неправильна локація. Не логічно… зроби зручнішим, стильовішим»: the card of three buttons is gone from the
  workout screen and each action stands by what it is for: «Message» beside the name (`postSay`), who else
  liked it after the sets, the comment in the field at the bottom, «N comments» under the figures jumps down. The heart on the
  «Workout» heading he turned down («не в тому місці»); of three places (the bottom bar, after the sets, beside the title) he
  picked the title («3 краще все таки»): `uiScreen({beside})`, one control on the title's line.

## 28 Dec — a friend's workout: double tap, short, a filled heart

- Ivan, by voice, 27 Dec: «по даблтапу повинно лайкатись, весь воркаут, щоб не тягнутися до лайку зверху… їх треба
  показувати коротшими, не повністю, як це робить Heavy» and «сердечко лайк має заливатися повністю» (replaces the outline of 21 Dec).
- The post screen: double tap anywhere on the workout likes it, never unlikes, and shows a heart under the finger (`postUp`,
  read off pointer events: the second tap of a pair on plain text sends no click on a touch screen). A movement is a row with
  its best set that opens its sets; the first three, the rest behind «N more» (`postExs`). The liked heart is filled wherever a
  like stands (`.fact.on.warm svg`). Tests: `test/post-double-tap.test.js`, `post-screen`, `feed-double-tap`, `post-like-steady`.
