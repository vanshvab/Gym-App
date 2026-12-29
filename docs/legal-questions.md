# Legal review — questions for a lawyer

**Status: DRAFT, NOT REVIEWED BY A LAWYER.** `public/privacy.html` and `public/terms.html`
are written from what the code does today (`SECURITY.md` is the technical source,
`test/docs-match-code.test.js` holds the pages to the code). They have not been
checked by a lawyer. This marker lives here, in the repository, and not on the
public pages.

*Статус: чернетка, юристом не перевірено. Позначка лише тут, не на сторінках.*

Context for the reviewer: OVERHUMAN is a free PWA for strength training and
nutrition, run by one private person in Norway (no company yet). Users sign in
with an emailed code or Google. Data the person records is synced to Cloudflare
(Workers + D1). Some features call AI models (Anthropic only; speech, once it is switched on, goes to Whisper on Cloudflare). No ads, no
analytics, no payments. Contact: hello@overhuman.app.

## 1. Who the controller is

1. Must the pages name the owner in full (name, postal address), or is a private
   person with an email contact enough under GDPR Art. 13(1)(a)? Should the owner
   register an enkeltpersonforetak first, and would that change the answer?
2. Is a representative or a DPO needed at this scale (Art. 27, 37)? Presumably not.

## 2. Health data synced to the server

3. Weight, body measurements, food diary, sex, birth year, height and training
   logs are synced when the person signs in. Is this special-category data
   (Art. 9) as a whole, or only some of it? If it is, explicit consent (9(2)(a))
   seems the only basis — today there is no consent step at sign-in, only the
   act of signing in. What must the consent screen say, and must sync work
   without it (data kept on the device only)?
4. Is a DPIA required (Art. 35): health data, an AI estimate of body fat from
   photos, a small but growing user base?
5. Records of processing (Art. 30): does the small-organisation exemption apply,
   given the processing of special-category data is not occasional?
5a. **Menstrual cycle data is synced too (since 15 December 2026, the owner's
   decision).** Period days, flow, symptoms, ovulation tests and morning
   temperature the person logs, and the daily sleep, energy and mood ratings,
   are now part of the synced state and of the backup file. The sync consent's
   wording is version 2 and names them. **Decided 15 Dec (coordinator, under
   the owner's delegation; Art. 9 explicit consent, a new purpose needs a new
   consent):** an account that agreed under wording 1, which said the cycle
   never leaves the phone, keeps it on the phone until wording 2 is accepted.
   The app asks once (keep with my account / not now); "not now" is asked
   again no sooner than 30 days later. New accounts get wording 2 directly.
   Still for the lawyer: is a single sync consent naming the cycle explicit
   enough, or should the cycle have its own switch? None of it goes to an AI
   provider.

## 3. AI providers and transfers outside the EEA

6. **Closed 20 Dec 2026: all AI requests go only to Anthropic.** One exception decided 28 Dec 2026, not switched on: a recording of speech up to
   30 s becomes text in Whisper on Cloudflare Workers AI, with its own question first; neither is kept.
7. Anthropic (US), Cloudflare (US/global), Resend (US), Google (US): are their
   EU-US Data Privacy Framework certifications plus their standard DPAs enough?
   Which DPAs must be accepted or signed, and must the page name the transfer
   mechanism for each?
8. Body-fat estimate from photos (Anthropic, Claude Sonnet only): separate
   consent screen, 18+ only, photos not stored on our server. Is the consent
   wording sufficient? Are body photos biometric data in the Art. 9 sense when
   not used to identify anyone?
9. Do Anthropic's API terms (retention, use for training) need to
   be stated on the page, and what do they currently say for API customers?

## 4. Third parties the phone talks to directly

10. Open Food Facts (barcode and search words) and jsDelivr (exercise photos) see
    the person's IP address because the phone asks them directly. Is mentioning it
    enough, or should these requests be proxied?
11. A hashed (SHA-256, per bucket) IP is kept for rate limiting, for at most a
    week. Personal data? Legitimate interest (Art. 6(1)(f)) — does it need a
    balancing note?
