/* OVERHUMAN — the plan asks for loads the gym has, in steps RP calls
   conservative, and leaves a rep range by adding weight (audit TL4, TL5, TL6
   against RP Strength, 15 Dec; Ivan, 21 Dec: «Да, звісно.» to «Дозволяєш
   виправити ці помилки в логіці тренувань за правилами RP?»)

   What the lifter saw: dumbbells the rack does not have on the dumbbell
   bench (one light odd set in the log broke the step); a Romanian deadlift
   stepping 10 kg at a time; a cable target of 14.600000000000001 kg; and a
   wrist curl done far past its range to failure given half a kilo more — RP: "If you start to
   exit a range by adding reps, add weight to take yourself back into that
   range, even if the increments are big".

   The data: a Hevy export through the real importer, cut at
   16 Aug 2025, as in test/rp-same-day.test.js. Expected values by hand.

     node test/rp-load-steps.test.js                                        */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');

/* The block: week 1 = the days of 4–9 Aug, week 2 = 11–16 Aug. */
const W1=[['2025-08-04',0],['2025-08-05',1],['2025-08-06',2],['2025-08-07',3],['2025-08-08',4],['2025-08-09',5]];
const W2=[['2025-08-11',0],['2025-08-12',1],['2025-08-13',2],['2025-08-16',5]];
const NAMES=['Upper Heavy','Lower Heavy','Upper Light','Lower Light','Arms','Weak Points'];
function block(){
  const A=boot();A.hevyImport(CSV);
  A.ST.sessions=A.ST.sessions.filter(s=>s.date<='2025-08-16');
  const at=d=>{const s=A.ST.sessions.find(x=>x.date===d);ok(s,'ASSUMPTION BROKEN: no session on '+d);return s};
  const days=W1.map(([d,i])=>({name:NAMES[i],slots:at(d).entries.filter(e=>A.exCountsVolume(A.exById(e.exId))).map(e=>({exId:e.exId,sets:A.workSets(e).length}))}));
  const m=A.newMeso({name:'b',days,weeks:5,startRIR:3,endRIR:0});
  A.ST.mesos.push(m);m.active=true;
  const put=(s,w,di)=>{s.mesoId=m.id;s.week=w;s.dayIdx=di};
  W1.forEach(([d,i])=>put(at(d),1,i));W2.forEach(([d,i])=>put(at(d),2,i));
  return{A,m,at};
}
const exNamed=(A,n)=>{const e=A.CAT.find(x=>x.name===n);ok(e,'ASSUMPTION BROKEN: no '+n);return e};
const sets=(A,en)=>A.workSets(en).map(s=>s.w+'x'+s.reps+(s.rir!=null&&s.rir!==''?'@'+s.rir:''));

const idOf=(A,n)=>exNamed(A,n).id;
/* A five-week block of one movement from the history, the lifter doing
   exactly what the logger asks each week at the week's target reserve. */
function run(A,name){
  const ex=exNamed(A,name), rr=A.repRange(ex);
  const m=A.newMeso({name:'one',weeks:5,startRIR:3,endRIR:0,days:[{name:'d',slots:[{exId:ex.id,sets:3,repLow:rr[0],repHigh:rr[1]}]}]});
  A.ST.mesos.push(m);
  const out=[];let date='2025-08-18';
  for(let wk=1;wk<=5;wk++){
    const sg=A.suggestLoad(ex.id,m,wk,{dayIdx:0,lo:rr[0],hi:rr[1],date});ok(sg,'no target in week '+wk);
    out.push(sg.w);
    const tr=A.targetRIR(m,wk,ex.id);
    A.ST.sessions.unshift({id:'x'+wk+name,date,mesoId:m.id,week:wk,dayIdx:0,entries:[{exId:ex.id,sets:[0,1,2].map(()=>({w:sg.w,reps:sg.reps,rir:tr,done:true}))}]});
    date=A.addDays(date,7);
  }
  return out;
}

