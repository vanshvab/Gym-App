/* Calories of cardio (Ivan, 27 Dec): «Калорії не брати… з тренажерів. Завжди пріоритет за надійнішим і якіснішим
   джерелом». Power, then the watch, then the pulse, then time and weight. The expected figures are worked out by hand
   from the published formula (Keytel 2005) and the 2024 Compendium, in the comments.

     node test/cardio-energy.test.js                                                          */
const fs=require('fs'), path=require('path'), vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1));
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function near(a,b,tol,m){if(!(Math.abs(a-b)<=tol))throw new Error((m||'')+' got '+a+' want '+b)}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;globalThis.__k=function(a,kg,r){return eaActKcal(a,kg,r)};globalThis.__who=function(s,age){ST.profile.sex=s;delete ST.profile.bday;ST.profile.born=age?new Date().getFullYear()-age:null};',ctx);
const K=(a,kg,r)=>ctx.__k(a,kg,r||0), who=(s,age)=>ctx.__who(s,age);

t('a man of 36, 84 kg, 30 min of treadmill at 144: 428 kcal in all, 398 above a rest of 1 kcal a minute',()=>{
  who('m',36);   // −55.0969 + 0.6309·144 + 0.1988·84 + 0.2017·36 = 59.7131 kJ/min; ÷ 4.184 · 30 = 428.15
  const a={type:'treadmill',dur:30,hr:144};
  near(K(a,84).kcal,428.15,.1); near(K(a,84,1).kcal,398.15,.1); is(K(a,84).src,'hr');
});
t('a woman of 30, 60 kg, 30 min of exercise bike at 140: 264 kcal',()=>{
  who('f',30);   // −20.4022 + 0.4472·140 − 0.1263·60 + 0.074·30 = 36.8478 kJ/min; ÷ 4.184 · 30 = 264.21
  near(K({type:'spin',dur:30,hr:140},60).kcal,264.21,.1);
});
t('power beats the watch, the watch beats the pulse, the pulse beats time and weight',()=>{
  who('m',36); const a={type:'spin',dur:30,hr:144,kcal:300,pw:150};
  near(K(a,84).kcal,270,.01,'150 W for 1800 s is 270 kJ, a kcal a kJ'); is(K(a,84).src,'power');
  delete a.pw; is(K(a,84),{kcal:300,src:'watch'}); delete a.kcal; is(K(a,84).src,'hr'); delete a.hr;
  near(K(a,84).kcal,252,.01,'7 MET: 6 · 84 · 0.5'); is(K(a,84).src,'met');
});
t('a pulse the formula was not made for is not used: too low, a child, sex or age not said, the pool, a game',()=>{
  who('m',36);   // the age's maximum 208 − 25.2 = 182.8; 57 % is 104.2
  is(K({type:'run',dur:30,hr:104},84).src,'met'); is(K({type:'run',dur:30,hr:105},84).src,'hr');
  is(K({type:'swim',dur:30,hr:144},84).src,'met'); is(K({type:'other',gtype:'tennis',dur:30,hr:144},84),null);
  who('m',17); is(K({type:'run',dur:30,hr:144},84).src,'met');
  who('',36); is(K({type:'run',dur:30,hr:144},84).src,'met'); who('m',0); is(K({type:'run',dur:30,hr:144},84).src,'met');
});
t('over nine tenths of the maximum it counts nine tenths',()=>{
  who('m',36);   // 164.52: −55.0969 + 103.7957 + 16.6992 + 7.2612 = 72.6592 kJ/min → 17.366 kcal/min
  near(K({type:'run',dur:10,hr:180},84).kcal,173.66,.1);
});
t('the machines the app calls Other have their own cost: 30 min at 80 kg',()=>{
  who('m',36); const at=g=>K({type:'other',gtype:g,dur:30},80);
  is([at('elliptical').kcal,Math.round(at('stair_climbing').kcal),at('indoor_rowing').kcal,Math.round(at('ski_machine').kcal),at('jump_rope').kcal],[160,332,160,232,400]);
  is(at('padel'),null,'padel has none still');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
