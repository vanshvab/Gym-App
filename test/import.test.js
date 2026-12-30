/* OVERHUMAN — imports
   The import layer touches the lifter's whole history, and undo deletes. Both
   are checked here against synthetic exports shaped like the real ones: which
   adapter claims a file, what is refused, how rows are converted, which days
   are judged incomplete and that no statistic counts them, how two sources
   over the same days are merged, and that undo takes back exactly one file.

     node test/import.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
 'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js'];

/* Every boot gets its own recorders. The async tests here are started
   together and interleave, so one shared array makes a test's assertions
   depend on which other test happened to be mid-await — the result is a
   suite that passes or fails by timing. `io` belongs to the context it was
   made for. */
function boot(){
  const mem={};
  const io={sent:[],toasts:[],reply:null,signed:true};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    /* core/lang.js reads the device: Ukrainian, as these tests were written */
    Intl,navigator:{languages:['uk-UA']},
    /* the sheet is the UI's; here it is only a sink so the import can finish */
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    /* the cloud client: here it only records what the import would have sent */
    api:async(path,opts)=>{
      const rec={path,body:opts&&opts.body};
      io.sent.push(rec);
      const r=io.reply;
      if(r instanceof Error)throw r;
      return r},
    /* Signed in by default, which is what the assistant needs; a test that
       cares flips it. And every toast is kept, because "the person pressed a
       thing and nothing happened" is the failure being guarded against. */
    signedIn:()=>io.signed,
    toast:(msg,o)=>{io.toasts.push({msg,sub:o&&o.sub})}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  ctx.__api.io=io;
  /* The app cleans the state up once, where it arrives — app.js does it
     right after load(). Booting the same way here keeps these tests
     measuring the app rather than a state nobody ever normalised. */
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}

let pass=0,fail=0;
const LATER=[];
function t(name,fn){
  const yes=()=>{pass++;console.log('PASS '+name)}, no=e=>{fail++;console.log('FAIL '+name+': '+e.message)};
  try{const r=fn();if(r&&typeof r.then==='function')LATER.push(r.then(yes,no));else yes()}
  catch(e){no(e)}
}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Four shrugs on four machines, the trap the old matcher fell into, plus a
   movement the catalogue does not have. */
const WORKOUTS=['title,start_time,end_time,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,rpe',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Smith Machine),,,0,normal,120,10,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Cable),,,0,normal,40,12,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Dumbbell),,,0,normal,30,12,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Shrug (Machine),,,0,normal,80,10,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Standing Calf Raise (Smith),,,0,normal,100,15,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Preacher Curl (Barbell),,,0,normal,30,10,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Hip Adduction (Machine),,,0,normal,50,15,8',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Warm Up,,,0,normal,0,1,',
 'Day A,"1 Mar 2026, 18:00","1 Mar 2026, 19:00",Totally Invented Lift,,,0,normal,20,10,8',
 'Day B,"3 Mar 2026, 18:00","3 Mar 2026, 19:00",Bench Press (Barbell),,,0,normal,100,5,9'].join('\n');

const MEASURES=['"date","weight_kg","fat_percent","neck_cm","waist_cm","left_bicep_cm","right_bicep_cm"',
 '"1 Mar 2026, 00:00",85,,40,84,37,37',
 '"2 Mar 2026, 00:00",85.2,,,,,',
 '"3 Mar 2026, 00:00",79.0,,,,,',      // the typo: neighbours say about 85
 '"4 Mar 2026, 00:00",85.1,,,,,'].join('\n');

t('Hevy names resolve to the catalogue, and equipment is not thrown away',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS);
  const byName={};
  A.ST.sessions.forEach(s=>s.entries.forEach(e=>{
    const ex=A.exById(e.exId); byName[ex.name]=(byName[ex.name]||0)+1;
  }));
  ['Smith Machine Shrug','Cable Shrug','Dumbbell Shrug','Machine Shrug'].forEach(n=>
    ok(byName[n],'four shrugs must stay four movements, missing '+n));
  ok(byName['Smith Machine Calf Raise'],'the Smith calf raise must not become the machine one');
  ok(byName['Barbell Preacher Curl'],'the barbell preacher curl must not become the machine one');
  ok(byName['Hip Adduction Machine'],'hip adduction must reach the adductor movement');
});

t('only what the catalogue lacks becomes the lifterʼs own exercise',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS);
  const own=A.ST.customEx.map(e=>e.name).sort();
  /* Warm Up used to end up here, as a movement of Ivan's own with no
     muscles — and then as "Reps 1-1, Rest 2:30" in his plan, because
     nothing knew what it was. The catalogue now holds it, with the kind
     that says it is one block of minutes, so the import matches it like any
     other known movement and nothing of his is invented for it. */
  is(own,['Totally Invented Lift'],'own exercises: ');
  ok(!A.ST.customEx.some(e=>e.name==='Warm Up'),'Warm Up was invented again instead of being recognised');
  const warm=A.exById('s_warm_up');
  ok(warm&&A.exTrack(warm)==='dur','the imported warm-up is not one block of time');
});

t('measurements import, weight and tape land in their own places',()=>{
  const A=boot();
  A.measureImport(MEASURES);
  is(A.ST.profile.bw.length,4,'weight days: ');
  is(A.ST.profile.ms.length,1,'tape days: ');
  is(A.ST.profile.ms[0].waist,84,'waist: ');
  ok(A.ST.profile.ms[0].bicepL===37&&A.ST.profile.ms[0].bicepR===37,'sides are stored apart');
});

t('a weight that contradicts its neighbours is reported, not corrected',()=>{
  const A=boot();
  A.measureImport(MEASURES);
  const odd=A.bwOddities();
  is(odd.length,1,'one oddity: ');
  is(odd[0].date,'2026-03-03','the odd day: ');
  ok(A.ST.profile.bw.some(b=>b.date==='2026-03-03'&&b.kg===79),'the number itself must be left alone');
});

t('importing the same file twice changes nothing',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS); A.measureImport(MEASURES);
  const before=JSON.stringify([A.ST.sessions.length,A.ST.customEx.length,A.ST.profile.bw.length,A.ST.profile.ms.length]);
  A.hevyImport(WORKOUTS); A.measureImport(MEASURES);
  is(JSON.stringify([A.ST.sessions.length,A.ST.customEx.length,A.ST.profile.bw.length,A.ST.profile.ms.length]),before);
});

