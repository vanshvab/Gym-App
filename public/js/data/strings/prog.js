/* OVERHUMAN — strings: the progress tab
   English first, Ukrainian beside it (core/lang.js). */
strings('prog',{
  e1rm:     ['1RM', '1ПМ'],
  e1rmLine: {en:{one:'{kg} kg · {n} session',other:'{kg} kg · {n} sessions'},
             uk:{one:'{kg} кг · {n} сесія',few:'{kg} кг · {n} сесії',many:'{kg} кг · {n} сесій',other:'{kg} кг · {n} сесії'}},
  /* a movement the rule cannot read yet: the sessions it counts, in the rule's own window */
  fewCount: ['{kg} kg · {n} of {need} sessions in 8 weeks','{kg} кг · {n} із {need} сесій за 8 тижнів'],
  fewOld:   ['{kg} kg · last trained {date}, over 6 weeks ago','{kg} кг · остання {date}, понад 6 тижнів тому'],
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
  advOver:  ['Near the ceiling. Do not add: hold or cut back.','Біля стелі. Не додавай, тримай або знижуй.'],
  advAbove: ['Over MRV by {n} — cut back, recovery cannot keep up.','Понад MRV на {n} — зріж, відновлення не встигає.'],
});
