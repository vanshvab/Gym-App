/* OVERHUMAN — the muscles of 36 movements after the catalogue review of 20 Dec

   What the lifter saw: a barbell row held in a hinge put nothing on the
   erectors although every hinge does; a deadlift put nothing on the quads
   although its dumbbell, kettlebell and deficit versions do; one-arm presses
   off a landmine or a kettlebell put nothing on the obliques although the
   one-arm dumbbell presses do; the bicycle crunch counted the abs as half a
   set. Ivan, 20 Dec, to «Вносимо … 37 змін м'язів, з якими погодився агент?»:
   «Так, вносимо». 36 are here: Band Deadlift stays glutes-first, decision D9
   of the 14 Dec volume review, which the agent's list had missed — it waits
   for Ivan. Evidence and levels: docs/science/sources.md, row S24 (the 20 Dec part).

   A target muscle gets 1 set, an assisting one 0.5 (IND_SET, S20).

   Expected values are worked out here by hand, never read off volumeOf().
   Ivan's real export (test/fixtures/real/hevy-ivan-full-anon.csv, 145
   workouts, 49 calendar weeks) logs two of the 36, counted off the CSV rows:
     Bent Over Row (Barbell)  79 work sets   erectors +79 × 0.5 = +39.5
     Deadlift (Barbell)        6 work sets   quads    + 6 × 0.5 = + 3
   Nothing else in his history moves.

     node test/catalogue-review-1220.test.js                                   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/session-volume.js',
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
const sorted=o=>{const r={};Object.keys(o).sort().forEach(k=>r[k]=o[k]);return r};
const set=a=>a.slice().sort().join();

/* id → [target before, assisting before, target after, assisting after] */
const SPEC={
  s_deadlift:[['hams'],['erectors','glutes','traps'],['hams'],['erectors','glutes','traps','quads']],
  s_barbell_row:[['back'],['rdelt','biceps','traps'],['back'],['rdelt','biceps','traps','erectors']],
  s_pendlay_row:[['back'],['rdelt','biceps','traps'],['back'],['rdelt','biceps','traps','erectors']],
  s_yates_row:[['back'],['rdelt','biceps','traps'],['back'],['rdelt','biceps','traps','erectors']],
  s_smith_machine_bent_over_row:[['back'],['rdelt','biceps','traps'],['back'],['rdelt','biceps','traps','erectors']],
  s_rear_delt_row:[['rdelt'],['back','biceps'],['rdelt'],['back','biceps','traps']],
  s_muscle_up:[['back'],['chest','triceps'],['back'],['chest','triceps','biceps']],
  s_push_press:[['fdelt'],['triceps','quads'],['fdelt'],['triceps','quads','sdelt']],
  s_pike_push_up:[['fdelt'],['triceps','chest'],['fdelt'],['triceps','chest','sdelt']],
  s_handstand_push_up:[['fdelt'],['triceps','traps'],['fdelt'],['triceps','traps','sdelt']],
  s_landmine_press:[['fdelt'],['chest','triceps'],['fdelt'],['chest','triceps','obliques']],
  s_single_arm_landmine_press:[['fdelt'],['triceps','chest'],['fdelt'],['triceps','chest','obliques']],
  s_kettlebell_press:[['fdelt'],['sdelt','triceps'],['fdelt'],['sdelt','triceps','obliques']],
  s_bottoms_up_kettlebell_press:[['fdelt'],['sdelt','forearm'],['fdelt'],['sdelt','forearm','triceps','obliques']],
  s_z_press:[['fdelt'],['sdelt','triceps','abs'],['fdelt'],['sdelt','triceps']],
  s_side_lying_external_rotation:[['cuff'],[],['cuff'],['rdelt']],
  s_bicycle_crunch:[['obliques'],['abs'],['obliques','abs'],[]],
  s_bicycle_crunch_raised_legs:[['obliques'],['abs'],['obliques','abs'],[]],
  s_copenhagen_hip_adduction:[['adduct'],['abs'],['adduct'],['obliques']],
  s_copenhagen_plank:[['adduct'],['abs'],['adduct'],['obliques']],
  s_one_arm_push_up:[['chest'],['triceps','abs','fdelt'],['chest'],['triceps','obliques','fdelt']],
  s_overhead_squat:[['quads'],['glutes','traps','abs'],['quads'],['glutes','traps','abs','adduct']],
  s_cossack_squat:[['adduct'],['quads','glutes'],['quads'],['adduct','glutes']],
  s_clean:[['quads'],['glutes','hams','traps'],['quads'],['glutes','hams','traps','erectors']],
  s_power_clean:[['quads'],['glutes','traps','hams'],['quads'],['glutes','traps','hams','erectors']],
  s_snatch:[['glutes'],['quads','hams','traps','sdelt'],['glutes'],['quads','hams','traps','sdelt','erectors']],
  s_power_snatch:[['glutes'],['hams','traps','sdelt'],['glutes'],['hams','traps','sdelt','erectors']],
  s_clean_and_jerk:[['quads'],['glutes','traps','fdelt','triceps'],['quads'],['glutes','traps','fdelt','triceps','erectors']],
  s_clean_and_press:[['quads'],['glutes','traps','fdelt','triceps'],['quads'],['glutes','traps','fdelt','triceps','erectors','sdelt']],
  s_split_jerk:[['fdelt'],['triceps','quads','glutes'],['fdelt'],['triceps','quads','glutes','sdelt']],
  s_dumbbell_snatch:[['glutes'],['hams','traps','sdelt'],['glutes'],['hams','traps','sdelt','erectors']],
  s_kettlebell_snatch:[['glutes'],['hams','sdelt','traps'],['glutes'],['hams','sdelt','traps','erectors']],
  s_kettlebell_clean:[['glutes'],['hams','traps'],['glutes'],['hams','traps','erectors']],
  s_lying_triceps_extension_to_close_grip_press:[['triceps'],['chest'],['triceps'],['chest','fdelt']],
  s_plank_push_up:[['triceps'],['chest','abs'],['triceps'],['chest','abs','fdelt']],
  s_kettlebell_thruster:[['quads'],['fdelt','glutes'],['quads'],['fdelt','glutes','triceps']]
};

