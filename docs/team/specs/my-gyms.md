# My gyms (built 22 Dec 2026)

Owner: training. Code: `domain/gyms.js`, `domain/gym-spot.js`, `core/gym-place.js`, `ui/screen-gyms.js`, `data/strings/gyms.js`.
Tests: `test/gyms.test.js`, `test/gyms-ui.test.js`, `test/gym-spot.test.js`.

## Ivan's decisions, 22 Dec
- «Ти обираєш, що там НЕМА, це легше»: everything is there, the person marks what is missing. The look: «Це окей, все, одобрюю».
- No gym types: «не давай типу залу, просто давай один зал. І вибірка, що є, що нема. І вулиця це не є залом взагалі».
- No full-screen photo page: «не повинно бути, щоб повністю дуже широко відкривалася карточка залу».
- Never a question before a workout: «Це не повинен запитуватися кожен раз. Це дуже важливо».
- The day card with the gym's photo: «Да, перший виглядає окей». The warm-up advice: «розминка переноситься всередині тренування».

## How it is kept
- The first gym's equipment stays in `ST.profile.gym` (nothing was migrated); its name and picture, and every other gym whole, in
  `ST.profile.gyms[id]`, stamped `at`, merged by id. A deleted gym is `off:true`. `ST.profile.gymCur` is the last one, `session.gym` where a workout was.
- `lack` is what the person marked missing. Before any mark it follows from the first run's `have`; `have` is still written for older versions.
- A place (about 10 m) and an own photo are on the phone only: never in `ST`, on the server or in the backup.

## Which gym now (`gymChoice`)
The workout's own; picked by hand today; the linked gym the phone is in; the gym of this weekday or hour in the last 8 weeks (S256); the last one.

## Cable handles
53, in six groups as Ivan approved them on four sheets («Рукоятки топ», 22 Dec; the rotating and the thick one-hand handle
went the same day): pulldown 15, seated row 11, biceps 7, triceps 7, one hand 6, abs, legs and neck 7. The keys do not change when a label does. A gym whose cable machine was marked missing in the first run has none
of them; a neck harness is apart, because it takes plates too.

## Left as it was
The first run and the programme choice by place still use the presets (`STATION_PLACE`, `STATION_PRESET`, `domain/onboard-flow.js`).

## To add a thing
Its id in `GYM_CATS`, its name in `strings/gyms.js` (`item.<id>`), its two 160 px pictures in `public/img/eq/gym`.
