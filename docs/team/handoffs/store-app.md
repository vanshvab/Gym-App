# The App Store and Google Play apps: what the web code does, what the native shell must bring

State of 24 Dec 2026. The one test for "this is a store app" is `storeApp()` (`public/js/core/store-app.js`): `'ios'`, `'android'` or `''`.
Everything below is open work for whoever builds the shell. Without it the app fails closed: it sells nothing and promises nothing.

## Location: only while the app is in use

Ivan postponed maps and following by GPS on 24 Dec («Поки без карт»): the shell asks for location only while the app is in use (city, gym), never for constant or background location, and the store texts name no maps or routes, no "Soon". Nothing to build.

## Shared places and routes: "Share → OVERHUMAN" (Ivan, 29 Dec 2026)

Ivan, 29 Dec: «пересилати з Гугла на застосунок… з Google Maps або будь-куди», and «підготувати так, щоб… коли ми перейшли на
додаток, воно з'явилося автоматично, ця функція, щоб вона не згубилася». A web page on iPhone cannot appear in the share sheet,
so today the person copies the link and pastes it into the route search. The store app must make the share button work by itself.

The web side is ready: `routeLinkRead(text)` (`public/js/domain/route-link.js`, `test/route-link.test.js`) reads a Google Maps,
Apple Maps or `geo:` link, or the name + address + link that Google Maps shares, into a place. The paste field and the share
button hand it the same text, so there is one reader.

The shell must bring:
- **iOS**: a Share Extension that accepts `public.url` and `public.plain-text` (what Google Maps and Apple Maps share) and GPX files
  (`com.topografix.gpx`, also offered as "Open in OVERHUMAN" through `CFBundleDocumentTypes`), and opens the app with what it got.
- **Android**: intent filters for `ACTION_SEND` with `text/plain`, and `ACTION_VIEW` for `geo:` URIs and `application/gpx+xml`.
- One object, `globalThis.OverhumanShare`, defined before the page's scripts: `onShare(fn)` calls `fn({text})` for a shared link or
  text and `fn({file:{name, type, text}})` for a GPX file, also for what arrived while the app was closed. The page sends `text` to
  `routeLinkRead()` and a file to the GPX reader, then opens route planning with the place set as B.
- The store texts may name route planning only once Ivan has said it is live (see Location below); until then the extension still
  ships, and the page answers a share with route planning only where it is switched on.