t('undo takes back exactly one import and nothing else',()=>{
  const A=boot();
  const snap=()=>[A.ST.sessions.length,A.ST.customEx.length,A.ST.profile.bw.length,A.ST.profile.ms.length];
  const empty=JSON.stringify(snap());
  A.hevyImport(WORKOUTS);
  const afterWorkouts=JSON.stringify(snap());
  A.measureImport(MEASURES);
  const m=A.ST.imports.find(b=>b.kind==='measures'), w=A.ST.imports.find(b=>b.kind==='workouts');
  ok(m&&w,'both imports are on the ledger');
  A.undoImport(m.id);
  is(JSON.stringify(snap()),afterWorkouts,'undoing the measurements must leave the workouts alone: ');
  A.undoImport(w.id);
  is(JSON.stringify(snap()),empty,'undoing both must return to where we started: ');
  /* taken back, each entry stays on the ledger marked, so a sync cannot bring it back and the
     undo can be run again (audit 2, G1); the list offers none of them, nothing of theirs is left */
  ok(A.ST.imports.length===2&&A.ST.imports.every(b=>b.undone),'both entries stay, marked undone');
  is(A.importsLive().length,0,'the ledger offers nothing to take back: ');
});

t('undo leaves a session the lifter logged afterwards alone',()=>{
  const A=boot();
  A.hevyImport(WORKOUTS);
  A.ST.sessions.push({id:'mine',date:'2026-03-05',entries:[],dayName:'Своє'});
  const b=A.ST.imports.find(x=>x.kind==='workouts');
  A.undoImport(b.id);
  is(A.ST.sessions.map(s=>s.id),['mine'],'only the lifterʼs own session survives: ');
});


/* ============================================================
   One way in: recognising, refusing, merging, taking back
   ============================================================ */
const snap=A=>[A.ST.sessions.length,A.ST.customEx.length,A.ST.profile.bw.length,(A.ST.profile.ms||[]).length,A.ST.food.log.length];
const kcalOn=(A,d)=>A.dayTotals(d).kcal;

/* A MacroFactor export, shaped like the real one: BOM, quoted header, the
   macro columns holding the TOTAL for the logged amount, a time and no meal.
   `days` is [[date, [[time, name, qty, grams each, kcal, fat, carbs, protein], …]], …]. */
const MF_HEAD='﻿"Date","Time","Food Name","Serving Size","Serving Qty","Serving Weight (g)","Calories (kcal)","Fat (g)","Carbs (g)","Protein (g)","Alcohol (g)","Fiber (g)"';
const mf=days=>[MF_HEAD].concat([].concat(...days.map(d=>d[1].map(r=>
  '"'+d[0]+'","'+r[0]+'","'+r[1]+'","g","'+r[2]+'","'+r[3]+'","'+r[4]+'","'+r[5]+'","'+r[6]+'","'+r[7]+'",,')))).join('\n');
/* A day of `kcal` in four sittings, or in the sittings given. */
const mfDay=(date,kcal,times)=>{
  times=times||['08:00 AM','01:00 PM','05:30 PM','09:00 PM'];
  return[date,times.map((t,i)=>[t,'Food '+i,'1.0','200.0',String(Math.round(kcal/times.length)),'10','60','30'])];
};
/* Twenty ordinary days in a row ending on `last`. */
const run=(A,last,n,kcal)=>{const out=[];for(let i=n-1;i>=0;i--)out.push(mfDay(A.addDays(last,-i),typeof kcal==='function'?kcal(i):kcal));return out};

/* Another food app nobody has a row for: one line a day. */
const OTHER_HEAD='Dato;Kalorier;Protein;Karbohydrater;Fett';
const other=rows=>[OTHER_HEAD].concat(rows.map(r=>r.join(';'))).join('\n');
const SCALE=rows=>['Timestamp,Body Mass,Notes'].concat(rows.map(r=>r.join(','))).join('\n');

/* Teach the app a file through the same calls the mapper screen makes. */
function teach(A,name,text,map){
  const f=A.importInspect(name,text);
  ok(f.status==='guess'||f.status==='unknown'||f.status==='confirm','expected to be asked about '+name+', got '+f.status);
  is(A.importUseMapping(f,map),[],'the mapping is accepted: ');
  return f;
}

t('sniffing picks the right adapter for each of the three known exports',()=>{
  const A=boot();
  const w=A.importInspect('w.csv',WORKOUTS), m=A.importInspect('m.csv',MEASURES),
        f=A.importInspect('f.csv',mf([mfDay('2025-03-01',3000)]));
  is([w.adapter.id,m.adapter.id,f.adapter.id],['hevy-workouts','hevy-measures','macrofactor-food']);
  is([w.status,m.status,f.status],['ready','ready','ready'],'all three are read: ');
  is([w.kind,m.kind,f.kind],['workouts','body','food']);
  ok(w.adapter.level==='verified'&&f.adapter.level==='verified','these three were held in hand');
  is([w.parcel.n.sessions,m.parcel.n.bw,m.parcel.n.ms,f.parcel.n.food,f.parcel.n.items],[2,4,1,1,4],'what each says it holds: ');
  is(snap(A),[0,0,0,0,0],'looking at a file writes nothing: ');
  is(A.ST.imports.length,0,'and leaves nothing on the ledger: ');
});

t('every adapter keeps the interface the router relies on',()=>{
  const A=boot();
  A.importAdapters().forEach(a=>{
    ok(a.id&&a.app&&a.kind&&a.level,'id, app, kind, level: '+a.id);
    ok(typeof a.sniff==='function'&&typeof a.read==='function'&&typeof a.run==='function','sniff, read, run: '+a.id);
  });
  /* the three sampled CSV exports, and MacroFactor's workbook (its two tables, test/fixtures/macrofactor) */
  is(A.importAdapters().filter(a=>a.level==='verified').map(a=>a.id).sort(),
    ['hevy-measures','hevy-workouts','macrofactor-body','macrofactor-daily','macrofactor-food',
     /* this app's own tables, written and read back whole by test/export-tables.test.js */
     'own-body','own-food','own-sets'],'exactly the formats held in hand are verified: ');
  /* a format a table row cannot describe is still one small module */
  const mine=A.registerImporter({id:'x',app:'X',kind:'body',sniff:h=>h[0]==='xdate'?1:null,
    read:()=>({bw:[{date:'2025-01-05',kg:80}],ms:[],food:[],from:'2025-01-05',to:'2025-01-05',days:1,n:{bw:1,ms:0,food:0,items:0}})});
  const f=A.importInspect('x.csv','xdate,v\n1,2');
  is([f.adapter.id,f.status],['x','ready']);
  A.importCommit([f],{});
  is(A.ST.profile.bw.map(b=>[b.date,b.kg,b.src]),[['2025-01-05',80,'X']],'and its run() is supplied: ');
  ok(mine.run,'run() was filled in');
});

