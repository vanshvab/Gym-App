/* Lifts: is a lift going up, holding or going down — one answer (liftTrend,
   domain/strength.js; Ivan, 25 Dec: one system) for My strength, the weekly report, the Analysis card and the
   progress list.

   What the person saw (audit A4, 11 Dec): the weekly report said "N lifts
   going down" in 44 of the 45 weeks of a year, and the Analysis
   card and the progress list disagreed on the same lift on the same day 58 %
   of the time. The report held one week's best e1RM against the best of the
   four weeks before; a single sample against the highest of several reads
   lower even when nothing changed.

   Expected values are worked out by hand in test/lift-hand.js, which calls nothing of the app: the line through 16 weeks,
   and the comparison of the last three sessions with the three before where a line cannot be laid. The comparison:
     - Epley as published, w × (1 + reps / 30), on every working set of the
       export (no weigh-ins in it, so the load is the bar weight; no
       block, so no deload week is skipped);
     - a session's value is its best set; the last 3 sessions' best against
       the best of the 3 before, six sessions at least, in the last 56 days,
       the newest within 42; RIR added to reps only when every compared
       session's top set carries one;
     - a step of equipment (audit T9): from the first session (two before it at
       least) where it and every later one sit under 0.75 of the median of all
       before it, the lift is read from there as a new start;
     - no session of the first 14 days back after 10 or more without training (Ivan, 23 Dec);
     - 2.5 %: (30 + 11) / (30 + 10) = 1.025, one rep at ten; a change of at
       least that is up or down, and only when at least 8 of the 9 pairs
       (each of the last 3 sessions against each of the 3 before; a tie half)
       point the same way.
   The null model: a lifter whose strength never changes, one session a week,
   the session's best set scattered by 4 % (Grgic 2020, repeatability of a
   strength test). Exact under no change: 2 of the 20 equally likely
   orderings of six sessions put 8 or 9 pairs one way, so at most 10 % each
   way; simulated outside the app (200 000 draws, with the 2.5 % step too):
   8 % up, 8 % down. The old rule gave "down" 58 %.

     node test/lift-trend.test.js                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/strength.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/recovery.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/weekly.js','domain/ex-progress.js'];
function boot(D){
  const mem={};
  const ctx={console,Math,Date:D||Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,render:()=>{},openLog:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.filter(f=>fs.existsSync(path.join(ROOT,f))).map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;const T=[];
function t(n,f){T.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return iso(x)};

/* The same app with its clock on a given day (core/dates.js today()). */
function bootAt(when){
  const RD=Date, fixed=new RD(when).getTime();
  class FD extends RD{constructor(...a){if(a.length)super(...a);else super(fixed)} static now(){return fixed}}
  return boot(FD);
}
const A=boot();
const csv=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');
ok(A.importCommit([A.importInspect('workout_data.csv',csv)],{}),'the verified Hevy adapter refused the export');
const SS=A.ST.sessions;

/* ---------- the independent reading (test/lift-hand.js) ---------- */
const HAND=require('./lift-hand.js')(SS,id=>{const e=A.exById(id);return !!e&&e.t==='compound'&&!/Assisted/i.test(e.n||'')});
const mine=HAND.verdict;
const DATES=SS.map(s=>s.date).sort(), FIRST=DATES[0], LAST=DATES[DATES.length-1];
const weeks=[];for(let d=plus(FIRST,35);d<=LAST;d=plus(d,7))weeks.push(d);

t('every lift on every week of the export: liftTrend equals the rule worked out by hand',()=>{
  let n=0;
  weeks.forEach(to=>{
    const ids=new Set();SS.forEach(s=>{if(s.date>plus(to,-56)&&s.date<=to)s.entries.forEach(e=>ids.add(e.exId))});
    ids.forEach(id=>{
      const a=A.liftTrend(id,to), b=mine(id,to);
      if(!a||!b){ok(!a===!b,id+' '+to+': one says there is too little, the other does not');return}
      n++;
      ok(a.state===b.state&&Math.abs(a.ref-b.ref)<1e-9&&Math.abs(a.now-b.now)<1e-9,
        id+' '+to+': '+a.state+' '+a.ref.toFixed(2)+'→'+a.now.toFixed(2)+' vs '+b.state+' '+b.ref.toFixed(2)+'→'+b.now.toFixed(2));
    });
  });
  ok(n>300,'the export gave only '+n+' readings — the check would be thin');
});

