/* OVERHUMAN — the grammatical-gender rule
   The app speaks to someone it does not know to be a man. Ukrainian marks
   gender on the past tense ("ти обрав" / "ти обрала"), on short adjectives
   and on "сам" / "сама", so a sentence that is natural for one reader is
   wrong for the other. The rule for user-facing text: say it in the present
   or future ("що обереш"), with a noun ("твій вибір"), with the app or the
   object as the subject ("стовпці розкладено"), or impersonally, and never
   with a masculine form that is about the reader. The app's own "I" is held
   to the same rule: "я обрав би" becomes "раджу взяти".

   WHAT THIS CHECKS: every Ukrainian word in the interface (ui/), the domain
   messages (domain/), the data layer's messages (data/) and app.js. It flags
     - a masculine past-tense verb: -ав -ив -ув -юв -яв, -шов (знайшов,
       пішов), -вся (повернувся) and a short list of irregular ones (їв,
       міг, хотів ...),
     - "сам" ("додаєш сам"), the commonest adjective that gives the gender
       away.
   The translation dictionary (data/i18n.js) is NOT scanned. Each live key is
   a substring of a source string that is scanned, so a masculine form there
   is caught at its source; scanning the dictionary as well would only add the
   keys nobody uses any more. The search-synonym data (exercise-names.js,
   exercise-search.js) is left out too, for the same reason lang.test.js
   leaves it out: that is input, not display.

   WHAT IT CANNOT CATCH — be honest about this before trusting a green run:
     - It reads word endings, not sentences. It does not know who the subject
       is. "мʼяз ще не відновився" is correct (the subject is a masculine
       noun) and looks exactly like "як відновився" (the reader). So the
       legitimate cases sit in an explicit allow-list below: a word plus a
       fragment of the sentence it stands in. THAT LIST IS THE WEAK POINT.
       An entry exempts that one word in any line containing the fragment,
       so a new masculine form written into the same sentence for the same
       word passes, and the fragment is matched by text, not by meaning: if
       someone rewrites a sentence so the subject becomes the reader but
       keeps the fragment, it stays green. Keep fragments narrow, and read
       the reason when you add one.
     - False positives: nouns and imperatives that end like a past tense
       (вправ, виправ, постав, прав, вистав). Those are word-level exceptions in
       LEXICAL, each with its reason.
     - False negatives, and these are real: a masculine adjective or
       participle ("ти готовий", "якщо впевнений"), a verb whose masculine
       form does not end as above (-ів verbs other than the few listed, since
       -ів is also the genitive plural of half the nouns in the app), a
       masculine noun in an address ("Привіт, друже") and anything built at
       run time from data. A word that is a masculine form only in context is
       invisible.
     - It does not read strings the tests never see: text in the HTML shell
       outside public/js is not scanned.

     node test/gender.test.js
*/
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');

/* Not display text addressed to anyone: search input, not output. */
/* food-kind.js and food-base.js keywords are search input matched against food names, never printed as an address to the reader. */
const SKIP=new Set(['domain/exercise-names.js','domain/exercise-search.js','data/i18n.js','domain/food-kind.js']);

/* Words that end like a masculine past tense and are not one. Exact words,
   lower case. */
const LEXICAL={
  'вправ':'вправа, genitive plural (exercises)',
  'виправ':'imperative of виправити (correct it)',
  'постав':'imperative of поставити (tick it)',
  'став':'imperative of ставити (set a deload)',
  'прав':'права, genitive plural',
  'підстав':'підстава, genitive plural (grounds)',
  'справ':'справа, genitive plural',
  'вистав':'imperative of виставити (set it)',
  'чорнослив':'a noun: prunes (data/foods.js)',
  'трав':'«трав.», the abbreviation of травень (May) in a date',
  'заплив':'noun: a swim',
  'відрив':'noun: the lift-off of the chest from the bench',
};

/* Masculine forms whose subject is a masculine NOUN (or an impersonal "то",
   "ніхто"), not the reader. {frag, word}: the word is exempt only when it
   stands in a line that contains frag, so another masculine form on the same
   line still fails. Every entry was read by hand; why is the sentence's
   subject. The fragment is matched in any file, which keeps it in step with
   the translation-dictionary keys that repeat the same sentence. */
