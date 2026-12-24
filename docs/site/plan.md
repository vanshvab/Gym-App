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
3. there is no app state on the device (`overhuman.v1`, `meso.v1`);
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

## Pages

English at the root, Ukrainian under `/uk/`, each pair linked with `hreflang` and a language switch.
`/about` (home; partners already have this address), `/strength`, `/endurance`, `/food`, `/recovery`, `/connections`,
`/support`, `/delete-account`. `/privacy`, `/terms` and `/claude` keep their addresses, anchors, both languages in one
file and every word; they get the shared header and footer, contents, a search over sections and a language switch.
Also `404.html`, `robots.txt`, `sitemap.xml`, one picture for shared links per language.

Unknown addresses answer 200 with the app today, `robots.txt` and `sitemap.xml` included. `wrangler.toml` moves
from `single-page-application` to `404-page` in both `[assets]` blocks. The app has no paths of its own, only `/?…`.

## How it is built

- `scripts/site-build.js` writes plain HTML from the texts and one template; the HTML is committed. For privacy and terms
  it writes only between markers around the unchanged text.
- No outside scripts, fonts or counters. Fonts are the app's own. Script only for section search and the menu; without
  it every page still reads.
- Screens are shot from the real app with sample data, WebP, two sizes, width and height set, light and dark.
- The slot for App Store and Google Play buttons is in the template and is empty until there is a link to put in it.

## Tests

- "/": each row of the table above, driven through the running app, plus the script throwing.
- Service worker: install, offline start and update with the new `index.html`.
- Pages: committed HTML equals the generated one; every link, anchor and `hreflang` pair resolves; the legal text is
  byte for byte the same as before; no outside address is loaded; contrast, names, 44 px, no sideways scroll at 390 and
  1440 in both themes; the store slot is empty.
- `delete-account` against `worker/account.js`: a table the code erases or keeps that the page does not cover is red.
- After the release: status codes and headers on overhuman.app.

## Touches other zones

`public/index.html` (shared: the script and the tags for shared links), `wrangler.toml` (tech), the skip list of the
phone shell's build (PR #515), the tests that read `about.html`.

## After the launch

Norwegian for three pages only: home, support, account deletion.

## Order

The account deletion page describes the steps of PR #539 (one page, Delete, the code), so it is published after #539 is live.
