/* OVERHUMAN — the import audit of 15 Dec (audit 2), one regression per thing the person saw.
   Real data: Ivan's full Hevy export and the Garmin archive as the reader writes it
   (test/fixtures/real), the MacroFactor header as test/import.test.js has it. Every expected
   number is worked out by hand from the file, written beside it.
     node test/import-audit2.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FIX=path.join(__dirname,'fixtures','real');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
 'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js','data/strings/imp.js',
 'data/api.js','data/sync.js','domain/garmin-ex.js','domain/garmin.js','domain/garmin-link.js','data/ex-match.js','data/garmin-link.js','data/garmin.js',
 'domain/set-spec.js','domain/program-text.js','domain/import-structure.js','data/workout-import.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,Map,Set,Intl,
    navigator:{languages:['en-GB']},Blob,Response,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},setInterval(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},addEventListener(){},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    api:async()=>null,signedIn:()=>false,fetch:()=>Promise.reject(new Error('no network'))};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+(e.stack||e.message).split('\n').slice(0,2).join(' | '))}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const WK=fs.readFileSync(path.join(FIX,'hevy-ivan-full-anon.csv'),'utf8');
const G=JSON.parse(fs.readFileSync(path.join(FIX,'garmin-ivan-anon.json'),'utf8'));
const parcel=()=>({acts:G.acts.map(a=>{const c=JSON.parse(JSON.stringify(a));delete c.id;delete c.src;delete c.imp;return c}),days:{},n:{}});
const sets=A=>{const o=[];A.ST.sessions.forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>o.push(x))));return o};
/* the bench press of 6 May 2026, 20:15 — the workout the audit edited */
const BENCH6=/^D1 \/ CUT MESO1 W1[^\n]*"6 May 2026, 20:15"[^\n]*Bench Press \(Barbell\),,,3,/m;

/* ---------- H1 ---------- */
t('a Hevy export in pounds imports its weights in kilograms, never as 0',()=>{
  const A=boot();
  /* the same export with Hevy's imperial column names; each number is then read as pounds */
  const L=WK.split('\n'); L[0]=L[0].replace('weight_kg','weight_lbs').replace('distance_km','distance_miles');
  const f=A.importInspect('workout_data.csv',L.join('\n'));
  is(f.adapter&&f.adapter.id,'hevy-workouts-lb','recognised as the pounds export, not read by the kg row: ');
  is(A.importUseMapping(f,f.map),[],'the mapping shown is accepted as it stands: ');
  A.importCommit([f],{});
  const s=A.ST.sessions.find(x=>x.hevy==='6 May 2026, 20:15'), b=s.entries.find(e=>e.exId==='s_bench_press');
  /* the file's 20, 40, 60, 80 as pounds: × 0.45359237 = 9.07, 18.14, 27.22, 36.29 kg */
  is(b.sets.slice(0,4).map(x=>x.w),[9.07,18.14,27.22,36.29],'bench press of 6 May in kg: ');
  /* a distance in miles: the 4 Walking Lunge rows carry 0.02 each; × 1.609344 = 0.032 → 0.03 km */
  is(sets(A).filter(x=>x.km).map(x=>x.km),[0.03,0.03,0.03,0.03],'distance in km: ');
});
t('a workout file whose weight column is missing is refused, not stored with every set at 0 kg',()=>{
  const A=boot(), a=A.importAdapter('hevy-workouts');
  const L=WK.split('\n'); L[0]=L[0].replace('weight_kg','load_kg');
  let err=null; try{A.workoutsRun(L.join('\n'),A.newImportBatch('workouts','x',{app:'Hevy'}),a)}catch(e){err=e.message}
  ok(err&&/weight_kg/.test(err),'the error names the column: '+err);
  is(A.ST.sessions.length,0,'nothing written: ');
  is(A.importInspect('w.csv',L.join('\n')).adapter,null,'the kg row no longer claims a file with no weight_kg: ');
});

