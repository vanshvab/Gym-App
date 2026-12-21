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
  /* packets named after what is in them: tuna in water is a tin, not water;
     strawberry jam is a jar, not a strawberry */
  ['can-tuna',/tuna.*(can|water|oil|brine)|canned (tuna|fish|mackerel|sardine)|tunfisk(?!.*(loin|steak|biff|filet))|makrell i tomat|sardin|^(?!.*(томат|tomat|кукурудз|mais|corn|квасол|bean|bønn|нут|kikert|chickpea|горош|овоч|фрукт|ананас|персик)).*консерв/],
  ['jar-pb',/peanut butter|peanøttsmør|арахісова паста|nut butter|nøttesmør|nutella|tahini|тахіні/],
  ['jar-jam',/\bjam\b|syltetøy|marmelade|варення|варенье|джем|конфітюр/],
  /* coffee, cocoa, tea and matcha, by what they are — before "milk" and the
     plain coffee rule below take them */
  ['coffee-togo',/(coffee|кава|kaffe|latte|лате|капучино|cappuccino).*(to ?go|з собою|take ?away)/],
  ['matcha-latte',/(matcha|матч).*(latte|лате)|(latte|лате).*(matcha|матч)/],
  ['matcha',/matcha|матча/],
  ['espresso',/espresso|ristretto|еспресо|эспрессо/],
  ['latte',/latte|cappuccino|flat ?white|macchiato|mocha|лате|капучино|(^| )раф( |$)/],
  ['americano-milk',/(americano|американо|кава|кофе|coffee|kaffe).*(з молоком|с молоком|with milk|med melk)|кава з молоком|kaffe med melk/],
  ['americano',/americano|американо|filter ?coffee|filterkaffe|чорна кава|black coffee|(^| )кава( |$)|(^| )kaffe( |$)|(^| )coffee( |$)|(^| )кофе( |$)/],
  ['cocoa',/какао|cocoa|kakao|hot chocolate|гарячий шоколад|горячий шоколад|varm sjokolade/],
  ['tea',/\btea\b|(^| )te( |$)|(^| )чай|(^| )чаю/],
  /* wraps, rolls, sweets */
  ['sushi-rolls',/(^| )рол(и|ів|л)?( |$)|maki|futomaki|uramaki|california roll|philadelphia roll|sushiroll|kimbap/],
  ['shawarma',/шаурм|шаверм|shawarma|gyros|гірос|durum|дюрюм/],
  ['kebab',/kebab(?! ?spyd)|кебаб|döner|doner|донер/],
  ['bonbon',/цукерк|конфет|bonbon|pralin|трюфел|truffle|(^| )sweets( |$)|godteri|smågodt|sjokoladebit|мармелад|льодяник/],
  /* grains and porridges, each its own */
  ['sheaf-of-rice',/flour|(^| )mel( |$)|hvetemel|борошн|cornstarch|maisstivelse|крохмал/],
  ['buckwheat',/гречк|гречан|гречнев|buckwheat|bokhvete|kasha/],
  ['millet',/пшон|millet|hirse/],
  ['bulgur',/булгур|bulgur|кускус|couscous/],
  ['quinoa',/кіноа|киноа|quinoa/],
  ['barley',/перлов|ячн|ячмін|pearl barley|barley|byggryn|perlegryn/],
  ['semolina',/(^| )манн|манка|semolina|semulje|mannagrøt/],
  ['polenta',/кукурудзян\S* (крупа|каша)|polenta|полента|мамалиг|банош|grits/],
  /* fish by kind; herring under a fur coat is the salad */
  ['salad-shuba',/(^| )шуб|herring under/],
  ['tuna-steak',/(тунц|тунець|тунец|tuna|tunfisk).*(стейк|steak|fillet|філе|loin|sashimi)|(стейк|steak|філе|fillet).*(тунц|тунець|tuna)/],
  ['white-fish',/(^| )хек|минтай|тріск|треск|torsk|(^| )cod( |$)|(^| )sei( |$)|seifilet|hyse|haddock|pangasius|пангасіус|tilapia|тиляпі|тілапі|судак|камбал|flounder|kveite|halibut|палтус|lysing|біла риба|white ?fish|fiskefilet|fiskepinn|fish ?fingers|рибн\S* палич|saithe|pollock|сайд|тилапі|пікш/],
  ['fish-silver',/оселед|сельд|herring|(^| )sild|скумбр|mackerel|makrell|шпрот|sprat|кільк|anchov|анчоус|sardine|сардин/],
  /* meat that has a picture of its own */
  ['veal',/телят|veal|kalv/],
  ['kovbasa',/ковбас(?!к)|колбас(?!к)|salami|салямі|салями|pepperoni|пепероні|сервелат|servelat|kabanos|кабанос|fenalår/],
  ['butter',/вершков\S* масл|масло вершк|(^| )масло( |$)/],
  ['seeds',/насінн|насіння|семечк|(^| )seeds( |$)|(^| )frø( |$)|solsikkefrø|chia|чіа|(^| )льон|flax|кунжут|sesame/],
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
  ['salo',/(^| )сало( |$)|\bsalo\b|шпик|smult|spekk/],
  ['sausage',/сосис|сардельк|wienerpølse|grillpølse|pølse|sausage|frankfurter|hot ?dog|хот-дог|хотдог|ковбаск/],
  ['bowl-with-spoon',/grøt/],
  /* the dairy shelf: what is spread, spooned or poured, before cheese,
     yoghurt and milk take the rest */
  ['cream-cheese',/philadelphia|cream ?cheese|kremost|smøreost|крем-сир|крем сир|вершковий сир|сир вершковий|сливочный сыр|творожный сыр|mascarpone|маскарпоне/],
  ['sour-cream',/sour cream|rømme|сметан|crème fraîche|creme fraiche/],
  ['cottage-cheese',/cottage|hytteost|творог|кисломолочн|сир домашн|зернист/],
  ['cream-carton',/fløte|вершки|сливки|(heavy|whipping|double|single|cooking) cream/],
  /* drinks first: a juice, a shake or a coffee is named after what is in it.
     Brand words are matched as whole words — "cola" must not find
     chocolate, nor "brus" bruschetta. */
  ['can-energy',/red ?bull|monster|\bburn\b|celsius|nocco|battery|energy ?drink|energidrikk|енергетик/],
  ['bottle-water',/\b(water|vann|farris|imsdal|bonaqua|evian|vichy)\b|(^| )вода( |$)|mineralvann|sparkling/],
  ['bottle-cola',/\b(coca|cola|pepsi|colatonic)\b|coca-cola|(^| )кола( |$)/],
  ['bottle-orange',/\bfanta\b|\bsolo\b|appelsinbrus|orange soda|mirinda|фанта/],
  ['bottle-lime',/\bsprite\b|\b7 ?up\b|lemon ?lime|sitronbrus|mountain dew|спрайт/],
  ['can-soda',/\bbrus\b|\bsoda\b|\bsoft ?drink|lemonade|limonade|лимонад|газован/],
  ['espresso',/espresso|ristretto|еспресо|эспрессо/],
  ['latte',/latte|cappuccino|flat ?white|macchiato|mocha|лате|капучино/],
  ['coffee-togo',/coffee|kaffe|americano|cold brew|iskaffe|кава|кофе/],
  ['teacup-without-handle',/\btea\b|\bte\b|чай|matcha/],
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
  ['glass-of-milk',/kefir|кефір|кефир|ряжанк|biola|cultura/],
  ['chocolate-bar',/milk chocolate|melkesjokolade|молочний шоколад/],
  ['milk-carton',/milk|melk|mjølk|молок|молоч|mleko|\blait\b|leche/],
  /* a drink named only as a drink: "Fruktdrikk", "напій фруктовий" (after
     the energy, protein and milk drinks above, which say what they are) */
  ['juice-bottle',/drikk|drink|напій|напо[їі]|напиток/],

  /* dairy and eggs */
  ['egg',/\begg|eggs|\begg\b|яйц|яєц|яєчн|яичн|яйк|omelet|омлет/],
  ['yogurt-cup',/yog|yoghurt|jogurt|йогурт|skyr|kvarg|quark|cottage|сир кисломол|творог|кисломол|\bfrozen yo/],
  ['bowl-with-spoon',/\boat|havre|porridge|grøt|(^| )каша( |$)|kasha|вівсян|овсян|хлоп/],
  ['cereal-box',/frokostbland|cereal|corn ?flakes|cornflakes|granola|müsli|musli|muesli|cheerios|пластів|мюслі|гранол/],
  ['cheese-wedge',/chees|\bost\b|ostehøvel|norvegia|jarlsberg|mozzarel|моцарел|parmes|cheddar|feta|brie|gouda|(^| )сир( |$)|сыр|halloumi|ricotta|brunost|geitost|бринз|сулугун|рікот|пармезан/],
  ['butter',/butter|smør|масло вершк|сливочн|margarin|bremykt/],

  /* meat and fish — a soup named after its meat is still a soup */
  ['steaming-bowl',/soup|suppe|(^| )суп( |$)|бульйон|бульон|юшк|солянк|окрошк|розсольник|(^| )уха( |$)|\bsodd\b/],
  ['bacon',/bacon|бекон|sidefles/],
  ['poultry-leg',/chicken|kylling|курк|куриц|куряч|курин|(^| )кур( |$)|курят|turkey|kalkun|індич|индей|\bduck\b/],
  ['fish',/fish|fisk|(^| )риб|рибн|(^| )рыб|salmon|laks|лосос|сьомг|cod|torsk|тріск|треск|tuna|tunfisk|тунец|тунець|makrell|mackerel|скумбр|\bsei\b|seifil|hyse|haddock|ørret|trout|sild|herring|оселед|сельд|trout|ørret|форел/],
  ['shrimp',/shrimp|prawn|reker|креветк/],
  ['crab',/crab|krabbe|краб/],
  ['cut-of-meat',/kjøttdeig|kjøttboll|kjøttkak|minced|\bmince\b|ground (beef|pork|meat)|beef|storfe|okse|яловичин|говядин|pork|svin|свинин|свиняч|свин|biff|steak|стейк|entrecote|indrefil|lamb|lam\b|баранин|\bham\b|skinke|шинк|ветчин|kebab|karbonade|фарш|м'ясо|мясо|meat|kjøtt/],
  ['meat-on-bone',/ribbe|ribs|ребр|pinnekjøtt|холодец|холодець|сюльт|\bsylte|wienerpølse|pølse|sausage|ковбас|колбас|сосис|salami|салямі|салями/],

  /* grains and dishes */
  ['spaghetti',/pasta|spaghetti|spagetti|макарон|спагет|penne|fusilli|lasagn|nudl|noodle|локшин|лапш|tortellin|ravioli/],
  ['curry-rice',/curry|карі|карри|tikka|masala/],
  ['cooked-rice',/\brice\b|\bris\b|рис|risotto|basmati|jasmin|bulgur|булгур|couscous|кускус|quinoa|кіноа|киноа|крупа|гречк|buckwheat|bokhvete|манн|semolin|perlegryn|перлов|пшон|millet/],
  ['pizza',/pizza|піца|пицц|grandiosa/],
  ['hamburger',/burger|бургер/],
  ['taco',/taco|тако/],
  ['burrito',/burrito|wrap|буріто|буррито|tortilla|тортил|lefse|lompe/],
  ['sandwich',/sandwich|сендвіч|сэндвич|бутерброд|toast|тост|baguett.*fyll/],
  ['sushi',/sushi|суші|суши|maki|nigiri/],
  ['dumpling',/dumpling|вареник|пельмен|gyoza|dim ?sum/],
  ['pancakes',/pancake|pannekake|млинц|блин|оладк|сирник|сырник|lapper/],
  ['waffle',/waffle|vaffel|вафл/],
  ['croissant',/croissant|круасан|круассан|пиріж|пирож|пампуш|wienerbrød|bolle|булоч|kanelbolle|skolebrød/],
  ['bagel',/bagel|бейгл/],
  ['baguette-bread',/baguett|багет|ciabatta|чіабат/],
  ['bread',/bread|brød|хліб|хлеб|loaf|rundstykk|knekkebrød|crispbread|fullkorn|grovbrød|рисові хлібці|хлібц|wasa|kneip/],
  ['flatbread',/flatbread|naan|pita|піта|лаваш|lavash/],
  ['steaming-bowl',/soup|suppe|суп|борщ|borsch|бульйон|бульон|broth|ramen|pho\b/],
  ['pot-of-food',/stew|gryte|fårikål|farikal|печеня|жарке|жаркое|гуляш|gulasj|goulash|бограч|бігус|бигус|рагу|chili|chilli|плов|plov|lapskaus|toro|middag|dinner|ready meal|ferdigrett|fjordland/],
  ['green-salad',/salad|salat|салат|bowl/],

  /* fruit */
  /* fruit and vegetables drawn here, before the emoji rules below (a pumpkin,
     "гарбуз", would otherwise read as a watermelon, "арбуз") */
  ['dried-fruit',/курага|урюк|чорнослив|prune|sviske|фінік|(^| )dates?( |$)|dadler|dried fruit|сухофрукт|tørket frukt/],
  ['plum',/(^| )слив(а|и|ою|у)?( |$)|(^| )plums?( |$)|plomme/],
  ['pomegranate',/(^| )гранат|pomegranate|granateple/],
  ['fig',/інжир|инжир|(^| )figs?( |$)|fiken/],
  ['persimmon',/хурм|persimmon|(^| )kaki( |$)|sharon/],
  ['raspberry',/малин|raspberr|bringebær/],
  ['currant',/смородин|currant|(^| )rips|solbær/],
  ['gooseberry',/аґрус|агрус|крижовник|gooseberr|stikkelsbær/],
  ['cranberry',/журавлин|клюкв|cranberr|tranebær|брусниц|lingonberr|tyttebær/],
  ['pumpkin',/гарбуз|pumpkin|gresskar|тыкв|butternut/],
  ['beetroot',/буряк|бурак|свекл|beetroot|(^| )beets?( |$)|rødbet/],
  ['radish',/редис|редьк|radish|reddik/],
  ['green-beans',/стручков|green beans|string beans|haricot|aspargesbønn/],
  ['asparagus',/спарж|asparag|asparges/],
  ['zucchini',/кабач|zucchini|courgette|squash|цукіні/],
  ['celery',/селер|celery|selleri/],
  ['cabbage',/^(?!.*(цвітн|cauliflower|blomkål)).*(капуст|cabbage|hodekål|kvitkål|(^| )kål( |$)|savoy)/],
  ['banana',/banan|банан/],
  ['pineapple',/pineapple|ananas|ананас/],
  ['red-apple',/apple|eple|яблу|яблок/],
  ['tangerine',/orange|appelsin|апельсин|mandarin|мандарин|clementin|klementin|grapefruit|грейпфрут/],
  ['lemon',/lemon|sitron|лимон|lime\b|лайм/],
  ['grapes',/grape|drue|виноград|rosin|raisin|родзинк|изюм/],
  ['strawberry',/strawberr|jordbær|полуниц|клубник/],
  ['cherries',/cherr|kirsebær|вишн|черешн/],
  ['blueberries',/blueberr|blåbær|чорниц|черник|berries|bær\b|ягід|ягод|bringebær|raspberr|малин|ожин|blackberr|bjørnebær/],
  ['pear',/pear|pære|груш/],
  ['peach',/peach|fersken|персик|nectarin|nektarin|нектарин|apricot|aprikos|абрикос/],
  ['watermelon',/watermelon|vannmelon|кавун|арбуз/],
  ['melon',/melon|диня|дыня/],
  ['mango',/mango|манго/],
  ['kiwi-fruit',/kiwi|ківі|киви/],
  ['coconut',/coconut|kokos|кокос/],
  ['avocado',/avocado|avokado|авокадо|guacamole/],

  /* vegetables */
  ['ketchup',/ketchup|кетчуп|\bsauce\b|\bsaus\b|sriracha|dressing|majones|mayo|соус|майонез|mustard|sennep|гірчиц|salsa|сальс|pesto|песто|balsamic|бальзам|vinegar|eddik|оцет/],
  ['tomato',/tomat|томат|помідор|помидор/],
  ['roasted-sweet-potato',/sweet ?potato|søtpotet|батат/],
  ['potato',/potato|potet|картопл|картофел|fries|pommes|chips|чіпс|чипс|\bmos\b/],
  ['carrot',/carrot|gulrot|gulrøt|морква|морков/],
  ['ear-of-corn',/\bcorn\b|mais|кукурудз|кукуруз/],
  ['broccoli',/broccol|brokkoli|брокол|cauliflower|blomkål|цвітна капуст/],
  ['cucumber',/cucumber|agurk|огір|огур|zucchini|squash|кабач/],
  ['leafy-green',/spinach|spinat|шпинат|lettuce|ruccola|rucola|kale|grønnkål|kål\b|cabbage|капуст|vegetable|grønnsak|овоч|овощ|arugula|rocket|рукол/],
  ['bell-pepper',/paprika|bell pepper|перець болг|перец болг|солодкий перець|перець солодк/],
  ['hot-pepper',/chili|jalape|чилі/],
  ['ginger-root',/ginger|ingefær|імбир/],
  ['garlic',/garlic|hvitløk|часник|чеснок/],
  ['onion',/onion|løk|цибул|лук/],
  ['mushroom',/mushroom|sopp|champignon|гриб|печериц/],
  ['eggplant',/eggplant|aubergine|баклажан/],
  ['oil-bottle',/olive oil|olivenolje|\boil\b|\bolje\b|rapsolje|олія|масло олив|масло соняш/],
  ['olive',/olive|oliven|олив|маслин/],
  ['peanuts',/peanut|peanøtt|арахіс|арахис|\bnut|nøtt|горіх|орех|mandel|mandl|almond|мигдал|миндал|cashew|кеш'ю|кешью|walnut|valnøtt|кешʼю|фундук|hazelnut|hasselnøtt/],
  ['beans',/bean|bønn|квасол|фасол|lentil|linser|сочевиц|чечевиц|chickpea|kikert|нут|hummus|хумус|tempeh|темпе( |$)/],
  ['pea-pod',/\bpea|erter|горох|горошок|edamame|едамаме/],

  /* nuts, sweets, snacks */
  ['protein-bar',/protein ?bar|proteinbar|barebells|quest bar|протеїновий батончик|батончик/],
  ['chocolate-bar',/chocolate|sjokolade|шоколад|kvikk lunsj|freia|snickers|mars\b|twix|bounty|kitkat|\bbar\b/],
  ['cookie',/cookie|kjeks|печив|печень|biscuit|oreo|digestive|cracker|крекер/],
  ['doughnut',/donut|doughnut|smultring|пончик/],
  ['birthday-cake',/cake|kake|торт|тістеч|пирожн/],
  ['pie',/pie\b|pai\b|пиріг|пирог/],
  ['soft-ice-cream',/ice ?cream|iskrem|морозив|мороженое|gelato/],
  ['candy',/candy|godteri|smågodt|цукерк|конфет|gummy|seigmenn|marshmallow/],
  ['honey-pot',/honey|honning|(^| )мед( |$)|мёд|syrup|sirup|сироп/],
  ['popcorn',/popcorn|попкорн/],
  ['pretzel',/pretzel|крендел/],
  ['shallow-pan-of-food',/tofu|тофу/],
  ['candy',/\bsugar|цукор|сахар|sukker/],
  ['salt',/\bsalt|сіль|соль|spice|krydder|спеці|специ|cinnamon|kanel|кориц/]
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
const FOOD_KIND_MEDIUM={'bottle-water':1,'milk-carton':1,'glass-of-milk':1,'cream-carton':1,'sour-cream':1,'oil-bottle':1,'butter':1,'ketchup':1};
const FOOD_KIND_WITH=/ (with|in|on|med|i|på|на|у|в|з|із|зі|с|со) /;
function foodKindOf(s){
  for(let i=0;i<FOOD_KIND_RULES.length;i++)if(FOOD_KIND_RULES[i][1].test(s))return i;
  return-1;
}
/* The illustration key for a food name. The name is read with its brand in
   front of it, as the app stores it ("Coop · Kjøttdeig"), and a brand rarely
   matches anything, so it does no harm; a brand that IS the food (Fjordland
   ready meals) is in the rules on purpose. */
function foodKind(name){
  const s=foodKindText(name);
  if(!s)return'fork-and-knife';
  const i=foodKindOf(s);
  if(i<0)return'fork-and-knife';
  const k=FOOD_KIND_RULES[i][0];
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