t('a file nobody recognises is not guessed at, and a wrong file is refused whole',()=>{
  const A=boot();
  const u=A.importInspect('notes.csv','a,b\nhello,world\nfoo,bar');
  is(u.status,'unknown','no adapter may claim it: ');
  ok(!u.adapter&&!u.parcel,'and nothing is read from it');
  is(A.importInspect('empty.csv','').status,'error');
  is(A.importInspect('one.csv','just a line of text').status,'error');
  /* shaped like MacroFactor, but a third of the dates are rubbish */
  const rows=run(A,'2025-03-20',9,3000);
  rows[1][0]='not a date'; rows[4][0]='31/31/2025'; rows[7][0]='';
  const bad=A.importInspect('broken.csv',mf(rows));
  is(bad.status,'error','refused, not read around the damage: ');
  ok(/дата не читається/.test(bad.err),'and it says why: '+bad.err);
  /* next to a good file, the good one goes in and the bad one writes nothing */
  const good=A.importInspect('m.csv',MEASURES);
  const res=A.importCommit([bad,good],{});
  is(res.results.length,1);
  is(snap(A),[0,0,4,1,0],'only the measurements: ');
  /* the direct paths refuse too, before touching the ledger */
  let threw=0;
  try{A.hevyImport(MEASURES)}catch(e){threw++}
  try{A.measureImport(WORKOUTS)}catch(e){threw++}
  try{A.hevyImport('')}catch(e){threw++}
  is(threw,3,'each wrong file throws: ');
  is(A.ST.imports.length,1,'and none of them left an entry behind: ');
});

t('an import that fails half-way leaves the store exactly as it was',()=>{
  const A=boot();
  A.measureImport(MEASURES);
  const before=JSON.stringify(A.ST);
  A.registerImporter({id:'boom',app:'Boom',kind:'workouts',sniff:h=>h[0]==='boom'?1:null,
    read:()=>({bw:[],ms:[],food:[],sessions:[{key:'Boom:1',date:'2025-01-02'}],from:'2025-01-02',to:'2025-01-02',days:1,n:{sessions:1,sets:1,ex:1}}),
    run:(text,batch)=>{A.ST.sessions.push({id:'half',date:'2025-01-02',entries:[]});batch.sessions.push('half');throw new Error('disk on fire')}});
  /* the food file is applied first — it begins earlier — and must go back too */
  const files=[A.importInspect('f.csv',mf(run(A,'2025-01-01',3,3000))),A.importInspect('b.csv','boom,x\n1,2')];
  let msg='';
  try{A.importCommit(files,{})}catch(e){msg=e.message}
  is(msg,'disk on fire','the error reaches the caller: ');
  is(JSON.stringify(A.ST),before,'nothing of either file stayed');
});

t('MacroFactor rows become per-100 g entries, and the day adds up to what the file says',()=>{
  const A=boot();
  /* 150 g logged as qty 1.5 x 100 g, 300 kcal for that amount: 200 per 100 g */
  const text=mf([['2025-03-01',[['08:10 AM','Oats','1.5','100.0','300','6','54','12'],
                                ['08:20 AM','Egg, Whole','2.0','60.0','172','11.4','0.8','15.0'],
                                ['01:00 PM','Chicken, Breast','1.0','250.0','412','9','0','78'],
                                ['09:40 PM','Olive Oil','2.0','1.0','18','2','0','0']]]]);
  A.importCommit([A.importInspect('MacroFactor.csv',text)],{});
  const log=A.ST.food.log;
  is(log.length,4);
  const oats=log.find(x=>x.name==='Oats');
  is([oats.g,oats.per.kcal,oats.per.p,oats.per.c,oats.per.f],[150,200,8,36,4],'grams = qty x serving weight, macros per 100 g: ');
  const oil=log.find(x=>x.name==='Olive Oil');
  is([oil.g,oil.per.kcal],[2,900],'a two-gram entry survives the conversion: ');
  is(Object.keys(oats).sort(),['code','date','g','id','imp','meal','name','per','src','t'],'the shape addFood() writes, plus where it came from: ');
  is(A.dayTotals('2025-03-01'),{kcal:902,p:105,c:55,f:28},'the day is the sum of the Calories column, not of per-100 values: ');
  /* no Meal column: Time groups the entries into sittings */
  is(log.map(x=>x.meal),['Прийом 08:10','Прийом 08:10','Прийом 13:00','Прийом 21:40'],'meals from the clock: ');
  is(log.map(x=>x.t),[490,500,780,1300],'the clock as minutes since midnight, as every entry carries it (audit N1): ');
  ok(log.every(x=>x.src==='MacroFactor'&&x.imp===A.ST.imports[0].id),'every entry says which app and which import');
  is(A.ST.food.recent.every(x=>x.imp===true),true,'the foods of another app are marked, so they never push out what was eaten here: ');
});

t('values are read however the file wrote them',()=>{
  const A=boot();
  is([A.parseNum('85,4'),A.parseNum('1 234,5'),A.parseNum('2,534'),A.parseNum('85.4 kg'),A.parseNum(''),A.parseNum('n/a')],[85.4,1234.5,2534,85.4,null,null]);
  is([A.parseDay('2025-03-04'),A.parseDay('04.03.2025'),A.parseDay('03/04/2025','mdy'),A.parseDay('4 Mar 2025, 18:30'),A.parseDay('2025-03-04T23:30:00Z')],
     ['2025-03-04','2025-03-04','2025-03-04','2025-03-04','2025-03-04'],'a day is read from its parts, never through UTC: ');
  is([A.parseDay('31/31/2025'),A.parseDay('Bench Press 5'),A.parseDay('85.4'),A.parseDay('')],[null,null,null,null],'what is not a date is not made into one: ');
  is([A.guessDateOrder(['13/04/2025']),A.guessDateOrder(['04/13/2025']),A.guessDateOrder(['03/04/2025','05/06/2025']),A.guessDateOrder(['2025-04-13']),A.guessDateOrder(['03.04.2025'])],
     ['dmy','mdy',null,'ymd','dmy'],'slashes that read both ways are a question; dots are day first: ');
  is([A.parseClock('08:24 PM'),A.parseClock('12:05 AM'),A.parseClock('20:24:10'),A.parseClock('noon')],['20:24','00:05','20:24',null]);
  is(A.parseTable('a;b\n1,5;2').rows[0],['1,5','2'],'a semicolon file keeps its decimal commas: ');
  is(A.parseTable('Body\nDate,Weight\n2025-01-01,80').head,['date','weight'],'a title line above the header is not the header: ');
});

