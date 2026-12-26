# Registration for professionals, and the nutritionist (Ivan, 24 Dec) — proposal, no code before his yes

Ivan, 24 Dec: «також не бачу де реєстрація тренерських та акк для нутриціологів».

Extends `coach-accounts.md`; everything there holds unless a line here says otherwise. One system with two kinds of professional,
never a second one: the same link, consent, access log, chat, suggestions and routes. Numbers marked **(proposal)** are ours and wait
for Ivan. Legal statements marked **(lawyer)** are not settled by this file.

## Коротко для Івана

- **Реєстрація:** вибір при створенні акаунта, рядок «Робота з людьми» в «Інше» та в налаштуваннях, сторінка для фахівців на сайті. Акаунт один.
- **Нутриціолог** бачить лише дозволене й лише пропонує. Одну тему веде одна людина: тренування тренер, їжу нутриціолог.
- **Порядок:** ти, фахівець у своїй темі, апка. Межі безпеки вищі за всіх трьох.
- **Захищені назви** не показуються, доки ми не звірили авторизацію з реєстром.
- **До 18 років** нутриціолога немає, доки юрист не відповість.

## 1. Registration

| Where | What happens |
|---|---|
| New account | After the e-mail code or Google, once: "What is OVERHUMAN for?" with three ticks: for myself, I coach, I am a nutritionist. Several may be on. "For myself" is on; the other two are off unless the person came by a professional's button (1.1). With a professional role on, the date of birth, the professional terms and the profile follow, then "Invite your first client". The first run for one's own training stays, and can be done later. |
| Existing account | A row "Working with people" in More, under "Bring a friend", and the same row in Settings. It opens one screen: a switch per role, the professional profile, the terms. |
| Site | A page of its own, `overhuman.app/coaches` **(proposal)**. Two buttons, "I am a nutritionist" and "I coach", open the same sign-in and carry the choice into the first screen. A signed-in person lands on "Working with people". |

- One account, one sign-in. Roles are rows of the same coach profile (`coach-accounts.md` 1.1a), `training` and `nutrition`.
- A role needs a known age of 18 or more, checked by the server from the account's stored record (`worker/age.js`).
- Turning a role off names the clients whose link ends, asks once, and deletes nothing of theirs.
- The choice is a stamped decision, so two devices keep the later one.

### 1.1 The button from the site
It pre-ticks a role because the person has just chosen it. It is never consent to share data and never accepts the terms.

## 2. The link has topics

`coach_links.lead` (1.9: sports) gains one more topic, `food`. A topic has **one** leading professional. The client chooses topics when
accepting. The limit of three professionals per client stays, and one person who both coaches and does nutrition is one link, one chat
and one place in the limit, with two topics.

| Topic | Who may suggest |
|---|---|
| a sport | the coach who leads it: programs, changes, calendar, thresholds |
| `food` | the nutritionist who leads it: calories, macros, meal plan, recipes, shopping list |

Leading a topic opens no data. Data is opened only by consent (4). A server route for a food suggestion checks: active link, the
`nutrition` role, the `food` topic, and the grants the numbers came from.

## 3. What the nutritionist does

**Sees, each only with its consent:** the food diary, goals and phase; water; weight and measurements with the trend.
Training and recovery if the client allows them.

**Suggests.** Each is an offer of 2.2: was, will be, Apply, Keep mine. Nothing changes by itself; a declined one stays findable (2.3a).

| Kind | What the client gets on Apply |
|---|---|
| Calories and macros | the goal from a named day. The four numbers must agree (4 / 4 / 9 kcal per gram). Undo returns the old goal. |
| Meal plan | a copy of a day or a week. A dish is swapped freely. **The plan never writes the diary**: a dish is logged with one tap once eaten. |
| Recipe | a copy among one's own dishes, or a link to one of the catalogue |
| Shopping list | built from the accepted plan, amounts summed per product, raw or dry as the recipe says. Ticks are a synced list of picks. |

**Comments** on a day or a meal. No grade: food gets no "on plan / off plan" marks and no judging colours.

**Who logs, who stopped.** A list with the last seven days per client. "Stopped logging" = no food for 3 days after at least 4 logged
of the 7 before **(proposal, operational, not a finding)**. It says "no entries for 5 days", never "missed". A client who did not share
nutrition shows "not shared" and nothing else.

## 4. Consent

The one screen of `coach-accounts.md` 3.1 with the order changed by the topic. For `food`: **Nutrition, Weight and measurements**, then
Training, Recovery. Nothing is ticked in advance and there is no "select all".

Rows of their own, each a separate Art. 9 consent: supplements and medicines (as decided); **allergies and foods avoided** (new, because an
allergy is health data and a plan without it can do harm). When it is not shared, the professional sees "allergies: not shared, ask".

