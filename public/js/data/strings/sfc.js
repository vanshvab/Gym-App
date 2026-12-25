/* OVERHUMAN — my strength (ui/screen-strength.js). English first, Ukrainian beside it (core/lang.js).
   Only what the sessions show; never a promise and never a day for a goal. */
const SFC_PL=(en1,enN,u1,u2,u5)=>({en:{one:en1,other:enN},uk:{one:u1,few:u2,many:u5,other:u2}});
strings('sfc',{
  title:    ['My strength','Моя сила'],
  openSub:  ['Maximum, pace and next goal','Максимум, темп і наступна ціль'],
  lift:     ['Lift','Вправа'],
  more:     ['More','Ще'],
  openEx:   ['Open the exercise','Відкрити вправу'],
  kg:       ['kg','кг'],
  kgv:      ['{v} kg','{v} кг'],
  repsKg:   ['{n} × {v} kg','{n} × {v} кг'],

  /* the head: today, and how it moves */
  nowT:     ['Now, for one rep','Зараз, на один раз'],
  now:      ['now {v} kg','зараз {v} кг'],
  pace:     ['{v} kg in a month','{v} кг за місяць'],
  month:    ['in a month','за місяць'],
  needN:    SFC_PL('{n} more session to see the pace','{n} more sessions to see the pace','Ще {n} тренування, щоб побачити темп','Ще {n} тренування, щоб побачити темп','Ще {n} тренувань, щоб побачити темп'),
  weeksN:   SFC_PL('{n} more week to see the pace','{n} more weeks to see the pace','Ще {n} тиждень, щоб побачити темп','Ще {n} тижні, щоб побачити темп','Ще {n} тижнів, щоб побачити темп'),
  repsT:    ['Long sets only','Лише довгі підходи'],

  /* no clear rise: what is seen */
  flatT:    ['No clear change','Чіткої зміни немає'],
  flat:     ['Sessions differ from one another, and next to that the change is too small to call it a rise or a drop.',
             'Тренування різняться між собою, і на цьому тлі зміна замала, щоб назвати її ростом чи спадом.'],
  downT:    ['Lower than before','Нижче, ніж раніше'],
  down:     ['The latest sessions average {a} kg, before that it was {b} kg. Easier weeks and the first days after a break are not counted.',
             'Останні тренування в середньому {a} кг, до того було {b} кг. Легші тижні й перші дні після перерви не враховано.'],
  downL:    ['The line on the chart goes down. Easier weeks and the first days after a break are not counted.',
             'Лінія на графіку йде вниз. Легші тижні й перші дні після перерви не враховано.'],
  hurtT:    ['A sore spot is marked','Є позначка про біль'],
  hurt:     ['This lift loads the marked place: {area}. There is no goal here while the mark is on.',
             'Ця вправа навантажує місце з позначкою: {area}. Поки позначка стоїть, цілі тут немає.'],
  mendT:    ['Coming back after a sore spot','Повернення після болю'],
  mend:     ['The mark came off lately and the weights are still on their way back to usual, so there is no goal here yet.',
             'Позначку знято нещодавно, і ваги ще повертаються до звичних, тож цілі тут поки немає.'],
  backT:    ['After a break','Після перерви'],
  back:     ['The first days after a break say little about strength. They are not counted.',
             'Перші дні після перерви мало кажуть про силу. Їх не враховано.'],
  lateT:    ['Not trained lately','Давно не було'],
  late:     ['The last session that counts here was {date}. It does not show what has changed since.',
             'Останнє тренування, яке тут враховано: {date}. Що змінилося відтоді, з нього не видно.'],
  few:      ['The pace takes 6 sessions over at least 6 weeks, with sets of 10 reps or fewer. Easier weeks and the first days after a break are not counted.',
             'Темп видно за 6 тренуваннями щонайменше за 6 тижнів, з підходами до 10 повторень. Легші тижні й перші дні після перерви не враховано.'],
  reps:     ['A one-rep maximum is estimated from sets of 10 reps or fewer. The recent ones were longer.',
             'Максимум на один раз оцінюють за підходами до 10 повторень. Останні були довші.'],

  /* three figures */
  inWeeks:  SFC_PL('In {n} week','In {n} weeks','За {n} тиждень','За {n} тижні','За {n} тижнів'),
  onChart:  ['on the chart','на графіку'],
  week:     ['A week','На тиждень'],
  setsN:    SFC_PL('{n} set','{n} sets','{n} підхід','{n} підходи','{n} підходів'),
  was:      ['was {n}','було {n}'],
  goal:     ['Goal','Ціль'],
  toGo:     ['{v} kg to go','ще {v} кг'],

  /* the chart */
  chart:    ['One-rep maximum','Максимум на один раз'],
  dots:     ['sessions','тренування'],
  goalL:    ['goal','ціль'],
  aria:     ['One-rep maximum by session, kg: from {a} to {b}.','Максимум на один раз за тренуваннями, кг: від {a} до {b}.'],
  ariaGoal: ['The next goal is {g} kg.','Наступна ціль: {g} кг.'],

  steps:    ['Steps to the goal','Кроки до цілі'],
  stepsSub: ['A set of three at this weight means about the same one-rep maximum.','Підхід на три з такою вагою означає приблизно той самий максимум.'],

  basis:    ['Where these numbers come from','Звідки ці цифри'],
  sess:     ['Sessions counted','Враховано тренувань'],
  best:     ['Best set','Найкращий підхід'],

  others:   ['Other lifts','Інші вправи'],
  inN:      SFC_PL('{n} more session','{n} more sessions','ще {n} тренування','ще {n} тренування','ще {n} тренувань'),
  inW:      SFC_PL('{n} more week','{n} more weeks','ще {n} тиждень','ще {n} тижні','ще {n} тижнів'),
  s_flat:   ['no clear change','без чіткої зміни'],
  s_down:   ['lower than before','нижче, ніж раніше'],
  s_late:   ['not trained lately','давно не було'],
  s_back:   ['after a break','після перерви'],
  s_hurt:   ['a sore spot','позначка про біль'],
  s_mend:   ['after a sore spot','після болю'],
  s_reps:   ['long sets only','лише довгі підходи'],

  noneT:    ['Nothing to show yet','Поки нема що показати'],
  none:     ['After the first session, compound lifts with weight stand here, such as a squat, a bench press or a row: the one-rep maximum, the pace and the next goal.',
             'Після першого тренування тут стоятимуть багатосуглобові вправи з вагою, як-от присідання, жим лежачи чи тяга: максимум на один раз, темп і наступна ціль.'],

  infoT:    ['How it is counted','Як це пораховано'],
  info1:    ['The one-rep maximum is estimated from your working sets of 10 reps or fewer: 3 × 140 kg means about 154 kg. It is not a call to try that weight.',
             'Максимум на один раз оцінено за робочими підходами до 10 повторень: 3 × 140 кг означає приблизно 154 кг. Це не заклик пробувати таку вагу.'],
  info2:    ['The line runs through the sessions of the last 16 weeks. The pace is how far it moved in the last 30 days. Easier weeks, the first days after a break and lighter days are left out.',
             'Лінія йде через тренування за останні 16 тижнів. Темп показує, на скільки вона змінилася за останні 30 днів. Легші тижні, перші дні після перерви й легші тренування не враховано.'],
  info3:    ['Sets a week are your working sets of this lift: the average of the last 4 weeks beside the 4 weeks before.',
             'Підходи на тиждень: це робочі підходи цієї вправи, у середньому за останні 4 тижні, а поруч за 4 тижні до них.'],
  info4:    ['The goal is the next round weight, at least 5% above today’s maximum. It is a mark to aim at. The app does not say when it will come.',
             'Ціль: це наступна кругла вага, щонайменше на 5% вища за теперішній максимум. Це орієнтир. Коли її буде досягнуто, застосунок не передбачає.']
});
