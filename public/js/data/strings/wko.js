/* OVERHUMAN — one week of one person: what a plan says about the other sports, the week's Load, a cut, the gym program
   and a long illness (domain/one-week.js, ui/week-ask.js). English first, Ukrainian beside it (core/lang.js). */
strings('wko',{
  /* two long or hard ones on one day */
  clashT:    ['Two demanding workouts on one day','Два вимогливі тренування в один день'],
  clashLong: ['{day} has the longest workout of this plan and a long or hard one in {sport}.','{day}: найдовше тренування цього плану і довге або важке з іншого виду спорту — {sport}.'],
  clashHard: ['{day} has a hard workout of this plan and a long or hard one in {sport}.','{day}: важке тренування цього плану і довге або важке з іншого виду спорту — {sport}.'],
  raceT:     ['A start in another sport','Старт в іншому виді спорту'],
  clashRace: ['Your start in {sport} is on {day}. This plan has a long or hard workout on that day or the day before.','Твій старт ({sport}) — {day}. У цьому плані на цей день або напередодні стоїть довге чи важке тренування.'],
  raceOther: ['Your {plan} plan has a long or hard workout on {day}, the day of this start, or the day before.','Твій план ({plan}) має довге чи важке тренування на день цього старту ({day}) або напередодні.'],
  clashGo:   ['The coming weeks can be counted again with them on different days. The size of a week stays.','Наступні тижні можна порахувати заново, щоб вони стояли в різні дні. Обсяг тижня не зміниться.'],
  clashAdd:  ['That takes one more day in the plan: {day}.','Для цього плану потрібен ще один день: {day}.'],
  clashFree: ['The day you chose for the longest workout would change.','Твій день для найдовшого тренування зміниться.'],
  clashNo:   ['The days you chose leave no other place. You can choose other days for the plan.','Серед обраних днів іншого місця немає. Можна обрати для плану інші дні.'],
  apart:     ['Move apart','Розвести'],
  days:      ['Choose days','Обрати дні'],
  keep:      ['Keep as planned','Лишити за планом'],
  done:      ['The plan is counted again','План перераховано'],
  /* the week's Load in all sports */
  totalT:    ['A big week in all sports','Великий тиждень у всіх видах спорту'],
  total:     ['This week adds up to a Load of {plan}. Your usual week is {usual}.','Цей тиждень разом дає навантаження {plan}. Твій звичний тиждень — {usual}.'],
  totalOut:  {en:{one:'Without {n} easy workout it is {after}.',other:'Without {n} easy workouts it is {after}.'},uk:{one:'Без {n} легкого тренування буде {after}.',few:'Без {n} легких тренувань буде {after}.',many:'Без {n} легких тренувань буде {after}.',other:'Без {n} легких тренувань буде {after}.'}},
  out:       ['Leave them out','Пропустити їх'],
  outDone:   ['Left out of this week','Прибрано з цього тижня'],
  /* a hard cut */
  cutT:      ['A fast cut and a big plan','Швидка сушка і великий план'],
  cutRate:   ['You are losing about {pct}% of your weight a week, which leaves little to recover with.','Ти втрачаєш близько {pct}% ваги за тиждень, тож на відновлення лишається мало.'],
  cutFloor:  ['On average you have been eating about {n} kcal a day, under the {floor} kcal this app holds as the lowest for you. That leaves little to recover with.','У середньому ти їси близько {n} ккал на день — менше за {floor} ккал, найнижчу межу для тебе в цьому застосунку. На відновлення лишається мало.'],
  cutP:      ['The smaller plan asks less: its biggest week is {to} instead of {from}.','Менший план вимагає менше: найбільший тиждень {to} замість {from}.'],
  smaller:   ['Take the smaller plan','Взяти менший план'],
  /* the gym program changed */
  gymT:      ['Your leg days changed','Дні ніг змінилися'],
  gym:       {en:{one:'Legs in your strength program now fall on {days}. In the next two weeks {n} long or hard workout stands on a leg day or the day after.',other:'Legs in your strength program now fall on {days}. In the next two weeks {n} long or hard workouts stand on a leg day or the day after.'},
              uk:{one:'Ноги в силовій програмі тепер припадають на {days}. У найближчі два тижні {n} довге або важке тренування стоїть у день ніг чи наступного дня.',few:'Ноги в силовій програмі тепер припадають на {days}. У найближчі два тижні {n} довгі або важкі тренування стоять у день ніг чи наступного дня.',many:'Ноги в силовій програмі тепер припадають на {days}. У найближчі два тижні {n} довгих або важких тренувань стоять у день ніг чи наступного дня.',other:'Ноги в силовій програмі тепер припадають на {days}. У найближчі два тижні {n} довгих або важких тренувань стоять у день ніг чи наступного дня.'}},
  gymAfter:  ['Counted again, it is {after}.','Після перерахунку: {after}.'],
  /* signs of a tired day */
  sPulse:    ['Resting pulse {v}, usually {u}.','Пульс спокою {v}, зазвичай {u}.'],
  sLegs:     ['Yesterday was a hard day in another sport: {sport}.','Учора — важкий день в іншому виді спорту: {sport}.'],
  shortP:    ['A shorter one today: {km}. The plan goes on as it is.','Сьогодні коротше: {km}. План іде далі без змін.'],
  short:     ['Shorter today','Сьогодні коротше'],
  shortDone: ['Today is shorter','Сьогодні коротше'],
  /* an illness that lasts, and a break */
  illOpen:   ['Ill since {date}. The plan waits until you say you are better.','Хвороба з {date}. План чекає, доки не позначиш, що тобі краще.'],
  illLong:   {en:{one:'It has been {n} day. Are you still ill?',other:'It has been {n} days. Are you still ill?'},uk:{one:'Це вже {n} день. Хвороба ще триває?',few:'Це вже {n} дні. Хвороба ще триває?',many:'Це вже {n} днів. Хвороба ще триває?',other:'Це вже {n} дня. Хвороба ще триває?'}},
  xIllOpen:  ['An illness is marked since {date}. A plan can be made once you say you are better.','Хворобу позначено з {date}. План можна скласти, коли позначиш, що тобі краще.'],
  awayT:     ['Back after a break','Повернення після перерви'],
  away:      {en:{one:'No workout of this plan for {n} day. Nothing is caught up: the coming weeks can be counted again from where you are now.',other:'No workout of this plan for {n} days. Nothing is caught up: the coming weeks can be counted again from where you are now.'},
              uk:{one:'Жодного тренування цього плану вже {n} день. Пропущене не надолужується: наступні тижні можна порахувати заново з того, що є зараз.',few:'Жодного тренування цього плану вже {n} дні. Пропущене не надолужується: наступні тижні можна порахувати заново з того, що є зараз.',many:'Жодного тренування цього плану вже {n} днів. Пропущене не надолужується: наступні тижні можна порахувати заново з того, що є зараз.',other:'Жодного тренування цього плану вже {n} дня. Пропущене не надолужується: наступні тижні можна порахувати заново з того, що є зараз.'}},
  /* before a plan is made: where its longest stands */
  longAt:    ['Longest workout: {day}. {was} already holds the longest one of your other plan.','Найдовше тренування: {day}. {was} — там уже найдовше тренування іншого плану.'],
  longAtHard:['Longest workout: {day}. {was} already holds a hard workout of your other plan.','Найдовше тренування: {day}. {was} — там уже важке тренування іншого плану.'],
  longBoth:  ['Longest workout: {day}, the same day as in your other plan. Your choice.','Найдовше тренування: {day}, той самий день, що в іншому плані. Це твій вибір.'],
  longAdd:   ['Add {day} for it','Додати день: {day}'],
  longSame:  ['Both on one day: {day}','Обидва в один день: {day}'],
  longApart: ['Put them on different days','Розвести на різні дні'],
  /* a swap by hand */
  meets:     ['On {day} it meets a long or hard workout in {sport}.','{day}: збіг із довгим або важким тренуванням — {sport}.'],
  meetsNear: ['It lands beside a long or hard workout in {sport} on {day}.','Стає поряд із довгим або важким тренуванням ({sport}, {day}).'],
  meetsRace: ['{day} is the day of your start in {sport}, or the day before it.','{day} — день твого старту ({sport}) або день перед ним.'],
});
