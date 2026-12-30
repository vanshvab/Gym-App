/* OVERHUMAN — strings: the picture a person sends on (ui/share-card.js).
   English first, Ukrainian beside it. */
strings('share',{
  title:  ['Share this','Поділитися'],
  /* Said plainly, because what a picture carries is the person's business. */
  note:   ['The picture holds what you see here — no weight and no photos.',
           'На картинці лише те, що тут видно — без ваги й без фото.'],
  send:   ['Share','Поділитися'],
  save:   ['Save image','Зберегти зображення'],
  saved:  ['Image saved','Зображення збережено'],
  /* The workout card (Ivan, 15 Dec): the row on the finish screen, the sheet,
     and the words painted on the picture. */
  row:        ['Share workout','Поділитися тренуванням'],
  rowSub:     ['Story, post or a message','Сторіс, допис чи повідомлення'],
  drawing:    ['Drawing the card…','Малюю картку…'],
  noteWorkout:['The picture holds only what you see here. Your body weight is never on it.',
               'На картинці лише те, що тут видно. Твоєї ваги на ній немає.'],
  alt:        ['The picture to share','Картинка, якою ділишся'],
  card:       ['Card','Картка'],
  'kind.photo':['Photo','Фото'],
  'kind.best': ['Best','Рекорд'],
  'kind.fact': ['Fun fact','Цікавий факт'],
  format:     ['Format','Формат'],
  /* The sports of a week, a month or a year (ui/share-sports.js) */
  spTitle:    ['Share my activity','Поділитися активністю'],
  spPeriod:   ['Period','Період'],
  spFig:      ['Figure on top','Фігура зверху'],
  spNone:     ['Nothing recorded in this period yet. Pick another one.','За цей період ще немає записів. Обери інший.'],
  'fmt.story': ['Story 9:16','Сторіс 9:16'],
  'fmt.post':  ['Post 4:5','Допис 4:5'],
  'fmt.square':['Square 1:1','Квадрат 1:1'],
  photo:      ['Photo','Фото'],
  photoAdd:   ['Add a photo','Додати фото'],
  photoNone:  ['No photo','Без фото'],
  photoOn:    ['With this photo','З цим фото'],
  photoFail:  ['Could not keep the photo','Не вдалося зберегти фото'],
  workout:    ['Workout','Тренування'],
  vol:        ['Volume','Обʼєм'],
  sets:       ['Sets','Сети'],
  bests:      ['Bests','Рекорди'],
  min:        ['{n} min','{n} хв'],
  minUnit:    ['min','хв'],
  time:       ['Time','Час'],
  kg:         ['kg','кг'],
  set:        ['{w} kg × {r}','{w} кг × {r}'],
  est:        ['Estimated 1RM {kg} kg','Оцінка 1ПМ {kg} кг'],
  gain:       ['+{kg} kg since {date}','+{kg} кг з {date}'],
  lead0:      ['Your volume today','Твій обʼєм сьогодні'],
  lead1:      ['On the bar today','Сьогодні на штанзі'],
  lead2:      ['Lifted today, all sets together','Піднято сьогодні, усі сети разом'],
  volSets:    [{one:'{kg} kg in {n} set',other:'{kg} kg in {n} sets'},
               {one:'{kg} кг за {n} сет',few:'{kg} кг за {n} сети',many:'{kg} кг за {n} сетів',other:'{kg} кг за {n} сету'}],
  calc:       ['{total} kg ÷ {kg} kg — {what}','{total} кг ÷ {kg} кг — {what}'],
  perMin:     ['kg every minute','кг щохвилини'],
  perMinSub:  ['{kg} kg in {min} min','{kg} кг за {min} хв'],
  year:       ['This year so far','Цього року загалом'],
  /* The objects of domain/share-things.js: the count with its noun (the card
     draws the number large and the noun under it) and what exactly was weighed. */
  'thing.barbell': [{one:"{n} Olympic barbell",other:"{n} Olympic barbells"},
      {one:"{n} олімпійський гриф",few:"{n} олімпійські грифи",many:"{n} олімпійських грифів",other:"{n} олімпійського грифа"}],
  'what.barbell': ["a men's bar, 20 kg by the rules (IWF)","чоловічий гриф, 20 кг за правилами (IWF)"],
  'thing.plate': [{one:"{n} red 25 kg plate",other:"{n} red 25 kg plates"},
      {one:"{n} червоний диск 25 кг",few:"{n} червоні диски 25 кг",many:"{n} червоних дисків 25 кг",other:"{n} червоного диска 25 кг"}],
  'what.plate': ["the competition plate (IWF)","змагальний диск (IWF)"],
  'thing.labrador': [{one:"{n} Labrador",other:"{n} Labradors"},
      {one:"{n} лабрадор",few:"{n} лабрадори",many:"{n} лабрадорів",other:"{n} лабрадора"}],
  'what.labrador': ["a grown male, ≈ 33 kg (29–36 kg, AKC)","дорослий пес, ≈ 33 кг (29–36 кг, AKC)"],
  'thing.gorilla': [{one:"{n} gorilla",other:"{n} gorillas"},
      {one:"{n} горила",few:"{n} горили",many:"{n} горил",other:"{n} горили"}],
  'what.gorilla': ["an average wild male (Animal Diversity Web)","середній дикий самець (Animal Diversity Web)"],
  'thing.grizzly': [{one:"{n} grizzly bear",other:"{n} grizzly bears"},
      {one:"{n} ведмідь грізлі",few:"{n} ведмеді грізлі",many:"{n} ведмедів грізлі",other:"{n} ведмедя грізлі"}],
  'what.grizzly': ["an average adult male in Yellowstone (NPS)","середній дорослий самець у Єллоустоні (NPS)"],
  'thing.lion': [{one:"{n} lion",other:"{n} lions"},
      {one:"{n} лев",few:"{n} леви",many:"{n} левів",other:"{n} лева"}],
  'what.lion': ["an average adult male (San Diego Zoo)","середній дорослий самець (зоопарк Сан-Дієго)"],
  'thing.moose': [{one:"{n} bull moose",other:"{n} bull moose"},
      {one:"{n} лось",few:"{n} лосі",many:"{n} лосів",other:"{n} лося"}],
  'what.moose': ["an adult male, ≈ 480 kg (360–600 kg)","дорослий самець, ≈ 480 кг (360–600 кг)"],
  'thing.piano': [{one:"{n} concert grand piano",other:"{n} concert grand pianos"},
      {one:"{n} концертний рояль",few:"{n} концертні рояли",many:"{n} концертних роялів",other:"{n} концертного рояля"}],
  'what.piano': ["a 274 cm concert grand (Steinway)","концертний рояль 274 см (Steinway)"],
  'thing.camel': [{one:"{n} camel",other:"{n} camels"},
      {one:"{n} верблюд",few:"{n} верблюди",many:"{n} верблюдів",other:"{n} верблюда"}],
  'what.camel': ["an adult male dromedary, ≈ 500 kg (400–600 kg)","дорослий одногорбий самець, ≈ 500 кг (400–600 кг)"],
  'thing.polarbear': [{one:"{n} polar bear",other:"{n} polar bears"},
      {one:"{n} білий ведмідь",few:"{n} білі ведмеді",many:"{n} білих ведмедів",other:"{n} білого ведмедя"}],
  'what.polarbear': ["an adult male, ≈ 500 kg; most weigh 350–650 kg","дорослий самець, ≈ 500 кг; зазвичай 350–650 кг"],
  'thing.cow': [{one:"{n} dairy cow",other:"{n} dairy cows"},
      {one:"{n} корова",few:"{n} корови",many:"{n} корів",other:"{n} корови"}],
  'what.cow': ["a grown Holstein, ≈ 680 kg","доросла голштинська корова, ≈ 680 кг"],
  'thing.helicopter': [{one:"{n} light helicopter",other:"{n} light helicopters"},
      {one:"{n} легкий гелікоптер",few:"{n} легкі гелікоптери",many:"{n} легких гелікоптерів",other:"{n} легкого гелікоптера"}],
  'what.helicopter': ["a four-seat Robinson R44, empty","чотиримісний Robinson R44, порожній"],
  'thing.cessna': [{one:"{n} light plane",other:"{n} light planes"},
      {one:"{n} легкий літак",few:"{n} легкі літаки",many:"{n} легких літаків",other:"{n} легкого літака"}],
  'what.cessna': ["a Cessna 172, empty","Cessna 172, порожній"],
  'thing.curiosity': [{one:"{n} Mars rover",other:"{n} Mars rovers"},
      {one:"{n} марсохід",few:"{n} марсоходи",many:"{n} марсоходів",other:"{n} марсохода"}],
  'what.curiosity': ["Curiosity (NASA)","Кʼюріосіті (NASA)"],
  'thing.libertybell': [{one:"{n} Liberty Bell",other:"{n} Liberty Bells"},
      {one:"{n} Дзвін Свободи",few:"{n} Дзвони Свободи",many:"{n} Дзвонів Свободи",other:"{n} Дзвона Свободи"}],
  'what.libertybell': ["Philadelphia, as it was cast","Філадельфія, вага при відливанні"],
  'thing.horse': [{one:"{n} draft horse",other:"{n} draft horses"},
      {one:"{n} кінь-ваговоз",few:"{n} коні-ваговози",many:"{n} коней-ваговозів",other:"{n} коня-ваговоза"}],
  'what.horse': ["a grown Shire, ≈ 950 kg (850–1,100 kg)","дорослий шайр, ≈ 950 кг (850–1100 кг)"],
  'thing.giraffe': [{one:"{n} giraffe",other:"{n} giraffes"},
      {one:"{n} жираф",few:"{n} жирафи",many:"{n} жирафів",other:"{n} жирафа"}],
  'what.giraffe': ["an average adult male (San Diego Zoo)","середній дорослий самець (зоопарк Сан-Дієго)"],
  'thing.hippo': [{one:"{n} hippo",other:"{n} hippos"},
      {one:"{n} бегемот",few:"{n} бегемоти",many:"{n} бегемотів",other:"{n} бегемота"}],
  'what.hippo': ["an average adult male (San Diego Zoo)","середній дорослий самець (зоопарк Сан-Дієго)"],
  'thing.car': [{one:"{n} car",other:"{n} cars"},
      {one:"{n} легковик",few:"{n} легковики",many:"{n} легковиків",other:"{n} легковика"}],
  'what.car': ["the average new car sold in the EU in 2023 (ICCT)","середнє нове авто, продане в ЄС 2023 року (ICCT)"],
  'thing.shark': [{one:"{n} great white shark",other:"{n} great white sharks"},
      {one:"{n} біла акула",few:"{n} білі акули",many:"{n} білих акул",other:"{n} білої акули"}],
  'what.shark': ["the largest, ≈ 2 t (NOAA)","найбільші, ≈ 2 т (NOAA)"],
  'thing.rhino': [{one:"{n} white rhino",other:"{n} white rhinos"},
      {one:"{n} білий носоріг",few:"{n} білі носороги",many:"{n} білих носорогів",other:"{n} білого носорога"}],
  'what.rhino': ["an adult male (San Diego Zoo)","дорослий самець (зоопарк Сан-Дієго)"],
  'thing.elephant': [{one:"{n} African elephant",other:"{n} African elephants"},
      {one:"{n} африканський слон",few:"{n} африканські слони",many:"{n} африканських слонів",other:"{n} африканського слона"}],
  'what.elephant': ["an average adult male (San Diego Zoo)","середній дорослий самець (зоопарк Сан-Дієго)"],
  'thing.trex': [{one:"{n} T. rex",other:"{n} T. rexes"},
      {one:"{n} тиранозавр",few:"{n} тиранозаври",many:"{n} тиранозаврів",other:"{n} тиранозавра"}],
  'what.trex': ["SUE, the famous skeleton, estimated alive (Field Museum)","відомий скелет SUE, оцінка ваги за життя (Field Museum)"],
  'thing.orca': [{one:"{n} orca",other:"{n} orcas"},
      {one:"{n} косатка",few:"{n} косатки",many:"{n} косаток",other:"{n} косатки"}],
  'what.orca': ["the largest, ≈ 10 t (NOAA)","найбільші, ≈ 10 т (NOAA)"],
  'thing.hubble': [{one:"{n} Hubble Space Telescope",other:"{n} Hubble Space Telescopes"},
      {one:"{n} космічний телескоп «Габбл»",few:"{n} космічні телескопи «Габбл»",many:"{n} космічних телескопів «Габбл»",other:"{n} космічного телескопа «Габбл»"}],
  'what.hubble': ["after its last servicing mission (NASA)","після останнього обслуговування (NASA)"],
  'thing.bus': [{one:"{n} electric city bus",other:"{n} electric city buses"},
      {one:"{n} міський електробус",few:"{n} міські електробуси",many:"{n} міських електробусів",other:"{n} міського електробуса"}],
  'what.bus': ["a 12 m bus, empty, ≈ 14 t","12-метровий, порожній, ≈ 14 т"],
  'thing.humpback': [{one:"{n} humpback whale",other:"{n} humpback whales"},
      {one:"{n} горбатий кит",few:"{n} горбаті кити",many:"{n} горбатих китів",other:"{n} горбатого кита"}],
  'what.humpback': ["the largest, ≈ 36 t (NOAA)","найбільші, ≈ 36 т (NOAA)"],
  'thing.komodo': [{one:"{n} Komodo dragon",other:"{n} Komodo dragons"},
      {one:"{n} комодський варан",few:"{n} комодські варани",many:"{n} комодських варанів",other:"{n} комодського варана"}],
  'what.komodo': ["an average adult male, ≈ 80 kg (Guinness)","середній дорослий самець, ≈ 80 кг (Guinness)"],
  'thing.vasa': [{one:"{n} warship Vasa",other:"{n} warships Vasa"},
      {one:"{n} корабель «Васа»",few:"{n} кораблі «Васа»",many:"{n} кораблів «Васа»",other:"{n} корабля «Васа»"}],
  'what.vasa': ["the 1628 warship, loaded, ≈ 1,210 t (Vasa Museum)","корабель 1628 року з вантажем, ≈ 1 210 т (музей «Васа»)"],
  'thing.b737': [{one:"{n} Boeing 737",other:"{n} Boeing 737s"},
      {one:"{n} літак Boeing 737",few:"{n} літаки Boeing 737",many:"{n} літаків Boeing 737",other:"{n} літака Boeing 737"}],
  'what.b737': ["a 737-800, empty, ≈ 41 t","737-800, порожній, ≈ 41 т"],
  'thing.locomotive': [{one:"{n} electric locomotive",other:"{n} electric locomotives"},
      {one:"{n} електровоз",few:"{n} електровози",many:"{n} електровозів",other:"{n} електровоза"}],
  'what.locomotive': ["a modern mainline engine, ≈ 85 t (Siemens)","сучасний магістральний, ≈ 85 т (Siemens)"],
  'thing.bluewhale': [{one:"{n} blue whale",other:"{n} blue whales"},
      {one:"{n} синій кит",few:"{n} сині кити",many:"{n} синіх китів",other:"{n} синього кита"}],
  'what.bluewhale': ["the largest, ≈ 150 t (NOAA)","найбільші, ≈ 150 т (NOAA)"],
  'thing.b747': [{one:"{n} Boeing 747",other:"{n} Boeing 747s"},
      {one:"{n} літак Boeing 747",few:"{n} літаки Boeing 747",many:"{n} літаків Boeing 747",other:"{n} літака Boeing 747"}],
  'what.b747': ["a 747-8, empty (Boeing)","747-8, порожній (Boeing)"],
  'thing.liberty': [{one:"{n} Statue of Liberty",other:"{n} Statues of Liberty"},
      {one:"{n} Статуя Свободи",few:"{n} Статуї Свободи",many:"{n} Статуй Свободи",other:"{n} Статуї Свободи"}],
  'what.liberty': ["the whole statue, estimated (NPS)","уся статуя, оцінка (NPS)"],
  'thing.a380': [{one:"{n} Airbus A380",other:"{n} Airbus A380s"},
      {one:"{n} літак Airbus A380",few:"{n} літаки Airbus A380",many:"{n} літаків Airbus A380",other:"{n} літака Airbus A380"}],
  'what.a380': ["empty, typical, ≈ 277 t","порожній, типовий, ≈ 277 т"],
  'thing.iss': [{one:"{n} International Space Station",other:"{n} International Space Stations"},
      {one:"{n} Міжнародна космічна станція",few:"{n} Міжнародні космічні станції",many:"{n} Міжнародних космічних станцій",other:"{n} Міжнародної космічної станції"}],
  'what.iss': ["without visiting ships, ≈ 420 t","без пристикованих кораблів, ≈ 420 т"],
  'thing.mriya': [{one:"{n} An-225 Mriya",other:"{n} An-225 Mriyas"},
      {one:"{n} «Мрія» Ан-225",few:"{n} «Мрії» Ан-225",many:"{n} «Мрій» Ан-225",other:"{n} «Мрії» Ан-225"}],
  'what.mriya': ["at full take-off weight, 640 t","на повній злітній вазі, 640 т"],
  'thing.shuttle': [{one:"{n} Space Shuttle",other:"{n} Space Shuttles"},
      {one:"{n} «Спейс шатл»",few:"{n} «Спейс шатли»",many:"{n} «Спейс шатлів»",other:"{n} «Спейс шатла»"}],
  'what.shuttle': ["the whole stack at lift-off (NASA)","уся зв'язка на старті (NASA)"],
  'thing.saturnv': [{one:"{n} Saturn V rocket",other:"{n} Saturn V rockets"},
      {one:"{n} ракета «Сатурн-5»",few:"{n} ракети «Сатурн-5»",many:"{n} ракет «Сатурн-5»",other:"{n} ракети «Сатурн-5»"}],
  'what.saturnv': ["fuelled, at lift-off (NASA)","заправлена, на старті (NASA)"],
  'thing.eiffel': [{one:"{n} Eiffel Tower",other:"{n} Eiffel Towers"},
      {one:"{n} Ейфелева вежа",few:"{n} Ейфелеві вежі",many:"{n} Ейфелевих веж",other:"{n} Ейфелевої вежі"}],
  'what.eiffel': ["the whole tower, official figure","уся вежа, офіційна цифра"],
  'thing.pisa': [{one:"{n} Leaning Tower of Pisa",other:"{n} Leaning Towers of Pisa"},
      {one:"{n} Пізанська вежа",few:"{n} Пізанські вежі",many:"{n} Пізанських веж",other:"{n} Пізанської вежі"}],
  'what.pisa': ["estimated, ≈ 14,500 t","оцінка, ≈ 14 500 т"],
  'thing.titanic': [{one:"{n} Titanic",other:"{n} Titanics"},
      {one:"{n} «Титанік»",few:"{n} «Титаніки»",many:"{n} «Титаніків»",other:"{n} «Титаніка»"}],
  'what.titanic': ["fully loaded (displacement)","повністю завантажений (водотоннажність)"],
  'thing.carrier': [{one:"{n} aircraft carrier",other:"{n} aircraft carriers"},
      {one:"{n} авіаносець",few:"{n} авіаносці",many:"{n} авіаносців",other:"{n} авіаносця"}],
  'what.carrier': ["a Gerald R. Ford-class, fully loaded","класу Gerald R. Ford, повністю завантажений"],
  /* The objects added with the drawn scenes of 22 Dec. */
  'thing.fridge': [{one:"{n} fridge",other:"{n} fridges"},
      {one:"{n} холодильник",few:"{n} холодильники",many:"{n} холодильників",other:"{n} холодильника"}],
  'what.fridge': ["a 2 m fridge-freezer, empty (Bosch)","двометровий із морозилкою, порожній (Bosch)"],
  'thing.washer': [{one:"{n} washing machine",other:"{n} washing machines"},
      {one:"{n} пральна машина",few:"{n} пральні машини",many:"{n} пральних машин",other:"{n} пральної машини"}],
  'what.washer': ["a 9 kg front loader (Bosch)","фронтальна, на 9 кг білизни (Bosch)"],
  'thing.caravan': [{one:"{n} camper trailer",other:"{n} camper trailers"},
      {one:"{n} житловий причіп",few:"{n} житлові причепи",many:"{n} житлових причепів",other:"{n} житлового причепа"}],
  'what.caravan': ["a 5 m trailer, empty (Airstream)","пʼятиметровий, порожній (Airstream)"],
  'thing.van': [{one:"{n} delivery van",other:"{n} delivery vans"},
      {one:"{n} вантажний фургон",few:"{n} вантажні фургони",many:"{n} вантажних фургонів",other:"{n} вантажного фургона"}],
  'what.van': ["a Mercedes-Benz Sprinter, empty","Mercedes-Benz Sprinter, порожній"],
  'thing.yacht': [{one:"{n} sailing yacht",other:"{n} sailing yachts"},
      {one:"{n} вітрильна яхта",few:"{n} вітрильні яхти",many:"{n} вітрильних яхт",other:"{n} вітрильної яхти"}],
  'what.yacht': ["a 10.5 m racing yacht, the J/105","перегонова яхта 10,5 м, J/105"],
  'thing.anchor': [{one:"{n} warship anchor",other:"{n} warship anchors"},
      {one:"{n} корабельний якір",few:"{n} корабельні якорі",many:"{n} корабельних якорів",other:"{n} корабельного якоря"}],
  'what.anchor': ["the largest one of HMS Victory, ≈ 4 t","найбільший якір корабля HMS Victory, ≈ 4 т"],
  'thing.tractor': [{one:"{n} tractor",other:"{n} tractors"},
      {one:"{n} трактор",few:"{n} трактори",many:"{n} тракторів",other:"{n} трактора"}],
  'what.tractor': ["a classic John Deere 4020, ready to work","класичний John Deere 4020, готовий до роботи"],
  'thing.foodtruck': [{one:"{n} food truck",other:"{n} food trucks"},
      {one:"{n} фудтрак",few:"{n} фудтраки",many:"{n} фудтраків",other:"{n} фудтрака"}],
  'what.foodtruck': ["a fitted-out one, 12,000–13,000 lb","обладнаний, 5,4–5,9 т"],
  'thing.groomer': [{one:"{n} snow groomer",other:"{n} snow groomers"},
      {one:"{n} ратрак",few:"{n} ратраки",many:"{n} ратраків",other:"{n} ратрака"}],
  'what.groomer': ["a PistenBully 100, ready to work","PistenBully 100, готовий до роботи"],
  'thing.roller': [{one:"{n} road roller",other:"{n} road rollers"},
      {one:"{n} дорожній коток",few:"{n} дорожні котки",many:"{n} дорожніх котків",other:"{n} дорожнього котка"}],
  'what.roller': ["a single-drum roller (Caterpillar)","однобарабанний (Caterpillar)"],
  'thing.tram': [{one:"{n} vintage tram",other:"{n} vintage trams"},
      {one:"{n} старовинний трамвай",few:"{n} старовинні трамваї",many:"{n} старовинних трамваїв",other:"{n} старовинного трамвая"}],
  'what.tram': ["a Melbourne W-class, ≈ 17 t","мельбурнський, клас W, ≈ 17 т"],
  'thing.firetruck': [{one:"{n} ladder truck",other:"{n} ladder trucks"},
      {one:"{n} пожежна автодрабина",few:"{n} пожежні автодрабини",many:"{n} пожежних автодрабин",other:"{n} пожежної автодрабини"}],
  'what.firetruck': ["a US ladder truck, fully equipped","американська, повністю споряджена"],
  'thing.stonehenge': [{one:"{n} Stonehenge stone",other:"{n} Stonehenge stones"},
      {one:"{n} камінь Стоунхенджа",few:"{n} камені Стоунхенджа",many:"{n} каменів Стоунхенджа",other:"{n} каменя Стоунхенджа"}],
  'what.stonehenge': ["a typical standing stone","звичайний стоячий камінь"],
  'thing.excavator': [{one:"{n} excavator",other:"{n} excavators"},
      {one:"{n} екскаватор",few:"{n} екскаватори",many:"{n} екскаваторів",other:"{n} екскаватора"}],
  'what.excavator': ["a mid-size one, ready to dig","середній, готовий до роботи"],
  'thing.lorry': [{one:"{n} loaded lorry",other:"{n} loaded lorries"},
      {one:"{n} вантажна фура",few:"{n} вантажні фури",many:"{n} вантажних фур",other:"{n} вантажної фури"}],
  'what.lorry': ["the most allowed on EU roads","найбільше дозволено на дорогах ЄС"],
  'thing.londoneye': [{one:"{n} London Eye",other:"{n} London Eyes"},
      {one:"{n} «Лондонське око»",few:"{n} «Лондонські ока»",many:"{n} «Лондонських очей»",other:"{n} «Лондонського ока»"}],
  'what.londoneye': ["the wheel with its capsules, official figure","колесо з кабінами, офіційна цифра"],
  /* How far a period's kilometres reach (domain/share-far.js, ui/share-sports.js): a comparison, never "you were there". */
  'kind.sports': ['Sports','Види спорту'],
  'kind.far':  ['How far','Відстань'],
  farLead:    ['Your distance','Твоя відстань'],
  farKm:      ['{km} km','{km} км'],
  farOnce:    ['About as far as {way}','Приблизно як {way}'],
  farBack:    ['About as far as {way} and back','Приблизно як {way} і назад'],
  farTimes:   [{one:'About as far as {way}, {n} time over',other:'About as far as {way}, {n} times over'},{one:'Приблизно як {way}, {n} раз',few:'Приблизно як {way}, {n} рази',many:'Приблизно як {way}, {n} разів',other:'Приблизно як {way}, {n} раза'}],
  farOver:    ['Further than {way}','Далі, ніж {way}'],
  farRace:    ['About as far as {x}','Приблизно як {x}'],
  farLap:     [{one:'About {n} lap of a stadium',other:'About {n} laps of a stadium'},{one:'Приблизно {n} коло стадіоном',few:'Приблизно {n} кола стадіоном',many:'Приблизно {n} кіл стадіоном',other:'Приблизно {n} кола стадіоном'}],
  farPool:    [{one:'About {n} length of a 50 m pool',other:'About {n} lengths of a 50 m pool'},{one:'Приблизно {n} доріжка 50-метрового басейну',few:'Приблизно {n} доріжки 50-метрового басейну',many:'Приблизно {n} доріжок 50-метрового басейну',other:'Приблизно {n} доріжки 50-метрового басейну'}],
  farRound:   [{one:'About {n} time around the Earth',other:'About {n} times around the Earth'},{one:'Приблизно {n} раз навколо Землі',few:'Приблизно {n} рази навколо Землі',many:'Приблизно {n} разів навколо Землі',other:'Приблизно {n} раза навколо Землі'}],
  farEquator: ['{p}% of the way around the Earth','{p}% шляху навколо Землі'],
  lenLine:    ['One way is {v} km in a straight line','В один бік {v} км по прямій'],
  lenSpan:    ['The bridge is {v} km long','Міст завдовжки {v} км'],
  lenRace:    ['One is {v} km long','Довжина дистанції: {v} км'],
  lenEquator: ['Once around the equator is {v} km','Один раз по екватору: {v} км'],
  'race.half': [{one:'{n} half marathon',other:'{n} half marathons'},{one:'{n} півмарафон',few:'{n} півмарафони',many:'{n} півмарафонів',other:'{n} півмарафону'}],
  'race.marathon': [{one:'{n} marathon',other:'{n} marathons'},{one:'{n} марафон',few:'{n} марафони',many:'{n} марафонів',other:'{n} марафону'}],
  'way.londonBrighton': ['from London to Brighton','від Лондона до Брайтона'],
  'way.osloLillehammer': ['from Oslo to Lillehammer','від Осло до Ліллегаммера'],
  'way.osloBergen': ['from Oslo to Bergen','від Осло до Бергена'],
  'way.londonParis': ['from London to Paris','від Лондона до Парижа'],
  'way.kyivLviv': ['from Kyiv to Lviv','від Києва до Львова'],
  'way.osloCopenhagen': ['from Oslo to Copenhagen','від Осло до Копенгагена'],
  'way.parisBerlin': ['from Paris to Berlin','від Парижа до Берліна'],
  'way.osloLondon': ['from Oslo to London','від Осло до Лондона'],
  'way.kyivBerlin': ['from Kyiv to Berlin','від Києва до Берліна'],
  'way.osloKyiv': ['from Oslo to Kyiv','від Осло до Києва'],
  'way.lindesnesNordkapp': ['the length of Norway','уздовж усієї Норвегії'],
  'way.osloRome': ['from Oslo to Rome','від Осло до Рима'],
  'way.londonIstanbul': ['from London to Istanbul','від Лондона до Стамбула'],
  'way.osloAthens': ['from Oslo to Athens','від Осло до Афін'],
  'way.newYorkLosAngeles': ['from New York to Los Angeles','від Нью-Йорка до Лос-Анджелеса'],
  'way.osloNewYork': ['from Oslo to New York','від Осло до Нью-Йорка'],
  'way.londonTokyo': ['from London to Tokyo','від Лондона до Токіо'],
  'way.osloCapeTown': ['from Oslo to Cape Town','від Осло до Кейптауна'],
  'way.londonSydney': ['from London to Sydney','від Лондона до Сіднея'],
  'way.oresund': ['across the Øresund Bridge','через Ересуннський міст'],
  'way.gibraltar': ['across the Strait of Gibraltar','через Гібралтарську протоку'],
  'way.channel': ['across the English Channel','через Ла-Манш'],
  'way.equator': ['around the Earth','навколо Землі'],
  'way.half': ['a half marathon','півмарафон'],
  'way.marathon': ['a marathon','марафон'],
  /* One true fact under the noun, about what the picture shows (Ivan, 28 Dec: «третій варіант Сі найкраще»): the
     object on its plain picture, the character on its scene. Source after each line. */
  'fact.barbell': ['An Olympic bar is 2.2 m long','Олімпійський гриф завдовжки 2,2 м'], // IWF technical rules
  'fact.plate': ['A 25 kg plate is 45 cm across','Диск на 25 кг має 45 см у діаметрі'], // IWF technical rules
  'fact.labrador': ['For 31 years the Labrador was America\'s favourite dog','Лабрадор — найпопулярніший собака США 31 рік поспіль'], // AKC, 2022
  'fact.gorilla': ['Gorillas share about 98% of our DNA','Горили мають близько 98 % спільної з нами ДНК'], // Smithsonian National Zoo
  'fact.grizzly': ['A grizzly can sprint at 56 km/h','Грізлі розганяється до 56 км/год'], // National Wildlife Federation: 35 mph
  'fact.lion': ['A lion\'s roar carries up to 8 km','Рик лева чути за 8 км'], // Cleveland Zoo Society; Tsavo Trust
  'fact.moose': ['A moose can dive 6 m for water plants','Лось пірнає на 6 м по водорості'], // Alaska Dept of Fish and Game: up to 20 ft
  'fact.piano': ['A concert grand has about 12,000 parts','Концертний рояль складається з близько 12 000 деталей'], // Steinway & Sons
  'fact.camel': ['A thirsty camel drinks over 100 litres in 13 minutes','Спраглий верблюд випиває понад 100 л за 13 хвилин'], // National Geographic: 30 gallons
  'fact.polarbear': ['Under its white fur a polar bear\'s skin is black','Під білим хутром шкіра білого ведмедя чорна'], // Polar Bears International
  'fact.cow': ['A cow\'s stomach has four chambers','Шлунок корови має чотири відділи'], // standard ruminant anatomy
  'fact.helicopter': ['Sikorsky first flew his VS-300 helicopter in 1939','Перший політ гелікоптера VS-300 Сікорського — 1939 рік'], // Sikorsky Archives: 14 Sep 1939
  'fact.cessna': ['Over 44,000 Cessna 172s have been built, more than any other plane','Cessna 172 збудовано понад 44 000, більше за будь-який інший літак'], // Textron Aviation
  'fact.curiosity': ['Curiosity landed on Mars in 2012 and is still driving','Curiosity сів на Марс у 2012 році й досі їздить'], // NASA JPL
  'fact.libertybell': ['The Liberty Bell has not rung since 1846','Дзвін Свободи мовчить із 1846 року'], // US National Park Service
  'fact.horse': ['A horse can doze standing up: its legs lock','Кінь може дрімати стоячи: ноги фіксуються самі'], // stay apparatus, equine anatomy
  'fact.giraffe': ['A giraffe\'s tongue is up to 50 cm long','Язик жирафа завдовжки до 50 см'], // San Diego Zoo: 18–20 in
  'fact.hippo': ['A hippo can hold its breath for 5 minutes','Бегемот затримує дихання на 5 хвилин'], // San Diego Zoo
  'fact.car': ['A car stands parked about 95% of its life','Авто близько 95 % часу стоїть припарковане'], // RAC Foundation, 2012
  'fact.shark': ['A great white has about 300 teeth in rows','Біла акула має близько 300 зубів у кілька рядів'], // National Geographic
  'fact.rhino': ['A rhino\'s horn is keratin, like your nails','Ріг носорога з кератину, як твої нігті'], // WWF
  'fact.elephant': ['An elephant\'s trunk has about 40,000 muscles','У хоботі слона близько 40 000 мʼязів'], // San Diego Zoo
  'fact.trex': ['A T. rex bit with the force of 3.5 tonnes','Сила укусу тиранозавра — 3,5 тонни'], // Bates & Falkingham 2012: 35,000 N
  'fact.orca': ['Orcas swim at up to 56 km/h','Косатки пливуть зі швидкістю до 56 км/год'], // NOAA Fisheries: 34 mph
  'fact.hubble': ['Hubble has made over 1.6 million observations','На рахунку Габбла понад 1,6 мільйона спостережень'], // NASA
  'fact.stonehenge': ['The great stones of Stonehenge have stood for about 4,500 years','Великі камені Стоунхенджа стоять близько 4 500 років'], // English Heritage: raised about 2500 BC
  'fact.excavator': ['An excavator weighs more than three African elephants','Екскаватор важчий за трьох африканських слонів'], // S743 ÷ S92: 21,300 ÷ 6,000 = 3.55
  'fact.lorry': ['A loaded lorry weighs as much as 26 cars','Завантажена фура важить як 26 авто'], // S744 ÷ S90: 40,000 ÷ 1,540 = 25.97
  'fact.bus': ['All 16,000 buses of Shenzhen run on electricity','Усі 16 000 автобусів Шеньчженя їздять на електриці'], // The Guardian, 2018
  'fact.humpback': ['A humpback\'s song can last 20 minutes','Пісня горбатого кита триває до 20 хвилин'], // NOAA Fisheries
  'fact.komodo': ['A Komodo dragon can eat 80% of its own weight in one meal','Комодський варан може зʼїсти за раз 80 % власної ваги'], // Smithsonian National Zoo
  'fact.vasa': ['In 1628 the Vasa sank about 1,300 m into its first voyage','Перше плавання «Васи» 1628 року скінчилося на дні за 1 300 м'], // Vasa Museum
  'fact.b737': ['A Boeing 737 takes off or lands every 1.5 seconds','Boeing 737 злітає або сідає щопівтори секунди'], // Boeing
  'fact.locomotive': ['A French train reached 574.8 km/h in 2007','Рекорд французького потяга — 574,8 км/год, 2007 рік'], // SNCF, TGV record, 3 Apr 2007
  'fact.bluewhale': ['A blue whale\'s heart weighs about 180 kg','Серце синього кита важить близько 180 кг'], // Royal Ontario Museum, 2015
  'fact.liberty': ['The Statue of Liberty\'s copper is 2.4 mm thick','Мідь Статуї Свободи завтовшки 2,4 мм'], // US National Park Service: 3/32 in
  'fact.a380': ['An A380 may carry up to 853 passengers','A380 може взяти на борт до 853 пасажирів'], // Airbus, certified maximum
  'fact.iss': ['The ISS circles the Earth 16 times a day','МКС облітає Землю 16 разів на добу'], // NASA
  'fact.shuttle': ['The Space Shuttles flew 135 missions','Шатли здійснили 135 польотів'], // NASA
  'fact.eiffel': ['The Eiffel Tower gets 60 tonnes of new paint every 7 years','Ейфелеву вежу фарбують кожні 7 років, 60 тонн фарби'], // SETE, toureiffel.paris
  'fact.pisa': ['The Tower of Pisa leans about 4 degrees','Пізанська вежа нахилена приблизно на 4 градуси'], // Opera della Primaziale Pisana
  'fact.titanic': ['Titanic sank 2 hours 40 minutes after the iceberg','Від айсберга до загибелі Титаніка минуло 2 години 40 хвилин'], // Encyclopaedia Britannica
  'fact.carrier': ['About 5,000 sailors live on board a Nimitz carrier','На авіаносці типу Nimitz живе близько 5000 моряків'], // US Navy
  'fact.raccoonfridge': ['Raccoons wet their food to feel it better','Єноти змочують їжу, щоб краще її відчути'], // Iwaniuk & Whishaw, 1999
  'fact.kangaroo': ['A joey lives in the pouch for about 8 months','Кенгуреня живе в сумці близько 8 місяців'], // Australian Museum
  'fact.grizzlylog': ['Grizzlies sleep up to 7 months in winter','Грізлі сплять узимку до 7 місяців'], // US National Park Service
  'fact.grizzlybag': ['A grizzly\'s claws are up to 10 cm long','Пазурі грізлі завдовжки до 10 см'], // US National Park Service: 2–4 in
  'fact.liondips': ['Lions rest up to 20 hours a day','Леви відпочивають до 20 годин на добу'], // Smithsonian National Zoo
  'fact.lionpadel': ['A lion sprints at up to 80 km/h','Лев у ривку розганяється до 80 км/год'], // National Geographic: 50 mph
  'fact.catpiano': ['Cats sleep 12 to 16 hours a day','Коти сплять від 12 до 16 годин на добу'], // ASPCA
  'fact.igloo': ['A polar bear smells a seal 1.6 km away','Білий ведмідь чує нерпу за 1,6 км'], // Polar Bears International: about a mile
  'fact.cowmoon': ['The Moon is 384,400 km away','До Місяця 384 400 км'], // NASA
  'fact.gorillaheli': ['Gorillas build a new nest to sleep in every night','Горили щовечора вʼють собі нове гніздо для сну'], // WWF
  'fact.raccoonheli': ['Raccoons remember how to solve a task for 3 years','Єноти памʼятають, як розвʼязати задачу, 3 роки'], // Davis 1907; Pettit 2010
  'fact.geese': ['Flying in a V, geese go up to 70% further','Летячи клином, гуси долітають до 70 % далі'], // Lissaman & Shollenberger, Science 1970
  'fact.raccoonrover': ['A day on Mars lasts 24 hours 39 minutes','Доба на Марсі триває 24 години 39 хвилин'], // NASA
  'fact.ram': ['Bighorn rams clash heads at up to 32 km/h','Барани-товсторороги бʼються лобами на 32 км/год'], // National Wildlife Federation: 20 mph
  'fact.trojan': ['Virgil tells of the wooden horse of Troy','Про деревʼяного коня Трої розповідає Вергілій'], // Aeneid, book II
  'fact.giraffecrane': ['A giraffe\'s neck has 7 bones, just like yours','У шиї жирафа 7 хребців, як і в тебе'], // San Diego Zoo
  'fact.snail': ['A garden snail covers about 1 mm a second','Садовий равлик проповзає близько 1 мм за секунду'], // Guinness World Records
  'fact.rhinocar': ['A white rhino runs up to 50 km/h','Білий носоріг бігає до 50 км/год'], // WWF
  'fact.panda': ['A giant panda eats up to 38 kg of bamboo a day','Велика панда зʼїдає до 38 кг бамбука на день'], // WWF
  'fact.hippopool': ['Hippos run at up to 30 km/h on land','Бегемоти бігають суходолом до 30 км/год'], // National Geographic
  'fact.frog': ['Some frogs jump 20 times their own length','Деякі жаби стрибають на 20 довжин свого тіла'], // Smithsonian
  'fact.walrus': ['A walrus\'s tusks grow up to 1 m','Бивні моржа виростають до 1 м'], // NOAA Fisheries: 3 ft
  'fact.crab': ['A Japanese spider crab spans up to 3.7 m','Японський краб-павук сягає 3,7 м між лапами'], // Guinness World Records
  'fact.mole': ['A mole digs up to 18 m of tunnel a day','Кріт прокопує до 18 м тунелю на день'], // The Mammal Society
  'fact.gulls': ['Gulls drink sea water: a gland above the eyes takes out the salt','Чайки пʼють морську воду: залоза над очима виводить сіль'], // Schmidt-Nielsen 1958
  'fact.elephantpress': ['An elephant eats up to 150 kg of food a day','Слон зʼїдає до 150 кг їжі на день'], // National Geographic
  'fact.penguins': ['Emperor penguins dive deeper than 500 m','Імператорські пінгвіни пірнають глибше за 500 м'], // British Antarctic Survey
  'fact.trexplank': ['A T. rex\'s arms were only about 1 m long','Передні лапи тиранозавра були лише близько 1 м'], // Natural History Museum, London
  'fact.trextennis': ['T. rex lived 68 to 66 million years ago','Тиранозавр жив 68–66 мільйонів років тому'], // Natural History Museum, London
  'fact.squirrel': ['Squirrels forget many of their nuts, and trees grow from them','Білки забувають багато горіхів, і з них виростають дерева'], // Steele et al.
  'fact.octopus': ['Hubble circles the Earth every 95 minutes','Габбл облітає Землю за 95 хвилин'], // NASA
  'fact.flamingo': ['Flamingos are pink from the food they eat','Фламінго рожеві через їжу, яку їдять'], // San Diego Zoo
  'fact.ostrich': ['An ostrich runs at up to 70 km/h','Страус бігає до 70 км/год'], // San Diego Zoo
  'fact.snake': ['The longest snake ever kept was 7.67 m long','Найдовша змія в неволі мала 7,67 м'], // Guinness World Records
  'fact.croc': ['A saltwater crocodile has the strongest bite ever measured','Гребенястий крокодил має найсильніший виміряний укус'], // Erickson et al. 2012
  'fact.huskies': ['Sled dogs run about 1,600 km in the Iditarod race','На перегонах Iditarod їздові собаки пробігають близько 1600 км'], // Iditarod Trail Committee
  'fact.sloth': ['A three-toed sloth comes down from its tree about once a week','Трипалий лінивець спускається з дерева приблизно раз на тиждень'], // Pauli et al. 2014
  'fact.hamster': ['A hamster runs up to 9 km a night in its wheel','Хомʼяк пробігає в колесі до 9 км за ніч'], // Richter 1927; widely measured
  'fact.mice': ['A mouse\'s heart beats about 600 times a minute','Серце миші бʼється близько 600 разів на хвилину'], // Jackson Laboratory
  'fact.whales': ['A humpback swims up to 8,000 km on its yearly migration','Горбатий кит пропливає до 8000 км щороку'], // NOAA Fisheries
});
