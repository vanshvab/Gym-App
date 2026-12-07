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
(Workers + D1). Some features call AI models (Anthropic, DeepSeek). No ads, no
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

## 3. AI providers and transfers outside the EEA

6. **DeepSeek processes data in China**, which has no adequacy decision. What is
   sent: food-label photos, the text or photo of a training program the person
   chose to import, and (as a fallback) rule-made explanations with numbers. Is
   this lawful at all with SCCs and a transfer impact assessment, or must DeepSeek
   be removed, made opt-in per feature, or limited to data that is clearly not
   personal (column names, numbers)?
7. Anthropic (US), Cloudflare (US/global), Resend (US), Google (US): are their
   EU-US Data Privacy Framework certifications plus their standard DPAs enough?
   Which DPAs must be accepted or signed, and must the page name the transfer
   mechanism for each?
8. Body-fat estimate from photos (Anthropic, Claude Sonnet only): separate
   consent screen, 18+ only, photos not stored on our server. Is the consent
   wording sufficient? Are body photos biometric data in the Art. 9 sense when
   not used to identify anyone?
9. Do Anthropic's and DeepSeek's API terms (retention, use for training) need to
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

13. **There is no in-app account deletion today.** The page offers deletion by
    email within 30 days. Is that compliant with Art. 17 / Art. 12(3)? (Apple App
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
22. Age 18+: the only checks are the birth year in the profile and the body-fat
    route refusing under 18. Enough, or is an explicit age confirmation needed?

## 9. Operations

23. Breach notification: what must the owner prepare for the 72-hour notice to
    Datatilsynet (Art. 33) and notice to users (Art. 34)?
24. The page promises that a change in what is collected or where it goes is
    announced in the app before it applies. Is that the right commitment?

## Risk register (compliance check, 7 December 2026)

Severity × likelihood on the 1–5 scales of the legal-risk skill; score 10–15 is
high, 16+ critical. An assessment to help the lawyer prioritise, not legal advice.

| # | Risk | S | L | Score | Mitigation proposed | Owner |
|---|---|---|---|---|---|---|
| R1 | **DeepSeek receives personal data in China** (label photos, imported program text/photos, explanation fallback). No adequacy decision; several EU authorities (Italy, Berlin, the German notice to Apple/Google) acted against DeepSeek; Norway's parliament banned it on its devices. Our use is a classic controller → processor transfer, so SCCs + a transfer impact assessment would be needed, and may not be achievable. | 4 | 3 | 12 high | Stop sending anything that may identify a person to DeepSeek: Anthropic first for every feature, DeepSeek only for column names/numbers, or replace it with an EEA-hosted model. Until then the page names China plainly (done). | Ivan → 🤖 AI chat |
| R2 | **No in-app account deletion.** GDPR accepts a request by email answered within a month, so the page is truthful; but deleting is manual work in D1, and Apple's guideline 5.1.1(v) requires initiation inside the app and says apps outside regulated sectors should not make people email. Blocks any App Store release. | 3 | 5 | 15 high | `DELETE /api/account` (re-confirmed with a code, deletes every row in one transaction) + a button in Profile; the test then forces the page to change. | 🛡 (with D2) + 🧩 |
| R3 | **Synced health data without an explicit Art. 9 consent step.** Weight, measurements, food, training sync on sign-in; the page gives Art. 6(1)(b) only and no Art. 9 basis for them. | 4 | 3 | 12 high | A one-screen consent at first sync (what syncs, where, withdraw = delete account / stay local), stored as a stamped decision. | 🧩 + 🛡 |
| R4 | **Controller identity**: the pages say "a private person in Norway"; Art. 13(1)(a) requires the controller's identity and contact details. | 3 | 3 | 9 medium | Name, postal contact (or an ENK with org. number) on the pages once Ivan decides. | Ivan |
| R5 | **Transfer safeguards not stated** for the US providers (Art. 13(1)(f): the mechanism and how to get a copy). | 2 | 3 | 6 medium | Confirm DPF / SCCs per provider, accept each DPA, add one line per provider to the page. | Ivan + lawyer |
| R6 | **Retention not enforced**: AI ledger, cached answers, expired sessions and sign-in-code fingerprints are never purged. | 2 | 3 | 6 medium | Nightly purge in the cron with stated periods; page states them. | 🛡 |
| R7 | **Body-fat estimate sends more than photos** (since f69c342: weight, weekly change, waist, neck, abdomen; Opus on retry). Page updated and the test now ties it to the code; the consent screen's own wording must say the same. | 2 | 3 | 6 medium | Check the consent screen text lists the same items. | 📸 |
| R8 | Friends features without report/block (App Store 1.2 for user-generated content). | 2 | 4 | 8 medium | Report and block in the friends area before a store release. | 📸 |
