/* OVERHUMAN — strings: the profile screen (ui/screen-profile.js).
   English first, Ukrainian beside it (core/lang.js). */
strings('profile',{
  since: ['Member since {date}', 'З нами з {date}'],
  /* More · «Needs you»: one row per part of the More tab's number (ui/screen-profile.js meNeeds). */
  needs: ['Needs you', 'Чекає на тебе'],
  msDue: ['Measurements due', 'Час замірів'],
  msSub: ['Tape and three photos · due today', 'Сантиметр і три фото · сьогодні'],
  req:   ['Friend requests', 'Запити в друзі'],
  msg:   ['New messages', 'Нові повідомлення'],
  inv:   ['Workout invites', 'Запрошення на тренування'],
  /* what VoiceOver says for the row: the label with its count, in the plural it takes */
  reqN:  {en:{one:'{n} friend request',other:'{n} friend requests'},uk:{one:'{n} запит у друзі',few:'{n} запити в друзі',many:'{n} запитів у друзі',other:'{n} запиту в друзі'}},
  msgN:  {en:{one:'{n} new message',other:'{n} new messages'},uk:{one:'{n} нове повідомлення',few:'{n} нові повідомлення',many:'{n} нових повідомлень',other:'{n} нового повідомлення'}},
  invN:  {en:{one:'{n} workout invite',other:'{n} workout invites'},uk:{one:'{n} запрошення на тренування',few:'{n} запрошення на тренування',many:'{n} запрошень на тренування',other:'{n} запрошення на тренування'}}
});
