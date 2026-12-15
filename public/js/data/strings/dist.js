/* OVERHUMAN — strings: the muscle distribution radar (ui/radar.js).
   English first, Ukrainian beside it (core/lang.js). A sentence with a number
   is one key with placeholders, never pieces glued together. */
strings('dist',{
  title:        ['Muscle distribution','Розподіл по мʼязах'],
  modeGroup:    ['Groups','Групи'],
  modeMuscle:   ['Detailed','Детально'],
  perWeek:      ['sets a week, averaged','сетів на тиждень, у середньому'],
  what:         ['What MEV, MAV and MRV mean','Що означають MEV, MAV і MRV'],

  /* The zone bars (ui/charts.js dzCard). The headline names the group furthest
     along its own scale, and the next one when it is within 15 %. */
  'lead.week.one':  ['{a} led this week','Цього тижня попереду — {a}'],
  'lead.week.two':  ['{a} and {b} led this week','Цього тижня попереду {a} і {b}'],
  'lead.block.one': ['{a} led this block','У цьому блоці попереду — {a}'],
  'lead.block.two': ['{a} and {b} led this block','У цьому блоці попереду {a} і {b}'],
  'lead.year.one':  ['{a} led this year','За рік попереду — {a}'],
  'lead.year.two':  ['{a} and {b} led this year','За рік попереду {a} і {b}'],
  'lead.at.one':    ['{a} led {p}','{p} попереду — {a}'],
  'lead.at.two':    ['{a} and {b} led {p}','{p} попереду {a} і {b}'],
  'lead.none':      ['No direct sets in this period','У цьому періоді немає прямих сетів'],
  sub:              ['Direct sets a week, against each muscle’s own range','Прямі сети на тиждень, проти діапазону кожного мʼяза'],
  prevMark:         ['Hollow ring: the period before','Порожнє коло — попередній період'],
  'per.label':      ['Period','Період'],
  'per.week':       ['Week','Тиждень'],
  'per.block':      ['Block','Блок'],
  'per.year':       ['Year','Рік'],
  each:             ['{g}: each muscle','{g}: кожен мʼяз'],

  /* The three looks of the muscle volume card (ui/charts.js musLookSeg). */
  'weekVol':        ['Weekly volume','Обʼєм за тиждень'],
  'look.label':     ['Chart style','Вигляд графіка'],
  'look.cols':      ['Columns','Стовпці'],
  'look.zones':     ['Zones','Зони'],
  'look.radar':     ['Radar','Радар'],

  /* Spoken for a reader who cannot see the chart. */
  alt:          ['Sets per muscle against its own landmarks.','Сети по кожному мʼязу проти його орієнтирів.'],
  altLow:       ['Short of the growth zone: {v}.','Не доходить до зони росту: {v}.'],
  altHigh:      ['Over the ceiling: {v}.','Понад стелю: {v}.'],
  altAll:       ['Everything is inside its range.','Усе в межах свого діапазону.'],
  altPer:       ['{p}: {list}.','{p}: {list}.'],
  altItem:      ['{g} {sets}','{g} {sets}'],

  /* The radar's legend: the two periods on the chart (ui/radar.js). */
  'leg.thisWeek':   ['This week','Цей тиждень'],
  'leg.lastWeek':   ['Last week','Минулий тиждень'],
  'leg.thatWeek':   ['That week','Той тиждень'],
  'leg.weekBefore': ['The week before','Тиждень перед ним'],
  'leg.cur':        ['This period','Цей період'],
  'leg.prev':       ['The period before','Попередній період'],

  /* A plural entry picks its form from {n} (core/lang.js), so the count is
     always called n. Fractions — a month averages 7,5 sets a week — fall to
     the Ukrainian 'other' form. */
  sets:         {en:{one:'{n} set',other:'{n} sets'},
                 uk:{one:'{n} сет',few:'{n} сети',many:'{n} сетів',other:'{n} сета'}},
  indirect:     ['{v} indirect','{v} непрямих'],
  range:        ['{lo}–{hi} a week','{lo}–{hi} на тиждень'],
  ofRange:      ['{v} of {lo}–{hi}','{v} з {lo}–{hi}'],

  /* Losing size: under the keeping line for 3 weeks and more (training.js
     volLossRuns; Ivan, 15 Dec). 'Too little' says it does not grow, not that
     it shrinks, so it says "to grow" beside it. */
  'st.loss':    ['Losing muscle','Втрачаєш мʼяз'],
  'st.none':    ['Not trained','Не тренується'],
  'st.low':     ['Too little to grow','Замало для росту'],
  'st.slow':    ['Slow growth','Повільний ріст'],
  'st.below':   ['Below MEV','Нижче MEV'],
  'st.prod':    ['In the growth zone','У зоні росту'],
  'st.over':    ['Top of the range','Верхній край'],
  'st.above':   ['Over MRV','Понад MRV'],

  /* The same five, said about a group of muscles. The muscle named beside the
     line is the one the word is about. */
  'gr.loss':    ['A muscle is shrinking','Є мʼяз, що зменшується'],
  'gr.none':    ['A muscle with no work','Є мʼяз без роботи'],
  'gr.low':     ['A muscle gets too little','Є мʼяз, якому замало'],
  'gr.slow':    ['A muscle grows slowly','Є мʼяз, що росте повільно'],
  'gr.below':   ['A muscle under MEV','Є мʼяз нижче MEV'],
  'gr.prod':    ['All in the growth zone','Усі в зоні росту'],
  'gr.over':    ['All at the top of the range','Усі на верхньому краї'],
  'gr.above':   ['All over MRV','Усі понад MRV'],

  /* The chip over the weekly chart, after its count, and the (i) beside
     "Losing muscle" (ui/volchart.js volLossSheet). */
  'chip.loss':  ['shrinking','зменшуються'],
  'loss.title': ['Why “losing”','Чому «втрачаєш»'],
  'loss.now':   {en:{one:'{muscle}: {n} set a week, and keeping it takes at least {min}.',other:'{muscle}: {n} sets a week, and keeping it takes at least {min}.'},
                 uk:{one:'{muscle}: {n} сет на тиждень, а для збереження треба щонайменше {min}.',few:'{muscle}: {n} сети на тиждень, а для збереження треба щонайменше {min}.',
                     many:'{muscle}: {n} сетів на тиждень, а для збереження треба щонайменше {min}.',other:'{muscle}: {n} сета на тиждень, а для збереження треба щонайменше {min}.'}},
  'loss.weeks': {en:{one:'It has been under that for {n} week in a row. After {w} or more such weeks a muscle starts to shrink.',
                     other:'It has been under that for {n} weeks in a row. After {w} or more such weeks a muscle starts to shrink.'},
                 uk:{one:'Уже {n} тиждень поспіль менше. Через {w}+ таких тижні мʼяз починає зменшуватись.',
                     few:'Уже {n} тижні поспіль менше. Через {w}+ таких тижні мʼяз починає зменшуватись.',
                     many:'Уже {n} тижнів поспіль менше. Через {w}+ таких тижні мʼяз починає зменшуватись.',
                     other:'Уже {n} тижня поспіль менше. Через {w}+ таких тижні мʼяз починає зменшуватись.'}},
  'loss.back':  ['Three weeks off cost almost nothing; ten weeks off leave a muscle measurably smaller. Back at {min} sets a week or more, it returns quickly.',
                 'Три тижні перерви майже нічого не забирають, а після десяти мʼяз помітно менший. Повернешся до {min} і більше сетів на тиждень — він швидко відновиться.'],

  /* Balance. Each line names both counts, so the number is the argument. */
  'bal.pushpull.a': ['More pressing than pulling: {hi} sets to {lo}','Жимів більше, ніж тяг: {hi} проти {lo}'],
  'bal.pushpull.b': ['More pulling than pressing: {hi} sets to {lo}','Тяг більше, ніж жимів: {hi} проти {lo}'],
  'balWhy.pushpull':['Shoulders hold up better when pulling at least matches pressing.','Плечі тримаються краще, коли тяг не менше, ніж жимів.'],
  'bal.updown.a':   ['Upper body gets more than legs: {hi} sets to {lo}','Верх отримує більше, ніж ноги: {hi} проти {lo}'],
  'bal.updown.b':   ['Legs get more than upper body: {hi} sets to {lo}','Ноги отримують більше, ніж верх: {hi} проти {lo}'],
  'balWhy.updown':  ['Legs carry the most muscle, so they have the most to gain.','На ногах найбільше мʼязів — і найбільше, що можна виростити.'],
  'bal.delts.a':    ['Front delts get more than rear: {hi} sets to {lo}','Передні дельти отримують більше за задні: {hi} проти {lo}'],
  'bal.delts.b':    ['Rear delts get more than front: {hi} sets to {lo}','Задні дельти отримують більше за передні: {hi} проти {lo}'],
  'balWhy.delts':   ['Pressing already works the front delts; the rear ones grow from pulling.','Жими вже навантажують передні дельти; задні ростуть від тяг.'],
});
