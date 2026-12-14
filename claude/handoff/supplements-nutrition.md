# Передача — 💊 Харчування й добавки (11.12.2026, чат 2)

## Зона
screen-water.js, domain/water.js, screen-supps.js, domain/supplements.js, domain/supp-safety.js, worker/supp-lookup.js, screen-strategy.js, data/strings/supp.js і food.js, CSS води/добавок в index.html; ціль дня й підлога енергії в domain/nutrition.js (dayTargets, dayFloor, bmrEstimate, measureNeedsText); **domain/fuel.js, domain/energy.js** (нові).

## Зроблено (main)
- **P4 (57828e6)** — вуглеводи за видом дня. `fuel.js`: `dayKindOf` / `fuelWeekKinds` (минулий день — навантаження з `loadDays` + хвилини витривалості bike/run/swim: <20 rest, 20–90 train, >90 або ≥90 хв hard, >240 хв long; майбутній — план тижня каже «чи», медіана навантаження цього дня тижня за 6 тижнів — «як важко»; поки P1 (`loadDays`) нема в main — лише план, train/rest, як раніше). `carbSplit` — частки 3:5:7:9, water-filling у межах [max(0,75×середнього, вуглеводи підлоги); 1,75×середнього], цілі грами за найбільшою остачею → тиждень точний. `fuelAdvice` (до/під час/після), `carbsVsScience` (г/кг проти Burke 2011, для рядка §4.2 п.5). `dayTargets` — та сама форма, `kind` + `'hard'` (екран стратегії й рядок коуча читають його як тренувальний). Справжній кейс Івана: 239/307 г, тиждень тепер рівно 1876.
  - Відхилення від плану: «297/188» неможливо при точній сумі — два тренувальні дні по 296 (у тесті пояснено).
- **P5 (6d52542, v424, перевірено файл на overhuman.app)** — доступна енергія. `energy.js`: `exerciseKcal` (потужність → годинник → MET 2011 з кодом біля кожного; мінус частка спокою Mifflin/1440×хв; зал раз), `energyAvail` (лише завершені повні дні), `energyWatch` (nodata/quiet/low/long, add.kcal/carbs, сигнали: вага >1 %/тиж; R і S з P3 через typeof, коли зʼявляться), `measuredExKcal` → `dietFloor` у dayFloor/cutFloor/trainingLimits (14 днів запису, кожен порахований, є виміряне тренування; інакше null — підлога як була).
- Тести: day-carbs (16), fuel (10), energy (13), day-floor оновлено; property 2000 тижнів / 150 пар; мутації — кожна червона.

## Наступне
- **P6/P7 (🎨/🌐)** беруть: `dayKindOf`, `fuelAdvice`, `carbsVsScience`, `energyWatch` — домен повертає лише коди й числа, тексти ще не написані.
- Коли P1 (🚴) зайде в main — `loadDays` підхопиться сам; перевірити day-carbs на реальній фікстурі. Коли P3 (🏋) — `recoveryWeek`/`strengthHeld` підхопляться в сигналах energyWatch; перевірити назви/форму.
- Плановане навантаження конкретного дня плану (`loadOfSession` на запланованих сетах) не підключене: у домені нема відповідності «дата → день плану». Зараз — медіана дня тижня (спец §4.1 допускає).
- В `queue.md` розділу 💊 більше немає («0 із 14» закрито 3bf1c90). Наступне з власного списку: measureNeedsText → ключі t(); T39 (харчування з онбордингу) — коли дійде черга.

## Непорушне
- Жодних доз, схем підвищення, «скільки колоти» для Rx/пептидів/несхвалених. У Claude йде тільки введена назва.
- Енергія: жодних діагнозів і «їж менше».

## Відкрите
- Контрактний тест supp-lookup на записаній справжній відповіді Claude.
- Юристу: L1 (MDR, SUPP_SAFETY_STACK), L3 (згода на передачу назви в США); формулювання нотатки про енергію (P7) — звірити з docs/legal-questions.md.
- Живий overhuman.app з акаунтом Івана: день відпочинку ≥ підлоги; вигляд «день важкого тренування», коли є ≥90 хв вело/бігу.
- test/nutrition.sim.js падає на leanMass (ST.profile.bf undefined) — не в run-tests, стара проблема, не від P4/P5.
- ship.sh тут ≈ 20 хв прогін + ≈ 20 хв наздоганяння; запускати через Bash run_in_background з timeout ≥ 5400 с. Флейки під навантаженням (a11y-lint, logger-keyboard, desktop, layout-lint таймаути) — просто перезапуск. Трейлери в повідомленні не писати — ship додає сам (CLAUDE_SESSION_URL).
