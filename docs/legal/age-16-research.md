# Opening OVERHUMAN at 16: legal research

Research only, written 15 Dec 2026 for Ivan's decision in `docs/team/specs/coach-accounts.md` §1.4 (whole app and
coaching from 16). It is not legal advice; section D lists what a lawyer must still confirm.

**How to read the marks.** **Verified** means the page itself was opened and read on 15 Dec 2026. **Unverified** means
the claim rests on search-result summaries or on memory. Those pages could not be opened because this session's network
refused the host: lovdata.no, datatilsynet.no, eur-lex.europa.eu, edpb.europa.eu, support.google.com,
developer.garmin.com, strava.com and hevyapp.com. Nothing below quotes a page that was not opened. A lawyer, or a session
with those hosts allowed, should read the unverified sources before launch.

## A. Short answer

- **16 is lawful everywhere in the EEA without a parent** for the ordinary consent to an online service (GDPR Art. 8).
  Norway's age is 13 today.
- **Health data at 16–17** most likely rests on the person's own explicit consent. The GDPR sets no age for it, and
  Norwegian law puts health autonomy at 16. This is the main point for the lawyer.
- **Anthropic allows apps on its API for minors**, under conditions. Its "Guidelines for Organizations Serving Minors"
  ask for AI disclosure, age assurance, moderation, monitoring, child-safety prompting and a public statement of
  compliance. This is the biggest product change.
- **Must stay 18+:**
  - any body photo leaving the phone, whether to a coach or to an AI;
  - DeepSeek (China);
  - a calorie deficit (already closed under 18 in onboarding);
  - local offers and marketing (off below 18).

## B. Answers per question

### 1. GDPR Art. 8: age of digital consent

- **The rule.** Art. 8(1) sets 16 as the default age for consent (Art. 6(1)(a)) to an information society service
  offered directly to a child. A member state may set a lower age, never below 13. So **no EEA state can require a
  parent for a 16-year-old under Art. 8.** 16 is the ceiling and is lawful everywhere.
  - Source: Art. 8, https://www.legislation.gov.uk/eur/2016/679/article/8 (the GDPR as published 2016). Unverified:
    eur-lex was blocked, and the UK copy was seen only in search results.
  - Secondary source: FRA, https://fra.europa.eu/en/publication/2017/mapping-minimum-age-requirements-concerning-rights-child-eu/consent-use-data-children.
    Unverified (search summary).
- **Norway.** Personopplysningsloven § 5 sets **13**.
  - A consultation in autumn 2025 proposed raising it to **15** and widening it to providers in other EEA states. I
    found no proof that the change was passed by Dec 2026.
  - Sources, all unverified (search summaries):
    - https://www.regjeringen.no/no/tema/statlig-forvaltning/personvern/nye-personvernregler-i-eu/id2340094/
    - https://www.medietilsynet.no/globalassets/dokumenter/horinger/2025-horingssvar/medietilsynets-horingssvar--endringer-i-personopplysningsloven--aldersgrense-for-barns-samtykke-ved-bruk-av-informasjonssamfunnstjenester.pdf
    - https://ldo.no/content/uploads/2025/11/Horingssvar-til-Forslag-til-endringer-i-personopplysningsloven-–-Aldersgrense-for-barns-samtykke-ved-bruk-av-informasjonssamfunnstjenester-sosiale-medier-mv.-.pdf
- **Other states.** The national ages range from 13 to 16. Germany 16 and Austria 14 are confirmed in a 2018 CIPL paper.
  I could not get a verified current table, nor figures for Iceland or Liechtenstein. This does not change the answer,
  because 16 satisfies every state.
