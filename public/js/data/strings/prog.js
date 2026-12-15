/* OVERHUMAN — strings: the progress tab
   English first, Ukrainian beside it (core/lang.js). */
strings('prog',{
  fewShort: ['Too few','Замало'],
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
  advOver:  ['Near the ceiling. Do not add: hold or cut back.','Біля стелі. Не додавай, тримай або знижуй.'],
  advAbove: ['Over MRV by {n} — cut back, recovery cannot keep up.','Понад MRV на {n} — зріж, відновлення не встигає.'],
});

/* Analytics › Gym › Trend (Ivan, 14 Dec: option A — "more professional, more detailed, with a slider"; 15 Dec: T1 —
   the period on top, the number and two lines, the chart, the five metrics as a list under it; the comparison is
   the average of finished weeks against as many before, the week still going only against the same days). */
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
  /* the two lines under the number: the period against as many finished weeks (months) before it … */
  cmpW:        {en:{one:'vs {v} a week in the {n} week before',other:'vs {v} a week in the {n} weeks before'},
                uk:{one:'проти {v} на тиждень за {n} тиждень перед тим',few:'проти {v} на тиждень за {n} тижні перед тим',many:'проти {v} на тиждень за {n} тижнів перед тим',other:'проти {v} на тиждень за {n} тижня перед тим'}},
  cmpM:        {en:{one:'vs {v} a month in the {n} month before',other:'vs {v} a month in the {n} months before'},
                uk:{one:'проти {v} на місяць за {n} місяць перед тим',few:'проти {v} на місяць за {n} місяці перед тим',many:'проти {v} на місяць за {n} місяців перед тим',other:'проти {v} на місяць за {n} місяця перед тим'}},
  /* … or, where the log does not reach that far back, the last full week (month) as it was */
  lastW:       ['Last full week, {when}: {v}','Останній повний тиждень, {when}: {v}'],
  lastM:       ['Last full month, {when}: {v}','Останній повний місяць, {when}: {v}'],
  /* the week (month) still going, only against the same days of the one before */
  soW:         {en:{one:'First day of this week: {v} · last week: {p}',other:'First {n} days of this week: {v} · last week: {p}'},
                uk:{one:'1 день цього тижня: {v} · той самий минулого: {p}',few:'{n} дні цього тижня: {v} · ті самі минулого: {p}',many:'{n} днів цього тижня: {v} · ті самі минулого: {p}',other:'{n} дня цього тижня: {v} · ті самі минулого: {p}'}},
  soM:         {en:{one:'First day of this month: {v} · last month: {p}',other:'First {n} days of this month: {v} · last month: {p}'},
                uk:{one:'{n} день цього місяця: {v} · той самий минулого: {p}',few:'{n} дні цього місяця: {v} · ті самі минулого: {p}',many:'{n} днів цього місяця: {v} · ті самі минулого: {p}',other:'{n} дня цього місяця: {v} · ті самі минулого: {p}'}},
  /* a column being read */
  soFar:       ['so far','поки'],
  avgW:        ['Period average: {v} a week','Середнє за період: {v} на тиждень'],
  avgM:        ['Period average: {v} a month','Середнє за період: {v} на місяць'],
  sameW:       {en:{one:'Same day last week: {p}',other:'Same {n} days last week: {p}'},
                uk:{one:'Той самий день минулого тижня: {p}',few:'Ті самі {n} дні минулого тижня: {p}',many:'Ті самі {n} днів минулого тижня: {p}',other:'Ті самі {n} дня минулого тижня: {p}'}},
  sameM:       {en:{one:'Same day last month: {p}',other:'Same {n} days last month: {p}'},
                uk:{one:'Той самий день минулого місяця: {p}',few:'Ті самі {n} дні минулого місяця: {p}',many:'Ті самі {n} днів минулого місяця: {p}',other:'Ті самі {n} дня минулого місяця: {p}'}},
  noRir:       ['no RIR logged','RIR не записано'],
  noRirWhy:    {en:{one:'Your {n} set has no RIR, so stimulating reps cannot be counted',other:'None of the {n} sets has RIR, so stimulating reps cannot be counted'},
                uk:{one:'У {n} сеті немає RIR, тож стимулюючі повтори не порахувати',few:'У жодному з {n} сетів немає RIR, тож стимулюючі повтори не порахувати',many:'У жодному з {n} сетів немає RIR, тож стимулюючі повтори не порахувати',other:'У жодному з {n} сетів немає RIR, тож стимулюючі повтори не порахувати'}},
  rirPart:     ['RIR on {r} of {n} sets — the rest are not counted','RIR є в {r} з {n} сетів — решта не рахується'],
  avg:         ['avg','сер.'],
  /* the list's two column headings */
  colPerW:     ['Average a week','Середнє на тиждень'],
  colPerM:     ['Average a month','Середнє на місяць'],
  colBefore:   ['Before','Перед тим'],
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
   first, the lifts the rule can read with the rule drawn, the rest one tap away. The rule itself is
   domain/training.js liftTrend, unchanged. */
