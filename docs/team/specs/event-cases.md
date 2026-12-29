# Every preparation a person may come with: the map (29 Dec 2026)

Ivan, 29 Dec, by voice: «Ти повинен проаналізувати все можливе… кожного людина від новачка до професійного світового атлета…
одна екосистема, і ніщо ні з чим не повинно конфліктувати… все повинно ґрунтуватися на якихось кейсах, дослідженнях, якихось людях.»

The rule of two layers (Ivan, 29 Dec 14:11 Oslo; owned by the thread «Узгодити навантаження між усіма видами спорту»): the base
is the person's body goal — cut, bulk, maintain — with a training style that suits their sport; a preparation for an event lies
on top of it as a theme for its weeks and then lifts off. Nothing below is a second engine: every row is built from the plan to a
start (`domain/start-plan.js`), the gym's mesocycle, the year plan of food (`domain/year-plan.js`) and the shared week
(`domain/one-week.js`).

Status: **on main** · **PR** (built, waits for Ivan's yes or CI) · **owned** (a thread builds it) · **gap** (nobody yet).

## 1. What people prepare for

| Event | Typical person | Status | Where |
|---|---|---|---|
| 5 km – marathon | from first-timer to experienced | on main | `start-plan.js` STP_RUN, sizes, taper |
| From zero to 5 km / 1 km swim | first-timer | on main | `start-free.js` c25k, STF_SWIM0 |
| Trail run with climb | runner | on main | `start-free.js` stfTrail (ITRA km-effort) |
| Gran fondo 50–200 km | rider | on main | STP_BIKE |
| Pool / open-water swim to 3.8 km | swimmer, triathlete | on main | STP_SWIM |
| Ultra run 50–100+ km, 18–24 h ride, 3-day events: build-up, event, recovery | experienced | owned | thread «Підготувати до ультра й багатоденних стартів» (`domain/ultra.js`) |
| Several starts in a season (main / on the way / as training) | amateur to pro | PR 784 | thread «Планувати сезон із кількома стартами» |
| Race pace over the climbs | runner, rider | PR 782 | thread «Розкладати темп старту за підйомами» |
| Food for a race: carbs, every hour, stomach | everyone with a race over 90 min | PR 769 | thread «Планувати харчування до старту й у дорозі» |
| **Triathlon (sprint, standard, half, full), duathlon, aquathlon as one preparation** | gym person, runner, rider, swimmer who joins the three | **this PR** | `domain/multi-prep.js`, `ui/screen-multi.js`, spec `multisport.md` |
| 1RM test / peak of 1–3 lifts | gym | on main | `domain/plan-peak.js` |
| Bodybuilding stage, all phases, safe limits | gym | owned | thread «Підготувати до виходу на сцену безпечно» |
| Powerlifting meet: three lifts, attempts, weigh-in day | gym | gap (partly: plan-peak tests 1–3 lifts) | next after this PR |
| Hyrox / fitness race (8 × 1 km run + 8 stations) | gym person, runner | gap | next; running decides most of the result (Brandt 2025, Front Physiol 16:1519240) |
| OCR (Spartan, Tough Mudder) | gym person | gap | after Hyrox, same frame |
| Cross-country ski race (Birkebeinerrennet 54 km, Vasaloppet 90 km) | Norway, Sweden, Finland | gap | ski has screens and records, no plan to a start |
| Ski season, mountain hike or trek (Galdhøpiggen, Kilimanjaro), altitude | gym person, walker | gap | a gym block before the season / a walking plan with climb |
| Fitness test of police, army, fire service (Cooper, push-ups, beep test) | young adults | gap | a test with a date, like plan-peak |
| A date for the body (wedding, holiday, photo) | anyone | on main | year plan of food, a cut with a date |
| Coming back after a break, illness, injury, pregnancy | anyone | on main (break, illness, marked place, pregnancy stop plans) | `start-plan.js` stpBody, `BACK` |

## 2. Who comes, and what the app must do for them

| Person | What the app does | Status |
|---|---|---|
| First-timer in a sport | starts from nothing (minutes, walk-run, 25 m lengths), never a hard plan | on main |
| Gym person who starts running or riding | the engine (heart and lungs) carries over, the legs for this sport do not: dose follows the sport's own history | owned by the load thread (rule 0b, not built) |
| Experienced amateur | three sizes, the suggested one with its reason | on main |
| Professional | only the person chooses the level; several starts; every number by hand | on main + PR 784 |
| Cut at the same time as a race | the cut pauses from 14 days before a race over 90 min, no deficit on race and long days | PR 769 |
| Under 18 | long races and hard sizes closed | on main |
| Over 60 | the leg target only under 60 (Bickel 2011) | owned by the load thread |

## 3. Order of work in this thread

1. Triathlon, duathlon, aquathlon as one preparation (this PR).
2. Hyrox and fitness races (gym + running), then OCR.
3. Cross-country ski race.
4. Powerlifting meet, fitness tests, the season of mountains and skiing.
Each one: research and the real apps first, Fable checks the numbers, built to the end, then one picture and one yes.