t('the comparison of the last three sessions with the three before, on the same weeks, equals the one worked out by hand',()=>{
  let n=0;
  weeks.forEach(to=>new Set(SS.filter(s=>s.date>plus(to,-56)&&s.date<=to).flatMap(s=>s.entries.map(e=>e.exId))).forEach(id=>{
    const a=A.liftStep(id,to), b=HAND.step(id,to); ok(!a===!b,id+' '+to); if(!a)return; n++;
    ok(a.state===b.state&&Math.abs(a.ref-b.ref)<1e-9&&Math.abs(a.now-b.now)<1e-9,id+' '+to+': '+a.state+' vs '+b.state);
  }));
  ok(n>250,'only '+n);
});

t('the strength screen and every other screen say the same of a lift on every week of the export',()=>{
  let n=0;
  weeks.forEach(to=>A.sfLifts(to).main.forEach(r=>{
    const x=A.liftTrend(r.id,to); if(!r.fit)return; n++;
    ok(x&&x.state===r.state,r.id+' '+to+': screen '+r.state+', elsewhere '+(x&&x.state));
    if(!x.step)ok(Math.abs(x.kg-r.month)<1e-9,r.id+' '+to+': '+x.kg+' kg vs '+r.month);
  }));
  ok(n>100,'only '+n+' lift-weeks');
});

t('the weekly report on the export: each lift row is the rule\'s reading of the week, not "this week against the four before"',()=>{
  let rows=0,down=0,up=0,weeksDown=0,weeksWith=0,calm=0,calmDown=0;
  weeks.forEach(to=>{
    const from=plus(to,-6), l=A.weeklyLifts(from,to);
    if(!l.length)return; weeksWith++;
    let fell=0,rose=0;
    l.forEach(x=>{
      const b=mine(x.ex,to); ok(b,x.ex+' '+to+' is in the report with no reading');
      ok(A.weeklyLiftState(x)===b.state,x.ex+' '+to+': report '+A.weeklyLiftState(x)+', rule '+b.state);
      rows++; const cut=to>='2025-10-27'&&to<='2025-12-22'; if(!cut)calm++;
      if(b.state==='down'){down++;fell++;if(!cut)calmDown++}if(b.state==='up'){up++;rose++}
    });
    if(fell>rose)weeksDown++;
  });
  ok(weeksWith>=30,'weeks with lifts: '+weeksWith);
  /* The old report: "going down" in 44 of 45 weeks, on 63 % of the rows. */
  /* The year has one real fall in it: the script takes the big lifts down through the October of its cut
     (scripts/make-fixture-hevy.js), and the line keeps them down till the year ends. Outside those nine weeks "going
     down" is the scatter alone, 8 % by the null model above; in them it is the news, and has to be there. */
  ok(calmDown<calm*0.1,'"going down" on '+calmDown+' of '+calm+' rows with nothing falling');
  ok(down-calmDown>(rows-calm)*0.5,'the fall of the cut is said on '+(down-calmDown)+' of '+(rows-calm)+' rows');
  /* The line reads twice the lifts the comparison of three with three could (a lift trained once a week or so is no
     longer left out), so one falling lift among seven is ordinary; what was wrong was a report where falls led the
     week. Over this year the lifter grew stronger: rises outnumber falls, and falls lead in fewer than two weeks of five. */
  ok(up>down,up+' rises, '+down+' falls');
  ok(weeksDown<weeksWith*0.4,'falls lead in '+weeksDown+' of '+weeksWith+' weeks');
});

