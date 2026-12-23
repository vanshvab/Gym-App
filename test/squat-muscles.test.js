/* OVERHUMAN — squats no longer count toward hamstrings; deep squats count toward adductors

   What the lifter saw (Ivan, 14 Dec): four sets of back squats put two sets on
   the hamstrings, which a squat does not grow, and nothing on the adductors,
   which it does. Decision and evidence: docs/science/sources.md, row S20
   (Kubo 2019, Plotkin 2023, Maeo's leg press trial, Pelland for the half set).

   Expected values are worked out here by hand, never read off volumeOf():
     4 work sets of Back Squat
       quads   4 × 1   = 4    (the target: one set each)
       glutes  4 × 0.5 = 2    (assisting: half a set each)
       adduct  4 × 0.5 = 2
       hams    4 × 0   = 0    (not on the list at all)

   Real data: the real catalogue, and the owner's full Hevy export
   (test/fixtures/real/hevy-ivan-full-anon.csv) through the real importer.
   Its squat and leg press sets are counted straight off the CSV rows here.

     node test/squat-muscles.test.js                                          */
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
/* Key order is not part of the claim. */
const sorted=o=>{const r={};Object.keys(o).sort().forEach(k=>r[k]=o[k]);return r};

const A=boot();
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');

const sets4=()=>[1,2,3,4].map(()=>({w:100,reps:5,done:true}));
const one=(exId,sets)=>[{id:'t1',date:'2026-12-14',entries:[{exId,sets}]}];

t('4 sets of back squats: quads 4, glutes 2, adductors 2, hamstrings nothing',()=>{
  const e=A.exById('s_back_squat'); ok(e,'ASSUMPTION BROKEN: the catalogue has no back squat');
  const v=A.volumeOf(one('s_back_squat',sets4()));
  is(sorted(v.dir),{quads:4},'direct: ');
  is(sorted(v.ind),{adduct:2,glutes:2},'assisting (4 x 0.5): ');
  ok(!('hams' in v.ind)&&!('hams' in v.dir),'hamstrings still get something from a back squat');
});

t('no squat in the catalogue counts toward hamstrings',()=>{
  /* Every movement with "squat" in its id: 52 rows, six of which listed the hamstrings before. Lunges are a separate question and are not read here.
     57 since 22 Dec (T-GX 2): + Quarter Squat, Heels Elevated Barbell Squat, Overhead Dumbbell Squat, Front Foot Elevated
     Barbell Split Squat, Overhead Dumbbell Split Squat. */
  const sq=A.CAT.filter(e=>/(^|_)squat(_|$)/.test(e.id));
  is(sq.length,57,'ASSUMPTION BROKEN: the catalogue holds 57 rows named Squat (grep -c on catalog.js): ');
  const bad=sq.filter(e=>e.pri.concat(e.sec||[]).indexOf('hams')>=0).map(e=>e.id);
  is(bad,[],'squats that still list the hamstrings: ');
});

t('the squats and presses with a trial behind them count half a set toward adductors',()=>{
  /* Named by hand from the decision (sources.md S20): the barbell squat to depth, wherever the bar
     sits, the same squat in a Smith machine, the leg press on any sled, and the guided squats
     between a free squat and a sled. */
  const yes=['s_back_squat','s_low_bar_squat','s_pause_squat','s_full_squat','s_front_squat','s_zercher_squat','s_safety_bar_squat',
    's_smith_machine_squat','s_smith_machine_front_squat',
    's_leg_press','s_single_leg_press','s_vertical_leg_press','s_horizontal_leg_press','s_wide_stance_leg_press','s_narrow_stance_leg_press',
    's_hack_squat','s_pendulum_squat','s_v_squat','s_belt_squat','s_machine_squat','s_reverse_hack_squat',
    's_wide_stance_barbell_squat'];
  yes.forEach(id=>{
    const e=A.exById(id); ok(e,'ASSUMPTION BROKEN: no '+id+' in the catalogue');
    const v=A.volumeOf(one(id,sets4()));
    is([id,v.dir.quads,v.ind.adduct,v.ind.glutes,v.ind.hams],[id,4,2,2,undefined],'(quads, adductors, glutes, hamstrings): ');
  });
});

t('where nothing was measured the adductors are not booked: box, Anderson, goblet, dumbbell, bodyweight, split squat',()=>{
  ['s_box_squat','s_anderson_squat','s_goblet_squat','s_dumbbell_squat','s_bodyweight_squat','s_bulgarian_split_squat'].forEach(id=>{
    const e=A.exById(id); ok(e,'ASSUMPTION BROKEN: no '+id+' in the catalogue');
    const v=A.volumeOf(one(id,sets4()));
    is([id,v.dir.quads,v.ind.glutes,v.ind.adduct,v.ind.hams],[id,4,2,undefined,undefined],'(quads, glutes, adductors, hamstrings): ');
  });
});

t('the muscle landmarks and the targets did not move: quads stay the only target, adductors keep 0 / 0 / 8 / 12',()=>{
  is(A.exById('s_back_squat').pri,['quads']); is(A.exById('s_leg_press').pri,['quads']);
  const L=A.MUS.adduct; is([L.mv,L.mev,L.mav,L.mrv],[0,0,8,12],'adductors: ');
  const H=A.MUS.hams; is([H.mv,H.mev,H.mav,H.mrv],[3,4,12,16],'hamstrings: ');
});

/* The owner's export, counted off the CSV: a work set is a row that is not a warm-up and has reps. */
function csvSets(title,start){
  return CSV.split('\n').filter(l=>{
    const c=l.split(',');                 // title,"d Mon yyyy, hh:mm","…",description,exercise_title,…,set_type,weight,reps
    const i=c.indexOf(title); if(i<0)return false;
    if(start&&l.indexOf('"'+start+'"')<0)return false;
    return c[i+4]!=='warmup'&&+c[i+6]>0;
  }).length;
}
t('a real workout (2 Jan 2026, Lower Heavy): 3 front squat sets give quads 3, glutes 1.5, adductors 1.5, hamstrings 0',()=>{
  is(csvSets('Front Squat','2 Jan 2026, 18:34'),3,'ASSUMPTION BROKEN: the export holds 3 work sets of front squats that day: ');
  const ss=A.ST.sessions.filter(s=>s.entries.some(en=>en.exId==='s_front_squat'));
  is(ss.length,1,'ASSUMPTION BROKEN: front squats were logged in one workout: ');
  const only=Object.assign({},ss[0],{entries:ss[0].entries.filter(en=>en.exId==='s_front_squat')});
  const v=A.volumeOf([only]);
  is(sorted(v.dir),{quads:3},'direct: ');
  is(sorted(v.ind),{adduct:1.5,glutes:1.5},'assisting (3 x 0.5): ');
});
t('the whole export: every leg press, Smith squat and front squat set is half a set of adductors and none of hamstrings',()=>{
  const n=csvSets('Leg Press (Machine)')+csvSets('Squat (Smith Machine)')+csvSets('Front Squat')+csvSets('Squat (Barbell)');
  ok(n>100,'ASSUMPTION BROKEN: only '+n+' squat and leg press work sets in the export');
  const ids=['s_leg_press','s_smith_machine_squat','s_front_squat','s_back_squat'];
  const ss=A.ST.sessions.map(s=>Object.assign({},s,{entries:s.entries.filter(en=>ids.indexOf(en.exId)>=0)}));
  const v=A.volumeOf(ss);
  is(sorted(v.dir),{quads:n},'direct: ');
  is(sorted(v.ind),{adduct:n/2,glutes:n/2},'assisting: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
