/* OVERHUMAN — where a muscle's week sits once its assisting work counts (volZone),
   the glute MEV switch, and the catalogue rows of the volume review.

   Ivan, 14 Dec: "Беремо всі мої рекомендації по об'єму? — Так. Переконайся що
   це розвиває а не ламає логіку і мізки програми." Decision and evidence:
   docs/science/sources.md S20 (Pelland 2025: fractional counting, 4 sets a week
   the smallest dose) and S21 (RP's landmarks, direct sets only).

   What the lifter saw before: glutes read "no sets" in 43 of 44 real weeks
   although 34 of them held squats, leg presses or RDLs; biceps read "below MEV"
   with 4-8 sets of rows assisting them; Triceps Dip and Dip were two entries
   for one movement, and the dip counted the triceps as half a set.

   Expected values are worked out here by hand or by this file's own count
   (a loop over pri / sec, never volumeOf), not read off the code.
     node test/volume-zone.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const STRINGS=fs.readdirSync(path.join(ROOT,'data','strings')).filter(f=>/^exd-.*\.js$/.test(f)).map(f=>'data/strings/'+f);
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].concat(STRINGS,[
 'domain/muscles.js','domain/catalog.js','domain/garmin-ex.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-text.js','domain/exercise-merge.js',
 'domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/session-volume.js','domain/distribution.js','domain/body-map.js','domain/stats.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/ex-match.js','data/strings/food.js']);
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Set,Map,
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
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');

/* ---------- the status, at its edges ---------- */
t('back (MEV 10, MAV 20, MRV 25): each edge falls where the rule says',()=>{
  const L=A.lm('back'); is([L.mev,L.mav,L.mrv],[10,20,25],'ASSUMPTION BROKEN: back landmarks ');
  const cases=[
    [0,0,'none'],      // nothing at all
    [0,0.5,'low'],     // one assisting set
    [3,0.5,'low'],     // 3.5 fractional
    [4,0,'slow'],      // exactly 4: no longer too little, under MEV
    [0,4,'low'],       // 8 assisting sets and no direct work: no slow growth without direct sets
    [9,0,'slow'],      // MEV - 1
    [9,3,'slow'],      // 12 fractional, still under MEV in direct sets
    [10,0,'prod'],     // MEV
    [20,0,'prod'],     // MAV
    [21,0,'over'],     // MAV + 1
    [25,0,'over'],     // MRV
    [26,0,'above']];   // MRV + 1
  cases.forEach(([d,i,want])=>is([d,i,A.volZone('back',d,i)],[d,i,want]));
});
t('front delts (MEV 2): two direct sets alone are too little, with presses assisting they grow',()=>{
  is(A.lm('fdelt').mev,2,'ASSUMPTION BROKEN: fdelt MEV ');
  is(A.volZone('fdelt',2,0),'low'); is(A.volZone('fdelt',2,2),'prod'); is(A.volZone('fdelt',1,3),'slow');
});
t('Shoulders at 0 direct sets said "A muscle grows slowly": no direct set never reads slow growth (15 Dec)',()=>{
  /* What the person saw: the zones card, Shoulders with 0 direct sets and
     presses assisting, said a muscle grows slowly. Slow growth is under MEV
     WITH direct work; with none, the assisting sets alone are too little.
     The exception is a muscle whose MEV is 0 this week (glutes with a squat):
     RP says it grows on that work (D2), so it is in the growth zone. */
  is(['sdelt','rdelt','back','biceps','triceps','chest'].map(k=>A.volZone(k,0,6)),['low','low','low','low','low','low']);
  is(A.volZone('sdelt',1,6),'slow');           // one direct set: slow growth again
  is(A.volZone('glutes',0,6,true),'prod');      // MEV 0 this week
  const C=A.distShape({chest:12,triceps:8},{fdelt:6,sdelt:5,rdelt:4},'group',true).find(a=>a.k==='delts'||a.mus.indexOf('sdelt')>=0);
  ok(C,'ASSUMPTION BROKEN: no shoulders axis');
  ok(C.parts.every(x=>x.n>0||x.state!=='slow'),'a part with 0 direct sets reads slow: '+JSON.stringify(C.parts.map(x=>[x.k,x.n,x.state])));
});
t('RP\'s direct-set status is untouched: volStatus still reads direct sets only',()=>{
  is(['back',9,'below'],['back',9,A.volStatus('back',9)]); is(A.volStatus('back',0),'none'); is(A.volStatus('back',10),'prod');
});

