# The cycle forecast: what it is built on, how good it is, where it stops

22 Dec 2026. Code: `public/js/domain/cycle.js`. Constants: rows S18 and S320 of `sources.md`.
Measurement: `node test/cycle.bench.js` (seeded, about ten seconds; every figure below comes from it).
No personal data is in this file.

The forecast is an estimate from logged dates. It is not contraception and not a diagnosis, and the app says so
beside every fertile day and in the sheet that explains the forecast.

## 1. How the sources were read

The session could open neither PubMed pages nor the full texts (PubMed Central, Nature, arXiv, Europe PMC and the
publishers were blocked, PubMed answered with a browser check). **Every figure below was read in search-result
summaries of the paper's abstract or text, not in the paper itself.** A figure that could not be read that way is not
quoted. Before any of them is used in a public claim, somebody opens the paper. Funding is noted where the authors
work for, or were paid by, the maker of the product studied.

| What | Figure | Source |
|---|---|---|
| Cycle length, all cycles | 29.3 ± 5.2 d | Bull 2019, npj Digit Med, 612 613 cycles of 124 648 app users (app maker's study) |
| Follicular / luteal phase | 16.9 ± 5.3 d (95 %: 10–30) / 12.4 ± 2.4 d (95 %: 7–17); the follicular phase ends on the day of ovulation, the luteal starts the day after | Bull 2019 |
| Age and BMI | −0.18 d of cycle length per year from 25 to 45; BMI over 35: variation 0.4 d (14 %) larger | Bull 2019 |
| Cycle length, small cohort | 28.9 ± 3.4 d, 95 % of cycles 22–36 d; 42.5 % of women differ by more than 7 d between their own cycles | Fehring 2006, 141 women, 1 060 cycles |
| Within one woman | cycle 30.3 (6.7), median 29; luteal 11.7 (2.8); own cycles differ by more than 7 d in 43.0 %, own luteal phases by more than 3 d in 58.8 % | Najmabadi 2020, 581 women, 3 324 cycles |
| Age | mean length 30.4 d under 20, 28.3 d at 40–44, 30.8 d at 50 and over; within-person SD 5.3 d under 20, 3.8 d at 35–39, 11.2 d at 50 and over | Li H 2023, npj Digit Med, doi:10.1038/s41746-023-00848-1, 165 668 cycles of 12 608 women |
| BMI | BMI 40 and over: cycles about 1.5 d longer | Li H 2023 |
| "28 days" | 16.3 % of women have a 28-day median cycle | Grieger & Norman 2020, 1.58 million app users |
| Variation | 87 % of cycles 23–35 d; 52 % of women vary by 5 d or more | Soumpasis 2020, 32 595 women (authors work for a test maker) |
| Day of ovulation | in a 28-day cycle day 16 is the most likely (21 %); calendar apps give the right ovulation day in at most 21 % | Johnson 2018, 949 women (test maker's study) |
| Urine LH test | the rise comes 0.81 ± 0.89 d before ovulation seen on ultrasound | Godbert 2015, doi:10.1007/s00404-015-3732-z, 254 cycles |
| Morning temperature | the shift matches ultrasound ovulation with accuracy 0.74; within ±1 d of the LH peak in 22 % of cycles | older ultrasound and LH comparisons (1981 and later) |
| Skipped logs | generative models that give each cycle a chance of holding a skipped first day beat the mean, the median and neural nets on app data | Li K 2021, JAMIA, 186 106 users; SkipTrack 2025 (preprint). Their errors in days were not readable |
| Heart-rate variability | falls from the follicular to the luteal phase, d = −0.39 | Schmalenberger 2019, meta-analysis of 37 studies |

Published errors of approaches that measure the body, for comparison (each from the maker's own study):

| Approach | Published error | Source |
|---|---|---|
| Finger temperature, ovulation day | MAE 1.26 d against 3.44 d for the calendar method on the same cycles; 1.70 d in long cycles | Thigpen 2025, JMIR, 1 155 cycles (maker's employees) |
| Wrist temperature, next period | MAE 1.65 d, 89.4 % within ±3 d | Hum Reprod 2025, doi:10.1093/humrep/deaf005 (maker-funded) |
| Wrist temperature, ovulation of a finished cycle | MAE 1.22 d, 89.0 % within ±2 d | the same study |
| Wrist device with several signals, ovulation | mean error 0.31 d | Sensors 2023 (maker's study) |

Datasets looked at, none used: the Marquette "Menstrual Cycle Data" (no licence stated), mcPHASES on PhysioNet
(credentialed licence: it may not be redistributed, so not in a public repo), the Utah Creighton cohort (licence not
readable). Published means, SDs and shares are what the forecast and the benchmark stand on. The only real histories
are the repo's own de-identified fixture.

## 2. The method

Before the first full cycle: 28 days, expected 24 to 38 days after the last first day (FIGO's normal range).

From the first full cycle the forecast learns:

- **Length.** Her cycles (the last 12, the recent ones weighing more, half as much every 6 cycles; cycles that look
  like a missed log are set aside and she is asked) are averaged and pulled toward the usual woman's 29 days. The pull
  is `k = min(1, variance / 2.9²) / n` of one cycle: strong after one cycle, slight after three, gone by twelve, and
  weak at once when her cycles agree.
- **Range.** Her spread starts from what is typical (SD 2.6 d, worth 2 degrees of freedom) and is joined with her
  own; what is typical may only widen it, never narrow it below her own sample. The range is the 80 % prediction
  interval of that (Student's t), laid on a ratio scale, because a cycle runs long far more often than short: one that
  is 5 days short is as unusual as one about 6 days long. Never under 2 days each side, never outside days 15–90.
- **Ovulation.** Cycle day `length − luteal`, luteal 12.4 d. The earlier build counted 12 days back from the next
  period and landed a day late on average. A positive LH test puts it on the next day; a three-over-six temperature
  shift on the day before the first high reading; the next period then follows `luteal + 1` days later, ±3.
- **Her own luteal phase.** Each finished cycle in which she logged a positive test or a temperature shift gives one
  measured luteal length (5–18 days accepted). The usual 12.4 counts as one such cycle, so two or three of her own
  already move the forecast.
- **Fertile days.** Unchanged rule: steady cycles get the calendar-rhythm window (shortest − 18 to longest − 11,
  widened by the forecast's range); irregular ones get six hatched "approximate" days and no phase names; after a
  measured sign, the 5 days before ovulation and the day itself.

Everything is computed on the device from her own log, imported history included. Nothing leaves for learning.

## 3. Before and after (SIMULATED people, 3 000 per figure, and one real history)

The simulated population is drawn from the published figures of section 1 (cycle 29.5 ± 5.0, follicular 17 ± 5,
luteal 12.4 ± 2.4 as simulated; 43 % differ by more than 7 d; 60 % differ by more than 3 d in the luteal phase).
"Stable": own SD under 2.75 d (55 %). It is a model of women, not women: real cycles hold anovulation, illness, travel
and skipped logs it does not.

Next period: mean absolute error in days · share within ±1/±2/±3 d · share inside the shown range · range in days.

| Known cycles | Group | Before | After |
|---|---|---|---|
| 1 | stable | 3.07 · 31/50/63 % · 94 % · 15 | 2.13 · 43/66/81 % · 99 % · 13.7 |
| 1 | irregular | 4.67 · 23/36/50 % · 80 % · 15 | 4.55 · 25/39/51 % · 80 % · 13.6 |
| 3 | stable | 1.85 · 47/73/87 % · 89 % · 9.0 | 1.82 · 47/74/88 % · 95 % · 9.4 |
| 3 | irregular | 4.40 · 24/39/53 % · 82 % · 18.1 | 4.28 · 25/41/53 % · 80 % · 15.6 |
| 6 | stable | 1.67 · 52/76/90 % · 88 % · 7.2 | 1.68 · 52/76/90 % · 92 % · 7.9 |
| 6 | irregular | 4.46 · 25/40/52 % · 82 % · 15.2 | 4.43 · 25/40/52 % · 82 % · 15.4 |
| 12 | stable | 1.64 · 54/78/90 % · 87 % · 6.5 | 1.64 · 54/78/90 % · 89 % · 6.9 |
| 12 | irregular | 4.04 · 27/41/55 % · 83 % · 13.8 | 4.03 · 27/41/55 % · 83 % · 14.3 |
| 6, every tenth first day not logged | all | 3.14 · 40/58/70 % · 87 % · 12.7 | 3.10 · 40/58/71 % · 89 % · 13.1 |
| 12, every tenth first day not logged | all | 2.95 · 40/60/73 % · 86 % · 11.2 | 2.94 · 40/60/73 % · 87 % · 11.7 |
| after a positive LH test today | all | 2.22 · 40/63/78 % · 78 % · 7 | 2.01 · 45/67/84 % · 84 % · 7 |

Yardsticks on the same people, 6 cycles: "always 28 days" 3.87 d; the plain mean 2.93 d, and 4.80 d once every tenth
first day is missing, which is what setting aside a cycle that looks like two buys (3.10 d).

Day of ovulation, from the calendar alone: error in days · average lean · within ±1/±2/±3 d.

| Known cycles | Group | Before | After |
|---|---|---|---|
| 3 | stable | 2.25 · +1.36 · 42/62/77 % | 1.93 · −0.05 · 47/68/85 % |
| 6 | stable | 2.13 · +1.36 · 41/65/80 % | 1.83 · −0.04 · 48/72/87 % |
| 12 | stable | 2.15 · +1.47 · 41/63/80 % | 1.77 · +0.06 · 50/74/89 % |
| 6 | irregular | 4.69 · +0.99 · 22/34/47 % | 4.47 · −0.43 · 24/38/51 % |
| 6, an LH test logged in each | stable | 2.14 · +1.35 · 42/63/80 % | 1.10 · +0.13 · 74/91/97 % |
| 6, an LH test logged in each | all | 3.23 · +1.20 · 33/51/66 % | 2.45 · +0.04 · 53/69/78 % |
| positive LH test in this cycle | all | 0.67 · +0.21 · 91/100/100 % | the same |

A stress case that is NOT from a published distribution (cycles around 40 days with a wide scatter, the kind the real
fixture holds): after 1 cycle 13.0 → 9.2 d, after 3 cycles 6.83 → 6.76 d (range 27 → 22 d, inside it 80 → 75 %),
after 6 cycles 6.43 → 6.37 d, after 12 cycles 5.97 → 5.95 d.

The real de-identified history (one person, 53 forecasts walked forward, each made only from the cycles before it):
8.75 → 8.74 d, inside the range 83 → 85 %, lean −1.6 → −1.7 d; "always 28 days" 15.6 d; her median 8.79 d. One
person proves nothing about others; it is here because it is the only real history the repo may hold.

## 4. What this says, plainly

- After three or more cycles the day of the next period is about as good as before. That is the floor of any forecast
  made from dates alone: about 1.6 d for steady cycles and about 4 d for scattered ones in this simulation. The
  published calendar-method error on real cycles, 3.44 d (section 1), sits in the same place.
- The gains are where the old build was blind: the first cycles (2.1 instead of 3.1 d for steady cycles after one),
  the day of ovulation (the one-day lean is gone), the forecast after a positive test, and the luteal phase learned
  from her own tests (1.1 instead of 2.1 d for steady cycles).
- The range now holds what it says more often for steady cycles (89–99 % against a promised 80 %, so it errs wide),
  and stays at about 80 % for irregular ones with a range that is narrower early on.
- Only a measured sign goes under the floor. With a positive LH test the ovulation day is within a day in 91 % of
  simulated cycles. Temperature from a ring or a watch reaches 1.2–1.7 d in the makers' own studies; this app has no
  such stream yet (the day log takes LH tests and a morning temperature typed by hand).
- Limits. For irregular cycles with three logged, the six "approximate" days hold the true ovulation day in about 42 %
  of simulated cycles (2.6 of the 6 truly fertile days), and in about half overall. They are drawn hatched and
  called approximate for that reason; widening them would change the look of the calendar and is a decision, not a fix.
  After a single cycle of an unusually long history the range is too narrow (it holds the next period in about half of
  the stress cases); it widens from the second cycle.

## 5. Looked at and not built

- **Age and BMI as starting points.** The published shifts are about a day (section 1); after the first cycle her own
  data weighs more. Not used: the gain is under the benchmark's noise and it would make the forecast depend on two
  more pieces of health data.
- **Wrist temperature, resting heart rate, HRV.** The evidence supports temperature (section 1); HRV alone is a weak
  signal (d = −0.39). They need a licensed data stream (a watch maker's official women's-health or health-store API)
  that the app does not read today. The model already takes a measured ovulation day, so a temperature-shift detector
  can be added without changing the forecast.
- **A skipped-cycle probability inside the model** (Li K 2021). The present rule (a gap of 1.75 × usual is set aside
  and she is asked) already takes the error with missing logs from 4.8 to 3.1 d here; the published error of the
  generative model was not readable, so there is nothing to compare with yet.
- **Learning across users.** Not built, and not to be built without: a separate explicit consent for that purpose
  (GDPR art. 9(2)(a), apart from the consent to store), a data protection impact assessment before any collection
  (art. 35), data minimised to cycle lengths with no identity and no dates, aggregation that cannot be traced back to
  a person, the right to withdraw with deletion, a named retention period, and a lawyer's review. The population
  figures in section 1 give most of what pooled learning would at the sizes this app has.

## 6. Tests

`test/cycle.test.js` (hand-worked cases, 3 000 generated histories against an independent second implementation),
`test/cycle-links.test.js`, `test/cycle-import.test.js` (the real file), and the screen tests `cycle-screen`,
`cycle-log`, `cycle-texts`, `cycle-no-circles`, `cycle-app-links`. Each new rule was checked by putting the defect
back and seeing a test fail.