t('the dumbbell bench press is never prescribed a dumbbell that is not on the rack (an odd number of kilos)',()=>{
  /* The dumbbell loads up to 16 Aug: 5, 14, 16, 18 ... — every gap but the first is
     2 kg, so the step is 2 and every target is a multiple of it. */
  const{A}=block(), p=A.exProfile(idOf(A,'Dumbbell Bench Press'));
  is(A.planStep(idOf(A,'Dumbbell Bench Press'),p),2,'step');
  run(A,'Dumbbell Bench Press').forEach(w=>ok(Math.abs(w/2-Math.round(w/2))<1e-9,w+' kg is no dumbbell'));
});

t('the Romanian deadlift moves 2.5 kg and leaves its rep range at 95 x 10, not +10 kg',()=>{
  /* Loads 70, 80, 90, 100: the common gap is 10, but a barbell takes
     1.25 kg a side, so 2.5. The last 90 x 12 at RIR 2 is past the 5-10
     range: reps clamped to 10, load = 90 x (30 + 12 + 2) / (30 + 10 + 2) =
     94.3, to the plate 95; reps at 95 for RIR 2 = 44 x 90 / 95 - 32 =
     9.7, so 10. Belt squat (a machine), loads 60/80/100/120: gap 20, a
     plate-loaded machine's step is at most 5. */
  const{A}=block(), rd=idOf(A,'Romanian Deadlift'), bs=idOf(A,'Belt Squat');
  is(A.planStep(rd,A.exProfile(rd)),2.5,'RDL step');
  is(A.planStep(bs,A.exProfile(bs)),5,'belt squat step');
  const sg=A.suggestLoad(rd,null,0,{lo:5,hi:10});
  is([sg.w,sg.reps,sg.k],[95,10,'top']);
});

t('the cable lateral raise is asked for a pin on the stack, not a number between two',()=>{
  /* Hevy's pound stack: 2.3, 4.5, 6.8, 9 kg. Gaps 2.2 twice and 2.3 once:
     2.2. Every target at or under the heaviest pin logged is one of those pins. */
  const{A}=block(), id=idOf(A,'Cable Lateral Raise'), p=A.exProfile(id);
  is(A.planStep(id,p),2.2,'step');
  const pins=p.loads.map(x=>x/100);
  run(A,'Cable Lateral Raise').forEach(w=>ok(w>9||pins.indexOf(w)>=0,w+' kg is not on the stack '+pins.join(',')));
});

t('no suggested weight carries floating-point noise like 14.600000000000001 kg',()=>{
  /* 146 steps of 0.1 kg is 14.6. And every movement of the log, asked for
     its next target, gets a number with at most two decimals. */
  const{A}=block();
  is(A.roundLoad(14.6,0.1),14.6);is(A.floorLoad(14.65,0.1),14.6);
  const ids=[...new Set(A.ST.sessions.flatMap(s=>s.entries.map(e=>e.exId)))];
  let n=0;
  ids.forEach(id=>{const sg=A.suggestLoad(id,null,0,{});if(!sg||typeof sg.w!=='number')return;n++;
    ok(Math.round(sg.w*100)/100===sg.w,(A.exById(id)||{}).name+': '+sg.w)});
  ok(n>20,'ASSUMPTION BROKEN: only '+n+' movements with a target');
});

t('a wrist curl done 20 x 41 to failure on a 10-20 range goes up to 27.5 x 20, not 20.5 x 20',()=>{
  /* 8 Aug: 20 x 41 at RIR 0. The range top is 20, so the reps are clamped and
     RP's rule takes the load back into the range: 20 x (30 + 41 + 0) /
     (30 + 20 + 2) = 27.3, to the 2.5 kg step 27.5;
     reps for RIR 2 at 27.5: 71 x 20 / 27.5 - 32 = 19.6, so 20. */
  const{A}=block(), id=idOf(A,'Wrist Curl');
  const sg=A.suggestLoad(id,null,0,{lo:10,hi:20});
  is([sg.w,sg.reps,sg.k],[27.5,20,'top']);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