12. ePrivacy (ekomloven § 3-15 / former § 2-7b): local storage on the device
    (app state, sign-in token) and one short-lived OAuth state cookie. Strictly
    necessary, so no banner — confirm.

## 5. Retention and deletion

13. In-app account deletion exists since 7 December (code by email, one
    transaction); email deletion within 30 days only for someone who cannot sign in. Is that compliant with Art. 17 / Art. 12(3)? (Apple App
    Store guideline 5.1.1(v) requires in-app initiation for an app that offers
    account creation — relevant once the app is in the store.)
14. Not purged today: the AI usage ledger (feature, time, model, tokens, cost — no
    content), cached AI answers (filtered after 30 days but not deleted), expired
    session and sign-in-code fingerprints. What retention periods should be set
    and stated?
15. "Clear everything" erases the phone; the server copy stays until the account
    is deleted. Is the page's wording clear enough?

## 6. Anonymous shared patterns

16. Weekly averages per supplement/tag under a random code made on the phone, no
    account, shown only when at least 30 people stand behind a name. Anonymous, or
    pseudonymous (the code is stable until withdrawn) and therefore still personal
    data? The page treats it as Art. 9 data under explicit consent either way.

## 7. Friends features

17. Workout summaries, comments and messages are stored and shown to friends.
    Any obligations around moderation, reporting and blocking (also App Store
    guideline 1.2 for user-generated content)?

## 8. Terms

18. Is the liability clause valid against Norwegian consumers (avtaleloven § 36,
    forbrukerkjøpsloven where relevant)? Does "provided as it is" need rewording?
19. Choice of Norwegian law with the consumer-protection carve-out — enough?
20. If payments are added later: angrerett (angrerettloven), price information,
    and which terms must change.
21. Body-fat estimates, energy targets, supplement information and AI
    explanations: is the "not medical advice" section enough to keep the app
    outside the Medical Device Regulation (EU 2017/745), and do supplement texts
    raise marketing-law issues (health claims, Reg. 1924/2006)?
22. Age: the app is for people 18 and over (Ivan, 28 Dec 2026). Section 11 is from before it.

## 9. Operations

23. Breach notification: what must the owner prepare for the 72-hour notice to
    Datatilsynet (Art. 33) and notice to users (Art. 34)?
24. The page promises that a change in what is collected or where it goes is
    announced in the app before it applies. Is that the right commitment?

## 10. Location in the profile (15 Dec 2026)

