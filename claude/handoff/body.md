# Handoff — 📸 Тіло, фото й друзі

Стан на 2026-12-07, main = e8ce471. Усе змерджено, нічого напівготового.

## Зроблено (усе в main)
- Фото прогресу: порівняння двох дат, повзунок «до/після», камера з контуром-підказкою, фото лише на пристрої (IndexedDB, `data/photos.js`).
- % жиру з рулетки (US Navy, Hodgdon & Beckett 1984 + Siri), ±3.5, тренд.
- Аватар на сервері (`worker/avatar.js`: перевірка JPEG, 20 завантажень/день, читають лише друзі; `data/avatars.js`).
- Вибір з галереї (кілька фото, дата з EXIF, питання, якщо день відрізняється) — 1e313cf.
- Аудит дизайну моєї області: V10, V12, V1, D15, D12, D11 — 7af22f6 (V4 зробив 🧩).
- % жиру з фото, лише за згодою (+18, Claude Sonnet, 1/день, `worker/body-ai.js`, `domain/photofat.js`, `ui/screen-bfai.js`) — 1a12d19.
- Рядки 71–77 (e8ce471): тьмяні підказки в замірах; меню плитки фото в тому ж листі (Зняти в апці / Вибрати з фото / Видалити); Видалити у перегляді внизу, не поруч із ✕; без кнопки «New photos» в картці Фото; Body fat = зважена підсумкова оцінка (рулетка + фото + тренд ваги) + окремі лінії на графіку + (i).

## 7 грудня, пізніше: оцінка з фото — набір замість однієї пози
- Одна оцінка = один чек-ін: фронт, бік і спина йдуть ОДНИМ запитом (до 3 фото «зараз» + до 3 «раніше»); якої пози нема — оцінка з наявних, екран це каже («Оцінено за n з 3 фото»). Чіпи Front/Side/Back прибрано, замість них три мініатюри. «Compare with» — раніший набір.
- Запит `/api/ai/bodyfat-photo`: `now` і `prev` — об'єкти `{front,side,back}`; старий формат (`pose` + рядки) ще читається для PWA, що не оновилась (worker/body-ai.js). worker/index.js не чіпали.
- Ліміту «раз на день» немає. Той самий набір — з кешу: запис у `ST.profile.bfAi` має `key` (SHA-256 байтів фото + стать/рік/зріст), `src`, `poses`; повтор показує збережене й нічого не шле, нове/перезняте фото — нова оцінка. Серверного кешу немає (фото не зберігаються).
- Ліміт лишився лише спільний AI_STRONG_DAY: при 429 — картка-попередження з іконкою і «коли знову», кнопка Estimate неактивна (`.k-bar .k-btn:disabled` тьмяніє для всіх екранів).
- Результат — головний блок екрана; «Delete all estimates» і «Turn off» — у меню «⋯» у шапці.
- Старі записи (з `pose`) читаються: `pfPoses()`.

## 7 грудня, ще пізніше: помилки AI і підказки до фото
- «The AI answered in a way that cannot be shown» — справжню причину ВСТАНОВИТИ НЕ ВДАЛОСЬ: відповідь Sonnet не логується (фото й відповіді не зберігаються навмисно), ключа AI в цьому середовищі немає, тож реального виклику й фікстури немає. Кандидати, які тепер усунені: відповідь не чистий JSON (преамбула/огорожа), діапазон на 1–2 пункти за межею (худий чоловік 2–6 %) або ширший за 15 пунктів, відмова моделі на фото без футболки. Worker тепер пише в лог лише КОД причини невдалої спроби (`bodyai attempt N unusable: json|range|wide|confidence|shape`) — після наступного живого збою видно, яка саме. Коли з'явиться справжня відповідь — записати її знеособленою фікстурою.
- Резерв (worker/body-ai.js): Sonnet → Sonnet ще раз із поясненням, чому не вийшло → Opus (BODY_AI_ESCALATE, за замовчуванням claude-opus-5-5). М'яка відмова no_body/not_photo одразу йде до Opus; minor/several_people не переспитуються. Парсер терпить ```json, речення навколо об'єкта; діапазон стискається до 3–50. Промпт каже, що людина без футболки/в шортах — звичайне фото.
- Невдала оцінка (`bodyai.unclear` / `bodyai.down`) звільняє бронь у ledger: ліміт не списується. Одна успішна оцінка = один запис у ledger із сумою токенів усіх спроб. Ціна невдалих спроб у ledger не видна (Opus недешевий) — стежити за AI_DAY_USD.
- Клієнт: помилка — картка з іконкою, людським текстом (що сталось і що робити) і кнопкою «Спробувати ще». Ноти моделі стали підказками «для точнішої оцінки наступного разу» (коди too_dark, harsh_light, too_close, tilted, busy_background + старі).
- Підказки до фото: власні SVG-іконки в icons.js (poseFront/Side/Back, frameFull, phoneUp, lightEven, samePlace, clothesMin); камера — силует пози (для side і без даних тіла — власний, `bpSilSvg`), рамка-кути, підказка як стати (`bpPoseTip`) під камерою; заглушка тайла в New measurements — іконка пози; у меню тайла — список із 6 правил (`bpRules`, відкритий до першого вибору, далі згортається; прапорець `ST.settings.bpRulesSeen`). Кнопку «Змінити» на картці Measurements прибрано (msSheet/msSave/msForm/addMeasure не чіпали — там 🧩).