t('a lifter whose strength never changes: "down" as often as "up", through weeklyLifts itself',()=>{
  const B=boot(), ex=B.CAT.find(e=>!e.bwf&&B.trackHasReps(B.exTrack(e))).id;
  let seed=11;const u=()=>{seed=(seed*1664525+1013904223)>>>0;return (seed+0.5)/4294967296};
  const g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const to='2026-05-10', N=4000; let up=0,dn=0,seen=0;
  for(let i=0;i<N;i++){
    B.ST.sessions=[];
    for(let w=0;w<7;w++){const e=100*(1+0.04*g());
      B.ST.sessions.push({id:'s'+w,date:plus('2026-03-23',7*w),entries:[{exId:ex,sets:[{w:e/(1+8/30),reps:8,done:true,warm:false}]}]})}
    const l=B.weeklyLifts(plus(to,-6),to); if(!l.length)continue; seen++;
    const s=B.weeklyLiftState(l[0]); if(s==='up')up++; if(s==='down')dn++;
  }
  ok(seen===N,'every simulated week has its lift: '+seen);
  /* Expected 8 % each, at most 10 % (above); old rule: down 58 %, up 14 %. */
  ok(dn/N<=0.10&&up/N<=0.10&&Math.abs(dn-up)/N<0.03,'up '+(up/N*100).toFixed(1)+' %, down '+(dn/N*100).toFixed(1)+' %');
});

/* Audit T5: the AI got {ex, prev, now} alone and was told "this week vs the 4
   weeks before", so on the week of 27 Oct 2025 it saw Iso-Lateral Row 117.2 →
   126.1 (+7.6 %) and could call it up while the screen said holding. It now
   gets the screen's own verdict beside the two numbers. */
t('the weekly AI is sent the verdict the screen shows for each lift, so it cannot call a holding lift up',()=>{
  let rows=0,apart=0;
  weeks.forEach(to=>{
    const f=A.weeklyFacts(plus(to,-6)), r=A.weeklyRequest(f,[],'en');
    r.facts.lifts.forEach((x,i)=>{
      ok(Object.keys(x).sort().join()==='ex,now,prev,state',JSON.stringify(x));
      const b=mine(x.ex,to);
      ok(x.state===A.weeklyLiftState(f.lifts[i])&&x.state===b.state,x.ex+' '+to+': sent '+x.state+', screen '+A.weeklyLiftState(f.lifts[i])+', rule by hand '+b.state);
      rows++;
      /* the numbers alone, read as "a 2.5 % step is a change", point elsewhere */
      const d=x.now/x.prev-1, naive=d>=0.025?'up':d<=-0.025?'down':'flat';
      if(naive!==x.state)apart++;
    });
  });
  ok(rows>50,'only '+rows+' lift rows sent');
  ok(apart>0,'no row where the two numbers alone would contradict the verdict — the check would be empty');
});

t('the Analysis card and the progress list read every real lift the same, every third week of the export',()=>{
  /* Before: on the same lift and day they disagreed 58 % of the time, in
     opposite directions on 169 of 788 (audit A4). The clock is moved to each
     day so that "today" inside the app is that day. */
  let n=0;
  weeks.filter((w,i)=>i%3===0).forEach(day=>{
    const B=bootAt(day+'T20:00:00');
    ok(B.importCommit([B.importInspect('workout_data.csv',csv)],{}),'import');
    B.ST.sessions=B.ST.sessions.filter(s=>s.date<=day);
    const list={}; B.exProgressList(false).forEach(r=>list[r.id]=r);
    B.coachLiftIds(null).forEach(id=>{
      const c=B.coachLiftTrend(id), l=list[id]; if(!l)return;
      if(l.asOf!==day){ok(!c,id+' '+day+': not trained for three weeks, yet the card speaks');return}   // the list then reads its last day
      const b=mine(id,day);
      ok((c?c.state:'new')===l.dir,id+' '+day+': card '+(c?c.state:'none')+', list '+l.dir);
      ok((b?b.state:'new')===l.dir,id+' '+day+': list '+l.dir+', by hand '+(b?b.state:'none'));
      n++;
    });
  });
  ok(n>100,'only '+n+' lift-days compared');
});

for(const [n,f] of T){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
