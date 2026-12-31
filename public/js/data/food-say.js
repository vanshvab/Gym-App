/* OVERHUMAN — the words people say about what they ate: the lists domain/food-say.js reads

   Input only, never shown. Three languages, the ones the food base has names in. Every word is written as a stem; `ends`
   is what may follow a stem in that language, so «кав» is «каву» and «кавою» but never «кавун».
     num    number words                       half   what stands for a half in front of a unit or a food
     unit   [the measure, its words]: g kg ml l dl, tbsp tsp spoon, glass cup slice piece handful portion can bottle
     join   ends one food and starts the next  with   may stand inside a food's name, else it splits like join
     less   "without": the word after it is not eaten
     skip   words that are not food            soft   words about a food that change nothing (fresh, home-made)
     not    "did not eat": the words up to the next comma are left out
     day    a day by its distance from today       part  a part of the day: m morning, n midday, e evening, x before sleep
     dadj   "yesterday's", a day only in front of a meal: a dish of yesterday is eaten today
     atPart  "at" only where a part of the day follows the hour · hourW  the word "hour" after a number
     bare   a part of the day only right after a day: "tomorrow morning", never "good morning"
     wday   the days of the week from Monday       mon   the months, in the form said after a number
     wpre   may stand before a day; wnext, wlast: the one to come, the one that has been
     rel    "in two days", "a week ago": in, lead (opens a phrase that ends with ago), ago, days, week · th after a number of the month
     state  how a food was when it was weighed: cold (dry or raw), ready (cooked in any way)
     plain  a word said alone and the food meant: one key is the food, several are a real question (сир: hard or cottage)
   A key is b:<base id> (data/foods.js) or d:<drink id> (CAF_DRINKS, domain/nutrients.js). */
