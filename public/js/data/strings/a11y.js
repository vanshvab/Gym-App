/* OVERHUMAN — what VoiceOver reads for controls whose meaning is otherwise only
   visual: a field in a set row, a search box with only a placeholder, an icon.
   English first, Ukrainian beside it (core/lang.js). Checked by
   test/a11y-lint.test.js: a control with no name fails the push. */
strings('a11y',{
  setW:       ['Weight, set {n}','Вага, сет {n}'],
  pad:        ['Number pad','Цифрова клавіатура'],
  padDel:     ['Delete','Стерти'],
  padSpace:   ['Space','Пробіл'],
  padHide:    ['Hide the pad','Сховати клавіатуру'],
  padDone:    ['Done','Готово'],
  padNext:    ['Next','Далі'],
  padLess:    ['One step less','На крок менше'],
  padMore:    ['One step more','На крок більше'],
  setReps:    ['Reps, set {n}','Повтори, сет {n}'],
  setKm:      ['Distance in km, set {n}','Відстань у км, сет {n}'],
  setMin:     ['Minutes, set {n}','Хвилини, сет {n}'],
  setSec:     ['Seconds, set {n}','Секунди, сет {n}'],
  setRir:     ['Reps in reserve, set {n}','Запас повторів, сет {n}'],
  bodyWeight: ['Body weight, kg','Вага тіла, кг'],
  exSearch:   ['Search exercises','Пошук вправ'],
  searchClear:['Clear search','Очистити пошук'],
  exNote:     ['Notes on this exercise','Нотатки до вправи'],
  dayName:    ['Day name','Назва дня'],
  message:    ['Message','Повідомлення'],
  bodyMap:    ['Muscle map: tap a muscle to open it','Карта мʼязів: торкнись мʼяза, щоб відкрити'],
  islandHide: ['Hide the message','Сховати повідомлення'],
  /* a computer: the bar between a list and its open page (ui/desktop.js deskLdSplit) */
  ldResize:   ['Drag to change the width of the list','Потягни, щоб змінити ширину списку'],
  ldHideList: ['Hide the list','Сховати список'],
  ldShowList: ['Show the list','Показати список'],
  ldHidePage: ['Hide the open page','Сховати відкриту сторінку'],
  ldShowPage: ['Show the page','Показати сторінку'],
});
