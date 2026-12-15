/* OVERHUMAN — the words of a comparison (domain/compare.js, cmpSay). English
   first, Ukrainian beside it (core/lang.js). Every line names what it is
   compared with: an average of several finished weeks or months, or the same
   days of them (Ivan, 15 Dec: «ок» to the one rule for every comparison). */
strings('cmp',{
  soFar:     ['so far','поки що'],
  soFarV:    ['{v} so far','{v} поки що'],
  avgW:      ['{v} a week on average','У середньому {v} на тиждень'],
  avgM:      ['{v} a month on average','У середньому {v} на місяць'],
  vsW:       {en:{one:'{d} vs the {n} week before',other:'{d} vs the average of the {n} weeks before'},
              uk:{one:'{d} проти середнього за {n} попередній тиждень',few:'{d} проти середнього за {n} попередні тижні',many:'{d} проти середнього за {n} попередніх тижнів'}},
  vsM:       {en:{one:'{d} vs the {n} month before',other:'{d} vs the average of the {n} months before'},
              uk:{one:'{d} проти середнього за {n} попередній місяць',few:'{d} проти середнього за {n} попередні місяці',many:'{d} проти середнього за {n} попередніх місяців'}},
  sameW:     {en:{one:'About the same as the {n} week before',other:'About the same as the average of the {n} weeks before'},
              uk:{one:'Приблизно як за {n} попередній тиждень',few:'Приблизно як у середньому за {n} попередні тижні',many:'Приблизно як у середньому за {n} попередніх тижнів'}},
  sameM:     {en:{one:'About the same as the {n} month before',other:'About the same as the average of the {n} months before'},
              uk:{one:'Приблизно як за {n} попередній місяць',few:'Приблизно як у середньому за {n} попередні місяці',many:'Приблизно як у середньому за {n} попередніх місяців'}},
  daysW:     {en:{one:'{d} vs the same days of the {n} week before',other:'{d} vs the same days of the {n} weeks before'},
              uk:{one:'{d} проти тих самих днів {n} попереднього тижня',few:'{d} проти тих самих днів {n} попередніх тижнів',many:'{d} проти тих самих днів {n} попередніх тижнів'}},
  daysM:     {en:{one:'{d} vs the same days of the {n} month before',other:'{d} vs the same days of the {n} months before'},
              uk:{one:'{d} проти тих самих днів {n} попереднього місяця',few:'{d} проти тих самих днів {n} попередніх місяців',many:'{d} проти тих самих днів {n} попередніх місяців'}},
  daysSameW: {en:{one:'About the same as the same days of the {n} week before',other:'About the same as the same days of the {n} weeks before'},
              uk:{one:'Приблизно як у ті самі дні {n} попереднього тижня',few:'Приблизно як у ті самі дні {n} попередніх тижнів',many:'Приблизно як у ті самі дні {n} попередніх тижнів'}},
  daysSameM: {en:{one:'About the same as the same days of the {n} month before',other:'About the same as the same days of the {n} months before'},
              uk:{one:'Приблизно як у ті самі дні {n} попереднього місяця',few:'Приблизно як у ті самі дні {n} попередніх місяців',many:'Приблизно як у ті самі дні {n} попередніх місяців'}}
});
