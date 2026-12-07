/* OVERHUMAN — text by key: t(), the plural, the numbers, the device language
   The engine in core/lang.js, booted as the app boots it (store, then lang) in
   a fresh context per case, so the device's languages and the stored choice
   are real inputs and not stubs of the functions under test.

   Every expected value here is written from the grammar, not read off the
   code: Ukrainian counts 1 / 2–4 / 5–20 / 21 / 22 / 25 / 111 the way any
   Ukrainian grammar book lists them, and a fraction takes the genitive
   singular ("1,5 кілограма"). English has one form for 1 and one for the rest.

     node test/t.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const SRC=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');

/* languages: what the device lists (undefined = no navigator at all).
   stored: the language picked in the settings, or nothing. */
function boot(languages,stored){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  if(languages!==undefined)ctx.navigator={languages,language:languages[0]||''};
  vm.createContext(ctx);
  vm.runInContext(SRC+(stored?';ST.settings.lang='+JSON.stringify(stored):'')+
    ';globalThis.A={t,strings,STR,detectLang,LANGUAGE,LOC,fmtNum,fmtDate,ST};',ctx);
  return ctx.A;
}

let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function throws(f,re,m){let ok=false;try{f()}catch(e){ok=re.test(e.message);if(!ok)throw new Error(m+': wrong error '+e.message)}if(!ok)throw new Error(m+': did not throw')}

/* ---------- the language a new person gets ---------- */
/* The owner's rule: Ukrainian, or any other Cyrillic language → Ukrainian;
   Latin script and everything else → English; nothing listed → English. */
const DEVICE=[
  [['uk-UA'],'uk','a Ukrainian phone'],
  [['ru-RU'],'uk','Russian is Cyrillic: the reader is far better served by Ukrainian'],
  [['be-BY'],'uk','Belarusian is Cyrillic'],
  [['bg-BG'],'uk','Bulgarian is Cyrillic'],
  [['kk-KZ'],'uk','Kazakh is Cyrillic'],
  [['sr-Cyrl-RS'],'uk','Serbian in Cyrillic'],
  [['sr-Latn-RS'],'en','Serbian that says it is written in Latin'],
  [['en-US'],'en','an American phone'],
  [['nb-NO'],'en','a Norwegian phone'],
  [['de-DE'],'en','a German phone'],
  [[],'en','a device that lists nothing'],
  [['en-US','uk-UA'],'uk','Ukrainian second on the list still means a Ukrainian reader'],
  [['nb-NO','ru-RU'],'en','otherwise the first language decides'],
  [['UK'],'uk','case does not matter'],
];
DEVICE.forEach(([langs,want,why])=>test('device '+JSON.stringify(langs)+' → '+want+' ('+why+')',()=>{
  is(boot(langs).LANGUAGE(),want);
  is(boot().detectLang(langs),want,'detectLang given the list directly');
}));
test('no navigator at all (a test context, a worker) → English, not a crash',()=>{
  is(boot(undefined).LANGUAGE(),'en');
});
test('the choice made in the settings wins over the device, both ways',()=>{
  is(boot(['uk-UA'],'en').LANGUAGE(),'en','English chosen on a Ukrainian phone');
  is(boot(['en-US'],'uk').LANGUAGE(),'uk','Ukrainian chosen on an English phone');
  is(boot(['uk-UA'],'de').LANGUAGE(),'uk','a stored value that is not a language we have is ignored');
});
test('the locale follows the language',()=>{
  is(boot(['uk-UA']).LOC(),'uk-UA'); is(boot(['en-US']).LOC(),'en-GB');
});

