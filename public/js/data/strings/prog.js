/* OVERHUMAN — strings: the progress tab
   English first, Ukrainian beside it (core/lang.js). */
strings('prog',{
  /* the block's length and its pace (ui/screen-meso.js), sets with no reserve logged (ui/screen-progress.js) */
  blockWeeks:[{one:'{n} week of growth + a deload week',other:'{n} weeks of growth + a deload week'},{one:'{n} тиждень росту + тиждень розвантаження',few:'{n} тижні росту + тиждень розвантаження',many:'{n} тижнів росту + тиждень розвантаження',other:'{n} тижня росту + тиждень розвантаження'}],
  blockCalc: [{one:'Calculated length: {n} week. In the plan: {plan}.',other:'Calculated length: {n} weeks. In the plan: {plan}.'},{one:'Розрахункова довжина — {n} тиждень; у плані — {plan}.',few:'Розрахункова довжина — {n} тижні; у плані — {plan}.',many:'Розрахункова довжина — {n} тижнів; у плані — {plan}.',other:'Розрахункова довжина — {n} тижня; у плані — {plan}.'}],
  setsFromTo:[{one:'{from} → {n} set',other:'{from} → {n} sets'},{one:'{from} → {n} сет',few:'{from} → {n} сети',many:'{from} → {n} сетів',other:'{from} → {n} сета'}],
  noRirSets: [{one:'Without RIR: {n} set, not judged.',other:'Without RIR: {n} sets, not judged.'},{one:'Без RIR: {n} сет — він не оцінюється.',few:'Без RIR: {n} сети — вони не оцінюються.',many:'Без RIR: {n} сетів — вони не оцінюються.',other:'Без RIR: {n} сета — вони не оцінюються.'}],
  fewShort: ['Too few','Замало'],
  /* why the focus program is laid out as it is (PROGRAMS in domain/programs.js) */
  whyFocus: ['Specialization: the chosen area is trained 3–4 times a week and first in the session; everything else sits at maintenance volume, so recovery goes where it is wanted.',
             'Спеціалізація: обрана зона тренується 3–4 рази на тиждень і першою в сесії; решта стоїть на підтримувальному обʼємі, щоб відновлення йшло туди, де воно потрібне.'],
  /* the list is a summary until it is opened */
  showAll:  {en:{one:'Show all {n} exercise',other:'Show all {n} exercises'},
             uk:{one:'Показати всі {n} вправу',few:'Показати всі {n} вправи',many:'Показати всі {n} вправ',other:'Показати всі {n} вправи'}},
  showLess: ['Show less','Згорнути'],
});

/* The advice under a column of the weekly volume chart (ui/volchart.js). One
   sentence each, the number inside it: the noun after a count agrees with the
   count in Ukrainian, and a half set (indirect sets count as half) takes the
   singular genitive. */
