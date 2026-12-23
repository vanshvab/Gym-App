# Polar, Hammerhead, Wahoo — the applications, ready to paste

For the owner: only they can sign (each is an agreement in their name), and the keys go into the server by their own hand, never
into a chat, a file or a commit. Garmin has its own page, `garmin-application.md`. The plan is `docs/team/specs/devices.md`.

Read on the services' own pages on 22 December 2026; the quotes are theirs. Forms behind a login were not opened, so a field may be
called something else. **Nothing below is built yet:** the address each service calls back is made with its code, so apply first where
a review takes time (Wahoo), and create the Polar and Hammerhead keys when the code is started.

## Коротко для Івана

| Сервіс | Що дає | Як подати | Коли |
|---|---|---|---|
| **Wahoo** | заїзди з велокомп'ютера, заплановані тренування на нього | заявка з розглядом, строк не названо | зараз, бо чекати |
| **Polar** | тренування, сон, HRV; лише те, що з'явилось після підключення | сам створюєш ключ, без розгляду | коли почнемо код |
| **Hammerhead Karoo** | заїзди, заплановані тренування на нього | сам створюєш ключ, без розгляду | коли почнемо код |

Усі три зараз безкоштовні, і кожен лишає за собою право це змінити.

## 1. Texts for every form

**Name:** OVERHUMAN · **Website:** `https://overhuman.app` · **Privacy policy:** `https://overhuman.app/privacy.html`
**Company, address, contact:** as on the privacy page; an email address on the app's own domain.

**Short description**

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans and logs training and food, and counts every sport in
> one training load. It is a web app at overhuman.app, in English and Ukrainian, with native apps planned.

**Why the data**

> With the person's consent we read their completed workouts so that they stand in one training history, once each, and count in the
> training load and recovery the app shows. The person chooses to connect, sees where each workout came from, and can disconnect at any
> time. We do not sell data, show advertising or use the data to train AI models.

Do not add a claim about something the app does not do yet (a coach's view, sending workouts, AI): say "planned" or leave it out.

## 2. Wahoo — apply first

- **Where:** `https://developers.wahooligan.com` → register an app. "Wahoo Fitness is currently limiting use of the API to those who request it."
- **Two applications.** "A Sandbox app cannot later be converted into a Production app." Ask for Sandbox now; Production once it works.
- **Who:** a sole proprietor may apply (agreement §2).
- **Scopes:** `workouts_read`, `offline_data` (needed for their notice of a new workout), `plans_write`, `workouts_write`. Not `email`, routes or power
  zones: what is not needed is not asked for.
- **Purpose, to paste:**

> We read completed rides (the summary and the .FIT file) into the person's training history, and send structured workouts the person has
> planned to their ELEMNT for the day they chose. When a person revokes access we delete all data that came from Wahoo.

- **Ask in the same message:**

> 1. §10 encourages caching while §7(iii) forbids to store user information. May we keep a person's workouts in that person's own history for
> as long as they stay connected?
> 2. §7 mentions competing services. Our app also lets people connect a Garmin account. Is that acceptable?

- **What we must do:** delete everything on revoke (§8), use their logos as the Media Kit says (§5), a link to the person's Wahoo account (§7), tell them of a
  breach within 24 hours (§6). Connected workouts must not carry a charge (§7), so this connection is never a paid feature.
- **Limits:** a workout done in another app is not given to us; a planned one shows on the device from today to six days ahead.

## 3. Polar

- **Where:** `https://admin.polaraccesslink.com`, with an ordinary Polar Flow account. "Any registered Polar Flow user can create API client."
- **Agreement:** https://www.polar.com/en/legal/polar-api-agreement (22 August 2025). "Free of charge", may change.
- **What we must do:** name Polar as the source of the data (§3.1.5), tell the person that we store it (§3.1.6), act only on the person's permission (§3.1.1).
- **Watch out:** §2.2 forbids a service "similar to or competing with Polar Ecosystem"; Polar may stop access "for any or no reason" (§8.3). So nothing in the app
  may depend on Polar alone.
- **Limits:** only workouts uploaded after the person connects, and only the last 30 days; older ones come as files. Planned workouts cannot be sent.

## 4. Hammerhead

- **Where:** a developer account on `https://dashboard.hammerhead.io`, then the name, the description, an SVG logo and their licence. Questions:
  `hammerhead.integrations@sram.com`.
- **Scopes:** `activity:read`, `workout:write`.
- **Licence** (22 May 2025): free, may change; they may end it "at any time and for any reason" (§12). Nothing is said about storage, a coach or AI, so our own rules hold:
  consent, deletion on disconnect, no AI without a separate yes.
- **Limits:** rides back in time are given; a planned workout goes as .ZWO or .FIT (`domain/workout-file.js` writes both).

## 5. Not now

- **Withings:** people who registered after 12 October 2026 need its paid membership; its terms forbid AI use and showing data to a coach.
- **Zwift:** its queue is closed until spring 2027. Until then, files.
- **WHOOP, Oura, Google Health:** limits on AI or on keeping data, or a paid yearly check.
- **Strava:** its rules allow neither a coach's view, nor AI, nor keeping data past 7 days.
