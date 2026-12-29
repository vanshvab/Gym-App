# Live location for family (29 Dec 2026)

State: server part only, switched OFF (`LIVE_OPEN = false` in `worker/live.js`). Nothing visible, nothing kept.
Waits for Ivan's yes to the rules and wording (Claude Doc «Показувати рідним, де ти зараз», 29 Dec) and to one choice:
the family sees the way of the workout too (`LIVE_TRAIL = true`) or the last place only.

Built: `worker/live.js` (routes `live`, `live/start`, `live/at`, `live/stop`), table `family_live` in `schema.sql`, erased
with the account (`worker/account.js`), `test/worker-live.test.js` (only picked family members see it; stop, 24 h, leaving
the family and erasing all end it).

Open, after the yes:
- the phone: a row «Показувати рідним» before Start (`ui/play-*`), sends `data/gps.js` fixes every ~15 s while the
  recording runs, `live/stop` at Finish; the viewer's map in the Family page; a push at Start and Finish (sport only);
- consent kind `live` with version and date (`worker/consent.js`), privacy page lines in EN/UK/NO from the doc, the
  exceptions in privacy lines «never a history of places» and «the places are not sent anywhere»;
- ground-rules.md: the 24 Dec line «the track stays on the phone» gets this exception, with Ivan's date;
- a short DPIA (location + training) in docs/legal before it goes live;
- store app: background location Start→Finish, the same permission as the voice coach (`store-app.md`).
