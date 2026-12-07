# Handoff — 🔔 Сповіщення (push, острів, листи, «Мій день»)

Стан на 2026-12-07, main = a6893ab (v218). Усе змерджено, тести зелені, нічого напівготового.

## Зроблено
- Push (worker/push.js, WebCrypto, RFC 8030/8291/8292): rest-таймер (Durable Object RestTimer), нагадування (заміри, добавки, тренування/вода/їжа через `plans`), invite-soon.
- Двомовність: `localize(msg,lang)`, `push_prefs`, імена `{uk,en}` через `bothLangs()`, вправи через `exNames(e)`. Тест `test/push-lang.test.js` — кожен тип, uk/en, без чужих слів.
- `push_settings`: вимкнені види, тихі години (tz), `gate()` → drop/quiet/send. SW показує quiet тихо; rest-push тихий, якщо апка видима.
- Острів: `toast(msg,{kind,icon,sub,action})`, `TOAST_KIND` у shell.js, `.island.k-event`.
- Листи: `letter()` у worker/index.js, двомовний `MAIL`.
- Shortcuts: manifest `shortcuts` + `?open=` → `openTarget()` (pulse.js). iOS Safari manifest shortcuts ігнорує — тільки Android/desktop.
- «Мій день» (domain/day.js, ui/screen-day.js, strings/day.js): `ST.profile.day` з `at`, міграція двох старих копій `dayMigrate()`, `dayFor(date)`, `dayWaterSlots`, `dayMorningHour`, `dayMealWindow/dayMealLogged`.
- Нагадування про їжу не шлеться, якщо прийом уже в щоденнику (`done` у `mealPlanItems`).

## Відкриті задачі
- Знахідок аудиту 2026-12-06 у моїй області немає (рядків таблиці не призначено). D13 виправив 🧩 у 33ef0e3.
- Не перевірено на живому overhuman.app і на iPhone (запит дозволу на fetch лишився без відповіді).
- Ризик: прийом, записаний далеко від своєї години, зараховується наступному прийому (`dayMealWindow`: половина проміжку до сусідів).
- Не існує: лист/потік видалення акаунта (вимога App Store) — окрема задача, не моя.
- Live Activity і кнопки в push — лише нативний iOS, у PWA неможливо.

## Підводні камені
- Змінна `L` затінювала хелпер `L(uk,en)` у `runReminders/runSupps` → cron мовчки падав. Тепер `Ln`; тримає `test/push-crons.test.js` (усі 4 крони на фейковому D1).
- `msDue()` має переходити на наступний обраний день після 2-денного вікна, інакше червоний бейдж назавжди.
- Читання не пише: `dayState` читає, `dayEdit` пише (`reads-dont-write.test.js`).
- Зміни `wrangler.toml` — для ОБОХ середовищ (top-level і `[env.legacy]`); DO `REST`, міграція `v1-rest-timer`.
- Рядки з числами — окремі ключі; нові фрази перед `"Закрити": "Close",`; нові тексти через `t()` у `public/js/data/strings/*.js`.
- Gender-тест ловить чоловічі форми («записав», «настав»).
- Розв'язка конфліктів у ship.sh: sw.js — брати origin; i18n/index.html — залишати обидві сторони.
- `planSync()` шле лише при зміні підпису (інтервал 20 с).

## Ключові файли
- worker/push.js, worker/index.js, wrangler.toml
- public/js/data/pulse.js (openTarget, planSync, notifSync, pushLangSync)
- public/js/domain/day.js, supplements.js, meal-windows.js
- public/js/ui/screen-day.js, screen-profile.js (notifSheet), screen-supps.js, screen-body.js (bodyRemind), screen-train.js (restNext), shell.js
- Тести: push, push-crons, push-lang, day, sync, state-persists, reads-dont-write, layout-lint

## Домовленості з іншими чатами
- 🌐 Переклади: `exNames()` і `bothLangs()` — їхні; я лише викликаю.
- 💊 Добавки: файли добавок міняти мінімально; години беруться з «Мій день».
- 🧩 Інтерфейс: бейдж замірів/D13 — їхній, не дублювати.
- 🎨 Дизайн: примітиви kit.js не чіпати.
- Правила Ivan: у роботі — тести змінених файлів, повний набір раз у ship.sh; скріни SE + 13, одна тема; довгі команди з timeout.