Open, not decided: a short link (`maps.app.goo.gl`) says nothing until Google opens it. On the phone the native shell may follow
it itself (it is not bound by a web page's CORS); the web version would need our server to open it. `routeLinkRead()` answers
`{kind:'short'}` for it so the screen can ask the person to open the place in Google Maps and share its full link instead.

## Sensors and trainers: several at once (Ivan, 29 Dec 2026)

Ivan, 29 Dec: pedals with a power meter, a trainer, a watch and a strap at the same time, «але ж відповідно рахуй, що у нас зараз
в принципі Bluetooth не працює, але ти вже пиши… все має бути готово», and of what a phone cannot do: «якщо працює, людина бачить
про це і користується ним, якщо воно не працює… людина і не бачить, що воно є, воно не має випригувати як помилка».

The web side is written and tested with a stand-in trainer (`data/trainer.js`, `domain/trainer.js`, `ui/trainer.js`,
`native/phone-ble.js`; `docs/native.md` § Bluetooth). Where there is no Bluetooth (the website on iPhone) nothing of it is drawn:
`trnLink()` is null and no row, sheet or tile mentions sensors. What it already does, so it is not built twice:
- One source per value, by an order the person may change: watts from a power meter before the trainer, cadence from its own
  sensor, then the pedals, then the trainer; pulse from the strap (or a watch that sends it as a strap does). `trnNow`, `TRN_ORDER`.
- Power match (S601): pedals + a trainer in ERG, the trainer is asked for what it must read for the pedals to show the target.
- A trainer taken by another app (Zwift, the maker's app) says so (`bleStatus` 'lost'); the ride goes on with its numbers.
- A watch recording the same ride: one workout, filled from the sensors (`trnFillWatch`).

The shell must bring, in this order:
1. A real ride before the release (the 10 steps in `docs/native.md`), now also: pedals and trainer together, ERG step of 200 W,
   the pedals show 200 ± 5 after half a minute.
2. The Bluetooth SIG's answer (`docs/partner-applications.md`): the trainers wait for it. If it has not come by the release, the
   release goes without the sensor screens (`trnLink()` null), not with them hidden behind a word.
3. Not now (facts of 29 Dec):
   - ANT+: possible later, on Android only. Ivan asked for it there (29 Dec, «на Android просто зроби цю функцію»); for now Bluetooth only on both, because: iPhones have no ANT+ radio at all; on Android the newer phones dropped it (Samsung from the S21, Pixel never
     had it), it needs two apps from the ANT+ makers installed or a USB stick, and Garmin ended ANT+ certification on 30 June 2025.
     Almost every sensor sold now speaks Bluetooth as well. Reopen only if people with an ANT+-only trainer ask.
   - Apple Watch pulse while riding needs our own watch app (HealthKit workout session, mirrored to the phone): a watch app of its
     own, after the release. A Garmin watch that can send its pulse over Bluetooth already shows up as a strap.
   - Zeroing a power meter (Cycling Power Control Point, «offset compensation») and a trainer's spin-down: a button and a screen,
     picture first.
- Many straps and trainers hold 2–3 Bluetooth links (Wahoo TICKR 3, KICKR 3), older ones only one. The app lets every device go a
  minute after the last screen that needs it (`TRN_REST`), so a watch can take it. A device that one phone holds is not found by
  another: if the person asks, the words for that are a picture first.

## Voice coach: speaking and GPS with the screen locked (Ivan, 29 Dec 2026)

Ivan, 29 Dec, of the voice coach on runs and rides: «Постав його як план, і щоб не забулося і не загубилося.» Plan:
`docs/team/specs/voice-coach.md`. The web version speaks only while the screen is on: a locked iPhone suspends the page, so the
voice stops and so does GPS. Runna, Strava and Nike Run Club speak from a pocket; the store app must too.

The shell must bring:
- **`globalThis.OverhumanVoice`**, defined before the page's scripts: `speak(text, {lang, prio})` → a promise that ends when it is said,
  `stop()`, `ready()`. iOS: `AVSpeechSynthesizer` with the language's system voice; Android: `TextToSpeech`. `ui/voice-say.js` uses it when it
  is there, `speechSynthesis` otherwise; the queue and the priorities stay in the page.
- **Music under the voice**: iOS `AVAudioSession` category `.playback`, options `.duckOthers` + `.interruptSpokenAudioAndMixWithOthers`
  (a podcast pauses, music ducks), deactivated with `.notifyOthersOnDeactivation` after each sentence; Android audio focus
  `AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK`, abandoned after each sentence.
- **Working while locked**, only between Start and Finish (Ivan, 24 Dec: «GPS only from Start to Finish»): iOS background modes
  `audio` and `location`, `CLLocationManager.allowsBackgroundLocationUpdates = true` with the blue indicator shown
  (`showsBackgroundLocationIndicator`), stopped at Finish; Android a foreground service of type `location` with its notification
  (the ride's time and distance), stopped at Finish. The page keeps running its beat; positions reach `data/gps.js` the same way.
- **This needs Ivan's word before it is built**: today this file says «location only while the app is in use» (24 Dec). Recording a
  workout with the screen locked is location in the background while a workout runs, which Apple's review accepts for fitness apps
  when the store text and the permission text say so. The permission texts (`NSLocationWhenInUseUsageDescription`, and on Android the
  foreground-service notice) in both languages, and the privacy policy line, go with it.
- Not wanted: «Always» location, location outside a recording, speaking from a notification.

## Pro: nothing is for sale in the store apps

**Stopped by Ivan's word, 24 Dec 2026: Pro is hidden everywhere and postponed without a date. Do not build the shell's or the server's part below until he says so.**
Ready and kept for the day Pro returns: the store apps' closed paths (next paragraph), the thank-you card for the first 30, the texts in `strings/pro.js`, and `test/store-pro.test.js`.
Not started: the purchase screen, `OverhumanStore`, `POST billing/store` and the two stores' notifications.

Closed on every path in `public/js/ui/screen-pro.js`: `proNow` (never `buy`), `proOpen` (no Pro: a sheet that says what there is room for),
`proBuy` / `proPortal` (do nothing), `proReturn`, `proMark`, `proStatsMark`, `viewProStore`. Whoever has Pro (bought on the website, a gift, a free
period) keeps every feature, reads until when, and can cancel or withdraw from what was bought on the website. The card page is a payment page, so it is not linked.

### The shell's part (not built)

One object, `globalThis.OverhumanStore`, defined before the page's scripts, over StoreKit 2 (iOS) and Play Billing (Android):

| call | answers |
|---|---|
| `products()` | `[{plan:'month'\|'year', id, price}]`; `price` is the store's own localized text. Never our own price list |
| `buy(plan, account)` | `{state:'bought', proof}`, `{state:'pending'}` or `{state:'cancelled'}`. `account` is a UUID our server gives for the signed-in person: `appAccountToken` on iOS, `setObfuscatedAccountId` on Android |
| `restore()` | `[proof]` for what the store account holds. The button "Restore purchases" is mandatory (Apple 3.1.1) |
| `onChange(fn)` | calls `fn(proof)` for purchases that arrive by themselves: renewals, Ask to Buy, a purchase made while the app was closed |
| `manage()` | opens the store's own subscriptions page |

`proof` is the signed transaction: on iOS the `jwsRepresentation` of the `VerificationResult`, on Android the `purchaseToken` with its product id.
The shell finishes (iOS) or leaves unacknowledged (Android) a purchase only after our server has answered yes to the proof.

### The server's part (not built: it cannot be tested without store accounts)

- New signed-in route `POST billing/store {store:'apple'|'google', proof}`. The proof is a claim: the server reads the subscription from the store itself, as it does with Stripe.
- **Apple**: verify the JWS signature and its certificate chain up to Apple's root, the bundle id and the environment; then App Store Server API,
  `GET https://api.storekit.apple.com/inApps/v1/subscriptions/{transactionId}`. Requests carry a JWT signed with an In-App Purchase key.
  Secrets: the key (.p8), its key id, the issuer id; config: bundle id. Changes arrive as App Store Server Notifications V2 at a public route; each only says which subscription to read again.
- **Google**: Google Play Developer API, `purchases.subscriptionsv2.get` with the purchase token; then `purchases.subscriptions.acknowledge` (an unacknowledged purchase is refunded after 3 days).
  Follow `linkedPurchaseToken` and end the older row. Secret: a service account's JSON key with access in Play Console; config: package name. Changes arrive as Real-time developer notifications (Pub/Sub push; check its token).
- **One entitlement.** Store the result as a row of `billing_subs` with `source` `'apple'` / `'google'` and `ext_id` the original transaction id / purchase token. In `worker/billing.js`:
  add both to `SOURCE` as `'paid'`; let `rowNow` treat them like Stripe rows (status, grace, slack), since today every non-Stripe row is simply on until `period_end`;
  count them in `alive`, so the website cannot sell a second subscription. `entitlement()` then answers for them, and nothing else decides who has Pro.
- One store purchase belongs to one account: the row's `user_id` is set once, from the account UUID; another account sending the same proof is refused.
- Withdrawal, refunds and cancelling belong to the store: `withdrawable`, `billing/cancel`, `billing/withdraw` and `billing/portal` stay for Stripe rows. Deleting an account cannot cancel a store subscription: `account.js` and the deletion screen must say so.
- `GET billing/me` says which store's shop is ready (for example `stores:{apple:true}`). The purchase screen opens only with both this and `OverhumanStore`; either missing means nothing is for sale. The screen itself needs Ivan's look at a picture.
- `terms.html` and `privacy.html` change with it: the seller, renewal, cancelling and what Apple and Google receive.

The server does not refuse a Stripe checkout "from the store app": a request says where it comes from only by its own word, so such a refusal would prove nothing. The app never makes the call.

## Notifications: not available in the store apps yet

Web Push does not reach a web view, so `pushState()` answers `'none'` there and Settings, the rest's signal and the measurement day say that notifications
are not available in this version. The website keeps its words, "Share in Safari" included.

The shell must bring, before that is opened: `globalThis.OverhumanPush` with `state()` → `'on' | 'off' | 'denied'`, `ask()` (the system's question, only from a tap),
`token()` → `{kind:'apns'|'fcm', token}`, `onOpen(fn)` → the `?open=` target of a tapped notification, and `badge(n)`.
The server must bring: a place for that token beside the Web Push subscriptions, sending through APNs (a .p8 key, key id, team id, bundle id) and FCM (a service account), and
dropping tokens the services report as dead. Then `pushState`, `pushSubscribe` and `pushUnsubscribe` (`public/js/data/pulse.js`) are the only places to connect.

## Workouts on the watch, and the finished workout back (Ivan, 29 Dec 2026: «годинник це must have»)

Goal: a planned workout appears on the watch by itself with its steps and targets, and the finished activity comes back and is
matched to the plan. Ivan tests on a Garmin Fenix 8 and an Epix Gen 2. State of 29 Dec:

| Way | To the watch | Back to the app | State |
|---|---|---|---|
| Garmin, by cable | `.FIT` workout file (`domain/workout-file.js` `wofFit`), put in `GARMIN/NewFiles` | the person exports the activity `.FIT` from Garmin Connect and imports it | built; the file passed Garmin's own FIT SDK decoder (23 Dec), **never opened on a real watch** |
| Garmin, Training API | `worker/garmin-plan.js`: queue, changes, removals built; `GW_API` empty, `GARMIN_TRAINING_ON` off | Activity API push (same Starter app) | waits for Starter approval (applied 24 Dec), the portal's Training API spec and the §6.6 30-day notice |
| Apple Watch | WorkoutKit, `native/ios/App/App/Watch/WatchPlan.swift`, `ui/watch-send.js` (7 days ahead) | **not built** | sending built, not seen on a real watch |

What the shell must still bring for Apple Watch:
- Reading the finished workout back from HealthKit: `HKWorkout` of running, cycling, swimming (start, end, distance, energy),
  its `HKWorkoutRoute` only if My map is on and only from start to finish (privacy text of 29 Dec), and heart-rate samples
  for the zones. Read permission asked once, from a tap, with the reason in `NSHealthShareUsageDescription`. Each workout goes
  through the same importer as a file (`importCommit`), so one run from Garmin and Apple at once is one run, never two.
- Matching it to the plan: the calendar matches by day, sport and load (`domain/calendar.js`, `CAL.DONE` 80–120 %). A workout
  started from our WorkoutKit plan carries the plan's id in its metadata; read it back so the match is certain, not guessed.
- Nothing is said as "on the watch" until the phone has read it back (rule already in `ui/watch-send.js`).

Not built anywhere yet: a step-by-step comparison of the finished laps with the planned steps (each interval: target vs done).