- **Caveats:**
  - Art. 8 covers only consent as the legal basis. The account and the sync run under contract (Art. 6(1)(b)), and
    Art. 8(3) leaves national contract law untouched. Whether a 16-year-old can accept the terms as a contract is a
    lawyer item (D2).
  - Art. 8(2) asks for "reasonable efforts" to verify age, taking the technology available into account. Data
    protection authorities read this as an age check in proportion to the risk. Sources, unverified:
    - CNIL: https://www.cnil.fr/en/recommandation-7-check-age-child-and-parental-consent-while-respecting-childs-privacy
    - EDPB Guidelines 05/2020: https://www.edpb.europa.eu/documents/215_en
    - EDPB statement on age assurance, 11 Feb 2025: https://edpb.europa.eu/system/files/2025-02/edpb_statement_20250211ageassurance_en.pdf

### 2. Health data at 16–17 (Art. 9(2)(a), explicit consent)

- **What the GDPR says.** It sets **no age** for explicit consent under Art. 9. Art. 9(4) lets member states add
  conditions for health data. Art. 8 is the only age rule, and Recital 38 says children merit specific protection.
  - Unverified: from the GDPR text; eur-lex was blocked.
- **Norway.**
  - I found no Datatilsynet guidance that sets an age for consent to health data in an app. The Datatilsynet page on
    children and young people was blocked.
  - Norwegian health law treats **16 as the age of health autonomy**:
    - Pasient- og brukerrettighetsloven § 4-3 (the age at which a person decides about their own health care).
    - Helseforskningsloven § 17 (the age at which a person consents to health research).
    - Helsedirektoratet's guidance says parents keep a right to the information they need for their parental
      responsibility until 18.
  - Sources, unverified (search summaries):
    - https://www.helsedirektoratet.no/rundskriv/helseforskningsloven/samtykke-til-deltakelse-i-forskning
    - https://www.helsedirektoratet.no/veiledere/taushetsplikt-og-opplysningsplikt/taushetsplikt-og-samtykke/samtykke-til-utlevering-av-helseopplysninger
  - A 2019 letter from Barneombudet to Datatilsynet says the data protection rules on children's data and parents'
    rights are unclear: https://www.barneombudet.no/uploads/documents/Barneombudet-mener/Innspill-til-myndighetene/2019/Brev-til-Datatilsynet-sporsmal-om-myndighet-og-kompetanse.pdf
    (unverified).
- **Conclusion (to be confirmed by a lawyer).** A 16–17-year-old's own explicit consent is very probably valid in
  Norway, by analogy with § 4-3 and the Art. 8 ceiling of 16. It is valid only if the consent is truly informed for
  that age. EDPB 05/2020 asks for information a child can understand (unverified).
- **What follows for the app:**
  - The health-data consent screens must be written so a 16-year-old understands them.
  - Consent must stay separate per purpose, as it is today.
  - Withdrawal must stay one tap away.
  - Menstrual-cycle data needs no change: it stays on the phone and never syncs or goes to an AI.

### 3. A minor shares health data with an adult coach

- **DPIA.** A DPIA is required before launch.
  - The EDPB criteria (WP248, endorsed by the EDPB) hold that two or more of these usually trigger one: sensitive data,
    vulnerable data subjects (children are named), new technology (AI), large scale and data matching.
  - Coaching of 16–17-year-olds meets at least three.
  - Datatilsynet keeps its own list of processing that always needs a DPIA. I could not open it.
  - Source: Helsedirektoratet's summary of the EDPB criteria,
    https://www.helsedirektoratet.no/normen/personvern-og-informasjonssikkerhet-i-forsknings-og-kvalitetsprosjekter/personvernkonsekvensvurdering-dpia
    (unverified). `docs/legal-questions.md` already asks whether a DPIA is needed; for under-18s the answer is
    practically yes.
- **Age-appropriate design code.**
  - The UK Children's Code (ICO) does not bind an EEA controller.
  - The EEA has no binding code. The Irish DPC's "Fundamentals for a Child-Oriented Approach to Data Processing" (2021)
    is the closest guidance and is persuasive across the EEA, not binding:
    https://www.dataprotection.ie/sites/default/files/uploads/2021-12/Fundamentals%20for%20a%20Child-Oriented%20Approach%20to%20Data%20Processing_FINAL_EN.pdf
    (unverified).
  - Its main lines are: high privacy by default for minors, no profiling for marketing, and no nudging toward sharing.