const CASES=[
  {frag:'Прив’язати до місця',word:'прив',why:'the infinitive прив’язати, cut at its apostrophe'},
  {frag:'Зал прив’язано до цього місця',word:'прив',why:'the impersonal прив’язано, cut at its apostrophe'},
  {frag:'прив\'язувати локацію до залів',word:'прив',why:'a comment quoting Ivan: прив\'язувати, cut at its apostrophe'},
  {frag:'зал обирається сам',word:'сам',why:'subject: зал'},
  {frag:'Надрив, розтягнення',word:'надрив',why:'a noun: a tear. The -ив rule cannot tell a noun from a verb'},
  {frag:'Запишу, що сказав лікар',word:'сказав',why:'subject: лікар, a third party and not the reader'},
  {frag:'мʼяз ще не відновився',word:'відновився',why:'subject: мʼяз'},
  {frag:'які додав саме цей файл',word:'додав',why:'subject: файл'},
  {frag:'те, що додав саме файл',word:'додав',why:'subject: файл'},
  {frag:'те, що цей файл замінив',word:'замінив',why:'subject: файл'},
  {frag:'як минув день',word:'минув',why:'subject: день ("How was your day", ui/screen-finish.js wellBlock)'},
  {frag:'Як минув день',word:'минув',why:'subject: день (the title of the same block)'},
  {frag:'Якщо закінчився',word:'закінчився',why:'subject: тиждень (ellipsis of "тиждень")'},
  {frag:'Якщо тиждень ще не закінчився',word:'закінчився',why:'subject: тиждень'},
  {frag:'план витрат лишився як був',word:'лишився',why:'subject: план'},
  {frag:'План, звідки він узявся',word:'узявся',why:'subject: план'},
  {frag:'рушій бачить сам',word:'сам',why:'subject: рушій, not the reader'},
  {frag:'задає всі чотири числа сам',word:'сам',why:'subject: the engine, not the reader'},
  {frag:'каже, що намірив',word:'намірив',why:'subject: рушій'},
  {frag:'Сам цикл вести',word:'сам',why:'сам qualifies цикл, not the reader'},
  {frag:'поки рушій не виміряв',word:'виміряв',why:'subject: рушій'},
  {frag:'план не чіпав',word:'чіпав',why:'subject: план'},
  {frag:'зсув обмеженим кроком',word:'зсув',why:'a noun: a shift. The -ув rule cannot tell a noun from a verb'},
  {frag:'зсув уперся в стелю',word:'зсув',why:'a noun: a shift'},
  {frag:'план витрат лишився як був',word:'був',why:'subject: план'},
  {frag:'сет із цією вагою показав',word:'показав',why:'subject: сет'},
  {frag:'Сканер не запустився',word:'запустився',why:'subject: сканер'},
  {frag:'Сканер не завантажився',word:'завантажився',why:'subject: сканер'},
  {frag:'Імпорт не вдався',word:'вдався',why:'subject: імпорт'},
  {frag:'браузер не зміг',word:'зміг',why:'subject: браузер'},
  {frag:'Якщо то був один',word:'був',why:'subject: то (it)'},
  {frag:'дефіцит, який мав дати',word:'мав',why:'subject: дефіцит'},
  {frag:'Відсоток від калорій дав би',word:'дав',why:'subject: відсоток'},
  {frag:'менший обʼєм ішов',word:'ішов',why:'subject: обʼєм'},
  {frag:'поки їх ніхто не виміряв',word:'виміряв',why:'ніхто: generic, not the reader'},
  {frag:'якого ніхто не їв',word:'їв',why:'ніхто: generic, not the reader'},
  {frag:'Поки ніхто не підтвердив',word:'підтвердив',why:'ніхто: generic, not the reader'},
  {frag:'Лист пішов на',word:'пішов',why:'subject: лист'},
  {frag:'лист сам нікого не впускає',word:'сам',why:'subject: лист ("by itself")'},
  {frag:'вікно виміру ще містить сам перехід',word:'сам',why:'"сам" agrees with перехід (the very transition)'},
  {frag:'Тижневий обʼєм кожної групи той самий',word:'змінився',why:'subject: розклад'},
  {frag:'Змінився тільки розклад',word:'змінився',why:'subject: розклад'},
  {frag:'Запас був більший за ціль',word:'був',why:'subject: запас'},
  {frag:'запас був менший',word:'був',why:'subject: запас'},
  {frag:'запас, мабуть, був менший',word:'був',why:'subject: запас'},
  {frag:'які цей файл був замінив',word:'був',why:'subject: файл'},
  {frag:'які цей файл був замінив',word:'замінив',why:'subject: файл'},
  {frag:'щоб корпус був приблизно',word:'був',why:'subject: корпус'},
  {frag:'обертається сам плечовий суглоб',word:'сам',why:'сам agrees with суглоб (the joint itself)'},
  {frag:'щоб гриф опускався до верху грудей',word:'опускався',why:'subject: гриф'},
  {frag:'упор для стегон утримував тебе',word:'утримував',why:'subject: упор'},
  {frag:'хватом за сам гриф',word:'сам',why:'сам agrees with гриф (the bar itself)'},
  {frag:'ріст у метааналізі був меншим',word:'був',why:'subject: ріст'},
  {frag:'Яким би не був твій вибір',word:'був',why:'subject: вибір'},
  /* exercise descriptions: "щоб <masculine noun> <verb>" and imperatives */
  {frag:'щоб поперек лишався',word:'лишався',why:'subject: поперек'},
  {frag:'щоб трос був натягнутий',word:'був',why:'subject: трос'},
  {frag:'щоб трос тягнув голову',word:'тягнув',why:'subject: трос'},
  {frag:'якщо повтор не вдався',word:'вдався',why:'subject: повтор'},
  {frag:'валик лежав трохи вище',word:'лежав',why:'subject: валик'},
  {frag:'поперек не провисав',word:'провисав',why:'subject: поперек'},
  {frag:'вільний бік не розвертався',word:'розвертався',why:'subject: бік'},
  {frag:'гриф опускався до нижньої',word:'опускався',why:'subject: гриф'},
  {frag:'щоб трос не розвертав тебе',word:'розвертав',why:'subject: трос'},
  {frag:'валик утримував стегна',word:'утримував',why:'subject: валик'},
  {frag:'гриф стартував на рівні',word:'стартував',why:'subject: гриф'},
  {frag:'гриф ішов до нижньої',word:'ішов',why:'subject: гриф'},
  /* the scenes of the lifted weight (data/strings/things.js): the animal or the thing did it, never the reader */
  {frag:'Виделку пелікан приніс свою',word:'приніс',why:'subject: the animal in the picture'},
  {frag:'Лабрадор приніс свою гантель.',word:'приніс',why:'subject: the animal in the picture'},
  {frag:'Єноти кажуть, що він сам вийшов',word:'сам',why:'subject: єноти про холодильник'},
  {frag:'Єноти кажуть, що він сам вийшов',word:'вийшов',why:'subject: the animal in the picture'},
  {frag:'Сьогодні колодою був він',word:'був',why:'subject: the animal or the object in the picture'},
  {frag:'Цар звірів поїхав угору разом із гривою',word:'поїхав',why:'subject: the animal in the picture'},
  {frag:'Верблюд узяв води на всіх.',word:'узяв',why:'subject: the animal in the picture'},
  {frag:'Себе порахував двічі',word:'порахував',why:'subject: the animal in the picture'},
  {frag:'Він нічого й не почув',word:'почув',why:'subject: the animal in the picture'},
  {frag:'Він підняв іглу.',word:'підняв',why:'subject: the animal in the picture'},
  {frag:'Тобі дістався весь гелікоптер',word:'дістався',why:'subject: гелікоптер'},
  {frag:'Жираф пригнувся до керма.',word:'пригнувся',why:'subject: the animal in the picture'},
  {frag:'Вийшов день ніг',word:'вийшов',why:'subject: the animal in the picture'},
  {frag:'Диск на 20 кг пішов на перекус',word:'пішов',why:'subject: диск'},
  {frag:'Здалеку був схожий на муху',word:'був',why:'subject: the animal or the object in the picture'},
  {frag:'Краб лише затягнув пояс',word:'затягнув',why:'subject: the animal in the picture'},
  {frag:'У слона був день ніг.',word:'був',why:'subject: the animal or the object in the picture'},
  {frag:'У тебе був день слона',word:'був',why:'subject: the animal or the object in the picture'},
  {frag:'Ратрак не завівся.',word:'завівся',why:'subject: ратрак'},
  {frag:'Горіх майже здався',word:'здався',why:'subject: горіх'},
  {frag:'Бик лише показував дорогу',word:'показував',why:'subject: the animal in the picture'},
  {frag:'Бегемот її майже вирівняв',word:'вирівняв',why:'subject: the animal in the picture'},
  {frag:'і жоден не покотився',word:'покотився',why:'subject: диск'},
  {frag:'і жоден не вийшов на другий раунд',word:'вийшов',why:'subject: the animal in the picture'},
  {frag:'Угору поїхав цілий прайд:',word:'поїхав',why:'subject: the animal in the picture'},
  {frag:'Тейп закінчився',word:'закінчився',why:'subject: тейп'},
  {frag:'Морж перейшов до жонглювання.',word:'перейшов',why:'subject: the animal in the picture'},
  {frag:'Поміст скрипів, але витримав.',word:'витримав',why:'subject: поміст'},
  {frag:'У басейні приплив:',word:'приплив',why:'a noun: the tide'},
  {frag:'Страус забрав собі все депо:',word:'забрав',why:'subject: the animal in the picture'},
  {frag:'Океан позичив до вечора',word:'позичив',why:'subject: the animal in the picture'},
  {frag:'Решту крокодил лишив собі',word:'лишив',why:'subject: the animal in the picture'},
  {frag:'Тиранозавр важив',word:'важив',why:'subject: the animal or the ship'},
  {frag:'Завантажений «Титанік» важив',word:'важив',why:'subject: the animal or the ship'},
];

