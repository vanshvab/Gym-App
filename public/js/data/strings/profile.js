/* OVERHUMAN — strings: the profile screen (ui/screen-profile.js).
   English first, Ukrainian beside it (core/lang.js). */
strings('profile',{
  since: ['Member since {date}', 'З нами з {date}'],
  /* Settings and its sections are screens of their own (Ivan, 20 Dec): their titles */
  settings: ['Settings', 'Налаштування'],
  app: ['Theme, language, units', 'Тема, мова, одиниці'],
  notif: ['Notifications', 'Сповіщення'],
  id: ['Profile', 'Профіль'],
  /* Theme, language, units: the units row */
  units: ['Units', 'Одиниці'],
  kg: ['kg', 'кг'],
  lbLater: ['pounds — later', 'фунти — пізніше'],
  /* Profile: sex, not set yet — a row that opens a short choice (variant C, Ivan 20 Dec) */
  sex: ['Sex', 'Стать'],
  sexNone: ['Not set', 'Не вказано'],
  male: ['Male', 'Чоловік'],
  female: ['Female', 'Жінка'],
  /* More · «Needs you»: one row per part of the More tab's number (ui/screen-profile.js meNeeds). */
  needs: ['Needs you', 'Чекає на тебе'],
  req:   ['Friend requests', 'Запити в друзі'],
  msg:   ['New messages', 'Нові повідомлення'],
  inv:   ['Workout invites', 'Запрошення на тренування'],
  learn: ['Proposed limits', 'Запропоновані межі'],
  /* what VoiceOver says for the row: the label with its count, in the plural it takes */
  reqN:  {en:{one:'{n} friend request',other:'{n} friend requests'},uk:{one:'{n} запит у друзі',few:'{n} запити в друзі',many:'{n} запитів у друзі',other:'{n} запиту в друзі'}},
  msgN:  {en:{one:'{n} new message',other:'{n} new messages'},uk:{one:'{n} нове повідомлення',few:'{n} нові повідомлення',many:'{n} нових повідомлень',other:'{n} нового повідомлення'}},
  invN:  {en:{one:'{n} workout invite',other:'{n} workout invites'},uk:{one:'{n} запрошення на тренування',few:'{n} запрошення на тренування',many:'{n} запрошень на тренування',other:'{n} запрошення на тренування'}}
});