const A=boot();
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');
Object.keys(SPEC).forEach(id=>ok(A.exById(id),'ASSUMPTION BROKEN: no catalogue entry '+id));

const sets=n=>Array.from({length:n},()=>({w:40,reps:10,done:true}));
const one=(exId,n)=>{const v=A.volumeOf([{id:'t1',date:'2026-12-20',entries:[{exId,sets:sets(n)}]}]);return{dir:sorted(v.dir),ind:sorted(v.ind)}};

/* What the rest of the review (21 Dec, test/catalogue-review-1221.test.js) changed since, on rows of
   the table above: id → [target now, assisting now]. */
const LATER={
  s_power_snatch:[['glutes'],['hams','traps','sdelt','erectors','quads']]
};
t('36 movements count toward the muscles of the 20 Dec decision',()=>{
  is(Object.keys(SPEC).length,36,'rows in the decision: ');
  const bad=[];
  Object.entries(SPEC).forEach(([id,s])=>{const e=A.exById(id), w=LATER[id]||[s[2],s[3]];
    if(set(e.pri)!==set(w[0])||set(e.sec)!==set(w[1]))bad.push(id+' is '+e.pri+' / '+e.sec+', want '+w[0]+' / '+w[1])});
  is(bad,[],'');
});
t('a barbell row: 4 sets are back 4, and rear delts, biceps, traps and erectors 2 each',()=>{
  is(one('s_barbell_row',4),{dir:{back:4},ind:{biceps:2,erectors:2,rdelt:2,traps:2}});
});
t('a deadlift: 2 sets are hamstrings 2, and erectors, glutes, traps and quads 1 each',()=>{
  is(one('s_deadlift',2),{dir:{hams:2},ind:{erectors:1,glutes:1,quads:1,traps:1}});
});
t('a bicycle crunch: 3 sets are 3 for the obliques and 3 for the abs, nothing assisting',()=>{
  is(one('s_bicycle_crunch',3),{dir:{abs:3,obliques:3},ind:{}});
});
t('a one-arm landmine press puts half a set on the obliques',()=>{
  is(one('s_single_arm_landmine_press',2),{dir:{fdelt:2},ind:{chest:1,obliques:1,triceps:1}});
});
t('a cossack squat is a quad set, the adductors assisting',()=>{
  is(one('s_cossack_squat',2),{dir:{quads:2},ind:{adduct:1,glutes:1}});
});
t('Band Deadlift stays as decision D9 left it: glutes the target',()=>{
  const e=A.exById('s_band_deadlift'); is([e.pri,e.sec],[['glutes'],['hams','erectors']]);
});

/* ---- Ivan's real history, before and after ---- */
function csvRows(text){
  const out=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true; else if(c===','){row.push(f);f=''} else if(c==='\n'){row.push(f);out.push(row);row=[];f=''} else if(c!=='\r')f+=c;
  }
  if(f||row.length){row.push(f);out.push(row)}
  return out;
}
const rowsCsv=csvRows(CSV), H=rowsCsv[0], col=n=>H.indexOf(n);
const work=rowsCsv.slice(1).filter(r=>r.length>5&&r[col('set_type')]!=='warmup');
const csvSets=title=>work.filter(r=>r[col('exercise_title')]===title).length;
const ROW=csvSets('Bent Over Row (Barbell)'), DL=csvSets('Deadlift (Barbell)');
function withBefore(fn){
  const saved=Object.keys(SPEC).map(id=>{const e=A.exById(id);const o={e,pri:e.pri,sec:e.sec};e.pri=SPEC[id][0].slice();e.sec=SPEC[id][1].slice();return o});
  try{return fn()}finally{saved.forEach(o=>{o.e.pri=o.pri;o.e.sec=o.sec})}
}
const diff=(a,b)=>{const o={};['dir','ind'].forEach(t=>{const d={};new Set(Object.keys(a[t]).concat(Object.keys(b[t]))).forEach(k=>{
  const x=+((a[t][k]||0)-(b[t][k]||0)).toFixed(6);if(x)d[k]=x});o[t]=sorted(d)});return o};

t('the history the expectations were worked out on: 79 barbell rows, 6 deadlifts',()=>{
  is([ROW,DL],[79,6]);
});
t('Ivan\'s history: erectors +39.5 from the barbell row, quads +3 from the deadlift, nothing else',()=>{
  const after=A.volumeOf(A.ST.sessions), before=withBefore(()=>A.volumeOf(A.ST.sessions));
  is(diff(after,before),{dir:{},ind:{erectors:ROW*0.5,quads:DL*0.5}});
  is([ROW*0.5,DL*0.5],[39.5,3]);
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
