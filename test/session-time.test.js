/* OVERHUMAN — how long a plan takes, and what gives when the time is short (T38)
   Ivan said yes to the rule on 10 Dec (claude/time-rule-t38.md): minutes =
   8 + sets × minutes per set by type (compound 6, isolation 3, unknown 4.5,
   superset 2) + 2 warm-up sets before the first compound of a muscle × 1.
   The constants come from the rests in two programs and are NOT fitted to
   anyone's sessions; the lifter's own sessions only calibrate the scale after 5 of them.

   What is held here
     - the arithmetic, worked by hand on three days;
     - the model against 9 logged sessions (hevy-nine.csv): the limits the
       document set on real sessions (mean error 14 min, bias about -2). The
       lengths in the file are made up, a heavy set and its rest at 5½ to 6 minutes,
       a small one at 3: a rate changed in the model shows here, a real gym does not;
     - fitting: the order things give (isolation sets to 2, then compound sets
       to 2, then whole exercises from the muscle with most room above MEV),
       never below 2 sets, nothing added, as a property over every library
       program × session length × day count;
     - what ended below MEV is named with numbers;
     - the personal scale: nothing before 5 sessions, the median after.

     node test/session-time.test.js                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/import-formats.js','domain/imports.js','data/hevy.js','domain/set-spec.js','domain/program-text.js','data/ex-match.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,parseFloat,parseInt,isNaN,render:()=>{},toast(){},sheet(){},closeSheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},LOC:()=>'uk-UA'};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;load();globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const A=boot();
const slot=(id,sets,ss)=>({exId:id,sets,repLow:8,repHigh:12,ss:ss||undefined});

t('the constants are the ones Ivan approved',()=>{
  is([A.TIME.base,A.TIME.warm,A.TIME.warmSets],[8,1,2]);
  is([A.TIME.perSet.compound,A.TIME.perSet.isolation,A.TIME.perSet.unknown,A.TIME.perSet.superset],[6,3,4.5,2]);
});
t('a day, by hand: bench 3 + lateral raise 3 = 8 + 18 + 9 + 2 warm-up = 37',()=>{
  is(A.dayMinutes({slots:[slot('s_bench_press',3),slot('s_lateral_raise',3)]}),37);
});
t('warm-ups only before the FIRST compound of a muscle: bench then incline press = one ramp',()=>{
  /* 8 + 3*6 + 3*6 + 2 (chest worked once) = 46 */
  is(A.dayMinutes({slots:[slot('s_bench_press',3),slot('s_incline_barbell_press',3)]}),46);
  /* bench then squat: two muscles, two ramps: 8 + 36 + 4 = 48 */
  is(A.dayMinutes({slots:[slot('s_bench_press',3),slot('s_back_squat',3)]}),48);
});
t('a superset counts 2 minutes a set, an unknown movement 4.5',()=>{
  is(A.dayMinutes({slots:[slot('s_lateral_raise',4,'a'),slot('s_triceps_pushdown',4,'a')]}),8+8*2);
  is(A.dayMinutes({slots:[{exId:'no_such_exercise',sets:2}]}),8+2*4.5);
});
t('the personal scale multiplies the whole day',()=>{
  is(A.dayMinutes({slots:[slot('s_bench_press',3),slot('s_lateral_raise',3)]},1.5),55.5);
});