/* ---------- keys ---------- */
function withTable(langs,stored){
  const A=boot(langs,stored);
  A.strings('food',{
    add:['Add food','Додати їжу'],
    only_en:['Scan a label',''],
    week:['Week {n} of {total}','Тиждень {n} з {total}'],
    order:['{name} logged {food}','{food} додав(-ла) {name}'],
    items:{en:{one:'{n} item',other:'{n} items'},
           uk:{one:'{n} продукт',few:'{n} продукти',many:'{n} продуктів',other:'{n} продукту'}},
    kg:{en:{one:'{n} kilogram',other:'{n} kilograms'},
        uk:{one:'{n} кілограм',few:'{n} кілограми',many:'{n} кілограмів',other:'{n} кілограма'}},
  });
  return A;
}
test('a key reads in the interface language',()=>{
  is(withTable(['en-US']).t('food.add'),'Add food');
  is(withTable(['uk-UA']).t('food.add'),'Додати їжу');
});
test('a missing Ukrainian falls back to the English, whole — never a mix',()=>{
  is(withTable(['uk-UA']).t('food.only_en'),'Scan a label');
});
test('placeholders are filled, and each language keeps its own word order',()=>{
  is(withTable(['en-US']).t('food.week',{n:3,total:5}),'Week 3 of 5');
  is(withTable(['uk-UA']).t('food.week',{n:3,total:5}),'Тиждень 3 з 5');
  is(withTable(['en-US']).t('food.order',{name:'Ola',food:'Skyr'}),'Ola logged Skyr');
  is(withTable(['uk-UA']).t('food.order',{name:'Ola',food:'Skyr'}),'Skyr додав(-ла) Ola');
});
test('a placeholder with no value stays visible instead of turning into "undefined"',()=>{
  is(withTable(['en-US']).t('food.week',{n:3}),'Week 3 of {total}');
});
test('an unknown key shows itself, so the gap is seen',()=>{
  is(withTable(['en-US']).t('food.nope'),'food.nope');
});

/* The counts the rule names: 0, 1, 2, 5, 11, 21, 22, 25 — and the teens and a
   hundred-and-something, where a naive "last digit" rule goes wrong. */
const UK_ITEMS={0:'0 продуктів',1:'1 продукт',2:'2 продукти',3:'3 продукти',4:'4 продукти',5:'5 продуктів',
  11:'11 продуктів',12:'12 продуктів',14:'14 продуктів',21:'21 продукт',22:'22 продукти',25:'25 продуктів',
  101:'101 продукт',111:'111 продуктів',112:'112 продуктів',122:'122 продукти'};
test('Ukrainian plural: 1 / 2–4 / 5+ / 11–14 / 21 / 22 / 25 / 111',()=>{
  const A=withTable(['uk-UA']);
  Object.keys(UK_ITEMS).forEach(n=>is(A.t('food.items',{n:+n}),UK_ITEMS[n],n+' items'));
});
const EN_ITEMS={0:'0 items',1:'1 item',2:'2 items',5:'5 items',11:'11 items',21:'21 items',22:'22 items',25:'25 items'};
test('English plural: only exactly 1 is singular — 21 is "21 items"',()=>{
  const A=withTable(['en-US']);
  Object.keys(EN_ITEMS).forEach(n=>is(A.t('food.items',{n:+n}),EN_ITEMS[n],n+' items'));
});
test('a fraction takes the genitive singular in Ukrainian and the plural in English, with the language\'s decimal mark',()=>{
  is(withTable(['uk-UA']).t('food.kg',{n:1.5}),'1,5 кілограма');
  is(withTable(['en-US']).t('food.kg',{n:1.5}),'1.5 kilograms');
});

/* ---------- registering ---------- */
test('an entry without English is refused at load',()=>{
  const A=boot(['en-US']);
  throws(()=>A.strings('x',{a:['','Щось']}),/no English/,'empty English');
  throws(()=>A.strings('x',{b:{uk:'Щось'}}),/no English/,'missing English');
});
test('a key defined twice is refused at load',()=>{
  const A=boot(['en-US']);
  A.strings('x',{a:['A','А']});
  throws(()=>A.strings('x',{a:['B','Б']}),/twice/,'second definition');
});

/* ---------- numbers and dates ---------- */
test('numbers are written the language\'s way',()=>{
  const uk=boot(['uk-UA']), en=boot(['en-US']);
  is(uk.fmtNum(1.5),'1,5'); is(en.fmtNum(1.5),'1.5');
  is(uk.fmtNum(12500),'12 500','Ukrainian groups thousands with a no-break space');
  is(en.fmtNum(12500),'12,500');
  is(uk.fmtNum(102.25),'102,25'); is(en.fmtNum(0.333),'0.33','two decimals at most');
});
test('a date is read as a local date and written the language\'s way',()=>{
  is(boot(['en-US']).fmtDate('2026-12-05'),'5 Dec');
  is(boot(['uk-UA']).fmtDate('2026-12-05'),'5 груд.');
  is(boot(['en-US']).fmtDate('nonsense'),'','a bad date prints nothing rather than "Invalid Date"');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
