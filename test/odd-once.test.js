/* OVERHUMAN — "it is correct" is said once

   What Ivan saw (15 Dec, a real workout, screenshot): «Підтягування в
   гравітроні», sets 1–3 all 27.3 kg × 15. Under set 3 "27,3 кг — звичайними
   млинцями й кроком тренажера таку вагу не скласти." with «Все вірно», and the
   same question again on every set. He wrote: «Не треба запитувати одне і теж
   кожного разу. Якщо людина увела що це правильно. Ти апка запам'ятовує і не
   питає більше в наступних сетах.» A lifter's comment he forwarded: «Раз
   підтвердила — не питай більше в цій вправі… Окей перевіряти актуальність
   через більші відрізки часу: кожен місяць наприклад».

   Expected values, worked out by hand:
     · 27.3 kg is 2730 hundredths; 2730 mod 25 = 5, so with no history every
       set of 27.3 carries the plate-step flag ('step') — before any answer.
     · After «Все вірно» on set 3: sets 1 and 2 (27.3 × 15), a set of 27.3 × 14,
       and a set of 31.8 kg (3180 mod 25 = 5) carry no flag on this movement.
       The same 27.3 on another movement (lat pulldown) still does.
     · The answer is stored as ST.oddOk['s_assisted_pull_up|step'] =
       {ok:true, at:<the moment>} — a value, stamped.
     · Next workout (the first saved through commitSession): 27.3 again → no flag.
     · 31 days after the answer (ODD_OK_DAYS 30, S111): the question may come
       back — but the step is learned. History 25 kg and 27.3 kg: gcd(2500,
       2730) = 10 → 0.1 kg; 27.3 and 29.9 lie on it (no flag), 27.35 does not
       (2735 mod 10 = 5 → 'step').
     · A hard flag is not silenced beyond its row: 12 kg × 27 against a usual
       27.5 kg reads as swapped ('swap': 12 is under half of 27.5, and 27 lies
       within 27.5 ± 25 %); confirmed on one row, the next row typed the same
       way still asks.
     · A set saved with 'step' unanswered (an older workout) counts in
       exProfile once 'step' is answered for the movement: maxW 27.3, not 25.

     node test/odd-once.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/draft.js','domain/recovery.js','data/strings/train.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:['uk-UA']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}

let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function is(got,want,m){if(!eq(got,want))throw new Error((m||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const GRAV='s_assisted_pull_up', LAT='s_lat_pulldown';
const S=(w,reps,o)=>Object.assign({w,reps,rir:'',done:true,warm:false,fail:false},o||{});
const codes=v=>v?v.flags.map(f=>f.code):null;
function draft(A,id,date,entries){
  const d={id,date,started:Date.now(),mesoId:null,week:0,dayIdx:0,dayName:'',fb:{},rest:null,fin:{},
    entries:entries.map(e=>({exId:e[0],src:null,note:'',rest:120,ss:null,rec:false,sets:e[1]}))};
  A.ST.draft=d; return d;
}

t('the catalogue still has the movement Ivan logged',()=>{
  const A=boot();
  ok(A.exById(GRAV)&&A.exById(LAT),'s_assisted_pull_up / s_lat_pulldown are gone from the catalogue');
});

t('a weight confirmed once is not questioned on the next set',()=>{
  const A=boot();
  const d=draft(A,'w1','2026-12-15',[[GRAV,[S(27.3,15),S(27.3,15),S(27.3,15)]],[LAT,[S(27.3,12)]]]);
  is([0,1,2].map(i=>codes(A.draftVerdict(d,0,i))),[['step'],['step'],['step']],'before the answer, every set asks:');
  const before=Date.now();
  A.oddConfirm(d,0,2);
  const rec=A.ST.oddOk&&A.ST.oddOk[GRAV+'|step'];
  ok(rec&&rec.ok===true&&rec.at>=before&&rec.at<=Date.now(),'the answer is a stamped value: '+JSON.stringify(rec));
  is([0,1,2].map(i=>codes(A.draftVerdict(d,0,i))),[null,null,null],'the same question was asked again on the other sets:');
  d.entries[0].sets.push(S(27.3,14),S(31.8,15));
  is([3,4].map(i=>codes(A.draftVerdict(d,0,i))),[null,null],'the same kind of question on this movement, other numbers:');
  is(codes(A.draftVerdict(d,1,0)),['step'],'another movement was silenced too');
});

t('a weight confirmed once is not questioned in the next workout',()=>{
  const A=boot();
  const d=draft(A,'w1','2026-12-15',[[GRAV,[S(27.3,15),S(27.3,15),S(27.3,15)]]]);
  A.oddConfirm(d,0,2);
  ok(A.commitSession(d,{now:Date.now()}),'the workout was not saved');
  const s0=A.ST.sessions.find(s=>s.id==='w1');
  is(s0.entries[0].sets.map(s=>s.odd||null),[null,null,null],'sets 1 and 2 were saved as "flagged, never confirmed":');
  const d2=draft(A,'w2','2026-12-18',[[GRAV,[S(27.3,15)]]]);
  is(codes(A.draftVerdict(d2,0,0)),null,'asked again in the next workout:');
});

t('a month on, the confirmed load is still known: the step is learned from it',()=>{
  const A=boot();
  A.ST.sessions=[{id:'h1',date:'2026-11-10',entries:[{exId:GRAV,sets:[S(25,15),S(25,15)]}]},
                 {id:'h2',date:'2026-11-12',entries:[{exId:GRAV,sets:[S(27.3,15),S(27.3,15)]}]}];
  A.ST.oddOk={[GRAV+'|step']:{ok:true,at:Date.now()-31*864e5}};
  const d=draft(A,'w3','2026-12-15',[[GRAV,[S(27.3,15),S(29.9,12),S(27.35,15)]]]);
  is([0,1,2].map(i=>codes(A.draftVerdict(d,0,i))),[null,null,['step']],'27.3 / 29.9 on the learned 0.1 kg step, 27.35 off it:');
  A.ST.oddOk={};
  is(codes(A.draftVerdict(d,0,0)),['step'],'and without the answer nothing is learned (the check is not switched off)');
});

t('a month on, the answer has aged and the question may come once more',()=>{
  const A=boot();
  A.ST.oddOk={[GRAV+'|step']:{ok:true,at:Date.now()-31*864e5}};
  const d=draft(A,'w4','2026-12-15',[[GRAV,[S(27.3,15)]]]);   // no history: no step to learn
  is(codes(A.draftVerdict(d,0,0)),['step']);
  A.ST.oddOk[GRAV+'|step'].at=Date.now()-29*864e5;
  is(codes(A.draftVerdict(d,0,0)),null,'29 days old still holds');
  A.ST.oddOk[GRAV+'|step']={ok:false,at:Date.now()};
  is(codes(A.draftVerdict(d,0,0)),['step'],'a withdrawn answer (ok:false) silences nothing');
});

t('weight and reps swapped are asked on every row, answered or not',()=>{
  const A=boot();
  A.ST.sessions=['2026-11-01','2026-11-05','2026-11-09'].map((dt,i)=>({id:'b'+i,date:dt,entries:[{exId:GRAV,sets:[S(27.5,15),S(27.5,14)]}]}));
  const d=draft(A,'w5','2026-12-15',[[GRAV,[S(12,27),S(12,27)]]]);
  is(codes(A.draftVerdict(d,0,0)),['swap']);
  A.oddConfirm(d,0,0);
  is(codes(A.draftVerdict(d,0,0)),null,'the row itself is answered');
  is(codes(A.draftVerdict(d,0,1)),['swap'],'the next row typed the same way is still asked');
  ok(!(A.ST.oddOk||{})[GRAV+'|swap'],'a hard flag left an answer behind for the movement');
});

t('a set saved unanswered counts as evidence once its kind is answered',()=>{
  const A=boot();
  A.ST.sessions=[{id:'h1',date:'2026-11-10',entries:[{exId:GRAV,sets:[S(25,15)]}]},
                 {id:'h2',date:'2026-11-12',entries:[{exId:GRAV,sets:[S(27.3,15,{odd:['step']})]}]}];
  is(A.exProfile(GRAV).maxW,25,'unanswered, the 27.3 set is not evidence');
  A.ST.oddOk={[GRAV+'|step']:{ok:true,at:Date.now()}};
  is(A.exProfile(GRAV).maxW,27.3,'answered, it is');
  A.ST.sessions[1].entries[0].sets[0].odd='load';   // an imported row the coarse limits refused (data/hevy.js)
  is(A.exProfile(GRAV).maxW,25,'an imported impossible row is not let in by it');
});

t('a reading does not write',()=>{
  const A=boot();
  A.ST.oddOk={[GRAV+'|step']:{ok:true,at:Date.now()-40*864e5}};
  const d=draft(A,'w6','2026-12-15',[[GRAV,[S(27.3,15)]]]);
  const was=JSON.stringify(A.ST);
  A.draftVerdict(d,0,0); A.draftOdd(d,true); A.exProfile(GRAV);
  is(JSON.stringify(A.ST)===was,true,'drawing the verdict changed the state');
});

t('the plate-step sentence is a key, in both languages',()=>{
  const A=boot();
  const d=draft(A,'w7','2026-12-15',[[GRAV,[S(27.3,15)]]]);
  is(A.draftVerdict(d,0,0).flags[0].msg,'27,3 кг — звичайними млинцями й кроком тренажера таку вагу не скласти.');
  A.ST.settings.lang='en';
  is(A.draftVerdict(d,0,0).flags[0].msg,'27.3 kg — ordinary plates and machine steps cannot make that load.');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
