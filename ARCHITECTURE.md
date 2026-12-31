# Архітектура OVERHUMAN

Документ існує, щоб людина ззовні могла зайти в репо, знайти потрібний файл і
змінити його, не зламавши сусідні. Друга причина: застосунок згодом стане
нативним на iOS і Android, і порт має бути перекладом файлу у файл.

Правила, вже вирішені для всіх, — у `CLAUDE.md` (дизайн, текст, стан, верстка,
тести, пуш). Безпека — у `SECURITY.md`. Модель харчування — у `NUTRITION.md`.
`test/docs-match-code.test.js` тримає цей документ чесним: кожен файл `core/`,
`domain/`, `data/` і `worker/` тут названий, і кожен названий файл існує.

## Шари клієнта

```
public/
  index.html   розмітка, стилі kit, ОДИН список скриптів у порядку завантаження
  sw.js        service worker: офлайн, скрипти читає з index.html (scriptsOf)
  _headers     заголовки безпеки для статики (SECURITY.md)
  privacy.html, terms.html, about.html, claude.html   документи англійською; українською в uk/, норвезькою в no/;
               вигляд і вибір мови: site/doc.css, site/doc.js (SECURITY.md, «Відкрите»)
  js/
    core/      дати, мова, сховище — нічого не знає про предметну область
    domain/    уся логіка тренувань і харчування — НЕ ЧІПАЄ DOM
    data/      хмара, синхронізація, імпорт, тексти й картинки-дані
    ui/        оболонка, kit, графіки, екрани — шар, що малює
    app.js     маршрутизатор і старт, вантажиться останнім
```

Без збірки: звичайні глобальні функції, імена верхнього рівня унікальні на весь
репозиторій (`test/globals.test.js`). Новий скрипт — у `public/index.html` у
порядку завантаження; доменний файл ще й у `FILES` тестів, що вантажать домен.

Залежності йдуть вниз: `ui` → `data` → `domain` → `core`.

### Правило, яке не можна порушувати

**У `core/` і `domain/` заборонені `document`, `$()`, `render()`, `sheet()`, `toast()`,
`window`.** Це умова порту: `domain/` — чистий розрахунок на простих об'єктах, його
можна запустити в Node, перекласти на Swift чи Kotlin або винести на сервер (так уже
зроблено з `domain/import-structure.js`, який Worker імпортує напряму).

Де предметному шару треба повідомити UI, він **повертає значення**, а не малює:
`save()` повертає `false`, коли браузер відмовив у записі.

`test/domain.test.js` перевіряє правило для кожного файлу `core/` і `domain/`.

**Відкрите (аудит D1):** у `data/` частина файлів ще малює сама — `sync.js`,
`avatars.js`, `body-photocheck.js`, `hevy.js`, `i18n.js`, `import-ai.js`, `photos.js`,
`program-import.js`, `research.js` (`api.js` і `pulse.js` вже ні: їхні екрани — `ui/account.js`,
`ui/screen-crew.js`, `ui/pulse-ui.js`; data повідомляє екран через `emitData` / `onData`). Ціль: екрани з них переїжджають в `ui/`, `data/` лише публікує
події, і тест «data/ не торкається DOM» стає таким самим, як для `domain/`.

### Стан

Один об'єкт `ST` (`core/store.js`), одна точка запису — `save()`: пише весь стан у
`localStorage` і будить синхронізацію (`data/sync.js`). Нічого не пише сховище чи
мережу саме. Як злиття між пристроями не губить рішень (`at`, `SYNC_FIELDS`,
`dropRec`, `syncGuardPush`) — у `CLAUDE.md`, розділ «State».

Окремо від `ST`: інтимні дані (`core/private.js`, ніколи не покидають пристрій) і
фото (IndexedDB, `data/photos.js`).

## core/

| Файл | Відповідає за |
|---|---|
| `core/store-app.js` | `storeApp()`: ios, android чи порожньо в браузері; єдине місце, де питають, чи це апка з магазину |
| `core/dates.js` | Дати в локальному часі, `uid()` |
| `core/lang.js` | Мова інтерфейсу і `t('ключ', {змінні})`: англійська — джерело, українська — переклад, множина через `Intl.PluralRules` |
| `core/store.js` | `ST`, `load()` / `save()`, читачі зі значеннями за замовчуванням |
| `core/family-keep.js` | Список покупок сімʼї на цьому телефоні (не в `ST`): що востаннє відповів сервер і зміни, що чекають на звʼязок, кожна зі своїм часом; окремо для кожного акаунта |
| `core/gear-keep.js` | Чи спорядження (`ST.gear`) йде в акаунт: лише з окремою згодою; без неї лишається на телефоні й чекає свого власника після виходу |
| `core/gym-place.js` | Де мої зали, їхні години й абонемент: лише на телефоні, під окремим ключем, не в `ST` |
| `core/weather-place.js` | Місце прогнозу (заокруглене до 0,01°, близько 1 км) й останній прогноз: лише на телефоні, під окремим ключем, не в `ST` |
| `core/last-seen.js` | Останні відповіді сервера для цього акаунта (рядок Admin, друзі, лічильники): малюються з першого кадру, потім звіряються. Лише на телефоні, не в `ST`, без токена, стираються при виході |
| `core/private.js` | Цикл і самопочуття під окремим ключем (`SECURITY.md`) |
| `core/drafts.js` | Чернетки форм (`ST.forms`): що введено й ще не збережено. Пишеться через `save()`, не синхронізується, зникає після збереження |
| `core/pro.js` | Що сервер востаннє сказав про план людини (`GET billing/me`): хто має Pro, межі безкоштовного плану (`proLimit`), що взагалі входить у Pro (`proAdds`). Лише в памʼяті; вирішує сервер (`worker/billing.js`). |
| `core/view.js` | Вибір «на що дивлюсь»: вкладка, період, метрика (`viewOf` / `viewSet` → `ST.settings.view`). Один шар замість `let` у кожному екрані; синхронізується як налаштування (`['settings','view']` у `SYNC_FIELDS`) |
| `core/resume.js` | Де відкривається застосунок: п'ять правил (перший запуск, посилання, місце ≤ 30 хв, тренування, холодна вкладка) — `resumeTarget(rec, now, has)`; запис `overhuman.ui` читає й пише `ui/workout-bar.js` |

## domain/

### Тренування