Built per `docs/redesign/location.md`: a country guessed once from `request.cf.country` when the phone's time zone
agrees, a city only from the person (picked, typed, or "Use my location" resolved to the nearest city on the phone; no
coordinates kept), checked at most every 30 days, "Visible to friends" off by default, and "Show local offers" on by
default with a switch to object (Art. 21(2)). The privacy page carries the text; none of it is reviewed. Numbered as in
the spec (its L2 was the owner's count view, which Ivan dropped):

- **Location L1.** Is legitimate interest (Art. 6(1)(f)) a sound basis for the guessed country and for choosing local
  offers (tours, discounts, in the app only) by city and country, with one switch to object — or is consent needed?
- **Location L3.** ePrivacy (ekomloven § 3-15; EDPB Guidelines 2/2023 on Art. 5(3)): is comparing the device's time zone
  with the network country on the phone, sending nothing, "access to information in terminal equipment" that needs
  consent?
- **Location L4.** The "In short" line now says "no ads from other companies". Is that accurate once local offers from
  partners are shown, and does it need more qualification?

## 11. Opening the app at 16 (15 Dec 2026)

**Since 28 Dec 2026 the app is for people 18 and over (Ivan): the questions below about 16–17-year-olds have no subject.**

Ivan approved 16+ on 15 Dec 2026 («переводь на 16+, я не проти … будемо спиратися на цю практику»), on the research in
`docs/legal/age-16-research.md` (section D is the source of these questions). What is built: an "I am 16 or over"
answer at sign-in kept on the server with the date of birth (`worker/age.js`), the app closed under 16, and for 16–17:
no body-photo AI, no calorie deficit, no Claude connector, no local offers, a child-safety system prompt
on every Claude call, a screen on the replies and a content-free log. None of it is reviewed. **Question A1 is the
first one to answer**: everything else rests on it.

- **Age A1 (first).** Is a 16–17-year-old's own explicit consent (Art. 9(2)(a)) to health data in a fitness app valid
  in Norway and in the EEA states where we have users, without a parent? Does any state use Art. 9(4) to require more?
- **Age A2.** Can a 16–17-year-old accept the terms (vergemålsloven § 9; Art. 8(3) GDPR)? What changes if coaching or
  the app becomes paid?
- **Age A3.** Does personopplysningsloven § 5 change (13 → 15), or the planned social-media age-limit law, affect us?
  Do friends, crew and chat make OVERHUMAN "social media" under it?
- **Age A4.** Is the coach a separate controller or a recipient? What must the coach terms contain for minors? Is any
  politiattest or other safeguarding duty owed by a private coach or by us?
- **Age A5.** Straffeloven § 311: is keeping body-photo sharing and AI analysis at 18+ the right line, and is storage
  on the person's own phone only acceptable?
- **Age A6.** Garmin Connect Developer Program agreement: any end-user age or children clause?
- **Age A7.** Is the DPIA mandatory (Datatilsynet's list)? Should Datatilsynet be consulted in advance (Art. 36) if a
  high residual risk remains? (For under-18s the research reads it as practically yes.)
- **Age A8.** Apple 5.1.1(ix): can a private individual publish a health app with sensitive data, or is a legal entity
  (an ENK or an AS) needed first?
- **Age A9.** Does the DSA apply to us (EU users, a micro enterprise, the Art. 19 exemption), and when does it enter
  Norwegian law?
- **Age A10.** Do markedsføringsloven § 20 and Forbrukertilsynet's guidance reach any in-app promotion or push for
  16–17-year-olds? (Local offers are off for them.)
- **Age A11.** Is a self-declaration plus a date of birth that only support can change (and, in the stores, Apple's
  Declared Age Range and Play Age Signals) enough as "reasonable efforts" (Art. 8(2)) and as Anthropic's "age
  verification", or is stronger age assurance expected?
- **Age A12.** The privacy page now states compliance with child-safety and privacy law (Anthropic's minors guidelines
  ask for it on public pages). Is the wording right, given A1–A11 are open?
- **Age A13.** Deleting an account deletes its age record (`account_age`) and its minor AI log (`ai_minor_log`, 90 days) with everything else (worker/account.js, 15 Dec 2026): Art. 17, and no duty found to keep a child's log after erasure. Confirm that nothing (child-safety reporting, Anthropic's minors guidelines) requires keeping either.

## 12. A training plan counted from a connected service's data (24 Dec 2026)

The texts and what they say: `docs/legal/connection-terms.md`. The feature is not built. Proposed until these are answered:
the plan is counted again without the service's numbers when the person disconnects it.

- **Plan P1.** Are the weeks of a plan (kilometres, hours, paces) personal data "derived" from the workouts they were counted from, in the sense of
  Garmin's definition of personal data, and does disconnecting count as the person using their right to delete?
- **Plan P2.** Wahoo asks to delete the "Personal Data pertaining to that user" and "all Data about an end user". Does that reach a plan our app made?
- **Plan P3.** Wahoo and Strava except data kept under an agreement with the person. Could a separate, clearly worded choice "keep my plan" be such an
  agreement, and would it stand beside Art. 7 and Art. 17 GDPR? No such text is written; it would need the owner's approval first.
- **Plan P4.** Suunto and COROS: what do their agreements say about data derived from theirs after disconnecting? To be read in the texts given to
  applicants, or asked in writing.
- **Plan P5.** When the person types in their usual week and longest workout themselves, after the service's data is gone, are those numbers the person's
  own data, even if they are the same as the service's were?
- **Plan P6.** Polar and Intervals.icu do not ask for deletion on disconnecting alone. Does Art. 5(1)(e) GDPR (storage limitation) still set a term for a
  plan that is finished or stopped?

## 13. Full review of 29 December 2026 (stores, payments, EU and Norwegian law)

The review read the code, the three public pages and the rules below as they stood on 29 Dec 2026. The record of processing
and the draft impact assessment it produced: `docs/legal/dpia-and-record.md`. What the code already does is not repeated here.

- **13.1 Company form and Apple 5.1.1(ix).** Apps "that require sensitive user information should be submitted by a legal
  entity … and not by an individual developer". The Apple account is an individual's and an enkeltpersonforetak is not a
  separate legal person. Is an AS needed before the first submission? Which liability insurance fits training and nutrition
  guidance (stage preparation, ultra plans, calorie targets)? (Extends Age A8.)
- **13.2 Paid terms.** `terms.html` still says the app is free. Before the first payment it needs: the seller (Stripe's Link
  under Managed Payments), price with VAT, renewal, cancelling, the 14-day withdrawal and what ends it, refunds, gifts, the
  family plan. Is the liability clause valid beside digitalytelsesloven? Has Norway brought in the withdrawal function of
  Directive (EU) 2023/2673 (in force in the EU since 19 June 2026)? The app already has one (`billing/withdraw`, Pro page).
- **13.3 Impact assessment.** Is the draft's conclusion (no high residual risk, no prior consultation under Art. 36) right?
- **13.4 Trade mark.** No search or registration of OVERHUMAN is on record here (Patentstyret, EUIPO). Near marks exist
  (SUPERHUMAN, classes 5, 25, 44 in the US).
- **13.5 Medical device line.** The cycle calendar shows fertile days as an estimate, marked "Not for contraception". MDR
  Art. 2(1) also names the support of conception. Is a line "not for planning a pregnancy" enough to stay outside? Same
  question for morning readiness, the body-fat estimate from photos and stage preparation. (Extends question 21.)
- **13.6 Digital Services Act.** It applies to our users in the EU; Norway's own act is not passed. Until it is, does a
  provider established in Norway need a legal representative in a Member State (Art. 13)? As a micro enterprise we rely on
  the Art. 19 exemption for the platform duties; contact points, notice and action and reasons are built. (Extends Age A9.)
- **13.7 Prices by country.** A table of prices for 16 countries is agreed (28 Dec). On the website, how may the country be
  decided without breaching Regulation (EU) 2018/302, Art. 4 (no different conditions by residence for electronic services)?
- **13.8 Countries outside the EEA.** The price table includes the UK, the USA, Ukraine, Brazil, India and Switzerland; ground
  rule 6.1 says Norway and the EEA only. Before any of them: the UK's Online Safety Act duties for a service with a feed and
  chat and an Art. 27 UK representative; US state laws on health data and on age in app stores; LGPD; India's DPDP Act;
  Ukraine's personal data law.
- **13.9 Coaches selling programmes.** If coaches sell through the programme library: platform duties toward buyers, reporting
  of sellers' income (DAC7 as Norway applies it), the payment flow. The library is free today.
- **13.10 Cyber Resilience Act.** Reporting of actively exploited vulnerabilities applies from 11 September 2026 to
  manufacturers of products with digital elements. Does an app distributed through the stores, backed by our server, fall
  under it, and from which date do the other duties (December 2027) reach us?
- **13.11 Transfers.** The page names the mechanism for Anthropic only. For Cloudflare, Resend, Google and Stripe: which
  agreements must be accepted, and is "standard contractual clauses in each provider's data processing terms, and the EU–US
  Data Privacy Framework" the right sentence? (Closes R5 when answered.)
- **13.12 Bookkeeping.** VAT registration at NOK 50,000 of turnover, payouts from a merchant of record, gifts. For an accountant.

### Store rules checked on 29 Dec 2026 (not for a lawyer; work to do)

| Rule | What it asks | State |
|---|---|---|
| Apple 3.1.3(b), Google Play billing | What was bought on the website may be used in the app only if it can also be bought inside it | Store purchase is planned in `docs/team/handoffs/store-app.md` and not built. It must exist before Pro is sold while a store app is live |
| Apple 5.1.1, 5.1.5 | Each permission text says what the app really does with it | `Info.plist`: the location text names the city and the gym only, not recording a workout or the weather; no microphone text though voice exists; Android has no `RECORD_AUDIO`. New texts need Ivan's yes |
| Google Play, Health content and services | The description says the app is not a medical device and does not diagnose, treat, cure or prevent any condition, and reminds people to see a professional; Health apps declaration; Data safety | The sentence is in no store text yet |
| Apple, DSA trader status | Address, phone and email shown on the product page in the EU | `SELLER_PHONE` is empty: a business number is needed |
| Apple 1.2, 4.8, 5.1.1(v), 5.1.2(i) | Filter, report, block, contact; Sign in with Apple beside Google; in-app deletion; explicit permission before data goes to a third-party AI | Built |

## Risk register (compliance check, 7 December 2026)

Severity × likelihood on the 1–5 scales of the legal-risk skill; score 10–15 is
high, 16+ critical. An assessment to help the lawyer prioritise, not legal advice.

| # | Risk | S | L | Score | Mitigation proposed | Owner |
|---|---|---|---|---|---|---|
| R1 | **Closed 20 Dec 2026: all AI requests go only to Anthropic.** | — | — | — | — | done |
| R2 | **No in-app account deletion** — DONE 7 Dec: Settings → Delete account, code to the account's email, everything about the person in one transaction (`worker/account.js`, `test/account-erase.test.js`). Email remains only for a person who can no longer sign in. Open question for the lawyer: is keeping the AI cost ledger rows with the user id replaced by 'erased' acceptable (no content, needed for the day's totals)? | 3 | 1 | 3 low | — | done |
| R3 | **Synced health data without an explicit Art. 9 consent step** — DONE 10 Dec: the account keeps a copy only with the person's explicit consent, asked at sign-in on its own screen (what is kept, where, what never leaves the phone, how to withdraw), recorded on the server with time and wording version (`worker/consent.js`); without it `POST /api/state` is refused and the data stays on the phone; withdrawing in Settings → Private deletes the copy at once. AI features got the same kind of consent (App Store 5.1.2(i)); without it nothing reaches a provider. Open for the lawyer: is the workout summary shared with friends (feed) covered by Art. 6(1)(b), or does it need the same consent? | 4 | 1 | 4 low | — | done |
| R4 | **Controller identity**: the pages say "a private person in Norway"; Art. 13(1)(a) requires the controller's identity and contact details. | 3 | 3 | 9 medium | Name, postal contact (or an ENK with org. number) on the pages once Ivan decides. | Ivan |
| R5 | **Transfer safeguards not stated** for the US providers (Art. 13(1)(f): the mechanism and how to get a copy). | 2 | 3 | 6 medium | Confirm DPF / SCCs per provider, accept each DPA, add one line per provider to the page. | Ivan + lawyer |
| R6 | **Retention not enforced**: AI ledger, cached answers, expired sessions and sign-in-code fingerprints are never purged. | 2 | 3 | 6 medium | Nightly purge in the cron with stated periods; page states them. | 🛡 |
| R7 | **Body-fat estimate sends more than photos** (since f69c342: weight, weekly change, waist, neck, abdomen; Opus on retry). Page updated and the test now ties it to the code; the consent screen's own wording must say the same. | 2 | 3 | 6 medium | Check the consent screen text lists the same items. | 📸 |
| R8 | Friends features without report/block (App Store 1.2) — DONE 10 Dec: report a comment, message, workout or person (six reasons, a copy of the content kept, one letter to the owner per report), mutual block that ends the friendship and hides each other everywhere, owner queue (Friends → Reports: remove or dismiss), terms clause with zero tolerance and the 24-hour promise (`worker/safety.js`). Open: suspending an account is not built — the owner can remove content and delete an account by hand. | 2 | 1 | 2 low | — | done |