- **The coach's role and terms.** The coach reads the athlete's data for their own coaching. They are most likely a
  separate controller or a recipient, not our processor. The coach terms should therefore:
  - limit use to coaching that athlete;
  - forbid copying the data out, sharing it on, and contact outside the app beyond what the athlete starts;
  - require the coach to act within the law on contact with minors;
  - let us end a coach's access on a report.
- **Safeguarding.**
  - Norwegian law requires a **politiattest** (criminal record check) from those who coach under-18s in sports clubs
    (NIF), and the club collects it. I found no rule that obliges a private coach on an app, or an app operator, to
    collect one.
  - Recommended product measures, because they are cheap and expected:
    - a report and block control on the coach link and in its messages;
    - the athlete can end the link at any time, as the spec already provides;
    - the access log is visible to the athlete, as the spec already provides;
    - no body photos for minors (Q4);
    - a short coach code of conduct accepted when the coach first coaches a minor.
  - Sources, unverified:
    - https://gymogturn.no/content/uploads/2023/04/Rutiner-for-politiattest-NGTF.pdf
    - https://epi.nif.no/en/politiattest/politiattest/the-purpose-of-the-certificate-and-processing-of-your-personal-data/
- **App stores.** The coach chat and messages are user-generated content. Apple Guideline 1.2 requires filtering, a
  report button with timely responses, blocking, and published contact details (verified, Q5).

### 4. Body photos of a 16–17-year-old

- **(a) Kept on their own phone.** Allowed. Nothing leaves the phone, the photos are re-encoded and EXIF is stripped.
  The person is processing their own data, and the app is a tool. **Open at 16.**
- **(b) Shared with a coach.** **Keep 18+.**
  - Straffeloven § 311 makes it an offence to produce, possess or share depictions that sexualise anyone under 18, or
    anyone who looks under 18. Whether an image falls under it is judged case by case. A nude image is not covered
    automatically, but an underwear or shirtless "physique" photo sent to an unrelated adult is exactly the borderline
    case.
  - Sharing would put the athlete, the coach and the operator (who stores the photos in R2) at risk.
  - It is also the classic grooming pattern that platforms are expected to prevent.
  - Sources, unverified:
    - https://www.ung.no/oss/041VaD61k63VBMtB0gSS35
    - https://www.domstol.no/globalassets/upload/hret/avgjorelser/2019/september-2019/hr-2019-1715-anonymisert.pdf
- **(c) Sent to an AI for a body-fat estimate.** **Keep 18+**, as `worker/body-ai.js` already does (`bodyai.minor`).
  There are three reasons:
  - It is the same image risk as (b), plus a transfer to the US.
  - Anthropic's minors guidance asks for content moderation and age assurance before minors interact with the model.
    Its Usage Policy also forbids content that "promotes harmful idealization of body weight, shape, or type" and
    "critiquing people's bodies based on their size or shape" (verified, Q6). A body-fat score from photos for a
    teenager sits close to that line.
  - Body-fat formulas and the photo method are calibrated on adults.

### 5. App stores

- **Apple.** Verified, read 15 Dec 2026: https://developer.apple.com/help/app-store-connect/reference/age-ratings
  - User-generated content and "Messaging and chat" are allowed at **4+** in Apple's table.
  - "Social media" capability makes an app **13+**.
  - "Frequent medical or treatment information" makes it **16+**.
  - "Health and wellness topics (calorie tracking, dieting advice, exercise recommendations)" make it **9+**.
  - A developer may set a higher rating than the questionnaire gives.
  - Expected result: with friends and crew features the app is **13+**, and possibly 16+ if the supplement and medicine
    lookup counts as frequent medical information. **Set 16+ manually** to match the terms.
  - The age bands changed on 24 Jul 2025, and the new questionnaire was due 31 Jan 2026:
    https://developer.apple.com/news/?id=ks775ehf (unverified, search).
