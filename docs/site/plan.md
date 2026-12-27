# The public site: plan

Ivan's task of 24 December 2026. State: mock-ups shown, nothing built. Code starts after Ivan's yes.
Texts: `texts.md` (made from `texts.js`).

## What "/" does

"/" stays the app. The file, `start_url`, the service worker and every return address keep working as they are.

Why the site cannot simply take "/": the session and the data are in the browser's storage, not in a cookie, so the
server cannot tell a new person from one who is signed in. The service worker installs from `./index.html`, which
Cloudflare redirects to "/"; a different page there would break the offline start and updates. Sign-in, partner
connections, invitations, program links and notifications all come back to `/?…`.

A short script at the very top of `index.html` sends a person to `/about` (Ukrainian browser: `/uk/about`) only when
every one of these is true:

1. the host is `overhuman.app` (not a preview, a test or the phone shell);
2. the address has no `?…` and no `#…`;
3. there is no app state on the device (`overhuman.v1`, `meso.v1`) and no mark `overhuman.app` (next section);
4. the app is not started from the home screen;
5. it is not the iPhone or Android shell;
6. there is a connection.

Anything else, including an error in the script, opens the app. "Start for free" and "Sign in" lead to `/?app`.

| Who opens "/" | Sees |
|---|---|
| signed in, or with data on the device | the app, at once |
| signed out, but used the app here before | the app's sign-in |
| installed on the home screen | the app |
| no connection | the app from the service worker |
| `/?signin=`, `/?signin_error=`, `/?inv=`, `/?prog=`, `/?add=`, `/?link=`, `/?garmin=`, `/?claude=`, `/?open=` | the app, as today |
| a new person, or a search engine | the site |

Costs: a new person loads the start of one extra page. Someone whose browser erased its storage sees the site first and
taps "Sign in". Taking the script out returns everything to how it was.
The alternative is to leave "/" alone and only link to `/about`: no risk, but a new person meets a sign-in form.

## From the site into the app (Ivan, 24 Dec, 13:26)

The main button leads straight into the app and is always at hand: in the header, and on a phone also in a bar at the
bottom once the first button has scrolled away. The page keeps room for the bar, so it covers no text.

| Who | Button | Leads to |
|---|---|---|
| no account and no records on this device | Start for free | `/?app`, the sign-in |
| signed in, or with records on this device | Open the app | `/?app` |
| the same, on a feature's page | Open the app | `/?app&open=<section>` |

- The label is read on the device from `overhuman.v1` (a session, or at least one record). A state alone is not enough: the
  sign-in screen writes one too. An iPhone keeps the storage of a Home Screen app apart from Safari's, so there Safari may
  still say "Start for free"; the button works all the same.
- Sections: `open=food` exists. Gym, endurance, recovery and connections need new targets in `openTarget`
  (`ui/pulse-ui.js`): `open=train` cannot be used, it is the reminder's address and plays the gym sound.
- **No way back to the site by itself.** The parameter alone does not hold: the app wipes `?…` from the address after the
  start, and a reload of the bare "/" would send the person to the site again. So the script on "/" leaves a permanent
  mark on the device, `overhuman.app`, the first time "/" is opened with any `?…` or `#…`. With the mark it never redirects.
- Tried on a prototype, the real app served as overhuman.app with nothing leaving the computer: a new person, the button,
  a reload, a bare "/" after the button, an invitation, a failed sign-in, a feature link, data on the device, the Home
  Screen, forbidden storage. No loop. Without the mark the invitation case does return to the site, so the test can fail.
  It becomes `test/site-gate.test.js`.
- **Built another way, 24 Dec** (Ivan: «перший раз сайт повинен запитувати мову», «Перший раз має бути промо сторінка, якщо це веб
  і я не зареєстрований»). There is no redirect script on "/": a phone that holds nothing gets the app's own first screen, which
  asks the language and leads to `/en/`, `/uk/` or `/no/` (`ui/screen-lang.js`, `test/first-visit.test.js`). Asked once; the
  sign-in keeps a link back to the site. Do not build a second gate.