const FOOD_SAY={
  uk:{
    ends:'а я у ю и і ї е є о й ь ою ею єю ом ем єм ям ами ями ах ях ам ів їв ей еві ові ка ки ку кою ок ка ке ко ці ць ий ого ому им их ими ої ій',
    num:{'нуль':0,'один':1,'одна':1,'одне':1,'одну':1,'одного':1,'однієї':1,'два':2,'дві':2,'двох':2,'пара':2,'пару':2,'три':3,'трьох':3,'чотири':4,
      'чотирьох':4,'пʼять':5,'шість':6,'сім':7,'вісім':8,'девʼять':9,'десять':10,'одинадцять':11,'дванадцять':12,'пʼятнадцять':15,
      'двадцять':20,'тридцять':30,'сорок':40,'пʼятдесят':50,'шістдесят':60,'сімдесят':70,'вісімдесят':80,'девʼяносто':90,
      'сто':100,'двісті':200,'триста':300,'чотириста':400,'пʼятсот':500,'шістсот':600,'сімсот':700,'вісімсот':800,
      'півтора':1.5,'півтори':1.5,'чверть':.25},
    half:['пів','половина','половину','половинка','половинку'], halfAfter:['з половиною','і пів'],
    unit:[['g','г гр грам грама грами грамів граму грамм'],['kg','кг кіло кілограм кілограма кілограми'],['ml','мл мілілітр мілілітрів мілілітри'],
      ['l','л літр літра літри літрів'],['tbsp','ст.л. столова_ложка столову_ложку столові_ложки столових_ложок їдальна_ложка'],
      ['tsp','ч.л. чайна_ложка чайну_ложку чайні_ложки чайних_ложок ложечка ложечку ложечки'],['spoon','ложка ложку ложки ложок'],
      ['glass','склянка склянку склянки склянок стакан стакана стакани стаканів стаканчик келих келиха'],
      ['cup','чашка чашку чашки чашок чашечка чашечку горнятко горнятка кружка кружку кухоль'],
      ['slice','скибка скибку скибки скибок скибочка скибочку скибочки шматок шматка шматки шматків шматочок шматочка шматочки кусок куска куски кусочок кусочки долька дольку дольки дольок часточка часточки'],
      ['piece','шт штука штуку штуки штук'],['handful','жменя жменю жмені жмень жменька жменьку'],
      ['portion','порція порцію порції порцій тарілка тарілку тарілки миска миску миски мисочка мисочку'],
      ['can','банка банку банки баночка баночку пачка пачку пачки'],['bottle','пляшка пляшку пляшки пляшечка пляшечку']],
    join:['і','й','та','а','плюс','потім','ще','також','далі','тоді','після'], with:['з','із','зі','на','у','в','під'], less:['без'],
    skip:['я','ми','мені','мій','моя','моє','їв','їла','їли','ззів','ззіла','зʼїв','зʼїла','зʼїли','зїв','зїла','пив','пила','пили','випив','випила','випили','снідав','снідала','обідав','обідала','вечеряв','вечеряла',
      'запиши','запишіть','додай','додати','було','був','була','були','буде','сьогодні','тільки','лише','десь','приблизно','близько','по','ну','так','ось','о','ем','е','будь','ласка','для','до','цей','ця','це','трохи','трошки','взагалі','просто','мабуть','здається','напевно','типу','короче','коротше','отже','зранку','вранці','ввечері','увечері','вдень','кілька','декілька',
      /* the talk around the food in a long sentence (Ivan, 29 Dec: «виділити тільки їжу»): never a food, so never a line */
      'але','а','потім','ще','вже','значить','тож','тому','бо','що','от','ага','ж','же','можливо','він','вона','вони','ти','мама','мами','мамі','тато','тата','друг','подруга',
      'зробила','зробив','приготувала','приготував','купив','купила','хотів','хотіла','хочу','встиг','встигла','поспішав','поспішала','роботу','роботі','тренування','після','перед',
      'планую','запланувати','заплануй','сплануй','буду','будемо','їсти','зʼїм','зʼїмо','випʼю','поїм','внеси','занеси','постав','збережи','щоденник','щоденника','щоденнику','раціон','меню','має','треба','прийом','їжі','їжа','їжу',
      'зʼїсти','випити','поїсти','поїв','поїла','перекусив','перекусила','поснідав','поснідала','пообідав','пообідала','повечеряв','повечеряла'],
    hard:['цільнозерн'],
    state:{cold:['суха','сухе','сухи','сухі','сухо','сирий','сире','сира','сирі','сирих','сирого','сирої','сирою','крупа','крупи'],ready:['варен','зварен','відвар','готов','смажен','запеч','печен','гриль','тушк','тушен']},
    soft:['домашн','свіж','смачн','велик','маленьк','невелик','гаряч','холодн','тепл','середн','звичайн','міцн','один','ціл','готов','стигл','вчорашн','улюблен'],
    not:['не'],
    meal:{b:['на сніданок','сніданок','за сніданком','снідання','до сніданку','для сніданку','у сніданок','в сніданок'],l:['на обід','в обід','у обід','на ланч','ланч','обід','за обідом','в обідню перерву','в обідню пору','в обідній час','в пообідній час','по обіді','після обіду','до обіду','для обіду','за обід'],d:['на вечерю','вечеря','вечерю','за вечерею','до вечері','для вечері','у вечерю','в вечерю'],s:['на перекус','перекус','полуденок','на полуденок','до перекусу','полудник','на полудник','перекусив','перекусила','на другий сніданок','другий сніданок','на підвечірок','підвечірок']},
    day:{'0':['сьогодні','на сьогодні','за сьогодні','на сьогоднішній день'],'-1':['учора','вчора','за вчора','за учора','на вчора','на учора','за вчорашній день'],'-2':['позавчора','за позавчора','на позавчора'],
      '1':['завтра','на завтра','назавтра','на завтрашній день','завтрашній','на завтрашній','у завтрашній','в завтрашній','завтрашнього','завтрашньому','завтрашню','на завтрашню','у завтрашню','завтрашнє'],'2':['післязавтра','на післязавтра']},
    dadj:{'0':['сьогоднішній','сьогоднішню','сьогоднішнього','сьогоднішньої'],'-1':['вчорашній','учорашній','вчорашню','учорашню','вчорашнього','вчорашньої'],'-2':['позавчорашній','позавчорашню']},
    part:{m:['на ранок','зранку','вранці','уранці','ранком','з самого ранку','в першій половині дня','на першу половину дня'],n:['вдень','удень','посеред дня','у другій половині дня','в другій половині дня','на другу половину дня'],e:['на вечір','ввечері','увечері','вечором','під вечір'],x:['на ніч','перед сном','вночі','уночі']},
    wday:['понеділок понеділка понеділку','вівторок вівторка вівторку','середа середу середи середі','четвер четверга четвергу','пʼятниця пʼятницю пʼятниці','субота суботу суботи суботі вихідні вихідних','неділя неділю неділі'],
    wpre:['у','в','на','за','цей','цього','цю','цієї'], wnext:['на','наступний','наступного','наступну','наступної'], wlast:['за','минулий','минулого','минулу','минулої','попередній','попереднього','попередню','попередньої'],
    mon:['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'], th:['го','е','число','числа'], thOnly:['число','числа'],
    rel:{in:['через','за'],lead:[],ago:['тому'],days:['день','дні','днів','дня'],week:['тиждень','тижні','тижнів']},
    at:['о','об','в','у'], atPlain:false, atPart:['на','до'], hourW:['година','годину','годині','години'], halfTo:['пів на'], am:['ранку'], pm:['вечора','дня'],
    hours:[['першій','перша','першу'],['другій','друга','другу'],['третій','третя','третю'],['четвертій','четверта','четверту'],['пʼятій','пʼята','пʼяту'],['шостій','шоста','шосту'],['сьомій','сьома','сьому'],
      ['восьмій','восьма','восьму'],['девʼятій','девʼята','девʼяту'],['десятій','десята','десяту'],['одинадцятій','одинадцята','одинадцяту'],['дванадцятій','дванадцята','дванадцяту']],
    plain:[['яйц яєц яєчк яєчок','b:egg-boil'],['яєчн глазун','b:egg-fry'],['сирник','b:bX930252'],['омлет','b:egg-scr'],['тост грінк','b:bread-w'],['хліб хлібц','b:bread-w'],['цільнозернов_хліб цільнозернов_хлібц','b:bread-ww'],
      ['кав','b:coffee'],['ча чай чає','d:tea'],['зелений_чай зеленого_чаю зеленим_чаєм','d:green'],['еспресо','d:espresso'],['американо','d:americano'],['капучино капучін','d:cappuccino'],['лате латте','d:latte'],['кол кока_кол','d:cola'],
      ['кол_без_цукр кола_зеро коли_зеро колу_зеро','d:cola0'],['енергетик','d:energy'],['вод','b:water'],['молок','b:milk-2'],['кефір','b:kefir'],['йогурт','b:yog-lf'],['грецьк_йогурт','b:gy-0'],['сметан','b:sourcream'],['вершк','b:cream-10'],
      ['масл маслечк вершков_масл','b:butter'],['цукр цукор','b:sugar'],['мед','b:honey'],['сіл солі','b:salt'],['рис','b:rice-w-c'],['гречк гречан_каш','b:buck-c'],['вівсянк вівсян_каш','b:oats-c'],['макарон паст спагет','b:pasta-c'],
      ['картопл картошк картопельк бульб','b:pot-boil'],['пюр пюреш картоплян_пюр','b:mash'],['курк куряч_філ куряч_груд куряч_грудк куряч_грудинк куркою курятин курочк','b:chk-cook'],['індичк індик','b:turkey-c'],['яловичин','b:beef-boil'],['лосос сьомг','b:salmon-c'],['тунц тунец тунець','b:tuna-can'],
      ['креветк креветок','b:shrimp-c'],['творог кисломолочн_сир домашн_сир','b:cottage'],['моцарел','b:mozz'],['помідор томат помідорк','b:tomato'],['огірок огірк огірочк','b:cucumber'],['моркв морков','b:carrot'],['банан бананчик','b:banana'],
      ['яблук яблучк','b:apple'],['апельсин','b:orange'],['мандарин мандаринк','b:mandarin'],['авокадо','b:avocado'],['полуниц','b:strawb'],['чорниц лохин','b:blueb'],['малин','b:raspb'],['мигдал','b:almond'],['волоськ_горіх','b:walnut'],['арахіс','b:peanuts'],['фундук','b:hazelnut'],['кешʼю кешю','b:cashew'],['арахісов_паст','b:pb'],
      ['протеїн протеїнов_коктейл','b:whey'],['майонез','b:mayo'],['кетчуп','b:ketchup'],['гірчиц','b:mustard'],['оливков_олі','b:olive-oil'],['олі соняшников_олі','b:sunfl-oil'],['сал','b:salo'],['вареник','b:varenyky'],['дерун','b:deruny'],['голубц','b:holubtsi'],['млинц млинчик','b:crepes'],['сосиск сосисок','b:frankfurter'],
      ['шинк','b:ham'],['ковбас ковбаск','b:kielbasa'],['броколі','b:broc'],['капуст','b:cabbage'],['квашен_капуст','b:sauerkraut'],['лимон','b:lemon'],['ківі','b:kiwi'],['груш','b:pear'],['виноград','b:grapes'],['фінік','b:dates'],['родзинк','b:raisins'],['кавун','b:watermelon'],
      ['чорн_шоколад','b:darkchoc'],['шоколад шоколадк','b:milkchoc|b:darkchoc'],['тверд_сир','b:gulost'],['сир сирок сирочк','b:gulost|b:cottage|b:mozz'],['сік сок соч','b:orange-j|b:apple-j'],['горіх горішк','b:walnut|b:almond|b:hazelnut'],['каш','b:oats-c|b:buck-c|b:semolina'],['рибк риб','b:salmon-c|b:cod-c|b:tuna-can'],['мʼяс','b:beef-boil|b:pork-tend|b:chk-cook'],['ягід ягод','b:strawb|b:blueb|b:raspb']]
  },
  en:{
    ends:'s es',
    num:{'zero':0,'one':1,'a':1,'an':1,'two':2,'couple':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'eleven':11,'twelve':12,'fifteen':15,'twenty':20,'thirty':30,'forty':40,'fifty':50,'sixty':60,'seventy':70,'eighty':80,'ninety':90,'hundred':100,'quarter':.25},
    half:['half'], halfAfter:['and a half'],
    unit:[['g','g gr gram grams gramme grammes'],['kg','kg kilo kilos kilogram kilograms'],['ml','ml millilitre millilitres milliliter milliliters mil mils'],['l','l litre litres liter liters'],['oz','oz ounce ounces'],
      ['tbsp','tbsp tablespoon tablespoons'],['tsp','tsp teaspoon teaspoons'],['spoon','spoon spoons spoonful spoonfuls'],['glass','glass glasses'],['cup','cup cups mug mugs'],['slice','slice slices bit bits chunk chunks square squares'],
      ['piece','piece pieces pcs pc'],['handful','handful handfuls'],['portion','portion portions serving servings plate plates bowl bowls scoop scoops'],['can','can cans tin tins pack packet packs'],['bottle','bottle bottles']],
    join:['and','plus','then','also','&'], with:['with','on','in'], less:['without','no'],
    skip:['i','we','my','me','ate','eaten','had','have','having','drank','drunk','drink','add','log','please','of','the','some','just','about','around','roughly','maybe','um','uh','so','like','it','was','were','today','to','for','this','that','little','few','got','is','ive','id','really','well','put','plan','planned','will','going','eat','eating','ill','write','down','save','record','diary','want','meal','later','plus'],
    state:{cold:['raw','dry','uncooked'],ready:['cooked','boiled','ready','fried','baked','grilled','roast','steamed','stewed']},
    soft:['fresh','homemade','home','made','big','large','small','medium','hot','cold','warm','nice','plain','regular','strong','whole','ripe','tasty','more'],
    not:['not','didnt','dont','never'],
    meal:{b:['for breakfast','breakfast','at breakfast'],l:['for lunch','lunch','at lunch','lunchtime','at lunchtime','for lunchtime','after lunch'],d:['for dinner','dinner','at dinner','for supper','supper','for tea'],s:['for a snack','as a snack','snack','for snack']},
    day:{'0':['today','for today','tonight','for tonight','this morning','this afternoon','this evening'],'-1':['yesterday','for yesterday','last night'],'-2':['the day before yesterday','day before yesterday'],
      '1':['tomorrow','for tomorrow'],'2':['the day after tomorrow','day after tomorrow','for the day after tomorrow']},
    part:{m:['in the morning','this morning','for the morning'],n:['in the afternoon','this afternoon','in the late afternoon','late afternoon','at noon','at midday'],e:['in the evening','this evening','for the evening','tonight','for tonight','last night'],x:['before bed','before sleep','late at night']},
    dadj:{'0':['todays'],'-1':['yesterdays'],'1':['tomorrows']},
    bare:{m:['morning'],n:['afternoon'],e:['evening','night']},
    wday:['monday mondays','tuesday tuesdays','wednesday wednesdays','thursday thursdays','friday fridays','saturday saturdays weekend','sunday sundays'],
    wpre:['on','for','this'], wnext:['for','next','coming'], wlast:['last','past'],
    mon:['january','february','march','april','may','june','july','august','september','october','november','december'], th:['st','nd','rd','th'], thOnly:[],
    rel:{in:['in'],lead:[],ago:['ago'],days:['day','days'],week:['week','weeks']},
    at:['at'], halfTo:[], halfPast:['half past'], am:['am','a.m.','in the morning'], pm:['pm','p.m.','in the evening','in the afternoon','at night'],
    hours:[['one'],['two'],['three'],['four'],['five'],['six'],['seven'],['eight'],['nine'],['ten'],['eleven'],['twelve']],
    plain:[['egg boiled_egg','b:egg-boil'],['fried_egg','b:egg-fry'],['syrniki quark_pancake cottage_cheese_pancake','b:bX930252'],['scrambled_egg omelette omelet','b:egg-scr'],['toast white_toast','b:bread-w'],['bread','b:bread-w'],['coffee black_coffee','b:coffee'],['tea black_tea','d:tea'],['green_tea','d:green'],['espresso','d:espresso'],['americano','d:americano'],['cappuccino','d:cappuccino'],['latte','d:latte'],['cola coke coca_cola','d:cola'],['coke_zero diet_coke','d:cola0'],['energy_drink','d:energy'],
      ['water','b:water'],['milk','b:milk-2'],['kefir','b:kefir'],['yogurt yoghurt','b:yog-lf'],['greek_yogurt greek_yoghurt','b:gy-0'],['sour_cream','b:sourcream'],['butter','b:butter'],['sugar','b:sugar'],['honey','b:honey'],['salt','b:salt'],['rice white_rice','b:rice-w-c'],['brown_rice','b:rice-b-c'],['buckwheat','b:buck-c'],['porridge oatmeal','b:oats-c'],['oats','b:oats-r'],['pasta spaghetti macaroni','b:pasta-c'],
      ['potato potatoes boiled_potato boiled_potatoes','b:pot-boil'],['baked_potato jacket_potato','b:pot-bake'],['mashed_potato mashed_potatoes mash','b:mash'],['sweet_potato sweet_potatoes','b:spot-bake'],['chicken chicken_breast grilled_chicken','b:chk-cook'],['turkey','b:turkey-c'],['salmon','b:salmon-c'],['tuna','b:tuna-can'],['shrimp prawn','b:shrimp-c'],['cod','b:cod-c'],['cottage_cheese','b:cottage'],['mozzarella','b:mozz'],['cheddar','b:cheddar'],['cheese','b:cheddar'],
      ['tomato tomatoes','b:tomato'],['cucumber','b:cucumber'],['carrot','b:carrot'],['banana','b:banana'],['apple','b:apple'],['orange','b:orange'],['mandarin tangerine','b:mandarin'],['avocado','b:avocado'],['strawberry strawberries','b:strawb'],['blueberry blueberries','b:blueb'],['raspberry raspberries','b:raspb'],['almond','b:almond'],['walnut','b:walnut'],['peanut','b:peanuts'],['cashew','b:cashew'],['peanut_butter','b:pb'],['almond_butter','b:almondbutter'],
      ['protein whey protein_powder protein_shake whey_protein','b:whey'],['mayo mayonnaise','b:mayo'],['ketchup','b:ketchup'],['mustard','b:mustard'],['olive_oil','b:olive-oil'],['ham','b:ham'],['bacon','b:bacon-c'],['sausage hot_dog','b:frankfurter'],['broccoli','b:broc'],['spinach','b:spinach'],['jam','b:jam'],['hummus','b:hummus'],['grape','b:grapes'],['kiwi','b:kiwi'],['pear','b:pear'],['lemon','b:lemon'],['pancake','b:crepes'],['orange_juice','b:orange-j'],['apple_juice','b:apple-j'],
      ['dark_chocolate','b:darkchoc'],['chocolate','b:milkchoc|b:darkchoc'],['juice','b:orange-j|b:apple-j'],['nuts mixed_nuts','b:walnut|b:almond|b:peanuts'],['fish','b:salmon-c|b:cod-c|b:tuna-can'],['meat','b:beef-boil|b:pork-tend|b:chk-cook'],['berry berries','b:strawb|b:blueb|b:raspb']]
  },
  no:{
    ends:'en et er ene ne n r s e a t',
    num:{'null':0,'en':1,'ei':1,'et':1,'ett':1,'én':1,'to':2,'par':2,'tre':3,'fire':4,'fem':5,'seks':6,'sju':7,'syv':7,'åtte':8,'ni':9,'ti':10,'elleve':11,'tolv':12,'femten':15,'tjue':20,'tretti':30,'førti':40,'femti':50,'seksti':60,'sytti':70,'åtti':80,'nitti':90,'hundre':100,'halvannen':1.5,'halvannet':1.5,'kvart':.25},
    half:['halv','halvt','halve'], halfAfter:['og en halv','og et halvt'],
    unit:[['g','g gram grammer'],['kg','kg kilo kilogram'],['ml','ml milliliter'],['dl','dl desiliter'],['l','l liter'],['tbsp','ss spiseskje spiseskjeer'],['tsp','ts teskje teskjeer'],['spoon','skje skjeer'],['glass','glass glasset'],['cup','kopp kopper krus'],
      ['slice','skive skiver bit biter stykke stykker rute ruter'],['piece','stk stykk'],['handful','neve never håndfull'],['portion','porsjon porsjoner tallerken tallerkener bolle skål skåler'],['can','boks bokser pakke pakker beger begre'],['bottle','flaske flasker']],
    join:['og','pluss','så','deretter','samt'], with:['med','på','i','til'], less:['uten'],
    skip:['jeg','vi','har','hadde','spist','spiste','drakk','drukket','legg','noter','litt','av','cirka','ca','omtrent','kanskje','det','var','bare','også','den','de','min','mitt','mine','noen','eh','øh','dag','nå','takk','ring','skriv','opp','planlegg','skal','vil','spise','drikke','sett','inn','dagbok','dagboka','måltid'],
    state:{cold:['ra','torr','ukokt'],ready:['kokt','stekt','grillet','bakt','ferdig','dampet']},
    soft:['fersk','hjemmelaget','hjemmelagd','stor','liten','lite','små','store','varm','kald','vanlig','sterk','svart','hel','helt','fin','fint','god','moden'],
    not:['ikke'],
    meal:{b:['til frokost','frokost'],l:['til lunsj','lunsj'],d:['til middag','middag','til kvelds','kvelds'],s:['til mellommåltid','mellommåltid','som snack','snack']},
    day:{'0':['i dag','for i dag','i kveld','i morges','i ettermiddag'],'-1':['i går','for i går'],'-2':['i forgårs'],'1':['i morgen','til i morgen','for i morgen'],'2':['i overmorgen','overmorgen','til overmorgen']},
    part:{m:['om morgenen','i morges'],n:['midt på dagen','på dagen','om formiddagen','om ettermiddagen','i ettermiddag'],e:['om kvelden','på kvelden','i kveld'],x:['før leggetid','før sengetid','om natta','om natten']},
    dadj:{'0':['dagens'],'-1':['gårsdagens'],'1':['morgendagens']},
    bare:{m:['tidlig','morgen'],n:['ettermiddag'],e:['kveld']},
    wday:['mandag','tirsdag','onsdag','torsdag','fredag','lørdag','søndag'],
    wpre:['på','til','for','nå'], wnext:['på','til','neste','kommende'], wlast:['forrige','sist','siste'],
    mon:['januar','februar','mars','april','mai','juni','juli','august','september','oktober','november','desember'], th:[], thOnly:[],
    rel:{in:['om'],lead:['for'],ago:['siden'],days:['dag','dager'],week:['uke','uker']},
    at:['klokka','klokken','kl','kl.'], halfTo:['halv'], am:['om morgenen'], pm:['om kvelden','om ettermiddagen'],
    hours:[['ett','en'],['to'],['tre'],['fire'],['fem'],['seks'],['sju','syv'],['åtte'],['ni'],['ti'],['elleve'],['tolv']],
    plain:[['egg kokt_egg kokte_egg','b:egg-boil'],['speilegg stekt_egg stekte_egg','b:egg-fry'],['eggerøre omelett','b:egg-scr'],['brødskive brød loff toast ristet_brød','b:bread-w'],['grovbrød grov_brødskive grove_brødskiver','b:bread-ww'],['knekkebrød','b:knekkebrod'],['kaffe','b:coffee'],['te','d:tea'],['grønn_te','d:green'],['espresso','d:espresso'],['americano','d:americano'],['cappuccino','d:cappuccino'],['latte kaffe_latte','d:latte'],['cola','d:cola'],['cola_zero pepsi_max','d:cola0'],['energidrikk','d:energy'],
      ['vann','b:water'],['melk','b:milk-2'],['lettmelk','b:milk-1'],['helmelk','b:milk-32'],['skummetmelk skummet_melk','b:milk-0'],['kefir','b:kefir'],['yoghurt jogurt','b:yog-lf'],['gresk_yoghurt','b:gy-0'],['rømme','b:sourcream'],['smør','b:butter'],['sukker','b:sugar'],['honning','b:honey'],['salt','b:salt'],['ris','b:rice-w-c'],['bokhvete','b:buck-c'],['havregrøt grøt','b:oats-c'],['havregryn','b:oats-r'],['pasta spagetti makaroni','b:pasta-c'],
      ['potet kokt_potet kokte_poteter','b:pot-boil'],['potetmos','b:mash'],['søtpotet','b:spot-bake'],['kylling kyllingfilet kyllingbryst','b:chk-cook'],['kalkun','b:turkey-c'],['laks','b:salmon-c'],['røkelaks','b:salmon-sm'],['tunfisk','b:tuna-can'],['reke','b:shrimp-c'],['torsk','b:cod-c'],['cottage_cheese','b:cottage'],['mozzarella','b:mozz'],['brunost','b:brunost'],['ost gulost hvitost','b:gulost'],['tomat','b:tomato'],['agurk','b:cucumber'],['gulrot gulrøtter','b:carrot'],['banan','b:banana'],['eple','b:apple'],['appelsin','b:orange'],
      ['mandarin','b:mandarin'],['klementin','b:clementine'],['avokado avocado','b:avocado'],['jordbær','b:strawb'],['blåbær','b:blueb'],['bringebær','b:raspb'],['mandel mandler','b:almond'],['valnøtt valnøtter','b:walnut'],['peanøtt peanøtter','b:peanuts'],['cashewnøtt cashewnøtter','b:cashew'],['peanøttsmør','b:pb'],['proteinpulver protein proteinshake','b:whey'],['majones','b:mayo'],['ketsjup ketchup','b:ketchup'],['sennep','b:mustard'],['olivenolje','b:olive-oil'],['skinke','b:ham'],['bacon','b:bacon-c'],['pølse','b:frankfurter'],
      ['makrell_i_tomat','b:mackerel-tom'],['leverpostei','b:liverpate'],['brokkoli','b:broc'],['spinat','b:spinach'],['syltetøy','b:jam'],['druer drue','b:grapes'],['kiwi','b:kiwi'],['pære','b:pear'],['sitron','b:lemon'],['pannekake','b:crepes'],['vaffel vafler','b:waffle'],['appelsinjuice','b:orange-j'],['eplejuice','b:apple-j'],['mørk_sjokolade','b:darkchoc'],['kvikk_lunsj','b:milkchoc'],
      ['sjokolade','b:milkchoc|b:darkchoc'],['juice','b:orange-j|b:apple-j'],['nøtt nøtter','b:walnut|b:almond|b:peanuts'],['fisk','b:salmon-c|b:cod-c|b:tuna-can'],['kjøtt','b:beef-boil|b:pork-tend|b:chk-cook'],['bær','b:strawb|b:blueb|b:raspb']]
  }
};
/* The measures above as the units foods carry (data/foods.js): the first a food has is the one meant. */
const FOOD_SAY_UNITS={tbsp:['ст. л.'],tsp:['ч. л.'],spoon:['ст. л.','ч. л.'],glass:['склянка','стакан','чашка'],cup:['чашка','склянка','стакан'],
  slice:['скибка','долька'],piece:['шт','скибка','долька'],handful:['жменя'],portion:['порція'],can:['банка'],bottle:['пляшка'],
  spoons:['ст. л.','ч. л.']};