const PAST=/^[а-яіїєґʼ]{2,}(ав|ив|ув|юв|яв|шов|вся|овся)$/;
/* -ів / -ів verbs and other irregulars. -ів in general is the genitive plural
   of half the nouns here (сетів, днів, повторів), so only these are named. */
const IRREG=new Set(['їв','міг','зміг','хотів','хворів','відповів','зрозумів','розумів','ліг','виріс','приніс','виніс','вмер','мав','був','знав','мовчав']);
const SAM=new Set(['сам']);

function files(){
  const out=[];
  /* data/strings holds the keyed text: its Ukrainian halves are addressed to
     the reader like any other, so they are read too. */
  ['ui','domain','data','core','data/strings'].filter(d=>fs.existsSync(path.join(ROOT,d))).forEach(d=>fs.readdirSync(path.join(ROOT,d)).forEach(f=>{
    if(f.endsWith('.js')&&!SKIP.has(d+'/'+f))out.push(d+'/'+f);
  }));
  out.push('app.js');
  return out;
}
const WORD=/(?<![а-яіїєґʼ])[а-яіїєґʼ]+(?![а-яіїєґʼ])/gi;

/* The scan, kept as a function so the self-check below can feed it a line
   that must fail. */
function suspects(file,line){
  const hits=[];
  let m;
  WORD.lastIndex=0;
  while((m=WORD.exec(line))){
    const w=m[0].toLowerCase();
    if(LEXICAL[w])continue;
    if(PAST.test(w)||IRREG.has(w)||SAM.has(w))hits.push(w);
  }
  if(!hits.length)return[];
  return hits.filter(w=>!CASES.some(c=>c.word===w&&line.indexOf(c.frag)>=0));
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}
  catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}