/* ---------- the completeness of a day ---------- */
t('days that look half-logged are marked, with the number that gave them away',()=>{
  const A=boot(), last='2025-06-30';
  const days=run(A,last,20,i=>3000+(i%3)*100);
  days[5]=mfDay(days[5][0],700,['08:15 AM']);                       // one meal, far below
  days[9]=mfDay(days[9][0],1500);                                    // four sittings, half a day
  days[12]=mfDay(days[12][0],2500,['08:00 AM','08:05 AM','08:30 AM']); // one sitting, 80 %
  days[15]=mfDay(days[15][0],3050,['07:55 AM','08:10 AM']);          // one sitting, a planned day
  days[17]=mfDay(days[17][0],2400);                                  // 77 %: a forgotten snack passes
  const res=A.importCommit([A.importInspect('MacroFactor.csv',mf(days))],{});
  const M=A.ST.food.days, at=i=>M[days[i][0]];
  is(Object.keys(M).length,20,'every imported day carries a judgement: ');
  is([at(5).ok,at(5).why,at(5).kcal,at(5).n],[false,'low',700,1]);
  ok(at(5).ref>=3000&&at(5).ref<=3200,'the reference is this lifter\'s own full day: '+at(5).ref);
  is([at(9).ok,at(9).why],[false,'low'],'half a day in four sittings: ');
  is([at(12).ok,at(12).why,at(12).n],[false,'one',1],'one sitting and below the usual: ');
  is([at(15).ok,at(15).why],[true,null],'one sitting at the usual level is a day planned ahead: ');
  is([at(17).ok,at(17).why],[true,null],'the rule does not catch a day short by a quarter — and says so: ');
  is(res.partial.map(d=>d.date).sort(),[days[5][0],days[9][0],days[12][0]],'the import hands over the list: ');
  ok(res.partial.every(d=>d.ref>0&&d.kcal>0&&d.why),'each with its numbers');
  is(A.excludedDays().length,3);
  /* a lone day has nothing to be compared with: not judged, and it says so */
  const B=boot();
  B.importCommit([B.importInspect('MacroFactor.csv',mf([mfDay('2025-06-30',600,['08:00 AM'])]))],{});
  is([B.ST.food.days['2025-06-30'].ok,B.ST.food.days['2025-06-30'].why],[true,'noref']);
});

t('an incomplete day changes no computed figure, and overruling it does',()=>{
  /* Two lifters with the same fortnight. One has a 700 kcal fragment in it,
     the other simply has nothing on that day. Every figure must agree. */
  const build=(withFragment)=>{
    const A=boot(), t=A.today(), days=[];
    for(let i=14;i>=1;i--){
      const d=A.addDays(t,-i);
      if(i===4){if(withFragment)days.push(mfDay(d,700,['08:15 AM']))}
      else days.push(mfDay(d,3000+(i%2)*200));
    }
    for(let i=30;i>=0;i--)A.addBW(84+i*0.01,A.addDays(t,-i));
    A.importCommit([A.importInspect('MacroFactor.csv',mf(days))],{});
    return A;
  };
  const A=build(true), B=build(false), frag=A.addDays(A.today(),-4);
  is(kcalOn(A,frag),700,'the fragment is in the log, not deleted: ');
  ok(!A.dayCounted(frag),'and out of the statistics');
  const fig=X=>{const e=X.expenditure(14),n=X.measureNeeds(14),c=X.checkIn();
    return{e,food:n.food,fed:n.fed,bal:X.energyBalance(14),ck:c&&[c.kcal,c.p,c.c,c.f,c.tdee],
           coach:X.nutritionCoach().map(x=>x.t+'|'+x.p),habit:X.habit(14,X.loggedFood).map(h=>h.hit),
           week:X.foodDays(7).filter(d=>d.kcal>0&&d.counted).map(d=>d.kcal)}};
  const a=fig(A), b=fig(B);
  ok(a.e&&a.e.tdee>0,'there is a measurement to compare');
  is(a,b,'with the fragment excluded every figure equals the one without it: ');
  is(A.measureNeeds(14).partial,1,'and the engine can say one day was left out: ');
  ok(A.measureNeedsText({food:3,needFood:7,days:14,partial:1,before:true,weighA:2,weighB:2,needWeigh:2}).join(' ').indexOf('не повністю')>0,'in words too');
  /* he was there: it really was a 700 kcal day */
  A.setDayCounted(frag,true);
  const c=fig(A);
  is(c.food,b.food+1,'overruled, the day is a logged day again: ');
  ok(c.e.intake<b.e.intake-100,'and it pulls mean intake down: '+c.e.intake+' against '+b.e.intake);
  ok(c.e.tdee<b.e.tdee-100,'and measured expenditure with it: '+c.e.tdee+' against '+b.e.tdee);
  /* and back to the rule's own judgement */
  A.clearDayMark(frag);
  is(fig(A),b,'the judgement restored, the figures are back: ');
  /* a day he marks by hand is left out the same way, imported or not */
  const other=A.addDays(A.today(),-6);
  A.setDayCounted(other,false);
  is(A.measureNeeds(14).food,b.food-1,'a day marked incomplete by hand is not counted either: ');
});

t('a judged day that is completed by hand counts again; deleting is a separate, explicit act',()=>{
  const A=boot(), days=run(A,'2025-06-30',12,3000);
  days[6]=mfDay(days[6][0],700,['08:15 AM']);
  A.importCommit([A.importInspect('MacroFactor.csv',mf(days))],{});
  const d=days[6][0];
  ok(!A.dayCounted(d));
  A.addFood({date:d,name:'The rest of the day',g:100,per:{kcal:2300,p:150,c:250,f:70},meal:'Вечеря'});
  ok(A.dayCounted(d),'the missing meals were added: it is a full day now');
  A.ST.food.log=A.ST.food.log.filter(x=>x.name!=='The rest of the day');
  ok(!A.dayCounted(d));
  const before=A.ST.food.log.length;
  const r=A.dropFoodDays([d]);
  is([r.days,r.items,A.ST.food.log.length],[1,1,before-1],'deleting removes that day and only that day: ');
  ok(!A.ST.food.days[d],'and its judgement with it');
});

