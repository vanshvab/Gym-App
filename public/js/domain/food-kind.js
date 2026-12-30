/* OVERHUMAN — which picture a food gets
   A food name, in whatever language the shop or the database wrote it, mapped
   to one of the illustrations in data/food-icons.js. The names that come in
   are Norwegian shop names ("Coop Kjøttdeig Av Svin 9%"), English database
   names ("Chicken Breast Grilled"), Ukrainian and Russian packet names
   ("КРУПА МАННА"), so every rule carries all four.

   Order matters: the first rule that matches wins, and the specific ones come
   first — "appelsinjuice" is a juice before it is an orange, "kyllingpålegg"
   is chicken, "sjokolademelk" is milk, not chocolate. Anything that matches
   nothing gets the plate, which is what MacroFactor does too.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
const FOOD_KIND_RULES=[
  /* sweets that are named like drinks: Haribo Milkshakes are gummies */
  ['candy',/haribo|vingummi|seigmenn|gummy|gummies|жуйк/],
  /* ---------- the longer list (data/foods-more.js, 23 Dec) ----------
     Its names are ours, in English and Ukrainian, so these say what each dish is before a word of its filling can:
     "Burrito with beef and cheese" is a burrito, "Морський язик" a fish and no морс. A food with no picture near
     enough (papaya, artichoke, spring rolls' cousins) keeps the plate; the list is in docs/team/handoffs/food-base.md. */
  ['shawarma',/^kebab wrap/],
  ['gratin',/^картопляний гратен/],
  ['chia',/чіа-пудинг/],
  ['cocktail-glass',/^(bloody mary|gin and tonic|margarita|mimosa|mojito|old fashioned|moscow mule|rum and cola|piña colada|tequila sunrise|long island|sangria|vermouth|кривава мері|джин-тонік|маргарита коктейль|мімоза|мохіто|олд-фешен|московський мул|ром із колою|піна колада|текіла санрайз|лонг-айленд|сангрія|вермут)/],
  ['tumbler-glass',/^(spirits|brandy|whisky|whiskey|gin|rum|vodka|tequila|sake|(coffee |cream )?liqueur|міцний алкоголь|бренді|віскі|джин|ром|горілка|текіла|саке|лікер)( |$)/],
  ['vinegar',/(wine|cider) vinegar|^(яблучний )?оцет/],
  ['wine-glass',/(^| )вино( |$)|^(портвейн|глінтвейн|сидр|cider)|sparkling wine/],
  ['bottle-water',/^тонік|hard seltzer|хард-зельцер/],
  ['can-soda',/ginger ale|імбирний ель|bitter lemon|гірким лимоном|fizzy fruit|газований фруктовий/],
  ['juice-berry',/fruit squash|^морс( |$)|grape juice|виноградний сік/],
  ['juice-bottle',/pineapple juice|ананасовий сік/],
  ['juice-apple',/apple nectar|яблучний нектар/],
  ['beer-mug',/malt drink|солодовий напій/],
  ['bubble-tea',/bubble tea|бабл-ті/],
  ['juice-bottle',/kombucha|комбуча/],
  ['shaker',/^молочний коктейль/],
  ['powder-tub',/^суха молочна сироватка|(^| )(dry|fresh|nutritional) yeast|^(харчові )?дріжджі|baking powder|розпушувач/],
  ['milk-carton',/^whey$|^молочна сироватка|^молоко з какао/],
  ['americano-milk',/café au lait/],
  ['latte',/caffè mocha|мокачино/],
  ['cream-carton',/coffee whitener|^cream( |$)(?!cake|sponge|crackers|cheese|of)|whipped cream|(soy|oat) cream( |$)|^(рослинні |вівсяні |соєві )?вершки( |$)/],
  ['sour-cream',/крем-фреш/],
  ['bowl-with-spoon',/overnight oats|вівсянка нічна/],
  /* sweets and bakery */
  ['sugar',/^(fructose|glucose dextrose|icing sugar|фруктоза|глюкоза|цукрова пудра)/],
  ['syrup',/molasses|меляса|(caramel|chocolate|vanilla) sauce|(карамельний|шоколадний|ванільний) соус/],
  ['jar-pb',/chocolate spread|шоколадна паста|шоколадно-горіхова|cashew butter|паста з кеш|sunflower seed spread|паста з насіння/],
  ['jar-almond',/^almond spread/],
  ['jar-jam',/plum butter|повидло|orange marmalade/],
  ['ice-cream',/ice cream (cone|sandwich|in )|chocolate ice cream|морозиво (в|між) |морозиво шоколадне|gelato|джелато|frozen yogurt|заморожений йогурт|ice lolly|фруктовий лід/],
  ['bonbon',/filled chocolates|chocolate puffed rice|шоколадні кульки/],
  ['chocolate-bar',/(chocolate|wafer|marzipan) bar( |$)|батончик (із|з) (карамел|арахіс|кокос)|вафельний батончик|марципан у шоколаді|caramels in chocolate|chocolate-coated marshmallow|зефір у шоколаді|delfiakake|дельфіакаке/],
  ['protein-bar',/(nutrition|fruit|muesli) bar|фруктовий батончик|батончик (мюслі|спортивного)/],
  ['candy',/^(caramels(?! in)|pastilles|liquorice sweet|chewing gum|marshmallows|marzipan|nougat with nuts|карамель м.яка|пастилки|лакриця солодка|жувальна гумка|маршмелоу|марципан|нуга)( |$)/],
  ['cookie',/berlinerkrans|берлінеркранс|^goro|^горо |krumkak|крумкаке|sandkak|сандкакер|biscotti|біскоті|macaroon|^meringue|^безе|kransekake|крансекаке|какеменн|(butter|oat) biscuits|nut cookies|sandwich biscuits|ginger nuts|^(кокосове |імбирне )?печиво/],
  ['waffle',/wafer biscuits/],
  ['sandwich',/english muffin|англійський мафін/],
  ['cupcake',/muffin|мафін|cupcake|капкейк|brownie|брауні|^(pound|marble|banana) cake|^кекс( |$)|банановий кекс/],
  ['pie',/^(apple (cake|crumble|pie|strudel)|berry crumble|lemon (tart|meringue pie)|cheesecake|german cheesecake|quiche|chicken pot pie|tart shell|swedish almond tart|яблучний (пиріг|кекс)|штрудель|крамбл|лимонний (пиріг|тарт)|чизкейк|пиріг із (кварком|куркою)|кіш |корзинка з тіста|мазарин)/],
  ['birthday-cake',/^((chocolate|carrot|cream|cream sponge|sponge|napoleon|syrup|success|kvæfjord|honey|crumble) cake|chocolate (fondant|buttercream)|swiss roll|tiramisu|trifle|pavlova|шоколадний (торт|пиріг|фондан)|крем шоколадний|морквяний (торт|пиріг)|бісквіт|рулет бісквіт|тістечко наполеон|пиріг (на сиропі|зі штрейз)|мигдальний торт|квефіордкаке|медовий пряничний|тірамісу|трайфл|павлова)/],
  ['yogurt-cup',/drinking yogurt|йогурт питний|^(caramel|vanilla|chocolate) pudding|mousse|(^| )мус( |$)|panna cotta|панакота|crème brûlée|крем-брюле|^vanilla custard|^крем (заварний|ванільний)|^jelly dessert|^желе$|eggedosis|гоголь-моголь|^пудинг (карамельний|шоколадний|ванільний)|^карамельний пудинг|multekrem|мультекрем|^rice cream|^рисовий (десерт|крем)|tzatziki|дзадзікі/],
  ['doughnut',/berliner|берлінер|doughnut|пончик/],
  ['croissant',/croissant|круасан|^((white|coarse) roll|sweet bun|saffron bun|raisin bun|bun with chocolate|bao bun|brioche|danish pastry|scones|quark stollen|school bun|бріош|данська слойка|слойка|скони|штолен|сколеболле)|^булочка (бао|біла|цільнозернова|здобна|із шафраном|з родзинками|з шоколадом)/],
  ['bread',/^(rusks|sweet white rusks|breadcrumbs|french toast|protein bread|julekake|christmas cake with dried|сухар|панірувальні|французькі тости|хліб протеїновий|юлекаке)/],
  ['bread-grain',/coarse bread|хліб із борошна/],
  ['bread-rye',/пумпернікель/],
  ['baguette-bread',/breadsticks|грісіні/],
  ['burger-bun',/hot dog bun|булочка для хот-дога/],
  /* made dishes, by what they are */
  ['pizza',/(^| )(pizza|піца|піци)( |$)|calzone|кальцоне|tarte flambée|фламкухен|lahmacun|лахмаджун/],
  ['compote',/^(rosehip|rhubarb) soup|^кисіль|^суп із ревеню/],
  ['ramen',/^(pho|ramen|рамен) |^суп фо|instant noodle|швидкого приготування|chicken noodle soup|курячий суп із локшиною/],
  ['veg-mix',/^(soup|wok) vegetables|^овочі для|vegetable tempura|темпура з овочів/],
  ['steaming-bowl',/(^| )soup( |$)|(^| )(тако-|крем-)?суп(-пюре)?( |$)|minestrone|мінестроне|gazpacho|гаспачо|bouillabaisse|буябес|chowder|чаудер|bouillon|meat stock|^бульйон/],
  ['pelmeni',/tortellini|тортеліні|ravioli|равіолі/],
  ['dumpling',/dumplings|дамплінги|кнедлі/],
  ['noodles',/(egg|glass|wheat) noodles|^локшина (яєчна|пшенична)|фунчоза|lo mein|ло-мейн|chow mein|чоу-мейн|pad thai|пад-тай/],
  ['curry-rice',/(chicken|beef|vegetable|lentil) curry|^(курка|яловичина) карі|^овочеве карі|^карі із|butter chicken|мург-махані|курка у вершково-томатному/],
  ['pot-of-food',/(^| )stew( |$)|^рагу|^goulash$|^гуляш$|bourguignon|бургундськ|stroganoff|бефстроганов|ratatouille|рататуй|bigos|бігос|chili con carne|^чилі |white chilli|coq au vin|кок-о-вен|fricassee|фрикасе|^hash with|пюттіпанна|^pilaf|bidos|бідос|^тріска тушкована/],
  ['shallow-pan-of-food',/paella|паель|jambalaya|джамбалая/],
  ['cooked-rice',/biryani|біряні|fried rice|смажений рис|risotto|різото|rice pilaf|^rice paper|^рисовий папір|^porridge rice/],
  ['burrito',/burrito|буріто|fajita|фахіта|enchilada|енчилада|quesadilla|кесадилья|spring roll|спринг-рол|^(ham|chicken salad|tuna salad) wrap|^wrap with|^рол (із|зі) /],
  ['taco',/^taco (?!sauce)|^тако( |$)/],
  ['tortilla',/^nachos|^начос/],
  ['cutlet',/burger patty|котлета для бургера|^вегетаріанська котлета|patties|(mackerel|herring) fish cakes|plant-based balls|^котлети |тюфтельки|chicken kyiv|vegetable fritters/],
  ['hamburger',/burger(?! bun)( |$)|бургер( |$)|grilled chicken sandwich/],
  ['falafel',/falafel|фалафель/],
  ['sandwich',/^(club sandwich|panini|baguette with|white baguette|croque|(ham|turkey) sub |bruschetta|клаб-сендвіч|паніні|багет (із|з) |крок-месьє|саб-сендвіч|брускета)/],
  ['sausage',/bratwurst|братвурст|currywurst|каррівурст|salsiccia|сальсич|merguez|мергез|corn dog|корн-дог/],
  ['spaghetti',/^(pasta (arrabbiata|bolognese|carbonara|with|salad)|fresh pasta|macaroni cheese|cannelloni|gnocchi|паста (арабіата|болоньєзе|карбонара|з томатним|свіжа)|макарони (із|безглют)|салат із макаронів|канелоні|ньокі)/],
  ['salad-olivier',/^(russian|italian) salad|^овочевий салат із майонезом|^італійський салат|^яєчний салат/],
  ['salad-vinaigrette',/^салат із буряка/],
  ['salad-caesar',/^салат із курки/],
  ['mayo',/(french|salad) dressing|^заправка|aioli|айолі|remoulade|ремулад/],
  ['green-salad',/(crab stick|prawn|tuna|herring) salad|^salad with|^салат (із|з) (креветок|тунця|оселедцем|крабових|куркою)|^caprese|^капрезе|tabbouleh|табуле/],
  ['stuffed-flatbread',/börek|(^| )бурек|samosa|самоса|empanada|емпанада|spanakopita|спанакопіта/],
  ['sushi',/nigiri|нігірі|sashimi|сашимі/],
  ['sushi-rolls',/(^| )(maki|макі)( |$)/],
  ['egg-fried',/huevos|уевос/],
  ['egg-boiled',/^stuffed eggs|^яйця фаршировані/],
  ['holubtsi',/stuffed vine|долма/],
  ['bell-pepper',/^stuffed peppers|^перець фарширований|^red pepper|^перець червоний/],
  ['syrnyky',/quark pancakes|^сирні оладки/],
  ['nalysnyky',/^crêpe with|^млинець із/],
  ['pancakes',/^(american|wholemeal|sweet potato) pancakes|^blini|^оладки|^овочеві оладки|vegetable rösti|панкейк|^млинці з цільно/],
  /* cheese, meat, fish */
  ['mozzarella',/mozzarella sticks|^сирні палички в/],
  ['ketchup',/cheddar sauce|sweet chilli sauce/],
  ['cheese-wedge',/gorgonzola|roquefort|stilton|gruyère|manchego|paneer|appenzeller|pultost|^сирн(е|і) (фондю|суфле|тістечка|палички)/],
  ['white-fish',/^(pike|perch|carp|turbot|arctic char|ling|tusk|pollack|eel|sole|wolffish|monkfish|redfish|swordfish|plaice|pike-perch|hake|щука|окунь|короп|тюрбо|голець|мольва|менек|поллак|вугор|морський (язик|чорт|окунь)|зубатка|риба-меч|камбала|stockfish|стокфіск)( |$)/],
  ['fish',/ceviche|севіче|^ікра пінагора/],
  ['can-tuna',/^anchovies|^анчоуси|^сардини в олії|^snails|^(artichoke hearts|bamboo shoots)/],
  ['fish-silver',/^sardines (raw|grilled)|rollmops/],
  ['oyster',/^(oysters|mussels|scallops|устриці|мідії|морські гребінці)( |$)/],
  ['squid',/^(squid|octopus|кальмар|восьминіг|кільця кальмара)/],
  ['lobster',/^(lobster|омар)/],
  ['crab',/^(crab|краб)/],
  ['shrimp',/prawn|креветк|креветок/],
  ['ham',/bayonne|байонськ|luncheon meat|ланчен-міт/],
  ['bacon',/pancetta|панчета/],
  ['kovbasa',/chorizo|чорізо|mortadella|мортадела|(^| )coppa|^коппа|bologna sausage|falukorv|^cured sausage|^dry-cured sausage/],
  ['veal',/^(теляч\S+ (ескалоп|відбивна)|рулет телячий)/],
  ['poultry-leg',/^(duck|goose|pheasant|ptarmigan|peking duck|boiling hen|poultry gizzards|quail cooked|качка|качина|гуска|фазан|біла куріпка|курка супова|шлунки птиці|перепілка)( |$)/],
  ['chicken-breast',/^breaded chicken fillet/],
  ['cut-of-meat',/^(rabbit|hare|roe deer|wild boar|heart|kidneys|tripe|oxtail|кролик|заєць|козуля|дикий кабан|серце|нирки|рубець|яловичий хвіст|китове|конина|язик яловичий|яловиче серце|яловичі щоки|ялович\S+ (грудинка|вирізка|стриплойн|веллінгтон)|ростбіф|м.ясний хліб)( |$)/],
  ['tofu',/mycoprotein|мікопротеїн|seitan|сейтан/],
  /* vegetables, fruit, grain, spices */
  ['cabbage',/brussels sprouts|pak choi|kimchi|кімчі|kohlrabi|кольрабі/],
  ['radish',/(^| )(swede|turnip)( |$)|брукв|(^| )ріпа( |$)/],
  ['carrot',/^parsnip|^пастернак/],
  ['celery',/celeriac|rhubarb raw|^ревінь|^fennel|^фенхель/],
  ['herbs',/^(thyme|bay leaf|чебрець|лавровий)/],
  ['leafy-green',/^(chard|sorrel|nettles|radicchio|chicory|watercress|lamb.s lettuce|мангольд|щавель|кропива|радикіо|цикорій салатний|крес-салат|польовий салат)|(alfalfa|bean) sprouts|паростки (люцерни|машу)/],
  ['mushroom',/chanterelle|лисички|morels|зморшки|shiitake|шіїтаке|oyster mushrooms|гливи|^білі гриби|^гриби|^(mushroom|печериці) /],
  ['green-beans',/^okra|^бамія/],
  ['hot-pepper',/red chilli|jalapeño|халапеньйо/],
  ['bell-pepper-yellow',/^yellow pepper/],
  ['spices',/^(paprika powder|turmeric|cardamom|cumin|caraway|nutmeg|паприка мелена|куркума|кардамон|зіра|кмин|мускатний)/],
  ['chestnut',/chestnut|каштан/],
  ['pumpkin',/butternut/],
  ['onion',/^цибуля хрустка|^shallot/],
  ['olive',/^оливки зелені/],
  ['peach',/nectarine|нектарин/],
  ['plum',/мірабель/],
  ['orange',/kumquat|кумкват/],
  ['banana',/^plantain|^плантан/],
  ['currant',/currants( |$)|^порічки/],
  ['currant',/^rowan|^горобина/],
  ['blueberries',/^(elderberries|crowberries|chokeberries|бузина|водянка|чорноплідна)/],
  ['dried-fruit',/apples dried|goji|годжі/],
  ['dates',/date balls|фінікові/],
  ['avocado',/guacamole|гуакамоле/],
  ['beans',/^(соя|маш|боби|люпин|lupin) |beans in chilli/],
  ['lentils',/чипси із сочевиці/],
  ['butter',/(^| )ghee|(^| )гхі|margarine|маргарин|^butter unsalted/],
  ['oil-bottle',/linseed oil|олія лляна/],
  ['soy-sauce',/(fish|oyster|hoisin|worcestershire|teriyaki) sauce|(рибний|устричний|вустерський) соус|соус (хойсин|теріякі)/],
  ['salsa',/taco sauce|соус для тако|ajvar|айвар/],
  ['barley',/pearled spelt|^спельта/],
  ['cereal-box',/biscuit cereal|bran cereal|подушечки з|wheat and rice flakes|пшенично-рисові|oat (rings )?cereal|вівсяні кільця|хрустке мюслі|пластівці з чотирьох|пластівці з висівок/],
  ['sheaf-of-rice',/^wheat (bran(?! cereal)|germ|grain)|^висівки( |$)|^зародки|^пшениця|potato starch|cornmeal/],
  ['rice-cakes',/^corn cakes|^кукурудзяні хлібці/],
  ['crispbread',/^хлібці з насінням/],
  ['flatbread',/^(naan|наан|focaccia|фокача|chapati|чапаті|wheat flatbread|пшеничний плаский|м.який пшеничний корж)/],
  ['pretzel',/^солона соломка/],
  /* packets named after what is in them: tuna in water is a tin, not water;
     strawberry jam is a jar, not a strawberry */
  ['can-tuna',/тун(ець|ец|ця) (у|в) (власн|олі|вод|масл|соб)|tuna.*(can|water|oil|brine)|canned (tuna|fish|mackerel|sardine)|tunfisk(?!.*(loin|steak|biff|filet))|makrell i tomat|sardin|^(?!.*(томат|tomat|кукурудз|mais|corn|квасол|bean|bønn|нут|kikert|chickpea|горош|овоч|фрукт|ананас|персик)).*консерв/],
  ['jar-almond',/almond butter|mandelsmør|мигдальн\S* (паст|масл)/],
  ['jar-pb',/peanut butter|peanøttsmør|арахісова паста|nut butter|nøttesmør|nutella|tahini|тахіні/],
  /* an oil is a bottle, not the avocado or the corn it was pressed from */
  ['oil-avocado',/avocado oil|avokadoolje|олія \S*авокадо|(^| )олі\S* (з )?авокадо/],
  ['oil-coconut',/coconut oil|kokosolje|кокосов\S* (олі|масл)|(^| )олі\S* кокос/],
  ['oil-sunflower',/(sunflower|corn|sesame|canola|rapeseed)( canola)? oil|solsikkeolje|rapsolje|maisolje|(соняшников|ріпаков|кукурудзян|кунжутн|рослинн)\S* олі|(^| )олі\S* (соняшник|ріпак|кукурудз|кунжут|рослин)|(подсолнечн|растительн)\S* масл/],
  ['jar-jam',/\bjam\b|syltetøy|marmelade|варення|варенье|джем|конфітюр/],
  /* the Ukrainian and Norwegian basic foods (Ivan, 22 Dec) that a word of another food would take: gingerbread is a
     biscuit, a cinnamon bun a bun, head cheese a sausage, a lamb stew a pot */
  ['cookie',/gingerbread|pepperkak|пряник|імбирн\S* печив|имбирн\S* печен/],
  ['croissant',/cinnamon (bun|roll)|skillingsbolle|kanelboll|синабон|сінабон/],
  ['pot-of-food',/fårikål|farikal|форікол|lapskaus|лапскаус/],
  ['flatbread',/flatbrød|norwegian flatbread|флатбрьод/],
  ['kovbasa',/феналор|kielbasa|blood ?sausage|black pudding|blodpølse|кров.?янк|head ?cheese|сальтисон|(^| )зельц/],
  ['waffle',/(^| )waffles?( |$)|(^| )vafler( |$)|(^| )вафлі( |$)|(^| )вафли( |$)/],
  ['tortilla',/(^| )лефсе|(^| )ломпе/],
  ['pancakes',/(^| )sveler?( |$)|(^| )свеле/],
  ['brunost',/(^| )prim( |$)|messmør|(^| )прім( |$)|брюност/],
  ['fish-cakes',/fish ?balls?|рибн\S* фрикадель/],
  /* energy drinks before the coffees: a "Red Bull Latte Edition" or a Monster with coffee in it is still a can
     of energy drink (Ivan, 22 Dec: «Battery Original вони показують як кава. А це енергетик»). A brand that is
     also an ordinary word (Hell, Shark, Tiger) needs a drink's word beside it here; without one the record's own
     caffeine decides, foodPicKind below. */
  ['can-energy',/red ?bull|monster(?! ?(munch|cook|burger|pizza|mash|walk))|\bburn\b(?! (fat|off|calor))|(^| )nocco|rockstar(?! (burger|pizza))|pit ?bull|power ?king|(^|[^\d° ] )celsius|battery|(^| )(hell|shark|tiger|reign|ghost|bang|c4|revo|relentless|mixx|x-ray)( ·)? (energy|drink|zero|classic|strong|total)|(^| )prime( ·)? energy|^non[ -]?stop$|non[ -]?stop( ·)? (energy|drink|original|boost)|energy ?drink|energidrikk|energidryck|energiajuoma|energetyczn|(^| )energy( zero| sugar ?free| light| original| classic)?( \d.*)?$|енергетик|энергетик|енергетичн\S* нап|энергетическ\S* нап|ред ?бул|монстер|рокстар|п[іи]т ?бул|нон[ -]?стоп|нокко/],
  /* a caffeine tablet or a pre-workout is a powder, though "кофеїн" begins like "кофе" */
  ['powder-tub',/pre[ -]?workout|(^| )pwo( |$)|перед ?трен|предтрен|(^| )(caffeine|koffein)( (tablet|pill|capsule|powder|anhydrous|kapsler|pulver)\S*|( \d.*)?$)|koffein(tablett|pulver)|(^| )(кофеїн|кофеин)( |$)(?!.*(кава|чай|кола))/],
  ['tea',/(yerba|club)[ -]?mate|(^| )мате( |$)|йерба/],
  /* coffee, cocoa, tea and matcha, by what they are — before "milk" and the
     plain coffee rule below take them */
  ['cocoa-powder',/(cocoa|какао|kakao)\S*[ -]*(powder|порош|pulver)/],
  ['coffee-togo',/(coffee|кава|kaffe|latte|лате|капучино|cappuccino).*(to ?go|з собою|take ?away)/],
  ['iced-coffee',/(^| )iced? (coffee|latte|americano)|iskaffe|cold ?brew|frapp|фрапе|колд ?брю|айс[ -]?(лате|кава|американо)|холодн\S* кава|кава \S*(холодн|з льодом)/],
  ['matcha-latte',/(matcha|матч).*(latte|лате)|(latte|лате).*(matcha|матч)/],
  ['matcha',/matcha|матча/],
  ['espresso-double',/(double|doppio|dobbel|подвійн\S*|двойн\S*|дабл) (espresso|еспресо|эспрессо)|(espresso|еспресо|эспрессо)\S* (double|doppio|dobbel|подвійн|двойн|дабл)|doppio|допіо/],
  ['espresso',/espresso|ristretto|еспресо|эспрессо/],
  ['flat-white',/flat ?white|флет[ -]?вайт/],
  ['cappuccino',/cappuccino|капуч+ино|cortado|кортадо|macchiato|мак+іато/],
  ['latte',/latte|cappuccino|flat ?white|macchiato|mocha|лате|капучино|(^| )раф( |$)/],
  ['americano-milk',/(americano|американо|кава|кофе|coffee|kaffe).*(з молоком|с молоком|with milk|med melk)|кава з молоком|kaffe med melk/],
  ['americano',/americano|американо|filter ?coffee|filterkaffe|чорна кава|black coffee|(^| )кава( |$)|(^| )(kaffe|kaffee|kawa|café|káva)( |$)|(^| )coffee( |$)|(^| )кофе( |$)/],
  ['cocoa',/какао|cocoa|kakao|hot chocolate|гарячий шоколад|горячий шоколад|varm sjokolade/],
  ['tea',/\btea\b|(^| )(te|tee|thé|iste|herbata)( |$)|(^| )чай|(^| )чаю/],
  /* wraps, rolls, sweets */
  ['sushi-rolls',/(^| )рол(и|ів|л)?( |$)|maki|futomaki|uramaki|california roll|philadelphia roll|sushiroll|kimbap/],
  ['shawarma',/шаурм|шаверм|shawarma|gyros|гірос|durum|дюрюм/],
  ['kebab',/kebab(?! ?spyd)|кебаб|döner|doner|донер/],
  ['bonbon',/цукерк|конфет|bonbon|pralin|трюфел|truffle|(^| )sweets( |$)|godteri|smågodt|sjokoladebit|мармелад|льодяник/],
  /* grains and porridges, each its own */
  ['sheaf-of-rice',/flour|(^| )mel( |$)|hvetemel|борошн|cornstarch|maisstivelse|крохмал/],
  ['rice-cakes',/rice ?cakes?|riskak|рисов\S* (хліб|хлеб)|хлібц\S* рис/],
  ['buckwheat',/гречк|гречан|гречнев|buckwheat|bokhvete|kasha/],
  ['millet',/пшон|millet|hirse/],
  ['couscous',/кускус|couscous/],
  ['bulgur',/булгур|bulgur/],
  ['quinoa',/кіноа|киноа|quinoa/],
  ['barley',/перлов|ячн|ячмін|pearl barley|barley|byggryn|perlegryn/],
  ['semolina',/(^| )манн|манка|semolina|semulje|mannagrøt/],
  ['polenta',/кукурудзян\S* (крупа|каша)|polenta|полента|мамалиг|банош|grits/],
  /* fish by kind; herring under a fur coat is the salad */
  ['salad-shuba',/(^| )шуб|herring under/],
  ['tuna-steak',/^(тунець|тунец|tuna|tunfisk)$|^(тунець|тунец|tuna|tunfisk) (сир|raw|rå|свіж|fresh|fersk)|(тунц|тунець|тунец|tuna|tunfisk).*(стейк|steak|fillet|філе|loin|sashimi)|(стейк|steak|філе|fillet).*(тунц|тунець|tuna)/],
  ['white-fish',/(^| )хек|минтай|тріск|треск|torsk|(^| )cod( |$)|(^| )sei( |$)|seifilet|hyse|haddock|pangasius|пангасіус|tilapia|тиляпі|тілапі|судак|камбал|flounder|kveite|halibut|палтус|lysing|біла риба|white ?fish|fiskefilet|fiskepinn|fish ?fingers|рибн\S* палич|saithe|pollock|сайд|тилапі|пікш/],
  ['mackerel',/скумбр|mackerel|makrell/],
  ['fish-silver',/оселед|сельд|herring|(^| )sild|шпрот|sprat|кільк|anchov|анчоус|sardine|сардин/],
  /* meat that has a picture of its own */
  ['veal',/телят|veal|kalv/],
  ['kovbasa',/ковбас(?!к)|колбас(?!к)|salami|салямі|салями|pepperoni|пепероні|сервелат|servelat|kabanos|кабанос|fenalår/],
  ['butter',/вершков\S* масл|масло вершк|(^| )масло( |$)/],
  ['chia',/chia|(^| )чіа( |$)|(^| )чиа( |$)/],
  ['flax',/flax|linseed|linfrø|(^| )льон|льнян/],
  ['sesame',/кунжут|sesam/],
  ['pumpkin-seeds',/pumpkin seed|gresskar(kjern|frø)|гарбузов\S* насін|насін\S* гарбуз|тыквен\S* сем/],
  ['seeds',/poppy ?seed|^мак$|маков\S* зерн|valmuefrø|насінн|насіння|семечк|(^| )seeds( |$)|(^| )frø( |$)|solsikkefrø/],
  /* the Ukrainian and Norwegian table, by name, before the meat, fish and
     dough rules below would call varenyky with meat a steak, chicken
     cutlets a leg or fish cakes a fillet */
  ['borscht',/борщ|borsch|borscht|borsjtsj|капусняк/],
  ['holubtsi',/голубц|cabbage roll|kålrulett|kåldolm|golubts|holubts/],
  ['varenyky',/вареник|varenyk|vareniki|pierog/],
  ['pelmeni',/пельмен|pelmen/],
  ['syrnyky',/сирник|сырник|syrnyk|syrnik/],
  ['deruny',/дерун|драник|deruny|draniki|potato pancake|rösti|rosti|potetkak/],
  ['nalysnyky',/налисник|налистник|блинчик|blintz|blini|crepe|crêpe/],
  ['fish-cakes',/fiskekak|fiskebolle|fiskeburger|fish ?cake|fishcake|рибн[іa] котлет|рыбн[ыа]е котлет/],
  ['gratin',/grateng|gratin|запіканк|запеканк|lasagne|лазань|moussaka|мусака/],
  ['mince',/karbonadedeig/],
  ['cutlet',/котлет|cutlet|kotelett|kjøttkak|kjøttboll|karbonade|frikadel|фрикадел|тефтел|meatball|біточк|биточк|зраз|шніцель|шницель|schnitzel|снітсель/],
  ['skewer-chicken',/(шашлик|шашлык|spyd|skewer|souvlaki|сувлак).*(кур|chicken|kylling|індич|индей|turkey)|(курин|куряч|chicken|kylling)\S* ?(шашлик|шашлык|spyd|skewer)/],
  ['skewer-veg',/(овоч|vegetable|grønnsak|veggie)\S*.*(шашлик|spyd|skewer|гриль|grill)|grillgrønnsak|grilled vegetables/],
  ['skewer',/шашлик|шашлык|shashlik|kebab ?spyd|grillspyd|spyd|skewer|souvlaki|сувлак/],
  ['stuffed-flatbread',/шаурм|шаверм|shawarma|döner|doner|kebab|gyros|хачапур|khachapur|chebure|чебурек/],
  /* the usual salads, before the fish, chicken and potato rules below */
  ['salad-shuba',/(^| )шуб|herring under/],
  ['salad-olivier',/олів.?є|оливье|olivier|potetsalat|potato salad|картопл\S* салат|rekesalat|italiensk salat|egg ?salad|eggesalat/],
  ['salad-vinaigrette',/вінегрет|винегрет|vinaigrette|буряков\S* салат|beet ?root salad|beet salad|rødbetsalat|свекольн/],
  ['salad-greek',/грецьк\S* салат|греческ\S* салат|greek salad|gresk salat|horiatiki|tomato salad|овочев\S* салат|салат з помідор/],
  ['salad-caesar',/цезар|caesar|kyllingsalat|chicken salad|салат з курк/],
  ['salad-coleslaw',/coleslaw|коулслоу|капустян\S* салат|kålsalat|cabbage salad|морквян\S* салат|по-корейськ|carrot salad|gulrotsalat/],
  ['salo',/(^| )lard( |$)|смалець|смалец|(^| )сало( |$)|\bsalo\b|шпик|smult|spekk/],
  ['sausage',/сосис|сардельк|wienerpølse|grillpølse|pølse|sausage|frankfurter|hot ?dog|хот-дог|хотдог|ковбаск/],
  ['bowl-with-spoon',/grøt/],
  /* the dairy shelf: what is spread, spooned or poured, before cheese,
     yoghurt and milk take the rest */
  ['brunost',/brunost|geitost|fløtemysost|коричнев\S* сир/],
  ['mozzarella',/mozzarel|моцарел|burrat|бур+ат/],
  ['ricotta',/ricotta|рікот|рикот/],
  ['cream-cheese',/philadelphia|cream ?cheese|kremost|smøreost|крем-сир|крем сир|вершковий сир|сир вершковий|сливочный сыр|творожный сыр|mascarpone|маскарпоне/],
  ['sour-cream',/sour cream|rømme|сметан|crème fraîche|creme fraiche/],
  ['cottage-cheese',/cottage|hytteost|творог|кисломолочн|сир домашн|зернист/],
  ['cream-carton',/fløte|вершки|сливки|(heavy|whipping|double|single|cooking) cream/],
  /* drinks first: a juice, a shake or a coffee is named after what is in it.
     Brand words are matched as whole words — "cola" must not find
     chocolate, nor "brus" bruschetta. */
  ['bottle-water',/\b(water|vann|farris|imsdal|bonaqua|evian|vichy)\b|(^| )вода( |$)|mineralvann|sparkling/],
  ['bottle-cola',/\b(coca|cola|pepsi|colatonic|coke)\b|coca-cola|dr\.? ?pepper|(^| )(кола|пепсі|пепси)( |$)/],
  ['bottle-orange',/\bfanta\b|\bsolo\b|appelsinbrus|orange soda|mirinda|фанта/],
  ['bottle-lime',/\bsprite\b|\b7 ?up\b|lemon ?lime|sitronbrus|mountain dew|спрайт/],
  ['can-soda',/\bbrus\b|\bsoda\b|\bsoft ?drink|lemonade|limonade|лимонад|газован/],
  ['espresso',/espresso|ristretto|еспресо|эспрессо/],
  ['latte',/latte|cappuccino|flat ?white|macchiato|mocha|лате|капучино/],
  ['coffee-togo',/coffee|kaffe|americano|cold brew|iskaffe|кава|кофе(?![їи]н)/],
  ['teacup-without-handle',/\btea\b|\bte\b|чай|matcha/],
  ['juice-lemon',/(lemon|lime) ?juice|sitronsaft|sitronjuice|limesaft|(лимонн|лаймов)\S* (сік|сок)|(^| )(сік|сок) (лимон|лайм)/],
  ['juice-orange',/appelsinjuice|appelsinjus|orange ?juice|(сік|сок|juice|jus|nektar|nectar).*(апельсин|orange|appelsin|мандарин)|апельсинов\S* (сік|сок)/],
  ['juice-apple',/eplejuice|eplejus|apple ?juice|(сік|сок|juice|jus|nektar|nectar).*(яблу|яблок|apple|eple)|(яблучн|яблочн)\S* (сік|сок)/],
  ['juice-tomato',/tomatjuice|tomato ?juice|(сік|сок|juice).*(томат|tomat)|томатн\S* (сік|сок)/],
  ['juice-berry',/(^| )морс|(cranberr|tranebær|журавлин|клюкв|вишн|cherry|kirsebær|гранат|pomegranate|berry|bær|ягід|ягод)\S*.*(juice|jus|сік|сок|saft|nektar)|(сік|сок|juice|jus|nektar|saft).*(вишн|ягід|ягод|berry|bær|гранат|pomegran|виноград|grape)|(вишнев|гранатов|виноградн)\S* (сік|сок)/],
  ['compote',/compote|компот|узвар|kompott/],
  ['juice-bottle',/juice|\bjus\b|сік|сок|nektar|nectar/],
  ['beverage-box',/smoothie|смузі/],
  ['powder-tub',/whey|isolate|casein powder|protein ?powder|proteinpulver|gainer|creatine|kreatin|креатин|сироватков|gelatin|желатин/],
  ['shaker',/shake|protein ?drikk|protein ?drink|proteindrikk|протеїн|протеин/],
  ['beer-mug',/\b(beer|pils|lager|ipa)\b|(^| )øl( |$)|alkoholfri.*øl|clausthaler|пиво|пивн/],
  ['wine-glass',/\b(wine|vin|вино)\b/],
  ['kefir',/kefir|кефір|кефир|ряжанк|(^| )айран|ayran|biola|cultura/],
  ['chocolate-bar',/milk chocolate|melkesjokolade|молочний шоколад/],
  ['milk-plant',/(almond|oat|soya?|coconut|rice|hazelnut|cashew|plant)[ -]?(based )?(milk|drink)|(мигдальн|вівсян|соєв|кокосов|рисов|рослинн)\S* (молок|напі|напо)|(молок\S*|напій) (мигдальн|вівсян|соєв|кокосов|рисов|рослинн)|(mandel|havre|soya|kokos|ris)(melk|drikk)|oatly/],
  ['milk-carton',/milk|melk|mjølk|молок|молоч|mleko|\blait\b|leche/],
  /* a drink named only as a drink: "Fruktdrikk", "напій фруктовий" (after
     the energy, protein and milk drinks above, which say what they are) */
  ['juice-bottle',/drikk|drink|напій|напо[їі]|напиток/],

  /* dairy and eggs */
  ['egg-quail',/quail|vaktel|перепел\S* яй|яй\S* перепел|перепелин/],
  ['egg-white',/egg ?whites?|eggehvite|яєчн\S* біл|яичн\S* бел/],
  ['egg-yolk',/egg ?yolk|eggeplomme|жовт(ок|к)|желт(ок|к)( |$)/],
  ['omelette',/omelet|омлет|scrambl|скрембл|eggerøre/],
  ['egg-fried',/fried egg|egg\S* fried|speilegg|stekt egg|яєчн(я|і|ю)( |$)|яичниц|глазун|(яйц|яєц)\S*.* смаж|смажен\S* яй/],
  ['egg-boiled',/boiled egg|egg\S* (hard |soft )?-?(hard-|soft-)?boiled|kokt\S* egg|egg\S* \S*kokt|(яйц|яєц)\S*.* варен|варен\S* яй|яйц\S*.* варён/],
  ['egg',/\begg(?!plant| ?nood| ?nud)|eggs|яйц|яєц|яєчн|яичн|яйк|omelet|омлет/],
  ['yogurt-cup',/(^| )кварк|(^| )ск[иі]р( |$)|yog|yoghurt|jogurt|йогурт|skyr|kvarg|quark|cottage|сир кисломол|творог|кисломол|\bfrozen yo/],
  ['bowl-with-spoon',/\boat|havre|porridge|grøt|(^| )каша( |$)|kasha|вівсян|овсян|хлоп/],
  ['cereal-box',/frokostbland|cereal|corn ?flakes|cornflakes|granola|müsli|musli|muesli|cheerios|пластів|мюслі|гранол/],
  /* a cheese by the shape it is cut in; the rest share the wedge with holes */
  ['feta',/(^| )feta|(^| )фет(а|и|у|ою)( |$)|бринз|brynza|салатн\S* сир|salatost|halloumi|халумі/],
  ['parmesan',/parmes|пармез|grana ?padano|грана ?падано|pecorino|пекоріно/],
  ['brie',/(^| )brie( |$)|camembert|камамбер|(^| )брі( |$)/],
  ['cheese-slices',/(sliced|skivet) \S*(cheese|ost)( |$)|cheese,? (slice|sliced)|skiveost|(^| )сир\S* .*(скиб|нарізан|нарізк|для тостів)/],
  ['cheese-wedge',/chees|\bost\b|ostehøvel|norvegia|jarlsberg|mozzarel|моцарел|parmes|cheddar|feta|brie|gouda|(^| )сир( |$)|сыр|halloumi|ricotta|brunost|geitost|бринз|сулугун|рікот|пармезан/],
  ['butter',/butter|smør|масло вершк|сливочн|margarin|bremykt/],

  /* meat and fish — a soup named after its meat is still a soup */
  ['ramen',/ramen|рамен|(^| )pho( |$)|(^| )фо бо|noodle soup|nudelsuppe|локшин\S* суп|суп\S* .*локшин/],
  ['steaming-bowl',/soup|suppe|broth|buljong|(^| )суп( |$)|бульйон|бульон|юшк|солянк|окрошк|розсольник|(^| )уха( |$)|\bsodd\b/],
  ['bacon',/bacon|бекон|sidefles/],
  ['pizza',/(^| )pizza(?! ?(sau|cheese|ost|topp|kryd|bunn|mel|dough))( |$)|(^| )піц(а|и|у)( |$)|grandiosa/],
  ['liver',/(^| )печінк|(^| )печёнк|(^| )печенк|(^| )livers?( |$)|leverpostei|(^| )lever( |$)|kyllinglever/],
  ['mince',/kjøttdeig|(^| )фарш( |$)|(^| )фаршу( |$)|minced|\bmince\b|ground (beef|pork|turkey|chicken|lamb|meat)/],
  ['turkey',/turkey|kalkun|індич|індик|индей/],
  ['chicken-grilled',/(chicken|курк|курин|куряч|kylling)\S*.*(breast|filet|філе|филе|груд|bryst)\S*.*(cooked|grill|roast|fried|baked|гриль|смаж|запеч|варен|готов|stekt|kokt)|(grilled|roast\S*) chicken|(курка|курча) гриль|grillet kylling/],
  ['chicken-breast',/(chicken|курк|курин|куряч|kylling)\S*.*(breast|filet|філе|филе|груд|bryst)|kylling(filet|bryst)/],
  ['poultry-leg',/chicken|kylling|курк|куриц|куряч|курин|(^| )кур( |$)|курят|\bduck\b/],
  ['fish',/(^| )caviar|(^| )kaviar|(^| )(ікра|икра) (черв|чорн|красн|лосос|кет|щуч|мин|тріск)|лютефіск|lutefisk|плюккфіск|plukkfisk|fish|fisk|(^| )риб(?!ай)|рибн|(^| )рыб|salmon|laks|лосос|сьомг|cod|torsk|тріск|треск|tuna|tunfisk|тунец|тунець|makrell|mackerel|скумбр|\bsei\b|seifil|hyse|haddock|ørret|trout|sild|herring|оселед|сельд|trout|ørret|форел/],
  ['shrimp',/shrimp|prawn|reker|креветк/],
  ['crab',/crab|krabbe|краб/],
  ['ham',/(^| )ham( |$)|skinke|шинк|ветчин|балик|прошут|prosciutto|хамон|(^| )jam[oó]n/],
  ['pork',/pork|svin|свинин|свиняч|свиной|(^| )свин/],
  ['cut-of-meat',/бараняч|лосятин|оленин|(^| )(moose|elk|reindeer|venison)( |$)|elgstek|reinsdyr|kjøttboll|kjøttkak|beef|storfe|okse|яловичин|говядин|biff|steak|стейк|entrecote|indrefil|lamb|lam\b|баранин|kebab|karbonade|фарш|м'ясо|мясо|meat|kjøtt/],
  ['meat-on-bone',/ribbe|ribs|ребр|pinnekjøtt|холодец|холодець|сюльт|\bsylte|wienerpølse|pølse|sausage|ковбас|колбас|сосис|salami|салямі|салями/],

  /* grains and dishes */
  ['noodles',/nudl|noodle|локшин|лапш|(^| )удон|udon|вермішел/],
  ['pasta-dry',/(pasta|spaghetti|макарон|паста|спагет)\S*.*( dry|сух|tørr)|penne|пенне|fusill|фузіл|rigaton|farfal/],
  ['spaghetti',/pasta|spaghetti|spagetti|макарон|спагет|lasagn|tortellin|ravioli/],
  ['curry-rice',/curry|карі|карри|tikka|masala/],
  ['rice-brown',/(brown|бур|коричн|нешліф|wild|дик)\S* (rice|рис)|(^| )(rice|рис|ris) (brown|бур|коричн|нешліф|дик|brun)|fullkornsris|brun ris/],
  ['cooked-rice',/\brice\b|\bris\b|рис|risotto|basmati|jasmin|крупа/],
  ['pizza',/pizza|піца|пицц|grandiosa/],
  ['burger-bun',/burger ?buns?|burgerbrød|булоч\S* для (бургер|гамбургер)|бургерн\S* булоч/],
  ['hamburger',/burger|бургер/],
  ['taco',/taco|тако/],
  ['tortilla',/tortilla(?!.*(chicken|kylling|курк|beef))|тортил|(^| )lefse|lompe/],
  ['burrito',/burrito|wrap|буріто|буррито|tortilla|тортил|lefse|lompe/],
  ['sandwich',/sandwich|сендвіч|сэндвич|бутерброд|toast|тост|baguett.*fyll/],
  ['sushi',/sushi|суші|суши|maki|nigiri/],
  ['dumpling',/dumpling|вареник|пельмен|gyoza|dim ?sum/],
  ['pancakes',/pancake|pannekake|млинц|блин|оладк|сирник|сырник|lapper/],
  ['waffle',/waffle|vaffel|вафл/],
  ['croissant',/croissant|круасан|круассан|пиріж|пирож|пампуш|wienerbrød|bolle|булоч|kanelbolle|skolebrød/],
  ['bagel',/bagel|бейгл/],
  ['baguette-bread',/baguett|багет|ciabatta|чіабат/],
  ['crispbread',/knekkebrød|crispbread|хлібц|хлебц|\bwasa\b|ryvita/],
  ['bread-rye',/(^| )rye( |$)|rugbrød|житн|ржан|бородин|чорн\S* хліб|хліб чорн|pumpernickel/],
  ['bread-grain',/(whole|multi|seed|grain)\S* .*bread|bread.*(whole|multi|seed|grain)|(цільнозерн|зернов|цільнопшен|з насінням)\S* хліб|хліб\S* .*(цільнозерн|зернов|цільнопшен|насін)|fullkornbrød|kornbrød/],
  ['bread',/bread|brød|хліб|хлеб|loaf|rundstykk|knekkebrød|crispbread|fullkorn|grovbrød|рисові хлібці|хлібц|wasa|kneip/],
  ['flatbread',/flatbread|naan|pita|піта|лаваш|lavash/],
  ['steaming-bowl',/soup|suppe|суп|борщ|borsch|бульйон|бульон|broth|ramen|pho\b/],
  ['pot-of-food',/stew|gryte|fårikål|farikal|печеня|жарке|жаркое|гуляш|gulasj|goulash|бограч|бігус|бигус|рагу|chili|chilli|плов|plov|lapskaus|toro|middag|dinner|ready meal|ferdigrett|fjordland/],
  ['romaine',/salat\S* ромен|салат\S* ромен|(^| )ромен( |$)|romaine|romansalat/],
  ['lettuce',/салат\S* (айсберг|листов)|листя салату|isbergsalat|iceberg/],
  ['green-salad',/salad|salat|салат|bowl/],

  /* fruit */
  /* fruit and vegetables drawn here, before the emoji rules below (a pumpkin,
     "гарбуз", would otherwise read as a watermelon, "арбуз") */
  ['tomato-cherry',/cherry ?tomat|cherrytomat|cocktail ?tomat|plommetomat|(томат|помід|помид)\S* (чері|черрі|черри)|(чері|черрі)[ -]?(томат|помід)/],
  ['dates',/фінік|финик|(^| )dates?( |$)|dadler|medjool/],
  ['raisins',/родзинк|изюм|ізюм|raisin|rosin/],
  ['dried-fruit',/(сушен|в'ялен|вялен|tørket|tørkede|dried) .*(абрикос|слив|яблу|груш|фрукт|apricot|plum|apple|aprikos|frukt)|(абрикос|слив|яблук|груш)\S* суш/],
  ['dried-fruit',/курага|урюк|чорнослив|prune|sviske|dried fruit|сухофрукт|tørket frukt/],
  ['plum',/(^| )слив(а|и|ою|у)?( |$)|(^| )plums?( |$)|plomme/],
  ['pomegranate',/(^| )гранат|pomegranate|granateple/],
  ['fig',/інжир|инжир|(^| )figs?( |$)|fiken/],
  ['persimmon',/хурм|persimmon|(^| )kaki( |$)|sharon/],
  ['blackberry',/(^| )ожин|ежевик|blackberr|bjørnebær/],
  ['raspberry',/морошк|cloudberr|(^| )(multer|molter)( |$)|малин|raspberr|bringebær/],
  ['currant',/смородин|currant|(^| )rips|solbær/],
  ['gooseberry',/аґрус|агрус|крижовник|gooseberr|stikkelsbær/],
  ['cranberry',/журавлин|клюкв|cranberr|tranebær|брусниц|lingonberr|tyttebær/],
  ['pumpkin',/гарбуз|pumpkin|gresskar|тыкв|butternut/],
  ['beetroot',/буряк|бурак|свекл|beetroot|(^| )beets?( |$)|rødbet/],
  ['radish',/(^| )хр[іе]н( |$)|pepperrot|редис|редьк|radish|reddik/],
  ['green-beans',/стручков|green beans|string beans|haricot|aspargesbønn/],
  ['asparagus',/спарж|asparag|asparges/],
  ['zucchini',/кабач|zucchini|courgette|squash|цукіні/],
  ['celery',/селер|celery|selleri/],
  ['kale',/(^| )kale( |$)|grønnkål|(^| )кале( |$)|(^| )кейл/],
  ['cauliflower',/cauliflower|blomkål|цвітн\S* капуст|капуст\S* цвітн|цветн\S* капуст/],
  ['cabbage-red',/red cabbage|cabbage,? red|rødkål|(червон|синьо|фіолетов|краснокоч)\S* капуст|капуст\S* (червон|синьо|фіолет)/],
  ['cabbage',/sauerkraut|surkål/],
  ['cabbage',/^(?!.*(цвітн|cauliflower|blomkål)).*(капуст|cabbage|hodekål|kvitkål|(^| )kål( |$)|savoy)/],
  ['banana',/banan|банан/],
  ['pineapple',/pineapple|ananas|ананас/],
  ['green-apple',/(green|grønt?e?|зелен\S*|кисл\S*) (apple|eple|яблу|яблок)|(apple|eple|яблук|яблок)\S* .*(green|grønn|зелен|granny|голден|golden|симиренк)|granny ?smith|(гренн?і|грен+и) ?сміт|симиренк/],
  ['red-apple',/apple|eple|яблу|яблок/],
  ['pomelo',/pomelo|(^| )п[ао]мел+[оауіи]( |$)|пумело|sweetie|(^| )світі( |$)/],
  ['grapefruit',/grapefruit|грейпфру/],
  ['tangerine',/mandarin|мандарин|clementin|klementin|клементин|tangerin|танжерин|satsuma/],
  ['orange',/orange|appelsin|апельсин/],
  ['lime',/(^| )limes?( |$)|(^| )лайм/],
  ['lemon',/lemon|sitron|лимон/],
  ['grapes-green',/(green|white|grønne|біл\S*|зелен\S*) (grape|drue|виноград)|(grapes?|druer|виноград)\S* (green|white|grønn|біл|зелен|кишмиш)|кишмиш/],
  ['grapes',/grape|drue|виноград/],
  ['strawberry',/strawberr|jordbær|полуниц|клубник/],
  ['cherries',/cherr|kirsebær|вишн|черешн/],
  ['blueberries',/blueberr|blåbær|чорниц|черник|berries|bær\b|ягід|ягод|bringebær|raspberr|малин/],
  ['pear',/pear|pære|груш/],
  ['apricot',/apricot|aprikos|абрикос/],
  ['peach',/peach|fersken|персик|nectarin|nektarin|нектарин/],
  ['watermelon',/watermelon|vannmelon|кавун|арбуз/],
  ['melon',/melon|диня|дыня/],
  ['mango',/mango|манго/],
  ['kiwi-fruit',/kiwi|ківі|киви/],
  ['coconut',/coconut|kokos|кокос/],
  ['avocado',/avocado|avokado|авокадо|guacamole/],

  /* vegetables */
  /* the sauce shelf: each in the bottle or the jar it comes in */
  ['soy-sauce',/soy ?sauce|soyasaus|соєв\S* соус|соус\S* соєв|соев\S* соус|tamari/],
  ['mayo',/mayo|majones|майонез/],
  ['mustard',/mustard|sennep|гірчиц|горчиц/],
  ['pesto',/pesto|песто/],
  ['salsa',/salsa|сальс/],
  ['vinegar',/balsamic|бальзам|vinegar|eddik|оцет|оцту|уксус/],
  ['ketchup',/ketchup|кетчуп|\bsauce\b|\bsaus\b|sriracha|dressing|соус/],
  ['can-tomato',/tomat\S* (paste|puré|pure)|passata|пас+ата|tomatpuré|tomat\S*.*(canned|crushed|hermet|hakke)|(canned|crushed|chopped|hakkede) tomat|томатн\S* паст|томат\S*.*(консерв|подрібн|різан|протерт)|помід\S*.*(консерв|протерт)/],
  ['tomato',/tomat|томат|помідор|помидор/],
  ['roasted-sweet-potato',/sweet ?potato|søtpotet|батат/],
  ['fries',/french fries|(^| )fries( |$)|pommes ?frites|(^| )фрі( |$)|(^| )фри( |$)/],
  ['potato-baked',/(baked|jacket|запечен\S*|печен\S*|bakt|bakte) (potato|картопл|картофел|potet)|(potato|картопл|картофел|potet)\S* .*(baked|запеч|печен|bakt)/],
  ['potato',/potato|potet|картопл|картофел|fries|pommes|chips|чіпс|чипс|\bmos\b/],
  ['carrot',/carrot|gulrot|gulrøt|морква|морков/],
  ['ear-of-corn',/\bcorn\b|mais|кукурудз|кукуруз/],
  ['broccoli',/broccol|brokkoli|брокол/],
  ['pickles',/pickle|gherkin|cornichon|корнішон|sylteagurk|(солон|марин|квашен)\S* (огір|огур)|(огір|огур)\S* .*(солон|марин|квашен)/],
  ['cucumber',/cucumber|agurk|огір|огур/],
  ['veg-mix',/mixed vegetable|vegetable mix|grønnsak\S*blanding|овочев\S* (суміш|мікс)|(суміш|мікс) (з )?овоч|(^| )овочі .*(суміш|мікс|заморож)|заморожен\S* овоч/],
  ['spinach',/spinach|spinat|шпинат/],
  ['arugula',/arugula|rocket|ruc+ola|рук+ол/],
  ['romaine',/romaine|romano|ромен|hjertesalat/],
  ['lettuce',/lettuce|iceberg|isberg|айсберг/],
  ['leafy-green',/kål\b|cabbage|капуст|vegetable|grønnsak|овоч|овощ/],
  ['bell-pepper-green',/^(?!.*(chil|чил|jalap|халап|гостр|остр)).*((green|grønn|зелен\S*) (bell ?pepper|paprika|перець|перец)|(bell ?pepper|paprika|перець|перец)\S* .*(green|grønn|зелен))/],
  ['bell-pepper-yellow',/^(?!.*(chil|чил|jalap|халап|гостр|остр)).*((yellow|gul|жовт\S*|желт\S*) (bell ?pepper|paprika|перець|перец)|(bell ?pepper|paprika|перець|перец)\S* .*(yellow|(^| )gul|жовт|желт))/],
  ['bell-pepper',/paprika|bell pepper|перець болг|перец болг|солодкий перець|перець солодк|перець червон|^перець$/],
  ['hot-pepper',/chili|jalape|чилі/],
  ['ginger-root',/ginger|ingefær|імбир/],
  ['garlic',/garlic|hvitløk|часник|чеснок/],
  ['spring-onion',/spring ?onion|scallion|green onion|vårløk|purre|(^| )leeks?( |$)|порей|gressløk|chives|зелен\S* (цибул|лук)|цибул\S* зелен|шніт/],
  ['onion-red',/red onion|onion,? red|rødløk|(червон|син|ялтинськ|фіолет)\S* цибул|цибул\S* (червон|син|ялтин|фіолет)/],
  ['onion',/onion|løk|цибул|лук/],
  ['mushroom',/mushroom|sopp|champignon|гриб|печериц/],
  ['eggplant',/eggplant|aubergine|баклажан/],
  ['oil-bottle',/olive oil|olivenolje|\boil\b|\bolje\b|rapsolje|олія|масло олив|масло соняш/],
  ['olive',/olive|oliven|олив|маслин/],
  /* a nut by its own shape; "nuts" with no name is a handful of several */
  ['almonds',/almond|mandel|mandl|мигдал|миндал/],
  ['cashews',/cashew|кеш[ʼ’'ь]?ю/],
  ['hazelnuts',/hazelnut|hasselnøtt|фундук|ліщин/],
  ['pistachios',/pista[cs][hj]|фісташ|фисташ/],
  ['walnuts',/walnut|valnøtt|волоськ|(волосськ|грецьк|грецк)\S* (горіх|орех)|горіх\S* (волоськ|грецьк)/],
  ['peanuts',/peanut|peanøtt|арахіс|арахис/],
  ['nuts',/\bnut|nøtt|горіх|орех|pecan|пекан|макадам|macadam/],
  ['hummus',/hummus|хумус/],
  ['tempeh',/tempeh|темпе( |$)/],
  ['lentils',/lentil|linser|сочевиц|чечевиц/],
  ['chickpeas',/chickpea|kikert|(^| )нут(у|ом)?( |$)/],
  ['beans-black',/black bean|svarte bønner|чорн\S* квасол|квасол\S* .*чорн/],
  ['beans-white',/(white|cannellini|navy) bean|hvite bønner|біл\S* квасол|квасол\S* .*біл/],
  ['beans-pinto',/pinto|пінто|(строкат|ряб)\S* квасол|квасол\S* .*(строкат|ряб)/],
  ['beans',/bean|bønn|квасол|фасол/],
  ['pea-pod',/\bpea|erter|горох|горошок|edamame|едамаме/],

  /* nuts, sweets, snacks */
  ['protein-bar',/protein ?bar|proteinbar|barebells|quest bar|протеїновий батончик|батончик/],
  ['chocolate-dark',/dark chocolate|chocolate,? dark|mørk\S* sjokolade|kokesjokolade|(чорн|темн|гірк|горьк)\S* шоколад|шоколад\S* .*(чорн|темн|гірк|горьк|[789]\d)/],
  ['chocolate-bar',/chocolate|sjokolade|шоколад|kvikk lunsj|freia|snickers|mars\b|twix|bounty|kitkat|\bbar\b/],
  ['cookie',/cookie|kjeks|печив|печень|biscuit|oreo|digestive|cracker|крекер/],
  ['doughnut',/donut|doughnut|smultring|пончик/],
  ['birthday-cake',/cake|kake|торт|тістеч|пирожн/],
  ['pie',/pie\b|pai\b|пиріг|пирог/],
  ['soft-ice-cream',/ice ?cream|iskrem|морозив|мороженое|gelato/],
  ['candy',/candy|godteri|smågodt|цукерк|конфет|gummy|seigmenn|marshmallow/],
  ['syrup',/maple|syrup|sirup|сироп/],
  ['honey-pot',/honey|honning|(^| )мед( |$)|мёд/],
  ['popcorn',/popcorn|попкорн/],
  ['pretzel',/pretzel|крендел/],
  ['tofu',/tofu|тофу/],
  ['sugar',/\bsugar|цукор|сахар|sukker/],
  ['cinnamon',/cinnamon|(^| )kanel( |$)|кориц/],
  ['herbs',/parsley|persille|петрушк|(^| )dill|кр[іо]п( |$)|кропу|укроп|(^| )basil|базил[іи]к|cilantro|coriander|koriander|кінз|кинз|(^| )зелень( |$)|oregano|орегано|rosemary|rosmarin|розмарин|(^| )mint( |$)|(^| )м[ʼ’']?ят[аиу]( |$)/],
  ['spices',/spice|krydder|спеці|специ|(black|white|ground) pepper|(^| )pepper( |$)|(^| )перець (чорн|мелен|духм)|(чорн|мелен|духм)\S* перець|turmeric|gurkemeie|куркум/],
  ['salt',/\bsalt|сіль|соль|sjøsalt/]
];

/* Lower-case, ø/æ/å kept (the rules use them), punctuation to spaces so that
   "9%" or "«КРУПА»" do not glue words together. */
function foodKindText(s){
  return String(s==null?'':s).toLowerCase().replace(/[«»"“”„()\[\],.;:!?%/+*]+/g,' ').replace(/\s+/g,' ').trim();
}
/* What a food is cooked in, served in or poured over it — water, milk,
   cream, oil, a sauce — names the food only when nothing before "with", "in",
   "on" does. "Oatmeal, cooked with water" is porridge, not a bottle of water
   (Ivan's oatmeal, 21 Dec); "Vann med kullsyre" is still water, and a
   coffee with milk keeps its own picture (that rule is not a medium). */
const FOOD_KIND_MEDIUM={'bottle-water':1,'milk-carton':1,'milk-plant':1,'kefir':1,'cream-carton':1,'sour-cream':1,'oil-bottle':1,'oil-sunflower':1,'oil-avocado':1,'oil-coconut':1,
  'butter':1,'ketchup':1,'soy-sauce':1,'mayo':1,'mustard':1,'pesto':1,'vinegar':1};
const FOOD_KIND_FLAVOURED=/\b(bar|bars|cakes?|cookies?|yogh?urt|skyr|ice ?cream|pudding|biscuits?|tiramisu)\b|proteinbar|kake|yoghurt|iskrem|kjeks|батончик|торт|тістеч|йогурт|морозив|мороже|печив|печень|пудинг|тірамісу|тирамису|^(dark |milk |mørk )?(chocolate|sjokolade)|^((чорн|темн|молочн)\S* )?шоколад/;
const FOOD_KIND_COFFEE_WORD=/\S*(espresso|cappuccino|latte|macchiato|mocha|coffee|kaffe|еспресо|эспрессо|капучино|лате)\S*|(^| )(кав(а|и|і|у|ою|ов\S*)|коф(е|ейн\S*))(?= |$)/g;
const FOOD_KIND_WITH=/ (with|in|on|med|i|på|на|у|в|з|із|зі|с|со) /;
function foodKindOf(s){
  for(let i=0;i<FOOD_KIND_RULES.length;i++)if(FOOD_KIND_RULES[i][1].test(s))return i;
  return-1;
}
/* The illustration key for a food name. The name is read with its brand in
   front of it, as the app stores it ("Coop · Kjøttdeig"), and a brand rarely
   matches anything, so it does no harm; a brand that IS the food (Fjordland
   ready meals) is in the rules on purpose.
   The same names are asked for on every draw, so an answer is kept. */
const FOOD_KIND_SEEN=new Map();
function foodKind(name){
  const n=String(name==null?'':name);
  let k=FOOD_KIND_SEEN.get(n);
  if(k===undefined){
    if(FOOD_KIND_SEEN.size>2000)FOOD_KIND_SEEN.clear();
    FOOD_KIND_SEEN.set(n,k=foodKindRead(n));
  }
  return k;
}
/* ref thapoltaskemq8bkf */
function foodKindRead(name){
  const s=foodKindText(name);
  if(!s)return'fork-and-knife';
  const i=foodKindOf(s);
  if(i<0)return'fork-and-knife';
  const k=FOOD_KIND_RULES[i][0];
  /* «Груші в сиропі, консервовані» are pears: the tin is for a fish, and for what nothing else is known of. */
  if(k==='can-tuna'&&/консерв/.test(s)&&!/тун|tun|сардин|сайр|бичк|анчоус|шпрот/.test(s)){
    const r=foodKindOf(s.replace(/\S*консерв\S*/g,' ').replace(/\s+/g,' ').trim());
    if(r>=0)return FOOD_KIND_RULES[r][0];
  }
  /* coffee as a flavour: a bar, a cake or a yoghurt is what it is, not the coffee in it */
  if(DRINK_KIND_COFFEE[DRINK_KIND_PIC[k]]&&FOOD_KIND_FLAVOURED.test(s)){
    const r=foodKindOf(s.replace(FOOD_KIND_COFFEE_WORD,' ').replace(/\s+/g,' ').trim());
    return r<0?'fork-and-knife':FOOD_KIND_RULES[r][0];
  }
  if(!FOOD_KIND_MEDIUM[k])return k;
  /* The words before "with", or before the first comma ("Greek yogurt,
     whole milk"): if they name a food, and not the medium itself, that is
     what is drawn. */
  const cut=FOOD_KIND_WITH.exec(s), heads=[];
  if(cut)heads.push(s.slice(0,cut.index));
  const comma=String(name).indexOf(',');
  if(comma>0)heads.push(foodKindText(String(name).slice(0,comma)));
  for(const head of heads){
    const h=foodKindOf(head);
    if(h>=0&&!FOOD_KIND_RULES[i][1].test(head))return FOOD_KIND_RULES[h][0];
  }
  return k;
}

/* ---------- what a drink is ----------
   Ivan, 22 Dec, of the caffeine card: «якщо це кава, це повинен бути значок
   кави. Якщо це енергетик, це повинен бути значок енергетика. Якщо це щось
   інше, це повинно бути значок інше». The card asked where the caffeine figure
   came from and drew a coffee for every drink that had its own. The kind is
   asked of the drink instead, once, here; the picture in the diary, search and
   favourites (foodPic) and the line icon on the caffeine card (drinkIcon,
   ui/screen-supps.js) both come from this answer. In order:
     1. what the record says: `dk`, from the packet's categories (drinkOfTags);
     2. the name, by brand and by words (FOOD_KIND_RULES);
     3. a brand that is also an ordinary word ("Hell"), when the packet says it
        has caffeine.
   What none of them knows is 'other', never coffee. Nothing is written. */
const DRINK_KIND_PIC={'espresso':'espresso','espresso-double':'espresso','cappuccino':'cappuccino','flat-white':'coffee','latte':'coffee',
  'americano':'coffee','americano-milk':'coffee','iced-coffee':'coffee','coffee-togo':'coffee',
  'tea':'tea','teacup-without-handle':'tea','bubble-tea':'tea','matcha':'matcha','matcha-latte':'matcha','can-energy':'energy',
  'bottle-cola':'cola','can-soda':'cola','bottle-orange':'cola','bottle-lime':'cola','cocoa':'cocoa','powder-tub':'preworkout'};
const DRINK_KIND_COFFEE={espresso:1,cappuccino:1,coffee:1};
/* the picture of a kind the record names and the name does not */
const DRINK_KIND_DRAWN={coffee:'coffee-togo',tea:'tea',matcha:'matcha',energy:'can-energy',cola:'bottle-cola',cocoa:'cocoa'};
const DRINK_KIND_TAG=[['energy',/^en:energy-drinks/],['matcha',/^en:matcha/],
  ['coffee',/^en:(coffees|coffee-drinks|coffee-beverages|iced-coffees|coffee-milks|cold-brew[\w-]*|cappuccinos|lattes|espressos|instant-coffees|ground-coffees)$/],
  ['tea',/^en:(teas|iced-teas|tea-based-beverages|green-teas|black-teas|mate|mates)$/],['cola',/^en:(colas|cola-drinks|diet-cola[\w-]*)$/],
  ['cocoa',/^en:(hot-chocolates|chocolate-drinks|cocoa-drinks)$/]];
/* Open Food Facts' categories -> a kind of drink, or null. Energy first: a can may be filed under coffees as well. */
function drinkOfTags(tags){
  const l=(Array.isArray(tags)?tags:[]).map(function(x){return String(x).toLowerCase()});
  const r=DRINK_KIND_TAG.find(function(k){return l.some(function(x){return k[1].test(x)})});
  return r?r[0]:null;
}
const DRINK_KIND_MAYBE=/(^| )(hell|shark|tiger|non[ -]?stop|bang|ghost|reign|prime|revo|relentless|x-ray|mixx|effect|c4)( |$)/;
const drinkGroup=k=>DRINK_KIND_COFFEE[k]?'coffee':k;
/* The picture of a food by its record: its categories, its name, its caffeine. */
function foodPicKind(x){
  const o=x&&typeof x==='object'?x:{name:x}, none='fork-and-knife';
  let k=foodKind(o.en||o.name||''); if(k===none&&o.en&&o.name)k=foodKind(o.name);
  if(o.dk&&DRINK_KIND_DRAWN[o.dk])return drinkGroup(DRINK_KIND_PIC[k])===o.dk?k:DRINK_KIND_DRAWN[o.dk];
  if(k!==none)return k;
  const caf=!!(o.nut&&+o.nut.caffeine>0);
  if(caf&&!o.drink&&DRINK_KIND_MAYBE.test(foodKindText(o.name)))return'can-energy';
  return o.drink||caf&&(o.unit==='мл'||typeof isLiquidFood==='function'&&isLiquidFood(o))?'cup-with-straw':none;   // cyr-ok the stored name of the millilitre unit (data)
}
/* -> 'espresso' | 'cappuccino' | 'coffee' | 'tea' | 'matcha' | 'energy' | 'cola' (any soft drink) | 'cocoa' | 'preworkout' | 'own' (mixed by the
   person, its name says nothing) | 'food' (a chocolate, a bar) | 'other' */
const DRINK_KIND_WET=/^(cup-with-straw|glass-of-milk|milk-|kefir|beverage-box|juice-|compote|shaker|bottle-water|potable-water|beer-mug|wine-glass|cocktail-glass|tumbler-glass|fork-and-knife)/;
function drinkKind(x){
  const k=foodPicKind(x), d=DRINK_KIND_PIC[k];
  if(d)return d;
  if(x&&x.drink)return'own';
  return DRINK_KIND_WET.test(k)?'other':'food';
}