strings('pexp',{
  ask:       ['Am I getting stronger?','Чи росте моя сила?'],
  scopeLabel:['Which exercises','Які вправи'],
  ansNone:   {en:{one:'Too early to tell for your {n} lift',other:'Too early to tell for any of your {n} lifts'},
              uk:{one:'Поки зарано судити про твою {n} вправу',few:'Поки зарано судити про жодну з {n} вправ',many:'Поки зарано судити про жодну з {n} вправ',other:'Поки зарано судити про жодну з {n} вправ'}},
  ansUp:     {en:{one:'Stronger on {up} of the {n} lift the rule reads today',other:'Stronger on {up} of the {n} lifts the rule reads today'},
              uk:{one:'Сила росте в {up} з {n} вправи, які правило читає сьогодні',few:'Сила росте в {up} з {n} вправ, які правило читає сьогодні',many:'Сила росте в {up} з {n} вправ, які правило читає сьогодні',other:'Сила росте в {up} з {n} вправ, які правило читає сьогодні'}},
  ansFlat:   {en:{one:'No clear change on the {n} lift the rule reads today',other:'No clear change on the {n} lifts the rule reads today'},
              uk:{one:'Без явних змін у {n} вправі, яку правило читає сьогодні',few:'Без явних змін у {n} вправах, які правило читає сьогодні',many:'Без явних змін у {n} вправах, які правило читає сьогодні',other:'Без явних змін у {n} вправах, які правило читає сьогодні'}},
  ansDown:   {en:{one:'Lower on {down} of the {n} lift the rule reads today',other:'Lower on {down} of the {n} lifts the rule reads today'},
              uk:{one:'Нижче в {down} з {n} вправи, які правило читає сьогодні',few:'Нижче в {down} з {n} вправ, які правило читає сьогодні',many:'Нижче в {down} з {n} вправ, які правило читає сьогодні',other:'Нижче в {down} з {n} вправ, які правило читає сьогодні'}},
  rule:      ['A lift is read once it has {need} sessions in 8 weeks, the newest within 6: the best of the last 3 against the best of the 3 before.',
              'Висновок про вправу є, коли за 8 тижнів набирається {need} сесій, а остання — не давніше 6 тижнів: найкраща з останніх 3 проти найкращої з 3 перед ними.'],
  closest:   ['Closest: {list}.','Найближче: {list}.'],
  fewN:      {en:{one:'{n} lift has too few sessions.',other:'{n} lifts have too few sessions.'},
              uk:{one:'{n} вправі бракує сесій.',few:'{n} вправам бракує сесій.',many:'{n} вправам бракує сесій.',other:'{n} вправи бракує сесій.'}},
  staleN:    {en:{one:'{n} more was read on its last session, over 6 weeks ago.',other:'{n} more were read on their last session, over 6 weeks ago.'},
              uk:{one:'Ще {n} — на день останньої сесії, понад 6 тижнів тому.',few:'Ще {n} — на день останньої сесії, понад 6 тижнів тому.',many:'Ще {n} — на день останньої сесії, понад 6 тижнів тому.',other:'Ще {n} — на день останньої сесії, понад 6 тижнів тому.'}},
  asOf:      ['Last 3 sessions vs the 3 before · to {date}','Останні 3 сесії проти 3 попередніх · до {date}'],
  bwBest:    {en:{one:'Best {n} rep · bodyweight',other:'Best {n} reps · bodyweight'},
              uk:{one:'Рекорд {n} повтор · власна вага',few:'Рекорд {n} повтори · власна вага',many:'Рекорд {n} повторів · власна вага',other:'Рекорд {n} повтору · власна вага'}},
  reps:      ['{n} reps','{n} повт.'],
  span:      ['{a} → {b} · {from} – {to}','{a} → {b} · {from} – {to}'],
  spanOne:   ['{a} · {date}','{a} · {date}'],
  notIn:     ['Not trained in this period','У цьому періоді не було'],
  near:      ['Nearly there','Майже готові'],
  stepNote:  ['Grey step: the best of the 3 sessions before. Dark step: the best of the last 3.','Сіра сходинка — найкраща з 3 попередніх сесій. Темна — найкраща з останніх 3.'],
  fewSub:    {en:{one:'{n} too few to tell · each needs {need} sessions in 8 weeks',other:'{n} too few to tell · each needs {need} sessions in 8 weeks'},
              uk:{one:'{n} — замало сесій · треба {need} за 8 тижнів',few:'{n} — замало сесій · треба {need} за 8 тижнів',many:'{n} — замало сесій · треба {need} за 8 тижнів',other:'{n} — замало сесій · треба {need} за 8 тижнів'}},
  shareLbl:  ['Rising {up}, holding {flat}, falling {down}, too few {few}','Ростуть {up}, стоять {flat}, падають {down}, замало {few}'],
  kgD:       ['{d} kg','{d} кг'],
});