/* ---- logged sessions ---- */
const rows=(()=>{const p=new Function(fs.readFileSync(path.join(ROOT,'domain','imports.js'),'utf8').match(/^function parseCSV[\s\S]*?\n\}/m)[0]+';return parseCSV')();
  const r=p(fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-nine.csv'),'utf8'));const h=r[0];return r.slice(1).map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]])))})();
const real=(()=>{const S={};const f=s=>new Date(s.replace(',','')).getTime();
  rows.forEach(r=>{const k=r.title+'|'+r.start_time;const s=S[k]=S[k]||{durationMin:Math.round((f(r.end_time)-f(r.start_time))/60000),entries:[]};
    let e=s.entries.find(x=>x.name===r.exercise_title);if(!e){const m=A.matchExercise(r.exercise_title);e={name:r.exercise_title,exId:m.ex&&m.ex.id,sets:[]};s.entries.push(e)}
    e.sets.push({warm:r.set_type==='warmup'})});
  return Object.values(S)})();
t('the fixture holds 9 sessions',()=>is(real.length,9));
t('one logged session by hand: 10 Apr, Arms & Abs, 10 working + 4 warm-up sets',()=>{
  const s=real.find(x=>x.durationMin===48);
  const work=s.entries.reduce((n,e)=>n+e.sets.filter(x=>!x.warm).length,0), warm=s.entries.reduce((n,e)=>n+e.sets.filter(x=>x.warm).length,0);
  is([work,warm],[10,4]);
  const iso=s.entries.filter(e=>e.exId&&A.exById(e.exId).t==='isolation').reduce((n,e)=>n+e.sets.filter(x=>!x.warm).length,0);
  const unk=work-iso-s.entries.filter(e=>e.exId&&A.exById(e.exId).t==='compound').reduce((n,e)=>n+e.sets.filter(x=>!x.warm).length,0);
  is([iso,unk],[5,0],'small movements of 2 + 2 + 1 sets, the bench of 5');
  is(A.sessionModelMinutes(s),8+iso*3+unk*4.5+warm*1+(work-iso-unk)*6);
});
t('against logged sessions the model keeps its documented accuracy (9 sessions, none with a long break)',()=>{
  const L=real.filter(s=>s.durationMin<120), e=L.map(s=>A.sessionModelMinutes(s)-s.durationMin);
  const bias=e.reduce((a,b)=>a+b,0)/e.length, mae=e.reduce((a,b)=>a+Math.abs(b),0)/e.length;
  is(L.length,9);
  ok(Math.abs(bias)<=5,'bias '+bias.toFixed(1));
  ok(mae<=16,'mean error '+mae.toFixed(1));
  /* and better than one number for every set, which is the thing it replaced */
  const flat=L.map(s=>8+s.entries.reduce((n,en)=>n+en.sets.filter(x=>!x.warm).length,0)*5-s.durationMin);
  ok(mae<flat.reduce((a,b)=>a+Math.abs(b),0)/flat.length,'not better than 5 min a set');
});

/* ---- the personal scale ---- */
const sess=(model,mult)=>({durationMin:Math.round(model*mult),entries:[{exId:'s_bench_press',sets:Array.from({length:Math.round((model-8)/6)},()=>({warm:false}))}]});
t('no scale before 5 own sessions',()=>{
  const r=A.timeScale([1,2,3,4].map(()=>sess(44,1.5)));
  is([r.scale,r.n,r.ok],[1,4,false]);
});
t('from 5 sessions the scale is the median of real / model',()=>{
  const ss=[sess(44,1.5),sess(44,1.5),sess(44,1.5),sess(44,1.2),sess(44,2)];
  const r=A.timeScale(ss), want=(ss[0].durationMin/A.sessionModelMinutes(ss[0]));
  ok(r.ok&&r.n===5);ok(Math.abs(r.scale-want)<1e-9,r.scale+' vs '+want);
});
t('one absurd session (left running overnight) does not move the median, and the scale is clamped',()=>{
  const ss=[sess(44,1),sess(44,1),sess(44,1),sess(44,1),{...sess(44,1),durationMin:900}];
  is(A.timeScale(ss).scale,1);
  const big=[1,2,3,4,5].map(()=>sess(44,4));
  is(A.timeScale(big).scale,1.8);
});

/* ---- fitting ---- */
const week=(id,per)=>A.programDays(id,null,per||undefined).map(d=>({name:d.name,slots:d.slots.map(s=>({...s}))}));
const totalSets=ds=>ds.reduce((n,d)=>n+d.slots.reduce((m,s)=>m+s.sets,0),0);
const typeOf=s=>A.exById(s.exId).t;
t('a day that already fits is left alone',()=>{
  const ds=week('ul4'), r=A.fitDaysToTime(ds,999);
  is(r.days,ds);is(r.removedSets,0);is(r.removedSlots.length,0);
});
t('isolation sets go first, from the end of the day, and never below 2',()=>{
  const day={name:'x',slots:[slot('s_bench_press',3),slot('s_incline_barbell_press',3),slot('s_lateral_raise',4),slot('s_triceps_pushdown',3)]};
  const full=A.dayMinutes(day);
  const r=A.fitDaysToTime([day],full-3);          /* one isolation set is 3 minutes */
  const d=r.days[0];
  is(d.slots.map(s=>s.sets),[3,3,4,2],'the LAST isolation exercise gives first');
  is(r.removedSets,1);
  const r2=A.fitDaysToTime([day],full-3-3-3);
  is(r2.days[0].slots.map(s=>s.sets),[3,3,2,2]);
});
t('only when every isolation is at 2 do compound sets come down, then whole exercises',()=>{
  const day={name:'x',slots:[slot('s_bench_press',3),slot('s_back_squat',3),slot('s_lateral_raise',2),slot('s_triceps_pushdown',2)]};
  const r=A.fitDaysToTime([day],A.dayMinutes(day)-6);
  ok(r.days[0].slots.every(s=>s.sets>=2));
  is(r.days[0].slots.filter(s=>typeOf(s)==='isolation').map(s=>s.sets),[2,2],'isolation untouched at the floor');
  ok(r.days[0].slots.filter(s=>typeOf(s)==='compound').some(s=>s.sets===2));
  const tiny=A.fitDaysToTime([day],20);
  ok(tiny.removedSlots.length>0);ok(tiny.days[0].slots.length>=1);
});
t('property: every library program × length × days — fits or says why, never below 2 sets, nothing added, order kept',()=>{
  let cases=0;
  A.PROGRAMS.filter(p=>!p.spec).forEach(p=>[2,3,4,5,6].forEach(n=>[30,45,60,75,90].forEach(budget=>{
    let ds;try{ds=week(p.id,n)}catch(e){return}
    if(!ds||!ds.length)return;
    cases++;
    const before=totalSets(ds), r=A.fitDaysToTime(ds,budget);
    ok(totalSets(r.days)<=before,p.id);
    is(r.removedSets+r.removedSlots.reduce((m,s)=>m+s.sets,0),before-totalSets(r.days),p.id+' accounted');
    r.days.forEach((d,i)=>{
      ok(d.slots.length>=1,p.id+' an empty day');
      const mins=A.dayMinutes(d);
      if(mins>budget+1e-9)ok(r.over.indexOf(d.name)>=0||d.slots.length===1,p.id+' '+n+'d '+budget+' over and not said: '+mins);
      d.slots.forEach(s=>{const o=ds[i].slots.find(x=>x.exId===s.exId);ok(o,'a slot appeared');ok(s.sets<=o.sets,'a set was added');ok(s.sets>=Math.min(2,o.sets),p.id+' below 2 sets')});
      /* order of what stays is the order it had */
      const idx=d.slots.map(s=>ds[i].slots.findIndex(x=>x.exId===s.exId));
      is(idx.slice().sort((a,b)=>a-b),idx,'order');
    });
    /* a longer session never has fewer sets */
    const r2=A.fitDaysToTime(ds,budget+15);ok(totalSets(r2.days)>=totalSets(r.days),p.id+' not monotone');
    /* running it again on its own output changes nothing */
    is(A.fitDaysToTime(r.days,budget).days,r.days,p.id+' not idempotent');
  })));
  ok(cases>=100,'only '+cases+' cases');
});
t('a compound loses sets only after every isolation is at its floor (property)',()=>{
  A.PROGRAMS.filter(p=>!p.spec).forEach(p=>[3,4,5].forEach(n=>[45,60].forEach(b=>{
    let ds;try{ds=week(p.id,n)}catch(e){return}
    const r=A.fitDaysToTime(ds,b);
    r.days.forEach((d,i)=>{
      const lostCompound=d.slots.some(s=>typeOf(s)==='compound'&&s.sets<ds[i].slots.find(x=>x.exId===s.exId).sets);
      if(lostCompound)ok(d.slots.filter(s=>typeOf(s)==='isolation').every(s=>s.sets<=2),p.id+' '+b+' isolation above floor while a compound was cut');
    });
  })));
});

t('Upper/Lower at 60 minutes keeps chest on both upper days and leaves no minutes a cut compound set fits in (audit A1, P1-7)',()=>{
  /* What the lifter saw: Upper/Lower × 4 at 60 minutes ended its upper days at
     52 and 54 minutes, Upper B lost its only chest press (chest 2 sets once a
     week) while Upper A kept two curls. Expected, from the written week and the
     rule: both upper days have a chest movement in the written week, so both
     keep one; and a day under its budget by at least a compound set's 6 minutes
     (× the lifter's own scale) has no compound set left cut. The scale is the one
     the library applies: the median real/model over a full Hevy
     history (hevy-full.csv, 202 sessions through the real importer). */
  const P=new Function(fs.readFileSync(path.join(ROOT,'domain','imports.js'),'utf8').match(/^function parseCSV[\s\S]*?\n\}/m)[0]+';return parseCSV')();
  const R=P(fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8')),H=R[0],S={},tm=x=>new Date(x.replace(',','')).getTime();
  R.slice(1).map(x=>Object.fromEntries(H.map((k,i)=>[k,x[i]]))).forEach(r=>{const k=r.title+'|'+r.start_time;
    const q=S[k]=S[k]||{durationMin:Math.round((tm(r.end_time)-tm(r.start_time))/60000),entries:[]};
    let e=q.entries.find(x=>x.name===r.exercise_title);if(!e){const m=A.matchExercise(r.exercise_title);e={name:r.exercise_title,exId:m.ex&&m.ex.id,sets:[]};q.entries.push(e)}
    e.sets.push({warm:r.set_type==='warmup'})});
  const full=A.timeScale(Object.values(S));
  is([full.n,full.ok],[202,true],'ASSUMPTION BROKEN: the full history calibrates the scale ');
  [1,full.scale].forEach(scale=>{
    const ds=week('ul4'), r=A.fitDaysToTime(ds,60,scale);
    const chestDays=d=>d.slots.some(s=>A.exById(s.exId).pri[0]==='chest');
    is(ds.filter(chestDays).length,2,'ASSUMPTION BROKEN: the written week has chest on two days');
    is(r.days.filter(chestDays).length,2,'scale '+scale.toFixed(3)+': days with a chest movement after the fit: ');
  });
});
t('property: a day under its budget gives the minutes back — compound sets first, never past what was written (audit A1, P1-7)',()=>{
  /* minutes by the written rule (claude/time-rule-t38.md), counted here */
  const mins=(d,sc)=>{let m=8;const seen={};d.slots.forEach(x=>{const e=A.exById(x.exId),k=x.ss?'s':e.t;
    m+=x.sets*(k==='s'?2:k==='compound'?6:k==='isolation'?3:4.5);
    if(e.t==='compound'&&(e.pri||[]).length&&!(e.pri||[]).some(q=>seen[q])){e.pri.forEach(q=>seen[q]=1);m+=2}});return m*sc};
  const sc=A.timeScale(real.map(x=>Object.assign({},x))).scale;
  let cases=0;
  A.PROGRAMS.filter(p=>!p.spec).forEach(p=>[3,4,5,6].forEach(n=>[45,60,75].forEach(budget=>[1,sc].forEach(scale=>{
    let ds;try{ds=week(p.id,n)}catch(e){return}
    if(!ds||!ds.length)return;cases++;
    const r=A.fitDaysToTime(ds,budget,scale);
    r.days.forEach((d,i)=>{
      const free=budget-mins(d,scale);
      const cut=d.slots.filter(x=>x.sets<ds[i].slots.find(o=>o.exId===x.exId&&o.repLow===x.repLow).sets);
      const cc=cut.filter(x=>A.exById(x.exId).t==='compound'&&!x.ss);
      cc.forEach(x=>ok(free<6*scale-1e-9,p.id+' '+n+'d '+budget+'min ×'+scale.toFixed(2)+' '+d.name+': '+free.toFixed(1)+' min free and '+A.exById(x.exId).name+' still cut'));
      if(!cc.length)cut.filter(x=>A.exById(x.exId).t==='isolation'&&!x.ss).forEach(x=>ok(free<3*scale-1e-9,p.id+' '+n+'d '+budget+' '+d.name+': '+free.toFixed(1)+' min free, an isolation set still cut'));
    });
  }))));
  ok(cases>=100,'only '+cases+' cases');
});

/* ---- what ended below MEV ---- */
t('below MEV is named with numbers: sets now, MEV, how many are missing and what they cost in minutes',()=>{
  const day={name:'x',slots:[slot('s_lateral_raise',2)]};
  const L=A.lm('sdelt'), rows=A.belowMev([day]);
  const r=rows.find(x=>x.k==='sdelt');
  is([r.sets,r.mev,r.missing],[2,L.mev,L.mev-2]);
  is(r.minutes,(L.mev-2)*3);
});
t('a muscle with no sets at all is not "below MEV" — it was never in the plan',()=>{
  const rows=A.belowMev([{name:'x',slots:[slot('s_lateral_raise',2)]}]);
  ok(!rows.some(x=>x.k==='chest'));
});
t('the fit reports the muscles that fell below MEV because of it, with before and after',()=>{
  const ds=week('ul4'), r=A.fitDaysToTime(ds,35);
  ok(r.below.length>0,'35 min on 4 days must cost something');
  r.below.forEach(b=>{ok(b.after<b.mev&&b.before>=b.mev,b.k);is(b.missing,b.mev-b.after)});
  const direct=ds=>{const o={};ds.forEach(d=>d.slots.forEach(s=>A.exById(s.exId).pri.forEach(k=>o[k]=(o[k]||0)+s.sets)));return o};
  const dB=direct(ds),dA=direct(r.days);
  r.below.forEach(b=>{is(b.before,dB[b.k]);is(b.after,dA[b.k]||0)});
});

t('programFit: 0 minutes leaves the week as written; a limit fits it and reports minutes per day with the own scale',()=>{
  const ds=week('ul4'), r0=A.programFit(ds,0,[]);
  is(r0.days,ds);is(r0.removedSets,0);is(r0.below,[]);
  is(r0.minutes,ds.map(d=>A.dayMinutes(d)));
  const five=[1,2,3,4,5].map(()=>sess(44,1.5)), sc=A.timeScale(five).scale;
  const r=A.programFit(ds,60,five);
  is(r.scale.scale,sc);
  is(r.minutes,r.days.map(d=>A.dayMinutes(d,sc)));
  ok(r.minutes.every((m,i)=>m<=60+1e-9||r.over.indexOf(r.days[i].name)>=0));
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
