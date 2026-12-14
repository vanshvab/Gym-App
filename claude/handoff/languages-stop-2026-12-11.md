# 🌐 Мови й переклади — зупинка за тижневим лімітом, 11.12.2026 23:30

Доповнює `languages-2026-12-11.md` (там план, масштаб, розподіл із ⚡).

## Стан
- У main (d35a0ae, v462): правило 0 у CLAUDE.md; лінт `test/cyrillic-literals.test.js` з базами (`cyrillic-literals.baseline.json`, `dict-keys.baseline.json`); `scripts/cyr-scan.js`; `scripts/cyr-migrate.js`; екран води на ключах (`strings/water.js`, тест `water-keys`); рядки «Витрат» на ключах (9d78dcd, тест `expenditure-keys`); раніше `profile.since` (941c22f).
- Локально й у черзі нічого не лежить. Робоче дерево чисте.
- Не живе-перевірено на overhuman.app (вода, «Member since», «Витрати»).

## Наступні кроки (по одному екрану на пуш)
1. `ui/shell.js` (67), `picker.js` (14), `account.js` (41), `volchart.js` (15), `charts`, `meals` (17), `supps` (73), `screen-food` (229), `progress` (30), `body` (66), `checkin` (44).
2. Цикл на екран: `node scripts/cyr-migrate.js --file=ui/X.js --area=X` (dry-run) → `--apply --prune` → злити рядки `GLUED` вручну в один ключ із `{placeholders}` (і множину де є число) → тест екрана en+uk (за зразком `test/water-keys.test.js`, мутація) → `node scripts/cyr-scan.js --shrink` → `scripts/ship.sh`.
3. Далі train/exercise/finish/meso/activities/strategy; старий дизайн (profile, import, onboard, crew, cycle, tabs) — після підтвердження координатора; domain-тексти з власниками 💊/🍽/🏋.
4. Заблоковано: P7 (ключі мізків) — чекає на екрани P6 від 🎨, бо `strings.test` червоніє на ключі без споживача. T07 — після схвалення Іваном.

## Відкриті питання / ризики
- Лінт сканує каталоги в `domain/` (exercise-detail, exercise-names, stations, exercise-search, food-base): нова вправа з українським описом дасть червоний тест. Рішення: перенести ці файли в `data/` або позначити `cyr-ok catalogue`; зробити окремим малим пушем до наступних міграцій.
- Хвіст `data/` (hevy 50, pulse 33, research 22, import 6, …) лінт не бачить.
- `cyr-migrate` не обробляє шаблонні літерали (`...`) і `{}` у тексті — лишає «для рук».
- ship.sh: повний прогін ≈ 45 хв, черга пуша 1 год+. `island-swipe.test.js` флейкнув один раз у загальному прогоні (окремо 36/36).
- Фонові процеси гинуть, коли відповідь завершується: ship запускати з `nohup` і опитувати в тій самій відповіді.