/* ---------- the glute MEV switch ---------- */
t('glutes: MEV 0 with a squat, leg press or deadlift in the week, 8 without; the 4-set floor still applies',()=>{
  const G=A.MUS.glutes; is([G.mv,G.mev,G.mav,G.mrv,G.mevAlone],[6,0,24,27,8],'glute row ');
  is(A.volZone('glutes',0,6.5,true),'prod');   // 1 Sep 2025: leg press, RDL, back extensions
  is(A.volZone('glutes',0,6.5,false),'low');   // the same assisting work with no squat: no direct set, MEV 8
  is(A.volZone('glutes',8,0,false),'prod');
  is(A.volZone('glutes',7,1,false),'slow');    // MEV - 1
  is(A.volZone('glutes',0,3,true),'low');      // 23 Mar 2026: 3 fractional
  is(A.volZone('glutes',0,6,undefined),'prod');// week unknown: the table's MEV
  is(A.mevFor('glutes',false),8); is(A.mevFor('glutes',true),0); is(A.mevFor('back',false),10);
});
t('a lifter\'s own glute landmarks win over the switch',()=>{
  A.ST.profile.lmSet={glutes:{mev:5,mav:12,mrv:18,at:1}};
  is(A.mevFor('glutes',false),5); is(A.volZone('glutes',4,1,false),'slow'); is(A.volZone('glutes',5,0,false),'prod');
  A.ST.profile.lmSet={};
});
t('which movements switch glute MEV to zero',()=>{
  const y=['s_back_squat','s_leg_press','s_belt_squat','s_smith_machine_squat','s_romanian_deadlift','s_deadlift','s_sumo_deadlift','s_trap_bar_deadlift','s_goblet_squat'];
  const n=['s_hip_thrust','s_walking_lunge','s_jump_squat','s_leg_press_calf_raise','s_sissy_squat','s_leg_extension','s_back_extension','s_bulgarian_split_squat'];
  y.forEach(id=>is([id,A.exHipDrive(A.exById(id))],[id,true]));
  n.forEach(id=>is([id,A.exHipDrive(A.exById(id))],[id,false]));
});

/* ---------- fractional = direct + 0.5 x assisting, against this file's own count ---------- */
function ownFrac(sessions){
  const f={};
  sessions.forEach(s=>s.entries.forEach(en=>{
    const ex=A.exById(en.exId); if(!ex||!A.exCountsVolume(ex))return;
    const n=A.setsCounted(en);   // which sets are work sets (and that a drop set is part of the one before it) is not under test here
    ex.pri.forEach(k=>f[k]=(f[k]||0)+n);
    ex.sec.forEach(k=>f[k]=(f[k]||0)+n/2);
  }));
  return f;
}
t('every real week: volFrac(volumeOf) equals direct + half of each assisting set, counted independently',()=>{
  const by={}; A.ST.sessions.forEach(s=>{const w=A.weekStart(s.date);(by[w]=by[w]||[]).push(s)});
  const weeks=Object.keys(by); ok(weeks.length>40,'ASSUMPTION BROKEN: '+weeks.length+' weeks');
  let checked=0;
  weeks.forEach(w=>{
    const v=A.volumeOf(by[w]), own=ownFrac(by[w]);
    Object.keys(A.MUS).forEach(k=>{
      const got=Math.round(A.volFrac(v.dir[k],v.ind[k])*10)/10, want=Math.round((own[k]||0)*10)/10;
      if(got!==want)throw new Error(w+' '+k+' got '+got+', want '+want);
      checked++;
    });
  });
  ok(checked>800,'checked '+checked);
});
t('a property: random real sessions (seeded) give the same fractional count both ways',()=>{
  let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const ids=A.CAT.filter(e=>A.exCountsVolume(e)).map(e=>e.id);
  for(let r=0;r<200;r++){
    const entries=[];for(let j=0;j<1+Math.floor(rnd()*6);j++){
      const n=1+Math.floor(rnd()*5);entries.push({exId:ids[Math.floor(rnd()*ids.length)],sets:Array.from({length:n},()=>({w:50,reps:8,done:true}))});
    }
    const ss=[{id:'r'+r,date:'2026-12-14',entries}], v=A.volumeOf(ss), own=ownFrac(ss);
    Object.keys(own).forEach(k=>is([r,k,A.volFrac(v.dir[k],v.ind[k])],[r,k,own[k]]));
  }
});

