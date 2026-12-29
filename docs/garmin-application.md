# Garmin Connect Developer Program — the Starter application, ready to paste

Everything needed to request Starter access, set the app up once Garmin approves it, and check it end to end on
a real watch. The code side is in `docs/GARMIN.md`. Requirements were checked against Garmin's own pages on
10 December 2026; the links are under each point.

---

## 0. Before applying (checked again 22 December 2026)

- **Starter is for businesses.** The form says it is "intended for businesses, organizations and other commercial
  entities". The operator is now a registered sole proprietorship (*enkeltpersonforetak*), named with its number on the
  privacy page, so nothing holds the application back. Garmin does not say anything about the legal form.
  — https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/
- **Use a contact address on the app's own domain.** Developers report that free-mail and generic inboxes are turned
  down. This is their report, not one of Garmin's pages:
  https://github.com/the-momentum/open-wearables/blob/main/docs/providers/garmin-api-integration.mdx
- **The programme changed in autumn 2026** (page read again 24 December). Three tiers: Personal, Starter, Enterprise. Starter includes the Activity, Health and Training APIs, "Push only", history
  "Not included", "User Capacity Limited" (the number is not on Garmin's pages; press says 1,000).
  — https://developer.garmin.com/gc-developer-program/overview/
- **Read the agreement shown in the portal before accepting it, and save a copy.** The public text of 14 October 2026 has
  clauses that the version read on 10 December did not: Garmin may charge fees (§10.1), and §15.11 forbids to "create or
  maintain any AI model, AI system or AI generated knowledge base" with its data without written permission. The public
  PDFs name a Garmin company in China; the portal may show another version. If a fee is asked, stop and decide first.
- **One question to send with the application** (section 2.6).

---

## 1. The form

The answers in the order of the form as read on 23 December 2026 (business service, industry, vendors, business model) are in
`partner-applications.md`, section Garmin; where the two differ, that page is newer.

Garmin's form is drawn by JavaScript. The fields below are the ones Garmin's page text names; any field not listed
here is answered from the texts in section 2.

| Field | Answer |
|---|---|
| Company Name | *the ENK's legal name* |
| Company Website URL | `https://overhuman.app/about` |
| Company Privacy Policy URL | `https://overhuman.app/privacy.html#garmin` |
| Contact Name | Ivan *(surname)* |
| Job Title | Founder / Owner |
| Email | *an address on overhuman.app* |
| Phone | *+47 …* |
| Address | *the ENK's registered address, Voss, Norway* |
| Primary Sales Region | Europe |
| Technical Support Language | English |
| APIs | Health API, Activity API, Training API |
| Expected users | up to 900 (Starter's cap; the app enforces it) |
| Business model | section 2.3 |

---

## 2. Texts to paste

### 2.1 What the app is (short)

> OVERHUMAN is a training app for people who lift, ride, run and swim. It plans strength training by evidence-based
> volume (sets per muscle between minimum and maximum recoverable volume), logs workouts and food, counts endurance
> training in the same training load, and shows how recovery is going. It is a progressive web app at overhuman.app, used in English and Ukrainian.

### 2.2 Why Garmin data (long)

> We want lifters who wear a Garmin watch to see their recovery next to their training without exporting files.
> With the person's consent we read: daily summaries (steps, resting heart rate, stress, intensity minutes), sleep
> summaries (stages and score), HRV summaries (overnight average), stress details (Body Battery), and activity
> summaries (type, start time, duration, distance, heart rate, calories) for runs, rides and walks done beside
> strength training. We use them to show the person's own readings in the app: a recovery card, an activities
> list, and a rule-based weekly summary that, for example, flags a week of short sleep before adding training
> volume. We do not use GPS tracks or location. Data is delivered by Garmin's push notifications only.

### 2.2a Training API (workouts to the watch)

> Lifters can send a day of their strength plan, or the whole training block, to Garmin Connect so the workout runs
> on the watch: each exercise with its sets, target reps, suggested weight and rest. Exercises carry the FIT
> exercise category and name. A workout is sent only when the person chooses it and has allowed the transfer, with a
> link to Garmin's privacy policy. Changed plans replace what was sent, and deleted ones are removed.
>
> The same holds for planned rides, runs and pool swims from the person's own calendar: steps by time or distance, repeats,
> and targets for power, heart rate, pace and cadence, each on its date.

### 2.3 Business model

> Consumer app. No advertising, no data sales, no sharing of user data with third parties. Garmin data is shown
> only to the person it belongs to, inside the app.

### 2.4 Data handling (privacy, retention, deletion, security)

> - Consent: the person connects through Garmin's OAuth 2.0 PKCE consent page and chooses what to share. We never
>   ask for Garmin credentials.
> - Use: only to display the person's own data in the app. Never sold, never used for advertising, never passed to
>   a third party or to another product, and not sent to AI services.
> - Retention: summaries are stored on our server (Cloudflare Workers + D1, EU-reachable infrastructure) while the
>   person stays connected, so each of their devices receives them. Raw push messages are deleted as soon as they
>   are processed; the delivery log is deleted after 7 days.
> - Withdrawal: Disconnect in the app calls Garmin's Delete User Registration endpoint, deletes the tokens and every
>   Garmin record on our server, and the app removes the Garmin data from the person's devices. A Deregistration
>   push or a User Permissions change from Garmin removes what it covers in the same way. Account deletion does the
>   same.
> - Security: OAuth tokens encrypted at rest (AES-GCM), HTTPS only, webhook URLs carry a long random secret, every
>   request authenticated and rate-limited.

### 2.5 Attribution

> Garmin-sourced data is attributed as "Garmin [device model]" (or "Garmin" when the model is not known)
> directly beneath the title of each card and list that shows it, following the Garmin API Brand Guidelines.
> When a person downloads their own workouts as a table, or a backup of their own account, each workout from a Garmin device
> keeps that attribution in its row of the table. The app itself passes Garmin data to nobody.

### 2.6 A question to send with the application

> Our app has an optional AI feature that is off until the person allows it. We currently keep all Garmin data out of it.
> Please tell us whether §15.11(c) also covers showing one person's own readings to a language model, with that person's
> explicit consent, only to answer that person, with no training and no storage by the model provider. Until you confirm
> in writing, nothing changes. We would also like to know whether a coach the athlete has chosen may see the athlete's
> Garmin workouts inside our app, with the athlete's explicit and revocable consent.

---

## 3. After approval: the Developer Portal

Garmin's FAQ says a request is answered within two business days and that a typical integration takes 1 to 4 weeks.
The Health API page says approval gives access to an evaluation environment first.
— https://developer.garmin.com/gc-developer-program/program-faq/ · https://developer.garmin.com/gc-developer-program/health-api/

1. Create the app with **Starter Access**. Copy the client id and client secret, and put them straight into the
   secrets (section 5). They never go into a chat, a file or a commit.
2. **Redirect URL:** `https://overhuman.app/api/integrations/garmin/oauth/callback`
3. **Endpoints (API Tools → Endpoint Configuration):** for each summary below, the URL, with delivery type **Push**.
   `<S>` is the value of `GARMIN_WEBHOOK_SECRET`:

   | Summary | URL |
   |---|---|
   | Activities | `https://overhuman.app/api/integrations/garmin/webhooks/<S>/activities` |
   | Dailies | `…/webhooks/<S>/dailies` |
   | Sleeps | `…/webhooks/<S>/sleeps` |
   | HRV Summary | `…/webhooks/<S>/hrv` |
   | Stress Details | `…/webhooks/<S>/stress` |
   | Deregistrations | `…/webhooks/<S>/deregistrations` |
   | User Permissions Change | `…/webhooks/<S>/permissions` |

   Leave every other summary type off. The app does not use them, and data that is not needed is not collected.
4. Download the Health API and Activity API specifications from the portal. They hold the exact payloads. Compare
   their field names with `garminNormalize()` in `worker/garmin.js`, which is the one place to adjust.

**History (backfill) is not requested.** Starter's terms are "Push only" and "Historical data: Not included"; history
of one month or more is an Enterprise feature. The app says so on the Garmin screen ("earlier days are not
included") and makes no backfill call.
— https://developer.garmin.com/gc-developer-program/overview/

---

## 4. Garmin's rules and where the app meets them

| Garmin requires | Source | In the app |
|---|---|---|
| "Garmin [device model]" beneath or next to the title of a primary display, never in a tooltip or footnote; "Garmin" when the model is unknown | API Brand Guidelines (PDF, V 6.30.2025) | `garminSrc()`; top line of the Recovery card (`recAttr`); activity rows and detail; Garmin screen |
| Attribution on exports and on anything shared | same | The person's own table of workouts names "Garmin [device model]" in each row (`extOrigin`, `domain/export-tables.js`); nothing is shared by the app; the Claude connector leaves Garmin data out |
| Don't alter or animate the Garmin logo; full app name "Garmin Connect™", not abbreviated | same | Text only, no logo; "Garmin Connect" in full |
| No passing End User Data to a third party's product without Garmin's written approval (§5.2(o)) | Developer Program Agreement | `worker/mcp.js` `get_recovery` drops Starter readings and activities |
| No selling of End User Personal Data (§15.5); use limited to display in the app (§4.1(b)) | same | Privacy page; nothing sold, no ads |
| AI processing needs an AI Transparency Statement and explicit, withdrawable consent (§15.10) | same | Garmin data is kept out of AI: `weeklyRequest` drops recovery when the week holds Starter readings |
| Privacy policy, consent, easy withdrawal, data-subject rights (§15.4) | same | `privacy.html#garmin`; Disconnect; account deletion |
| Notice and explicit consent before data goes TO Garmin, with a link to Garmin's privacy policy (§4.5) | Developer Program Agreement | `ui/garmin-send.js`: asks once (`settings.garminSendOk`), links https://www.garmin.com/privacy/connect/; privacy page |
| Retention only for the account's life or until deletion is asked, whichever comes first; deletion afterwards | same, Annex A | Purge on disconnect, deregistration, permission withdrawal: server and every device |
| Call Delete User Registration when the app offers "Disconnect" or "Delete My Account" | OAuth2 PKCE specification | `release()` → `DELETE /user/registration` |
| Security program; tell Garmin within 24 h of a confirmed breach (§5.1(f)–(h)) | same | Tokens sealed; **breach contact: write to Garmin within 24 hours** (keep their contact from the approval mail) |
| 30 days' notice before a new display format of Garmin data (§6.6) | same | Before adding a new screen that shows Garmin data, write to Garmin |

Links:
- API Brand Guidelines: https://developer.garmin.com/brand-guidelines/api-brand-guidelines/ (the PDF: https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf)
- Developer Program Agreement: https://www8.garmin.com/en-US/GARMINCONNECTDEVELOPERPROGRAMAGREEMENT/GARMINCONNECTDEVELOPERPROGRAMAGREEMENT_EN.pdf
- OAuth2 PKCE specification: https://developerportal.garmin.com/sites/default/files/OAuth2PKCE_1.pdf
- Garmin's privacy policy, linked from ours: https://www.garmin.com/privacy/connect/

Not legal advice. These are the published terms as read on 10 December 2026; section 0 says what a newer text of October 2026 adds. The agreement Garmin sends with the
approval is the one that binds, so read it once before accepting.

---

## 5. Ivan's checklist

**A. Before applying**
- [x] Organization registered (section 0) and named on the privacy page.
- [ ] An email address on overhuman.app.
- [ ] Form filed with the texts from section 2.

**B. Secrets: on your own computer, in the repo folder, for BOTH environments.** Each command asks for the value;
type or paste it there, never in a chat.
```
openssl rand -base64 32      # → GARMIN_TOKEN_KEY   (keep a copy in a password manager: changing it disconnects everyone)
openssl rand -hex 24         # → GARMIN_WEBHOOK_SECRET

npx wrangler secret put GARMIN_CLIENT_ID
npx wrangler secret put GARMIN_CLIENT_SECRET
npx wrangler secret put GARMIN_TOKEN_KEY
npx wrangler secret put GARMIN_WEBHOOK_SECRET

npx wrangler secret put GARMIN_CLIENT_ID      --env legacy
npx wrangler secret put GARMIN_CLIENT_SECRET  --env legacy
npx wrangler secret put GARMIN_TOKEN_KEY      --env legacy
npx wrangler secret put GARMIN_WEBHOOK_SECRET --env legacy
```
Use the same four values in both. Only the environment that overhuman.app points at receives Garmin's pushes, but a
domain move must not lose the connections. The vars (`GARMIN_STARTER_MAX_ACTIVE_USERS`, `GARMIN_PERSONAL_EMAILS`,
`GARMIN_CAPTURE`) are already in `wrangler.toml` for both.

**C. In the Garmin Developer Portal**
- [ ] The redirect URL and the seven endpoint URLs from section 3, delivery **Push**, with the real `<S>`.

**D. End to end on your watch**
1. App → Profile → Garmin Connect → "Connect Garmin" → Garmin's consent page → allow → back in the app, the toast
   "Garmin connected".
2. The screen shows "Waiting for the first data…". Sync the watch in the Garmin Connect app (pull down on its
   main screen).
3. Within a minute or two, reopen the Garmin screen: it says "Last sync with Garmin: <time>" and "Garmin
   <your model>". Activities shows a run or walk, and the Recovery card shows sleep and HRV, with "Garmin <model>"
   at the top.
4. Check on a second device: the same data arrives by itself.
5. Withdraw HEALTH in Garmin Connect (Settings → Connected Apps → OVERHUMAN → permissions). After the app reopens,
   sleep, HRV and the day readings from Garmin are gone and the activities stay. Give it back.
6. Tap Disconnect: the Garmin data leaves the app on both devices, and Garmin Connect no longer lists OVERHUMAN.
7. To record real payloads for the tests: set `GARMIN_CAPTURE = "1"` (a commit to `wrangler.toml`, both
   environments), connect again, sync a day, download from the Personal API panel, follow
   `test/fixtures/garmin-push/README.md`, then set it back to `"0"`.

**D2. Workouts to the watch (Training API)**
1. In the portal, enable the **Training API** for the app; the consent page then also asks for workout import
   (permission `WORKOUT_IMPORT`).
2. Download the Training API specification from the portal and give it to the Garmin chat. Its one place in the code is
   `GW_API` in `worker/garmin-plan.js` (`put`, `del`, `find`); the queue around it is built and tested. The request body is
   written and tested against it, and only then is `GARMIN_TRAINING_ON = "1"` set (both environments). Until then the
   "Send to Garmin watch" row says honestly that it is not available yet.
3. **30 days' notice (§6.6):** before switching it on, write to Garmin (the contact from the approval mail) that the app
   adds a new way of showing and sending Garmin data: workouts to the watch, completed strength sets back in the log.
   Send it **the day the approval mail arrives**, not after the code is done: the 30 days are the longest step, and the
   code (step 2) fits inside them. Ivan sends it, or says yes to it being sent; the text, ready to paste:

   > Subject: OVERHUMAN — notice of new use of the Training API (Developer Program Agreement §6.6)
   >
   > Hello, our app OVERHUMAN (Starter access granted on *date*) will start using the Training API no earlier than
   > 30 days from today. A person who has connected Garmin and allowed workout import can send planned workouts from
   > our calendar to Garmin Connect: runs, rides and swims with their steps and pace, power or heart-rate targets, and
   > strength days with exercises, sets, reps, weight and rest. Each workout goes only after the person chooses it and
   > agrees to the transfer, with a link to Garmin's privacy policy; a changed plan replaces what was sent and a deleted
   > one is removed. Completed activities come back through the Activity API we already use, shown with "Garmin
   > [device model]". Nothing else changes in how Garmin data is shown. Please tell us if you need anything more.
   > *Name*, OVERHUMAN, *ENK number*

**D3. The day it is switched on (30 days after the notice, step 2 done)**
- `GARMIN_TRAINING_ON = "1"` in `wrangler.toml`, both environments; nothing in the app changes by hand. The planned
  workout's "Send to watch" sheet then shows Garmin's two switches ("This workout", "Send every new one automatically")
  first, and the file by cable stays as one row under them (`ui/watch-send.js` `wtBody`): wireless is the way, the
  cable is the spare.
- Check on Ivan's Fenix 8: send tomorrow's run, sync Garmin Connect, the watch shows it in its training calendar with
  its steps; run it; the activity comes back by itself and the calendar day turns done.
- Planned, not built: comparing each finished lap with its planned step (target against done).

**E. While it is "unverified"**
Developers report that Starter apps show as "unverified" on Garmin's consent page until Garmin reviews them, and
that new connections may be limited during that review. Tell testers to expect it.
