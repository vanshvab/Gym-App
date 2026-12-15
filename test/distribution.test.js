/* OVERHUMAN — the distribution radar counts what it claims to count

   Real data: the owner's own Hevy export (test/fixtures/real), imported
   through the real adapter, so every muscle, every exercise id and every set
   is one he actually logged. Nothing here is invented, and no expected value
   is read off what the code returns: the sets are counted a second time in
   this file, straight from the sessions and the real catalogue, and the
   positions on the scale are worked out by hand from the published formula
   (MEV / MAV / MRV, linear between the landmarks).

   What it holds, each of which was a way to get this wrong:
     1. the weekly count per muscle — primary 1, secondary 0.5, cardio and
        warm-ups out — counted again here;
     2. the position on the scale at and between every landmark;
     3. a month is a WEEKLY average: a month's total against a weekly MRV
        would report every muscle as over the ceiling;
     4. a group's radius is the mean of its own muscles' positions, never its
        sets against a group landmark — RP publishes none;
     5. a group is reported by its worst muscle, so a dead rear delt is not
        averaged away by three working heads;
     6. indirect sets never move the comparison (volumeOf, training.js) —
        doubling them changes no position; since the volume review (Ivan,
        14-15 Dec) they move a state only across the 4-set floor, from "too
        little" to "slow growth" (volZone, training.js);
     7. a balance line appears only where the difference is real, and the
        ratio is the one in the data.

     node test/distribution.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js',
  'domain/stimulus.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js','domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,parseFloat,parseInt,
    render:()=>{},openLog:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.filter(f=>fs.existsSync(path.join(ROOT,f))).map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
/* Two maps of muscle → sets, compared by content: the order the keys were
   written in is not part of the claim. */
const sorted=o=>{const x={};Object.keys(o).sort().forEach(function(k){if(o[k]>0)x[k]=Math.round(o[k]*10)/10});return x};
function same(a,b,m){is(sorted(a),sorted(b),m)}
const near=(a,b,m,eps)=>{if(!(Math.abs(a-b)<=(eps==null?1e-9:eps)))throw new Error((m||'')+' got '+a+' want '+b)};
const plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);
  return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};

const A=boot();
const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
ok(A.importCommit([A.importInspect('workouts.csv',csv)],{}),'the real Hevy adapter refused the real file');
const SS=A.ST.sessions.slice();
ok(SS.length>=9,'the fixture carried only '+SS.length+' sessions');

/* ---------- the count, worked out again here ----------
   Straight off the records: a set counts when it was done, is not a warm-up,
   is not marked odd, and has reps. A movement whose kind is cardio or a timed
   block is not hypertrophy volume at all. The target muscles get one set
   each, the assisting ones half a set. This is the arithmetic of the rule as
   written down, not a call into the code being tested. */
const LIFT=['wr','reps','time'];
function countByHand(sessions){
  const dir={},ind={};
  sessions.forEach(function(s){(s.entries||[]).forEach(function(en){
    const ex=A.CAT.filter(function(e){return e.id===en.exId})[0]||
      (A.ST.customEx||[]).filter(function(e){return e.id===en.exId})[0];
    if(!ex)return;
    const kind=LIFT.indexOf(ex.track)>=0?ex.track:(ex.track?ex.track:'wr');
    if(LIFT.indexOf(kind)<0)return;
    const n=(en.sets||[]).filter(function(x){return x&&x.done&&!x.warm&&!x.odd&&x.reps>0}).length;
    if(!n)return;
    (ex.pri||[]).forEach(function(k){dir[k]=(dir[k]||0)+n});
    (ex.sec||[]).forEach(function(k){ind[k]=(ind[k]||0)+n*0.5});
  })});
  return{dir:dir,ind:ind};
}

