/* OVERHUMAN — a season with several starts (ui/screen-season.js, domain/season.js). English first, Ukrainian beside it
   (core/lang.js). */
strings('season',{
  title:     ['Season','Сезон'],
  row:       ['Season','Сезон'],
  span:      ['{a} – {b}','{a} – {b}'],
  rowN:      {en:{one:'{n} start',other:'{n} starts'},uk:{one:'{n} старт',few:'{n} старти',many:'{n} стартів',other:'{n} старту'}},
  starts:    ['Starts','Старти'],
  none:      ['Only the plan\'s own start so far. Add the others: each one changes the days around it.','Поки тільки старт плану. Додай інші: кожен змінює дні навколо себе.'],
  add:       ['Add a start','Додати старт'],
  addT:      ['A start','Старт'],
  km:        ['Distance, km','Дистанція, км'],
  name:      ['Name (if you like)','Назва (за бажанням)'],
  date:      ['Date','Дата'],
  how:       ['How you run it','Як біжиш'],
  how_bike:  ['How you ride it','Як їдеш'],
  bad:       ['A distance up to {km} km and a day after today.','Дистанція до {km} км і день після сьогодні.'],
  addedSub:  ['The plan can count the coming weeks around it.','План може перерахувати наступні тижні з ним.'],
  recount:   ['Count again','Перерахувати'],
  saved:     ['Saved','Збережено'],

  /* how a start is run */
  main:      ['Main','Головний'],
  second:    ['For a result','На результат'],
  train:     ['As a workout','Як тренування'],
  mainS:     ['The whole plan leads to it: the build, the peak and the taper.','Увесь план веде до нього: набір, пік і підведення.'],
  secondS:   ['Raced hard: a few easier days before it, calm days after.','На повну: кілька легших днів перед ним, спокійні дні після.'],
  trainS:    ['A hard workout with a number on: one or two easier days before.','Важке тренування з номером: один-два легші дні перед ним.'],
  pickT:     ['How you run this start','Як біжиш цей старт'],
  pickT_bike:['How you ride this start','Як їдеш цей старт'],
  asTrain:   ['For a result, taken as a workout','На результат, але як тренування'],
  planOwn:   ['The start of your plan','Старт твого плану'],

  /* what the plan does around it */
  before:    {en:{one:'{n} easier day before',other:'{n} easier days before'},uk:{one:'{n} легший день перед',few:'{n} легші дні перед',many:'{n} легших днів перед',other:'{n} легшого дня перед'}},
  taper:     {en:{one:'A taper of {n} week',other:'A taper of {n} weeks'},uk:{one:'Підведення {n} тиждень',few:'Підведення {n} тижні',many:'Підведення {n} тижнів',other:'Підведення {n} тижня'}},
  rest:      {en:{one:'{n} day off after',other:'{n} days off after'},uk:{one:'{n} день відпочинку після',few:'{n} дні відпочинку після',many:'{n} днів відпочинку після',other:'{n} дня відпочинку після'}},
  calm:      {en:{one:'{n} calm day',other:'{n} calm days'},uk:{one:'{n} спокійний день',few:'{n} спокійні дні',many:'{n} спокійних днів',other:'{n} спокійного дня'}},
  onDay:     ['{date} · {how}','{date} · {how}'],

  /* what the season says */
  nearT:     ['As a workout','Як тренування'],
  near:      ['{date} is {n} days before the main start: too close to race it hard. The plan treats it as a workout.','{date} — за {n} днів до головного старту: занадто близько, щоб іти на повну. План бере його як тренування.'],
  easyT:     ['Easy only','Тільки легко'],
  easy:      ['{date} is in the last week before the main start: take it easy, or leave it out.','{date} — останній тиждень перед головним стартом: легко або пропусти.'],
  oneT:      ['One peak for both','Один пік на обидва'],
  one:       ['{n} days between the two main starts: the form of the first carries the second. Easy days between them, no new build.','{n} днів між двома головними стартами: форма першого несе й другий. Між ними легкі дні, без нового набору.'],
  nearMainT: ['Too soon for a second peak','Зарано для другого піку'],
  nearMain:  ['{n} weeks after the main start before it: after the days of rest there is no room for a new build. Make this one a start for a result instead.','{n} тижнів після попереднього головного старту: після відпочинку не лишається часу на новий набір. Краще зроби цей старт на результат.'],
  makeSecond:['Make it for a result','Зробити на результат'],
  shortT:    ['A shorter build','Коротший набір'],
  short:     ['{b} is {n} weeks after the main start before it: {calm} calm days, then a shorter build and taper. Two full peaks need 12 weeks.','{b}: {n} тижнів після попереднього головного старту. Спершу {calm} спокійних днів, потім коротший набір і підведення. Двом повним пікам треба 12 тижнів.'],
  fullT:     ['Room for a full build','Час на повний набір'],
  full:      ['{b} is {n} weeks after the main start before it: {calm} calm days, then a whole new build.','{b}: {n} тижнів після попереднього головного старту. Спершу {calm} спокійних днів, потім цілий новий набір.'],
  nextGo:    ['Plan to the next start','План до наступного старту'],
  nextWait:  ['The plan to it is counted after {date}, from what you have really done by then.','План до нього складеться після {date} з того, що вже буде зроблено.'],

  /* the plan asks */
  askT:      ['A start in your plan','Старт у твоєму плані'],
  ask:       ['{what} on {date}, {how}. The coming weeks can be counted around it: easier days before, calm days after.','{what} {date}, {how}. Наступні тижні можна перерахувати з ним: легші дні перед, спокійні після.'],
  askGone:   ['The start on {date} is off the calendar. The coming weeks can be counted without it.','Старт {date} прибрано з календаря. Наступні тижні можна перерахувати без нього.'],

  /* the picture */
  aria:      ['The season from {a} to {b}: {n} starts, the weeks of the plan as bars','Сезон від {a} до {b}: стартів {n}, тижні плану стовпчиками'],
  lgPlan:    ['plan','план'],
  lgRest:    ['recovery','відновлення'],
  lgNext:    ['next build','наступний набір'],
  lgMain:    ['main','головний'],
  lgOther:   ['others','інші'],

  howT:      ['How the season works','Як працює сезон'],
  how1:      ['One start is the main one: the plan builds up to it and tapers for two or three weeks before it.','Один старт головний: план набирає до нього й підводить за два-три тижні.'],
  how2:      ['For a result: up to 5 days without fast work before it, then days of rest and calm. A half marathon: 1 day off and 7 calm days.','На результат: до 5 днів без швидкої роботи перед ним, потім відпочинок і спокійні дні. Півмарафон: 1 день відпочинку й 7 спокійних.'],
  how3:      ['As a workout: it counts as that week\'s fast workout, with a day or two easier before it.','Як тренування: це швидке тренування того тижня, з одним-двома легшими днями перед ним.'],
  how4:      ['A start closer than 4 weeks to a main marathon, or 2 weeks to a shorter one, counts as a workout. Two full peaks need 12 weeks between them.','Старт ближче ніж за 4 тижні до головного марафону чи за 2 до коротшого стає тренуванням. Двом повним пікам треба 12 тижнів.']
});