t('no masculine form addressed at the reader in any interface string',()=>{
  const bad=[];
  files().forEach(f=>{
    fs.readFileSync(path.join(ROOT,f),'utf8').split('\n').forEach((line,i)=>{
      const h=suspects(f,line);
      if(h.length)bad.push(f+':'+(i+1)+' ['+h.join(', ')+'] '+line.trim().slice(0,90));
    });
  });
  if(bad.length)throw new Error('\n  '+bad.join('\n  '));
});

t('every allow-list entry still matches a line — a stale entry would hide a regression',()=>{
  const stale=CASES.filter(c=>{
    return !files().concat(['data/i18n.js']).some(f=>fs.readFileSync(path.join(ROOT,f),'utf8').indexOf(c.frag)>=0);
  });
  if(stale.length)throw new Error('no longer in the file: '+stale.map(c=>'«'+c.frag+'»').join('; '));
});

t('the scan is not vacuous: known masculine forms are caught',()=>{
  const must=[
    ['ui/x.js',"'Що б ти не обрав, далі однаково'"],
    ['ui/x.js',"'Як відновився і як зайшло'"],
    ['ui/x.js',"'Ти позначив цей день'"],
    ['ui/x.js',"'сети додаєш сам'"],
    ['ui/x.js',"'коли ти справді мало їв'"],
    ['ui/x.js',"'Ти повернувся'"],
    ['data/x.js',"'Ти увійшов'"],
    ['ui/x.js',"'я знайшов'"],
  ];
  must.forEach(([f,l])=>{if(!suspects(f,l).length)throw new Error('not caught: '+l)});
  const mustNot=[
    ['ui/x.js',"'Імпорт завершено'"],
    ['ui/x.js',"'вправ: 3, сетів на тиждень'"],
    ['ui/x.js',"'Яким би не був твій вибір'"],
    ['ui/x.js',"'відповідаєш, як відновлюєшся'"],
  ];
  mustNot.forEach(([f,l])=>{const h=suspects(f,l);if(h.length)throw new Error('false alarm: '+l+' → '+h)});
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
