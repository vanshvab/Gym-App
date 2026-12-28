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
   (plan: `docs/health-store.md`); Bluetooth.
6. Store texts, forms, the reviewer's sign-in. The privacy manifest names the one phone function we use that Apple asks a
   reason for (file dates, by the Filesystem plugin); what data we collect is still to be written in it and in the store form.