## Свої добавки й ліки, AI-пошук і шар безпеки (7.12.2026)

> Не юридична консультація. Робоча оцінка ризику для власника; перед запуском для всіх її має переглянути юрист, який знає EU MDR і GDPR.

**Що робить функція.** Людина додає свою добавку чи ліки, зокрема рецептурні, пептиди й несхвалені дослідницькі засоби (напр. ретатрутид). Пошук за назвою, яку людина ввела, повертає, що це за речовина: клас, регуляторний статус, рівень доказів, типова форма. Червоні прапорці, протипоказання класу й попередження про сірий ринок застосунок показує з курованого довідника в коді з посиланнями на першоджерела: етикетки FDA/EMA, ClinicalTrials.gov. AI цих текстів не пише. Щоденник самопочуття підсвічує симптоми з червоного списку етикетки рядком «це привід звернутись до лікаря». Застосунок **ніколи** не пропонує й не підставляє дозу, схему підвищення чи частоту для рецептурних і несхвалених засобів: людина вводить те, що призначив лікар, а застосунок лише нагадує й записує.

| # | Ризик | Тяжкість | Ймовірність | Бал | Рівень |
|---|---|---|---|---|---|
| L1 | **EU MDR: програма як медичний виріб.** Якщо призначення — моніторинг, діагностика чи підтримка рішень щодо лікування, це виріб (MDR ст. 2(1), Правило 11; MDCG 2019-11). Найчутливіше — перевірка взаємодій у стеку людини («у тебе є інсулін + засіб класу GLP-1») і підсвічування симптомів у щоденнику: це персоналізована підтримка рішень, а не довідка. | 4 Висока | 3 Можлива | 12 | 🟠 |
| L2 | **Доза / схема для рецептурних і несхвалених засобів** — калькулятор доз або титрація для людини — це однозначно медичний виріб і пряма шкода. | 5 Критична | 1 Майже неможлива (заборонено в коді: сервер вирізає будь-яке число з відповіді AI, у моделі немає поля для дози з AI, тест) | 5 | 🟡 |
| L3 | **GDPR, ст. 9: дані про здоров'я йдуть в AI.** Назва ліків, яку ввела людина, — це дані про здоров'я, якщо їх можна пов'язати з людиною. | 4 Висока | 3 Можлива | 12 | 🟠 |
| L4 | **Відповідальність за неточну довідку** (AI назвав рецептурний засіб добавкою, пропустив взаємодію). | 4 Висока | 2 Малоймовірна | 8 | 🟡 |
| L5 | **Сприяння обігу несхвалених засобів**: щоб застосунок не виглядав як інструкція з придбання чи вживання. | 3 Помірна | 2 Малоймовірна | 6 | 🟡 |
| L6 | **App Store 1.4.1 / 5.1.1**, якщо PWA колись загорнуть у нативну оболонку: медична інформація має бути точною й з джерелами, калькулятори доз — лише від схвалених організацій, нагадування звернутись до лікаря. Зараз PWA поза App Store. | 3 Помірна | 2 Малоймовірна | 6 | 🟡 |