## Відкриті задачі
- Чернетка замірів після виходу з апки (рядок 71–77, примітка Ivan): зараз лише `MSDRAFT` у памʼяті екрана (`msGather`, `msSave` у screen-body.js). Спільний механізм робить 🧩 — тоді замінити `MSDRAFT` на нього.
- Немає реальної записаної відповіді Claude для фікстури фото-AI: тести користуються власними відповідями в справжньому конверті API. Після першого живого виклику записати й знеособити.
- Текст privacy.html про фото й AI — на юридичний огляд до 🛡.
- Абревіатура DEXA додана в shell.js/i18n.js (ABBR, DICT) — повідомити 🧩/🌐.
- Живий overhuman.app не перевірено (WebFetch віддає лише оболонку SPA) — перевірити на iPhone: меню плитки, перегляд фото, Body fat.
- Файл `test/layout-lint.baseline.json` і a11y-baseline не росли; нові порушення в моїх екранах — нуль.

## Підводні камені
- Комбінована оцінка (`bfCombine`, domain/bodyfat.js): зважування за оберненою дисперсією; показання зсуваються на сьогодні за зміною ваги (Forbes 1987, FM/(FM+10.4)); вікно 42 дні; розрив >5 пунктів показується, а не усереднюється. Очікувані значення перераховані вручну: carry(20,100,98)=19.065; рулетка 21.0 + фото 13–17 → 18.1 ± 2.6.
- Попап не може містити input (rule 11, `test/no-popup-input.test.js`): вибір файлів — програмний `input[type=file]` у `bpPickFiles`, без `capture`.
- Видалення запису зі списку — завжди `dropRec(kind,id)` (є `bfai`); читання не пише.
- Рядки в `strings('body', …)`; нейтральна стать — `test/gender.test.js` ловить «прийняв/ввімкнув(-ла)».
- `test/net-safe.test.js` інколи падає під паралельним навантаженням (сам по собі 12/12) — не моє, час-залежний; ship.sh перезапуск проходить.

## Ключові файли
`public/js/ui/screen-body.js` (заміри, плитки, перегляд, Body fat), `ui/screen-bphoto.js` (порівняння, камера, сортування), `ui/screen-bfai.js`, `domain/bodyfat.js`, `domain/photofat.js`, `data/photos.js`, `data/avatars.js`, `data/strings/body.js`, `worker/avatar.js`, `worker/body-ai.js`.
Тести: bodyfat, body-fat-screen, body-photo-pick, body-photos, body-ai-screen, worker-bodyai, worker-avatar, avatar-friends, audit-body.

## Домовленості з іншими чатами
- 🧩: спільна чернетка форм (див. вище); V4 (профіль-лист не росте) — їхній.
- 🛡: перегляд privacy-тексту та маршрутів `/api/avatar`, `/api/ai/bodyfat-photo`.
- 🌐: DEXA у DICT/ABBR.

## 7 Dec (later) — estimate screen redesign and the AI brief

- Screen (ui/screen-bfai.js): top is the photo set (thumbnails, "Photo set" picker via `ST.settings.bfAiSrc`, "Compare with"); under it either the result or "Not estimated yet". The Estimate button exists only while the set on screen is not estimated (no record with the same `src` + `prev`, or the photos' fingerprint, worked out once in the background by `bfaiVerify`, is not among the saved keys — a retake on the same day). The grey cache paragraph is gone. Result = big range, a scale (photo band, best-guess line `pt`, tape ring), confidence chip, (i) with "visual estimate, ±3–5, not DEXA", a folded icon checklist of tips, trend. "What DEXA is", Delete all, Turn off are in the ⋯ menu.
- One pose recommendation for the estimate: relaxed (camera tips, rules list, `tipPump` agree); flexing is optional and only for the person's own shape comparison, said before shooting.
- AI brief (worker/body-ai.js): system prompt `BODYAI_SYSTEM` (role, per-sex reference looks, zone-by-zone method, what bends a photo, context as plausibility, comparison order, confidence, refusals); the schema asks for zones first, then range, point, per-angle quality, tips (codes). Context numbers (weight, weekly change, waist, neck, abdomen) are sent when valid. `BODYAI.promptV` = `PF_PROMPT` (photofat.js) and the cache key starts with `p<version>`, so the new brief is asked once for each set. max_tokens 1000.
- Not done: comparing old and new brief on Ivan's 07 Dec set — photos live only on his phone and there is no key here. `scripts/bodyai-compare.mjs` runs N repeats of the current brief (and of an older body-ai.js via `--old`) on his files and prints ranges and the spread; under 2 points over 3 runs is steady, otherwise try `--model claude-opus-5-5`. Cost of a run is about 5 images + 1000 output tokens.

## 7 Dec (wave 2) — row 84, error texts
- Worker: all attempts share one budget (`BODYAI.budget` 75 s, `minLeft` 20 s); an attempt is cut at what is left, none is started below `minLeft`. The app gives up at 90 s, so a reply it no longer waits for is never paid for.
- App: `bfaiErrText(e,c)` — offline, server unreachable, too slow, session ended (401), too many requests (429), photos too large (413), unclear/photo/minor, anything else "did not answer". Every one has a Try again; none says "did not answer" for a different cause. Tests: `test/body-ai-screen.test.js` (real route aborts/401/413/429/500, offline, 300 ms limit) and `test/worker-bodyai.test.js` (budget).