/* ---------- the catalogue rows ---------- */
t('the rows the review re-booked carry its muscles',()=>{
  const want={
    s_dip:[['chest','triceps'],['fdelt']], s_weighted_dip:[['chest','triceps'],['fdelt']],
    s_assisted_dip:[['chest','triceps'],['fdelt']], s_ring_dip:[['chest','triceps'],['fdelt']],
    s_bench_dip:[['triceps'],['chest']], s_back_extension_machine:[['erectors'],[]],
    s_back_extension:[['erectors'],['glutes','hams']],
    s_barbell_walking_lunge:[['quads'],['glutes']], s_barbell_reverse_lunge:[['quads'],['glutes']],
    s_walking_lunge:[['quads'],['glutes']], s_reverse_lunge:[['quads'],['glutes']],
    s_sliding_reverse_lunge:[['quads'],['glutes']], s_deficit_reverse_lunge:[['quads'],['glutes']],
    s_sumo_deadlift:[['hams'],['glutes','quads','erectors']], s_kettlebell_sumo_deadlift:[['hams'],['glutes','quads','erectors']]};   /* erectors, not back, as every hinge (S24, audit T11) */
  Object.keys(want).forEach(id=>{const e=A.exById(id);ok(e&&e.id===id,'no '+id);is([id,e.pri,e.sec],[id].concat(want[id]))});
});
t('no lunge counts toward hamstrings, no deadlift counts glutes as its target',()=>{
  const lunges=A.CAT.filter(e=>/(^|_)lunge(_|$)/.test(e.id)), dl=A.CAT.filter(e=>/(^|_)deadlift(_|$)/.test(e.id)&&e.id!=='s_deadlift_high_pull');
  ok(lunges.length>=10&&dl.length>=15,'ASSUMPTION BROKEN: '+lunges.length+' lunges, '+dl.length+' deadlifts');
  is(lunges.filter(e=>e.pri.concat(e.sec).indexOf('hams')>=0).map(e=>e.id),[],'lunges with hamstrings: ');
  /* Band Deadlift is a band, not a loaded deadlift: left as it was (decision D9). */
  is(dl.filter(e=>e.pri.indexOf('glutes')>=0).map(e=>e.id),['s_band_deadlift'],'deadlifts with glutes as the target: ');
});
t('biceps maintenance is 8 sets (the top of RP\'s 6-8), the rest of the row as before',()=>{
  const B=A.MUS.biceps; is([B.mv,B.mev,B.mav,B.mrv],[8,10,20,23]);
});