### Що вже зроблено в коді (зменшує ризик)
- **L2:** доза ніколи не приходить від AI. Сервер відкидає будь-яку відповідь із числом, у схемі відповіді немає поля дози, тест падає, якщо воно з'явиться. Поле дози заповнює лише людина, з підказкою «Від лікаря» під заголовком «Доза».
- **L1:** червоні прапорці, протипоказання й взаємодії — це статичні факти з етикеток, однакові для всіх, з посиланням на джерело і дією «обговори з лікарем». Застосунок не ставить діагнозу, не рахує персонального балу ризику, не каже «можна» чи «не можна». Щоденник лише показує той самий список з етикетки й рядок «це привід звернутись до лікаря».
- **L3:** пошук іде **лише через Claude (Anthropic)**. У запиті тільки назва, без ідентифікатора людини, без інших пунктів стеку і без щоденника. Взаємодії зі стеком рахуються на телефоні за класами, а не в AI. Кеш — за назвою, а не за людиною. Пошук запускає сама людина кнопкою, з поясненням, що назва піде в AI.
- **L4:** для відомих рецептурних і несхвалених речовин статус із курованого довідника має пріоритет над відповіддю AI. Біля відповіді AI позначка «довідка, може помилятися — перевір у джерелі». Посилання на джерела будує застосунок (DailyMed, ClinicalTrials.gov, FDA), а не AI.
- **L5:** попередження про сірий ринок для несхвалених засобів. Жодної інформації, де взяти чи скільки вводити.

