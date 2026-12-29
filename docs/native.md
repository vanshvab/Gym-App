# The iPhone and Android apps

Capacitor 9 around the pages of `public/`. Everything of the apps is in `native/`; the website has no line about them
(`test/native-shell.test.js`). Ivan, 24 Dec 2026: the pause on the stores is over. The older plan is `claude/handoff/stores.md`.

| File | What |
|---|---|
| `native/capacitor.config.json` | id, name, colours |
| `native/build-www.js` | copies `public/` into `native/www` with four differences, listed in its header |
| `native/phone.js` | the layer between the pages and the phone |
| `native/ios`, `native/android` | the two projects. Portrait, phone only |
| `native/make-assets.js` | draws the icons and the splash from the same mark as `public/icon.png` |
| `native/smoke` | what `.github/workflows/native.yml` does on a simulated iPhone and Android |
| `native/ios/archive.sh`, `send.sh` | the release build, then its signing and sending; `.github/workflows/testflight.yml` runs both |
| `worker/native.js` | lets the two apps read `/api/*` |

## Working on it

`cd native && npm ci && npm run sync`, then open `native/ios/App/App.xcodeproj` in Xcode or `native/android` in Android Studio.
Node 24. A change in `public/` reaches an app only with the next `npm run sync` and a new build.
`npm run sync` writes the config into both projects; the id itself is also in `project.pbxproj` and `app/build.gradle`.

**The repository is public.** Keys, profiles and keystores are never committed (`native/.gitignore`, and the test looks for them).

## What the phone layer does

- **Server.** The pages ask for `/api/…`; the layer sends it to `https://overhuman.app`.
- **Data without a connection.** Everything is on the phone, as on the website. iOS may empty a web view's storage when the
  phone is short of room, so all of `localStorage` is also written to the app's own files, two in turn, outside iCloud and
  Google backups. Found empty at a start, it is put back. Photos live in IndexedDB and are not copied yet.
- **Back on Android.** One step in the app; at a tab's own page the app steps aside.
- **Safe areas.** The pages already keep clear of them; the page is drawn edge to edge. Android web views older than 140 get
  the room from Capacitor's SystemBars, and the strips behind the clock and the gesture bar take the page's colour (`BarPaint.java`).
- **The site's own pages** (privacy, terms) open over the app from the site.
- **Planned workouts on the Apple Watch.** A small plugin of ours (`native/ios/App/App/Watch`, registered in `AppBridge.swift`)
  hands the week's planned rides, runs and swims to the watch's own Workout app through Apple's WorkoutKit. From iOS 17; on an
  older iPhone the plugin is not there and neither is the row. The page builds the steps (`domain/watch-workout.js`) and sends
  the whole list each time; the plugin adds, replaces and takes off by the plan's id. Job `watch` of `native.yml` builds every
  ready workout with Apple's own types on a Mac (`native/ios/watch-check`). Not seen on a real watch yet.

## A build in TestFlight

`testflight` in GitHub Actions, started by hand, from main only. It signs with a certificate Apple keeps, so no certificate or
profile is made or stored by us, and marks the build for our own testers only: it cannot reach the App Store.
Until the four values below are there it stops at its first step.

Once, by Ivan (values are typed into Apple and GitHub only, never into a chat or this repository):

1. Apple Developer → Identifiers: App ID `app.overhuman`, explicit. One capability is ticked, Sign in with Apple, the same
   App ID the website's sign-in needs. The app itself uses no capability yet, so nothing else is ticked for this build.
2. App Store Connect → Business: accept the agreement if it asks. Then Apps → New App: iOS, name, English (U.S.),
   `app.overhuman`, any SKU.
3. App Store Connect → Users and Access → Integrations → Team Keys: a key with the role Admin (on Apple's forum a lower role is
   reported as refused when signing with a certificate Apple keeps). The `.p8` is downloaded once.
4. GitHub → Settings → Environments → `testflight`, deployment branches: `main` only. Its secrets: `APPLE_TEAM_ID`,
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (the whole text of the `.p8`).
5. App Store Connect → the app → TestFlight → an internal group with Ivan in it. No review for it; a build lasts 90 days.

Every build after that is one run of the workflow. The key can do much in the Apple account: if it is ever seen by anyone,
revoke it in the same place and make a new one. The workflow has not been run with real keys yet.

## Bluetooth: a trainer and the sensors

- `native/phone-ble.js` gives the web part `OverhumanShell.ble` (the contract: `docs/team/specs/store-shell.md`) over
  `@capacitor-community/bluetooth-le`. What is done with it is in `public/js/data/trainer.js`: one list of devices for every screen.