t('a session of one or two working sets is kept, flagged, and not counted as a training day',()=>{
  const A=boot();
  const text=WORKOUTS+'\nDay C,"5 Mar 2026, 18:00","5 Mar 2026, 18:04",Bench Press (Barbell),,,0,warmup,40,10,\n'+
    'Day C,"5 Mar 2026, 18:00","5 Mar 2026, 18:04",Bench Press (Barbell),,,1,normal,100,5,9';
  const res=A.importCommit([A.importInspect('w.csv',text)],{});
  is(res.frag.map(f=>[f.date,f.n]),[['2026-03-03',1],['2026-03-05',1]],'both one-set sessions are named: ');
  const s=A.ST.sessions.find(x=>x.date==='2026-03-05');
  ok(s&&s.entries[0].sets.length===2,'the sets are kept');
  ok(!A.sessionCounted(s)&&A.sessionCounted(A.ST.sessions.find(x=>x.date==='2026-03-01')));
  A.setSessionCounted(s.id,true);
  ok(A.sessionCounted(s),'the lifter can say it was a session');
  is(A.dropSessions([s.id]),1);
});

/* ---------- several sources, overlapping ---------- */
t('a taught column mapping is remembered and reused on the next file of that shape',()=>{
  const A=boot();
  const first=other([['01.02.2025',2500,180,260,80],['02.02.2025',2600,185,270,82]]);
  const g=A.importInspect('yazio-jan.csv',first);
  is(g.status,'guess','no row claims it; the column names only propose: ');
  is(g.map.cols,{date:'dato',kcal:'kalorier',p:'protein',c:'karbohydrater',f:'fett'});
  is(A.importUseMapping(g,{app:'',cols:g.map.cols}),['app'],'it has to be told which app: ');
  is(A.importUseMapping(g,{app:'Yazio',cols:g.map.cols}),[]);
  is((A.ST.importMaps||[]).length,0,'not remembered until the import is accepted: ');
  A.importCommit([g],{});
  is(A.ST.importMaps.map(m=>[m.app,m.kind,m.order,m.eUnit]),[['Yazio','food','dmy','kcal']]);
  is(A.dayTotals('2025-02-01'),{kcal:2500,p:180,c:260,f:80});
  /* the second file: other rows, same columns — and no questions */
  const again=A.importInspect('yazio-feb.csv',other([['03.02.2025',2400,170,250,78]]));
  is([again.status,again.adapter.level,again.app],['ready','learned','Yazio']);
  A.importCommit([again],{});
  is(A.ST.food.log.filter(x=>x.src==='Yazio').length,3);
  /* a different shape is a different file */
  is(A.importInspect('x.csv','Dato;Kalorier\n03.02.2025;2400').status,'guess');
  A.forgetMapping(A.ST.importMaps[0].sig);
  is(A.importInspect('yazio-mar.csv',first).status,'guess','forgotten, it asks again: ');
});

t('what a file cannot say is asked, not assumed',()=>{
  const A=boot();
  const f=A.importInspect('scale.csv',SCALE([['03/04/2025',187.4,''],['04/04/2025',186.9,'after run'],['05/04/2025',186.2,'']]));
  is(f.status,'guess','no app is named; the column names only propose: ');
  const cols={date:'timestamp',kg:'body mass'};
  is(f.map.cols,cols,'and the free-text column is left alone: ');
  is(A.checkMapping({cols},f.tbl).sort(),['order','wUnit'],'which is the month, and kilograms or pounds: ');
  is(A.importUseMapping(f,{app:'Garmin',cols,order:'dmy'}),['wUnit'],'still one question open: ');
  is(A.importUseMapping(f,{app:'Garmin',cols,order:'dmy',wUnit:'lb'}),[]);
  is(f.parcel.bw,[{date:'2025-04-03',kg:85},{date:'2025-04-04',kg:84.78},{date:'2025-04-05',kg:84.46}],'pounds become kilograms: ');
  /* the same numbers read as kilograms are not a body weight at all? they are — 187 kg is possible — so that is not refused */
  const k=A.importInspect('scale.csv',SCALE([['03/04/2025',187.4,'']]));
  is(A.importUseMapping(k,{app:'Garmin',cols,order:'mdy',wUnit:'kg'}),[]);
  is(k.parcel.bw,[{date:'2025-03-04',kg:187.4}],'the answer decides, not a guess: ');
  /* a column that is not a weight at all is refused */
  const w=A.importInspect('scale.csv',SCALE([['03/04/2025',2025,''],['04/04/2025',2026,'']]));
  const bad=A.importUseMapping(w,{app:'Garmin',cols,order:'dmy',wUnit:'kg'});
  ok(bad.length===1&&/не схожий на вагу/.test(bad[0]),'two thousand kilograms: '+bad);
  /* kilojoules, and a unit the header states is not asked about */
  const e=A.importInspect('e.csv','Date,Energy\n2025-01-01,10460');
  is(A.checkMapping({cols:{date:'date',kcal:'energy'}},e.tbl),['eUnit']);
  is(A.importUseMapping(e,{app:'Tracker',cols:{date:'date',kcal:'energy'},eUnit:'kj'}),[]);
  is(e.parcel.food[0].per.kcal,2500);
  is(A.checkMapping({cols:{date:'date',kg:'weight (lbs)'}},A.parseTable('Date,Weight (lbs)\n2025-01-01,180')),[],'the header said pounds: ');
});

