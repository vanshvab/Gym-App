# Female body and health in the whole app (Ivan, 13 Dec 21:19: "Impact of the menstrual cycle? Specifics of the female body and health?")

Owner: 🌸 Cycle (c22ae0e4) leads and writes the rules; A2 nutrition, 🏋 training, 📸 body, 🔔 notifications apply them in their areas (rule 1: minimal changes, explained). Rule 7: every rule has a source in docs/science/sources.md with its evidence level; where evidence is weak, the app says so and does not prescribe. Rule 3: code computes, AI only explains. Not medical advice — clear "talk to a doctor/midwife if…" points, no diagnoses.

## 0. Real-user priorities (Ivan, 13 Dec 21:21)
"Frequent sweet cravings, hormonal changes, severe pain" + "Pregnancy and postpartum is also a super important topic". These four come first inside this spec.

### 0a. Sweet cravings
- Quick log: one tap "craving" (sweet / salty / other, 0–3 strength) on the day; also inferable from food log (added-sugar share) — no extra typing.
- Pattern: after ≥2 cycles show "cravings cluster on cycle days X–Y" with her own counts. Under 2 cycles: silent (rule 7).
- Plan, not ban: opt-in "planned treat" — move a set amount of kcal from earlier days of the same week to the days she usually craves (weekly budget unchanged; code computes, rule 3). Default off; she chooses the amount.
- Practical, sourced tips only: protein + fibre at meals, regular meals, sleep. Supplements (magnesium etc.) only if the register rates the evidence; otherwise not shown.
- Never shaming copy ("bad food", "cheat"). Food quality card stays neutral.

### 0b. Hormonal changes (PMS-type symptoms)
- Symptom log: mood, energy, sleep, bloating, breast tenderness, headache, skin. Each 0–3, one row of chips. No sexual-activity fields.
- Pattern by cycle day after ≥2–3 cycles; shows which symptoms repeat and when.
- Weight trend: premenstrual water explained (no target change) — §1.
- Flags (gentle, "talk to a doctor"): symptoms that seriously disrupt daily life or mood every cycle; cycles suddenly irregular, very short/long, or missing (also REDs flag §2); bleeding between periods.
- Contraception / hormonal treatment: asked once, changes predictions and explanations.

### 0c. Severe pain
- Pain 0–10 per day (cramps / back / head), plus "stopped me from usual activities" yes/no.
- Training: on pain days readiness drops, today's session offers "lighter / swap / skip without penalty"; skipping never breaks streaks or mesocycle progression. Light movement may ease mild cramps — shown only with the register's evidence level.
- No medication names or doses; "pain relief per your doctor/pharmacist".
- Red-flag prompt (gentle, once per pattern, not on every bad day): pain ≥7 or "stopped usual activities" in 2+ cycles, pain getting worse over months, pain outside the period → "Severe period pain is worth checking with a gynaecologist; it can have treatable causes." No diagnosis names on screen.
- Notifications (🔔): optional heads-up 1–2 days before predicted pain days, from her own data only.

