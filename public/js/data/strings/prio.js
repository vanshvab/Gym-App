/* OVERHUMAN — strings: priority muscles of a plan (ui/plan-prio-screen.js,
   domain/plan-prio.js). English first, Ukrainian beside it. */
strings('prio',{
  title:     ['Priority muscles', 'Пріоритетні м’язи'],
  none:      ['None', 'Немає'],
  lead:      ['Pick up to three. The rest keep their shape on fewer sets.', 'Обери до трьох. Решта тримає форму меншою кількістю сетів.'],
  all:       ['Muscles', 'М’язи'],
  grow:      ['Growing', 'Ростуть'],
  hold:      ['Holding', 'Тримають форму'],
  zero:      ['No direct sets', 'Без прямих сетів'],
  perWeek:   ['sets a week', 'сетів на тиждень'],
  total:     {en:{one:'{n} day a week. Sets in all: {a} → {b}.', other:'{n} days a week. Sets in all: {a} → {b}.'},
              uk:{one:'{n} день на тиждень. Сетів разом: {a} → {b}.', few:'{n} дні на тиждень. Сетів разом: {a} → {b}.',
                  many:'{n} днів на тиждень. Сетів разом: {a} → {b}.', other:'{n} дня на тиждень. Сетів разом: {a} → {b}.'}},
  totalNow:  {en:{one:'{n} day a week. Sets in all: {a}.', other:'{n} days a week. Sets in all: {a}.'},
              uk:{one:'{n} день на тиждень. Сетів разом: {a}.', few:'{n} дні на тиждень. Сетів разом: {a}.',
                  many:'{n} днів на тиждень. Сетів разом: {a}.', other:'{n} дня на тиждень. Сетів разом: {a}.'}},
  /* a day of the plan takes more minutes (domain/session-time.js) */
  longer:    ['Some workouts get longer, by up to about {n} min.', 'Деякі тренування стануть довшими, щонайбільше приблизно на {n} хв.'],
  /* the volume advice of a held muscle: the charts, the zones, the radar */
  advHeld:   ['Holding while your priority muscles grow. No need to add sets.', 'Тримає форму, поки ростуть пріоритетні м’язи. Додавати сети не треба.'],
  /* the weekly report: next week's sets for a held muscle under its maintenance */
  weekHold:  ['Sets a week · this week {v}, maintenance {n}', 'Сетів на тиждень · цього тижня {v}, підтримка {n}'],
  /* why a muscle cannot join the ones already ticked */
  whyMax:    ['Three is the most. Untick one to pick another.', 'Не більше трьох. Зніми одну позначку, щоб обрати інший.'],
  whyDays:   {en:{one:'Does not fit {n} day a week', other:'Does not fit {n} days a week'},
              uk:{one:'Не вміститься в {n} день на тиждень', few:'Не вміститься в {n} дні на тиждень',
                  many:'Не вміститься в {n} днів на тиждень', other:'Не вміститься в {n} дня на тиждень'}},
  whyGym:    ['No exercise for it in your gym', 'У твоєму залі немає вправи для цього м’яза'],
  apply:     ['Change the plan', 'Змінити план'],
  done:      ['Plan changed', 'План змінено'],
  doneSub:   ['Growing: {names}', 'Ростуть: {names}'],
  doneNone:  ['No priority muscles now', 'Пріоритетних м’язів більше немає'],
  undone:    ['The plan is back as it was', 'План знову такий, як до змін'],
  undoLate:  ['The plan was edited after that, so it stays as it is', 'Після цього план уже змінено, тож він лишається як є'],
  offT:      ['Priority muscles are off', 'Пріоритетні м’язи вимкнено'],
  /* the finish screen: why a set was not added to a muscle that is held */
  fbHeld:    ['held while other muscles are the priority', 'тримає форму, поки в пріоритеті інші м’язи'],
});
