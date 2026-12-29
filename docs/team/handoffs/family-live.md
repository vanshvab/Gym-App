# Live location for family (29 Dec 2026)

State: server part only, switched OFF (`LIVE_OPEN = false` in `worker/live.js`). Nothing visible, nothing kept.
Ivan, 29 Dec 12:19-12:29 UTC (voice): place AND way («щоб можна було знайти і зрозуміти, куди йшов»); only chosen people,
in the app or by email like Garmin; yes to the wording «якщо Фейбл погодив». Fable's privacy check runs in its own thread;
a changed sentence goes back to Ivan. LIVE_OPEN stays false until both are in.

Built: `worker/live.js` (routes `live`, `live/start`, `live/at`, `live/stop`, `live/contacts`, `live/contacts/drop`, and
public `live/open`, `live/out` for relatives without the app: letters through Resend at Start and Finish, a link per address
and workout kept as a hash, one-tap stop per sender), tables `live_contacts`, `live_links`, `live_optout`, table `family_live` in `schema.sql`, erased
with the account (`worker/account.js`), `test/worker-live.test.js` (only picked family members see it; stop, 24 h, leaving
the family and erasing all end it).

Open, after the yes:
- `public/live.html`: the relative's map page (reads `live/open#k`, posts `live/out#out`), noindex, no outside scripts;
- the phone: a row «Показувати рідним» before Start (`ui/play-*`), sends `data/gps.js` fixes every ~15 s while the
  recording runs, `live/stop` at Finish; the viewer's map in the Family page; a push at Start and Finish (sport only);
- consent kind `live` with version and date (`worker/consent.js`), privacy page lines in EN/UK/NO from the doc, the
  exceptions in privacy lines «never a history of places» and «the places are not sent anywhere»;
- ground-rules.md: the 24 Dec line «the track stays on the phone» gets this exception, with Ivan's date;
- a short DPIA (location + training) in docs/legal before it goes live;
- store app: background location Start→Finish, the same permission as the voice coach (`store-app.md`).
