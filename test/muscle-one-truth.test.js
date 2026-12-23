/* OVERHUMAN — one truth about what a movement trains, read the same by every module

   What Ivan saw and said, 21 Dec: «якщо тебе працюють hamstrings, а ти
   виконуєш back extension, чи якщо ти виконуєш bench press, а тебе працює
   glutes… це дуже дивно… ти маєш пробігти по всіх можливих сценаріях і
   розуміти, що воно не впливає на те, на що воно не має впливати». And, the
   same day: bench and glutes were one example; generate the scenarios —
   every pattern, every piece of kit, one side and two, assisted and weighted,
   the names that sound alike — and assert them through every path.

   The truth is the catalogue entry (domain/catalog.js, read here straight off
   CAT, never through the functions under test): its target muscles get one
   set per work set, its assisting muscles half a set (IND_SET, S20), every
   other muscle nothing. Each module below is asked what one movement logged
   or planned for three work sets gives each muscle, and its answer must be
   exactly that — for every movement in the catalogue:

     volume and fractional sets  volumeOf (training.js) — the week, stats,
                                 zones and the landmarks all read it
     stats per day               statsDayVol (stats.js)
     the workout's own volume    sessPlanVolume (session-volume.js)
     recovery                    sessMuscles, recentMuscles (week-flow.js)
     soreness                    soreAskedBefore (soreness.js)
     learning MEV/MRV, rest      lrnHits (learn-obs.js)
     the heat map / body map     bodyForWeek, bodyForSets, bodyForEx (ui/body.js),
                                 and the drawn layers of each muscle (body-map.js)
     the mannequin               musIconKey (ui/muscle-icon.js), bplThumb (ui/body-figure.js)
     plan and block builders     plannedDirect, plannedIndirect (meso.js),
                                 dayMuscles (week-flow.js), draftDirect
                                 (draft.js), timeDirect (session-time.js),
                                 directOf (rebuild.js)
     swaps                       swapCandidates, swapNear (swap.js)
     imports                     matchHevy, guessMuscles (data/hevy.js),
                                 matchExercise (data/ex-match.js)
   and then the three other ways a movement exists: folded into another
   (EX_MERGED), the lifter's own (customEx), a built-in the lifter changed
   (exOv).

   Then the anatomy, by hand: what each lift of every pattern trains, written
   from the muscle that moves the joint (EMG where it exists, docs/science/
   sources.md S24), and rules that no catalogue entry may break — no press
   credits the hamstrings, no curl the chest, no lower-body movement targets
   the lats.

   Then Ivan's own export (test/fixtures/real/hevy-ivan-full-anon.csv, 145
   workouts): where "Bench Press (Barbell)" and "Back Extension (Weighted
   Hyperextension)" land and what they credit.

     node test/muscle-one-truth.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const ALL=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]);
/* the whole domain and data layer, and the two drawing files whose muscle logic is pure */
const FILES=ALL.filter(f=>(!/^ui\//.test(f)&&f!=='app.js')||f==='ui/body.js'||f==='ui/muscle-icon.js'||f==='ui/body-figure.js');
function boot(){
  const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
  const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
  const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
    Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__x;
}
const A=boot();

let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const J=x=>JSON.stringify(x);
const sorted=o=>{const r={};Object.keys(o).filter(k=>o[k]).sort().forEach(k=>r[k]=o[k]);return r};
const keys=o=>Object.keys(o).filter(k=>o[k]).sort();
function noBad(bad,what){if(bad.length)throw new Error(bad.length+' '+what+':\n    '+bad.slice(0,25).join('\n    ')+(bad.length>25?'\n    …':''))}

/* ---------- the truth, read off CAT itself ---------- */
const N=3;                                 // work sets logged or planned
const IND=0.5;                             // half a set for an assisting muscle (S20), written here, not read from IND_SET
const CATROW={}; A.CAT.forEach(e=>{CATROW[e.id]=e});
const truth=e=>{
  const dir={},ind={};
  e.pri.forEach(k=>dir[k]=(dir[k]||0)+N);
  (e.sec||[]).forEach(k=>{if(e.pri.indexOf(k)<0)ind[k]=(ind[k]||0)+N*IND});
  return{dir:sorted(dir),ind:sorted(ind)};
};
const MOVES=A.CAT.filter(e=>e.pri.length&&A.exCountsVolume(e));
const TODAY=A.today();
function setsFor(e){
  const tk=A.exTrack(e);
  const one=tk==='time'?{sec:40,done:true}:tk==='reps'?{reps:12,done:true}:{w:20,reps:10,done:true};
  return Array.from({length:N},()=>Object.assign({},one));
}
function logOne(e,o){
  const now=Date.now();
  const s={id:'t_'+e.id,date:TODAY,ended:now-3600e3,entries:[{exId:e.id,sets:setsFor(e)}]};
  A.ST.sessions=[s];
  return Object.assign(s,o||{});
}
const meso=e=>({id:'m_'+e.id,weeks:4,days:[{name:'A',slots:[{exId:e.id,ws:[N,N,N,N],sets:N}]}]});

t('the catalogue is whole: every muscle key is a muscle, none is both target and helper, none twice',()=>{
  const bad=[];
  A.CAT.forEach(e=>{
    e.pri.concat(e.sec||[]).forEach(k=>{if(!A.MUS[k])bad.push(e.id+' names '+k+', which is no muscle')});
    (e.sec||[]).forEach(k=>{if(e.pri.indexOf(k)>=0)bad.push(e.id+': '+k+' is target and helper')});
    const all=e.pri.concat(e.sec||[]);if(all.some((k,i)=>all.indexOf(k)!==i))bad.push(e.id+' names a muscle twice');
    if(!A.exCountsVolume(e)&&all.length)bad.push(e.id+' counts no volume but names muscles');
  });
  noBad(bad,'entries');
});

/* ---------- every module reads the catalogue ---------- */
const PATHS={};
function path_(name,fn){PATHS[name]=fn}
path_('volume (volumeOf)',e=>{const s=logOne(e),v=A.volumeOf([s]),w=truth(e);
  return J(sorted(v.dir))===J(w.dir)&&J(sorted(v.ind))===J(w.ind)?'':'dir '+J(sorted(v.dir))+' ind '+J(sorted(v.ind))+', catalogue '+J(w)});
path_('stats per day (statsDayVol)',e=>{logOne(e);const v=A.statsDayVol(TODAY),w=truth(e);
  return J(sorted(v.dir))===J(w.dir)&&J(sorted(v.ind))===J(w.ind)?'':'dir '+J(sorted(v.dir))+' ind '+J(sorted(v.ind))});
path_('this workout (sessPlanVolume)',e=>{const s=logOne(e),v=A.sessPlanVolume(s),w=truth(e),d={},i={};
  Object.keys(v).forEach(k=>{if(v[k].done)d[k]=v[k].done;if(v[k].idone)i[k]=v[k].idone});
  return J(sorted(d))===J(w.dir)&&J(sorted(i))===J(w.ind)?'':'done '+J(sorted(d))+' helper '+J(sorted(i))});
path_('recovery (sessMuscles)',e=>{const s=logOne(e),got=keys(A.sessMuscles(s));return J(got)===J(e.pri.slice().sort())?'':J(got)});
path_('recovery now (recentMuscles)',e=>{logOne(e);const got=keys(A.recentMuscles(Date.now()));return J(got)===J(e.pri.slice().sort())?'':J(got)});
path_('soreness (soreAskedBefore)',e=>{logOne(e);const got=Object.keys(A.MUS).filter(k=>A.soreAskedBefore(k)).sort();return J(got)===J(e.pri.slice().sort())?'':J(got)});
path_('learning (lrnHits)',e=>{const s=logOne(e),got=Object.keys(A.MUS).filter(k=>A.lrnHits(s.entries[0],k)).sort();return J(got)===J(e.pri.slice().sort())?'':J(got)});
path_('heat map week (bodyForWeek)',e=>{const s=logOne(e),v=A.volumeOf([s]),w=A.bodyForWeek(v.dir,v.ind),bad=[];
  const drawn=A.bodyDrawn();
  Object.keys(w).forEach(k=>{if(e.pri.indexOf(k)<0&&(e.sec||[]).indexOf(k)<0)bad.push(k+' lit')});
  e.pri.forEach(k=>{if(drawn.indexOf(k)>=0&&!(w[k]&&w[k]!=='sec'))bad.push(k+' (target) drawn '+w[k])});
  (e.sec||[]).forEach(k=>{if(drawn.indexOf(k)>=0&&w[k]!=='sec')bad.push(k+' (helper) drawn '+w[k])});
  return bad.join(', ')});
path_('heat map session (bodyForSets)',e=>{const s=logOne(e),w=A.bodyForSets(s.entries),want={};
  (e.sec||[]).forEach(k=>want[k]=0.1);e.pri.forEach(k=>want[k]=1);return J(sorted(w))===J(sorted(want))?'':J(sorted(w))});
path_('body map of a movement (bodyForEx)',e=>{const w=A.bodyForEx(A.exById(e.id)),want={};
  (e.sec||[]).forEach(k=>want[k]=0.1);e.pri.forEach(k=>want[k]=1);return J(sorted(w))===J(sorted(want))?'':J(sorted(w))});
/* The tile's layers by name: '-m' the target, '-s' assisting. A muscle with no piece in the tile's framing is on the
   side of the body not drawn, or outside it. */
path_('mannequin (musIconKey, bplThumb)',e=>{const x=A.exById(e.id),k=A.musIconKey(x),T=A.BPL_TILE,fr=T.f[k];
  const names={};Object.keys(T.i).forEach(n=>{names[T.i[n]]=n});
  const got=/background-position:([^;]+)/.exec(A.bplThumb(x))[1].split(',').map(q=>{const [a,b]=q.split(' ').map(parseFloat);return names[Math.round(b/100*(T.rows-1))*T.cols+Math.round(a/100*(T.cols-1))]}).sort();
  const want=[fr+' base'].concat(e.pri.map(m=>fr+' '+m+'-m'),(e.sec||[]).filter(m=>e.pri.indexOf(m)<0).map(m=>fr+' '+m+'-s')).filter(n=>T.i[n]!==undefined).sort();
  const bad=[];
  if(e.pri.indexOf(k)<0)bad.push('frames '+k);
  if(T.i[fr+' '+k+'-m']===undefined)bad.push('its target has no piece');
  if(J(got)!==J(want))bad.push('lit '+J(got)+' want '+J(want));
  return bad.join(', ')});
path_('block plan (plannedDirect, plannedIndirect)',e=>{A.ST.sessions=[];const m=meso(e),w=truth(e);
  const d=sorted(A.plannedDirect(m,1)),i=sorted(A.plannedIndirect(m,1));return J(d)===J(w.dir)&&J(i)===J(w.ind)?'':'dir '+J(d)+' ind '+J(i)});
path_('plan day (dayMuscles)',e=>{const got=A.dayMuscles(meso(e),0).slice().sort();return J(got)===J(e.pri.slice().sort())?'':J(got)});
path_('draft (draftDirect)',e=>{const got=sorted(A.draftDirect(meso(e).days));return J(got)===J(truth(e).dir)?'':J(got)});
path_('session length (timeDirect)',e=>{const got=sorted(A.timeDirect(meso(e).days));return J(got)===J(truth(e).dir)?'':J(got)});
path_('rebuild (directOf)',e=>{const got=sorted(A.directOf(meso(e).days)),want={};e.pri.forEach(k=>{k=A.musZone(k);want[k]=(want[k]||0)+N});
  return J(got)===J(sorted(want))?'':J(got)});
path_('swap (swapCandidates, swapNear)',e=>{A.ST.sessions=[];const main=e.pri[0],bad=[];
  A.swapCandidates(e.id).concat(A.swapNear(e.id)).forEach(c=>{const x=A.exById(c.id);if(x.pri.indexOf(main)<0)bad.push(c.id+' targets '+x.pri.join(','))});
  return bad.join(', ')});
path_('import by name (matchHevy, matchExercise)',e=>{const bad=[];
  const h=A.matchHevy(e.name);if(!h||h.ex.id!==e.id)bad.push('Hevy title lands on '+(h&&h.ex.id));
  const m=A.matchExercise(e.name);if(m.status!=='exact'||J(m.ex.pri)!==J(e.pri)||J(m.ex.sec)!==J(e.sec))bad.push('import lands on '+(m.ex&&m.ex.id));
  const g=A.guessMuscles(e.name+' (Kettlebell)');if(J(g.pri)!==J(e.pri)||J(g.sec)!==J(e.sec))bad.push('own '+e.name+' (Kettlebell) guessed '+J(g));
  return bad.join(', ')});

/* Divergences found here whose answer is the catalogue ticket's, not this
   test's. Settled 21 Dec: "Kroc Row" imports as the Kroc row, its own entry
   (the synonym in data/ex-match.js points there; folding it into the one-arm
   row would remove an entry, which is Ivan's to allow). The list may only
   get shorter. */
const PATH_PENDING={};
Object.keys(PATHS).forEach(name=>{
  t('every catalogue movement, '+name+', credits exactly its catalogue muscles',()=>{
    const bad=[];
    MOVES.forEach(e=>{let r;try{r=PATHS[name](e)}catch(x){r='threw '+x.message}
      const pend=PATH_PENDING[e.id+'|'+name];
      if(pend&&!r)bad.push(e.id+' is fixed: take it out of PATH_PENDING');
      if(r&&!pend)bad.push(e.id+' ('+e.pri.join(',')+' / '+(e.sec||[]).join(',')+'): '+r)});
    noBad(bad,'movements');
  });
});
A.ST.sessions=[];

/* ---------- the body map draws a muscle only where it is ----------
   Each muscle's layers are named for that muscle. Two stand-ins are drawn on
   purpose until the figure has a shape of their own (domain/body-map.js):
   the side delts light the front and rear delt shapes, the abductors (the
   gluteus medius and minimus) the glute shape. Nothing else may share. */
t('a muscle on the body map lights only its own layers',()=>{
  const SHARED={sdelt:['delt-front','delt-rear'],abduct:['glutes'],neckflex:['neck']};
  const own={};Object.keys(A.BODY_LAYERS).forEach(k=>A.BODY_LAYERS[k].forEach(l=>{(own[l]=own[l]||[]).push(k)}));
  const bad=[];
  Object.keys(own).forEach(l=>{const ks=own[l];if(ks.length<2)return;
    const owner=ks.filter(k=>!(SHARED[k]&&SHARED[k].indexOf(l)>=0));
    if(owner.length!==1)bad.push(l+' lit by '+ks.join(','))});
  /* the hamstrings' layers are the back of the thigh, the erectors' the lower back */
  if(A.BODY_LAYERS.erectors.some(l=>/femoris|semi|ham/.test(l)))bad.push('erectors draw on the thigh');
  if(A.BODY_LAYERS.glutes.some(l=>/chest|pector/.test(l)))bad.push('glutes draw on the chest');
  noBad(bad,'layers');
});

/* ---------- folded, own, changed ---------- */
t('a movement folded into another (EX_MERGED) credits the kept one\'s catalogue muscles everywhere',()=>{
  const bad=[];
  Object.keys(A.EX_MERGED).forEach(old=>{
    const kept=CATROW[A.EX_MERGED[old]];if(!kept){bad.push(old+' → no catalogue entry');return}
    const s={id:'m',date:TODAY,ended:Date.now()-3600e3,entries:[{exId:old,sets:setsFor(kept)}]};A.ST.sessions=[s];
    const v=A.volumeOf([s]),w=truth(kept);
    if(J(sorted(v.dir))!==J(w.dir)||J(sorted(v.ind))!==J(w.ind))bad.push(old+' volume '+J(v));
    if(J(keys(A.sessMuscles(s)))!==J(kept.pri.slice().sort()))bad.push(old+' recovery');
    if(J(sorted(A.bodyForSets(s.entries)))!==J(sorted(A.bodyForEx(kept))))bad.push(old+' body map');
    const from=A.EX_MERGED_FROM.find(g=>g.id===old), h=from&&A.matchHevy(from.name);
    if(!h||h.ex.id!==kept.id)bad.push(old+' by its old name lands on '+(h&&h.ex.id));
  });
  A.ST.sessions=[];
  noBad(bad,'folded movements');
});
t('the lifter\'s own movement credits exactly what the lifter gave it, in every module',()=>{
  A.ST.customEx=[];
  const r=A.addCustomEx({name:'Landmine Hack Squat',pri:['quads'],sec:['glutes'],eq:'barbell',t:'compound',track:'wr'});
  if(r.err)throw new Error(r.err);
  const e=r.ex, s={id:'c',date:TODAY,ended:Date.now()-3600e3,entries:[{exId:e.id,sets:setsFor(e)}]};A.ST.sessions=[s];
  const v=A.volumeOf([s]);
  if(J(sorted(v.dir))!==J({quads:3})||J(sorted(v.ind))!==J({glutes:1.5}))throw new Error('volume '+J(v));
  if(J(keys(A.sessMuscles(s)))!==J(['quads']))throw new Error('recovery '+J(A.sessMuscles(s)));
  if(J(sorted(A.bodyForSets(s.entries)))!==J({glutes:0.1,quads:1}))throw new Error('body map');
  if(J(sorted(A.plannedIndirect(meso(e),1)))!==J({glutes:1.5}))throw new Error('plan');
  A.ST.sessions=[];A.ST.customEx=[];
});
t('a built-in the lifter changed (exOv) is changed the same in every module, and reset brings the catalogue back',()=>{
  /* the lifter says their bench is chest and triceps only: every module follows the person's word, no module keeps the old one */
  A.ST.exOv={};
  const r=A.exOvEdit('s_bench_press',{name:'Bench Press',pri:['chest'],sec:['triceps'],eq:'barbell',t:'compound',track:'wr'});
  if(r.err)throw new Error(r.err);
  const e=A.exById('s_bench_press'), s={id:'o',date:TODAY,ended:Date.now()-3600e3,entries:[{exId:e.id,sets:setsFor(e)}]};A.ST.sessions=[s];
  const v=A.volumeOf([s]);
  if(J(sorted(v.ind))!==J({triceps:1.5}))throw new Error('volume '+J(v.ind));
  if(J(sorted(A.bodyForEx(e)))!==J({chest:1,triceps:0.1}))throw new Error('body map '+J(A.bodyForEx(e)));
  if(J(sorted(A.plannedIndirect(meso(e),1)))!==J({triceps:1.5}))throw new Error('plan');
  A.exOvReset('s_bench_press');
  const back=A.volumeOf([s]);
  if(J(sorted(back.ind))!==J({fdelt:1.5,triceps:1.5}))throw new Error('after reset '+J(back.ind));
  A.ST.sessions=[];A.ST.exOv={};
});

/* ---------- the anatomy, by hand ----------
   Per pattern, the muscle that moves the joint is the target; the ones that
   help or hold are assisting (docs/science/sources.md S24, the catalogue audit
   of 14 Dec, and the volume review S20). `has` names helpers that must be
   there, `never` muscles that must get nothing. Written here, not read off
   the catalogue: a wrong entry fails. */
const LEGS=['quads','hams','glutes','calves','adduct','abduct','tibialis'];
const ANAT=[
  /* horizontal press: pecs move the arm across, triceps straighten the elbow, front delts help */
  ['s_bench_press',          ['chest'],            ['triceps','fdelt'],  LEGS.concat(['erectors','back','biceps'])],
  ['s_dumbbell_bench_press', ['chest'],            ['triceps','fdelt'],  LEGS.concat(['erectors','back'])],
  ['s_incline_barbell_press',['chest'],            ['fdelt','triceps'],  LEGS.concat(['erectors','back'])],
  ['s_decline_bench_press',  ['chest'],            ['triceps'],          LEGS.concat(['erectors','back'])],
  ['s_close_grip_bench_press',['triceps','chest'], ['fdelt'],            LEGS.concat(['back'])],
  ['s_machine_chest_press',  ['chest'],            ['triceps'],          LEGS.concat(['back'])],
  ['s_push_up',              ['chest'],            ['triceps','fdelt'],  LEGS.concat(['back'])],
  /* dips: chest and triceps together; the bench dip is triceps */
  ['s_dip',                  ['chest','triceps'],  ['fdelt'],            LEGS.concat(['back'])],
  ['s_bench_dip',            ['triceps'],          [],                   LEGS.concat(['back'])],
  /* flies: the pecs alone move the arm */
  ['s_cable_fly',            ['chest'],            [],                   LEGS.concat(['triceps','back'])],
  ['s_pec_deck',             ['chest'],            [],                   LEGS.concat(['triceps','back'])],
  ['s_dumbbell_fly',         ['chest'],            [],                   LEGS.concat(['triceps','back'])],
  /* vertical press */
  ['s_overhead_press',       ['fdelt'],            ['triceps'],          LEGS.concat(['chest','back'])],
  ['s_machine_shoulder_press',['fdelt'],           ['triceps'],          LEGS.concat(['back'])],
  ['s_arnold_press',         ['fdelt'],            ['triceps'],          LEGS],
  /* raises */
  ['s_lateral_raise',        ['sdelt'],            [],                   LEGS.concat(['back','chest','biceps'])],
  ['s_cable_lateral_raise',  ['sdelt'],            [],                   LEGS.concat(['back','chest'])],
  ['s_front_raise',          ['fdelt'],            [],                   LEGS.concat(['back'])],
  ['s_barbell_upright_row',  ['sdelt'],            ['traps'],            LEGS.concat(['back','chest'])],
  /* rear delt work, not the lats */
  ['s_rear_delt_fly',        ['rdelt'],            [],                   LEGS.concat(['chest','back'])],
  ['s_reverse_pec_deck',     ['rdelt'],            [],                   LEGS.concat(['chest','back'])],
  ['s_face_pull',            ['rdelt'],            ['traps'],            LEGS.concat(['chest','back'])],
  ['s_band_pull_apart',      ['rdelt'],            [],                   LEGS.concat(['chest'])],
  /* horizontal pull: lats and mid back, rear delts, biceps, traps */
  ['s_barbell_row',          ['back'],             ['rdelt','biceps','traps'], LEGS.concat(['chest','triceps'])],
  ['s_seated_cable_row',     ['back'],             ['rdelt','biceps','traps'], LEGS.concat(['chest','triceps'])],
  ['s_single_arm_dumbbell_row',['back'],           ['biceps'],           LEGS.concat(['chest'])],
  ['s_t_bar_row',            ['back'],             ['biceps'],           LEGS.concat(['chest'])],
  /* vertical pull: the lats; a pulldown is not a row and not a leg day */
  ['s_lat_pulldown',         ['back'],             ['biceps'],           LEGS.concat(['chest','triceps','erectors'])],
  ['s_single_arm_lat_pulldown',['back'],           ['biceps'],           LEGS.concat(['chest'])],
  ['s_pull_up',              ['back'],             ['biceps'],           LEGS.concat(['chest','triceps'])],
  ['s_weighted_pull_up',     ['back'],             ['biceps'],           LEGS.concat(['chest'])],
  ['s_assisted_pull_up',     ['back'],             ['biceps'],           LEGS.concat(['chest'])],
  ['s_chin_up',              ['back'],             ['biceps'],           LEGS.concat(['chest'])],
  ['s_straight_arm_pulldown',['back'],             [],                   LEGS.concat(['biceps'])],
  /* pullover: the lats extend the shoulder, the long head of the triceps and the pecs help */
  ['s_dumbbell_pullover',    ['back'],             ['chest'],            LEGS],
  /* shrug: upper traps lift the shoulder girdle */
  ['s_barbell_shrug',        ['traps'],            [],                   LEGS.concat(['chest','back','biceps'])],
  ['s_dumbbell_shrug',       ['traps'],            [],                   LEGS.concat(['chest','back'])],
  /* squats: the knee extends against the most load; glutes and adductors help; front or back squat, same targets */
  ['s_back_squat',           ['quads'],            ['glutes'],           ['chest','back','biceps','triceps','fdelt']],
  ['s_front_squat',          ['quads'],            ['glutes'],           ['chest','back','biceps','triceps']],
  ['s_hack_squat',           ['quads'],            ['glutes'],           ['chest','back','biceps']],
  ['s_leg_press',            ['quads'],            ['glutes'],           ['chest','back','biceps','erectors']],
  ['s_single_leg_press',     ['quads'],            ['glutes'],           ['chest','back']],
  ['s_goblet_squat',         ['quads'],            ['glutes'],           ['chest','back']],
  /* lunges and step-ups */
  ['s_bulgarian_split_squat',['quads'],            ['glutes'],           ['chest','back','biceps']],
  ['s_walking_lunge',        ['quads'],            ['glutes'],           ['chest','back']],
  ['s_dumbbell_step_up',     ['quads'],            ['glutes'],           ['chest','back']],
  ['s_leg_extension',        ['quads'],            [],                   ['hams','glutes','chest','back','calves']],
  /* hinges: the hamstrings and glutes extend the hip, the erectors hold the back */
  ['s_romanian_deadlift',    ['hams'],             ['glutes','erectors'],['chest','back','biceps','triceps','quads']],
  ['s_stiff_leg_deadlift',   ['hams'],             ['glutes','erectors'],['chest','biceps','triceps']],
  ['s_single_leg_romanian_deadlift',['hams'],      ['glutes'],           ['chest','biceps','triceps']],
  ['s_deadlift',             ['hams'],             ['glutes','erectors','quads'], ['chest','biceps','triceps','fdelt']],
  ['s_sumo_deadlift',        ['hams'],             ['glutes','quads'],   ['chest','biceps','triceps']],
  ['s_good_morning',         ['hams'],             ['erectors','glutes'],['chest','biceps','triceps','quads']],
  /* the back extension: the erectors are the target, glutes and hamstrings
     assist — Ivan's fixed point (21 Dec) */
  ['s_back_extension',       ['erectors'],         ['glutes','hams'],    ['chest','back','biceps','triceps','quads']],
  ['s_weighted_back_extension',['erectors'],       ['glutes','hams'],    ['chest','back','biceps','triceps','quads']],
  ['s_reverse_hyperextension',['glutes'],          ['hams'],             ['chest','back','quads']],
  /* hip thrust and glute bridge: the glutes, the hamstrings help */
  ['s_hip_thrust',           ['glutes'],           ['hams'],             ['chest','back','erectors','biceps','triceps']],
  ['s_glute_bridge',         ['glutes'],           ['hams'],             ['chest','back']],
  ['s_barbell_glute_bridge', ['glutes'],           ['hams'],             ['chest','back']],
  ['s_kettlebell_swing',     ['glutes'],           ['hams'],             ['chest','biceps','triceps']],
  /* knee flexion */
  ['s_seated_leg_curl',      ['hams'],             [],                   ['quads','glutes','biceps','back','erectors']],
  ['s_lying_leg_curl',       ['hams'],             [],                   ['quads','biceps','back']],
  ['s_nordic_curl',          ['hams'],             [],                   ['quads','biceps','back']],
  ['s_glute_ham_raise',      ['hams'],             ['glutes'],           ['quads','biceps','back']],
  /* hip abduction and adduction */
  ['s_hip_abduction_machine',['abduct'],           [],                   ['adduct','quads','hams','back','chest']],
  ['s_hip_adduction_machine',['adduct'],           [],                   ['abduct','glutes','hams','back','chest']],
  /* calves: the ankle, nothing above the knee */
  ['s_standing_calf_raise',  ['calves'],           [],                   ['quads','hams','glutes','back','chest']],
  ['s_seated_calf_raise',    ['calves'],           [],                   ['quads','hams','glutes','back','chest']],
  /* curls: the elbow flexors; never the chest, never a leg */
  ['s_barbell_curl',         ['biceps'],           [],                   LEGS.concat(['chest','back','triceps','fdelt'])],
  ['s_dumbbell_curl',        ['biceps'],           [],                   LEGS.concat(['chest','back','triceps'])],
  ['s_hammer_curl',          ['biceps'],           ['forearm'],          LEGS.concat(['chest','back','triceps'])],
  ['s_preacher_curl',        ['biceps'],           [],                   LEGS.concat(['chest','back'])],
  ['s_reverse_curl',         ['forearm'],          ['biceps'],           LEGS.concat(['chest','back'])],
  ['s_wrist_curl',           ['forearm'],          [],                   LEGS.concat(['chest','back','biceps'])],
  /* triceps isolation: the elbow extends */
  ['s_triceps_pushdown',     ['triceps'],          [],                   LEGS.concat(['chest','back','biceps'])],
  ['s_skull_crusher',        ['triceps'],          [],                   LEGS.concat(['chest','back','biceps'])],
  ['s_overhead_cable_extension',['triceps'],       [],                   LEGS.concat(['chest','back','biceps'])],
  /* core */
  ['s_cable_crunch',         ['abs'],              [],                   LEGS.concat(['chest','back','triceps'])],
  ['s_hanging_leg_raise',    ['abs'],              [],                   ['chest','quads','hams','glutes']],
  ['s_plank',                ['abs'],              [],                   ['chest','back','quads','hams']],
  /* carry: the grip holds the load, the traps and trunk keep it up */
  ['s_farmers_walk',         ['forearm'],          ['traps'],            ['chest','back','hams','biceps']]
];
t('each movement of every pattern trains what its anatomy says (hand-written, '+ANAT.length+' movements)',()=>{
  const bad=[];
  ANAT.forEach(([id,pri,has,never])=>{
    const e=CATROW[id];if(!e){bad.push(id+' is not in the catalogue');return}
    if(J(e.pri.slice().sort())!==J(pri.slice().sort()))bad.push(e.name+': target '+e.pri.join(',')+', anatomy says '+pri.join(','));
    has.forEach(k=>{if(e.sec.indexOf(k)<0&&e.pri.indexOf(k)<0)bad.push(e.name+': '+k+' is missing as a helper')});
    never.forEach(k=>{if(e.pri.concat(e.sec).indexOf(k)>=0)bad.push(e.name+' credits '+k)});
  });
  noBad(bad,'movements against anatomy');
});

/* ---------- rules no catalogue entry may break ----------
   Each by the movement's name, over the whole catalogue. A name a rule
   reads wrongly is left out by name in the rule, with the reason. */
const nm=e=>e.name.toLowerCase();
const credits=(e,ks,priOnly)=>(priOnly?e.pri:e.pri.concat(e.sec||[])).filter(k=>ks.indexOf(k)>=0);
const RULES=[
  ['no press, push-up, dip or fly credits a leg muscle or the lower back',
    e=>/\b(bench press|chest press|floor press|push ?-?ups?|dips?|squeeze press|svend press|pec deck|fly|flye|crossover|shoulder press|overhead press|military press|arnold press|z press)\b/.test(nm(e))&&!/burpee|reverse|rear|walk|squat|lunge|pike|thruster|push press|step ?-?up/.test(nm(e)),   // the crossover step up is a leg movement
    e=>credits(e,LEGS.concat(['erectors']))],
  ['no curl of the arm credits a leg, the chest or the back',
    e=>/\bcurl\b/.test(nm(e))&&!/leg curl|ham|nordic|neck|wrist|glute|sissy|jefferson|curl up/.test(nm(e)),   // McGill's curl up is a crunch
    e=>credits(e,LEGS.concat(['chest','back','erectors','abs']))],
  ['no press, curl, raise, fly, row or pulldown credits the hamstrings',
    e=>/\b(press|curl|raise|fly|pushdown|row|pulldown)\b/.test(nm(e))&&!/leg|ham|nordic|hip|glute|calf|good morning|push press|thruster|deadlift|swing|knee|back extension|toe|reverse hyper|jefferson/.test(nm(e)),
    e=>credits(e,['hams'])],
  ['no lower-body movement targets the lats, chest or arms',
    e=>/\b(squat|lunge|leg press|leg extension|leg curl|calf|hip thrust|glute bridge|abduction|adduction|step ?-?up|deadlift)\b/.test(nm(e))&&!/row|and press|high pull/.test(nm(e)),
    e=>credits(e,['back','chest','biceps','triceps'],true)],
  ['no squat or leg press credits the chest, lats or arms at all',
    e=>/\b(squat|leg press|hack squat)\b/.test(nm(e))&&!/row|press$|and press|thruster|overhead|burpee/.test(nm(e)),
    e=>credits(e,['chest','back','biceps'])],
  ['a row or pulldown never credits the chest or a leg',
    e=>/\brows?\b|pulldown|pull ?-?ups?\b|chin ?-?ups?\b/.test(nm(e))&&!/upright|squat row|rowing|renegade|muscle up|burpee|deadlift to row/.test(nm(e)),   // a deadlift to row hinges on the legs first
    e=>credits(e,LEGS.concat(['chest']))],
  ['a lateral raise targets the side delts and nothing of the back or chest',
    e=>/lateral raise/.test(nm(e))&&!/leg|hip/.test(nm(e)),
    e=>e.pri.join()!=='sdelt'?['target '+e.pri.join(',')]:credits(e,LEGS.concat(['back','chest']))],
  ['a rear delt fly or face pull targets the rear delts, never the chest',
    e=>/rear delt fly|reverse fly|reverse pec|face pull/.test(nm(e)),
    e=>e.pri.indexOf('rdelt')<0?['target '+e.pri.join(',')]:credits(e,LEGS.concat(['chest']))],
  ['a calf raise trains the calves and nothing above the knee',
    e=>/calf raise|calf press/.test(nm(e)),
    e=>e.pri.join()!=='calves'?['target '+e.pri.join(',')]:credits(e,['quads','hams','glutes','chest','back'])],
  ['a leg curl targets the hamstrings and nothing of the upper body',
    e=>/leg curl|nordic (ham|curl)|glute ham raise/.test(nm(e))&&!/reverse nordic/.test(nm(e)),
    e=>e.pri.join()!=='hams'?['target '+e.pri.join(',')]:credits(e,['chest','back','biceps','triceps','quads'])],
  ['a leg extension targets the quads alone',
    e=>/leg extension/.test(nm(e)),
    e=>e.pri.join()!=='quads'?['target '+e.pri.join(',')]:credits(e,['hams','glutes','chest','back'])],
  ['a shrug targets the traps and no leg',
    e=>/shrug/.test(nm(e))&&!/jump/.test(nm(e)),
    e=>e.pri.join()!=='traps'?['target '+e.pri.join(',')]:credits(e,LEGS.concat(['chest']))],
  ['a hip thrust or glute bridge targets the glutes and no upper body',
    e=>/hip thrust|glute bridge/.test(nm(e)),
    e=>e.pri.join()!=='glutes'?['target '+e.pri.join(',')]:credits(e,['chest','back','biceps','triceps'])],
  ['a back extension targets the lower back with the glutes and hamstrings assisting',
    /* not the lumbar extension machine: the hips are strapped, the spine alone extends (volume review PR 1, Ivan 14 Dec) */
    e=>/back extension|hyperextension/.test(nm(e))&&!/reverse|back extension machine/.test(nm(e)),
    e=>e.pri.join()!=='erectors'?['target '+e.pri.join(',')]:['glutes','hams'].filter(k=>e.sec.indexOf(k)<0).map(k=>'no '+k).concat(credits(e,['chest','biceps','triceps','quads']))],
  ['triceps isolation targets the triceps and nothing of the legs or biceps',
    e=>/pushdown|pressdown|skull ?crusher|triceps extension|tricep extension|triceps kickback|french press/.test(nm(e)),
    e=>e.pri.join()!=='triceps'?['target '+e.pri.join(',')]:credits(e,LEGS.concat(['back','biceps']))],
  ['wrist work targets the forearms',
    e=>/wrist/.test(nm(e)),
    e=>e.pri.join()!=='forearm'?['target '+e.pri.join(',')]:[]],
  ['neck work targets the neck',
    e=>/\bneck\b/.test(nm(e)),
    e=>e.pri.every(k=>k==='neck'||k==='neckflex')?[]:['target '+e.pri.join(',')]]
];
/* Catalogue entries a rule found that the catalogue ticket of 21 Dec puts
   right (catalogue values are that ticket's, not this test's). The list may
   only get shorter: an entry fixed and still listed fails, so it is taken out. */
const CAT_PENDING={};
t('no catalogue movement breaks an anatomy rule ('+RULES.length+' rules over the whole catalogue)',()=>{
  const bad=[], seen={};
  A.CAT.forEach(e=>RULES.forEach(([rn,m,c])=>{if(!m(e))return;const r=c(e);if(!r.length)return;
    const key=e.id+'|'+rn;seen[key]=1;
    if(!CAT_PENDING[key])bad.push(e.name+' ('+e.pri.join(',')+' / '+e.sec.join(',')+'): '+rn+' — '+r.join(', '))}));
  Object.keys(CAT_PENDING).forEach(k=>{if(!seen[k])bad.push(k.split('|')[0]+' is fixed: take it out of CAT_PENDING')});
  noBad(bad,'rule breaks');
});

/* ---------- names that sound alike ---------- */
t('movements whose names sound alike stay apart: each lands on its own entry with its own target',()=>{
  const PAIRS=[
    ['Lat Pulldown (Cable)','back','s_lat_pulldown'],['Seated Cable Row - V Grip (Cable)','back','s_seated_cable_row'],
    ['Rear Delt Reverse Fly (Dumbbell)','rdelt','s_rear_delt_fly'],['Bent Over Row (Barbell)','back','s_barbell_row'],
    ['Romanian Deadlift (Barbell)','hams','s_romanian_deadlift'],['Deadlift (Barbell)','hams','s_deadlift'],
    ['Hip Thrust (Barbell)','glutes','s_hip_thrust'],['Glute Bridge','glutes','s_glute_bridge'],
    ['Front Squat','quads','s_front_squat'],['Squat (Barbell)','quads','s_back_squat'],
    ['Incline Bench Press (Barbell)','chest','s_incline_barbell_press'],['Decline Bench Press (Barbell)','chest','s_decline_bench_press'],
    ['Bench Press - Close Grip (Barbell)','triceps','s_close_grip_bench_press'],['Chest Dip','chest','s_dip'],['Bench Dip','triceps','s_bench_dip'],
    ['Pullover (Dumbbell)','back','s_dumbbell_pullover'],['Face Pull','rdelt','s_face_pull'],['Shrug (Barbell)','traps','s_barbell_shrug'],
    ['Good Morning (Barbell)','hams','s_good_morning'],['Back Extension (Weighted Hyperextension)','erectors','s_weighted_back_extension'],
    ['Reverse Hyperextension','glutes','s_reverse_hyperextension'],['Hammer Curl (Dumbbell)','biceps','s_hammer_curl'],
    ['Lateral Raise (Dumbbell)','sdelt','s_lateral_raise'],['Upright Row (Barbell)','sdelt','s_barbell_upright_row'],
    ['Leg Press Calf Raise','calves','s_leg_press_calf_raise']];
  const bad=[];
  PAIRS.forEach(([title,mus,id])=>{
    const m=A.matchExercise(title), ex=m.status==='exact'?m.ex:null;
    if(!ex||ex.id!==id)bad.push(title+' lands on '+(ex?ex.id:m.status)+', not '+id);
    else if(ex.pri.indexOf(mus)<0)bad.push(title+' targets '+ex.pri.join(','));
  });
  noBad(bad,'titles');
});

/* ---------- a title the catalogue does not hold ----------
   An imported title with no catalogue entry becomes the lifter's own
   movement, and what it trains is read off its catalogue family; the words
   decide only when there is no family. Before 21 Dec a keyword table decided
   alone and read "hammer" as "ham", "reverse fly" and "chest supported row"
   as chest, a calf raise on the leg press as quads, "lat raise" and "upright
   row" as the lats, "bench dip" and "close grip bench" as chest, "wrist curl"
   and "reverse curl" as biceps, a reverse hyper as the lower back. */
t('an imported title the catalogue does not hold trains what its family trains',()=>{
  const C=[
    ['Hammer Curl (Kettlebell)',['biceps'],['forearm']],['Cross Body Hammer Curl (Band)',['biceps'],['forearm']],
    ['Reverse Fly (Kettlebell)',['rdelt'],[]],['Rear Delt Fly (Band)',['rdelt'],['traps']],
    ['Chest Supported T Bar Row',['back'],null],['Chest Supported Row (Machine)',['back'],null],
    ['Leg Press Calf Raise (Single Leg)',['calves'],[]],['Hack Squat Calf Raise',['calves'],[]],
    ['Lat Raise (Kettlebell)',['sdelt'],[]],['Upright Row (Kettlebell)',['sdelt'],null],
    ['Bench Dip (Weighted)',['triceps'],null],['Close Grip Bench Press (Smith)',['triceps','chest'],null],
    ['Reverse Hyperextension (Machine)',['glutes'],null],['Back Extension (Band)',['erectors'],['glutes','hams']],
    ['Wrist Curl (Band)',['forearm'],[]],['Reverse Curl (Band)',['forearm'],null],
    ['Bench Press (Kettlebell)',['chest'],['triceps','fdelt']],['Hammer Strength Row',['back'],null],
    ['Arnold Press (Kettlebell)',['fdelt'],null],['Donkey Kick (Band)',['glutes'],null],['Y Raise (Band)',['traps'],null]];
  const bad=[];
  C.forEach(([n,pri,sec])=>{const g=A.guessMuscles(n);
    if(J(g.pri)!==J(pri))bad.push(n+' → '+J(g.pri)+', want '+J(pri));
    else if(sec&&J(g.sec.slice().sort())!==J(sec.slice().sort()))bad.push(n+' helpers '+J(g.sec)+', want '+J(sec));
    if(LEGS.some(k=>g.pri.concat(g.sec).indexOf(k)>=0)&&!/calf|hyper|extension|kick/i.test(n))bad.push(n+' credits a leg: '+J(g))});
  noBad(bad,'titles');
  /* and the importer makes the movement with exactly those muscles */
  A.ST.customEx=[];A.ST.sessions=[];
  const made=[];const r=A.resolveExercise('Hammer Curl (Kettlebell)',made);
  const e=A.exById(r.exId);
  if(!e||!e.custom||J(e.pri)!==J(['biceps'])||J(e.sec)!==J(['forearm']))throw new Error('made '+J(e));
  A.ST.customEx=[];
});

/* ---------- Ivan's real export ---------- */
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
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
t('Ivan\'s 145 real workouts: every title lands on a catalogue movement and credits only its catalogue muscles',()=>{
  const B=boot();
  const res=B.hevyImport(CSV);
  if(res.added!==145)throw new Error('workouts '+res.added);
  const bad=[];
  B.ST.sessions.forEach(s=>s.entries.forEach(en=>{
    const e=B.exById(en.exId);
    if(!e){bad.push(s.date+' '+en.exId+' unknown');return}
    if(e.custom&&!e.nomus)bad.push(s.date+' '+e.name+' is not linked to the catalogue');
    const c=CATROW[e.id];
    if(c&&(J(c.pri)!==J(e.pri)||J(c.sec)!==J(e.sec)))bad.push(e.name+' credits '+J([e.pri,e.sec])+', catalogue '+J([c.pri,c.sec]));
  }));
  /* the whole history: every muscle's sets are exactly the catalogue's sum over the logged work sets */
  const v=B.volumeOf(B.ST.sessions), dir={}, ind={};
  B.ST.sessions.forEach(s=>s.entries.forEach(en=>{const c=CATROW[B.exById(en.exId).id];if(!c||!B.exCountsVolume(c))return;
    const n=rowSets(B.workSets(en),s,()=>true);c.pri.forEach(k=>dir[k]=(dir[k]||0)+n);c.sec.forEach(k=>ind[k]=(ind[k]||0)+n*IND)}));
  if(J(sorted(v.dir))!==J(sorted(dir)))bad.push('history direct '+J(sorted(v.dir))+' vs '+J(sorted(dir)));
  if(J(sorted(v.ind))!==J(sorted(ind)))bad.push('history helper '+J(sorted(v.ind))+' vs '+J(sorted(ind)));
  noBad(bad,'problems');
});
t('Ivan\'s "Bench Press (Barbell)" is the bench press: chest, with triceps and front delts at half — no glutes, no hamstrings',()=>{
  const B=boot();B.hevyImport(CSV);
  const ss=B.ST.sessions.filter(s=>s.entries.some(en=>en.exId==='s_bench_press'));
  if(!ss.length)throw new Error('no bench press in the export');
  /* counted straight off the CSV: the rows titled "Bench Press (Barbell)" that are work sets */
  const n=ss.reduce((a,s)=>a+s.entries.filter(en=>en.exId==='s_bench_press').reduce((b,en)=>b+B.workSets(en).length,0),0);
  if(n!==60)throw new Error('work sets '+n+', want 60');
  const only=ss.map(s=>({date:s.date,entries:s.entries.filter(en=>en.exId==='s_bench_press')}));
  const v=B.volumeOf(only);
  if(J(sorted(v.dir))!==J({chest:60}))throw new Error('direct '+J(v.dir));
  if(J(sorted(v.ind))!==J({fdelt:30,triceps:30}))throw new Error('helper '+J(v.ind));
});
t('Ivan\'s "Back Extension (Weighted Hyperextension)" is the lower back, with glutes and hamstrings at half',()=>{
  const B=boot();B.hevyImport(CSV);
  const only=B.ST.sessions.map(s=>({date:s.date,entries:s.entries.filter(en=>en.exId==='s_weighted_back_extension')})).filter(s=>s.entries.length);
  const n=only.reduce((a,s)=>a+s.entries.reduce((b,en)=>b+B.workSets(en).length,0),0);
  if(n!==41)throw new Error('work sets '+n+', want 41');
  const v=B.volumeOf(only);
  if(J(sorted(v.dir))!==J({erectors:41}))throw new Error('direct '+J(v.dir));
  if(J(sorted(v.ind))!==J({glutes:20.5,hams:20.5}))throw new Error('helper '+J(v.ind));
});

console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