**Рішення Івана, 24 грудня 2026: «ДОБАВКИ БЕЗ ЛІКІВ».** Перевірку поєднань, щоденник самопочуття, довідник класів, пошук за назвою через AI і форму «Інʼєкція» прибрано; хто ними вже користувався, має повідомлення щонайменше за 30 днів. Нагадування лишаються з власними словами людини. Текст нижче описує стан до цього рішення.

### Відкриті питання до юриста (до запуску для всіх)
1. **L1:** чи робить перевірка взаємодій у стеку і підсвічування симптомів у щоденнику застосунок медичним виробом класу IIa за Правилом 11? Варіанти: (а) лишити, як є, як «загальну довідку з етикетки»; (б) показувати взаємодії лише як факти класу без прив'язки до стеку; (в) вимкнути на ринках ЄС до оцінки. Перемикач у коді: `SUPP_SAFETY_STACK` (`domain/supp-safety.js`).
2. **L3:** чи достатньо згоди за кнопкою «Знайти дані» і рядка в політиці конфіденційності як підстави за ст. 9(2)(a) для передачі назви в Anthropic (США, DPF / SCC)?
3. Чи потрібна окрема позначка віку (18+) для розділу з рецептурними засобами?

### Текст дисклеймера (показується на екрані пошуку і в розділі)