- **Apple Review Guidelines.** Verified, read 15 Dec 2026: https://developer.apple.com/app-store/review/guidelines/
  - 1.2: the user-generated-content duties listed in Q3.
  - 5.1.4: apps that collect personal data "from a minor", including photos and "the ability to chat", must have a
    privacy policy and comply with all children's privacy laws. This applies to a 16+ app that has 16–17-year-old users.
  - 5.1.3: health and fitness data may not be used for advertising.
  - 5.1.1(v): account deletion in the app.
  - **5.1.1(ix):** apps in "healthcare" or that "require sensitive user information should be submitted by a legal
    entity … and not by an individual developer." The developer here is a private person. This is a store risk
    regardless of age; see D8.
  - The Kids Category and the parental gate do not apply to a 16+ app.
- **Google Play.**
  - The Families Policy applies only when the declared target audience includes **children under 13**. A 16+ app
    declares "16–17" and "18+" and is outside Families. The general rules on user data and user-generated content
    still apply.
  - Play Age Signals API: an age range shared by a parent, rolling out in 2026. It is a possible age-assurance input
    for Android.
  - Sources, all unverified (search summaries; support.google.com was blocked):
    - https://support.google.com/googleplay/android-developer/answer/9893335
    - https://support.google.com/googleplay/android-developer/answer/9867159
    - https://developer.android.com/google/play/age-signals/overview
- **Today.** The app is a PWA. None of this binds until it ships to a store. It does show what the stores will expect.

### 6. Anthropic: usage policy and commercial terms (critical)

- **Usage Policy.** Verified, read 15 Dec 2026: https://www.anthropic.com/legal/aup
  - It defines "a minor or child to be any individual under the age of 18 years old, regardless of jurisdiction". So
    16–17-year-olds are minors for Anthropic.
  - It allows "Products serving minors … including organizations providing minors with the ability to directly
    interact with products that incorporate our API(s)". Those organizations must comply with the additional
    guidelines in the Support article and with all applicable laws.
  - It also prohibits pro-eating-disorder content, including methods of "restriction, purging, or compensatory
    exercise", and the "harmful idealization of body weight, shape, or type".
- **"Guidelines for Organizations Serving Minors".** Last updated 16 Mar 2026. Verified, read 15 Dec 2026:
  https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors
  The organization must:
  1. **Disclose** to users that they are interacting with an AI, not a human. This is a "must".
  2. **Comply with child-safety and privacy law** (COPPA is the US example), and state that compliance on public
     materials such as the website.
  3. **Implement** the safeguards below.
     - Safeguards listed: age verification so that only intended users get in; content moderation and filtering;
       monitoring and reporting mechanisms; educational guidance for minors on safe use.
     - Anthropic "may provide a child-safety system prompt, which organizations serving minors should implement."
  4. **Expect audits.** Anthropic periodically audits these products. With a high violation rate it may require the
     measures, and failure to comply can lead to suspension or termination of the API account. That would take down
     the AI features for every user, adults included.
  - Background: "Child safety guidance for developers", updated 26 Jun 2026. Verified:
    https://support.claude.com/en/articles/15591275
- **Commercial Terms.** Effective 17 Jun 2025. Verified, read 15 Dec 2026: https://www.anthropic.com/legal/commercial-terms
  - They do not mention minors.
  - The customer must comply with privacy law (D.1).
  - The customer must tell users that factual statements in outputs should not be relied on (D.3).
  - The customer is responsible for all activity under its account (D.5).
- **Consumer Terms.** Effective 8 Oct 2025. Verified: https://www.anthropic.com/legal/consumer-terms
  - Claude.ai itself is 18+. That binds Anthropic's own apps, not API customers.