/* The busiest real week: the seven days holding the most sessions. */
const dates=SS.map(function(s){return s.date}).sort();
let best={from:dates[0],n:0};
dates.forEach(function(d){
  const to=plus(d,6), n=SS.filter(function(s){return s.date>=d&&s.date<=to}).length;
  if(n>best.n)best={from:d,n:n};
});
const WEEK=SS.filter(function(s){return s.date>=best.from&&s.date<=plus(best.from,6)});
ok(WEEK.length>=3,'the busiest real week holds only '+WEEK.length+' sessions');

t('the weekly sets per muscle are the ones in the records, primary 1 and secondary 0.5',function(){
  const hand=countByHand(WEEK), got=A.distSets(WEEK,1);
  same(got.dir,hand.dir,'direct sets:');
  same(got.ind,hand.ind,'indirect sets:');
  ok(Object.keys(got.dir).length>=4,'only '+Object.keys(got.dir).length+' muscles counted in a real week');
});

t('a month is a weekly average, not a monthly total',function(){
  const from=best.from, to=plus(from,27);
  const month=SS.filter(function(s){return s.date>=from&&s.date<=to});
  ok(month.length>WEEK.length,'the four weeks hold no more sessions than the one');
  const hand=countByHand(month), got=A.distSets(month,4);
  Object.keys(hand.dir).forEach(function(k){
    near(got[ 'dir'][k],Math.round(hand.dir[k]/4*10)/10,'weekly average for '+k+':',0.051);
  });
  /* The point of it: four weeks counted as one week sits higher on the scale
     than the same training does per week — and the busiest muscle here moves
     a full ring, from under MEV to the growth zone it was never in. */
  const k=Object.keys(hand.dir).sort(function(a,b){return hand.dir[b]-hand.dir[a]})[0];
  const L=A.lm(k), asMonth=A.distSets(month,1);
  ok(asMonth.dir[k]===hand.dir[k],'the monthly total for '+k+' is '+asMonth.dir[k]+', not '+hand.dir[k]);
  ok(A.distPos(asMonth.dir[k],L)>A.distPos(got.dir[k],L)+0.5,
    k+' reads '+A.distPos(asMonth.dir[k],L).toFixed(2)+' as a month and '+A.distPos(got.dir[k],L).toFixed(2)+
    ' a week — too close for this test to mean anything');
  ok(A.volStatus(k,asMonth.dir[k])!==A.volStatus(k,got.dir[k]),
    k+' is called "'+A.volStatus(k,got.dir[k])+'" either way, so the fixture cannot show the mistake');
});

t('the position on the scale is 1 at MEV, 2 at MAV, 3 at MRV, linear between them, and stops past the ceiling',function(){
  /* Every muscle with landmarks, against the formula by hand. */
  Object.keys(A.MUS).forEach(function(k){
    const L=A.lm(k); if(!L||!(L.mev>0))return;
    is(A.distPos(0,L),0,k+' with nothing logged:');
    near(A.distPos(L.mev,L),1,k+' at MEV '+L.mev+':');
    near(A.distPos(L.mav,L),2,k+' at MAV '+L.mav+':');
    near(A.distPos(L.mrv,L),3,k+' at MRV '+L.mrv+':');
    near(A.distPos(L.mev/2,L),0.5,k+' at half its MEV:');
    near(A.distPos((L.mev+L.mav)/2,L),1.5,k+' halfway from MEV to MAV:');
    near(A.distPos((L.mav+L.mrv)/2,L),2.5,k+' halfway from MAV to MRV:');
    near(A.distPos(L.mrv*2,L),Math.min(A.DIST_MAX,4),k+' at double its MRV:');
    is(A.distPos(L.mrv*20,L),A.DIST_MAX,k+' at twenty times its MRV:');
  });
  /* A muscle with no MEV has nothing to be measured against. */
  is(A.distPos(5,{mev:0,mav:8,mrv:12}),null,'a muscle with no MEV:');
});

