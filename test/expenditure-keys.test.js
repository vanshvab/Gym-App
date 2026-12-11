/* OVERHUMAN — the expenditure card is written through keys, in both languages
   What was wrong: the reasons "there is no expenditure number yet" for a reset
   date and for missing weigh-ins, the Expenditure card in Analytics and the
   energy-balance block were Ukrainian literals that only the global phrase
   dictionary turned into English, so a changed word left half an English line.
   They are keys now (food.need*, food.exp*, food.bal*).

   Expected texts are written by hand from the sentences, not read off the code.
     node test/expenditure-keys.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1));
function boot(lang){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:[lang]},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b){if(a!==b)throw new Error('got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const base={food:99,needFood:1,days:14,partial:0,weighA:2,weighB:1,needWeigh:3};
const W={'en-US':{
  noBefore:'No weigh-in at the start of the window: there is nothing to measure the weight change from.',
  weigh:'Weigh-ins in the first half of the window: 2, in the second: 1. At least 3 in each are needed, otherwise the weight change is guessed, not measured.'},
 'uk-UA':{
  noBefore:'Немає зважування на початок вікна: рух ваги нема від чого відміряти.',
  weigh:'Зважувань за першу половину вікна: 2, за другу: 1. Потрібно щонайменше по 3 — інакше рух ваги не виміряний, а домислений.'}};
Object.keys(W).forEach(lang=>{
  const A=boot(lang);
  t(lang+': no weigh-in at the start of the window',()=>is(A.measureNeedsText(Object.assign({},base,{before:null})).join('|'),W[lang].noBefore));
  t(lang+': too few weigh-ins in a half',()=>is(A.measureNeedsText(Object.assign({},base,{before:{}})).join('|'),W[lang].weigh));
});
t('the card and the balance block carry no Ukrainian literal passed to the screen',()=>{
  const s=fs.readFileSync(path.join(ROOT,'ui','screen-food.js'),'utf8');
  [/insightCard\('Витрати'/,/>Енергобаланс</,/<span>Їжа<\/span>/,/<span>Різниця<\/span>/,/'ккал\/день'/].forEach(re=>{
    if(re.test(s))throw new Error('literal is back: '+re);
  });
  const n=fs.readFileSync(path.join(ROOT,'domain','nutrition.js'),'utf8');
  if(/out\.push\('(Позначено|Немає зважування|Зважувань)/.test(n))throw new Error('a measureNeedsText sentence is a literal again');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