| Файл | Відповідає за |
|---|---|
| `domain/muscles.js` | Орієнтири обʼєму на мʼяз за RP: MV, MEV, MAV, MRV |
| `domain/catalog.js` | Вбудовані вправи і підстава кожного тегу; свої лежать у сховищі |
| `domain/exercise-names.js` | Українські назви й пошукові синоніми вправ, підписи обладнання |
| `domain/exercise-search.js` | Пошук двома мовами, назва для екрана, своя вправа |
| `domain/exercise-detail.js` | Опис, техніка й помилки кожної вправи, обома мовами |
| `domain/exercise-videos.js` | Technique video per movement: YouTube id, chapter, channel, when it was checked; the nocookie player address |
| `domain/share-things.js` | Картка «цікавий факт» для поширення тренування: тоннаж сесії як кількість відомих предметів (маси з `docs/science/sources.md`, S77–S110), які предмети підходять до ваги (`shareFits`) |
| `domain/share-far.js` | Скільки кілометрів тижня, місяця чи року: справжня відстань (Київ–Львів, марафон, частка екватора), довжини з `docs/science/sources.md`, S445–S449 (`farPick`, `farOfActs`) |
| `domain/exercise-text.js` | Власна техніка й виправлена назва вправи з ключів `exd.*` / `exn.*` (`data/strings/exd-<діапазон>.js`, англійська перша) замість спільного шаблону родини; аудит каталогу 11.12 |
| `domain/exercise-merge.js` | Одна вправа — один запис каталогу (Іван, 13.12): мапа старий id → залишений (`EX_MERGED`), стара назва стає словом пошуку, а весь стан (сети, програми, мезоцикли, обране, нотатки, імпорт) переходить на залишений id при завантаженні й після синку |
| `domain/meso.js` | Рушій RP: спад RIR, приріст сетів за фідбеком, локальний MRV, делоад, підказка ваги й повторів |
| `domain/programs.js` | Бібліотека готових програм — дані, що стають звичайним планом |
| `domain/week-build.js` | Складання тижня з тренувань за видами спорту: `weekBuild`, `weekSuggest`, `weekCost`, `weekSessionsOf`, `weekTopLevel`; правила R1–R9, без годинника й випадковості |
| `domain/onboard-flow.js` | Перший запуск: які питання, у якому порядку (`OB_Q`, `obPath`/`obNext`/`obPrev`) і що з відповідей виходить (`obWeekOf`, `obProgram`, `obPlan`, `obAge`); перенесено з прототипу без змін поведінки. Спирається на `weekSuggest`/`weekBuild` (`week-build.js`) і `STATIONS`/`STATION_PRESET` (`stations.js`) |
| `domain/draft.js` | Блок під людину з шести відповідей (мета, дні, хвилини, рівень, пріоритети, зал) |
| `domain/rebuild.js` | Той самий тиждень роботи на іншу кількість днів |
| `domain/session-time.js` | Скільки триває тренування за типом вправи, підгонка програми під хвилини і мʼязи нижче MEV |
| `domain/plan-edit.js` | Правка плану, що вже йде |
| `domain/plan-undo.js` | Крок назад і вперед у правці плану: план, дні записаних тренувань і нотатка повертаються разом; якщо план відтоді змінило щось інше, кроки відпускаються |
| `domain/plan-list.js` | Плани людини списком: який увімкнено, порядок, дії |
| `domain/plan-folders.js` | Папки програм і вигляд: плоскі мапи в `ST.plans` (назва, порядок, згорнута, колір, іконка папки; де лежить програма, її колір, іконка, опис) і сортування, кожне значення зі своїм штампом у синку |
| `domain/program-share.js` | Що їде з надісланою програмою чи папкою: дозволені поля, без ваг, історії й даних про тіло; чия програма. Той самий файл читає Worker |
| `domain/profile-vis.js` | Що бачать інші в профілі: вибір (`settings.profVis`), опис, займенники, програма, останні 4 тижні; список очей читає й Worker |
| `domain/plan-status.js` | Стан програми (активна, не завершено, завершено), що зробить перехід на іншу, повернення після перерви, один активний план після синку (`normalizePlans`) |
| `domain/week-flow.js` | Як проживається тиждень плану: лише вперед, наступний день |
| `domain/deload.js` | Делоад раніше: рішення, до/після, скасування |
| `domain/deload-signal.js` | Сигнал розвантаження: сила нижче двічі поспіль (S) і відновлення гірше (R); тиша й «Не зараз» з `at` (brain-spec.md §3) |
| `domain/plan-days.js` | План на іншу кількість днів: пропозиція, хвилини, понеділок, скасування (`ui/plan-days.js`) |
| `domain/plan-peak.js` | Peak for a record: 1–3 lifts, a 3–4 week block laid over the active plan (`m.peak`, the plan's days never rewritten), the gate, the test morning's readiness, the warm-up and three attempts, the result |
| `domain/strength.js` | My strength: today's estimate of a lift (`liftBests`), a robust line over the logarithm of time through the sessions `liftRows` counts, what it rose in a month and over the counted weeks, the next round weight and the steps to it; or the plain reason. Nothing looks ahead |
| `domain/strength-rel.js` | The same lift for the body weight: the ratio, the level and the share of competing lifters below it (squat, bench press, deadlift; S561–S564), the ratio by session and what moved. Machines have none |
| `domain/plan-prio.js` | Priority muscles on one's own plan: up to three grow, the rest are held — a pure rebuild of the days (`planPrio`), the choice stored on the plan (`m.prio`), applied to days another device kept (`prioSettle`) |
| `domain/session.js` | Тренування, що йде: годинник, таймер відпочинку, план проти зробленого |
| `domain/session-volume.js` | Що одне тренування дає кожному мʼязу проти його тижня |
| `domain/set-spec.js` | Один читач запису «сети × повтори» для всіх джерел |
| `domain/load.js` | Скільки насправді важив сет (пояс, асистований тренажер) |
| `domain/plates.js` | Блини на кожен бік грифа з того, що є в залі |
| `domain/warmup.js` | Розминочні сети перед першою важкою вправою на мʼяз |
| `domain/stations.js` | Що стоїть у залі: 69 позицій, що потрібно кожній вправі (`stationNeed`), заміни (`STATION_ALT`), набори місць; читає `exBlocked` через `gym.have` |
| `domain/own-room.js` | Скільки свого вміщує безкоштовний план (Іван, 25.12): `ownHeld` рахує додане рукою (вправи, рецепти, інтервальні тренування, зали) й мезоцикл, що йде (`mesoHolder`); `ownRoom` каже, чи є місце ще для одного. Імпорт, напої й синхронізація не рахуються; числа з `proLimit`; двері — `proDoor` в `ui/screen-pro.js` |
| `domain/gyms.js` | Мої зали: перелік речей (`GYM_CATS`), чого немає (`gymMissing`, `gymMark`), що це забороняє (`gymNeedMiss`), який зал зараз (`gymChoice`: вибір рукою, місце, звичка, останній) |
| `domain/gym-spot.js` | Місце залу за геолокацією: чи певна вона, який привʼязаний зал поруч |
| `domain/gym-cost.js` | Скільки коштує зал: рік абонемента й одне відвідування з тренувань у цьому залі |
| `domain/avoid.js` | Чого не програмувати (немає тренажера, болить) і чим замінити |
| `domain/doctor.js` | Кому дзвонити: номери країни (`DOC_CALL`, лише від офіційного видавця; 112 для 27 країн ЄС, `DOC_EU`), де телефон зараз: часовий пояс, а профіль лише коли пояс не каже країни; екран «Коли до лікаря» — `ui/screen-doctor.js` |
| `domain/ill.js` | «Хворію» для залу: план чекає, повернення з меншою вагою й меншою кількістю сетів (`ui/ill-card.js`) |
| `domain/swap.js` | «Тренажер зайнятий»: кандидати на заміну за правилами |
| `domain/validate.js` | Дивні дані в сеті: вердикт, ніколи не відмова |
| `domain/records.js` | Особисті рекорди й підсумки сесії |
| `domain/stimulus.js` | Стимулюючі повтори замість тоннажу |
| `domain/training.js` | Обʼєм проти орієнтирів, динаміка, аудит відмов, вага тіла |
| `domain/ex-progress.js` | Які вправи ростуть, тримаються, падають |
| `domain/distribution.js` | Розподіл роботи як положення відносно MEV–MRV, а не лічба сетів |
| `domain/vol-period.js` | Обʼєм мʼязів за будь-який період: тиждень, місяць, 3 місяці, рік, усе, свої дати, блок; з чим порівняти; довгий період як середній тиждень |
| `domain/body-map.js` | Яка частина малюнка тіла — який мʼяз і наскільки підсвічена |
| `domain/muscle-rest.js` | Скільки годин мʼязу між сесіями; анкета болю, що цього вчить |
| `domain/checkin.js` | Чек-ін: коли пора зважитись, пропуски ваги, замірів і фото |
| `domain/soreness.js` | Питання про біль перед мʼязом і що воно змінює |
| `domain/day-ready.js` | Підказка навантаження на сьогодні зі сну й HRV |
| `domain/night.js` | Коротка ніч (сон + HRV/пульс спокою проти власних 30 ночей) і пропозиція легшого дня в логері — лише коли власна історія це доводить (S17) |
| `domain/recovery.js` | Відновлення в часі: ночі годинника поруч із тренуваннями й їжею |
| `domain/learn.js` | Самонавчання, модель: байєсівське оновлення MRV на мʼяз. Чисте |
| `domain/learn-obs.js` | Докази з блоків і рішення людини (`ST.learn.dec` з `at`) |
| `domain/learn-cut.js` | Strength on a cut: main lifts falling while the weight drops → the next slower diet pace (`cutStrength`, S146) |
| `domain/coach.js` | Правила над усім вищим. Жодної поради без даних під нею |
| `domain/explain.js` | Бриф вердикту правила для пояснення ШІ — лише те, що правило порахувало |
| `domain/weekly.js` | Тижневий звіт за правилами з власних записів |
| `domain/compare.js` | Одне правило для кожного порівняння (Іван, 15.12): обраний період, середнє кількох завершених тижнів чи місяців, незавершений — лише з тими самими днями, тиша на малих даних, колір лише проти цілі (S23) |
| `domain/stats.js` | Підсумки періоду, тіло по днях, сети на мʼяз у часі |
| `domain/year-plan.js` | План на рік: ланцюжок до шести фаз харчування, вага тиждень за тижнем через `diet.js`, що планувати не можна, смуга, збіги з календарем; фазу змінює лише `yearGo()` після згоди |
| `domain/month.js` | Календарний місяць як звіт: межі й кількість тижнів, підсумки у формі спільних плиток, день за днем, серія тижнів, вправи місяця, рекорди місяця |
| `domain/recap.js` | Підсумок місяця як історія до шести екранів: що каже кожен екран (лише через спільні селектори), порада в план, картка нового місяця |
| `domain/recap-year.js` | Підсумок року як історія до десяти екранів: дні, піднята вага, вправа року, рекорди, м’язи, звична година, інший спорт, цифри, особисте; рік із середини чесно рахується з першого місяця |
| `domain/compare-periods.js` | Два періоди поруч: однаково довгі відрізки, підсумки, рядки за видами, тижневі лінії, і чого бракує. Усі числа зі спільних селекторів, нічого не пише |
| `domain/compare-sets.js` | Набори показників для порівняння двох періодів: готові й власні, що показувати, у якому порядку й які вправи. Лежать у `ST.settings.duo` |
| `domain/activities.js` | Біг, плавання, вело, хайк, сніг — силова лише один тип |
| `domain/endur-stats.js` | Підсумки витривалості для нового дизайну: вид спорту активності, тижневі суми (кількість, час, км, набір) |
| `domain/thresholds.js` | Пороги (потужність, темп, CSS, пульс) як рішення людини з `at` у `ST.thr`; опори пульсу, зони, пропозиції порогів (load-model.md 2.1, 2.6) |
| `domain/train-load.js` | Навантаження тренування за джерелом, денний ряд, Фітнес / Втома / Форма, попередження (load-model.md 2.1–2.4) |
| `domain/cardio-rest.js` | Кардіо → мʼязи ще відновлюються (8/24/48 год за навантаженням), причина `'cardio'` у `muscleTiredness` (load-model.md 2.5) |
| `domain/endur-records.js` | Найкраща потужність за тривалістю (5 с – 1 год) з файлів заїздів: крива, порівняння двох періодів, що побив новий заїзд. Екрана ще немає |
| `domain/workout-build.js` | Конструктор тренувань витривалості: кроки, повтори, цілі у % порогу, підсумки (час, відстань, навантаження B1, зони), перевірка, шаблони, збережені `ST.stw` |
| `domain/workout-verdict.js` | one piece of advice about a built workout, from the person's own history |
| `domain/workout-file.js` | Тренування конструктора як файл: .ZWO для Zwift (вело, % порогу), .FIT для годинника чи велокомп'ютера кабелем; що не вміщується, називає, а не вгадує |
| `domain/watch-workout.js` | Заплановане вело, біг чи плавання як план для годинника: кроки, повтори, цілі; що і коли йде на Apple Watch та Garmin |
| `domain/workout-read.js` | Те саме навпаки: .ZWO, .ERG, .MRC, .FIT → тренування конструктора; чого не можна сказати точно, те називає і не вгадує |
| `domain/ble.js` | Bluetooth-датчики без транспорту: пульс 0x2A37, швидкість/каденс 0x2A5B, потужність 0x2A63, дані велотренажера FTMS 0x2AD2, команди й відповіді FTMS 0x2AD9 |
| `domain/calendar.js` | Календар тренувань: заплановане (`ST.cal`, рішення з `at`), що з нього зроблено, перенесення, серії, пауза чи зсув плану. Екрани — `ui/screen-cal.js` (тиждень, тренування, додавання) і `ui/cal-views.js` (день і місяць) |
| `domain/prep.js` | Підготовка до старту: план (`ST.prep`, рішення з `at`), його записи в календарі на чотири тижні, зведення до одного плану, коли його змінили на двох телефонах. Тижні рахує `domain/start-plan.js` |
| `domain/one-week.js` | One week for the gym and the start plans: plans see each other's hard and long days when they are made and recounted, the gym card offers no leg day beside a start. What is not shown to people yet stands behind `WKO_ON` |
| `domain/run-strength.js` | Strength for running inside the run plan: who is offered it, which days, which movements and how many sets; the answer lives on the plan, the sessions are drawn on read and counted in the shared week |
| `domain/start-plan.js` | План до старту з бігу й велосипеда: від чого він починається (12 тижнів зробленого), межі, три розміри, тижні й дні, перерахунок з того, що зроблено. Зберігає його `domain/prep.js`, старт — запис `race` у календарі. Екран — `ui/screen-start.js` |
| `domain/bike-plan.js` | The hard rides of a cycling plan: sweet spot, threshold, over-unders, 3–5 minute intervals, 30/15, low cadence, the threshold test and the sharp ride before a start; each kind is a ladder that climbs week by week. Also the firm blocks late in the long ride and the short rides of the start's week. Called by `domain/start-plan.js`; in words and bars by `ui/bike-plan.js` |
| `domain/bike-free.js` | Cycling programs with no start (`p.mode`: `lift`, `climb`, `time`, `form`; `p.amt` the hours, `p.where` the place) on top of `start-more.js`, eight weeks from nothing in minutes, and what a climbed metre weighs in a mountain start. |
| `domain/bike-day.js` | One ride of a cycling plan: why it is there, the same ride cut short, and a threshold a test has moved: offered, applied or kept. |
| `domain/season.js` | Сезон із кількома стартами: кожен старт головний, на результат або як тренування (`prio` на записі `race` у календарі, рішення з `at`); дні відпочинку й спокійні дні після старту, підведення перед ним, проміжний старт надто близько до головного; які дні це закриває в плані (`seaMarks`, читає `domain/start-plan.js`). Екран — `ui/screen-season.js` |
| `domain/multi-prep.js` | One preparation for a triathlon, duathlon or aquathlon: the race distances, the size of each leg so the three together stay within what finishers train, the legs laid one after another, one brick a week; each leg is an ordinary plan of `domain/start-plan.js` |
| `domain/ultra.js` | Ultra and multi-day starts: which start is an ultra, who may start such a plan yet, the fewest weeks, the longest workout, the day itself and the recovery after it; the plan is the same `stpBuild` |
| `domain/start-free.js` | Біг без старту і трейл: «З нуля до 5 км» за розкладом NHS Couch to 5K (хвилини бігу й ходьби, повтор тижня), «Бігати регулярно» по 8 тижнів, свій забіг (`free:'solo'`), трейл за зусиллям км + набір/100 (ITRA). План той самий `ST.prep`, що й у `domain/start-plan.js`; екран — `ui/screen-free.js` |
| `domain/start-more.js` | Біг, що тримає звичний тиждень (`p.mode`: `keep`, `fast`, `hills`; `p.hold` це тиждень, від якого рахується частка), і трейл крок за кроком (`p.ground`: гори, пагорб, рівнина; набір на кілометр росте щотижня, раз на тиждень спуски). Екран `ui/screen-more.js` |
| `domain/race-pace.js` | Темп старту за підйомами: траса з файлу організатора (GPX/TCX, лише висота кожні 100 м, без місць) у записі `race` календаря; біг рівним зусиллям за кривою Strava 2017, велосипед за фізикою (потужність трохи більша на підйомах, відпочинок на швидких спусках), ціль — своя, плану, з останніх пробіжок або з FTP. Екран — `ui/screen-race-pace.js` |
| `domain/race-time.js` | Прогноз часу на старт діапазоном: біг до півмарафону за Рігелем 1.06, марафон за Vickers & Vertosick 2016 (з кілометрами на тиждень), далі мовчить; вело — потужність на таку тривалість зі своєї кривої (степенева функція 5–60 хв, не більше частки FTP) і час за фізикою `race-pace.js`; плавання — Рігель 1.03 у басейні, 85–93 % CSS у відкритій воді; щотижневий тренд за 12 тижнів. Екран — `ui/screen-race-time.js` |
| `domain/weather.js` | Коли найкраще виходити: `wxFor(sport,date,min)` (вікно годин, лід, вітер, гроза, спека, мороз, дощ), `wxBetter(x)` (кращий день для довгого тренування за правилами плану), світлий час. Єдина спільна відповідь про погоду |
| `domain/start-own.js` | Своє в плані до старту (`p.own`): складність, межі довжини, види швидкого, ліміт часу, розминка, дні без бігу, проміжні старти; тиждень, складений рукою; як далося тренування (`feel` на записі календаря) і м'якше наступне після двох важких |
| `domain/start-adapt.js` | План день за днем (біг, велосипед, плавання): пропущене тренування, день із втомою, більше, ніж у плані. Дає варіант у межах того самого тижня (перенести, зробити легким, поміняти, пропустити), нічого не змінює без згоди, і все можна повернути (`staUndo`). Відповідь змінює сам план (`prepRebuild`); екран — `ui/screen-start.js` |
| `domain/gear.js` | Спорядження (`ST.gear`, рішення з `at`): речі, частини на них, обслуговування з нагадуваннями людини, на чому було тренування. Пробіг, години й дні рахуються з тренувань при читанні й ніколи не зберігаються |
| `ui/screen-gear.js` | Екрани спорядження за перемикачем `GEAR_OPEN` (вимкнений, доки Іван не погодив текст згоди): список, річ, частини, обслуговування, старі тренування, назви з файлів, рядок у тренуванні |
| `domain/ble-session.js` | Жива Bluetooth-сесія: секунди руху, пауза, втрата датчика, середні, зони, зважена потужність, запис активності; керування тренажером (ERG) за кроками конструктора |
| `domain/day.js` | Мій день: підйом, їжа, дні й час тренувань, сон — одне джерело часу |
| `domain/geo.js` | Локація: країна й місто (ніколи координати), щомісячна перевірка за країною мережі й часовим поясом, найближче місто на телефоні, перемикачі «Бачать друзі» й «Місцеві пропозиції» (`localOffersOn`) |
| `domain/summits.js` | На які названі вершини піднявся записаний трек: `summitsOn(точки, вершини)` → певні й ті, про які треба спитати. Список вершин `public/data/summits-no.json` (GeoNames, CC BY 4.0). Ще не підключено до екранів |
| `domain/routes.js` | Маршрут у єдиній формі з підписом джерела, довжина, набір, профіль, файл .GPX; маршрути з файлу карти: складність (S336), час пішки (S313), що показати для бігу (S314), порядок «відомі й близькі» (S315), відхід від маршруту (S316); серця, позначки «пройдено» й свої файли (`ST.trails`); `routeCan` — єдине місце, де тариф колись щось обмежить |
| `domain/explored.js` | «Моя карта»: скільки вулиць чи стежок пройдено. Відрізки до 50 м, збіг за відстанню й напрямком (S330), вершини (S331), сума за районами, додавання треку без перерахунку решти; трек у стислому вигляді (S332) |
| `domain/my-routes.js` | «Мої маршрути»: треки Моєї карти як маршрути — довжина, найкращі (найдовший, найбільше нових вулиць, підйом, найкоротший від 1 км, S651), місяць і рік, позначки 10–100 % міста (S653), лінія без перших і останніх 200 м для картинки (S652) |
| `domain/age-policy.js` | Для кого застосунок за віком (Ivan, 28 Dec: від 18 років). Спокійніші межі до 18 лишаються запобіжником: `AGE_MIN` 16, `AGE_ADULT` 18; `ageClass`, `ageAllows(what, age)` — що лишається з 18 (фото для ШІ-оцінки жиру, дефіцит, свій акаунт Claude, місцеві пропозиції, платне, тренерство); `ageBlocked()` — до 18 лише екран віку |
| `domain/copy-list.js` | Що лежить у копії акаунта, групами, які називає питання про згоду; `test/copy-names-all.test.js` звіряє зі станом, який іде на сервер |
| `domain/moderation.js` | Правила скарг (Ivan, 15 Dec: «Мають бути репорти на людей…»), спільні для телефону й `worker/safety.js`: причини `MOD_REASONS` (старі значення лишаються), термінові `MOD_URGENT`, дії власника `MOD_ACTIONS`, термінові листи власнику `modMany` (3 різні людини за 7 днів — нічого не ховає), приховування до рішення `modHolds` лише для `minor` і `sexual`, призупинення на 7 днів, адреса для оскарження |
| `domain/compete.js` | Змагання друзів (Ivan, 20 Dec): «Порівняти» (A), таблиця за тижневим планом або приростом сили (B), підсумок тижня з місцем кожному; звичний обсяг — середнє лише тижнів із тренуваннями (менше двох — «—»); план показується друзям лише за згодою `ST.settings.planShare` |
| `domain/gift.js` | What a gift of Pro costs, as the page previews it (`giftTotal`): the first month the monthly price, each next 10 % cheaper, after a year a twelfth of the yearly price. The server decides (`worker/gift.js`) |
| `domain/photo-nsfw.js` | Рішення телефону про фото 18+ перед відправленням (Ivan, 15 Dec: «Контент 18+ має присікатись»): зупиняє лише `porn` або `hentai` ≥ 0.97 (S131), `sexy` ніколи |

### Харчування й тіло

| Файл | Відповідає за |
|---|---|
| `domain/food.js` | Денні підсумки, щоденник, одиниці продукту, повнота дня |
| `data/foods.js` | Base food rows, the everyday basics: USDA SR Legacy (fdcId) and Matvaretabellen per 100 g with sugars, fibre, saturates, sodium, free-sugar flag (en, uk, no) |
| `data/foods-more.js` | The longer list (dishes, bakery, sweets, drinks and rarer foods) from Matvaretabellen, FNDDS, BLS, Ciqual and the Swiss table, whole profiles; loaded when Food opens (`foodMoreLoad`), kept offline by `LAZY` in `sw.js` |
| `domain/food-base.js` | Builds FOOD_BASE from data/foods.js and, once loaded, FOOD_MORE (`foodMoreReady`); FOOD_ALL is both, `baseFind` the search over them; baseAmount / baseTotals (recipe totals), baseRefresh (recents follow corrected rows) |
| `domain/food-basic.js` | The basic foods of Add food: their groups and the order a person gave them, the usual portion, what is eaten most (`ui/basic-foods.js` draws them) |
| `data/recipes.js` | The recipe catalogue: 36 dishes as food ids and grams for one portion, minutes, level, meal, picture credit |
| `domain/recipe-rules.js` | A recipe's macros, true labels, level gates and difficulty from FOOD_BASE; the hearts (`ST.food.rfav`); a product of one's own in place of an ingredient (`ST.food.rswap`). `ui/screen-recipes.js` draws the catalogue and a recipe's page |
| `domain/food-sources.js` | Відповідь Open Food Facts чи USDA → продукт у формі застосунку |
| `domain/food-say.js` | A said or typed sentence about food read into foods and amounts, in Ukrainian, English and Norwegian: numbers, measures, meal, time; what is unclear stays a question (`ui/screen-say.js` draws it) |
| `domain/food-guess.js` | A food the AI saw or read, turned into a line of the diary: a near match in the base, else the AI estimate; ingredients shared by weight, its questions and answers, when the stronger model is asked (S1180–S1184) |
| `domain/food-state.js` | The two rows of one food in the list, dry and cooked or raw and ready: when to ask which was weighed, what was chosen last, what the words say (S1185) |
| `domain/voice.js` | A recording of speech as numbers: when the sentence is over, the silence cut off, 16 kHz, a WAV (`ui/voice-mic.js` records it) |
| `domain/food-kind.js` | Яку картинку отримує продукт — за назвою чотирма мовами |
| `domain/food-label.js` | Етикетка, прочитана моделлю, перевірена перед тим, як їй повірити |
| `domain/food-crowd.js` | Shared corrections of a product's numbers: a person's own fix applies to them at once; 3 adult contributors within ±5 % make it everyone's (S120–S123); nothing kept about who |
| `domain/food-junk.js` | Перший запис порожнього дня: солодке чи енергетик — м'яке попередження |
| `domain/nutrients.js` | Клітковина, жири, амінокислоти, вітаміни, мінерали; добові орієнтири |
| `domain/diet.js` | Модель дієти: фази, темпи, макроси, тижнева корекція, зупинки. Чисті функції |
| `domain/nutrition.js` | Тренд ваги, виміряні витрати, фаза, чек-ін. Читає сховище й передає в `diet.js` |
| `domain/day-fill.js` | Fill the rest of the day: the meals still ahead from foods the person often logs, at their usual portions, within ±10 % of the calories left and ≥90 % of the protein; the other rows re-fit when one is changed; Finish the pack |
| `domain/fuel.js` | Вид дня (відпочинок / тренування / важкий / довгий) з навантаження й хвилин витривалості; розподіл вуглеводів тижня 3:5:7:9 з межами й підлогою; паливо до / під час / після довгого тренування (docs/brain-spec.md §4) |
| `domain/race-fuel.js` | Харчування на старт: дні перед ним (10–12 г/кг), останній прийом, план на кожну годину й пункти, без дефіциту навколо старту, запис у денник дня (S730) |
| `domain/energy.js` | Доступна енергія: (зʼїдено − тренування понад спокій) / безжирова маса; витрати тренування з годинника, потужності або MET (Compendium 2011, код біля кожного числа); стан тихо / мало даних / мало / триває; виміряні тренування для підлоги калорій (docs/brain-spec.md §5) |
| `domain/meal-windows.js` | Коли їсти — без міфу про анаболічне вікно |
| `domain/supplements.js` | Лише добавки з доказами, лише обрані людиною |
| `domain/supp-safety.js` | Чим завершується розділ для ліків: повідомлення за 30 днів і ще раз наприкінці, доти перевірка поєднань і щоденник лише для записів, що вже їх мали; потім старі записи для перегляду. Нагадувань не чіпає |
| `domain/water.js` | Трекер води |
| `domain/wipe.js` | Види даних, які можна стерти в «Стерти дані»: які поля стану, сховища й фото належать кожному (`wipeState`, `wipeLater`) |
| `domain/cycle.js` | Cycle forecast: next period, ovulation, fertile window, FIGO notes — from the person's own history |
| `domain/bodyfat.js` | Жир за рулеткою (метод ВМС США) і поєднання з оцінкою за фото |
| `domain/photofat.js` | Що може повернути ШІ-оцінка жиру за фото і що вона означає |

### Імпорт

| Файл | Відповідає за |
|---|---|
| `domain/import-formats.js` | Таблиця форматів, які апка знає. Новий застосунок — рядок тут |
| `domain/imports.js` | CSV, дати, числа, розпізнавання, план запису, перетини, покриття. Нічого не пише |
| `domain/export-tables.js` | Свої дані таблицями CSV: підходи, тренування, їжа, вага й заміри; свої колонки `overhuman_*`, за якими застосунок упізнає власний файл і не дублює тренувань |
| `domain/program-format.js` | Програма так, як її написав автор: блоки, тижні, дні, рядки; читачі клітинок, хто веде (`compat`), стиль, тиждень у формі застосунку (`weekView`), блок як мезоцикл (`blockPlan`). Перенесено з прототипу без зміни логіки (T50) |
| `domain/import-tables.js` | Таблиці програми з PDF за правилом, без ШІ (T52): слова з координатами pdf.js → колонки за заголовком «Exercise», бічні назви днів, блоки, тижні, дні відпочинку, таблиця вибору; ті самі рядки з Excel / CSV (`ptabFromRows`). `loose` — сторінки, схожі на програму, але без таблиці: лише їх читає ШІ |
| `domain/import-structure.js` | Форма, яку може повернути ШІ для імпорту, і її перевірка (спільна з Worker) |
| `domain/program-text.js` | Програма з будь-якого тексту: PDF, нотатка, фото, таблиця |
| `domain/ocr-columns.js` | Читання картинки з колонками (Hevy «зберегти як зображення») |
| `domain/fit.js` | Читач FIT: спорт, старт, сети силових; ціле тренування з файла — підсумки, кола, ряди |
| `domain/import-tracks.js` | Читачі TCX і GPX → та сама форма, що й FIT |
| `domain/import-rides.js` | Файл тренування → запис активності: зони, кола, найкращі відрізки потужності; план запису |
| `domain/import-summary.js` | Таблиця тренувань TrainingPeaks (CSV) → записи активностей; лише день, без години |
| `domain/ride-trace.js` | Посекундний запис поїздки для графіка: стиснутий ряд пульсу й потужності, паузи й провали, секунди на кожному ваті |
| `domain/snow-runs.js` | День на снігу: заїзди, підйомники, спуск, найвища швидкість і лінія дня з висот або з власного рахунку годинника; підсумок сезону |
| `domain/act-merge.js` | Те саме тренування з двох джерел: чи це одне, що дописати, які джерела памʼятати |
| `domain/garmin.js` | Експорт Garmin: що з архіву що означає і що варто взяти |
| `domain/garmin-ex.js` | Коди вправ Garmin (офіційний профіль FIT) і яка з них кожна наша вправа; генерує `scripts/garmin-exercises.js` |
| `domain/garmin-link.js` | Вправа з годинника → код `g:категорія:назва`, яка наша вправа йому відповідає за таблицею, найближчі кандидати |
| `domain/garmin-workout.js` | День плану як тренування Garmin: кроки FIT workout_step (вправа, повтори/час, вага, відпочинок, повтор) |
| `domain/sport-map.js` | Тип активності Garmin (слова профілю FIT / ключ Garmin Connect) → спорт gym/bike/run/swim/other і підтип; невідоме → other |
| `domain/sport-modes.js` | Власні режими «Спорту» (Іван, 21.12): каталог видів спорту, список людини (`settings.sportModes`: порядок і сховані, Зал завжди перший), до якого режиму належить активність, сезони лиж, медитація (`ST.mind`, без навантаження), Старт / Стоп |
| `domain/breath.js` | Дихання за ритмом (Іван, 21.12): ритми, де зараз подих, квадрат, по якому він іде, сесія з паузою, що завершується сама; пишеться в `ST.mind` |
| `domain/cardio-display.js` | Що показує дисплей кардіотренажера, прочитане з фото: форма відповіді моделі та її перевірка, одна для сервера й застосунку |
| `domain/cardio.js` | Кардіо, запущене в застосунку (Іван, 27.12): перелік тренажерів і видів надворі з їхнім спортом, сесія з годинником і паузою, запис у сет відкритого тренування або окремою активністю |
| `domain/step-play.js` | Заплановане тренування під час виконання (Іван, 28.12): який крок зараз, скільки лишилось, що далі, навантаження у відсотках. Рахується з годинника сесії та збережених переходів, не з лічильника, тож блокування телефона, перезапуск і синхронізація нічого не збивають; екран — `ui/step-play.js` |
| `domain/swim-play.js` | Заплановане плавання біля бортика (Іван, 28.12, картинка play-6): серії й повтори, один дотик на повтор, відпочинок веде сам, дотик скасовується, час кожного повтору й метри на фініші; екран — `ui/swim-play.js` |
| `domain/swim-drills.js` | Вправи на техніку в плані плавання (Іван, 29.12): розминка → вправи → ноги або руки → основне → заминка, порядок вправ для новачка, інвентар для басейну (дошка, колобашка, ласти, лопатки) читається з відміток людини, коли крок показано чи надіслано на годинник; екран — `ui/swim-drills.js` |
| `domain/swim-sets.js` | Головний заплив тижня в програмах плавання (Іван, 30.12): скільки відрізків і якої довжини влазить у твій заплив, темп від порога, тест 400 і 200 м та поріг із нього |
| `domain/swim-free.js` | Програми плавання без старту (Іван, 30.12: «Так, будуй усе»): плисти швидше, чистіша техніка, відкрита вода, тримати форму, мало часу; тижні будь-якого плану плавання та гребки на басейн |
| `domain/swim-day.js` | Один заплив плану: кроки в метрах і басейнах, чому він тут, той самий коротший, новий темп після тесту: запропонований, застосований чи лишений |
| `domain/gps-live.js` | GPS телефона як ще одне джерело показників (Іван, 28.12: телефон замість велокомп'ютера): швидкість, відстань, підйом, нахил, захід сонця; кола кнопкою і за відстанню; пауза, що настає сама на зупинці. Місця не зберігає ніде |
| `domain/voice-cues.js` | Голосовий тренер на бігу й вело: що сказати й коли (відрізок, крок тренування й наступний, «трохи швидко», старт і пауза). Лише ключі й числа; говорить `ui/voice-say.js` |
| `domain/route-link.js` | Where a shared or pasted link points (Google Maps, Apple Maps, `geo:`), for planning a route: one reader for the paste field today and the store app's "Share → OVERHUMAN" later. Takes the place, never Google's route |
| `domain/play-fields.js` | Показники на екрані тренування (Іван, 28.12: «не видно ні пульсу, нічого… немає кастомізації»): перелік, значення з живих даних датчиків (зараз, за 3 і 10 с, середнє за крок і за все), порівняння з ціллю кроку, секунди в зонах пульсу, вибір людини для кожного виду спорту (`settings.tiles`). Сам нічого не вимірює й не зберігає |
| `domain/trainer.js`, `data/trainer.js` | розумний тренажер і датчики Bluetooth: що вони кажуть зараз, їхній стан і запис секунд тренування; зв'язок із ними |
| `data/gps.js` | GPS телефону, поки йде тренування надворі: слухає й передає в `domain/gps-live.js`, місця не зберігає |
| `data/live.js` | Показ місця обраним рідним з телефона (вимкнено, `LIVE_UI`): старт, пакети точок раз на 15 с, Фініш чи Стоп; точки лише в памʼяті, ніколи в стані чи сховищі |

## data/

| Файл | Відповідає за |
|---|---|
| `data/partner-terms.js` | Умови партнерської програми одним місцем: частки, рівні, виплата (`partnerLevel`). `PARTNER_ON` і `INVITE_REWARD` вимкнені: без них немає ні рядка, ні сторінок, ні обіцянки Pro. |
| `data/partner-tips.js` | Ідеї для партнерів: які, для кого, в якому порядку (`partnerIdeas`); ті, для яких ще немає функції, сховані за `PARTNER_SOON`. |
| `data/family.js` | Сімʼя в мережі (`worker/family.js`): хто в ній, запрошення, посилання на одну людину, спільний список; зміни спершу на телефоні, потім надсилаються самі; вихід або прибирання копіює список у власний |
| `data/api.js` | Хмарний клієнт: `api()` з кодами помилок, сесія в стані (`authKeep` / `authForget`), підсумки тренувань у стрічку. Токен сесії — `ST.cloud`. Екрани входу й акаунта — `ui/account.js`, друзі, стрічка, чат і спільні тренування — `ui/screen-crew.js` |
| `data/tz-country.js` | Часовий пояс → країна (IANA `zone.tab`, суспільне надбання) для Локації; згенеровано `docs/redesign/location-data.py` |
| `data/sync.js` | Стан акаунта на кожному пристрої: злиття, ревізії, захист рішень і захист історії (запис зникає лише з tombstone), журнал `ST.synclog`, лише за згодою на копію в акаунті (`syncAllowed`) |
| `data/tabs.js` | Застосунок у двох вкладках одного браузера: кожен запис лишає мітку, інша вкладка бере стан або зливає два за правилами `data/sync.js`; інший акаунт — лише цілком, без злиття |
| `data/wipe.js` | «Стерти дані»: скільки чого є (`wipeCounts`), саме стирання (`wipeRun`) і мітки `ST.wiped`, за якими те саме стирають інші пристрої (`wipeSettle`) |
| `data/consent.js` | Дві згоди з акаунта (копія даних, ШІ): `consentLoad` / `consentSet`, копія на пристрої в `CL().consent`; питання — `ui/screen-consent.js` |
| `data/ai-feat.js` | Окремий вимикач кожної ШІ-функції (`ST.settings.aiFeat[k]={on,at}`, рішення в `SYNC_DECISIONS`): `aiFeatGate` у `api()` не шле вимкнене, `aiFeatSet` / `aiFeatSync` тримають однакову відповідь у телефоні й у згодах акаунта (`ai.<функція>`) |
| `data/age.js` | Відповідь акаунта про вік (`CL().age`, не синхронізується): `ageLoad` читає її з `GET /api/age`, дата народження йде на сервер; питання й зупинка до 18 — `ui/screen-age.js`; вирішує `ageGate` у `worker/age.js` |
| `data/pulse.js` | Що чекає (повідомлення, запити, запрошення) — одним дешевим запитом; підписка Web Push і заплановані нагадування. Бейджі, банер, живий чат, перемикач сповіщень — `ui/pulse-ui.js` (через `onData('pulse')`) |
| `data/avatars.js` | Фото профілю: своє на сервер, друзів — з сервера |
| `data/body-photocheck.js` | Перевірка 18+ на телефоні: вбудована NSFWJS на TensorFlow.js, вантажиться лише перед відправленням фото; пояснення відмови |
| `data/photos.js` | Фото на пристрої (IndexedDB), зменшені й без EXIF |
| `data/map-store.js` | Файли карти: список ділянок, маршрути квадратами 1°×0,5°, назви для пошуку, тайли PMTiles частинами; збережене офлайн і власні GPX (IndexedDB `overhuman-maps`). Точне місце не надсилається. Тут же, поза станом, треки «Моєї карти» (`trk/`) і вже пораховане (`exp/`), кожному власникові свої; запис лише коли людина ввімкнула «Моя карта» (`exploring()`, `settings.explore`) |
| `data/place-source.js` | Звідки беруться положення на маршруті (`PLACE_SRC`: `can()`, `watch()`). Єдине місце, де потім стане джерело, що працює з вимкненим екраном; екран і правила його не бачать |
| `data/research.js` | Участь в анонімних зведеннях (за згодою) |
| `data/ai-coach.js` | Єдине місце, де клієнт питає Worker про ШІ-функції коуча (заміна, тиждень, блок) |
| `data/ai-limit.js` | Одне речення для будь-якої відмови ШІ через ліміт: що сталося і коли знову |
| `data/import.js` | Реєстр адаптерів, маршрутизатор, запис із відкатом |
| `data/import-ai.js` | Шов помічника імпорту до ШІ: назви стовпців → пропозиція зіставлення |
| `data/hevy.js` | Тренування з файла, зіставлення назв, журнал імпортів і скасування |
| `data/workout-import.js` | Тренування, прочитані ШІ з фото чи тексту, — в історію |
| `data/program-import.js` | Програма звідусіль (Hevy API, фото, текст, файл) → чернетка плану |
| `data/ex-match.js` | Яка вправа каталогу означає назву з імпорту — без тихих підмін |
| `data/program-take.js` | Програма чи папка → пакунок для надсилання; отриманий пакунок → власна вимкнена копія |
| `data/profile-push.js` | Профіль для інших → сервер, коли він змінився; приховане не надсилається |
| `data/claude-changes.js` | Що Claude попросив додати (їжа, вода, вага, тренування, програма) → записи самого застосунку тими ж функціями, що й кнопки; список за 30 днів зі «Скасувати»; поради застосунку для Claude |
| `data/new-exercise.js` | Своя вправа з рядка імпорту, якого немає в каталозі |
| `data/import-rides.js` | Файли FIT, TCX, GPX (і .gz, і в zip) → один запис журналу імпорту |
| `data/ride-traces.js` | Ці записи на телефоні, у сховищі фото: покласти після імпорту, прочитати, прибрати разом із тренуванням |
| `data/snow-files.js` | Заїзди днів, які прийшли без них: після синхронізації телефон читає оригінальний файл через власний ключ Garmin, по чотири дні за раз |
| `data/garmin.js` | Архів Garmin: з zip у `ST.activities` і `ST.daily`, скасування |
| `data/garmin-link.js` | Пам'ять відповідності «вправа годинника → наша» (`ST.exAliases`, з `at`, синхронізується), кандидати, пропозиція нової вправи |
| `data/links.js` | Wahoo, Polar, Hammerhead: телефон забирає файли нових тренувань через `worker/links.js` і віддає їх звичайному імпорту; можливий дубль чекає на рішення людини |
| `data/zip.js` | Zip на пристрої: лише потрібні записи, zip у zip, zip64 |
| `data/cycle-import.js` | Cycle import on the device: sniff by bytes, Period Calendar .pc reader (cloud.db through sql.js, named columns only), merge plan where her own entry wins |
| `data/i18n.js` | Старий словник `DICT` (укр → англ) для екранів, ще не переведених на ключі |
| `data/strings/*.js` | Тексти за ключами для `t()`, по областях |
| `data/ex-images.js` | Фото вправ (free-exercise-db, закріплена версія) |
| `data/body-things-art.js` | Які предмети картки «цікавий факт» мають свій малюнок у `public/img/things/` і його тип; пише `scripts/things-import.js`, руками не правити |
| `data/eq-icons.js` | Ілюстрації обладнання |
| `data/food-say.js` | The words `domain/food-say.js` reads by: numbers, measures, joins, meals and plain food names of the three languages; the examples shown while it listens and the owner's ten sentences |
| `data/basic-art.js` | The pictures of the basic foods' groups (Add food), ours in the food pictures' style |
| `data/food-icons.js` | Ілюстрації продуктів (68 Fluent Emoji, MIT, решта власні; джерело `design/food-icons/`) |
| `data/body-male.js`, `data/body-female.js` | Векторні мапи м'язів із Figma: на якому боці тіла який м'яз; на екрані їх немає з 22 грудня |
| `data/body-figure.js` | Де в картинках ліпленої фігури (`img/body/`) лежить кожен м'яз; малює `ui/body-figure.js` |

## ui/

Екрани збираються лише з примітивів `ui/kit.js` (`uiScreen`, `uiBar`, `uiList` /
`uiRow`, `uiChips`, `uiField`, `uiBtn`, `uiStack`, стани `uiWait` / `uiSkel` /
`uiProgress` / `uiBusy`). Клавіатура — одна реалізація, `vvSync()` у kit. Правила й
лінти — `CLAUDE.md`, «Layout».

| Що | Файли |
|---|---|
| Оболонка | `ui/shell.js` (маршрут, листи, тости), `ui/tabs.js`, `ui/workout-bar.js`, `ui/desktop.js` (широкий екран: діалоги, Escape, дві колонки; вигляд — блок `<style id="desktop">` в index.html), `ui/desk-log.js` (тренування на компʼютері: бокова колонка й клавіатура, від 1024 px) |
| Kit і дрібні контроли | `ui/kit.js`, `ui/icons.js`, `ui/picker.js`, `ui/wheel.js`, `ui/drag-sort.js`, `ui/swipe-row.js`, `ui/camera.js` (одна камера на застосунок) |
| Графіки | `ui/charts.js` (SVG вручну, без бібліотек), `ui/route-map.js` (намальований маршрут і його висоти), `ui/map-style.js` + `ui/map-view.js` (справжня карта: MapLibre вантажиться лише тут, одна карта на застосунок), `ui/screen-explored.js` + `ui/map-fog.js` («Моя карта»: хмари окремим полотном WebGL над картою, малюються на телефоні; вхід — `EXPLORED_ON`), `ui/screen-routes.js` (маршрути; вхід вимкнено `ROUTES_ON`), `ui/radar.js`, `ui/volchart.js`, `ui/body.js`, `ui/muscle-icon.js` |
| Екрани | `ui/screen-*.js` — по файлу на екран чи область (`ui/screen-erase.js` — видалення акаунта, `ui/screen-admin.js` — адмін-панель власника: рядок у Профілі лише після `owner:true` з `/api/me`, відповіді лише в памʼяті сторінки, `ui/screen-give.js` — власник дає людині Pro чи Max, `ui/screen-consent.js` — дві згоди й перемикачі в «Приватне»); `ui/plan-sheet.js`, `ui/plan-switch.js`, `ui/plan-drag.js`, `ui/ready-hint.js`, `ui/sore-checkin.js` |

Поза шарами: `js/scan-worker.js` — зчитувач штрихкодів у Web Worker
(zxing-cpp у WebAssembly); `js/nsfw-worker.js` — модель перевірки 18+
(TensorFlow.js), щоб екран не завмирав.

## Сервер

Один Cloudflare Worker. `run_worker_first` віддає йому `/api/*` і `/login`; решту
віддає шар статики **повз Worker** (тому заголовки статики — у `public/_headers`).

| Файл | Відповідає за |
|---|---|
| `worker/index.js` | Вхід (код, сторінка з листа), сесії, ліміти частоти, шар ШІ (`aiAsk`, резерв, стелі, кеш), стан і синхронізація, друзі, стрічка, повідомлення, запрошення, USDA, Hevy, маршрутизація `/api/*`, cron |
| `worker/input.js` | Єдине місце, де тіло запиту стає значеннями: розмір, тип, обрізання |
| `worker/headers.js` | Заголовки безпеки (CSP, HSTS…) для кожної відповіді |
| `worker/native.js` | The phone apps' two origins (`capacitor://localhost`, `https://localhost`) may read `/api/*`; no cookie, no other origin (`docs/native.md`) |
| `worker/oauth.js` | Вхід через Google: PKCE, state, одноразовий обмін; питання «Уже маєш акаунт?», коли такої пошти немає (`oauth_new`) |
| `worker/apple.js` | Вхід з Apple на сайті й у застосунку з App Store: перевірка токена, відкликання доступу, сповіщення Apple |
| `worker/review.js` | Акаунт перевіряльника магазинів з постійним кодом |
| `worker/ai-guard.js` | Захист ШІ від зловживань: темп на акаунт, денна стеля акаунта (лише проти зловживань), листи власнику |
| `worker/ai-fault.js` | Why Claude refused the account (spend limit, no credits, key revoked): one letter a day to the owner; the hourly sweep of stale AI reservations |
| `worker/ai-think.js` | The switch that turns a model's thinking off, per model, for answers with little room |
| `worker/ai-coach.js` | ШІ-функції коуча: заміна вправи, тижневий підсумок, чернетка блоку |
| `worker/import-ai.js` | Читання програми чи тренувань моделлю у фіксовану форму |
| `worker/body-ai.js` | Оцінка жиру за фото — лише за згодою, лише Claude |
| `worker/food-fix.js` | Server side of `domain/food-crowd.js`: takes a correction with an opaque token (no account id stored), applies it for everyone once 3 agree, serves `GET food/fix`, owner rollback, daily sweep of old tokens |
| `worker/retention.js` | The periods `privacy.html` states, kept by the cron for every table that has one: cached AI answers, expired sign-ins and codes, the under-18 note, old planned weeks |
| `worker/meal.js` | Які продукти на фото чи в реченні й приблизно скільки грамів: Claude повертає лише назви й грами, калорії завжди з бази застосунку; фото не зберігається й не кешується |
| `worker/gear-scan.js` | Яка частина спорядження на фото: вид, бренд, модель, швидкості, позначений розмір; іде лише фото й вид речі, без імені, пробігу й тренувань; фото не зберігається й не кешується |
| `worker/voice.js` | Короткий запис мовлення → текст: Whisper на Cloudflare (`env.AI`), запасний Azure без ключа; згода, вік, довжина, місце в `ai_calls`, прибирання вигаданих речень; нічого не зберігає |
| `worker/supp-lookup.js` | Етикетка добавки з фото: лише в Claude, кеш за картинкою; упаковку ліків не читає |
| `worker/gym-find.js` | «Знайти на карті» зал: лише слова пошуку йдуть в OpenStreetMap (Nominatim), лише на «Пошук», не частіше раз на секунду, кеш 30 днів |
| `worker/weather.js` | `POST /api/weather`: прогноз MET Norway за заокругленим місцем, спільний кеш на клітинку до `Expires`, далі `If-Modified-Since`; хто питає, туди не йде |
| `worker/router.js` | Таблиця маршрутів `/api`: кожен маршрут каже `auth` (`public` / `optional` / `user`) і ліміт; `dispatch()` для всіх однаково — сесія → ліміт → тіло → обробник; 404, 405 з `Allow`. Сама таблиця `ROUTES` — у `index.js` |
| `worker/admin.js` | Адмін-панель власника (`docs/team/specs/admin-panel.md`): `roleOf` із секрету `OWNER_USER_ID` (без секрету — нікого), рівень `auth:'owner'` у роутері з 404 як на неіснуючий шлях, свіжа сесія 12 год, журнал `admin_access` до будь-яких даних, зведення (люди, міста з N = 5, синхронізація, ШІ, Garmin, пуші), картка людини, дані здоров'я лише з причиною, експорт за ст. 15 зі списку `ERASE`; щоденні підсумки `admin_daily` (лише лічильники) для тренду «Активні 7 дн» |
| `worker/billing.js` | OVERHUMAN Pro: `entitlement()` — the one answer to who has Pro and what it opens (`proFeatures`), launch and free periods, Stripe over fetch (checkout, portal, cancel, withdraw, signed webhook), the cron that finishes refunds and sends letters |
| `worker/give.js` | A plan the owner gives (`admin/pro/given`, `grant`, `revoke`): Pro or Max to a day or for good, one row of `billing_subs` with source `grant`, each act in the access log. An address with no account can wait as an HMAC in `pro_wait`, off until the secret `PRO_WAIT_KEY` is set |
| `worker/gift.js` | Pro given to a friend or an email: the price (`giftPrice`), the order checked whole, opening a gift into one `billing_subs` row, the letter's link; nothing sold until payments are connected |
| `worker/billing-mail.js` | Every word of the Pro letters and of the line at Stripe's terms checkbox, in English, Ukrainian and Norwegian |
| `worker/account.js` | Видалення акаунта: код на пошту, потім усе про людину однією транзакцією; кожна таблиця або в `ERASE`, або в `NOT_PERSONAL` |
| `worker/safety.js` | Скарги й блокування між людьми (App Store 1.2): блок взаємний і повний (кінець дружби, запрошень, коментарі сховані в обидва боки — `notBlockedSql`), скарга лише на те, що людина бачить, з копією вмісту й одним листом власнику; власник (`OWNER_USER_ID`, `worker/admin.js` `roleOf`) прибирає вміст або відхиляє скаргу; скарга ховає вміст від того, хто скаржився (`notHiddenSql`), три різні люди за тиждень — лише терміновий лист власнику; від усіх до рішення ховає лише скарга `minor` чи `sexual` (`mod_holds`); власник також попереджає, призупиняє на 7 днів чи блокує назавжди (`mod_actions`, з правилом), людина читає рішення з адресою для оскарження й ніколи не дізнається, хто скаржився; власні приховані дописи й приглушені люди — `feed_hides`, `feedShownSql`; призупинені й заблоковані не публікують, не коментують, не пишуть і не знаходяться (`modRefusal`, `discoverableSql`) |
| `worker/family.js` | Сервер сімʼї: до 5 людей, запрошення лише друзям або посиланням на одну людину на 7 днів, список із тим, хто додав і хто купив, пізніше рішення про рядок перемагає, історія 30 днів; ніколи щоденник, вага чи тренування |
| `worker/live.js` | Показ місця під час тренування обраним рідним (вимкнено до «так» Івана, `LIVE_OPEN`): члени сімʼї в застосунку або до 5 адрес пошти, кожна підтверджує «так» до першої мапи; посилання на адресу й тренування (лише хеш); місця стираються на Фініші чи Стопі, без Фінішу 72 год після останнього сигналу; стирання за розкладом |
| `worker/compete.js` | Сервер змагань друзів: лише між друзями, план друзям — лише за згодою `plan` (`worker/consent.js`), без заблокованих (`notBlockedSql`); віддає таблицю тижня й підсумок |
| `worker/consent.js` | Згоди, які тримає акаунт: `sync` (без неї `POST /api/state` → 403 `consent.sync`; відкликання видаляє копію) і `ai` (без неї `aiAsk` / `aiAskImage` → `{off, reason:'consent'}`) |
| `worker/age.js` | Вік, як його знає сервер (`account_age`): молодша з двох дат (надіслана й профіль акаунта), запис під 18 клієнт не робить старшим; ті самі два віки, що й `domain/age-policy.js`, — закрите до 18 сервер вирішує сам, не з запиту |
| `worker/avatar.js` | Фото профілю для друзів, перевірене за байтами |
| `worker/avatar-ready.js` | Відбитки готових картинок профілю: свої, тому їх не перевіряють |
| `worker/moderation.js` | Перевірка 18+ кожного фото, яке бачать інші (Claude Haiku через спільний облік ШІ; неперевірене не публікується), фільтр слів, черга власника |
| `worker/shares.js` | Програма чи папка в чаті (лише двом у розмові) або за посиланням (без акаунта; вимикається); знімок, а не живий план |
| `worker/profile.js` | Профіль людини для друга, того, хто стежить, і незнайомих; приховане вирізається на кожному маршруті, що його віддає |
| `worker/invite.js` | Особисті лінки-запрошення (один живий токен на людину, відкликається), прийняття = дружба в обидва боки, разове записування «хто кого привів» (`invite_attr`) для майбутніх бонусів, пошук людини лише за повним нікнеймом; порядок правила 2, ліміти на людину (`social_hits`) |
| `worker/social.js` | Стеження й «Хто бачить твої тренування» (`follows`, `social_prefs`): тренування бачать лише сама людина, друзі й прийняті підписники (`canSeeWorkouts` — одне правило для стрічки, вподобань, коментарів і скарг); «Знайди атлетів» (друзі друзів, активні, твоє місто — лише id міста) тільки серед тих, хто обрав «Усі»; до 18: друзі друзів бачать як завжди, серед активних — лише якщо сам увімкнув, у списку міста — ніколи; ліміти на людину (`social_hits`); писати — після підписки й дозволу (`chat_perms`, `canMessage`: друзі одразу, інакше підписка → «Дозволити» від власника → чат; до 18 — лише ті, на кого підписаний сам; дозвіл зі штампом часу, відкликання закриває нові повідомлення, старі лишаються) |
| `worker/reactions.js` | Реакції на повідомлення, як в iMessage (Ivan, 15 Dec): одна на людину на повідомлення, рішення зі штампом часу (зняти = `''` з новішим `at`, пізніше рішення виграє на будь-якому телефоні); сервер сам перевіряє, що повідомлення твоє (надіслане чи отримане) і ти його ще бачиш (`notHiddenSql`), що ви друзі й між вами немає блоку, що акаунт не призупинено (`modRefusal`), і не більше `REACTS_PER_HOUR` на годину (`social_hits`); стираються разом з акаунтом |
| `worker/messages.js` | Відповісти, змінити, видалити повідомлення (Ivan, 27 Dec). Відповідь (`reply_to`) лише на повідомлення тієї самої розмови; змінити чи видалити своє можна `EDIT_WINDOW` (1 год) після надсилання, потім воно лишається; зміна з тією самою перевіркою слів і лімітом, програму в повідомленні не змінити; видалення лише для обох: слова стираються (`body ''`, `deleted_at`), рядок лишається, щоб відповідь на нього казала «видалено», програма й реакції йдуть разом із ним; скарга, подана раніше, зберігає свою копію слів. Маршрути в `index.js` |
| `worker/push.js` | Web Push (VAPID), нагадування, таймер відпочинку (Durable Object `RestTimer`) |
| `worker/mcp.js` | Конектор Claude: MCP-сервер `/mcp` (читає знімок стану; зміни лише з окремим дозволом, через `worker/mcp-write.js`), власний OAuth (метадані RFC 9728/8414, реєстрація клієнта RFC 7591, PKCE S256, ротація refresh-токенів), згода в застосунку через `/?claude=` — див. `docs/CLAUDE-CONNECTOR.md` |
| `worker/mcp-write.js` | Конектор Claude, зміни: перевірка того, що надіслав Claude, черга `mcp_changes` до застосунку людини (сервер сам даних не пише), поради застосунку `mcp_advice`, інструменти програм, води й пошуку вправ |
| `worker/own-data.js` | Одне читання записів людини зі знімка стану (тренування, активності, вага, заміри, їжа, день) для всіх, хто віддає людині її дані: конектор Claude і «Мій API»; що прийшло через підключений сервіс, відсікається тут |
| `worker/own-api.js` | «Мій API»: ключі людини до її власних записів (`api_keys`, лише SHA-256), `GET /api/v1/…` лише для читання, Pro перевіряється на кожному запиті — див. `docs/own-api.md` |
| `worker/garmin.js` | Garmin Connect: Starter Access (OAuth2 PKCE, зашифровані токени, стеля активних підключень, черга, вебхуки, нормалізація, cron) і Personal API лише для власника — див. `docs/GARMIN.md` |
| `worker/map.js` | Файли карти з R2 (`MAPS`) за діапазоном байтів, публічно й однаково для всіх; без сховища — 404 |
| `worker/garmin-plan.js` | Черга запланованих тренувань до Garmin Connect: зміни, прибирання, повтори, відмови; запит самого Garmin має одне порожнє місце (`GW_API`) до його специфікації |
| `worker/links.js` | Wahoo, Polar, Hammerhead: OAuth2, зашифровані токени, підписані вебхуки, черга ідентифікаторів тренувань; файл .FIT проходить крізь сервер і не зберігається. Вимкнено, доки немає ключів — див. `docs/links.md` |
| `worker/research.js` | Анонімні зведення без сесії, показ лише від K учасників |
| `worker/lib/crypto.js` | SHA-256, випадкові значення, шестизначні коди, порівняння за сталий час, base64url — одна копія для всіх модулів |
| `worker/lib/http.js` | Відповіді JSON (`no-store` на кожній) і відмова кодом `fail('area.reason')` |
| `worker/lib/db.js` | `once()`: таблиці, створювані при першому використанні, — раз на кожну базу, а не раз на процес |

**Порядок обробки кожного маршруту:** автентифікація → ліміт → перевірка тіла →
лише потім робота (D1, ШІ, зовнішні API). Криве тіло — 400, без сесії — 401, чужий
ресурс — 403/404, ніколи 500 на поганий вхід. Сервер повертає коди помилок, текст
для людини — на клієнті.

**ШІ** — лише через `aiAsk()` / `aiAskImage()`: порядок провайдерів, резерв у
`ai_calls` до виклику, стелі, кеш, запасна модель того самого Anthropic на погану
хвилину провайдера (Haiku ↔ Sonnet, перерезервована за її ціною), фолбек на правила. Деталі й числа —
`SECURITY.md`, «Шар ШІ». Мовлення в текст (`worker/voice.js`) — окремо, у Whisper на Cloudflare, з місцем у тому самому `ai_calls`.

**D1.** `schema.sql` — повна схема; кожна таблиця `CREATE TABLE IF NOT EXISTS`. Баз
дві (див. нижче), і жодна міграція не запускається вручну: `worker/schema.js` перед
першим запитом (чи cron) кожного isolate доводить свою базу до `schema.sql` — створює
таблиці, додає колонки, яких бракує (`ALTER TABLE … ADD COLUMN` з визначенням із файлу),
потім індекси, і пише версію (SHA-256 файлу) у `schema_meta`; далі — одне читання.
Нічого не видаляє й не змінює. Worker бере файл із `worker/schema-sql.js`, який робить
`node scripts/schema-sql.js`; `test/worker-schema.test.js` падає, коли вони різні, коли
код у `worker/` називає таблицю чи колонку, якої `schema.sql` не створює, і на колонці,
яку існуюча таблиця не може отримати (NOT NULL без DEFAULT, PRIMARY KEY, UNIQUE).
Так #86 (15 грудня) додав `comments` у файл, але не в живу базу, і стрічка казала
«No connection».

**Cron** (`*/5 * * * *`): лише нагадування про добавки. **Cron** (`*/15 * * * *`): нагадування про заміри, плани, запрошення,
тижневий звіт, прибирання `rate_hits` і прострочених OAuth-рядків.

**Два деплої.** Доки домен не переїхав, `overhuman.app` віддає старий акаунт:
`npx wrangler deploy --env legacy`; новий — `npx wrangler deploy`. Обидва
збираються з `main` автоматично. Названий environment **нічого не успадковує**, тож
кожна таблиця `wrangler.toml` має двійника під `env.legacy`; `test/wrangler-env.test.js`
тримає їх однаковими (крім `database_id`) і не пускає змінну, яку Worker не читає.

## Два рішення, які варто знати, перш ніж щось міняти

**Витрати вимірюються, а не рахуються з формули.** `expenditure()` бере спожите за
14 днів і рух згладженого тренду ваги. Зріст, вік і коефіцієнт активності не
використовуються. Мало записаних днів чи зважувань — функція повертає `null`, і UI
каже про це прямо. Модель від початку до кінця — у `NUTRITION.md`.

**Дати живуть у локальному часі.** `core/dates.js` складає рядок із локальних частин
дати. `toISOString()` зсуває добу для всіх на схід від Гринвіча — у Норвегії це
робило `addDays()` тотожною функцією. Не повертайте UTC у ці функції.

## Імпорт

Історія людини лежить шматками в різних застосунках, і шматки перетинаються. Тому
вхід один — «Обрати файли», кілька одразу, — і жоден крок не пише, доки людина не
погодилась:

```
файл → розпізнати → спитати, чого не видно з файла → показати знайдене
     і перетини → записати все або нічого → показати, що вийшло
```

**Адаптер** — `{id, app, kind, level, sniff(head, rows), read(table), run(text, batch)}`.
`sniff` повертає впевненість від 0 до 1 або `null`; `read` чистий; `run` пише й
записує створене у свою партію в `ST.imports`, щоб скасування забрало рівно цей
файл. Порядок опитування: зіставлення, яких навчила людина (`ST.importMaps`),
таблиця `IMPORT_FORMATS`, `registerImporter()`.

**Рівень довіри.** `verified` — справжній експорт ганяли в тестах (тренування й
заміри Hevy, їжа MacroFactor). `unconfirmed` — формат відомий з опису; не
імпортується, доки людина не підтвердить кожне поле. `learned` — зіставлення людини,
впізнається за підписом стовпців. **Не додавай рядок у таблицю з пам'яті про те, як
експорт «мабуть» виглядає.**

**Походження.** Кожен імпортований запис несе `src` (застосунок, назавжди — з нього
покриття) і `imp` (партія — за нею скасування).

**Перетини** — правило на тип даних (`domain/imports.js`), показане до запису: вага —
одне число на день; їжа — день належить одному джерелу; обхвати — по полях;
тренування не зливаються. Сторона, що програла, називається, а не зникає мовчки.

**ШІ в імпорті** — лише двома швами: `data/import-ai.js` ↔ `/api/import/suggest`
(зіставлення стовпців, без вмісту клітинок) і `/api/import/structure` (прочитати фото
чи текст програми або фото дисплея кардіотренажера). Модель лише читає; вправи з каталогу й обʼєм визначає застосунок.

**Garmin.** Архів (zip у zip) розпаковується на телефоні: читається зміст архіву з
кінця файла, вирізаються лише потрібні записи. Силові сети є тільки у FIT, назви
вправ — з підсумків JSON. Активність несе `ext: 'garmin:<id>'`, повторний імпорт
додає лише нове; денні метрики — один об'єкт на дату в `ST.daily`; силова з годинника
в день логера рахується один раз.

## Мови

Англійська — мова-джерело: новий текст — ключ у `data/strings/*.js` з `en` і `uk`
поруч, виводиться через `t()` (`core/lang.js`). Екрани, ще не переведені на ключі,
пишуться українською й перекладаються словником `DICT` (`data/i18n.js`) — це
спадок, який переводиться екран за екраном.

**Російської немає ніде на виході.** Вона існує рівно у двох місцях, обидва на вході
пошуку: `fold()` у `domain/exercise-search.js` (зводить літери, якими мови
розходяться) і друге поле `EXN` у `domain/exercise-names.js` (синоніми). На вивід
назва береться з першого поля. `test/lang.test.js` дивиться саме на те, що
показується; грепом цього не перевірити (він не відрізняє поле показу від поля пошуку).

## Що на черзі

- D1: `data/` перестає малювати (див. вище).
- D2: `worker/index.js` розбивається на модулі з таблицею маршрутів.
- D3: реєстр `onSaved`, простори імен.
- Garmin: щоденна синхронізація через Garmin Connect Developer Program (потрібне
  схвалення); Strava — для тих, хто не на Garmin.
- Нативні клієнти. Порт починається з `domain/` — там немає нічого, що прив'язує
  його до браузера.
