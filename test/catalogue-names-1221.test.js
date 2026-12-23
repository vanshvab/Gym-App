/* OVERHUMAN — three English names that did not say what the Ukrainian said (catalogue review, 21 Dec)

   What the lifter saw: "Cable Kickback" in English, which reads as the glute
   kickback (a movement of its own here), while the Ukrainian said a triceps
   extension on a cable; "Walking Lunge" and "Reverse Lunge" in English, while
   the Ukrainian, the card, the video and the equipment all said dumbbells.
   Ivan, 21 Dec: «Роби, ти маєш сам все перевіряти». The English follows the
   Ukrainian; the id and the old name stay, so history, imports and search
   find the same movement (the 14 Dec rename rule, catalogue-audit-1214).

   Ivan's real export (test/fixtures/real/hevy-ivan-full-anon.csv) logs
   Triceps Kickback (Cable) 15 work sets and Walking Lunge (Dumbbell) 3 (and a warm-up),
   counted off the CSV: after the rename they land on the same ids.

     node test/catalogue-names-1221.test.js                                   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js',
 'data/strings/ai.js','data/strings/exd-names.js','data/strings/food.js','data/strings/mus.js','core/private.js',
 'domain/muscles.js','domain/body-map.js','domain/catalog.js','domain/garmin-ex.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-text.js','domain/exercise-merge.js',
 'domain/load.js','domain/stimulus.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js',
 'domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js',
 'domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js','domain/activities.js','domain/stations.js',
 'domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/explain.js',
 'domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js','domain/recovery.js',
 'domain/import-formats.js','domain/imports.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js'];

function boot(lang,extra){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Error,parseFloat,parseInt,isNaN,isFinite,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:[lang||'en-US']},
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},openLog(){},toast(){},
    api:async()=>null,signedIn:()=>false};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;'+(extra||'');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const A=boot('en-US');

const R={s_cable_kickback:['Cable Kickback','Cable Triceps Kickback','Розгинання руки на блоці в нахилі'],
  s_walking_lunge:['Walking Lunge','Dumbbell Walking Lunge','Випади з гантелями в ходьбі'],
  s_reverse_lunge:['Reverse Lunge','Dumbbell Reverse Lunge','Зворотні випади з гантелями']};

t('the English names say what the Ukrainian says, the id and the Ukrainian unchanged',()=>{
  Object.keys(R).forEach(id=>{const e=A.CAT.find(x=>x.id===id); ok(e,id+' left the catalogue');
    is([id,e.name,A.EXN[id][0]],[id,R[id][1],R[id][2]])});
  ok(/гантел/.test(A.EXN.s_walking_lunge[0])&&/^Dumbbell /.test(A.exById('s_walking_lunge').name),'walking lunge: both say dumbbells');
  ok(/руки/.test(A.EXN.s_cable_kickback[0])&&/Triceps/.test(A.exById('s_cable_kickback').name),'kickback: both say the arm');
});
t('the old English name still finds the same movement',()=>{
  Object.keys(R).forEach(id=>is([R[id][0],A.findExByName(R[id][0])&&A.findExByName(R[id][0]).id],[R[id][0],id],'old name: '));
});
t('the Hevy titles land where they did',()=>{
  is(A.matchHevy('Triceps Kickback (Cable)').ex.id,'s_cable_kickback');
  is(A.matchHevy('Walking Lunge (Dumbbell)').ex.id,'s_walking_lunge');
  is(A.matchHevy('Reverse Lunge (Dumbbell)').ex.id,'s_reverse_lunge');
  is(A.matchHevy('Reverse Lunge (Barbell)').ex.id,'s_barbell_reverse_lunge');
  is(A.matchHevy('Glute Kickback (Machine)').ex.id,'s_machine_glute_kickback');
});
t('the lunges keep their stretch tag (LEN1 lists them by name)',()=>{
  ['s_walking_lunge','s_reverse_lunge'].forEach(id=>{const e=A.exById(id); is([id,e.len,e.g],[id,1,'squat'])});
});
t('Ivan\'s history: the kickback and walking-lunge sets land on the same ids',()=>{
  const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
  /* work sets off the CSV itself: the title column, set_type not warmup (one warm-up lunge set) */
  const rows=CSV.split('\n').slice(1), work=title=>rows.filter(l=>l.indexOf(','+title+',')>0&&!/,warmup,/.test(l)).length;
  is([work('Triceps Kickback (Cable)'),work('Walking Lunge (Dumbbell)')],[15,3],'ASSUMPTION BROKEN: CSV rows ');
  A.hevyImport(CSV);
  ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');
  const count=id=>A.ST.sessions.reduce((s,x)=>s+x.entries.filter(e=>e.exId===id).reduce((a,e)=>a+e.sets.filter(z=>!z.warm).length,0),0);
  is([count('s_cable_kickback'),count('s_walking_lunge')],[15,3]);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
