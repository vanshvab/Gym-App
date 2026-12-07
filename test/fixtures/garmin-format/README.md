# Garmin export format — synthetic numbers

`week-bad-night.json` holds rows in the shape of Garmin's own export files
(`DI-Connect-Wellness/*_sleepData.json` and `*_healthStatusData.json`; the same
field names `test/garmin.test.js` builds its archive from): eight nights ending
6 Dec 2026, the last one short (400 min) with a low HRV (44 ms).

The NUMBERS ARE SYNTHETIC, chosen so the expected answer can be worked out by
hand (see `test/learn.test.js`, "today's load hint"). They are not the owner's
data. The owner's real export replaces them once it is shared; until then this
fixture proves the hint reads what the real importer (`garminDays`) produces.
