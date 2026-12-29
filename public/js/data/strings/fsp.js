/* OVERHUMAN — strings: the first run's first two screens, the sports and "Where are you coming from?"
   (ui/screen-onboard-sports.js). English first, Ukrainian beside it. */
strings('fsp',{
  /* the first screen: what is trained */
  spT:     ['What do you train?','Що ти тренуєш?'],
  spS:     ['Swipe and pick one or several. The first is your main sport: the app opens on it.','Гортай і обирай одне чи кілька. Перше обране буде головним: застосунок відкриватиметься на ньому.'],
  main:    ['Main','Головний'],
  mainIs:  ['{name}, your main sport','{name}, твій головний спорт'],
  mainA:   ['Make {name} your main sport','Зробити головним: {name}'],
  mainHint:['Tap a sport to make it the main one.','Торкнись спорту, щоб зробити його головним.'],
  spA:     ['Sports','Види спорту'],
  spNone:  ['Nothing picked yet','Ще нічого не обрано'],
  spGo:    ['Next','Далі'],
  spOff:   ['Pick at least one sport','Обери хоча б один вид спорту'],
  spMax:   ['One plan for all of them, each workout aware of the others:','Один план на все обране, де тренування знають одне про одне:'],
  s_gym:   ['Programs, sets, records','Програми, сети, рекорди'],
  s_run:   ['Recording, pace, a plan to a race','Запис, темп, план до старту'],
  s_bike:  ['Rides, power, a plan to a start','Заїзди, потужність, план до старту'],
  s_swim:  ['Pool and open water','Басейн і відкрита вода'],

  /* the second: where the history comes from */
  frT:     ['Where are you coming from?','Звідки переходиш?'],
  frS:     ['Bring all your workouts over, and records and weight hints work from day one.','Перенеси всі тренування, і рекорди та підказки ваги працюватимуть з першого дня.'],
  frNew:   ['I’m new here','Я тут уперше'],
  frLater: ['Later: Settings, {io}','Пізніше: Налаштування, {io}'],
  r_hevy:  ['Gym: sets, weights, measurements','Зал: сети, ваги, заміри'],
  r_strong:['Gym: sets and weights','Зал: сети й ваги'],
  r_strava:['Runs, rides, swims: the archive from the website','Біг, вело, плавання: архів із сайту'],
  r_watch: ['Another watch','Інший годинник'],
  r_watchS:['COROS, Polar, Suunto, Wahoo: FIT or GPX files','COROS, Polar, Suunto, Wahoo: файли FIT чи GPX'],
  r_mf:    ['Food and weight','Їжа й вага'],
  r_othS:  ['A CSV or Excel table','Таблиця CSV чи Excel'],
  h_strong:['In Strong open Settings, Export Strong Data. A CSV file arrives: choose it here. The app shows how it read each column before anything is saved.','У Strong відкрий Settings, Export Strong Data. Прийде файл CSV: обери його тут. Перед збереженням побачиш, як прочитано кожен стовпець.'],
  h_strava:['On strava.com open Settings, My Account, Download or Delete Your Account, then Request Your Archive. A letter brings a zip: choose it as it is, no need to unpack.','На strava.com відкрий Settings, My Account, Download or Delete Your Account, далі Request Your Archive. Лист принесе архів zip: обери його як є, розпаковувати не треба.'],
  h_strava2:['Strava does not connect directly yet: only the archive.','Strava напряму ще не підключається: лише архів.'],
  h_watch: ['In the watch’s own app or website, export each workout as a FIT, TCX or GPX file, or several in one zip.','У застосунку чи на сайті годинника збережи кожне тренування як файл FIT, TCX чи GPX або кілька в одному zip.'],
  h_twice: ['The same workout from two places, a watch and Strava, is kept once.','Те саме тренування з двох місць, годинника й Strava, лишиться одне.'],

  /* what came over */
  sumN:    {en:{one:'{n} workout',other:'{n} workouts'},uk:{one:'{n} тренування',few:'{n} тренування',many:'{n} тренувань',other:'{n} тренування'}},
  sumFrom: ['From {apps}','З {apps}'],
  sumSame: {en:{one:'{n} was already here: joined into one',other:'{n} were already here: joined into one'},uk:{one:'{n} вже було тут: злито в одне',few:'{n} вже були тут: злито в одне',many:'{n} вже були тут: злито в одне',other:'{n} вже були тут: злито в одне'}},
  sumA:    ['Brought over, by sport','Перенесено, за видами спорту']
});
