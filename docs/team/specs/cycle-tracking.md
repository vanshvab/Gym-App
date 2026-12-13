<!-- Copied from the claude.ai project doc `claude/tasks/cycle-tracking-spec.md` (version of 13 Dec 18:25) on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth. Area: 🌸 Cycle tracking (docs/team/areas.md). The fixture doc it names is docs/team/specs/period-calendar-fixture.md; the file is test/fixtures/real/period-calendar-deidentified.pc. -->

# Cycle tracking — full feature (Ivan, 13 Dec 18:08; import 18:20; ecosystem + sources 18:25)

Ivan: "По менструації має бути потужний функціонал та дизайн. Цей — кривий. Має прогнозуватись овуляція та наступний цикл. Все має позначатись певними кольорами в календарі. Дані мають доповнювати екосистему, мають враховуватись. Має бути синхронізація чи експорт даних з my flow чи p.c."
18:15: "Це приклад. Люди можуть скидати це будь яким форматом. Ти маєш бути готовий." (a real Period Calendar backup was shared in the coordinator chat; private health data — the original is NOT stored anywhere; a de-identified copy with the owner's consent is in claude/fixtures/period-calendar-deidentified.md).
18:25: data must come from Google, Apple Health, Fitbit, Garmin, Flo, Period Calendar, "or a photo, or text — whatever is dropped, you must be able to process it, enter it, and make predictions and advice from it. All of it synced with training, nutrition, weight, measurements, everything in the app. All data a person adds is ONE shared ecosystem that complements and influences itself."
Reading of the apps: "my flow" = Flo (Flo Health); "p.c." = Period Calendar (confirmed by the .pc file).

## 0. Principle: one ecosystem (applies to the whole app, not only cycle)
- Every source (manual entry, watch, phone health store, other apps, files, photos, text) lands in ONE normalized store through ONE import pipeline; nothing lives in a screen-only silo.
- Every domain reads the others through shared selectors, not copies: cycle ↔ weight trend ↔ measurements ↔ nutrition targets ↔ training readiness/volume ↔ sleep/HRV ↔ supplements ↔ notifications ↔ weekly report.
- A new data type is not "done" until it is (a) importable, (b) exportable, (c) synced, (d) used by every module where evidence supports it, (e) shown where it changes a decision.
- Advice is computed by code from the combined data (rule 3); AI only explains.

Owner: new area 🌸 Cycle (Claude Code subagent). Today's screen: ui/screen-cycle.js. Quality first (rule 15); rule D: a medical/science expert check and a privacy/legal check before ship.

## 1. Screen (now crooked)
Problems in the current sheet: a long form in a sheet; week strip + a date row duplicating it; "Energy" bars with no labels on 3 of 5; "Почались" as a loose pink block; empty ring "— день".
New: a full screen (not a sheet), built from kit primitives:
- Top: ring with cycle day (e.g. "Day 9 of ~28"), phase name, and next events: "Period in 5 days (Thu 18 Dec, ±2)", "Fertile window 10–15 Dec (estimate)".
- Month calendar (swipe months), colour legend:
  - logged period: solid red; predicted period: red outline/stripes;
  - fertile window (estimate): teal tint; estimated ovulation day: teal dot/ring;
  - day with symptoms logged: small dot; today: outline.
  Colours as tokens, AA contrast light/dark, plus a non-colour mark for each (colour-blind safe), legend under the calendar.
- Tap a day → that day's log (same screen state, no sheet in sheet): period start/end, flow (none/spotting/light/medium/heavy), pain, energy (5 labelled steps), mood, symptoms (cramps, headache, bloating, breast tenderness, acne, cravings, sleep), notes, optional ovulation test / BBT.
- History: list of cycles with length, period length, average and variability.

## 2. Predictions (code, not AI; rule 3)
- Next period = last start + personal mean cycle length (weighted recent cycles; default 28 until 2 cycles; show ±range from the person's own variability). Gaps that are clearly missing logs (e.g. a "cycle" of 794 days in imported data) are excluded from the mean, not averaged in.
- Ovulation estimate = predicted next start − 14 days (luteal ≈ 14 ± 2); fertile window = ovulation −5 … +1 (6 days). Refined by a positive ovulation test, a BBT shift, or wrist-temperature data when a source provides it.
- Always shown as an estimate with its range; clearly "not for contraception or diagnosis".
- Irregularity flags only from data (e.g. cycles <21 or >35 days, variability >7 days, bleeding >7 days): neutral "talk to a doctor if…" note, no diagnosis.
- Tests: property tests vs an independent calendar-method implementation; real exported cycles (de-identified) as fixtures.

## 3. Ecosystem links (only where evidence and her own data support it; rule 7)
- Weight trend: mark late-luteal/period days on the weight chart; the check-in and pace explain water retention instead of reacting to a premenstrual jump (no target change from one high weigh-in).
- Measurements: same water-retention marking on waist/hip check-ins; imported weight/measurements from cycle apps go to Body (with preview).
- Training: no automatic program changes (meta-analyses show trivial, inconsistent performance differences across phases). Show phase on the workout day; if HER logs show lower energy/performance in a phase over ≥3 cycles, suggest (not apply) e.g. an easier day; RIR stays the rule.
- Nutrition: no automatic calorie change by phase; cravings/appetite logged → shown in Food insights only when her data shows a pattern.
- Recovery/sleep/HRV from the watch shown next to the phase; patterns only from her own data.
- Health tab Today strip: one card "Cycle day 9 · period in ~5 days".
- Weekly report: cycle phase of the week as context for weight, training and food numbers.
- Notifications (🔔): period/fertile window reminders, opt-in, neutral lock-screen text ("OVERHUMAN reminder"), never the word period on the lock screen unless she chooses.

## 4. Import — "any source, any format" (one pipeline, many readers)
### 4.0 Sources (checked 13 Dec)
| Source | Live link | File route | Notes |
|---|---|---|---|
| Apple Health / Cycle Tracking | needs a native iOS app (HealthKit); a PWA cannot | export.zip (export.xml), Cycle History PDF | main bridge: Flo, Clue, Period Calendar write there |
| Google Health API (successor of the Fitbit Web API) | OAuth; menstrual-period, ovulation-test, symptoms, moods data types exist; all scopes Restricted (Google privacy/security review). READ access to menstrual data must be verified before promising | Google Takeout | Android Health Connect itself needs a native Android app |
| Fitbit | old Web API never exposed period data | Fitbit manual data export includes period data | now via Google Health API |
| Garmin | Women's Health API (cycle schedule, phase, pregnancy) — Enterprise Access only, needs Garmin approval; we already link Garmin, so apply now | Garmin Connect data export | |
| Flo | no public API | GDPR export JSON/TXT via Flo support | |
| Clue | no public API | ZIP with JSON (password) | |
| Period Calendar | no API | .pc backup — format verified (4.2) | |
| Anything else | — | CSV/XLSX/JSON/XML/PDF/photo/screenshot/pasted text | generic + photo/text reader (4.1 step 7) |
Plan: files first (works for everyone now); apply for Garmin Women's Health API and Google Health API access now (reviews take weeks); native iOS/Android bridges later.

### 4.1 Architecture
One import entry: drop/pick any file (or several), paste text, or take a photo. Pipeline: **sniff → reader → normalize → preview → merge**.
- Sniff by content, never by extension: magic bytes (Java stream AC ED 00 05, ZIP PK, SQLite header, %PDF, XML, JSON, CSV/TSV, images).
- Readers produce one normalized shape: `{date, flow: none|spotting|light|medium|heavy|null, periodStart?, ovulationTest?, bbt?, mucus?, symptoms[], mood?, energy?, note?}` + `source` + `confidence`. Non-cycle data found in the same file (weight, waist, hip, sleep, workouts) is routed to its own domain through the same pipeline.
- Unknown fields are ignored, never fatal; a file that matches no reader gets a clear message and the generic table mapper.
- Preview before saving: cycles found, date range, how many days, conflicts with what is already there (keep newer / keep both), nothing written until "Import". Re-import never duplicates (key = date + source).
- Readers, each with a test on a real, de-identified file (rule 10):
  1. **Period Calendar (.pc)** — verified (4.2); fixture ready.
  2. **Apple Health** export.zip / export.xml — menstrual flow / vaginal bleeding (old HKCategoryValueMenstrualFlow and the iOS 18 rename), ovulation test, BBT, cervical mucus, spotting, wrist temperature.
  3. **Flo** — GDPR export JSON/TXT.
  4. **Clue** — ZIP with JSON (ask for the password in the UI, never store it).
  5. **Generic CSV/TSV/XLSX/JSON** — column mapper: auto-detect date column (any common format, incl. yyyymmdd ints, dd.mm.yyyy), flow/period column; user confirms once; mapping remembered per source.
  6. **Google Takeout / Fitbit export / Garmin Connect export** when a real file is available.
  7. **Photo / screenshot / PDF / pasted text** ("whatever is dropped"): first on-device OCR + rule parser (dates, period marks, flow words in en/uk/no/ru). If that is not enough, AI vision/text extraction — only with an explicit per-import consent ("send this image to AI to read the dates"), to a provider that does not train on the data, result validated by code (real dates, plausible lengths, no future periods), preview + confirm before saving. Without consent: manual mapping. PENDING Ivan's decision (exception to rule 2).
- Live sync: API links from 4.0 once access is granted; until then the UI says "export from X → import here".

### 4.2 Period Calendar (.pc) — verified format (13 Dec, real iPhone backup)
- File = Java serialization stream: header `AC ED 00 05`, then TC_BLOCKDATALONG chunks (`0x7A` + 4-byte length, 1024-byte chunks) and/or TC_BLOCKDATA (`0x77` + 1-byte length). Concatenating chunk payloads gives a normal ZIP.
- ZIP contents: `1.user`, `1.period`, `1.note`, `1.pill`, `1.pillRecord`, `1.pill_record`, `1.generation`, `cloud.db`.
- `1.*` files are obfuscated JSON (not plain, not simple XOR) — do NOT rely on them.
- **`cloud.db` is a plain SQLite DB and holds everything readable** → read it on the device (sql.js / wasm SQLite):
  - `period(_id, uid, period, create_date, update_time, pregnancy, date, due_date_select, pregnancy_date, cycle)` — `date` = int yyyymmdd (period start); `period` = period length in days (negative values seen → flags/invalid, verify on more files); `cycle` = cycle length (huge values = gaps in logging, exclude from averages).
  - `note(date, symptom text "id:level#…", mood text, weight, temperature, ovulation_test, cervical_fluid "n,n,…", cervical_position, cervix, cervical_texture, pregnancy_test, fertility_test, sleep, water, workout JSON, note text, waist, hip, neck, height, …)` — import: date, symptoms, mood, temperature (BBT), tests, cervical fluid, sleep, note; weight/waist/hip → offered to Body (preview).
  - Sexual-activity fields (intimate, sextimes, condom, masturbate, organsm): **never read, store or sync** — the reader selects named columns only; a test asserts those columns never leave the reader.
  - `user(name, setting)` — do not store. `pill` — contraception pills, import only on opt-in.
- Fixture: `test/fixtures/real/period-calendar-deidentified.pc` (doc: `docs/team/specs/period-calendar-fixture.md`; owner consent 13 Dec 18:17): dates shifted by a secret constant, notes/name/height/neck blanked, sexual-activity columns zeroed, SQLite vacuumed. Expected: 58 period rows, 24 note rows.

## 5. Export
- CSV + JSON of all cycle data (normalized shape above); delete-all button.

## 6. Privacy (GDPR art. 9 — special category health data)
- Off by default; explicit opt-in screen saying what is stored and why; can be turned off and wiped.
- Stored through the one state layer (rule 8), synced; encrypted at rest on the server (per-user key), never in logs, never sent to any AI except the consented import extraction in 4.1 step 7 (if Ivan approves), never visible to friends/Crew, excluded from shared screenshots/reports.
- Import files are parsed on the device; the raw file is never uploaded or kept.
- Delete = removed from device and server; covered by tests.

## Done when
Screens per rule 16 (SE/13/Pro Max, dark/light, en/uk), predictions property-tested, each reader tested on a real de-identified file, every ecosystem link in section 3 has a test on combined data, privacy tests (no cycle field in any AI payload except consented extraction, crew payload, log line; sexual-activity columns never read), state-persists row, expert check recorded.