- iPhone: `NSBluetoothAlwaysUsageDescription` in both languages and the background mode `bluetooth-central`, so a workout goes on
  with the screen off. App Review asks what the mode is for: a trainer and a heart-rate strap during a workout.
- Android 12 and later: `BLUETOOTH_SCAN` (never for location) and `BLUETOOTH_CONNECT`; before it Bluetooth needs the location
  permission. `RideHoldService` is a foreground service of the type `connectedDevice` with a quiet notification, on only while a workout
  with a device runs. Google Play wants this type declared in the Console, with a short video.
- Not proven until a phone does it: that the steps change with the screen locked, on either system.
- On a computer or Android in Chrome the same screens open after one visit to `/?trainer`; the site does not show them otherwise.
- The release waits for the Bluetooth SIG's answer (`docs/partner-applications.md`).

What to try on a real trainer, about 25 minutes:

1. Update the trainer in its maker's app, then close that app and every other one that may hold the trainer.
2. Sport > Bike > Trainer and sensors > Find. Turn the pedals. The trainer and the strap: green, with live figures.
3. Turn Bluetooth off and on: the words change, both come back by themselves.
4. Start a threshold workout. The watts climb to the target in a few seconds, not in one jerk. Load + and −: they move.
5. Pause: the pedals are free. Go: the watts come back.
6. Stop pedalling for 3 seconds: free. Pedal again: they climb.
7. Unplug the trainer in the middle of a step, plug it in: "connection lost", the clock goes on, the same watts come back.
8. Lock the phone before a step ends: does the next one start on time?
9. The switch "Trainer follows the workout" off: free pedals, the watts are still shown.
10. Finish, save: average watts, pulse, laps and the chart are there. A Garmin watch recording the same ride: one workout, not two.

A treadmill, a rower, a cross trainer, a stepper or a stair climber (read only, the app never sets anything on them), about 10 minutes
each:

1. Find it in the same list. It shows its own picture and, once connected, its figures: a treadmill its speed to a tenth and the
   incline, a rower its watts and strokes a minute, a stepper its steps a minute.
2. Compare with the machine's own screen for a minute: speed, incline, distance, time, pulse from its grips. Note any field that is
   off or missing, with the machine's make and model.
3. A treadmill: walk at 5 km/h, then run at 10 at 2 %. If the incline, distance or pulse look wrong while the speed is right, the
   machine sends its pace in two bytes (a newer reading of the specification, S602): say so.
4. A rower: the pace a 500 m and the watts while rowing; 0 W and no pace at rest.
5. With a bike trainer connected too: a bike ride keeps the trainer's figures, the treadmill's never take their place.

A Concept2 PM5 on a rower, a ski machine and a bike machine (read only, through its own profile), about 10 minutes:

1. Wake the monitor (press a button), then Find. It shows with its own name, «PM5» and its serial. If it does not show at all, it does
   not advertise its base UUID CE060000 (`BLE_C2`, `domain/ble.js`): say so, the search then has to go by name.
2. Connect, row 2 minutes. Its picture follows the machine (rower, ski, bike). Watts, strokes a minute, speed and the pace a 500 m
   match the monitor's screen; a heart-rate strap paired with the monitor shows its pulse.
3. Rest a minute: the watts fall to 0, nothing breaks.
4. Some monitors also offer the standard Fitness Machine profile: it must still be read once, not twice.

## Not done yet, in this order

1. Sign in with Google and with Apple. In the app only the code by letter shows: Google refuses its page inside an app, and
   Apple (4.8) wants an equal private sign-in beside Google's. Needs the Team ID, and an entitlement: then the archive
   itself has to be signed (`native/ios/archive.sh` stops and says so). The return into the app carries a one-time
   code, so it needs PKCE or a universal link: another app can claim a URL scheme.
2. Pro is shown on the website again (Ivan, 25 Dec), not sold yet. Before a store app ships, the stores' purchase rules
   come first: no prices of ours and no checkout of ours inside it.
3. Saving and sharing files: a web view does not download, so exports need the phone's share sheet.
4. Connecting Garmin, Wahoo and the others: the approval page opens in the browser and must come back into the app.
5. Links `overhuman.app/?add=…` opening the app; notifications (APNs, FCM); Apple Health and Health Connect
   (plan: `docs/health-store.md`). Bluetooth is written, see below; it has not met a real device yet.
6. Store texts, forms, the reviewer's sign-in. The privacy manifest names the one phone function we use that Apple asks a
   reason for (file dates, by the Filesystem plugin); what data we collect is still to be written in it and in the store form.