/* ---------- the two folded entries: nothing the lifter did is lost ---------- */
t('Triceps Dip and Glute Focused Back Extension are folded: the old ids still answer, with the kept movement',()=>{
  ok(!A.CAT.some(e=>e.id==='s_triceps_dip'||e.id==='s_glute_focused_back_extension'),'an old entry is still in the catalogue');
  is(A.exById('s_triceps_dip').id,'s_dip'); is(A.exById('s_glute_focused_back_extension').id,'s_back_extension');
  is(A.findExByName('Triceps Dip').id,'s_dip'); is(A.findExByName('Glute Focused Back Extension').id,'s_back_extension');
});
t('a saved state naming the old ids is rewritten where it arrives, with every set kept',()=>{
  const S=A.ST;
  S.sessions.push({id:'old1',date:'2026-12-01',entries:[
    {exId:'s_triceps_dip',sets:[{w:10,reps:8,done:true},{w:10,reps:7,done:true}]},
    {exId:'s_glute_focused_back_extension',sets:[{w:0,reps:15,done:true}]}]});
  ok(A.normalizeExMerged(),'nothing was rewritten');
  const s=S.sessions.find(x=>x.id==='old1');
  is(s.entries.map(e=>[e.exId,e.sets.length]),[['s_dip',2],['s_back_extension',1]]);
  ok(!JSON.stringify(S).includes('s_triceps_dip')&&!JSON.stringify(S).includes('s_glute_focused_back_extension'),'an old id is left in the state');
  S.sessions=S.sessions.filter(x=>x.id!=='old1');
});
t('the real export: 25 Chest Dip and 7 Triceps Dip (Weighted) work sets all land on Dip, chest and triceps direct',()=>{
  const rows=CSV.split('\n').filter(l=>/,"?Chest Dip"?,|,"?Triceps Dip \(Weighted\)"?,/.test(l)&&!/,warmup,/.test(l));
  is(rows.length,32,'ASSUMPTION BROKEN: work-set rows of the two dips in the CSV ');
  const ss=A.ST.sessions.map(s=>Object.assign({},s,{entries:s.entries.filter(en=>A.exById(en.exId).id==='s_dip')}));
  const v=A.volumeOf(ss);
  is([v.dir.chest,v.dir.triceps,v.ind.fdelt],[32,32,16]);
});

/* ---------- Ivan's real weeks, worked by hand (proposal, section c) ---------- */
function week(ws){const end=A.addDays(ws,7);return A.ST.sessions.filter(s=>s.date>=ws&&s.date<end)}
t('the week of 23 Mar 2026: glutes too little (3), hamstrings too little (3), back slow (9), biceps slow (5 + 4.5)',()=>{
  const ss=week('2026-03-23'); is(ss.length,4,'ASSUMPTION BROKEN: workouts that week ');
  const v=A.volumeOf(ss), hip=A.hipDriveIn(ss); is(hip,true,'Smith and belt squats that week: ');
  is([v.dir.glutes||0,v.ind.glutes],[0,3]); is([v.dir.hams,v.ind.hams||0],[3,0]);
  is([v.dir.back,v.ind.back||0],[9,0]); is([v.dir.biceps,v.ind.biceps],[5,4.5]);
  is(['glutes','hams','back','biceps'].map(k=>A.volZone(k,v.dir[k],v.ind[k],hip)),['low','low','slow','slow']);
});
t('Statistics says Below MEV while the zones card says slow growth (week of 23 Mar 2026)',()=>{
  /* What Ivan would see: the same week, biceps 5 direct + 4.5 assisting, read
     "slow growth" on the zones card and "Below MEV" on Statistics; front delts
     0 + 4.5 read "too little" there and "no sets" here. Both screens now read
     the one rule. Expected by the rule, by hand: biceps 5 + 4.5 = 9.5 >= 4,
     5 < MEV 10, direct > 0 -> slow; front delts 0 direct, 4.5 assisting ->
     too little; back 9 + 0 >= 4, 9 < 10 -> slow; chest 11 >= MEV 6 -> growth. */
  const v=A.statsWeekView('2026-03-23'), st=k=>(v.rows.find(r=>r.m===k)||{}).st;
  is(['biceps','fdelt','back','chest'].map(st),['slow','low','slow','prod']);
  const d=A.distSets(week('2026-03-23'),1);
  const zones={};A.distShape(d.dir,d.ind,'muscle',d.hip).forEach(a=>{zones[a.k]=a.state});
  ['biceps','back','chest'].forEach(k=>is([k,st(k)],[k,zones[k]],'Statistics against the zones card: '));
  /* the note's "under MEV" counts the too-little, slow-growth and losing rows (losing: Ivan, 15 Dec) */
  const hit=v.rows.filter(r=>r.week>0), under=hit.filter(r=>r.st==='low'||r.st==='slow'||r.st==='loss').length;
  ok(under>0,'ASSUMPTION BROKEN: nothing under MEV that week');
  is(A.statsWeekNote(v).p.low,under,'the note: ');
});
t('the week of 1 Sep 2025: glutes grow on 6.5 assisting sets, biceps slow at 7 direct + 8 assisting',()=>{
  const ss=week('2025-09-01'), v=A.volumeOf(ss), hip=A.hipDriveIn(ss);
  is(hip,true); is([v.dir.glutes||0,v.ind.glutes],[0,6.5]); is([v.dir.biceps,v.ind.biceps],[7,8]);
  is(['glutes','hams','back','biceps'].map(k=>A.volZone(k,v.dir[k],v.ind[k],hip)),['prod','prod','prod','slow']);
});