t('a group is the mean of its own muscles\' positions — a landmark is never summed across a group',function(){
  const sets=A.distSets(WEEK,1);
  const shape=A.distShape(sets.dir,sets.ind,'group');
  ok(shape.length>=5,'only '+shape.length+' group axes');
  shape.forEach(function(g){
    const parts=g.mus.map(function(k){return A.distPos(sets.dir[k]||0,A.lm(k))});
    near(g.pos,parts.reduce(function(s,x){return s+x},0)/parts.length,g.k+' radius:',1e-9);
  });
  /* Why it has to be the mean of positions. Front delts at their own MRV and
     the rest of the shoulder untouched — every number here is the real
     landmark, nothing invented. Against summed landmarks (MEV 2+8+4 = 14) the
     same ten sets land under the first ring, so the chart would report a
     muscle at its ceiling as one that is barely trained. */
  const fd=A.lm('fdelt');
  const g=A.distShape({fdelt:fd.mrv},{},'group').filter(function(x){return x.k==='shoulders'})[0];
  near(A.distPos(fd.mrv,fd),3,'front delts at their MRV:');
  const sum={mev:0,mav:0,mrv:0};
  g.mus.forEach(function(k){const L=A.lm(k);sum.mev+=L.mev;sum.mav+=L.mav;sum.mrv+=L.mrv});
  near(g.pos,3/g.mus.length,'the shoulder radius is the mean of its muscles:');
  ok(A.distPos(fd.mrv,sum)<1,'summed landmarks put '+fd.mrv+' shoulder sets at '+
    A.distPos(fd.mrv,sum).toFixed(2)+', which is not below the first ring — the test cannot tell the two apart');
  ok(g.pos>A.distPos(fd.mrv,sum),'the mean of positions is not higher than the summed-landmark answer');
});

t('a group is reported by its worst muscle, and the muscles are listed worst first',function(){
  const sets=A.distSets(WEEK,1);
  const shape=A.distShape(sets.dir,sets.ind,'group',sets.hip);
  shape.forEach(function(g){
    const worst=g.mus.slice().sort(function(a,b){
      return A.distPos(sets.dir[a]||0,A.lm(a))-A.distPos(sets.dir[b]||0,A.lm(b));
    })[0];
    is(g.state,A.volZone(worst,sets.dir[worst]||0,sets.ind[worst]||0,sets.hip),g.k+' state (worst member is '+worst+'):');
    for(let i=1;i<g.parts.length;i++)ok(g.parts[i-1].pos<=g.parts[i].pos,g.k+' lists '+g.parts[i].k+' after a better muscle');
  });
  /* The real case it exists for: three deltoid heads trained and one not.
     Built from the real landmarks, not from invented numbers. */
  const dir={fdelt:A.lm('fdelt').mav,sdelt:A.lm('sdelt').mav,rdelt:0,cuff:0};
  const g=A.distShape(dir,{},'group').filter(function(x){return x.k==='shoulders'})[0];
  is(g.state,'none','shoulders with the rear delts untrained:');
  is(g.worst,'rdelt','the muscle named as the weakest:');
  ok(g.pos>1,'the mean still reads '+g.pos+', which is why the state cannot come from the mean');
});

t('indirect sets do not move the comparison, and move a state only from too little to slow growth',function(){
  const sets=A.distSets(WEEK,1);
  const a=A.distShape(sets.dir,sets.ind,'group',sets.hip);
  const doubled={};Object.keys(sets.ind).forEach(function(k){doubled[k]=sets.ind[k]*4});
  const b=A.distShape(sets.dir,doubled,'group',sets.hip);
  is(b.map(function(x){return[x.k,x.pos]}),a.map(function(x){return[x.k,x.pos]}),
    'four times the indirect sets changed the shape:');
  /* What more assisting work may do, by the rule: lift a muscle with direct
     sets off the 4-set floor to slow growth, or into the zone where this
     week's MEV is 0. Never past what its direct sets reach. */
  b.forEach(function(g,i){g.parts.forEach(function(x){
    const was=a[i].parts.find(function(y){return y.k===x.k}).state;
    if(was===x.state)return;
    const mev0=A.mevFor(x.k,sets.hip)===0;
    ok(was==='low'&&(x.state==='slow'&&x.n>0||x.state==='prod'&&mev0),
      x.k+': '+was+' became '+x.state+' on assisting sets alone ('+x.n+' direct)');
  })});
  ok(b.some(function(x){return x.ind>0}),'the real week has no indirect sets, so this test proves nothing');
  ok(b.filter(function(x){return x.ind>0})[0].ind>a.filter(function(x){return x.ind>0})[0].ind,
    'the indirect count itself is not being shown');
});

