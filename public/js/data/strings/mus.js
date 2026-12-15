/* OVERHUMAN — strings: muscle names, mus.name.<key> (domain/muscles.js MUS)
   English first, Ukrainian beside it. Read through mnIn(k) wherever a muscle
   is named in text that does not pass through tr() — the analysis, a push.
   strings.test checks every MUS key has its name and no name outlives its key. */
strings('mus',{
  'name.chest':    ['Chest', 'Груди'],
  'name.back':     ['Back', 'Спина'],
  'name.traps':    ['Traps', 'Трапеції'],
  'name.neck':     ['Neck', 'Шия'],
  'name.neckflex': ['Neck, front', 'Шия спереду'],
  'name.sdelt':    ['Side delts', 'Середні дельти'],
  'name.rdelt':    ['Rear delts', 'Задні дельти'],
  'name.fdelt':    ['Front delts', 'Передні дельти'],
  'name.biceps':   ['Biceps', 'Біцепс'],
  'name.triceps':  ['Triceps', 'Трицепс'],
  'name.forearm':  ['Forearms', 'Передпліччя'],
  'name.quads':    ['Quads', 'Квадрицепс'],
  'name.hams':     ['Hamstrings', 'Біцепс стегна'],
  'name.glutes':   ['Glutes', 'Сідничні'],
  'name.abduct':   ['Abductors', 'Відвідні'],
  'name.adduct':   ['Adductors', 'Привідні'],
  'name.calves':   ['Calves', 'Литки'],
  'name.tibialis': ['Tibialis', 'Гомілка спереду'],
  'name.abs':      ['Abs', 'Прес'],
  'name.obliques': ['Obliques', 'Косі'],
  'name.erectors': ['Spinal erectors', 'Розгиначі спини'],
  'name.cuff':     ['Rotator cuff', 'Ротатори плеча'],

  /* The groups of MUS_GROUPS (domain/muscles.js), for the axes of the
     distribution radar and anywhere else a group is named in text. A group
     has no landmarks of its own — nothing is ever summed across one. */
  'group.chest':     ['Chest', 'Груди'],
  'group.back':      ['Back', 'Спина'],
  'group.shoulders': ['Shoulders', 'Плечі'],
  'group.arms':      ['Arms', 'Руки'],
  'group.legs':      ['Legs', 'Ноги'],
  'group.core':      ['Core', 'Кор'],
  'group.neck':      ['Neck', 'Шия'],
});