t('a format known only from its description imports nothing until every field is confirmed',()=>{
  const A=boot();
  const text='Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n'+
    '2024-02-01 18:05:00,Upper,1h,Bench Press (Barbell),1,185,8,0,0,,,8\n'+
    '2024-02-01 18:05:00,Upper,1h,Bench Press (Barbell),2,185,7,0,0,,,9\n'+
    '2024-02-01 18:05:00,Upper,1h,Lat Pulldown (Cable),1,140,10,0,0,,,8';
  const f=A.importInspect('strong.csv',text);
  is([f.status,f.adapter.level,f.app,f.kind],['confirm','unconfirmed','Strong','workouts']);
  ok(!f.parcel,'not read yet');
  is(A.importCommit([f],{}),null,'accepting now writes nothing: ');
  is(A.ST.sessions.length,0);
  is(A.importUseMapping(f,{app:'Strong',cols:f.map.cols}),['wUnit'],'Strong does not write its unit: asked — ');
  is(A.importUseMapping(f,{app:'Strong',cols:f.map.cols,wUnit:'lb'}),[]);
  A.importCommit([f],{});
  const s=A.ST.sessions[0];
  is([A.ST.sessions.length,s.date,s.src,s.dayName,!!s.hevy,s.ext],[1,'2024-02-01','Strong','Upper',false,'Strong:2024-02-01 18:05:00']);
  is(s.entries.map(e=>[A.exById(e.exId).name,e.sets.map(x=>x.w)]),[['Bench Press',[83.91,83.91]],['Lat Pulldown',[63.5]]],'matched to the catalogue, pounds to kilograms: ');
  /* confirmed once, it is this person's own format from then on */
  const again=A.importInspect('strong2.csv',text.replace(/2024-02-01/g,'2024-02-03'));
  is([again.status,again.adapter.level],['ready','learned']);
});

t('two food logs of the same days never add up, and the one that lost is reported',()=>{
  const A=boot(), last='2025-05-20';
  /* App A: ten days logged in full. */
  const a=[]; for(let i=9;i>=0;i--)a.push([A.addDays(last,-i).split('-').reverse().join('.'),3000,200,330,90]);
  A.importCommit([teach(A,'yazio.csv',other(a),{app:'Yazio',cols:{date:'dato',kcal:'kalorier',p:'protein',c:'karbohydrater',f:'fett'}})],{});
  /* MacroFactor: the last four of those days, logged thinner, and three new days after. */
  const m=[]; for(let i=3;i>=-3;i--)m.push(mfDay(A.addDays(last,-i),i>=0?2000:3100));
  const f=A.importInspect('MacroFactor.csv',mf(m));
  const plan=A.importPlan([f],{});
  is(plan.overlaps.length,1,'one overlap, named once for the whole stretch: ');
  const o=plan.overlaps[0];
  is([o.kind,o.old,o.neu,o.n,o.from,o.to],['food','Yazio','MacroFactor',4,A.addDays(last,-3),last]);
  is([o.def,o.why,o.a.kcal,o.b.kcal,o.unsure],['old','fuller',3000,2000,false],'the fuller log is kept, with the numbers that say so: ');
  is(snap(A)[4],10,'planning wrote nothing: ');
  const res=A.importCommit([f],{});
  for(let i=3;i>=0;i--)is(kcalOn(A,A.addDays(last,-i)),3000,'an overlapping day is 3000, not 5000: ');
  is(kcalOn(A,A.addDays(last,1)),3100,'the days only MacroFactor has go in: ');
  const n=res.results[0].n;
  is([n.food,n.foodLost,n.foodRep],[3,4,0],'three days written, four reported as not written: ');
  is(res.overlaps.map(x=>[x.kind,x.old,x.neu,x.n,x.choice]),[['food','Yazio','MacroFactor',4,'old']],'the summary carries who overlapped and who won: ');
  ok(A.ST.food.log.every(x=>x.src==='Yazio'||x.src==='MacroFactor'),'every entry knows its source');
  const days={}; A.ST.food.log.forEach(x=>{(days[x.date]=days[x.date]||{})[x.src]=1});
  ok(Object.keys(days).every(d=>Object.keys(days[d]).length===1),'and no day holds food from two sources');
});

t('the person can turn the choice over, once for the whole overlap, and undo puts the other source back',()=>{
  const A=boot(), last='2025-05-20';
  const a=[]; for(let i=9;i>=0;i--)a.push([A.addDays(last,-i).split('-').reverse().join('.'),3000,200,330,90]);
  A.importCommit([teach(A,'yazio.csv',other(a),{app:'Yazio',cols:{date:'dato',kcal:'kalorier',p:'protein',c:'karbohydrater',f:'fett'}})],{});
  const yazio=JSON.stringify(A.ST.food.log);
  const m=[]; for(let i=3;i>=-3;i--)m.push(mfDay(A.addDays(last,-i),i>=0?2000:3100));
  const f=A.importInspect('MacroFactor.csv',mf(m));
  const key=A.importPlan([f],{}).overlaps[0].key, pick={}; pick[key]='new';
  const res=A.importCommit([f],pick);
  is(res.overlaps[0].choice,'new');
  for(let i=3;i>=0;i--)is(kcalOn(A,A.addDays(last,-i)),2000,'MacroFactor has the day now, alone: ');
  is(kcalOn(A,A.addDays(last,-4)),3000,'outside the overlap nothing moved: ');
  is(res.results[0].n.foodRep,4);
  /* undo of one source leaves the other intact — including what it displaced */
  const u=A.undoImport(res.results[0].batch);
  is([u.foodDays,u.back],[7,4],'seven MacroFactor days gone, four Yazio days back: ');
  /* the four put back carry `back`, later than their tombstones, or the next sync would delete them again (26 Dec) */
  const put=A.ST.food.log.filter(x=>x.back);
  is(put.map(x=>x.date).sort(),[3,2,1,0].map(i=>A.addDays(last,-i)),'only the four put back are marked: ');
  ok(put.every(x=>x.back>A.goneAll()['food:'+x.id]),'each mark is later than the tombstone');
  is(JSON.stringify(A.ST.food.log.map(({back,...x})=>x).sort((x,y)=>x.id<y.id?-1:1)),JSON.stringify(JSON.parse(yazio).sort((x,y)=>x.id<y.id?-1:1)),'Yazio is exactly as it was before the two met');
  /* and the other way round: take the FIRST source out, the second stays whole */
  const res2=A.importCommit([A.importInspect('MacroFactor.csv',mf(m))],pick);
  const first=A.ST.imports.find(b=>b.app==='Yazio');
  A.undoImport(first.id);
  is(A.ST.food.log.filter(x=>x.src==='Yazio').length,0);
  is(A.ST.food.log.filter(x=>x.src==='MacroFactor').length,28,'all seven MacroFactor days, four entries each: ');
  A.undoImport(res2.results[0].batch);
  is(A.ST.food.log.length,0,'and undoing that does not resurrect the days of a source already taken back: ');
});

