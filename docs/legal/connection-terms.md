# What each connected service asks of us

Read on 24 December 2026 for Ivan's decision of that day. This is a reading of the agreements, not legal advice. Each
claim names the clause it comes from. The code side is `worker/links.js` and `docs/links.md`.

**Which texts were opened.** Polar, Hammerhead, Wahoo and Intervals.icu: the whole agreement was read. Not opened:

- Polar's Brand Guidelines. The link the agreement gives, on `polar.design`, answers "not found", and so does `polar.com/en/legal/polar-brand-guidelines`. Asked for in the letter (`docs/partner-applications.md`).
- Hammerhead's developer page (`shop.sram.com/pages/hammerhead-developer-platform`) and its help article on developer
  accounts refuse automated reading. The agreement itself did open.
- Hammerhead's and Wahoo's guidelines for their marks (Wahoo calls it the Media Kit).

## Side by side

| | Polar | Hammerhead (SRAM) | Wahoo | Intervals.icu |
|---|---|---|---|---|
| Text | [Polar API agreement](https://www.polar.com/en/legal/polar-api-agreement), 22 Aug 2025 | [API License Agreement](https://support.hammerhead.io/hc/en-us/article_attachments/42752245991835), 22 May 2025 | [API Agreement](https://au.wahoofitness.com/wahoo-api-agreement), undated | [API Terms](https://www.intervals.icu/api-terms/), in force 31 Dec 2026 |
| Telling them of a breach | No term stated. GDPR still applies | No term stated. GDPR still applies | Within 24 hours of finding out | Without undue delay, within 24 hours where reasonably possible (8.3) |
| Passing data to others | Only with the person's explicit permission (3.1.1) | Nothing said about people's data; consents are on us (4) | Never disclosed to a third party, "even if" the person consents | Allowed within the person's permission and the source's own limits (4.2, 6.1, 7) |
| AI | Not named. It is an outside party, so 3.1.1 applies | Not named | Not named. It is a third party, so no | Allowed if disclosed (10.3, 10.4) |
| Deleting | Access and tokens when the person leaves (3.3). All data when the agreement ends (8.4) | Only copies of the API and marks when the agreement ends (12) | All of the person's data when they end the link or ask. Anything Wahoo asks for within 48 hours | Not required by disconnecting alone (5.4); a person's valid request is |
| Brand | Name Polar as the source wherever its data or anything derived from it is shown (3.1.5). No use of the logo or name in marketing without written consent (7.4) | Marks only by their guidelines, never in advertising (2) | Must credit Wahoo with its links and logos. No press release naming Wahoo without consent | Name and logo allowed to show a real integration (11.1) |
| Who pays for claims | We cover claims about our app and its use of the data (5.6). Polar's own liability: at most €500 (10) | We cover all claims about our app (10). Theirs: the text still holds an unfilled template, "[FIFTY DOLLARS/[OTHER NOMINAL AMOUNT]]" (11) | We cover claims about our app. Theirs: at most $100 | We cover third-party claims caused by our breach (15.1). Theirs: at most £250 (14.4) |
| Price | Free now; they may start charging (6) | Free now; they may start charging (6) | Free now; they may start charging | Free now; a price must be accepted first (12) |
| Law | Finland, arbitration in Oulu | Illinois, courts in Chicago | Georgia, USA | see their text |

## Clauses that could stop us

**Polar and Hammerhead are put off** (Ivan, 24 December), because of the first two clauses here. No keys, no letters, no rows in the app; the code stays.

- **Polar 2.2:** the API may not be used "in creating a service similar to or competing with Polar Ecosystem". The app's
  main purpose must be to extend and improve the Polar user's experience. Our training log could be read either way: ask Polar.
- **Hammerhead 3(f):** the API may not be combined with software or services SRAM has not authorised. **3(h):** it may
  not replace the experience of the Karoo. Ask at hammerhead.integration@sram.com, the address the agreement gives.
- **Wahoo, competitors:** the API may not be used in an app that also supports a service competing with Wahoo's, as
  Wahoo alone decides. We also connect Garmin and Hammerhead. Asked in our letter of 24 December.
- **Wahoo, storing:** one clause forbids to "aggregate, cache, or store geographic location information or other user
  information"; another encourages caching. Asked in the same letter. Until they answer we store no location at all.
- **Wahoo, coaches:** showing an athlete's rides to a coach may count as disclosure. Asked in the same letter; until
  then coach accounts must leave these workouts out.
- **Suunto 11, subcontractors:** only with Suunto's written consent. Cloudflare is one, so nobody is connected before that consent.
- **COROS:** all data gone within 24 hours of disconnecting. Our 7 days for access ended on the service's side stay for Wahoo only; COROS gets its own term on the server (decided 24 December).

Suunto's and COROS's agreements were read on Ivan's side; these two lines are from the notes of 24 December, the rest of what they ask is in
`docs/partner-applications.md`.

## A training plan counted from a service's data, after the person disconnects

Read on 24 December 2026. The question: the plan of «Preparation» starts from numbers such as the usual week and the longest workout. The person
disconnects a service, and its data goes. May the plan already made from those numbers stay as it is?

| Service | Answer in the text | What it says | Text read |
|---|---|---|---|
| Strava (not connected, not planned as a source) | **Forbidden** | When the person revokes access: delete all Strava Data and all personal data derived from it, within 30 days at most (7.4). An exception exists where law or an agreement with the person requires keeping it longer | [API Policy](https://www.strava.com/legal/api_policy), in force from 1 June 2026 |
| Garmin | **Not stated**, close to forbidden | "Personal Data" includes "information derived from these or other data" (definitions). It is kept while the person has an account or until they use their right to delete, whichever is first (annex to the transfer clauses, "Period for which data will be retained"). Disconnecting is not named | [Agreement](https://developerportal.garmin.com/sites/default/files/Garmin%20Connect%20Developer%20Program%20Agreement.pdf), the public copy of October 2023; the definition is the same in the [copy of March 2026](https://www8.garmin.com/en-US/GARMINCONNECTDEVELOPERPROGRAMAGREEMENT/GARMINCONNECTDEVELOPERPROGRAMAGREEMENT_EN.pdf), which names Garmin China. The text shown in the portal decides |
| Wahoo | **Not stated** | On revoking access all "Personal Data pertaining to that user" goes, unless law or an agreement with the user says to keep it; on request or on leaving, "all Data about an end user". Derived data is not named; "Data" also covers what the app itself collects | [API Agreement](https://eu.wahoofitness.com/wahoo-api-agreement), undated |
| Suunto | **Not seen** | The agreement is given only to applicants. Our notes: delete on request and soon after disconnecting (5d, 5j). They say nothing about derived data | Notes of 24 December |
| COROS | **Not seen** | The API terms are given only to applicants; the help pages refuse automated reading. Our notes: all data within 24 hours of disconnecting. Nothing about derived data | Notes of 24 December |
| Polar (Later) | **Not stated** | When the person leaves: end the access and delete the tokens (3.3). Data goes when the agreement itself ends (8.4). Derived data is named once: Polar must be credited wherever it is shown (3.1.5) | [API agreement](https://www.polar.com/en/legal/polar-api-agreement), 22 August 2025 |
| Intervals.icu | **Allowed** | Disconnecting alone does not require deleting data (5.4, 6.4), nor "derived outputs already lawfully obtained" when access ends (16.2). Two limits: the person's own request, and data that came from another service under its own rules (2.6, 7). We read no workouts there | [API Terms](https://www.intervals.icu/api-terms/), in force from 31 December 2026 |

**Proposed, waits for Ivan's answer.** One rule for every service, unless its text or a written answer allows more: the plan does not stay as it was. It is counted again
without that service's numbers, or stops until the person gives their own. The details are in `docs/team/specs/preparation-model.md`.
A request to delete the data or the account deletes the plan as well, whatever the service.

## What the app does

| Rule | Where |
|---|---|
| No workout from Wahoo, Polar or Hammerhead reaches an AI, nor what one filled in on another workout | `worker/mcp.js`; the workout carries `via` |
| No location is kept: the .FIT passes through the server unsaved, and the reader does not read position | `worker/links.js`, `public/js/domain/fit.js` |
| Wahoo disconnected: its workouts go from the phone and from the account's copy | `linkPurge` in `public/js/data/links.js`, `linkEnd` in `worker/links.js` |
| Access ended on Wahoo's side: the same after 7 days, with the date shown, so the person can connect again. The agreement names no number of days; 7 is ours | the same two |
| Wahoo asks us to erase: within 48 hours | `WAHOO_ERASE`, below |
| Wahoo takes no place in the free plan's limit | `free` in `worker/links.js` |

Polar's and Hammerhead's workouts stay after disconnecting: their agreements ask for the tokens and the access to go, and they do.

### When Wahoo asks us to erase

`npx wrangler secret put WAHOO_ERASE`, with their user ids separated by commas, or `all`. The hourly run erases 20
accounts at a time, 960 in 48 hours. With `all` nobody can connect meanwhile. Before Wahoo is connected by about 900
people the number must be raised. Phones delete their copy when the app is next opened. Remove the secret afterwards
(`npx wrangler secret delete WAHOO_ERASE`).

## A data breach: who is told, and by when

The clock starts when we find out, not when the cause is clear. Send what is known and add to it later.

1. **Within 24 hours:** each service whose data or keys may be touched.
   - Garmin: the contact in the approval letter (`docs/garmin-application.md`).
   - Wahoo: wahooapi@wahoofitness.com.
   - Intervals.icu: the address in clause 8.3 of their terms; the page hides it from automated reading, so copy it by hand.
   - COROS, once connected: within 24 hours, at the address in its agreement.
   - Polar and Hammerhead name no term. We tell them in the same 24 hours anyway.
2. **Within 72 hours:** the data protection authority, where the GDPR asks for it (`docs/legal-questions.md`, question 23).
3. **The people affected**, without undue delay, where the risk to them is high.

Say: what happened and when, whose data and roughly how many people, what we have done, who to write to.
Then change the keys of the service (`docs/links.md`) and `LINKS_TOKEN_KEY`; the latter makes everyone reconnect.

## Before each one is switched on

Its keys stay unset until every line is done.

- **Polar** (Later): an answer on 2.2; the Brand Guidelines found and followed; "Polar" named wherever its data is shown, charts and totals included.
- **Hammerhead** (Later): an answer on 3(f); the guidelines for their marks.
- **Wahoo:** answers to the three questions of 24 December; their logo and link as the Media Kit asks; a link to the
  person's Wahoo account; a line in our terms that disclaims warranties on behalf of outside services.
- **Intervals.icu:** the application looks approved (24 December). Read the terms again on 31 December, when they come into force.
- **Suunto** (applied 24 December): its approval; written consent to Cloudflare (11); the "Suunto compatible" logo and a link to suunto.com on the connection screen; explicit consent; only the data a screen uses.
- **COROS:** deletion on the server within 24 hours; the watch's model beside the source; its permission before a coach sees anything.
- **All:** a parent's permission for the young (done by the cloud session).