- **Conclusion.** 16–17-year-olds **may** use the AI features of an app built on the API. The app must then meet the
  minors guidelines:
  - a visible "this is an AI" disclosure in the coach chat;
  - an age check stronger than a typed birth year (see C);
  - a child-safety and eating-disorder system prompt for users under 18, or Anthropic's own prompt if it provides one;
  - moderation of the inputs and outputs of the AI chat, with a report button;
  - a public statement of compliance on the privacy page.
- **Per feature:**
  - **AI coach chat:** open at 16 only with all of the above.
  - **Food and supplement lookup:** text only, low risk; open at 16 with the disclosure.
  - **Body-fat from photos:** 18+ (Q4).

### 7. Other services

- **Garmin.**
  - Garmin's own help page describes parent-managed "child accounts" for users under the digital age of consent:
    https://www8.garmin.com/manuals/webhelp/GUID-A699B5E3-A65C-4F44-B23C-C376C2891F3F/EN-US/GUID-43A9A6C7-61C0-4EAA-94D7-3C2E6F53742D.html
    (unverified, search).
  - Forum replies say a Garmin Connect account outside the US is 16+ (unverified).
  - So a 16-year-old in the EEA can hold their own Garmin account.
  - I could not read the Garmin Connect Developer Program agreement (developer.garmin.com was blocked). The snippet I
    saw has only the licensee's legal-age clause, which concerns the developer, not end users:
    https://www8.garmin.com/en-US/GARMINCONNECTDEVELOPERPROGRAMAGREEMENT/GARMINCONNECTDEVELOPERPROGRAMAGREEMENT_EN.pdf
    (unverified). **Read the agreement for any end-user age or children clause before opening Garmin at 16.**
- **Hevy import.** A file the user exports and opens on their own phone, so there is no Hevy contract with us. It is
  irrelevant. For comparison, Hevy itself is 16+ (Q9).
- **Cloudflare (and Resend).** Processors under their DPAs. I found no age term binding the customer, but did not read
  their terms (unverified). Nothing changes beyond the DPIA and the record of processing.
- **DeepSeek (China).** Not asked, but it matters. Sending a minor's food photos to a country without an adequacy
  decision is the hardest transfer to defend. **Keep DeepSeek off for under-18s**; `docs/legal-questions.md` Q6 is
  still open.

### 8. Anything else when lowering 18 → 16

- **DSA Art. 28 (protection of minors on online platforms):**
  - The Commission published guidelines on 14 Jul 2025:
    https://digital-strategy.ec.europa.eu/en/library/commission-publishes-guidelines-protection-minors (unverified).
  - Art. 19 exempts **micro and small enterprises** from Arts. 20–28 unless they are a very large online platform.
    OVERHUMAN is a micro operation, so Art. 28 most likely does not bind it. The guidelines are still the benchmark
    regulators use. Source: 5Rights analysis,
    https://5rightsfoundation.com/wp-content/uploads/2025/08/Analysis-of-the-Guidelines-to-Article-28.1-of-the-Digital-Services-Act-PDF.pdf
    (unverified).
  - The DSA is **not yet in force in Norway**: the Nkom report of Jun 2026 says it is not implemented (unverified,
    search). It applies directly to services offered to users in the EU.
  - Art. 28(2) bans ads based on profiling a minor. The app has no third-party ads; the local-offers feature should be
    off for under-18s (below).
- **Norway's planned social-media age limit:**
  - A bill with a limit of 15, later signalled as from the year a person turns 16, was sent to EEA consultation on
    8 May 2026. It was not passed as of these sources; the earliest entry into force is likely 2027.
  - Whether friends, crew and chat make OVERHUMAN "social media" under it must be checked when the text is final.
  - Sources, unverified:
    - https://www.regjeringen.no/no/aktuelt/na-sendes-loven-pa-eos-horing/id3159112/
    - https://cms.law/en/nor/publication/norway-set-to-introduce-age-limit-for-social-media-what-you-need-to-know