/* ---------- H2 ---------- */
t('a workout edited in Hevy is updated on the next import, and undo puts it back',()=>{
  const A=boot();
  A.hevyImport(WK);
  const L=WK.split('\n'), i=L.findIndex(l=>BENCH6.test(l));
  L[i]=L[i].replace(/,normal,[\d.]+,\d+,/,',normal,100,8,');                    // set 3 was 80 × 12 in the file
  L.splice(i+1,0,L[i].replace('Bench Press (Barbell)','Dumbbell Fly').replace(',3,',',0,'));
  const r=A.hevyImport(L.join('\n'));
  is([r.added,r.updated,r.skipped],[0,1,144],'one workout of 145 changed: ');
  const s=A.ST.sessions.find(x=>x.hevy==='6 May 2026, 20:15');
  const b=s.entries.find(e=>e.exId==='s_bench_press');
  is([b.sets[3].w,b.sets[3].reps],[100,8],'the corrected set: ');
  ok(s.entries.some(e=>A.exById(e.exId).name==='Dumbbell Fly'),'the added movement');
  A.undoImport(A.ST.imports[0].id);
  const s2=A.ST.sessions.find(x=>x.id===s.id), b2=s2.entries.find(e=>e.exId==='s_bench_press');
  is([b2.sets[3].w,b2.sets[3].reps],[80,12],'undo restores the set as it was: ');
  ok(!s2.entries.some(e=>A.exById(e.exId).name==='Dumbbell Fly'),'and takes the added movement off');
});
t('a workout whose start was moved in Hevy is not imported a second time',()=>{
  const A=boot();
  A.hevyImport(WK);
  const r=A.hevyImport(WK.split('\n').map(l=>l.replace('"6 May 2026, 20:15"','"6 May 2026, 20:20"')).join('\n'));
  is(A.ST.sessions.filter(x=>x.date==='2026-05-06').length,1,'one workout on 6 May, not two: ');
  is([r.added,r.updated],[0,1],'it is the same workout, its start updated: ');
  is(A.ST.sessions.find(x=>x.date==='2026-05-06').hevy,'6 May 2026, 20:20');
});
t('importing the same export again changes nothing',()=>{
  const A=boot();
  A.hevyImport(WK);
  const r=A.hevyImport(WK);
  is([r.added,r.updated,r.skipped],[0,0,145]);
});

/* ---------- H4, H5, H8 ---------- */
t('Seated Cable Row - Bar Wide Grip from Hevy lands on Wide Grip Cable Row, not Seated Cable Row',()=>{
  const A=boot();
  A.hevyImport(WK);
  const sets=id=>A.ST.sessions.reduce((n,s)=>n+s.entries.filter(e=>e.exId===id).reduce((m,e)=>m+e.sets.length,0),0);
  /* grep -c in the file: 47 rows "Seated Cable Row - Bar Wide Grip", 13 rows "Triceps Rope Pushdown" */
  is(sets('s_wide_grip_cable_row'),47,'every wide-grip row set on the catalogue movement: ');
  is(A.ST.sessions.some(s=>s.entries.some(e=>e.exId==='s_seated_cable_row'&&e.v&&e.v.handle==='wide')),false,'none left as Seated Cable Row + wide handle: ');
  is(sets('s_rope_pushdown'),13,'the same for Triceps Rope Pushdown: ');
});
t('a name settled once in another import means the same in a Hevy file',()=>{
  const A=boot();
  A.ST.exAliases={[A.exmKey('Cable Crossover')]:{id:'s_cable_fly',at:1}};
  const head=WK.split('\n')[0];
  A.hevyImport(head+'\n"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Cable Crossover,,,0,normal,20,12,,,\n');
  is(A.ST.sessions[0].entries[0].exId,'s_cable_fly','the alias, not a new exercise of their own: ');
  is(A.ST.customEx.length,0);
});
t('cardio Hevy names by the machine becomes an activity, not an exercise asking for a muscle',()=>{
  const A=boot();
  const head=WK.split('\n')[0];
  /* 20 min on the bike in two rows (600 s + 600 s, 3.2 + 3.1 km), then a bench set */
  const r=A.hevyImport(head+'\n'+
    '"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Cycling,,,0,normal,,,3.2,600,\n'+
    '"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Cycling,,,1,normal,,,3.1,600,\n'+
    '"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Bench Press (Barbell),,,0,normal,80,5,,,\n');
  is(A.ST.customEx.length,0,'no "Cycling" exercise of their own: ');
  is((r.noMuscle||[]).length,0,'no question which muscle cycling trains: ');
  const a=(A.ST.activities||[]).filter(x=>x.src==='Hevy');
  is(a.map(x=>[x.type,x.date,x.dur,x.dist]),[['bike','2026-12-01',20,6.3]],'one ride, 1200 s = 20 min, 6.3 km: ');
  is(A.ST.sessions[0].entries.map(e=>e.exId),['s_bench_press'],'the lifting stays a workout: ');
  A.hevyImport(head+'\n"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Cycling,,,0,normal,,,3.2,600,\n');
  is(A.ST.activities.filter(x=>x.src==='Hevy').length,1,'importing again adds no second ride: ');
  A.undoImport(A.ST.imports[1].id);
  is(A.ST.activities.length,0,'undo takes the ride back with the file: ');
});
t('the same movement twice in a workout, apart, is two entries with their own superset and note',()=>{
  const A=boot();
  const head=WK.split('\n')[0];
  A.hevyImport(head+'\n'+
    '"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Hip Adduction (Machine),1,first,0,normal,50,12,,,\n'+
    '"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Hip Abduction (Machine),1,,0,normal,50,12,,,\n'+
    '"Day","1 Dec 2026, 18:00","1 Dec 2026, 19:00",,Hip Adduction (Machine),,second,1,normal,55,10,,,\n');
  const e=A.ST.sessions[0].entries;
  is(e.map(x=>[A.exById(x.exId).name.indexOf('Adduction')>=0?'add':'abd',x.ss,x.note,x.sets.length]),
     [['add','hv1','first',1],['abd','hv1','',1],['add',null,'second',1]]);
});

