/* OVERHUMAN — strings: the food tab
   English first, Ukrainian beside it (core/lang.js). One key per sentence; a
   number or a name is a {placeholder}, never a piece glued on. */
strings('food',{
  /* the day header */
  title:          ['Nutrition', 'Харчування'],
  today:          ['Today', 'Сьогодні'],
  dayToday:       ['Today, {date}', 'Сьогодні, {date}'],
  dayTomorrow:    ['Tomorrow, {date}', 'Завтра, {date}'],
  dayYesterday:   ['Yesterday, {date}', 'Вчора, {date}'],

  /* the actions under the dashboard */
  add:            ['Add food', 'Додати їжу'],
  kcalByHand:     ['Calories by hand', 'Ккал вручну'],
  checkinDue:     ['Time to check in', 'Час чек-іну'],
  checkinDueSub:  {en:{one:'Targets recalculated from {n} day of expenditure', other:'Targets recalculated from {n} days of expenditure'},
                   uk:{one:'Перерахую цілі з витрат за {n} день', few:'Перерахую цілі з витрат за {n} дні', many:'Перерахую цілі з витрат за {n} днів', other:'Перерахую цілі з витрат за {n} дня'}},
  open:           ['Open', 'Відкрити'],

  /* said once about the day's first food */
  junkAddMeal:    ['Add a proper meal', 'Додати нормальний прийом'],
  junkOk:         ['Got it', 'Ясно'],

  /* the diary */
  diary:          ['Diary', 'Щоденник'],
  kcal:           ['kcal', 'ккал'],
  kcalN:          ['{n} kcal', '{n} ккал'],
  itemLine:       ['{kcal} kcal · P {p}', '{kcal} ккал · Б {p}'],
  addAt:          ['Add food at {time}', 'Додати їжу о {time}'],
  addMore:        ['Add', 'Додати'],
  noTime:         ['No time', 'Без часу'],
  delEntry:       ['Delete entry?', 'Видалити запис?'],
  delEntryBody:   ['The food leaves this day.', 'Продукт зникне з цього дня.'],
  gaps:           ['Gap without food: {list}', 'Проміжок без їжі: {list}'],
  gap:            ['{from}–{to} ({n} h)', '{from}–{to} ({n} год)'],

  /* meal windows, when switched on */
  winTraining:    ['Around training', 'Навколо тренування'],
  winPlan:        ['On the meal plan', 'За планом прийомів'],
  winBed:         ['Before sleep', 'Перед сном'],
  setUp:          ['Set up', 'Налаштувати'],
  mwHint:         ['Fit the diary to your day', 'Підлаштуй щоденник під свій день'],
  mwHintBody:     ['Tell me when you eat breakfast, train and go to bed — I’ll highlight the hours around training and tell you when a gap without protein is too long.',
                   'Вкажи, коли снідаєш, тренуєшся і лягаєш — підсвічу години навколо тренування й підкажу, коли проміжок без білка задовгий.'],
  notNow:         ['Not now', 'Не зараз'],

  /* macros a source leaves out (🍽 food tracker) */
  tooMuch:      ['Too much for one entry — up to {max}. Check the amount.', 'Забагато для одного запису — до {max}. Перевір кількість.'],
  macroUnknown: ['The source gives no number for the macros marked —. They are left out of the day’s totals, not counted as 0.',
                 'Для макросів із позначкою — у джерелі немає числа. Вони не рахуються як 0 — їх просто немає в сумі дня.'],
  dayAhead:     ['This day hasn’t come yet: plan food here. Water and supplements are ticked on the day, and planned food counts in no total until then.',
                 'Цей день ще попереду: тут можна спланувати їжу. Воду й добавки відмітиш, коли він прийде, а заплановане до того не рахується в жодних підсумках.'],
  suppUnmarked: ['not ticked', 'не відмічено'],
  suppNoneDay:  ['Nothing on this day — only on training days.',
                 'Цього дня нічого — лише в дні тренувань.'],
  lookupWait:   ['Looking up…', 'Шукаю…'],
  lookupCode:   ['Code {code}', 'Код {code}'],
  lookupSlow:   ['No answer from the food database', 'База продуктів не відповідає'],
  lookupOffline:['Can’t reach the food database', 'Немає звʼязку з базою продуктів'],
  scanNoWorker: ['The scanner can’t run on this phone. Update iOS, or enter the code by hand.',
                 'Сканер на цьому телефоні не запускається. Онови iOS або введи код вручну.'],
  retry:        ['Try again', 'Спробувати ще'],
  enterByHand:  ['Enter by hand', 'Ввести вручну'],
  dayGaps:      {en:{one:'{n} food today lacks some macros, so those totals are lower than real.',
                     other:'{n} foods today lack some macros, so those totals are lower than real.'},
                 uk:{one:'{n} продукт сьогодні без частини макросів — ці суми нижчі за реальні.',
                     few:'{n} продукти сьогодні без частини макросів — ці суми нижчі за реальні.',
                     many:'{n} продуктів сьогодні без частини макросів — ці суми нижчі за реальні.',
                     other:'{n} продукту сьогодні без частини макросів — ці суми нижчі за реальні.'}},

  /* the water card's week: one column per day, a tap opens that day */
  waterAvg:     {en:{one:'Average {avg} L of {goal} · goal met on {hit} of {n} day',
                     other:'Average {avg} L of {goal} · goal met on {hit} of {n} days'},
                 uk:{one:'В середньому {avg} л з {goal} · ціль {hit} з {n} дня',
                     few:'В середньому {avg} л з {goal} · ціль {hit} з {n} днів',
                     many:'В середньому {avg} л з {goal} · ціль {hit} з {n} днів',
                     other:'В середньому {avg} л з {goal} · ціль {hit} з {n} днів'}},
  waterBarDay:  ['{day}: {ml} ml. Open this day', '{day}: {ml} мл. Відкрити цей день'],
  waterBarNone: ['{day}: nothing logged. Open this day', '{day}: нічого не записано. Відкрити цей день'],
  waterL:       ['{v} L', '{v} л'],
});
