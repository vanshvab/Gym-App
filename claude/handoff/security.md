# Handoff — 🛡 Безпека й структура (2026-12-11)

## Стан
- Аудит B1–B10 зроблено й у main: B1–B7 раніше, B8 34b5bc1, B9 85f3821, B10 2ee59fe.
- B10 доповнення 0699d4c (v259): CSP/HSTS/XFO на самій сторінці й статиці через `public/_headers`
  (статику Cloudflare віддає повз Worker — `secure()` бачить лише /api/* і /login). До цього на живому
  overhuman.app сторінка йшла БЕЗ заголовків. Перевірити на живому після деплою: `fetch('/')` →
  `content-security-policy` є.
- Захист AI від зловживань (worker/ai-guard.js) + тайм-аут листа входу — v260. Живий v259 перевірено:
  CSP/HSTS/XFO на сторінці, застосунок під CSP без помилок у консолі.
- Черга пушів ship.sh, паралельні тести з трасуванням, merge-драйвер списків, `--weekdays` — готові.
- a11y-lint + baseline (17 рядків), api() з кодами помилок (offline/timeout/server), aria-labels — у main.

## 11.12 (чат «🛡 новий»)
- Флейкі під навантаженням знайдено й прибрано (тести лише): pages — міряв панель цифр посеред її
  180-мс в'їзду (kpadin); food-card-steady — тапав чіп, що ще анімує натиск (button:active, 90 мс),
  Playwright казав «not stable» і на ретраї скролив липку панель → сторінка в 0. Нове в probe.js:
  `P.settled()` (чекає кінця анімацій, без тайм-аутів) і `P.tap(sel)` (settle → tap → settle).
  Доказ: 90/90 (10 раундів × 3 паралельно × 3 тести + 2 CPU-пожирачі); мутації ловляться.
  keyboard-steady у мене не впав жодного разу (51 + 30 прогонів) — не чіпав.
- claude-screen (впав у моєму ship 11.12): чекав відповідь сервера фіксованими 400–800 мс; тепер чекає
  стан застосунку (CSTAT/CASK не null і немає .k-wait) та виклик у журналі заглушки. 30/30 під
  навантаженням, 3 мутації ловляться. Решта згаданих у handoff-ах флейкі (net-safe, weekly,
  body-fat-screen, desktop, crew-safety, food-search-net) у моїх 5 повних прогонах не впали.
- Спільний корінь усіх знайдених флейків: фіксоване очікування (waitForTimeout N мс) там, де треба
  чекати подію — кінець анімації (`P.settled()`), відповідь сервера (стан застосунку + немає `.k-wait`),
  виклик у журналі заглушки. Ще один такий кандидат — garmin-screen (впав у ship 11.12, 9 кейсів uk,
  окремо 26/26 зелений) — не розібраний. Наступному 🛡: пройти тести на `waitForTimeout` перед
  перевіркою стану й переводити на умови, по одному, з доказом під навантаженням.
- НЕ запускати два ship.sh в одному контейнері: 6 потоків на 2 ядра — тести впираються в ліміт 240 с.
- Черга пушів: `scripts/ship-lock.sh` + `test/ship-lock.test.js` у main (b7da74c), але ВИМКНЕНА
  (17e8be0): git-проксі сесій створює гілку, а видалення дає 403, перезапис блокує класифікатор.
  Lock, узятий о 01:32, висів; ще один чат перехопив його о ~02:45 — він теж висить — Ivan має видалити гілку `ship-lock` на GitHub. Cloudflare
  lock-гілку не збирав (0 check-runs) — його налаштування працює.
  Варіанти далі (рішення Івана/координатора): (а) дозволити сесіям видаляти саме `ship-lock`;
  (б) жити без черги: догін після обгону перезапускає лише тести, що читають і прибуле, і свій коміт —
  для коміту в одній області це секунди (2 з 233), але зміна спільного (probe.js, kit.js) тягне всі
  браузерні тести (129 з 235, 13,5 хв у моєму пуші 11.12). Тобто обгін усе ще дорогий саме для
  спільних файлів; черга з дозволеним релізом лишається найкращим рішенням.

## Відкриті задачі (номери з таблиці аудиту)
- a11y-рядки: 17 записів у `test/a11y-lint.baseline.json` (здебільшого food — контраст). Baseline лише коротшає.
- D1: екрани геть з `data/api.js`, `data/sync.js`, `data/pulse.js` → `ui/`; data лише публікує події;
  grep-тест «data/ не торкається DOM».
- D2: розбити `worker/index.js` (~1800 рядків) на модулі + таблиця маршрутів. Graphify проіндексовано
  (vanshvab/Gym-App) — callers/impact через нього.
- D3: реєстр onSaved, тест списків, простори імен.
- E: документи = код. SECURITY.md бреше: пише «токен у HttpOnly cookie, не в localStorage» — насправді
  токен досі в localStorage (B4 варіант 2, HttpOnly-cookie, відкладено координатором). Також описати
  заголовки, хешовані коди, ліміти, ai-guard. ARCHITECTURE.md; тест на однакові блоки env у wrangler.toml.
- Прибрати старі рядки './js/…' із SHELL у `public/sw.js` (не використовуються з STATIC/scriptsOf).
- Юридичне (черга після B): privacy + terms, «чернетка, не перевірено юристом» лише в репо,
  `docs/legal-questions.md`; контакт hello@overhuman.app.
- B4 варіант 2: сесія в HttpOnly cookie замість localStorage.

## Підводні камені
- Статика ≠ Worker: заголовки для сторінки — лише в `public/_headers` (тест
  `asset-security-headers` тримає їх = `worker/headers.js`). probe.js читає `_headers` як Cloudflare.
- CSP: жодного eval/new Function у застосунку (`no-eval.test.js`); тести мають 'unsafe-eval' лише в probe.
- D1 обмежує 100 параметрів — harness це імітує; не біндити списки id, а JOIN.
- `ai-guard`: 10/хв, 120/год, ≤25 % денного бюджету на акаунт; тести, що б'ють модель десятками
  викликів, ставлять `AI_BURST_MIN/HOUR` високо в env (як worker-bodyai).
- Ніколи `git checkout <file>` з незакоміченою роботою; мутації — через копію файлу.
- Довгі команди — з timeout; `run-tests.js --changed` без timeout раз висів 1 год 43 хв.
- Пуш вручну блокується — лише `scripts/ship.sh`. `lock_branch` порожній: сесія не може видалити гілку
  (403 від проксі) — не вмикати, доки реліз не стане можливим.
- Тест, що тапає кнопку двічі поспіль або кнопку в липкій панелі, — через `P.tap()`, не `pg.tap()`.
- curl з контейнера до overhuman.app блокує проксі — живу перевірку робити через Chrome.

## Ключові файли
worker/index.js, worker/input.js, worker/oauth.js, worker/push.js, worker/headers.js, worker/ai-guard.js,
public/_headers, schema.sql, public/js/data/api.js, public/sw.js, scripts/ship.sh, scripts/run-tests.js,
scripts/merge-lists.js, test/worker-harness.js, test/worker-security.test.js, test/ai-guard.test.js,
test/probe.js, test/asset-headers.js, test/a11y-lint.test.js.

## Домовленості з іншими чатами
- 🤖 AI-функції: знімає ліміти на людину для DeepSeek/Haiku (`aiRoom`/`aiLimits` — їхні). Мій шар —
  `aiGuard` після `aiRoom` у `aiReserve` і `aiBudgetWatch` в `aiSettle`; коди відмов 'burst'/'share'
  ідуть клієнту як `reason:'limit'`. Якщо 🤖 підніме AI_DAY_USD — частка 25 % масштабується сама.
  Лист Ivan на ALERT_EMAIL (типово hello@overhuman.app) раз на день на поріг 50/80/100 %.
- 🌐 Мови: i18n не моє. 📸 Тіло: я лише підняв ліміти темпу в env worker-bodyai.test.js.
- Флейкі, не мої: kit-states (🎨), weekly property lo=hi=0 (🤖).
- Нічний прогін 3:17 — Ivan вимкнув.