**UK.** Це довідка, а не медична порада. Застосунок не призначає ліків і не радить доз: дозу й схему вводиш ти — так, як призначив лікар. Відомості про речовину зібрано з відкритих джерел і за допомогою AI; вони можуть бути неповними чи помилковими, тому перевір їх за посиланням на джерело. Якщо маєш симптом із червоного списку — звернись до лікаря, а в разі загрози життю телефонуй 113 (Норвегія) або 112. Засоби, не схвалені для людей, продаються без контролю якості: їхній вміст і чистота невідомі.

**EN.** This is reference information, not medical advice. The app does not prescribe medicines or suggest doses: you enter the dose and schedule your doctor prescribed. Information about a substance comes from public sources and AI; it may be incomplete or wrong, so check it against the linked source. If you have a symptom from the red-flag list, contact a doctor; in an emergency call 113 (Norway) or 112. Substances not approved for human use are sold without quality control: their content and purity are unknown.

**Політика конфіденційності (додати рядок):** «Коли ти натискаєш "Знайти дані" біля своєї добавки чи ліків, назва з поля «Назва» надсилається Anthropic (модель Claude), щоб отримати довідку про речовину. Ми не надсилаємо разом із нею ні твого імені, ні пошти, ні інших пунктів твого списку. Відповіді зберігаються в кеші за назвою, а не за людиною.»

## Live location for family (29 Dec 2026)

Off in code (`LIVE_OPEN = false` in `worker/live.js`). The assessment is in `docs/legal/dpia-live-location.md`, and the
wording is in the Claude Doc «Показувати рідним, де ти зараз: правила приватності». Open questions for a lawyer:
1. Is legitimate interest (Art. 6(1)(f)) enough for a relative's address that the sharer typed in? The safeguards are an
   Art. 14 asking letter, no map before the yes, and a stop link in every letter. Or is it consent (Art. 6(1)(a)) from the
   moment of the yes?
2. Keeping the last place 72 h after the last signal when there was no Finish: is this proportionate, given the purpose of
   finding someone who fell or got lost?
3. Is a letter that only says "X started a ride" (with no advertising and no install invitation) outside markedsføringsloven §15?
4. In Norway an ambulance is 113, and 112 reaches the police. Should the text name 113 for Norway, as the supplements
   disclaimer does?
