# "Report for my doctor" PDF (Ivan, 13 Dec 21:26)

One button (Cycle screen + Settings → Data) that builds a clean PDF for a doctor/midwife/gynaecologist with the history that is useful: cycles, symptoms, training, sleep and other measures. Primarily for women; works for anyone (section toggles).

Owner: PDF chat (dc3e80b3) builds the generator; 🌸 Cycle (c22ae0e4) defines the cycle/symptom content; data from the shared stores (rule E). Client-side generation only.

## Choose before export
- Period: last 3 / 6 / 12 months / custom.
- Sections (toggles, all on by default except intimate/none exist): cycles, symptoms & pain, cravings, weight & measurements, training load, sleep & resting HR / HRV (Garmin), nutrition averages, illness/alcohol day statuses, pregnancy/postpartum log, notes (her own text, optional, off by default).
- Language en / uk (and the doctor's language later); units metric.

## Content (numbers from code, no AI text, no diagnoses)
1. Header: name (optional), age, height, period covered, generated date, "self-reported data from OVERHUMAN, not a medical record".
2. Summary table: average cycle length ± range, period length, regularity (SD), last period start, number of cycles; average pain, days with pain ≥7, days "stopped usual activities"; contraception (if set).
3. Cycle calendar grid (period / predicted / logged ovulation tests), plus cycle-length chart.
4. Symptom heat map by cycle day (mood, energy, sleep, bloating, headache, breast tenderness, skin, cravings).
5. Weight trend with period days marked; measurements table.
6. Training: sessions/week, weekly hard sets, missed/sick days, RPE trend.
7. Sleep, resting HR, HRV, steps (Garmin/Apple Health) with cycle phase overlay.
8. Nutrition: average kcal/protein, iron/calcium where data exists.
9. Day statuses: illness, alcohol (counts), injuries.
10. Flags list (same rules as the app, e.g. "cycles irregular: SD 9 days", "pain ≥7 in 4 of 6 cycles") — wording neutral, for the doctor to judge.

## Rules
- Generated on the device, never sent to the server or AI; the file is saved/shared by her (share sheet). No copy kept unless she saves it.
- Charts readable in black-and-white print, A4 + Letter, page numbers, tables not split mid-row.
- Every number traceable to the screen that shows it (same functions, no second calculation).
- Tests: real de-identified .pc fixture + real Garmin/weigh-in records → expected summary values computed independently; empty sections omitted with "no data for this period"; en/uk; very long history (10 years) stays fast and small.