Never shared, no switch exists: cycle and wellbeing, pregnancy, e-mail, messages. Photos only one by one (1.8).

**What came from a connected service** follows that service's terms, whatever the person ticks (`docs/ground-rules.md` 6.2): nothing from
Wahoo reaches a professional, Garmin and COROS only with their written approval. The professional sees "not shared", without a reason.

## 5. Who decides

**The person, then the professional in their topic, then the app. The safety limits (6) stand above all three.**

| # | Case | Rule |
|---|---|---|
| F1 | A coach wants more calories, the nutritionist fewer | Calories are `food`. Only the nutritionist's card has Apply. The coach's view is shown beside it as an opinion, if the coach wrote it to the client. |
| F2 | The client decides nothing | The goal in force stays. No deadline, no default yes. |
| F3 | Nobody leads food | The app leads it as today. A coach cannot suggest calories without the role and the topic. |
| F4 | The app would set another goal | It shows its number as a fact, "Olena leads your calories", and offers to ask. It does not move the goal. |
| F5 | The coach adds sets while the client is in a deficit | K19: said before Apply, not blocked |
| F6 | The client changes the goal by hand | Allowed at once. The nutritionist sees the new goal if nutrition is shared. |
| F7 | A suggestion was built on an old goal | Stale: shown again against the goal of today, never applied over it |
| F8 | One person holds both topics | No dispute; one combined suggestion is allowed |
| F9 | The nutritionist is silent and the app sees danger | The client is told at once and directly |
| F10 | The work ends | The goal and accepted plans stay. The client is asked once: keep, or let the app lead. |
| F11 | Coach and nutritionist want to talk | They do not see each other's data or notes. The client may write to both. |

## 6. Safety

**Floor.** The app's own: `dietFloor` (energy availability, S01 / S06). A suggestion under it cannot be sent, and it is checked again on
Apply, because weight and training change. The professional sees the number only with weight shared; without it, "below this client's
limit". There is no override.

**Speed.** The goal may not ask for more than 1 % of body weight a week, the fastest cut the app itself offers (`DIET`).

**Falling behind.** When at least 5 of 7 days are logged, their mean is under the floor and weight falls faster than 1 % a week, the client gets one calm
card: eat back to the goal, hide the numbers, talk to a doctor, write to the nutritionist. Lower goals are not accepted until it clears.

**Signs of an eating disorder.** The app does not diagnose and gives nobody a label.
- No questionnaire. For people without symptoms USPSTF (2022) found the evidence insufficient to judge screening:
  <https://www.uspreventiveservicestaskforce.org/uspstf/recommendation/screening-eating-disorders-adolescents-adults>.
- Calorie tracking is associated with eating-disorder symptoms: students, 2017, <https://pubmed.ncbi.nlm.nih.gov/28214452/>; of 105 people
  with an eating disorder about 75 % used one app, and 73 % of those felt it contributed, <https://pubmed.ncbi.nlm.nih.gov/28843591/>.
  These studies cannot show cause.
- So: no praise for eating less, no streak of low days, "hide the numbers" always at hand, help lines per country (checked before launch).
- The professional is told nothing beyond the data already shared. The professional terms say: stop the deficit and refer to a doctor.

**Pregnancy and breastfeeding.** A private answer in the person's own profile, never shared. While it is on, no deficit can be applied, whoever
suggests it. The professional sees only that the suggestion was not applied. Wording and limits **(lawyer, and a clinician)**.

**Age 16–17.** The app already closes a deficit under 18 (`AGE_ADULT_ONLY.deficit`). Recommendation: **no nutritionist link under 18 in the first
version**. If the lawyer allows it later: no deficit, no target weight, no weigh-in reminders from the professional.

**Illness.** Treating a disease by diet is outside the app. The invitation and the terms say so.

## 7. Profile and protected titles

The person writes education and certificates; each carries **"not verified"**, on their own screen and on the client's. Name and photo come from
the account. Only people invited or coached see the profile.

A name for the role is "Nutritionist" by default. A protected title is held back, in the title, bio and education, until **we** have compared the
authorisation with the public register. This is the one thing the app does verify, and it says when.

