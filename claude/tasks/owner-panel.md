# Owner panel: statistics, errors, limits, audiences (Ivan, 11 Dec)

**Goal:** Ivan sees how the app is used, where people get stuck, what breaks, whether limits are close, and what the audience looks like. He can write to people who agreed to it.

**Scope (Ivan, 11 Dec):** Hevy is the reference point, but we may collect MORE, as long as it breaks no law (GDPR, ePrivacy / ekomloven, markedsføringsloven) and no store rules (Apple App Review 5.1, Google Play User Data).
- Hevy's App Store disclosure lists purchases, contact info, contacts and usage data linked to the person.
- **The limit:**
  - every data type has a clear purpose and a lawful basis (consent or legitimate interest — the lawyer confirms);
  - it is declared in the store disclosures and privacy.html;
  - it can be deleted.
- **Not allowed, whatever the reason:**
  - tracking across other apps or sites (it would need ATT);
  - selling or handing data to third parties;
  - health data in analytics;
  - collecting without a declared purpose.
- 🛡 and 📱 check every new data type before code.

**Order:**
1. 🧭 Fable — spec and IA.
2. 🛡 Opus — server, privacy, legal check before code.
3. 🎨 Opus — screens.
4. 🔍 — check.

**Payoff:** high. Without data, product decisions are guesses.

## What the panel shows
1. **Usage:**
   - DAU / WAU / MAU, new accounts, retention day 1 / 7 / 30;
   - sessions and their length;
   - installed as a PWA or not.
2. **Paths and screens:**
   - opens, closes, transitions between screens;
   - funnels: first run → first workout → first week; food → first entry;
   - where people leave.
3. **Errors and problems:**
   - client errors (JS errors, failed API calls, slow screens) and server errors, grouped and counted, with version, device and screen;
   - no personal content: PII is stripped before sending.
4. **Limits and costs:**
   - AI per day / month against AI_DAY_USD and AI_DAY_USD_MAX;
   - Cloudflare (Workers requests, D1, R2/KV) through the official Cloudflare API;
   - the Resend quota;
   - Garmin API limits;
   - warnings at 50 / 80 / 100 % (alerts by email already exist; reuse them).
5. **Audiences, aggregated only:**
   - how many people use gym, bike, running, swimming, triathlon;
   - goal (bulk / cut …);
   - age bands (18–24, 25–34 …);
   - country / region;
   - language;
   - Garmin connected or not.
   - Every group must contain at least 5 people (k-anonymity); smaller groups are not shown.
6. **Feedback:**
   - reports (the safety.js owner view already exists);
   - user feedback, if a "Report a problem" form is added (a separate item).

## Privacy and stores (before code — 🛡 + 📱, a legal question)
- **Access:**
  - owner only (OWNER_EMAIL, checked on the server, as in safety.js);
  - every panel view goes to an access log.
- **Product analytics** (paths, screens):
  - in Norway and the EU this needs consent (ePrivacy / ekomloven § 3-15);
  - a separate "Help improve the app" switch, off by default, asked once with a clear explanation.
  - Error reports without content can rely on legitimate interest, with a note in privacy.html (lawyer to confirm).
- **Health data** (cycle, body, food, notes) never goes into analytics; only aggregated, impersonal categories do.
- **Our own analytics on our server** (D1), with no third-party trackers, so no ATT on iOS is needed.
  - The store disclosures (Apple App Privacy, Google Data safety) are updated: "Analytics, not linked to tracking".
- **Emails to audiences:**
  - only to people who separately agreed to marketing letters — Norwegian markedsføringsloven § 15 requires prior consent;
  - every letter has a one-tap unsubscribe;
  - service letters (login, deletion) are separate.
  - Sent through Resend from overhuman.app.
  - Segments come only from aggregated categories; no content.
- **Retention:**
  - raw events kept 90 days, then aggregates only;
  - deleting an account deletes its events.
- **privacy.html:** a new section, both languages.

## Technical notes
- **Events go through one client-side function** (e.g. `track(name, props)`):
  - a whitelist of event names and fields, no free text;
  - batches with retries, offline queue;
  - nothing at all when consent is off.
- **Errors:**
  - `window.onerror`, `unhandledrejection`, and api.js failures, plus the worker's catch blocks;
  - deduplicated by fingerprint.
- **Storage:**
  - D1 tables created idempotently in both environments (schema.sql);
  - aggregation by a scheduled Worker (cron).
- **Panel route:** /api/owner/*. Order: auth → rate limit → validation (rule 2). The response contains aggregates only.
- **Screens:**
  - a separate entry visible only to the owner (in "More");
  - every number with details on tap (rule 16);
  - Graphify to find every place where errors and events must be hooked in.

## Tests
- A non-owner gets 403 on every /api/owner route.
- With consent off, no event is sent (negative).
- Groups smaller than 5 are not shown.
- Deleting an account removes its events.
- A real error is caught and grouped.
- An email goes only to people who agreed, and unsubscribe works (Resend contract test).

---

# Nutrition hints while logging (Ivan, 11 Dec — in the queue, not urgent)
**Spec:** 🧠 Fable (rules and thresholds with sources). **Implementation:** 🍽 (diary) + 💊 (targets). **Text:** 🌐.

**Practical and calm hints, by rules, no AI.** They show up in the diary or right after an entry, at most one at a time. Examples:
- "Training in 2 h, and since the morning only 150 kcal — add 30–60 g of carbs" (from the schedule and calendar; B2 numbers from 🧠);
- "Protein: 60 g short, 2 meals left";
- "A meal was skipped — the rest of the day is spread over the remaining meals" (dayTargets already redistributes; show it);
- after a workout: "Protein in the next 2–3 h is in the plan" — only if the person has it in their plan.

**Never:**
- calling food "bad", "harmful" or "junk", or any moralising (the existing food-junk is for the person's own categories, not for judgement);
- hints that push eating less than the floor (dietFloor) or encourage restriction;
- hints about weight after every entry.

**Control:**
- hints can be turned off with one switch (rule 8 saving);
- frequency is limited (no more than N a day);
- "Don't show this kind again".

**Safety:** if the B3 low-energy warning is active, the hints only help the person eat enough and never cut.

**Data:**
- uses numbers and times from the diary, the day schedule and the calendar;
- the names of foods do not go to AI (rule 2);
- the content of a hint is a code; the text is written on the client (rule 14).

**Tests:**
- each rule on real diary days (anonymised);
- no hint below the floor (property);
- the switch → reload → stays off;
- both languages.

---

# Undo toast: swipe to dismiss (Ivan, 11 Dec)
Sent to 🎨, after the current beta fixes.
- Swipe up or sideways hides it; the action stays.
- It still shows for 4–5 s.
- One implementation for the whole app.
