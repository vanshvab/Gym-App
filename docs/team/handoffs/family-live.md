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

Open, after the yes:
- `public/live.html` BUILT (test/live-page.test.js): states live / quiet / done / stopped / gone, the way drawn as SVG on plain
  ground with the last place as coordinates to copy, yes and stop as POST buttons. No map tiles yet: they come from our own
  server once the R2 bucket MAPS exists (the same owner step as region downloads); never from an outside tile host;
- the phone: a row «Показувати рідним» before Start (`ui/play-*`), sends `data/gps.js` fixes every ~15 s while the
  recording runs, `live/stop` at Finish; the viewer's map in the Family page; a push at Start and Finish (sport only);
- consent kind `live` with version and date (`worker/consent.js`), privacy page lines in EN/UK/NO from the doc, the
  exceptions in privacy lines «never a history of places» and «the places are not sent anywhere»;
- ground-rules.md: the 24 Dec line «the track stays on the phone» gets this exception, with Ivan's date;
- a short DPIA (location + training) in docs/legal before it goes live;
- store app: background location Start→Finish, the same permission as the voice coach (`store-app.md`).