t('two scales on one day: the same number is one weigh-in, different numbers are a choice that is shown',()=>{
  const A=boot();
  /* Hevy: four weigh-ins, typed now and then. */
  A.measureImport(MEASURES);
  /* A scale app, daily over the same days. 1 Mar agrees; 2, 3 and 4 Mar do not. */
  const rows=[]; for(let d=20;d<=28;d++)rows.push(['2026-02-'+d,84.6,'']);
  rows.push(['2026-03-01',85.0,''],['2026-03-02',84.4,''],['2026-03-03',84.6,''],['2026-03-04',84.5,''],['2026-03-05',84.4,'']);
  const f=teach(A,'scale.csv',SCALE(rows),{app:'Garmin',cols:{date:'timestamp',kg:'body mass'},wUnit:'kg'});
  const plan=A.importPlan([f],{}), o=plan.overlaps[0];
  is(plan.overlaps.length,1);
  is([o.kind,o.old,o.neu,o.n,o.def,o.why],['bw','Hevy','Garmin',3,'old','tie'],'three weigh-ins each across the days they disagree: ');
  ok(o.unsure,'and it says it cannot tell');
  is(plan.files[0].n.bwSame,1,'the day they agree on is not a conflict: ');
  const res=A.importCommit([f],{});
  is(res.results[0].n.bwLost,3,'the three that lost are counted: ');
  const on=d=>A.ST.profile.bw.find(b=>b.date===d);
  is([on('2026-03-02').kg,on('2026-03-02').src],[85.2,'Hevy'],'Hevy kept its day: ');
  is([on('2026-02-25').kg,on('2026-02-25').src],[84.6,'Garmin'],'Garmin fills the days only it has: ');
  is(A.ST.profile.bw.length,4+10,'one weight a day: ');
  /* A denser source wins the days they disagree on by default. */
  const B=boot();
  B.measureImport(MEASURES.split('\n').filter((l,i)=>i!==3).join('\n'));       // Hevy: 1, 2 and 4 Mar
  const g=teach(B,'scale.csv',SCALE(rows),{app:'Garmin',cols:{date:'timestamp',kg:'body mass'},wUnit:'kg'});
  const o2=B.importPlan([g],{}).overlaps[0];
  is([o2.n,o2.def,o2.why,o2.a.n,o2.b.n],[2,'new','denser',2,3],'between the first and last day they disagree Garmin has more weigh-ins: ');
  const r2=B.importCommit([g],{});
  is([B.ST.profile.bw.find(b=>b.date==='2026-03-02').kg,B.ST.profile.bw.find(b=>b.date==='2026-03-02').src],[84.4,'Garmin']);
  /* undo Garmin: Hevy's numbers are back where Garmin had replaced them */
  B.undoImport(r2.results[0].batch);
  is(B.ST.profile.bw.map(b=>[b.date,b.kg,b.src]).sort(),[['2026-03-01',85,'Hevy'],['2026-03-02',85.2,'Hevy'],['2026-03-04',85.1,'Hevy']]);
});

t('several files go in as one import, ordered by date, and come out one at a time or together',()=>{
  const A=boot();
  const files=[A.importInspect('f.csv',mf(run(A,'2026-03-20',6,3000))),A.importInspect('m.csv',MEASURES),A.importInspect('w.csv',WORKOUTS)];
  const plan=A.importPlan(files,{});
  is(plan.ordered.map(f=>f.name),['m.csv','w.csv','f.csv'],'by the day each begins, not by the order picked — measures and workouts both start 1 Mar: ');
  const res=A.importCommit(files,{});
  is(res.results.map(r=>r.app+':'+r.kind),['Hevy:body','Hevy:workouts','MacroFactor:food']);
  /* One exercise of his own, not two: the catalogue now knows Warm Up, so
     the import recognises it instead of inventing a movement for it. */
  is(snap(A),[2,1,4,1,24]);
  const led=A.ST.imports;
  is(led.length,3,'one entry per file: ');
  ok(led.every(b=>b.group===res.group),'sharing one group');
  /* provenance on every kind of record */
  ok(A.ST.sessions.every(s=>s.src==='Hevy'&&s.imp),'sessions');
  ok(A.ST.profile.bw.every(b=>b.src==='Hevy'&&b.imp),'weigh-ins');
  ok(A.ST.profile.ms.every(r=>r.src.waist==='Hevy'&&r.imp.waist),'tape, field by field');
  ok(A.ST.food.log.every(x=>x.src==='MacroFactor'&&x.imp),'food');
  /* coverage: who covers what */
  const c=A.importCoverage(), row=k=>c.kinds.find(x=>x.kind===k).rows.map(r=>[r.src,r.from,r.to,r.n]);
  is(row('workouts'),[['Hevy','2026-03-01','2026-03-03',2]]);
  is(row('bw'),[['Hevy','2026-03-01','2026-03-04',4]]);
  is(row('food'),[['MacroFactor','2026-03-15','2026-03-20',6]]);
  is([c.from,c.to],['2026-03-01','2026-03-20']);
  /* one file out */
  A.undoImport(res.results[2].batch);
  is(snap(A),[2,1,4,1,0],'the food went, the rest stayed: ');
  /* the rest together */
  A.undoImportGroup(res.group);
  is(snap(A),[0,0,0,0,0]);
  is(A.importsLive().length,0,'nothing left to take back (the entries stay, marked undone — audit 2, G1): ');
});

t('coverage shows the stretches and the gaps between sources',()=>{
  const A=boot();
  A.importCommit([A.importInspect('a.csv',mf(run(A,'2025-01-10',10,3000))),
                  teach(A,'y.csv',other([['01.03.2025',2500,1,1,1],['02.03.2025',2500,1,1,1]]),{app:'Yazio',cols:{date:'dato',kcal:'kalorier'}})],{});
  A.addFood({date:'2025-03-10',name:'Typed here',g:100,per:{kcal:500,p:1,c:1,f:1}});
  const food=A.importCoverage().kinds.find(k=>k.kind==='food');
  is(food.rows.map(r=>[r.src,r.from,r.to,r.n]),[['MacroFactor','2025-01-01','2025-01-10',10],['Yazio','2025-03-01','2025-03-02',2],['OVERHUMAN','2025-03-10','2025-03-10',1]]);
  is(food.gaps[0],{from:'2025-01-11',to:'2025-02-28',days:49},'the hole between the two apps: ');
});

