# What the store app's shell gives the web app

`storeApp()` (`public/js/core/store-app.js`) says which store app this is. What only native code can do comes through one
object, put on the page before its own scripts run and read by `shellHas(name)`. Every member may be missing; the app then
does without it. A browser never reads it.

```js
window.OverhumanShell = {
  // iOS. Apple's own sheet (ASAuthorizationAppleIDProvider), scopes .fullName and .email; request.nonce = nonce, as given.
  // Rejects with {code:'canceled'} when the person closes the sheet, with anything else when it failed.
  appleSignIn({nonce}) → Promise<{identityToken, authorizationCode, givenName, familyName}>,   // strings, UTF-8

  // iOS. Apple's downloaded logo file for buttons with text (developer.apple.com/design/resources, "Sign in with Apple
  // Logo"), uncropped, as data: addresses. The web app draws the button around it and never the mark itself.
  appleLogo: {black, white},

  // The age range the phone's owner declared. iOS 26+: AgeRangeService.shared.requestAgeRange(ageGates: 16, 18), needs the
  // Declared Age Range capability (com.apple.developer.declared-age-range). `lower` / `upper` are lowerBound / upperBound
  // as they came, null for nil. Not shared: {declined: true}. An error or an older iOS: reject.
  // Asked after sign-in, before our own question, then about once a month.
  ageRange({gates: [16, 18]}) → Promise<{lower, upper} | {declined: true}>,

  // iOS 17+. The planned workouts of the week for the Apple Watch's own Workout app (WorkoutKit, WorkoutScheduler). `list` is
  // the whole of what is to stand there, in the shape of domain/watch-workout.js wtwPlan: what this app put there and is not in
  // it any more is taken off. ask: may show Apple's permission question. `on`: ids read back from the phone, not assumed;
  // lost: targets the sport has no alert for, by id ('power' | 'hr' | 'speed' | 'cad'); refused: 'full' | 'sport' | 'goal' | 'id'.
  // Built: native/ios/App/App/Watch, native/phone.js.
  watch: {sync({ask, list}) → Promise<{state: 'ok' | 'ask' | 'denied' | 'unsupported', on, lost, refused, max, named}>},
  // Bluetooth trainers and sensors (native/phone-ble.js; read by public/js/data/trainer.js). Services and characteristics are
  // whole lower-case UUIDs, bytes are Uint8Array.
  ble: {
    state() → Promise<'on' | 'off' | 'denied' | 'none'>,     // asks the phone's permission at the first call
    watch(cb),                                              // cb('on' | 'off'), each time it changes
    scan(services, cb) → Promise, stop() → Promise,         // cb({id, name, services}) for any device that has one of them
    connect(id, lost) → Promise<services>, close(id) → Promise,   // lost() when it goes by itself
    read(id, service, characteristic) → Promise<bytes>,
    write(id, service, characteristic, bytes) → Promise,    // with an answer
    notify(id, service, characteristic, cb) → Promise,      // notifications or indications, whichever it has
    settings(),                                             // where the person allows Bluetooth
    hold(on, {title, text}) → Promise,                      // Android: a quiet notification keeps the ride alive, screen off
  },
};
```

- Without `appleSignIn`, `appleLogo` or the server's secrets, the App Store app shows the code by email alone, no Google.
- Google's page refuses to open inside a web view: `/api/auth/google/start` has to open in the system's sign-in window
  (ASWebAuthenticationSession, Custom Tabs) and `/?signin=…` come back into the app.
- `ageRange` missing, rejected or declined: the app asks the date of birth itself, as in a browser (the app is 18 and over since 28 Dec). What it says only
  closes things: the younger of it and the account's own date wins. The server keeps one of three words, never the range.
- The shell alone can do the rest Apple describes for places with age laws (Declared Age Range, PermissionKit): read
  `requiredRegulatoryFeatures`, and after a significant change show `showSignificantUpdateAcknowledgment` to an adult or ask a
  parent through `SignificantAppUpdateTopic`, keeping a minor out until the parent agrees.
- When iOS reports that the Apple credential was revoked nothing has to be done: Apple tells the server, the session
  ends, and the app shows the sign-in screen at its next request.
