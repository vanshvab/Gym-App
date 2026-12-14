/* OVERHUMAN — strings: real best and estimated max (domain/records.js liftBests)
   English first, Ukrainian beside it (core/lang.js). Two answers that are never
   one field: what was lifted, and what the formula says could be lifted once. */
strings('lift',{
  records:   ['Records','Рекорди'],
  real:      ['Real best','Реальний рекорд'],
  realNote:  ['The heaviest set you actually lifted','Найважчий сет, який справді вдалося підняти'],
  set:       ['{w} kg × {reps}','{w} кг × {reps}'],
  setUnit:   ['kg × {reps}','кг × {reps}'],
  kgU:       ['kg','кг'],
  repsHead:  ['Rep records','Рекорди за повторами'],
  reps:      {en:{one:'{n} rep',other:'{n} reps'},
              uk:{one:'{n} повтор',few:'{n} повтори',many:'{n} повторів',other:'{n} повтору'}},
  est:       ['Estimated max','Орієнтовний максимум'],
  estNote:   ['What you could lift once today, worked out from a recent set of 10 reps or fewer — not a record',
              'Скільки ти, ймовірно, піднімеш один раз сьогодні — пораховано з недавнього сету до 10 повторів. Це не рекорд'],
  estKg:     ['~{kg} kg','~{kg} кг'],
  from:      ['from {set}, {date}','з {set}, {date}'],
  fromRir:   ['from {set} with {rir} in reserve, {date}','з {set}, у запасі {rir}, {date}'],
  above:     ['+{d} kg above your real best','на {d} кг більше за реальний рекорд'],
  below:     ['{d} kg under your real best','на {d} кг менше за реальний рекорд'],
  same:      ['Same as your real best','Як реальний рекорд'],
  old:       ['Last done {date} — an old estimate','Востаннє {date} — оцінка вже стара'],
  target:    ['A {lo}–{hi} kg single is within reach','{lo}–{hi} кг на один повтор — уже в межах досяжного'],
  /* one line in Analytics, the same two numbers */
  line:      ['Best {best} · ~{kg} kg est.','Рекорд {best} · оцінка ~{kg} кг'],
  lineReal:  ['Best {best}','Рекорд {best}'],
  /* what the trend beside it is read from (domain/training.js liftTrend) */
  sessions:  {en:{one:'{n} session',other:'{n} sessions'},
              uk:{one:'{n} сесія',few:'{n} сесії',many:'{n} сесій',other:'{n} сесії'}},
  fewCount:  ['{n} of {need} sessions in 8 weeks','{n} із {need} сесій за 8 тижнів'],
  fewOld:    ['last trained {date}, over 6 weeks ago','остання {date}, понад 6 тижнів тому'],
  /* the session summary */
  strength:  ['Strength','Сила'],
  newBest:   ['New best','Новий рекорд'],
  newTop:    ['Heaviest set yet: {set}','Найважчий сет: {set}'],
  newReps:   {en:{one:'Heaviest for {n} rep: {w} kg',other:'Heaviest for {n} reps: {w} kg'},
              uk:{one:'Найбільша вага на {n} повтор: {w} кг',few:'Найбільша вага на {n} повтори: {w} кг',many:'Найбільша вага на {n} повторів: {w} кг',other:'Найбільша вага на {n} повтору: {w} кг'}},
});
