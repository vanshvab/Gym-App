# Integrations and wearables (Ivan, 11 Dec)

**Order:**
1. 🧭 Fable — IA and list.
2. 🛡/📱 — legal check: each provider's terms, health data under GDPR Art. 9.
3. ⌚ Opus — connections.
4. 🎨 Opus — screens.

## 1. The "Integrations" folder (with the "Connections + Import & export" task already given to 🎨)
- **In "More" → "Connections":** a grid or list of tiles, each with the provider's logo and name, not plain text.
  - Logos only per the provider's brand guidelines (many forbid changing the logo; there are "Works with …" badges). Check each one.
- **A connected service:**
  - "glows": coloured or filled state, status ("Connected · sync 5 min ago"), a short summary (e.g. "Personal API");
  - inside: what is synced, the last sync, "Disconnect" with confirmation and data deletion (per the provider's terms).
- **A service that is not connected:** grey tile, "Connect" — the official OAuth or partner flow.

## 2. Providers through official APIs (no Bluetooth; works in the PWA)

| Provider | What it gives | Official route | Note |
|---|---|---|---|
| Garmin | activities, health, workouts to the watch | Connect Developer Program (in progress) | waiting for ENK + approval |
| Polar | activities, HR, sleep | Polar AccessLink API | developer registration |
| Whoop | recovery, strain, sleep, HRV | WHOOP Developer Platform | app approval |
| Oura | sleep, HRV, readiness | Oura API v2 (OAuth) | |
| Suunto, Coros, Wahoo | activities | partner APIs | partnership application each |
| Strava | activities | Strava API | limits and terms on data display — read them |
| Apple Health / Health Connect | everything from the phone | only the native app (HealthKit / Health Connect) | after the stores |

- Each provider is a separate task with its own terms and approval.
- Order by user value: Polar → Whoop → Oura → the rest. 💼 can validate this with the audience.

## 3. Bluetooth wearables directly (HR straps, sensors, trainers)
**In the queue (Ivan, 11 Dec):** write the logic now. Owner: 🚴 (new chat) with ⌚. Model: Opus.

- **Standard protocols, by their official Bluetooth SIG specifications:**
  - BLE Heart Rate Service (0x180D) — HR straps: Polar H10, Garmin HRM, Wahoo TICKR;
  - Cycling Power (0x1818), Cycling Speed & Cadence (0x1816);
  - Fitness Machine Service (FTMS, 0x1826) for trainers.
- **Limit:** Safari on iPhone has no Web Bluetooth. The transport plugs in later:
  - the native app (stores) — the main route;
  - Chrome on Android / desktop through Web Bluetooth — a possible early option for Android.
- **What is written now (pure functions in domain/, no DOM, no transport):**
  - parsers for the characteristics (HR + RR intervals, power, cadence, speed, the FTMS indoor bike data);
  - FTMS control commands: target power (ERG), resistance, simulation of grade;
  - the session: a live HR/power stream → time in zones (B1), average and max, load (the B1 formula), and a record in the activity format we already have;
  - control from a structured workout (the 🚴 builder): step → ERG target, with transitions and pause / resume;
  - device loss and reconnect, without losing the session.
- **Tests:**
  - byte vectors from the official specifications and recordings from real devices (anonymised) → the parsers give the expected values, computed independently;
  - a session simulation: the stream → zones and load against an independent calculation;
  - negatives: corrupted packets, a gap in the stream, out-of-range values;
  - mutation testing on the parsers.
- **The transport interface is one abstraction** (connect / subscribe / write / disconnect), so the native bridge or Web Bluetooth plugs in without changing the logic.

## 4. Data and rules
- Data comes through one ingest layer, with the source on every record and no duplicates when several devices report the same session (dedup by time and type).
- On disconnect, that provider's data is deleted per its terms.
- Health data:
  - separate consent per category;
  - not sent to AI as text.
- Tests:
  - contract tests on recorded real responses from each API;
  - deduplication;
  - disconnect deletes the data.