| Country | Protected | Status of the check |
|---|---|---|
| Norway | *klinisk ernæringsfysiolog*: needs authorisation (helsepersonelloven § 48, use of titles § 74) | Helsedirektoratet: [§ 48](https://www.helsedirektoratet.no/rundskriv/helsepersonelloven-med-kommentarer/vilkar-for-autorisasjon-lisens-og-spesialistgodkjenning/-48.autorisasjon), [§ 74](https://www.helsedirektoratet.no/rundskriv/helsepersonelloven-med-kommentarer/forskjellige-bestemmelser/-74.bruk-av-beskyttet-tittel). Bare *ernæringsfysiolog*: no source lists it; held back too until the lawyer answers |
| Sweden | *dietist*: licence | [Socialstyrelsen](https://legitimation.socialstyrelsen.se/en/licence-application/within-eueea/dietitian-educated-within-eu-or-eea/) |
| Germany | *Diätassistent*: permit | [Bundesportal](https://verwaltung.bund.de/leistungsverzeichnis/en/leistung/BB/108214241) |
| Ireland | *Dietitian*, *Dietician* | [Government of Ireland](https://www.gov.ie/ga/an-roinn-sl%C3%A1inte/preaseisiuinti/minister-harris-signs-new-regulations-to-protect-the-titles-of-dietician-and-speech-therapist-for-the-exclusive-use-of-qualified-professionals/) |
| France | *diététicien* | [INPI](https://www.inpi.fr/dieteticien) |
| Finland, Denmark | the dietitian's title; in Denmark for the clinical one, sources differ on the rest | survey of the profession only ([ICDA](https://internationaldietetics.org/wp-content/uploads/2025/12/ICDA-Dietitian-Nutritionist-Education-and-Work-Report-2024.pdf)) |
| Italy, Netherlands, Poland, others | not confirmed | held back until checked |
| Ukraine | *лікар-дієтолог* is a medical qualification; *нутриціолог* has been in the classifier of professions since December 2024 with an education requirement | press and MOZ pages, [source](https://moz.gov.ua/uk/vneseno-zmini-do-klasifikatora-profesij-ta-dovidnika-kvalifikacijnih-harakteristik-profesij-pracivnikiv-sferi-ohoroni-zdorov-ya); the sources partly disagree |

There is no single protected title for the EU. Sources were read mostly as search excerpts on 24 Dec 2026; the lawyer confirms the list before it
decides anything. A word list cannot catch every claim, so a profile can also be reported (`coach_profile`).

## 8. Desktop

The coach's workspace (5.1) with a "Nutrition" view: clients on the left; the week of the diary, the averages, the weight trend and open
suggestions in the middle; the chosen day with a comment on the right. A grid "Who logs" replaces the compliance grid for this topic. A person with
both roles switches the view of the same client. Same breakpoints, shortcuts and accessibility rules.

## 9. Pro

**Changed by Ivan on 25 Dec:** Pro is shown again, and a coach or a nutritionist without Pro has **one client**, more with Pro
(coach-accounts.md 1.5). What follows is the earlier state, kept for the record.

Ivan, 24 Dec: Pro is hidden and postponed with no date. No screen here shows a Pro label, a price or a date. How many
clients a professional may have is still read from one place on the server (`coachAthleteLimit`); a full list says only
that there is no free place now. Consent, the access log, safety limits, export and ending the work are never sold.

## 10. Rule E

Import: own recipes and foods use the existing import. Export: goals, accepted plans, comments received and the log go into the person's export.
Sync: decisions are stamped, plans are records with tombstones, shopping ticks are picks. Used by: Food, the day's fill, Health's weight trend.
Shown: a card at the top of Food until answered.

## 11. Steps to the first working version

The build order of `coach-accounts.md` 8 with the topic built in from the start, so nothing is done twice:

1. Legal texts (12). No screen that asks for consent ships without them.
2. Server: roles, profile, links with topics, the client limit.
3. Server: consent, the gate, projections, the access log.
4. Registration, "Working with people", the profile with the title check, the page on the site.
5. Client: invitation, consent, my professionals, the log, ending.
6. Professional on the phone: clients, one client, a comment.
7. Suggestions: programs for the coach; calories and macros for the nutritionist. **This is the first working version**, behind the beta switch.
8. Then: meal plan, recipe, shopping list; signals; the desktop; shared photos.

Tests beyond that file's: every food suggestion under the floor or faster than 1 % is refused by the server **and** on Apply; F1–F11 on combined
data; a protected title never reaches a client unverified; pregnancy and cycle absent from every reply; a plan never writes the diary; an account
under 18 can neither lead nor be led in `food`.

## 12. What is needed from Ivan

1. The company form and insurance, decided before any code (`docs/ground-rules.md` 6.4).
2. Yes or edits on the mockups (coach v4 and these).
3. A lawyer in Norway: the consent texts; the professional terms; the privacy policy and terms of use; the DPIA; who is the controller for
   what a professional sees; protected titles; age 16–17; pregnancy.
4. Decisions: the word "clients" for both roles; the address `/coaches`; adults only for nutrition at first; who compares authorisations with the register.
5. How many clients a professional may lead at first.
6. The letter to Garmin (Q1 there) is still open.