t('a balance line appears only where the difference is real, with the ratio in the data',function(){
  is(A.distBalance({}),[],'nothing logged:');
  /* Balanced on every pair this looks at: push 18 to pull 18, upper 30 to
     legs 24, front delts 2 to rear 2. */
  is(A.distBalance({chest:10,fdelt:2,triceps:6,back:12,traps:2,biceps:4,rdelt:2,sdelt:0,
    quads:10,hams:6,glutes:4,calves:4}),[],'nothing out of proportion:');
  /* Legs left out altogether is an imbalance, and is reported as one. */
  is(A.distBalance({chest:10,fdelt:2,triceps:6,back:12,traps:2,biceps:4,rdelt:2}),
    /* upper = chest 10 + back 12 + biceps 4 + triceps 6 = 32; the front delts
       are counted in push/pull, not in upper against legs. */
    [{k:'updown',a:32,b:0,lead:'a',ratio:null}],'upper body only:');
  const one=A.distBalance({chest:12,fdelt:4,triceps:8,back:8,traps:2,biceps:2,rdelt:0,
    quads:10,hams:6,glutes:4,calves:4});
  /* By hand: push 12+4+8 = 24, pull 8+2+2+0 = 12, ratio 2. */
  /* push 12+4+8 = 24, pull 8+2+2+0 = 12 → ×2; upper 24 to legs 24 and the
     delts 4 to 0 are inside their edges… except the delts, which are not:
     four front-delt sets to none at the back is reported too. */
  is(one.filter(function(x){return x.k==='pushpull'})[0],{k:'pushpull',a:24,b:12,lead:'a',ratio:2},'the push/pull line:');
  is(one.map(function(x){return x.k}),['pushpull','delts'],'the lines reported:');
  /* Just under the edge: 1.49 of the pull side is not worth a line. */
  const under=A.distBalance({chest:10,triceps:5,back:10,biceps:0.1,quads:8,hams:4,calves:3});
  is(under.filter(function(x){return x.k==='pushpull'}),[],'push 15 against pull 10.1 (×1.49):');
  const edge=A.distBalance({chest:10,triceps:5,back:10,biceps:0,quads:8,hams:4,calves:3});
  is(edge.filter(function(x){return x.k==='pushpull'}).length,1,'push 15 against pull 10 (×1.5) should be reported');
  /* Too little either way to call: two sets against none. */
  is(A.distBalance({fdelt:2}),[],'two sets of front delts and nothing else:');
});

t('the detailed axes are the muscles that got direct work, and each carries its own landmarks',function(){
  const sets=A.distSets(WEEK,1);
  const shape=A.distShape(sets.dir,sets.ind,'muscle',sets.hip);
  const want=Object.keys(A.MUS).filter(function(k){const L=A.lm(k);return L&&L.mev>0&&(sets.dir[k]||0)>0});
  is(shape.map(function(x){return x.k}).sort(),want.sort(),'the detailed axes:');
  shape.forEach(function(x){
    const L=A.lm(x.k);
    is([x.parts[0].mev,x.parts[0].mav,x.parts[0].mrv],[L.mev,L.mav,L.mrv],x.k+' landmarks:');
    is(x.state,A.volZone(x.k,sets.dir[x.k],sets.ind[x.k]||0,sets.hip),x.k+' state:');
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
