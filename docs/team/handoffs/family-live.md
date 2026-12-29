# Live location for family (29 Dec 2026)

State: server part only, switched OFF (`LIVE_OPEN = false` in `worker/live.js`). Nothing visible, nothing kept.
Ivan, 29 Dec 12:19-12:29 UTC (voice): place AND way («щоб можна було знайти і зрозуміти, куди йшов»); only chosen people,
in the app or by email like Garmin; yes to the wording «якщо Фейбл погодив». Fable's privacy check runs in its own thread;
a changed sentence goes back to Ivan. LIVE_OPEN stays false until both are in.

Fable check (project files family-live-2026-12-29/fable-check.md): agreed WITH CONDITIONS; all applied here:
- no Finish = last place + way kept 72 h after the LAST signal (coordinator's choice), new places taken 24 h from Start;
  states live / quiet / done / stopped; a link never says "finished" without Finish; cron sweep (`liveSweep`) as well as lazy;
- an address gets an asking letter first (Art. 14 content, yes button); no map letter until that yes (`ok`);
- stop link opens a page; only a POST stops (mail scanners); List-Unsubscribe + List-Unsubscribe-Post (RFC 8058);
  the sharer sees `out` in the list and cannot add it again;
- 12 letters a day per address; no install invitation in letters; 112 sentence; sports run/ride/walk/hike/ski;
- public routes send referrer-policy no-referrer + x-robots-tag noindex (`worker/headers.js` keeps no-referrer).

Built: `worker/live.js` (routes `live`, `live/start`, `live/at`, `live/stop`, `live/contacts`, `live/contacts/drop`, and
public `live/open` GET, `live/yes` and `live/out` POST), tables `family_live`, `live_contacts`, `live_links`, `live_optout`
in `schema.sql`, erased with the account (`worker/account.js`), rate buckets `live` / `liveme`, `test/worker-live.test.js`
(20 tests; mutations checked: viewer filter, opt-out, 72 h, confirmation).
Fable check 2 (project files family-live-2026-12-29/fable-check-2.md), applied:
- the daily cap counts per email hash across senders (`live_mail_day`), and one sender asks an address once a week (`live_mail.asked_at`);
- one stable stop key per address and sender (`live_mail`) survives a drop; an unknown key gets an honest 404 and the page says so;
- the key goes in the `x-live-key` header, never in the URL (except the mail's List-Unsubscribe stop, which opens no place);
- no name is stored on the server; the wording says "a line with the coordinates of the last place" until map tiles exist;
- `live/at {off:true}` from the web version: a quiet map says the screen went dark (the phone part has to send it on `visibilitychange`).
Owner step before it goes on: Resend open and click tracking must be off for the sending domain.

Fable check 3 CONFIRMED the wording (Claude Doc rev 18; rev 19 only makes one Ukrainian clause gender-free:
«і які на це погодилися»), the server and the relatives' page. It did not read the DPIA text or the phone part.

Phone part BUILT, switched OFF (`LIVE_UI = false` in `data/live.js`; app.js routes and every row check it):
- `data/live.js`: liveGo(k) at Start, liveFix(p, km, s) per GPS fix (batch every 15 s, memory only), liveEnd(done) at
  Finish (true) or discard / Stop (false); contacts and picks are read from the server (`live/picks`, stored there, not
  in the state: VIEW_MAX is 40 chars and a pick list is not a view choice); on/off is `viewOf('live.on')`;
- `ui/live-share.js`: the row before Start, screen `liveSet` (switch, family ticks, addresses with state and trash),
  `liveAdd` (email, form draft `liveadd`), `liveSee` (one of my family out now: the way as SVG + last place to copy),
  the consent sheet (kind `live`, v1, `consentSet`), rows in Family › Shared, Stop in the running workout's settings;
  `visibilitychange` sends `{off:true}`;
- hooks, typeof-guarded, agreed with the recording thread on 29 Dec: `viewCardioReady` and `cardioBegin` (ui/cardio.js),
  `smoSaveRun` / `smoDiscard` (ui/sport-modes.js), `gpsFix` (data/gps.js); plus one row in `viewPset` (ui/play-tiles.js)
  for Stop beside Finish, which the Fable check asked for;
- `test/live-share.test.js` (7, the real app against the real Worker; mutations checked: consent sheet skipped, batch never sent).
Screens: project files family-live-2026-12-29/built/app/ (uk-dark-*, en-light-*); script /home/user/qa/live/app-shots.js.

Not done yet, before switching on: layout-lint / a11y-lint / ui-inventory / sweep do not open LIVE_UI yet (add it to
test/sweep.js like GEAR_OPEN and grow the baselines then); a `state-persists` row for `live.on`; a push at Start/Finish.

Open, after the yes:
- `public/live.html` BUILT (test/live-page.test.js): states live / quiet / done / stopped / gone, the way drawn as SVG on plain
  ground with the last place as coordinates to copy, yes and stop as POST buttons. No map tiles yet: they come from our own
  server once the R2 bucket MAPS exists (the same owner step as region downloads); never from an outside tile host;
- LIVE_OPEN and LIVE_UI to true; privacy page lines in EN/UK/NO from the doc, the
  exceptions in privacy lines «never a history of places» and «the places are not sent anywhere»;
- ground-rules.md: the 24 Dec line «the track stays on the phone» gets this exception, with Ivan's date;
- the DPIA (docs/legal/dpia-live-location.md) read by the legal check;
- store app: background location Start→Finish, the same permission as the voice coach (`store-app.md`).
