/* OVERHUMAN — strings: the body screen (progress photos, body-fat estimate).
   English first, Ukrainian beside it (core/lang.js). */
strings('body',{
  /* the three poses */
  front:        ['Front', 'Спереду'],
  side:         ['Side', 'Збоку'],
  back:         ['Back', 'Ззаду'],

  /* comparing two days */
  cmpTitle:     ['Compare photos', 'Порівняння фото'],
  compare:      ['Compare', 'Порівняти'],
  before:       ['Before', 'До'],
  after:        ['After', 'Після'],
  sideBySide:   ['Side by side', 'Поруч'],
  slider:       ['Slider', 'Повзунок'],
  slideHint:    ['Drag to compare', 'Тягни, щоб порівняти'],
  noPose:       ['No photo from this angle on {date}', 'Цього ракурсу {date} немає'],
  needTwo:      ['Photos from two different days are needed to compare. The next check-in will appear here.',
                 'Для порівняння потрібні фото з двох різних днів. Наступні зʼявляться тут.'],
  onDevice:     ['Photos stay on this phone and are not sent anywhere.', 'Фото лишаються на цьому телефоні й нікуди не надсилаються.'],

  /* body fat from the tape (domain/bodyfat.js) */
  bfTitle:      ['Body fat', 'Жир'],
  bfEst:        ['estimate ±{err} %', 'оцінка ±{err} %'],
  bfChange:     ['{delta} % since {date}', '{delta} % з {date}'],
  bfRange:      ['Your {bf} % means somewhere between {lo} and {hi} %.', 'Твої {bf} % — це десь між {lo} і {hi} %.'],
  bfNeedSex:    ['Set your sex in the profile and the tape will give a body-fat estimate.', 'Вкажи стать у профілі — і заміри дадуть оцінку жиру.'],
  bfNeedHeight: ['Set your height in the profile and the tape will give a body-fat estimate.', 'Вкажи зріст у профілі — і заміри дадуть оцінку жиру.'],
  bfNeedM:      ['For an estimate, measure the neck and the abdomen at the navel.', 'Для оцінки виміряй шию і живіт на рівні пупка.'],
  bfNeedF:      ['For an estimate, measure the neck, the waist and the hips.', 'Для оцінки виміряй шию, талію і стегна.'],
  bfInfoTitle:  ['How body fat is estimated', 'Як оцінюється жир'],
  bfInfo:       ['From your tape and height, with the US Navy equations (Hodgdon and Beckett, 1984). Against weighing under water they are off by about {err} points either way, so one reading is a rough number. The change over weeks is what to trust: same tape, same sites, same time of day.',
                 'За твоїми замірами й зростом, рівняннями ВМС США (Ходжсон і Бекетт, 1984). Порівняно зі зважуванням під водою вони помиляються приблизно на {err} пункта в обидва боки, тож одне значення — грубе. Довіряй зміні за тижні: та сама стрічка, ті самі місця, той самий час доби.'],
  bfSitesM:     ['Neck just below the Adam\'s apple; abdomen at the navel, relaxed, after breathing out.', 'Шия — одразу під кадиком; живіт — на рівні пупка, розслаблено, після видиху.'],
  bfSitesF:     ['Neck just below the larynx; waist at its narrowest; hips at their widest.', 'Шия — одразу під гортанню; талія — у найвужчому місці; стегна — у найширшому.'],
  bfChart:      ['Body fat, estimate', 'Жир, оцінка'],

  /* the profile photo friends see */
  avaRefused:   ['Friends cannot see this photo: the server took it for something other than a picture. Choose another one.',
                 'Друзі не побачать це фото: сервер не приймає його як зображення. Обери інше.'],

  /* picking photos for a check-in */
  inApp:        ['Take in the app', 'Зняти в застосунку'],
  fromPhotos:   ['Choose from photos', 'Вибрати з фото'],
  takenOn:      ['Taken on {date} — which day does it belong to?', 'Знято {date} — до якого дня його віднести?'],
  savedTo:      ['Saved to {date}', 'Збережено в {date}'],
  sortTitle:    ['Sort the photos', 'Розклади фото'],
  sortGone:     ['The picked photos are no longer here. Pick them again.', 'Вибраних фото тут уже немає. Вибери їх ще раз.'],
  skip:         ['Skip', 'Пропустити'],
  sortClash:    ['Two photos have the same pose on the same day. Change one of them.', 'Два фото мають ту саму позу в той самий день. Зміни одне з них.'],
  sortSave:     ['Save', 'Зберегти'],
  sortSaved:    {en:{one:'{n} photo saved', other:'{n} photos saved'},
                 uk:{one:'Збережено {n} фото', few:'Збережено {n} фото', many:'Збережено {n} фото', other:'Збережено {n} фото'}},

  /* a photo the list has but this phone does not */
  notHere:      ['This photo is on another device', 'Це фото на іншому пристрої'],
  notHereShort: ['Other device', 'Інший пристрій'],
  bwLabel:      ['Weight today, kg', 'Вага сьогодні, кг'],

  /* the camera */
  camTitle:     ['Progress photos', 'Фото прогресу'],
  shoot:        ['Take photo', 'Зробити фото'],
  gallery:      ['From gallery', 'З галереї'],
  ghost:        ['Last photo as a guide', 'Минуле фото як підказка'],
  timer:        ['Timer', 'Таймер'],
  timerOff:     ['Off', 'Вимк.'],
  seconds:      ['{n} s', '{n} с'],
  flip:         ['Switch camera', 'Інша камера'],
  camTip:       ['Same place, same light, same time of day. Line yourself up with the outline.',
                 'Те саме місце, світло й час доби. Стань так, щоб збігтися з контуром.'],
  noCam:        ['The camera is not available here. Pick a photo from the gallery instead.',
                 'Камера тут недоступна. Обери фото з галереї.'],
  camDenied:    ['No access to the camera. Allow it in the browser settings, or pick a photo from the gallery.',
                 'Немає доступу до камери. Дозволь його в налаштуваннях браузера або обери фото з галереї.'],
  saved:        ['Saved {done} of 3', 'Збережено {done} з 3'],
  allSaved:     ['All three photos saved', 'Усі три фото збережено'],
  saveFail:     ['Could not save the photo', 'Не вдалося зберегти фото'],
  delAsk:       ['Delete this photo?', 'Видалити це фото?'],
  delBody:      ['It is removed from this phone for good.', 'Його буде видалено з телефона назавжди.'],
  del:          ['Delete', 'Видалити'],
});
