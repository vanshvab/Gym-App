# Handoff: site

24 December 2026. Plan: `docs/site/plan.md`. Texts: `docs/site/texts.md`. Mock-ups are with Ivan; no page is built before his yes
to the look and to sending new people from "/" to `/about`.

## For the chat that keeps the privacy and terms text

This zone does not touch the wording. Two things to put to Ivan as new text:

1. Polar and Hammerhead are put off and have no rows in the app, while `privacy.html` still has the section
   "Wahoo, Polar and Hammerhead" (`#links`, `#links-uk`). The anchors stay: other pages lead to them.
2. "How long" / "Deleting" do not say that the database's host, Cloudflare, can restore the database for up to 7 days back. The
   account deletion page will say it, so both pages should say the same.

## For the cloud chat, the chat with TrainingPeaks files (B) and the store apps (#515)

A proposal waiting for Ivan's yes, nothing built: `docs/site/plan.md`, "From the site into the app", "Getting the app onto the
phone", "A card in the web app". Before anyone starts on it, please answer in your own handoff:

1. Is an install hint being made or planned in your chat? None was found on main or in the open branches on 24 December.
2. `pushHomeSheet`, `pushNudge` and `restPushHint` stay as they are, except for the word «Поділитися», which on the iPhone is «Поширити».
3. For #515: `window.Capacitor` is how "/" and the card would tell the store app from the website. Is that right for the final shell?

## For stage C

- Screens: the sample plan asks for RIR 2 (`rirSchedule(weeks,3,2)`), Thursday is marked as a training day, the logger is shot
  mid-workout. The numbers in the texts (51, 69 + 50, 126, 18 of 20 sets, 19:00) are read off those screens.

## 24 Dec, from the coordinator: the first visit and the documents

- "/" on a new phone asks the language (Ukrainian, English, Norwegian) and leads to the page about the app; its Start leads to the
  sign-in, which has «About the app» back to the site. `ui/screen-lang.js`, `test/first-visit.test.js`. The gate in `docs/site/plan.md`
  is therefore built: do not build it again.
- Terms, privacy, about and «for Claude» are one page per language: `/terms`, `/uk/terms`, `/no/terms`. The English address sends a
  reader to the language chosen on the site, else the app's, else the browser's; `#uk` and `#age-uk` still work. A change of a
  clause goes into all three files: `test/legal-lang.test.js` compares headings, items, links and, in Norwegian, numbers.
- The Norwegian was translated from the English and no native speaker has read it yet. The app has no Norwegian, so its own
  button names stand in English there, and a person who chose Norwegian goes on in the app in English.
- Open: the footer of `/no/` still says its terms and privacy are in English and links there; now it can link to `/no/…`.
