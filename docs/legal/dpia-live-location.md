# DPIA: live location for family (29 Dec 2026)

A data protection impact assessment under GDPR Art. 35. The feature is the place and the way, live, during a recorded workout
(`worker/live.js`, `public/live.html`). Datatilsynet's list of processing that always needs a DPIA includes location data
combined with other personal data. Written by Claude and checked by a Fable review thread
(project files `family-live-2026-12-29/fable-check.md`). **No lawyer has read it.** The feature stays off
(`LIVE_OPEN = false`) until Ivan says yes to the finished whole.

## 1. What is processed, and why
- **Purpose.** People who care about someone should be able to find them if they fall or get lost on a run, ride, walk,
  hike or ski day (Ivan, 29 Dec: «щоб можна було знайти і зрозуміти, куди йшов»).
- **The person sharing.** Their places from Start to Finish of one recorded workout: latitude, longitude and time, at most
  one every 10 s. Also the sport, the distance, the time, and who they picked to see it.
- **Viewers in the app.** Members of the sharer's OVERHUMAN family. Nothing new is stored about them.
- **Relatives without the app.** Up to 5 email addresses, and whether each address said yes or stopped the letters. A name
  written beside an address stays on the phone. Each map link is kept only as a hash and is sent in a header, never in an
  address. There is one stable stop key per address and sender, so a stop from an old letter still works. Letter counts
  are kept per address hash for one day.
- **What is never processed.** Heart rate, health data, weight, a history of places, or analytics on the page.

## 2. Lawful basis
- **The sharer's place:** consent, Art. 6(1)(a) and Art. 7. It is asked separately and off by default; the version and
  date are kept; it can be stopped as easily as it was turned on.
- **Relatives' addresses:** legitimate interest, Art. 6(1)(f). The sharer has an interest in safety, and the impact on the
  relative is low: an address only, used for nothing else. The asking letter gives the Art. 14 information, and every
  letter carries the right to object (Art. 21). No map reaches an address before its own yes.

## 3. Necessity and proportionality
- **Minimisation.**
  - Only one workout's points are kept on the server.
  - New points are taken for at most 24 h from Start.
  - Everything is deleted at Finish or Stop. If neither comes, it is deleted 72 h after the last signal.
  - The 72 h is so that a search the next day still has the last place.
  - A stub saying "finished at …", with no place, is kept for 24 h.
- **Deletion.** The cron sweep (`liveSweep`) runs every time and on every call.
- **Backups.** Cloudflare D1 Time Travel keeps a recovery copy for 7 days. It is never restored to read places.
- **Not elsewhere.** The data is not in the account copy, the backup file, the history, logs or AI.

## 4. Risks to people, and what reduces them
| Risk | Likelihood / severity before | Measures | After |
| --- | --- | --- | --- |
| Someone else sees the place (a mistyped address, a forwarded letter) | possible / high | yes first, before any map; a link per workout and address, 192 bits, hash only; it dies at Finish, Stop or after 72 h; the letter asks not to forward it; noindex, no-referrer, no outside resources | remote / high |
| Stalking by a family member | remote / high | the sharer picks the viewers for every workout; off by default; a visible sign while sharing; stop with one tap | remote / medium |
| A false sense of safety | possible / high | "not an emergency service", the 112 sentence on the map and in letters; "last signal at …" instead of a dot that pretends to be live | possible / medium |
| Letters as spam or advertising | possible / low | at most 12 a day per address from all senders together; one asking letter a week from one sender, even if the address is added and removed again; no advertising and no install invitation (markedsføringsloven §15); a stop page plus List-Unsubscribe-Post | remote / low |
| Mail scanners stopping or confirming by opening links | likely / medium | yes and stop need a POST from a button; a GET does nothing | remote / low |
| Breach of the database | remote / high | only the current workout is held, links as hashes, rate limits, and a test that a stranger gets nothing | remote / medium |
| A processor learning places | possible / medium | Resend carries only the letter with the link, never places; open and click tracking off (an owner step) | remote / low |

## 5. Processors
- **Cloudflare:** Workers and D1, EU and US, under its DPA and the SCCs.
- **Resend:** letters, under its DPA. Both are already listed on the privacy page; the Resend line names the relatives' letters.

## 6. Before switch-on
- [ ] Ivan's yes to the finished screens and the wording, recorded in `docs/ground-rules.md` as the exception to the
  24 Dec «track stays on the phone» rule.
- [ ] The privacy.html lines in EN, UK and NO; the consent kind `live` with a version.
- [ ] Resend open and click tracking off for the sending domain.
- [ ] The store app: background location from Start to Finish only, with the store disclosures.
- [ ] A lawyer's read is advised before a wide launch (`docs/legal-questions.md`).

Residual risk after these measures: low to medium. Prior consultation with Datatilsynet (Art. 36) is not needed.
