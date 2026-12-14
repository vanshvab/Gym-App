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
               uk:{one:'{n} день цього тижня припадає на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.',few:'{n} дні цього тижня припадають на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.',many:'{n} днів цього тижня припадають на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.',other:'{n} дня цього тижня припадають на дні перед місячними або на їх початок: вода може підняти вагу, тож її читаємо обережно.'}},
  /* the record sheet: sleep, three answers that must read as three */
  sleepBad:   ['Bad','Погано'],
  sleepOk:    ['OK','Нормально'],
  sleepGood:  ['Good','Добре'],
  /* the card in Health / Strategy */
  stripNote:  ['Filled cells are days with bleeding logged.','Залито — дні, коли записано кровотечу.'],
  lenLater:   ['The length appears after two first days','Довжина зʼявиться після двох перших днів'],
  /* the window sentence states the numbers the engine uses: loopWindow() and DIET.LOOP.window */
  windowOn:   {en:{one:'The expenditure window takes the length of your last cycle: {n} day instead of {base}. Otherwise the cycle’s water reads as fat.',other:'The expenditure window takes the length of your last cycle: {n} days instead of {base}. Otherwise the cycle’s water reads as fat.'},
               uk:{one:'Вікно виміру витрат береться за довжиною останнього циклу: {n} день, а не {base}. Інакше вода циклу читається як жир.',few:'Вікно виміру витрат береться за довжиною останнього циклу: {n} дні, а не {base}. Інакше вода циклу читається як жир.',many:'Вікно виміру витрат береться за довжиною останнього циклу: {n} днів, а не {base}. Інакше вода циклу читається як жир.',other:'Вікно виміру витрат береться за довжиною останнього циклу: {n} дня, а не {base}. Інакше вода циклу читається як жир.'}},
  windowOff:  {en:{one:'Once two first days {min}–{max} days apart are logged, the expenditure window takes the cycle’s length instead of {n} day. Otherwise the cycle’s water reads as fat.',other:'Once two first days {min}–{max} days apart are logged, the expenditure window takes the cycle’s length instead of {n} days. Otherwise the cycle’s water reads as fat.'},
               uk:{one:'Коли буде записано два перші дні з проміжком {min}–{max} днів, вікно виміру витрат візьме довжину циклу замість {n} дня. Інакше вода циклу читається як жир.',few:'Коли буде записано два перші дні з проміжком {min}–{max} днів, вікно виміру витрат візьме довжину циклу замість {n} днів. Інакше вода циклу читається як жир.',many:'Коли буде записано два перші дні з проміжком {min}–{max} днів, вікно виміру витрат візьме довжину циклу замість {n} днів. Інакше вода циклу читається як жир.',other:'Коли буде записано два перші дні з проміжком {min}–{max} днів, вікно виміру витрат візьме довжину циклу замість {n} дня. Інакше вода циклу читається як жир.'}},
  /* a history whose last first day is too old to count from: say what is known, never "nothing logged yet" */
  staleHead:  ['Last period {range}','Останні місячні {range}'],
  staleGap:   {en:{one:'Nothing logged for {n} day',other:'Nothing logged for {n} days'},
               uk:{one:'{n} день без записів',few:'{n} дні без записів',many:'{n} днів без записів',other:'{n} дня без записів'}},
  staleCard:  {en:{one:'Last period {range}; nothing logged for {n} day',other:'Last period {range}; nothing logged for {n} days'},
               uk:{one:'Останні місячні {range}; {n} день без записів',few:'Останні місячні {range}; {n} дні без записів',many:'Останні місячні {range}; {n} днів без записів',other:'Останні місячні {range}; {n} дня без записів'}},
  /* the period list: a past period with no logged end shows the cycle that followed it */
  cycleLen:   {en:{one:'{n}-day cycle',other:'{n}-day cycle'},
               uk:{one:'цикл {n} день',few:'цикл {n} дні',many:'цикл {n} днів',other:'цикл {n} дня'}},
  /* Settings: where the calendar is, in the design that is on */
  setWindow:  ['This sets the window used to measure expenditure.','Від цього залежить вікно, за яким рахуються витрати.'],
  whereNew:   ['The cycle calendar is in {tab}, under Cycle.','Календар циклу — у вкладці «{tab}», блок «Цикл».'],
  whereOld:   ['The cycle calendar is a tile in Strategy.','Календар циклу — плитка в «Стратегії».']
});
