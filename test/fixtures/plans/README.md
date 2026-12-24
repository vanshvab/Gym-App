# Planned workouts and a TrainingPeaks table

| File | From | What it shows |
|---|---|---|
| `long.fit`, `long.zwo` | avarabyeu/ai-cycling-coach | one ride in both formats; the cool-down of the .ZWO is written upwards |
| `sst.fit` | avarabyeu/ai-cycling-coach | sweet spot, targets as a percent |
| `criterium.erg`, `criterium.mrc` | sportloop/mrc | one workout in watts for an FTP of 200 and in percent |
| `base.mrc` | stevedoyle/mrc_utils | jumps, a round written three times, a ramp down at the end |
| `race-warmup.zwo` | robiningelbrecht/zwift-workouts | a warm-up, openers of 8 seconds |
| `trainingpeaks-summary.csv` | made here | see below |

All four projects are MIT; notices in `LICENSES.txt`. The files are as published.

`trainingpeaks-summary.csv` is NOT a person's export: theirs are private. Its header is the one TrainingPeaks writes (45 columns,
the same in eight exports looked at on 24 Dec 2026), and its three done workouts carry the numbers of our own files in
`../rides/expected.json` (`garmin-edge810-power`, `garmin-fr70-run`, `garmin-pool`), so the same workout exists as a file and as a row. A missed workout, a
day off and one planned for 2099 stand beside them. Not checked yet: an export from an account set to miles.