- **Marketing.**
  - Markedsføringsloven § 20 and Forbrukertilsynet's guidance on marketing to children apply to under-18s (not
    researched in this session, unverified).
  - "Show local offers" is on by default today. For under-18s it should be **off and not offered**, and the app should
    send no promotional pushes.
- **AI Act Art. 50.** People must be told they are talking to an AI system (from 2 Aug 2026 in the EU). This is the same
  as Anthropic's disclosure duty (unverified).
- **The app's own science is for adults.** This is not legal, but opening at 16 makes it wrong:
  - `domain/nutrients.js` uses adult nutrient references ("Under 19 they differ more and the app is for adults").
    Teen RDAs differ: calcium 1300 mg, phosphorus 1250 mg, magnesium 410/360 mg, iron 11/15 mg.
  - `domain/day-ready.js` uses the adult sleep minimum of 7 hours; for 13–18 the AASM says 8–10 hours.
  - The supplement upper limits are adult ones.
  - Energy equations are adult ones.
  - Onboarding already refuses a calorie deficit under 18 (`domain/onboard-flow.js`).
- **Contract capacity.** Vergemålsloven § 9: a minor cannot take on obligations without the guardian. A free service
  is usually fine; paid coaching or purchases by 16–17-year-olds would need the guardian (unverified, lawyer D2).

### 9. Comparison: the US and market practice (for reference; decisions stay on Norway and the EEA)

- **COPPA.** Applies to services directed to children **under 13**, or with actual knowledge of users under 13. The FTC
  amended the Rule in April 2025, adding a written security programme and a retention policy. It does not touch 16–17.
  - Source: https://www.alston.com/en/insights/publications/2025/11/minors-privacy-online-safety-laws (unverified).
- **California CCPA/CPRA:**
  - Selling or sharing the data of a person known to be under 16 needs opt-in, and for under 13 the parent's opt-in.
  - From 1 Jan 2026 the regulations treat data of people known to be under 16 as sensitive, with stronger security.
  - Several states (for example Connecticut) now ban sale and targeted ads for under-18s outright.
  - Source: https://perkinscoie.com/insights/blog/privacy-law-recap-2025-state-comprehensive-consumer-privacy-laws
    (unverified).
- **Washington My Health My Data Act.**
  - Requires consent to collect "consumer health data" and a signed authorization to sell it, and has a private right of
    action. No minor-specific age was found. It covers fitness and body data like ours if offered to Washington users.
  - Source: https://www.dwt.com/gcp/state-privacy-laws-tracker/broad-state-privacy-law-tracker/washington (unverified).
- **What comparable apps set** (all unverified; their sites were blocked, so these come from search summaries):

| App | Minimum age | Note |
|---|---|---|
| Hevy | **16** | Under 16 may not register; 16–17 need the parents' authorisation "where required by applicable law" (terms from 30 Nov 2026). |
| Strava | **13**, or higher where local law requires | Under 16 cannot upload heart-rate data or get heart-rate analysis, a choice Strava explains by EU data-protection law. |
| Garmin Connect | **16** outside the US, 13 in the US | Parent-managed child accounts below that age. |
| TrainingPeaks | not found | Has a children's privacy section. |
| MyFitnessPal | 13 or 18 | Sources conflict. |

- **Takeaway.** 16 with self-consent in the EEA is the market norm for fitness apps that process health data (Hevy,
  Garmin). Strava goes lower but restricts health data under 16. OVERHUMAN at 16 is in line with practice. Restricting
  the riskiest data (photos leaving the phone) for under-18s is the same pattern as Strava's heart-rate rule.

## C. What must change to open at 16, and what stays 18+

### Change (texts)

1. `public/privacy.html` and `public/terms.html`, the "Age" section in both languages:
   - "18 and over" becomes "16 and over".
   - Add a short "If you are 16 or 17" section listing what is off for them and why.
   - Add a sentence on compliance with child-safety and privacy law (Anthropic requirement).
   - In the privacy page, add the coach as a recipient and the access log.