/* ---------- losing size (Ivan, 15 Dec; S114) ----------
   Line = min(MV, 4): chest MV 4 -> 4, hamstrings MV 3 -> 3, biceps MV 8 -> 4, traps MV 0 -> none.
   LOSS_WEEKS 3: three finished weeks under the line before this week. */
t('volZone at the losing edges, worked by hand',()=>{
  is(A.LOSS_WEEKS,3,'ASSUMPTION BROKEN: LOSS_WEEKS ');
  is([A.volLossLine('chest'),A.volLossLine('hams'),A.volLossLine('biceps'),A.volLossLine('traps')],[4,3,4,0]);
  const cases=[
    ['chest',2,0,3,'loss'],   // 2 < 4, 3 weeks under before
    ['chest',2,0,2,'low'],    // only 2 weeks: too little to grow, not losing
    ['chest',0,0,0,'none'],   // one week of nothing: not trained
    ['chest',0,0,3,'loss'],   // nothing now, 3 weeks under before
    ['chest',4,0,5,'slow'],   // 4 = the line: kept
    ['chest',3,1,9,'slow'],   // 3 direct + 1 fractional from assisting = 4: kept
    ['hams',2.5,0,3,'loss'],  // 2.5 < 3
    ['hams',3,0,3,'low'],     // 3 = hamstrings' line
    ['biceps',5,0,10,'slow'], // 5 >= 4: slow growth, never losing although under MV 8
    ['biceps',3,0,3,'loss'],
    ['traps',0,0,20,'none'],  // MV 0: never losing
  ];
  cases.forEach(c=>is(A.volZone(c[0],c[1],c[2],undefined,c[3]),c[4],c.join(' ')+': '));
});
t('a muscle trained below maintenance reads "too little" instead of "losing"',()=>{
  /* Ivan saw only "Too little" / "Slow growth" — nothing for shrinking. The
     real record, then weeks with nothing after its last session. */
  const dates=A.ST.sessions.map(s=>s.date).sort(), last=A.weekStart(dates[dates.length-1]);
  let f=0; A.ST.sessions.filter(s=>A.weekStart(s.date)===last).forEach(s=>(s.entries||[]).forEach(en=>{
    const ex=A.exById(en.exId); if(!ex||!A.exCountsVolume(ex))return; const n=A.workSets(en).length;
    if(ex.pri.indexOf('chest')>=0)f+=n; else if((ex.sec||[]).indexOf('chest')>=0)f+=n*0.5}));
  ok(f>=4,'ASSUMPTION BROKEN: chest trained in the last week of the record ('+f+')');
  const w4=A.addDays(last,7*4), run=A.volLossRuns(w4);
  is(run.chest,3,'three empty finished weeks after the last session: ');
  is(A.volZone('chest',0,0,undefined,run.chest),'loss');
  is(A.volZone('chest',0,0,undefined,A.volLossRuns(A.addDays(last,7*3)).chest),'none','two weeks: ');
  is(A.volLossRuns(A.weekStart(dates[0])).chest,0,'before the record nothing is known: ');
  const v=A.statsWeekView(w4); ok(v.rows.some(r=>r.m==='chest'&&r.st==='loss'),'stats week lists chest as losing');
  ok(A.distShape({},{},'group',undefined,run).some(a=>a.state==='loss'),'zone bars say a group is losing');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