## Getting the app onto the phone

One file, `docs/site/stores.json`, `{ "apple": "", "google": "" }`: an empty value is "not out yet". Each store is switched
on by itself, by its number or package name.

| Out | iPhone | Android | Computer |
|---|---|---|---|
| none | Home Screen steps | Install button | both, "App Store and Google Play: in preparation" |
| Apple only | App Store badge, Apple's banner | Install button | Apple's badge and QR, Install button |
| Google only | Home Screen steps | Google Play badge, Chrome's own offer | Google's badge and QR, Home Screen steps |
| both | App Store badge, Apple's banner | Google Play badge, Chrome's own offer | both badges, one QR |

- No waiting list, no collecting of addresses.
- Reasons named now: an icon, the full screen, a start without a connection, a notice when the rest is over.
- iPhone: Share, Add to Home Screen, Add. In Safari's newer layout Share is inside the page menu. Ukrainian names are
  Apple's own: «Поширити», «На Початковий екран». After that the person signs in once more, because the storage is separate.
- Install button: shown only when the browser sends `beforeinstallprompt`. Checked in Chrome: the app can be installed today.
  The site's pages link a manifest that starts the app, never the site. To be checked on a real iPhone in stage C.
- `id: "/index.html"` goes into the manifest before `start_url` is ever changed, or browsers take it for a new app.
- The QR and both badges on a computer lead to `/get`, which opens the store of the phone that scanned it. Drawn by the
  generator the app already has.
- Apple's banner: the `apple-itunes-app` tag on the site's pages, not in the app. Android: `related_applications` with
  `prefer_related_applications` in the site's manifest only; the app's own stays installable from the browser.
- Badges: the official files, unchanged, Apple's first and black, both 56 px high, a quarter of the height clear around them,
  credit line below. Apple allows its badge only for an app that is available, which is what the switch does. Apple's Ukrainian file is
  the English one; Google's Ukrainian file is still to be found.
- **Reasons after the launch are taken from what the released build does.** By `docs/native.md` of PR #515 the store apps do not
  yet have notifications, Google or Apple sign-in, connections or file export, all of which the web app has. Until they do, the
  site should not lead people from the web app to a store. Apple Health and Health Connect are not promised.

## A card in the web app: a proposal only

There is no install card today. Near it: the steps behind "Notifications" (`pushHomeSheet`), a card about messages in Friends
(`pushNudge`), and one line at the first rest (`restPushHint`).

- One calm card on Sport, above "Weeks", after the third finished workout. Android: Install. iPhone: Show how, which opens the
  existing steps.
- Never during a workout, never in an installed app or a store app, never on a computer, never beside another hint.
- Closed once, closed for good: a value in the settings, so it travels to the other devices. Installing closes it too.
- When a store is switched on, the same card names that store, one time.
- The existing steps say «Поділитися»; the iPhone says «Поширити». They should be corrected together with the card.

## The look: direction A, "the body" (Ivan, 24 Dec: «Клас. Все дуже подобається. Але ще треба фудтрекер»)

- One story down the home page: yesterday's ride lights the legs, "Where this hour comes from" (taken from direction C) shows the sum,
  today is upper body, food follows the training, what is left for today, recovery, connections, the pocket, questions.
- **What the food part may say.** The app shares the week's carbs between days by the kind of day (`dayTargets` in
  `domain/nutrition.js`, `fuelWeekKinds` and `carbSplit` in `domain/fuel.js`): more on a heavier day, less on a lighter one, the
  same total over the week, protein and fat unchanged. It does **not** add "burned calories" to the day, so no text says so.
  The example (294, 411, 411, 294 and 233 g, 2,170 g a week) is read off the running app with the sample data.
- A session planned ahead in the calendar does not move the day's carbs yet, so the site does not promise it.
- No weight-loss promises, no before and after. Recipe photos are the app's own, with the credit on the screen.
- **The figure.** There is no larger original of the app's figure. The site uses the same drawing enlarged four times on our own
  computer with an open model (ESRGAN through upscaler.js, MIT), then shown smaller than in the first mock-up. Nothing was sent to
  a service. The files on the site carry the same AI mark in their metadata as the original (the enlarging drops it, so it is put back), and the
  licence note goes in with the first code PR.