2. Health-data consent screens: wording a 16-year-old understands. Keep one consent per purpose, and keep withdrawal one
   tap away.
3. AI chat: a permanent, visible "You're talking to an AI, not a person" line, for everyone (Anthropic and AI Act).
4. Coach terms: a section on coaching a minor (purpose limit, no copying data out, a code of conduct, and we may end
   access on a report).
5. `docs/legal-questions.md` Q22: replace the 18+ question with this file's open items.

### Change (product)

6. **Age check.** The birth year in the profile is not enough for Anthropic's minors guidelines or for Art. 8(2)
   "reasonable efforts".
   - Minimum: an explicit "I am 16 or over" confirmation at sign-up, stored with the account; refusal under 16; the
     birth year cannot be edited to go older without a check.
   - In the stores: Apple's Declared Age Range API and Play Age Signals once the app ships there.
7. **An under-18 mode**, read from one selector over the birth year:
   - the safety system prompt and the eating-disorder guard in the AI chat;
   - moderation and a report button in the AI chat;
   - local offers off and not offered;
   - DeepSeek not called;
   - the teen nutrient and sleep references.
8. User-generated content (friends, crew, coach messages): report, block, and a filter for objectionable content
   (Apple 1.2). Check that this exists for every place a person can write to another.
9. A DPIA covering health data, minors, AI and coaching, written before the 16+ switch goes live.

### Stays 18+

- Body-fat estimate from photos (AI). Already enforced in `worker/body-ai.js`.
- Sharing body or progress photos with a coach: the coach photo route refuses when the athlete is under 18.
- DeepSeek features (China transfer).
- A calorie deficit. Already enforced in `domain/onboard-flow.js`.
- Local offers, and any later marketing or ads.
- Paid features, coaching that costs money, and being a coach (a coach accepts terms with obligations).

### Open at 16

Logging, plans, food diary, weight and measurements, cycle (on-device), Garmin (after D6), friends and crew (with the
safeguards in item 8), coaching as an athlete without photos, the AI coach chat (with items 3, 6 and 7), and text-based
food and supplement lookup.

## D. For the lawyer to confirm

1. Is a 16–17-year-old's own explicit consent (Art. 9(2)(a)) to health data in a fitness app valid in Norway and in the
   EEA states where we have users, without a parent? Does any state use Art. 9(4) to require more?
2. Can a 16–17-year-old accept the terms (vergemålsloven § 9; Art. 8(3) GDPR)? What changes if coaching or the app
   becomes paid?
3. Does personopplysningsloven § 5 change (13 → 15) or the social-media age-limit law affect us? Do friends, crew and
   chat make OVERHUMAN "social media" under it?
4. Is the coach a separate controller or a recipient? What must the coach terms contain for minors? Is any politiattest
   or other safeguarding duty owed by a private coach or by us?
5. Straffeloven § 311: confirm that keeping body-photo sharing and AI analysis at 18+ is the right line, and that
   on-device storage only is acceptable.
6. Garmin Connect Developer Program agreement: any end-user age or children clause? Read
   developer.garmin.com/gc-developer-program.
7. Is the DPIA mandatory (Datatilsynet's list)? Should Datatilsynet be consulted in advance (Art. 36) if a high residual
   risk remains?
8. Apple 5.1.1(ix): can a private individual publish a health app with sensitive data, or is a legal entity (an ENK or
   an AS) needed first?
9. Does the DSA apply to us (EU users, a micro enterprise, Art. 19 exemption), and when does it enter Norwegian law?
10. Does markedsføringsloven § 20 and Forbrukertilsynet's guidance reach any in-app promotion or push for 16–17-year-olds?
11. Is an age self-declaration plus store age signals enough as "reasonable efforts" (Art. 8(2)) and as Anthropic's
    "age verification", or is stronger age assurance expected?