/* ---------- G1 / L1 ---------- */
t('an import older than thirty files can still be taken back',()=>{
  const A=boot();
  const M=fs.readFileSync(path.join(FIX,'hevy-measures-anon.csv'),'utf8');
  A.measureImport(M);
  const first=A.ST.imports[0].id;
  for(let i=0;i<31;i++)A.newImportBatch('workouts','f'+i,{app:'Hevy'});
  ok(A.ST.imports.some(b=>b.id===first),'the first import is still on the ledger after 31 more files');
  is(A.undoImport(first).bw,43,'and taking it back removes its 43 weigh-ins: ');
});

/* ---------- G2 ---------- */
t('an activity Garmin Connect pushed first takes the archive\'s sets, load and zones',()=>{
  const B=boot();
  const s=G.acts.find(a=>a.ext==='garmin:a45'), r=G.acts.find(a=>a.ext==='garmin:a506');
  /* what a push writes (worker/garmin.js garminNormalize): no sets, no load, no zones, no effect */
  const push=a=>({id:'p'+a.ext,type:a.type,date:a.date,t:a.t,ext:a.ext,gtype:a.gtype,dur:a.dur,hr:a.hr,hrMax:a.hrMax,kcal:999,source:'garmin',via:'garmin_starter'});
  B.ST.activities=[push(s),push(r)];
  const res=B.importCommit([B.garminImportFile('export.zip',parcel())],{});
  const S=B.ST.activities.find(a=>a.ext==='garmin:a45'), R=B.ST.activities.find(a=>a.ext==='garmin:a506');
  is([S.ex.length,S.fit,S.load],[3,1,7],'strength: 3 exercises, the FIT sets, load 7: ');
  is([R.zones,R.load,R.teA],[[22,77,181,1153,161],104,4],'run: zones, load 104, effect 4: ');
  is([S.kcal,R.kcal],[999,999],'the push\'s own values are kept: ');
  B.undoImport(res.results[0].batch);
  const S2=B.ST.activities.find(a=>a.ext==='garmin:a45');
  ok(S2&&S2.load==null&&S2.ex==null,'undo takes back what the archive filled in, and leaves the pushed activity');
});

/* ---------- G3 ---------- */
t('the watch\'s strength sets from before Hevy become workouts that volume and records read',()=>{
  const B=boot();
  B.importCommit([B.garminImportFile('export.zip',parcel())],{});
  /* garmin:a45, 1 Nov 2023, 13:50, 39.8 min: Crunch (a category only: not named yet, left out),
     Cable crunch 25 × 36 kg and 30 × 36 kg from the FIT file, Russian twist with no FIT sets (left out) */
  const s=B.ST.sessions.find(x=>x.ext==='garmin:a45');
  ok(s,'a workout for the watch session');
  is([s.date,s.src,s.durationMin],['2023-11-01','Garmin',40]);
  is(s.entries.map(e=>[e.exId,e.sets.map(x=>[x.w,x.reps])]),[['s_cable_crunch',[[36,25],[36,30]]]]);
  is(B.sessionSrc(s),'Garmin','its source, as the session sheet shows it: ');
  /* volume: the week of 30 Oct 2023 counts the 2 cable-crunch sets for abs */
  ok(B.ST.sessions.filter(x=>x.src==='Garmin').length>100,'the year and a half before Hevy is in the workouts');
  /* a day with a workout logged set by set keeps that one, and the watch's is not added */
  const C=boot();
  C.ST.sessions=[{id:'own',date:'2023-11-01',started:0,entries:[{exId:'s_crunch',sets:[{w:0,reps:20,rir:2,done:true}]}],src:''}];
  C.importCommit([C.garminImportFile('export.zip',parcel())],{});
  is(C.ST.sessions.filter(x=>x.date==='2023-11-01').map(x=>x.id),['own'],'the day\'s own workout only: ');
  /* importing the archive again adds no second copy */
  const n=B.ST.sessions.length;
  B.importCommit([B.garminImportFile('export.zip',parcel())],{});
  is(B.ST.sessions.length,n,'a second import of the archive: ');
});

