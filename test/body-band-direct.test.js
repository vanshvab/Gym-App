/* OVERHUMAN — the week's body picture says what the volume bars beside it say
   (algorithm audit A1, P1-1, claude/qa/algo-audit-program.md)

   What the lifter saw: on Progress the body picture and the bars under it read
   the same week differently. The picture added indirect sets into the band
   (already halved once by weeklyInd, then halved again), treated a landmark of 0
   as missing (`L.mev||4`: glutes with 2 direct sets drawn "under MEV" when RP's
   MEV for them is 0), and at exactly MAV it said MAV–MRV while the bar said
   productive. MEV, MAV and MRV are written on DIRECT sets (RP; training.js);
   the bar is volStatus(muscle, direct sets), the one rule.

   Real data: the owner's full Hevy export (test/fixtures/real/hevy-ivan-full-anon.csv)
   through the real importer. Expected per muscle-week: the bar's own zone on
   direct sets counted here by a separate rule (done, non-warm-up, non-odd sets
   of exercises whose catalogue primary muscle is the muscle).

     node test/body-band-direct.test.js                                     */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/body-map.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','ui/body.js',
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

const A=boot();
A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');
/* the bar's four zones under the picture's four names */
const ZONE={below:'low',prod:'mev',over:'mav',above:'over'};
const work=x=>!!(x&&x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0));
/* What a movement's rows count as sets, worked out here apart from the app (S153): each working row 1; an imported
   "dropset" row at the same or a lower weight than the row before is that set's mini-set, half a set, at most one
   more per set (test/hevy-drop-guard.test.js). */
function rowSets(sets,sess,work){
  let n=0,lastW=null,extra=0;
  (sets||[]).filter(work).forEach(x=>{const w=+x.w||0;
    if(sess&&sess.imp&&x.drop&&lastW!=null&&w<=lastW&&n>0){if(extra<1){extra+=0.5;n+=0.5}}else{n++;extra=0}
    lastW=w});
  return n;
}
function direct(ws){
  const o={},end=A.addDays(ws,7);
  A.ST.sessions.forEach(s=>{if(s.date<ws||s.date>=end)return;s.entries.forEach(en=>{const e=A.exById(en.exId);if(!e||!A.exCountsVolume(e))return;
    /* every target muscle: a close-grip bench is a direct set for triceps and chest (S24), a dip for chest and triceps (S20) */
    const n=rowSets(en.sets,s,work);if(n)e.pri.forEach(k=>o[k]=(o[k]||0)+n)})});
  return o;
}

t('every real week: each muscle with sets of its own is drawn in the zone its bar shows',()=>{
  const mondays={};A.ST.sessions.forEach(s=>{mondays[A.weekStart(s.date)]=1});
  let n=0;
  Object.keys(mondays).forEach(ws=>{
    const want=direct(ws), pic=A.bodyForWeek(A.weeklyVol(ws),A.weeklyInd(ws));
    Object.keys(want).forEach(k=>{if(!A.BODY_LAYERS[k])return;n++;
      is(pic[k],ZONE[A.volStatus(k,want[k])],ws+' '+k+' with '+want[k]+' direct sets: ')});
  });
  ok(n>400,'ASSUMPTION BROKEN: only '+n+' muscle-weeks drawn');
});

t('week of 22 Dec 2025: triceps 17 direct sets (MRV 18) is not drawn past MRV',()=>{
  is(direct('2025-12-22').triceps,17,'independent count: ');
  is(A.bodyForWeek(A.weeklyVol('2025-12-22'),A.weeklyInd('2025-12-22')).triceps,'mav');
});

t('the picture\'s band and the bar agree for every muscle and every count from 1 to 60',()=>{
  Object.keys(A.MUS).forEach(k=>{for(let n=1;n<=60;n++)is(A.bodyBand(k,n).k,ZONE[A.volStatus(k,n)],k+' at '+n+': ')});
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
