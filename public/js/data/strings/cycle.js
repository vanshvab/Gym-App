/* OVERHUMAN — strings: the cycle (ui/screen-cycle.js) and where the cycle
   shows up elsewhere (Today strip, weight chart, tape check-in, weekly report).
   English first, Ukrainian beside it (core/lang.js). */
strings('cycle',{
  title:      ['Cycle','Цикл'],
  day:        ['Day {n}','День {n}'],
  inRange:    {en:{one:'Next period in {a}–{n} day',other:'Next period in {a}–{n} days'},
               uk:{one:'Наступні місячні через {a}–{n} день',few:'Наступні місячні через {a}–{n} дні',many:'Наступні місячні через {a}–{n} днів',other:'Наступні місячні через {a}–{n} дня'}},
  inUpTo:     {en:{one:'Next period within {n} day',other:'Next period within {n} days'},
               uk:{one:'Наступні місячні протягом {n} дня',few:'Наступні місячні протягом {n} днів',many:'Наступні місячні протягом {n} днів',other:'Наступні місячні протягом {n} дня'}},
  dueToday:   ['Period expected about today','Місячні очікуються приблизно сьогодні'],
  late:       {en:{one:'{n} day past the forecast',other:'{n} days past the forecast'},
               uk:{one:'{n} день після прогнозу',few:'{n} дні після прогнозу',many:'{n} днів після прогнозу',other:'{n} дня після прогнозу'}},
  onPeriod:   ['Period','Місячні'],
  tapeWater:  ['Measured in the days around a period: water can add to the waist and hips.','Виміряно в дні навколо місячних: вода може додати до талії й стегон.'],
  weekWater:  {en:{one:'{n} day of this week was just before or at the start of a period: water can lift the scale, so the weight is read with care.',other:'{n} days of this week were just before or at the start of a period: water can lift the scale, so the weight is read with care.'},
               uk:{one:'{n} день цього тижня припадає на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.',few:'{n} дні цього тижня припадають на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.',many:'{n} днів цього тижня припадають на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.',other:'{n} дня цього тижня припадають на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.'}}
});
