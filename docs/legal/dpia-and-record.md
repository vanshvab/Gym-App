# Record of processing and data protection impact assessment

**Status: DRAFT of 29 December 2026, written by Claude Fable from the code and `public/privacy.html`. Not signed by the
controller, not reviewed by a lawyer.** It becomes the controller's document when Ivan has read it, corrected it and put a
date under it. Until then it is a working paper.

- Why it exists: the whole athlete profile is treated as health data (`docs/ground-rules.md` 5.1), so the small-organisation
  exemption from the record does not apply (GDPR Art. 30(5)), and an impact assessment is required where health data, an AI
  reading of body photos, cycle data and a person's position are processed (Art. 35(3)(b), Datatilsynet's list).
- What keeps it true: `public/privacy.html` is held to the code by `test/docs-match-code.test.js`; this file follows the page.
  A feature that adds a kind of data changes the consent, the page and the matching row here in the same PR (ground rule 5.3).
- Open questions for a lawyer are in `docs/legal-questions.md`, sections 1–13.

## Part A. Record of processing (Art. 30(1))

**Controller:** Shvab Systems (enkeltpersonforetak), org. no. 931 868 535, Norway. Contact: hello@overhuman.app.
No data protection officer and no EU representative: not required at this scale (question 2 in `docs/legal-questions.md`).

| # | Activity | People | Data | Basis | Recipients (processors) | Outside the EEA | Kept |
|---|---|---|---|---|---|---|---|
| 1 | Account and sign-in | Users, 18+ | Email, name, nickname, Google or Apple ID, date of birth, session fingerprint | Art. 6(1)(b) | Cloudflare, Resend (sign-in letter), Google or Apple if chosen | US: Cloudflare, Resend, Google | While the account exists; session 180 days; code fingerprint 1 day |
| 2 | Copy of the app data in the account (sync) | Users who agreed | Training, food, body, sleep, heart rate, HRV, injuries, supplements and medicines with reminders, settings | Art. 9(2)(a) with 6(1)(a): consent `sync` | Cloudflare | US: Cloudflare | Until the consent is withdrawn or the account deleted, then at once |
| 3 | Cycle and "How's the day" in the account | Users who agreed to that question | Period days, flow, symptoms, ovulation tests, temperature; sleep, energy, mood ratings | Art. 9(2)(a): consent `cycle` | Cloudflare | US: Cloudflare | As 2 |
| 4 | AI features (explanations, weekly summary, plan, swap, import, label, food from a photo or a sentence) | Users who agreed | Numbers the app worked out; the photo, text or sentence the person chose. No name, email, notes, medicines, cycle, nothing from a connected service | Art. 9(2)(a): consent `ai`, each feature can be off | Anthropic (processor, no training) | US: Anthropic, SCCs in its DPA | Not kept by us beyond a 30-day answer cache; Anthropic up to 30 days |
| 5 | Body-fat estimate from photos | Adults who agreed on its own screen | Chosen photos, sex, age, height, weight, measurements | Art. 9(2)(a): consent `bodyai` | Anthropic | US | Photos not stored; the numbers stay with the body data |
| 6 | Voice to text | Users who turned it on | A recording up to 30 s | Art. 9(2)(a) where the sentence holds health data, else 6(1)(a) | Cloudflare Workers AI (Whisper) | US possible | Not kept |
| 7 | Friends, feed, chat, competitions, profile | Users who add friends | Workout summaries, comments, messages, profile blocks the person shows, 256 px photo | Art. 6(1)(b); weekly plan for friends: consent `plan` | Cloudflare | US | While the account exists; weekly plan 14 weeks |
| 8 | Safety of shared content | Everyone who shares a photo or text | The photo alone; words checked on the server against a list; reports with a copy of the content; blocks | Art. 6(1)(c) and (f) | Anthropic (photo check) | US | Check answer 30 days by fingerprint; reports while needed for the decision |
| 9 | Family and shared shopping list | Members of a family | List lines, who added them, name, nickname, photo | Art. 6(1)(b) | Cloudflare | US | Changes 30 days; the list until the last member leaves |
| 10 | Connected services (Garmin; Wahoo, Polar, Hammerhead as they open) | Users who connect one | The service's ID, encrypted tokens, summaries or workout files | Art. 9(2)(a): the connection itself | Cloudflare; the service | US | While connected; each service's own deletion term (`docs/legal/connection-terms.md`) |
| 11 | Claude connector and My API | Users who turn them on | What the person allows the connector or key to read | Art. 9(2)(a) | Anthropic acts under the person's own Claude account, not as our processor | US | Connection record while it stands; change log 7 days |
| 12 | Reminders | Users who set them | Push address, time zone, times; a supplement's name only if the person turns that on | Art. 6(1)(b) | Cloudflare; the browser's push service | US | Until removed |
| 13 | Location: country, city, weather place, gym place, position during an outdoor workout, My map tracks | Users who give or allow it | Country and city in the account; the rest on the phone only | Art. 6(1)(b) and (f); tracks and position never leave the phone | MET Norway (place only, via our server), OpenStreetMap search via our server | None for position | City: current one only; forecast cache 1 day |
| 14 | Shared patterns | Users who join | Weekly averages per supplement or tag under a random code | Art. 9(2)(a) | Cloudflare | US | Until withdrawn |
| 15 | Shared food corrections | Signed-in adults who correct a product | Barcode, four numbers, a one-way code per product | Art. 6(1)(f) | Cloudflare | US | Code at most 90 days |
| 16 | Pro and Max payments (not sold yet) | Buyers and gift receivers | Email, account number, plan, amounts, dates; never a card number | Art. 6(1)(b) and (c) (bookkeeping) | Stripe (own controller for the payment) | US | 5 years after the year a subscription ended; Stripe notices 90 days; a gift waiting for an email 90 days |
| 17 | Owner's admin panel | Any user | Aggregates; one account's card; health data only on a logged request with a reason | Art. 6(1)(f); health data on the person's request or a legal claim | None | None | Access log 12 months, shown to the person in their export |
| 18 | Abuse limits and AI cost ledger | Everyone | Hashed network address (short), feature, time, model, tokens, cost | Art. 6(1)(f) | Cloudflare | US | Hash at most a week; ledger while the account exists, then without the person |