- **Charts and the rest** (Ivan, 24 Dec: «А круто, але графіки та інше теж мають бути»). Three screens more on the home page, one thought each:
  - "Twelve weeks on one line": fitness and fatigue, form, sets for chest with the 6 to 20 band, estimated best bench press, weight,
    sleep and HRV on one time axis, the lighter weeks shaded; under it the last week on the hour scale of direction B.
  - "Zones from your own 20 minutes": the power curve, the threshold, five zones and one structured workout.
  - "Machine taken? Here is a swap": the swap list, the ready programs, a sore spot, logging without a signal.
- The series are the app's own calculations on the sample data. The charts are drawn again for the site, larger, so that no label
  is under 15 px on a phone; in the app each has a screen of its own, and the caption says so. Rows are told apart by their name,
  thickness, dash or place, never by colour alone.
- On a phone the home page leaves food search, water and caffeine to the food page. Details belong on the pages below.
- **Only what works on main is shown.** Waiting for a merge, not on the site until then: gear (#532), where the threshold came from
  (#517), correcting a recorded workout (#541), TrainingPeaks files (#538), Intervals.icu (#530), the workout on a computer (#535),
  the phone apps (#515), Sign in with Apple (#536). Accounts for trainers and nutritionists do not exist yet: "in preparation".
- Not switched on before Ivan's yes: sending new people from "/" to the site, and the install card in the app.

## Pages

English at the root, Ukrainian under `/uk/`, each pair linked with `hreflang` and a language switch.
`/about` (home; partners already have this address), `/strength`, `/endurance`, `/food`, `/recovery`, `/connections`,
`/support`, `/delete-account`. `/privacy`, `/terms`, `/about` and `/claude` keep their addresses, anchors and every word. Since
24 Dec (Ivan: «Повинно бути окремо англ і окремо укр. І підлаштовуватись під мову браузеру», «Також треба норвезьку») each is one
page per language: English there, Ukrainian in `/uk/`, Norwegian in `/no/`, with the home page's language button
(`site/doc.css`, `site/doc.js`).
Also `404.html`, `robots.txt`, `sitemap.xml`, one picture for shared links per language.

Unknown addresses answer 200 with the app today, `robots.txt` and `sitemap.xml` included. `wrangler.toml` moves
from `single-page-application` to `404-page` in both `[assets]` blocks. The app has no paths of its own, only `/?…`.

## How it is built

- `scripts/site-build.js` writes plain HTML from the texts and one template; the HTML is committed. For privacy and terms
  it writes only between markers around the unchanged text.
- No outside scripts, fonts or counters. Fonts are the app's own. Script only for section search and the menu; without
  it every page still reads.
- Screens are shot from the real app with sample data, WebP, two sizes, width and height set, light and dark.
- App Store and Google Play: the switch above; nothing of them is on a page while it is empty.

## Tests

- "/": each row of the table above, driven through the running app, plus the script throwing.
- Service worker: install, offline start and update with the new `index.html`.
- Pages: committed HTML equals the generated one; every link, anchor and `hreflang` pair resolves; the legal text is
  byte for byte the same as before; no outside address is loaded; contrast, names, 44 px, no sideways scroll at 390 and
  1440 in both themes; the four rows of the store table, each phone shown only its own store.
- `delete-account` against `worker/account.js`: a table the code erases or keeps that the page does not cover is red.
- After the release: status codes and headers on overhuman.app.

## Touches other zones

`public/index.html` (shared: the script and the tags for shared links), `public/manifest.webmanifest`, `ui/pulse-ui.js` (section targets, the card), `wrangler.toml` (tech), the skip list of the
phone shell's build (PR #515), the tests that read `about.html`.

## After the launch

Norwegian for three pages only: home, support, account deletion.

## Order

The account deletion page describes the steps of PR #539 (one page, Delete, the code), so it is published after #539 is live.