### 0d. Pregnancy and postpartum (full mode, not a footnote)
Sources: ACOG exercise in pregnancy/postpartum committee opinion, 2019 Canadian guideline for physical activity throughout pregnancy (Mottola et al., BJSM), WHO 2020 activity guidelines, IOM 2009 gestational weight gain ranges, postpartum return-to-running guideline (Goom/Donnelly/Brockwell 2019), pelvic-floor physiotherapy guidance. Every number from the register, nothing invented.
- Entry: "I'm pregnant" (due date or last period) / "I gave birth" (date, vaginal/caesarean, breastfeeding yes/no). Switches the whole app; cycle predictions pause; leaving the mode is one tap.
- Nutrition (A2): no deficit, no cut, no "pace" toward a lower weight; energy targets per trimester and for breastfeeding from the register; weight gain shown against her BMI-based range as information, no alarms; protein, iron, folate, iodine, calcium, vitamin D as "talk to your midwife/doctor about supplements" — never doses; food safety notes (alcohol, high-mercury fish, raw/unpasteurised foods) from official guidance.
- Training (🏋): keep training if cleared by her midwife/doctor; ~150 min/week moderate activity as the guideline baseline; intensity by talk test/RPE, not max efforts; RIR floor raised (no 0–1 RIR); avoid supine-heavy work after first trimester if symptomatic, heavy Valsalva, contact/fall-risk exercises, overheating; catalogue tags exercises and the logger offers swaps. Mesocycle progression and MEV/MRV pushes are paused — maintenance goal.
- Stop-and-call list (always visible in the mode): bleeding, fluid leakage, regular painful contractions, chest pain, dizziness/fainting, calf pain/swelling, decreased fetal movement → stop exercise and contact the midwife/doctor.
- Postpartum: return-to-training ladder by weeks and her check-ins (pelvic floor, abdominal separation, caesarean wound, bleeding); no impact/running before the guideline's criteria; "see a pelvic-floor physio" point; no cut while breastfeeding below the register's safe floor; gentle weight messaging, no before/after pressure.
- Body (📸): measurements/photos optional and hidden by default during the mode; body-fat estimates off.
- Notifications (🔔): softer, fewer; no streak pressure.
- Mental health: postpartum mood check-in prompt with "talk to a doctor/midwife" link if low mood persists — no screening score shown as a diagnosis.

## 1. Cycle effects (only where evidence or her own data support it)
- Performance/strength by phase: population evidence shows small, inconsistent differences → no automatic program change; personal pattern after ≥3 cycles of her own logs can produce a suggestion (not an action).
- Weight: water retention late luteal / early period → trend, check-in and pace explain it; no target change on a premenstrual jump; the adaptive expenditure window spans a whole cycle (already in nutrition.js loopWindow).
- Energy and appetite: luteal resting expenditure may be slightly higher and cravings more common → show her own logged pattern (§0a); no automatic calorie change unless the register supports a figure.
- Symptoms (pain, fatigue, sleep) → readiness context for the day, logger hint, softer suggestion on bad days (§0b, §0c).
- Hormonal contraception: phases differ or are flat → ask once (opt-in), adapt the predictions and the explanations.

## 2. Female-specific health topics (education + data-driven flags)
- Low energy availability / REDs: the existing energy-availability warning with female-specific signs (missed or irregular periods while training hard and dieting) → a clear, gentle flag and "talk to a doctor".
- Iron: heavy periods + endurance training + cut → note on iron-rich foods (food base) and getting ferritin checked; never a dose.
- Bone health: calcium, vitamin D, protein and strength training — food quality card shows calcium where data exists.
- Body fat floor: women's essential fat is higher than men's → cut floors, body-fat estimates and "how lean" messages use sex-specific ranges.
- Pregnancy and postpartum: see §0d.
- Perimenopause / menopause: protein and strength-training emphasis, bone health, symptom tracking; cycle predictions switch off when cycles stop.
- PCOS / irregular cycles: predictions show wide ranges honestly; no claims.

## 3. Training and body specifics
- Female muscle illustrations (⚡ "female muscle layers") used on body maps for women.
- Volume landmarks: same RP framework; learned per person from her data (🧠), no blanket "women can do more" rule unless the register supports it.
- Rest between sets and recovery suggestions from her own data.

## 4. Privacy
All of this is special-category health data: opt-in, never to AI, never to Crew, never in logs, deletable (cycle spec §6). Symptom/pain/craving/pregnancy data follow the same rule; no sexual-activity fields at all.

## Order
1. Cycle screen v3 + its ecosystem links (in progress). 2. §0a–0c logs + patterns + pain-day training. 3. §0d pregnancy/postpartum mode (with A2 + 🏋). 4. §2 REDs/iron/bone/body-fat floor. 5. Menopause, PCOS, muscle maps.

## Done when
Each rule: register row (source + level), red-first test on real data (the de-identified .pc fixture + real weigh-ins/food), visible where the decision is made, en/uk, rule 16 screens, no contradiction between screens; an independent review by a reviewer with sports-medicine/obstetric framing before ship (rule D). Logs persist and sync (rule 8) and feed readiness, food and notifications (rule E).
