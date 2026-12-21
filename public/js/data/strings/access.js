/* OVERHUMAN — strings: Settings › Access and privacy (ui/screen-access.js).
   English first, Ukrainian beside it (core/lang.js). Ivan, 20 Dec: «одне місце,
   де людина може це все вирішити з поясненнями, на що воно впливає». */
strings('access',{
  'title':        ['Access and privacy', 'Доступи і приватність'],
  'row':          ['Access and privacy', 'Доступи і приватність'],

  /* the value on the right of a row */
  'v.on':         ['On', 'Увімкнено'],
  'v.off':        ['Off', 'Вимкнено'],
  'v.undecided':  ['Not decided', 'Не вирішено'],
  'v.notAsked':   ['Not asked', 'Не питали'],
  'v.allowed':    ['Allowed', 'Дозволено'],
  'v.blocked':    ['Blocked', 'Заборонено'],
  'v.onlyHere':   ['This phone only', 'Лише тут'],
  'v.everyone':   ['Everyone', 'Усі'],
  'v.approve':    ['On request', 'За запитом'],
  'v.ofN':        ['{n} of {all}', '{n} з {all}'],
  'v.waiting':    ['{n} to answer', 'Відповісти: {n}'],

  /* groups and their footers */
  'g.data':       ['Data', 'Дані'],
  'g.ai':         ['AI', 'AI'],
  'g.friends':    ['Friends and visibility', 'Друзі й видимість'],
  'g.phone':      ['Phone', 'Телефон'],
  'g.conn':       ['Connections', 'Підключення'],
  'g.health':     ['Health', 'Здоровʼя'],
  'g.train':      ['Training', 'Тренування'],
  'g.food':       ['Food', 'Харчування'],
  'g.import':     ['Import', 'Імпорт'],
  'g.body':       ['Body', 'Тіло'],
  'f.data':       ['You decide what is kept outside this phone.', 'Ти вирішуєш, що зберігається поза цим телефоном.'],
  'f.phone':      ['Camera and location are changed in the iPhone’s Settings.', 'Камеру й геолокацію змінюють у Параметрах iPhone.'],
  'f.body':       ['Body photos have a consent of their own, 18 and over only.', 'Фото тіла мають окрему згоду, лише з 18 років.'],

  /* rows */
  'sync':         ['Copy in your account', 'Копія в акаунті'],
  'research':     ['Shared patterns', 'Закономірності'],
  'ai':           ['AI features', 'Функції AI'],
  'vis':          ['Who sees you', 'Хто бачить'],
  'city':         ['City on your profile', 'Місто в профілі'],
  'notif':        ['Notifications', 'Сповіщення'],
  'geo':          ['Location', 'Геолокація'],
  'cam':          ['Camera', 'Камера'],
  'photos':       ['Progress photos', 'Фото прогресу'],

  /* the AI screen */
  /* The connection's name: Garmin's own «Garmin Connect» in English; in Ukrainian what it connects,
     the watch, with the brand alone as everywhere else in the app («Підключити Garmin»). */
  'garmin':       ['Garmin Connect', 'Годинник Garmin'],
  'aiAll':        ['All AI features', 'Усі функції AI'],
  'aiAllOn':      ['Turn it off and no feature sends anything. Your choices below are kept.', 'Вимкнеш — жодна функція нічого не надсилає. Твій вибір нижче збережеться.'],
  'aiAllOff':     ['All off: nothing is sent and the app works from its own rules. Turn it on and your choices below come back.', 'Усе вимкнено: нічого не надсилається, застосунок працює за своїми правилами. Увімкнеш — і твій вибір нижче повернеться.'],
  'f.explain':    ['Explanations: “Why”', 'Пояснення «Чому»'],
  'f.weekly':     ['Weekly report', 'Тижневий звіт'],
  'f.swap':       ['Exercise swap', 'Заміна вправи'],
  'f.draft':      ['Block draft', 'Чернетка блоку'],
  'f.label':      ['Label from a photo', 'Етикетка з фото'],
  'f.supp':       ['Supplement by name', 'Добавка за назвою'],
  'f.import':     ['Programs and files', 'Програми й файли'],
  'f.bodyfat':    ['Body fat from photo', 'Відсоток жиру за фото'],

  /* a detail screen */
  'd.when':       ['When it is on', 'Коли увімкнено'],
  'd.sent':       ['What is sent', 'Що надсилається'],
  'd.to':         ['To whom', 'Кому'],
  'd.kept':       ['What stays', 'Що лишається'],
  'd.history':    ['Your decision', 'Твоє рішення'],
  'd.never':      ['Not decided yet', 'Ще не вирішено'],
  'd.osNote':     ['The iPhone asks the first time it is needed. To change the answer: Settings › OVERHUMAN on the iPhone.', 'iPhone питає вперше, коли це потрібно. Змінити відповідь: Параметри › OVERHUMAN на iPhone.'],
  'd.where':      ['Also in', 'Також тут'],

  'sync.foot':    ['Every phone and computer you sign in on shows the same records. Turn it off and the copy on the server is deleted; this phone keeps its own.', 'Кожен телефон і компʼютер, де ти входиш, показує ті самі записи. Вимкнеш — копію на сервері видалено, телефон лишає свої.'],
  'sync.sent':    ['Training, weight and measurements, the food diary, supplements, your profile and settings', 'Тренування, вага й заміри, щоденник їжі, добавки, профіль і налаштування'],
  'sync.to':      ['The OVERHUMAN server at Cloudflare. Never sold, never used for ads', 'Сервер OVERHUMAN у Cloudflare. Не продається й не йде на рекламу'],
  'sync.kept':    ['The copy, for as long as this is on', 'Копія — доки це увімкнено'],

  'research.foot':['Once a week your supplement patterns are added, anonymously, to everyone’s, and you see what others noticed with the same.', 'Раз на тиждень твої закономірності по добавках анонімно додаються до спільних, і ти бачиш, що помічали інші з тим самим.'],
  'research.sent':['The name of each tag and the averages of sleep, energy and training with it and without it', 'Назва позначки й середні сну, енергії й тренувань з нею і без неї'],
  'research.to':  ['The OVERHUMAN server, under a random id that is not your account', 'Сервер OVERHUMAN, під випадковим номером, не повʼязаним з акаунтом'],
  'research.kept':['Until you turn it off; then everything sent is deleted', 'Доки не вимкнеш; тоді все надіслане видаляється'],

  'explain.foot': ['A coach’s note in plain words next to a suggestion, for example why the weight stays at 80 kg × 8. Off: the same advice from the rules, without the text.', 'Пояснення простими словами біля поради, напр. чому вага лишається 80 кг × 8. Вимкнено: та сама порада за правилами, без тексту.'],
  'explain.sent': ['The rule’s numbers and verdict. No notes, no name', 'Числа й висновок правила. Без нотаток та імені'],
  'weekly.foot':  ['A paragraph in the weekly report on what changed, for example weight −0.4 kg and two more sets. Off: the report shows only the numbers.', 'Абзац у тижневому звіті про те, що змінилося, напр. вага −0,4 кг і на два сети більше. Вимкнено: у звіті лише числа.'],
  'weekly.sent':  ['The week’s totals the app counted: sets, weight trend, sleep', 'Підсумки тижня з розрахунків застосунку: підходи, тренд ваги, сон'],
  'swap.foot':    ['When a machine is busy, AI orders the alternatives and says why. Off: the same alternatives in the rules’ order.', 'Коли тренажер зайнятий, AI впорядковує заміни й каже чому. Вимкнено: ті самі заміни в порядку правил.'],
  'swap.sent':    ['Exercise ids from the catalogue', 'Номери вправ з каталогу'],
  'draft.foot':   ['A first draft of a 4–6 week block from your goal and days. Off: you build the block from templates.', 'Перша чернетка блоку на 4–6 тижнів за ціллю й днями. Вимкнено: блок збирається з шаблонів.'],
  'draft.sent':   ['Goal, training days, equipment', 'Ціль, дні тренувань, обладнання'],
  'label.foot':   ['Reads kcal, protein, fat and carbs per 100 g from a photo of a label. Off: you type them from the label.', 'Читає ккал, білки, жири й вуглеводи на 100 г з фото етикетки. Вимкнено: вводиш їх з етикетки.'],
  'label.sent':   ['The photo of the label', 'Фото етикетки'],
  'supp.foot':    ['Says what a supplement or medicine of your own is, from its name. Off: you fill it in yourself.', 'Каже, що це за твоя добавка чи ліки, за назвою. Вимкнено: заповнюєш власноруч.'],
  'supp.sent':    ['Only the name in the Name field', 'Лише назва з поля «Назва»'],
  'import.foot':  ['Lays out a program or a file you import: exercises, sets, reps. Off: you match the columns yourself.', 'Розкладає програму чи файл, які імпортуєш: вправи, сети, повтори. Вимкнено: стовпці зіставляєш власноруч.'],
  'import.sent':  ['The file or photo you choose to import; for a table, column names and three rows of numbers', 'Файл чи фото, обрані для імпорту; для таблиці — назви стовпців і три рядки чисел'],
  'ai.kept':      ['Nothing: the answer comes back to this phone', 'Нічого: відповідь повертається на телефон'],
  'ai.to':        ['Anthropic (Claude), USA, only to answer', 'Anthropic (Claude), США, лише щоб відповісти'],

  'bodyfat.foot': ['An estimate of body fat from three progress photos. Off: the estimate from waist and neck, for example 18.2 %.', 'Оцінка відсотка жиру за трьома фото прогресу. Вимкнено: оцінка за талією й шиєю, напр. 18,2 %.'],
  'bodyfat.sent': ['Three photos of the latest check-in, sex, year of birth and height', 'Три фото останнього заміру, стать, рік народження й зріст'],
  'bodyfat.to':   ['Anthropic (Claude), USA, only to make the estimate', 'Anthropic (Claude), США, лише щоб зробити оцінку'],
  'bodyfat.kept': ['Only the numbers, in your profile. The photos are kept nowhere', 'Тільки числа, у твоєму профілі. Фото не зберігаються ніде'],

  'photos.foot':  ['Your progress photos stay on this phone. They leave it only for the body-fat estimate, when that is on.', 'Фото прогресу лишаються на цьому телефоні. Вони виходять з нього лише для оцінки жиру, коли її увімкнено.'],
  'geo.foot':     ['Used once, when you tap “Use my location”, to find your city. The coordinates are dropped on the phone.', 'Лише раз, коли натискаєш «Визначити моє місто», щоб знайти його. Координати відкидаються ще на телефоні.'],
  'cam.foot':     ['For progress photos and food labels. Photos are taken only when you tap.', 'Для фото прогресу й етикеток. Знімок робиться лише, коли натискаєш.']
});
