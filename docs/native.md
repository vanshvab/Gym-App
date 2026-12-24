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
  the room from Capacitor's SystemBars.
- **The site's own pages** (privacy, terms) open over the app from the site.

## Not done yet, in this order

1. Sign in with Google and with Apple. In the app only the code by letter shows: Google refuses its page inside an app, and
   Apple (4.8) wants an equal private sign-in beside Google's. Needs the Team ID. The return into the app carries a one-time
   code, so it needs PKCE or a universal link: another app can claim a URL scheme.
2. Pro is hidden and postponed without a date (Ivan, 24 Dec); its code stays. The apps show no Pro marks, prices or
   checkout. If it ever returns, the stores' purchase rules come first.
3. Saving and sharing files: a web view does not download, so exports need the phone's share sheet.
4. Connecting Garmin, Wahoo and the others: the approval page opens in the browser and must come back into the app.
5. Links `overhuman.app/?add=…` opening the app; notifications (APNs, FCM); Apple Health and Health Connect; Bluetooth.
6. Store texts, privacy manifest, forms, the reviewer's sign-in.