Security measures (Art. 32) are described in `SECURITY.md`. Breach steps are ground rule 5.9.

## Part B. Impact assessment (Art. 35)

### B1. What is assessed and why it is needed

One assessment for the app as a whole, with the four operations that carry the most risk named separately: (a) health data
kept on a server, (b) an AI model reading body photos and health figures, (c) cycle data, which can show a pregnancy or the
loss of one, (d) a person's position and tracks. Live position for family is assessed by its own thread before it is switched
on (project files, `family-live-2026-12-29/`).

Necessity and proportion: the purpose is a training and nutrition diary that works on several devices and explains its numbers.
The diary works without an account; the server copy, the cycle, each AI feature, body photos and connections are each a
separate question, off at first. AI gets worked-out numbers, not the diary. Photos and tracks stay on the phone.

### B2. Risks and what is done about them

Scale: likelihood and severity 1 (low) to 4 (high) for the person, after the measures in the fourth column.

| # | Risk to the person | L | S | Measures in place | Left over |
|---|---|---|---|---|---|
| 1 | The server is breached and health data of many people is read | 2 | 4 | Sessions as hashes, tokens encrypted, no passwords, every route owner-checked with a stranger test, rate limits, no photos or tracks on the server, breach steps within 24 hours | The database is encrypted at rest by Cloudflare with Cloudflare's keys and has no EU jurisdiction set; setting one is proposed to the server's owner |
| 2 | Health data reaches an AI provider the person did not expect | 2 | 3 | Consent per feature, the server refuses without it, one provider, no training, a fixed list of what is sent with tests, nothing from connected services | Free text the person types (a food sentence, an imported programme) can hold more than intended; the screens say what is sent |
| 3 | A body photo is kept, leaked or seen by a person | 1 | 4 | Adults only, own consent, not stored, cached or logged; only numbers return; shared photos are checked before anyone sees them | Anthropic's own retention, up to 30 days |
| 4 | Cycle data shows a pregnancy or its loss to someone else | 1 | 4 | Its own consent, never to AI by the app, the Claude connector needs a further switch with a warning, not in the admin panel's default view | Where pregnancy outcomes are prosecuted (not in the EEA) the risk is higher: one reason not to open such markets without a new assessment |
| 5 | A person's home or routine is learned from position | 1 | 3 | Position read only during a workout or on a tap; tracks on the phone; the server gets a city at most; the weather place rounded to 1 km and not logged | A picture of a route that the person shares shows where they train |
| 6 | Harm from following the app's numbers (too little food, too much load, an injury ignored) | 2 | 3 | Calorie floor and pace limits, 18+, injuries respected in every workout, stop signs on the safety screen, advice only with data and always an offer, no doses, no treatment words | The app cannot know a medical condition it was not told |
| 7 | An under-18 uses the app | 2 | 3 | Date of birth before the account, the server decides, the store's declared age range where available, an account stopped when the date says under 18 | Self-declared age can be false |
| 8 | Harassment or sexual content between users | 2 | 3 | Friends-only feed and chat, photo and word checks, report, block, suspend, answer within 24 hours | One person reads reports; holidays need a stand-in |
| 9 | The owner looks at a person's data without need | 1 | 3 | One owner, health data only with a logged reason, the log is in the person's own export, 12 months | The log is the only control: there is no second person |
| 10 | Data moved to the US is accessed by authorities there | 1 | 3 | Processor terms with SCCs; providers under the EU–US Data Privacy Framework; minimal data to AI | The page names the transfer basis for Anthropic only; lines for Cloudflare, Resend, Google and Stripe wait for Ivan's yes |
| 11 | A person cannot exercise their rights | 1 | 2 | In-app deletion in one step, export file, each consent withdrawn where it was given, email for the rest | Only the latest answer to each consent is stored, not its history (proposed to the server's owner) |

### B3. Conclusion (draft)

With the measures above no risk stays high, so a prior consultation with Datatilsynet (Art. 36) does not look required. That
conclusion is the controller's to make and a lawyer's to confirm (question 13.3 in `docs/legal-questions.md`). To review when:
a new kind of data, a new recipient, a new country outside the EEA, coaches, live position, or payments open.

Signed by the controller: ____________________  Date: __________