strings('vol',{
  sets:     {en:{one:'{n} set',other:'{n} sets'},uk:{one:'{n} сет',few:'{n} сети',many:'{n} сетів',other:'{n} сета'}},
  advNone:  {en:{one:'Start with {n} set a week — that is MEV.',other:'Start with {n} sets a week — that is MEV.'},
             uk:{one:'Почни з {n} сету на тиждень — це MEV.',few:'Почни з {n} сетів на тиждень — це MEV.',many:'Почни з {n} сетів на тиждень — це MEV.',other:'Почни з {n} сета на тиждень — це MEV.'}},
  advBelow: {en:{one:'{n} more set to the growth zone.',other:'{n} more sets to the growth zone.'},
             uk:{one:'До зони росту ще {n} сет.',few:'До зони росту ще {n} сети.',many:'До зони росту ще {n} сетів.',other:'До зони росту ще {n} сета.'}},
  advProd:  {en:{one:'Growing. You can add up to {n} more set.',other:'Growing. You can add up to {n} more sets.'},
             uk:{one:'Ріст іде. Можна додати ще до {n} сету.',few:'Ріст іде. Можна додати ще до {n} сетів.',many:'Ріст іде. Можна додати ще до {n} сетів.',other:'Ріст іде. Можна додати ще до {n} сета.'}},
  advLow:   ['Too little to grow: {n} of {min} sets a week, counting half of each assisting set.','Замало для росту: {n} з {min} сетів на тиждень, якщо рахувати половину кожного допоміжного.'],
  advSlow:  {en:{one:'Slow growth or maintenance. {n} more direct set reaches MEV.',other:'Slow growth or maintenance. {n} more direct sets reach MEV.'},
             uk:{one:'Повільний ріст або підтримка. До MEV ще {n} прямий сет.',few:'Повільний ріст або підтримка. До MEV ще {n} прямі сети.',many:'Повільний ріст або підтримка. До MEV ще {n} прямих сетів.',other:'Повільний ріст або підтримка. До MEV ще {n} прямого сету.'}},
  /* {all} sets done, {n} what they count as: easy ones count for less (S230) */
  advEasy:  ['Sets: {all}, counted as {n} — some were easy for you. To grow, make them harder: slower reps, a harder version or added weight.','Сетів: {all}, зараховано {n} — частина була для тебе легкою. Щоб рости, зроби їх важчими: повільніше, складніший варіант або додаткова вага.'],
  fcRow:    {en:{one:'{n} set, +{rate} a week',other:'{n} sets, +{rate} a week'},
             uk:{one:'{n} сет, +{rate} на тиждень',few:'{n} сети, +{rate} на тиждень',many:'{n} сетів, +{rate} на тиждень',other:'{n} сета, +{rate} на тиждень'}},
  countedAs:['counted as {n}','зараховано {n}'],
  mevName:  ['Minimum effective volume','Мінімальний ефективний обʼєм'],
  mevText:  ['The fewest sets a week that make a muscle grow. For chest, for example, that is about 6 sets. Below it you keep what you have, but there is almost no growth. The app counts your sets for the week and shows which muscles are short. An easy set counts for less, because the hard reps near your limit drive growth: 15 push-ups when you could do 33 count as half a set.',
             'Найменше сетів на тиждень, від якого мʼяз росте. Для грудей, наприклад, це близько 6 сетів. Менше — форма тримається, але росту майже немає. Застосунок рахує твої сети за тиждень і показує, яким групам їх не вистачає. Легкий сет рахується менше, бо ростуть мʼязи від важких повторів, близьких до твоєї межі: 15 віджимань, коли можеш 33, — це пів сету.'],
  advOver:  ['Near the ceiling. Do not add: hold or cut back.','Біля стелі. Не додавай, тримай або знижуй.'],
  advAbove: ['Over MRV by {n} — cut back, recovery cannot keep up.','Понад MRV на {n} — зріж, відновлення не встигає.'],
});

/* Analytics › Gym › Trend (Ivan, 14 Dec: option A — "more professional, more detailed, with a slider"; 15 Dec: T1 —
   the period on top, the number and two lines, the chart, the five metrics as a list under it). What is compared
   with what, and its words, are domain/compare.js and strings/cmp.js — one rule for every comparison. */