/* ---------- the assistant's seam ---------- */
t('only column names and bare numbers ever leave, and off is still a normal answer',async()=>{
  const A=boot();
  A.io.reply={cols:{date:'Date',kcal:'Calories (kcal)',name:'Food Name',kg:'Not A Column',bogus:'Date'},app:'Some App',why:'бо так'};
  const cols=['Date','Time','Food Name','Calories (kcal)','Notes'];
  const rows=[['2026-03-15','10:00 AM','Banana, Fresh','88',''],['2026-03-15','8:24 PM','Grandma\'s soup','310','felt sick today'],
              ['1 Dec 2026, 18:30','20:15','4korn','342','x'],['2026-03-16','','secret fourth row','1','']];
  /* The seam ships ON now — it was switched on together with the spending
     ceilings, in one commit. What this test guards is unchanged and is the
     part that matters: what leaves the device, and that a Worker with
     nothing configured still leaves the app whole. */
  is(A.AI_IMPORT.on,true,'on, with ceilings above it in worker/index.js');
  A.AI_IMPORT.on=false;
  is(await A.aiSuggestMapping(cols,rows),null,'switched off: null, and the mapper stands alone — ');
  is(A.io.sent.length,0,'nothing was sent anywhere: ');
  A.AI_IMPORT.on=true;
  const p=A.aiImportPayload(cols,rows);
  is(p.columns,cols);
  is(p.samples.length,3,'three rows at most: ');
  is(p.samples[0],['2026-03-15','10:00 AM','‹text 13›','88','']);
  is(p.samples[1],['2026-03-15','8:24 PM','‹text 14›','310','‹text 15›'],'a food name and a note are replaced by their length: ');
  is(p.samples[2],['1 Dec 2026, 18:30','20:15','‹text 5›','342','‹text 1›'],'even one that begins with a digit: ');
  ok(JSON.stringify(p).indexOf('Banana')<0&&JSON.stringify(p).indexOf('soup')<0&&JSON.stringify(p).indexOf('sick')<0);
  /* the reply is somebody else's text: only what fits is kept */
  const s=await A.aiSuggestMapping(cols,rows);
  is(A.io.sent.length,1); is(A.io.sent[0].path,'import/suggest');
  is(A.io.sent[0].body,p,'exactly the redacted payload is what goes: ');
  is(s,{cols:{date:'Date',kcal:'Calories (kcal)',name:'Food Name'},app:'Some App',why:'бо так'},'unknown fields and columns that are not in the file are dropped: ');
  A.io.reply={off:true,reason:'unset'};
  is(await A.aiSuggestMapping(cols,rows),null,'a Worker with no key answers off: ');
  /* and a ceiling reached is the same answer to the caller: the mapper
     carries on by itself, which is the whole point of the fallback */
  A.io.reply={off:true,reason:'limit',limit:'userDay'};
  is(await A.aiSuggestMapping(cols,rows),null,'a ceiling reached is also just null: ');
});

/* ---------- when the assistant cannot answer ----------
   The mapper falling back to its own rules is correct. Doing it in silence
   is not: the person chose a file, something was supposed to help, and
   nothing on screen says whether it is thinking, broken, or not for them.
   The ceiling has said so plainly for a while; a provider having a bad day
   used to say nothing at all.                                              */
t('a failed assistant says so, once, and the import carries on',async()=>{
  const A=boot();
  const cols=['Date','Calories (kcal)'], rows=[['2026-03-15','88']];
  A.io.reply=new Error('502 Bad Gateway');
  is(await A.aiSuggestMapping(cols,rows),null,'the caller still just gets null: ');
  is(A.io.toasts.length,1,'and the person is told: ');
  is(A.io.toasts[0].msg,'Помічник зараз недоступний');
  ok(/імпорт/i.test(A.io.toasts[0].sub),'the message leads with the import being unaffected');
  /* Twice in a row is one message, not two: a person retrying a file does
     not need telling again. */
  is(await A.aiSuggestMapping(cols,rows),null);
  is(await A.aiSuggestMapping(cols,rows),null);
  is(A.io.toasts.length,1,'still said once: ');
});

t('a ceiling is said in words too, not just swallowed',async()=>{
  const A=boot();
  /* the Worker's shape: which ceiling, ms until it frees (aiRoom) */
  A.io.reply={off:true,reason:'limit',limit:'burst',retry:3*60*1000};
  is(await A.aiSuggestMapping(['Date'],[['2026-03-15']]),null);
  is(A.io.toasts.length,1);
  ok(/Забагато запитів до AI поспіль\. Спробуй через 3 хвилини\./.test(A.io.toasts[0].msg),'the ceiling and when: '+A.io.toasts[0].msg);
});

t('signed out, the assistant is not asked at all',async()=>{
  /* It is metered per person, so the Worker refuses it with 401. Asking
     anyway spends a request to be told that, and would surface through the
     failure branch above as "the assistant is unavailable" — which is not
     what happened. The import needs no account, so this is silent. */
  const A=boot();
  A.io.signed=false;
  A.io.reply={cols:{date:'Date'}};
  is(await A.aiSuggestMapping(['Date'],[['2026-03-15']]),null,'no suggestion: ');
  is(A.io.sent.length,0,'and nothing was asked: ');
  is(A.io.toasts.length,0,'and nothing was said about it: ');
});

/* 26 Dec 2026: an inch mark in a name opened a quoted cell and swallowed the rows up to the next one, with no error. */
t('an inch mark inside a name does not swallow the rows after it; a quoted cell still holds its comma and line',()=>{
  const A=boot();
  is(A.parseCSV('a,b\nSub 12" roll,1\nRice,2\nPizza 10" thin,3\n').map(r=>r.join('|')),['a|b','Sub 12" roll|1','Rice|2','Pizza 10" thin|3']);
  is(A.parseCSV('a,b\n"x, ""y""\nz",1\n "p, q",2\n'),[['a','b'],['x, "y"\nz','1'],[' p, q','2']]);
});
t('0,125 is an eighth, not a hundred and twenty-five; 2,534 stays two and a half thousand',()=>{
  const A=boot();
  is(['0,125','-0,250','0,5','2,534','12,500'].map(A.parseNum),[0.125,-0.25,0.5,2534,12500]);
});
t('a day the calendar does not have is no day',()=>{
  const A=boot();
  is(['2026-02-31','31.04.2026','2026-02-29','2028-02-29','2026-12-31'].map(x=>A.parseDay(x)),[null,null,null,'2028-02-29','2026-12-31']);
});

Promise.all(LATER).then(()=>{
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
});