/* ---------- N1, N2 ---------- */
const MF_HEAD='﻿"Date","Time","Food Name","Serving Size","Serving Qty","Serving Weight (g)","Calories (kcal)","Fat (g)","Carbs (g)","Protein (g)","Alcohol (g)","Fiber (g)"';
t('MacroFactor food lands in its meal by the file\'s time, with its fibre and alcohol',()=>{
  const A=boot();
  const text=[MF_HEAD,'"2026-12-07","08:00 AM","Oats","g","1.0","80.0","300","5","54","10","0","8.5"',
    '"2026-12-07","07:30 PM","Beer","ml","1.0","500.0","215","0","18","2","20","0"'].join('\n');
  A.importCommit([A.importInspect('MacroFactor.csv',text)],{});
  const [oats,beer]=['Oats','Beer'].map(n=>A.ST.food.log.find(x=>x.name===n));
  is([oats.t,beer.t],[480,1170],'08:00 and 19:30 as minutes: ');
  is(A.hourFood('2026-12-07').none.length,0,'nothing under "no time": ');
  /* per 100 g: 8.5 g fibre in 80 g = 10.625; 20 g alcohol in 500 g = 4 */
  is([oats.nut.fiber,beer.nut.alcohol],[10.625,4]);
});
t('a food entry imported before with its time as text is read as minutes once the state arrives',()=>{
  const A=boot();
  A.ST.food.log=[{id:'x',date:'2026-12-07',t:'13:00',name:'Chicken',g:200,per:{kcal:165,p:31,c:0,f:3.6},meal:'',src:'MacroFactor',imp:'i1'}];
  A.normalizeFood();
  is(A.ST.food.log[0].t,780);
});

/* ---------- B1 ---------- */
t('a body-fat % from a scale or another app\'s file is used where the app needs one',()=>{
  const A=boot();
  const r=A.bfCombine({sex:'m',height:null,ms:[{date:'2026-12-10',fat:18}],photos:[],entered:[],wt:()=>null,asOf:'2026-12-15'});
  ok(r,'a reading exists');
  is([r.bf,r.parts[0].kind,r.parts[0].se],[18,'scale',4.5]);
});

/* ---------- W1 ---------- */
t('a hold read from a photo keeps its seconds and arrives as sets',()=>{
  const A=boot();
  const out=A.checkWorkoutsStructure({kind:'workouts',items:[{date:'2026-12-01',title:'Core',exercises:[
    {raw:'Plank 3 × 60 s',name:'Plank',sets:[{sec:60},{sec:60},{sec:60}]}]}]});
  ok(out.ok,'read');
  is(out.value.items[0].exercises[0].sets.map(s=>s.sec),[60,60,60]);
});

/* ---------- H7 ---------- */
t('a Hevy routine keeps its supersets',()=>{
  const A=boot();
  const p=A.parseHevyRoutines([{title:'Upper',folder_id:null,index:0,exercises:[
    {title:'Bench Press (Barbell)',superset_id:null,sets:[{type:'normal',reps:8}]},
    {title:'Bent Over Row (Barbell)',superset_id:0,sets:[{type:'normal',reps:10}]},
    {title:'Lateral Raise (Dumbbell)',superset_id:0,sets:[{type:'normal',reps:12}]},
    {title:'Triceps Pushdown',superset_id:3,sets:[{type:'normal',reps:12}]}]}],[]);
  is(p[0].days[0].items.map(x=>x.superset),[null,'A','A','B']);
});

(async()=>{
  /* ---------- G5 ---------- */
  const W=await import(path.join(__dirname,'..','worker','garmin.js'));
  try{
    /* every type the archive reads as a sport reads the same when Connect pushes it */
    const B=boot(), types={};
    Object.keys(B.GARMIN_TYPE).forEach(k=>{if(B.GARMIN_TYPE[k]&&B.GARMIN_TYPE[k]!=='other')types[k]=B.GARMIN_TYPE[k]});
    const bad=Object.keys(types).filter(k=>{
      const r=W.garminNormalize('activity',{activityId:1,activityType:k.toUpperCase(),startTimeInSeconds:1765000000,startTimeOffsetInSeconds:0,durationInSeconds:600});
      return !r||r.data.type!==types[k];
    });
    is(bad,[],'pushed as another type than the archive gives: ');
    pass++;console.log('PASS a walk is a walk whether the archive or a push brought it first');
  }catch(e){fail++;console.log('FAIL a walk is a walk whether the archive or a push brought it first: '+e.message)}
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