strings('trend',{
  metricLabel: ['What the chart shows','Що показує графік'],
  periodLabel: ['Period','Період'],
  mSets:       ['Sets','Сети'],
  mStim:       ['Stim reps','Стим. повт.'],
  mVol:        ['Volume','Обʼєм'],
  mN:          ['Workouts','Тренування'],
  mDur:        ['Time','Час'],
  p4w:         ['4 wk','4 тиж.'],
  p12w:        ['12 wk','12 тиж.'],
  p6m:         ['6 mo','6 міс.'],
  p1y:         ['1 yr','1 рік'],
  week:        ['{a} – {b}','{a} – {b}'],
  nWeeks:      {en:{one:'{n} week',other:'{n} weeks'},uk:{one:'{n} тиждень',few:'{n} тижні',many:'{n} тижнів',other:'{n} тижня'}},
  nMonths:     {en:{one:'{n} month',other:'{n} months'},uk:{one:'{n} місяць',few:'{n} місяці',many:'{n} місяців',other:'{n} місяця'}},
  winWhen:     ['{a} – {b} · {len}','{a} – {b} · {len}'],
  sets:        {en:{one:'{n} set',other:'{n} sets'},uk:{one:'{n} сет',few:'{n} сети',many:'{n} сетів',other:'{n} сета'}},
  reps:        {en:{one:'{n} stim. rep',other:'{n} stim. reps'},uk:{one:'{n} стим. повтор',few:'{n} стим. повтори',many:'{n} стим. повторів',other:'{n} стим. повтору'}},
  workouts:    {en:{one:'{n} workout',other:'{n} workouts'},uk:{one:'{n} тренування',few:'{n} тренування',many:'{n} тренувань',other:'{n} тренування'}},
  kg:          ['{n} kg','{n} кг'],
  t:           ['{n} t','{n} т'],
  kgU:         ['kg','кг'],
  tU:          ['t','т'],
  hU:          ['h','год'],
  hm:          ['{h} h {m} min','{h} год {m} хв'],
  min:         ['{m} min','{m} хв'],
  minU:        ['min','хв'],
  perW:        ['a week','на тиждень'],
  perM:        ['a month','на місяць'],
  records:     {en:{one:'{n} record',other:'{n} records'},uk:{one:'{n} рекорд',few:'{n} рекорди',many:'{n} рекордів',other:'{n} рекорду'}},
  /* the period's number when fewer than two of its finished weeks (months) had workouts: the last full one, named */
  lastFullW:   ['Last full week with workouts · {when}','Останній повний тиждень із тренуваннями · {when}'],
  lastFullM:   ['Last full month with workouts · {when}','Останній повний місяць із тренуваннями · {when}'],
  /* a column being read */
  soFar:       ['so far','поки'],
  avgW:        ['Period average: {v} a week','Середнє за період: {v} на тиждень'],
  avgM:        ['Period average: {v} a month','Середнє за період: {v} на місяць'],
  noRir:       ['no RIR logged','RIR не записано'],
  noRirWhy:    {en:{one:'Your {n} set has no RIR, so stimulating reps cannot be counted',other:'None of the {n} sets has RIR, so stimulating reps cannot be counted'},
                uk:{one:'У {n} сеті немає RIR, тож стимулюючі повтори не порахувати',few:'У жодному з {n} сетів немає RIR, тож стимулюючі повтори не порахувати',many:'У жодному з {n} сетів немає RIR, тож стимулюючі повтори не порахувати',other:'У жодному з {n} сетів немає RIR, тож стимулюючі повтори не порахувати'}},
  rirPart:     ['RIR on {r} of {n} sets — the rest are not counted','RIR є в {r} з {n} сетів — решта не рахується'],
  avg:         ['avg','сер.'],
  /* the list's two column headings */
  colPerW:     ['Average a week','Середнє на тиждень'],
  colPerM:     ['Average a month','Середнє на місяць'],
  colLastW:    ['Last full week','Останній повний тиждень'],
  colLastM:    ['Last full month','Останній повний місяць'],
  colAvg:      ['Average','Середнє'],
  musTitle:    ['Sets by muscle','Сети по мʼязах'],
  musWhich:    ['{when} · the column lit on the Trend chart','{when} · стовпчик, підсвічений на графіку динаміки'],
  musNone:     ['No sets in this column','У цьому стовпчику сетів немає'],
  musMore:     {en:{one:'All {n} muscle',other:'All {n} muscles'},uk:{one:'Усі {n} мʼяз',few:'Усі {n} мʼязи',many:'Усі {n} мʼязів',other:'Усі {n} мʼяза'}},
  musLess:     ['Top four','Перші чотири'],
  chart:       ['{metric} by week','{metric} по тижнях'],
  chartM:      ['{metric} by month','{metric} по місяцях'],
  read:        ['{when}: {v}','{when}: {v}'],
  none:        ['No workouts in this period yet.','У цьому періоді тренувань ще немає.'],
});

/* Analytics › Gym › Progress by exercise (Ivan, 14 Dec: option P2 — "where is the progress here?"). The answer
   first, the lifts that can be read with the line drawn, the rest one tap away. The reading is
   domain/strength.js liftTrend: the same one as on the strength screen (Ivan, 25 Dec: one system). */