/* What to say, by example (ui/screen-say.js): shown one at a time while the microphone listens, in this order, which
   teaches: an amount and a food · several foods · the measures of a kitchen · the exact kind · a drink. Three sets, by
   the hour: morning, day, evening. test/food-say.test.js reads every one and wants every food found, nothing asked. */
const SAY_TIPS={
  uk:{
    m:['Сто грамів вівсянки й банан','Два яйця, тост і кава з молоком','Пів банана й жменя мигдалю','Грецький йогурт, ложка меду','Чай без цукру і яблуко'],
    d:['Двісті грамів гречки й куряче філе','Борщ, хліб і сметана','Тарілка борщу й скибка хліба','Цільнозерновий хліб, дві скибки','Склянка кефіру'],
    e:['Сто пʼятдесят грамів лосося й рис','Омлет, помідор і огірок','Склянка кефіру й жменя фундука','Кисломолочний сир, сто грамів','Чашка зеленого чаю']},
  en:{
    m:['A hundred grams of porridge and a banana','Two eggs, toast and coffee with milk','Half a banana and a handful of almonds','Greek yoghurt, a spoon of honey','Tea without sugar and an apple'],
    d:['Two hundred grams of chicken and rice','Borscht, bread and sour cream','A bowl of rice and a slice of bread','Wholemeal bread, two slices','A glass of kefir'],
    e:['A hundred and fifty grams of salmon and potatoes','Omelette, tomato and cucumber','A glass of milk and a handful of almonds','Cottage cheese, a hundred grams','A cup of green tea']},
  no:{
    m:['Hundre gram havregrøt og en banan','To egg, brødskive og kaffe med melk','En halv banan og en neve mandler','Gresk yoghurt, en skje honning','Te uten sukker og et eple'],
    d:['To hundre gram kylling og ris','Laks, potet og agurk','En tallerken ris og en skive brød','Grovbrød, to skiver','Et glass melk'],
    e:['Hundre og femti gram laks og potet','Omelett, tomat og agurk','Et glass melk og en neve mandler','Cottage cheese, hundre gram','En kopp grønn te']}
};
/* The owner's check of the recogniser (ui/screen-voice.js): ten sentences to read aloud, hard ones among them. */
const VOICE_TEN={
  uk:['Два яйця, тост і кава з молоком','Двісті грамів курки й гречка','Сирники зі сметаною','Пів банана і склянка кефіру','Тарілка борщу й скибка хліба',
    'Вчора на вечерю сто пʼятдесят грамів рису','Десять вареників з картоплею','Жменя мигдалю і яблуко','Омлет, помідор і огірок','Деруни і чай без цукру'],
  en:['Two eggs, toast and coffee with milk','Two hundred grams of chicken and buckwheat','Cottage cheese and a spoon of honey','Half a banana and a glass of kefir','A bowl of rice and a slice of bread',
    'Yesterday for dinner a hundred and fifty grams of salmon','Peanut butter on toast','A handful of almonds and an apple','Omelette, tomato and cucumber','Porridge with blueberries and tea without sugar']
};