strings('pexp',{
  ask:       ['Am I getting stronger?','Чи росте моя сила?'],
  scopeLabel:['Which exercises','Які вправи'],
  ansNone:   {en:{one:'Too early to tell for your {n} lift',other:'Too early to tell for any of your {n} lifts'},
              uk:{one:'Поки зарано судити про твою {n} вправу',few:'Поки зарано судити про жодну з {n} вправ',many:'Поки зарано судити про жодну з {n} вправ',other:'Поки зарано судити про жодну з {n} вправ'}},
  ansUp: {en:{one:'Stronger on {up} of {n} lift',other:'Stronger on {up} of {n} lifts'},
              uk:{one:'Сила росте в {up} з {n} вправи',few:'Сила росте в {up} з {n} вправ',many:'Сила росте в {up} з {n} вправ',other:'Сила росте в {up} з {n} вправ'}},
  ansFlat: {en:{one:'No clear change on {n} lift',other:'No clear change on {n} lifts'},
              uk:{one:'Без чіткої зміни в {n} вправі',few:'Без чіткої зміни в {n} вправах',many:'Без чіткої зміни в {n} вправах',other:'Без чіткої зміни в {n} вправах'}},
  ansDown: {en:{one:'Lower on {down} of {n} lift',other:'Lower on {down} of {n} lifts'},
              uk:{one:'Нижче, ніж раніше, в {down} з {n} вправи',few:'Нижче, ніж раніше, в {down} з {n} вправ',many:'Нижче, ніж раніше, в {down} з {n} вправ',other:'Нижче, ніж раніше, в {down} з {n} вправ'}},
  rule: ['A lift is read from {need} sessions on. The line runs through the last 16 weeks, the numbers are the last month.',
              'Напрям видно з {need} тренувань. Лінія йде через останні 16 тижнів, цифри показують останній місяць.'],
  closest:   ['Closest: {list}.','Найближче: {list}.'],
  fewN: {en:{one:'{n} lift has too few sessions.',other:'{n} lifts have too few sessions.'},
              uk:{one:'{n} вправі бракує тренувань.',few:'{n} вправам бракує тренувань.',many:'{n} вправам бракує тренувань.',other:'{n} вправи бракує тренувань.'}},
  staleN: {en:{one:'{n} more was read on its last session, over 3 weeks ago.',other:'{n} more were read on their last session, over 3 weeks ago.'},
              uk:{one:'Ще {n} на день останнього тренування, понад 3 тижні тому.',few:'Ще {n} на день останнього тренування, понад 3 тижні тому.',many:'Ще {n} на день останнього тренування, понад 3 тижні тому.',other:'Ще {n} на день останнього тренування, понад 3 тижні тому.'}},
  asOfStep: ['{v}, last 3 sessions vs the 3 before','{v}, останні 3 тренування проти 3 попередніх'],
  asOf: ['{v} in a month','{v} за місяць'],
  bwBest:    {en:{one:'Best {n} rep · bodyweight',other:'Best {n} reps · bodyweight'},
              uk:{one:'Рекорд {n} повтор · власна вага',few:'Рекорд {n} повтори · власна вага',many:'Рекорд {n} повторів · власна вага',other:'Рекорд {n} повтору · власна вага'}},
  reps:      ['{n} reps','{n} повт.'],
  span:      ['{a} → {b} · {from} – {to}','{a} → {b} · {from} – {to}'],
  spanOne:   ['{a} · {date}','{a} · {date}'],
  notIn:     ['Not trained in this period','У цьому періоді не було'],
  near:      ['Nearly there','Майже готові'],
  stepNote: ['The thick line is where your strength is going, the same one as in My strength.','Товста лінія показує, куди йде сила. Вона та сама, що й у «Моя сила».'],
  fewSub: {en:{one:'{n} too few to tell · each needs {need} sessions',other:'{n} too few to tell · each needs {need} sessions'},
              uk:{one:'{n}: замало тренувань, треба {need}',few:'{n}: замало тренувань, треба {need}',many:'{n}: замало тренувань, треба {need}',other:'{n}: замало тренувань, треба {need}'}},
  shareLbl:  ['Rising {up}, no clear change {flat}, falling {down}, too few {few}','Ростуть {up}, без чіткої зміни {flat}, падають {down}, замало {few}'],
  kgD:       ['{d} kg','{d} кг'],
});
