/* Lifts: is a lift going up, holding or going down — one rule (liftTrend,
   domain/training.js) for the weekly report, the Analysis card and the
   progress list.

   What the owner saw (audit A4, 11 Dec): the weekly report said "N lifts
   going down" in 44 of the 45 weeks of his real history, and the Analysis
   card and the progress list disagreed on the same lift on the same day 58 %
   of the time. The report held one week's best e1RM against the best of the
   four weeks before; a single sample against the highest of several reads
   lower even when nothing changed.

   Expected values are computed here, independently of the app:
     - Epley as published, w × (1 + reps / 30), on every working set of the
       real export (no weigh-ins in it, so the load is the bar weight; no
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
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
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
const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
ok(A.importCommit([A.importInspect('workout_data.csv',csv)],{}),'the verified Hevy adapter refused the real export');
const SS=A.ST.sessions;

/* ---------- the independent reading ---------- */
const ep=(w,r)=>w>0?w*(1+r/30):0;
/* Back after time off (Ivan, 23 Dec): the first session after 10 days or more without any, and all of the 14 days
   after it, are no evidence. Counted in whole days from every date of the export. */
const dayNo=d=>Math.round(Date.parse(d+'T00:00:00Z')/864e5), ALL=[...new Set(SS.map(s=>dayNo(s.date)))].sort((a,b)=>a-b);
const RETURNS=ALL.filter((n,i)=>i&&n-ALL[i-1]>=10), back=d=>RETURNS.some(r=>dayNo(d)>=r&&dayNo(d)-r<=14);
function mine(exId,asOf){
  const since=plus(asOf,-56), rows=[];
  SS.forEach(s=>{
    if(s.date<since||s.date>asOf||back(s.date))return;
    const sets=[];
    s.entries.filter(e=>e.exId===exId&&!e.rec).forEach(e=>e.sets.forEach(x=>{
      if(x.done&&!x.warm&&!x.odd&&(x.reps>0||x.sec>0||x.km>0))sets.push(x)}));
    if(!sets.length)return;
    const rirOf=x=>x.fail?0:(typeof x.rir==='number'&&x.rir>=0?x.rir:null);
    let full=0,rated=false,bare=0;
    sets.forEach(x=>{const r=rirOf(x),e=ep(+x.w||0,(x.reps||0)+(r||0));if(e>full){full=e;rated=r!=null}
      const b=ep(+x.w||0,x.reps||0);if(b>bare)bare=b});
    if(full>0)rows.push({date:s.date,at:s.started||0,full,bare,rated});
  });
  rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.at-b.at);
  /* another stack or attachment (audit T9): from the first session where it and every one
     after it are under three quarters of the median of all before it (two at least,
     estimate without reserve), the lift is a new start */
  for(let i=2;i<rows.length;i++){
    const b=rows.slice(0,i).map(r=>r.bare).sort((x,y)=>x-y), m=b.length;
    const med=m%2?b[(m-1)/2]:(b[m/2-1]+b[m/2])/2;
    if(rows.slice(i).every(r=>r.bare<0.75*med)){rows.splice(0,i);break}
  }
  if(rows.length<6)return null;
  if(rows[rows.length-1].date<plus(asOf,-42))return null;
  const use=rows.slice(-6), all=use.every(r=>r.rated);
  const v=use.map(r=>all?r.full:r.bare), a=v.slice(0,3), b=v.slice(3);
  const ref=Math.max(...a), now=Math.max(...b), d=now/ref-1;
  let pairs=0; for(const x of b)for(const y of a)pairs+=x>y?1:x===y?0.5:0;
  return{state:d>=0.025-1e-9&&pairs>=8?'up':d<=-0.025+1e-9&&pairs<=1?'down':'flat',ref,now};
}
const DATES=SS.map(s=>s.date).sort(), FIRST=DATES[0], LAST=DATES[DATES.length-1];
const weeks=[];for(let d=plus(FIRST,35);d<=LAST;d=plus(d,7))weeks.push(d);

t('every lift on every week of the real export: liftTrend equals the rule worked out by hand',()=>{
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
  ok(n>300,'the real export gave only '+n+' readings — the check would be thin');
});

t('the weekly report on the real export: each lift row is the rule\'s reading of the week, not "this week against the four before"',()=>{
  let rows=0,down=0,weeksDown=0,weeksWith=0;
  weeks.forEach(to=>{
    const from=plus(to,-6), l=A.weeklyLifts(from,to);
    if(!l.length)return; weeksWith++;
    let any=false;
    l.forEach(x=>{
      const b=mine(x.ex,to); ok(b,x.ex+' '+to+' is in the report with no reading');
      ok(A.weeklyLiftState(x)===b.state,x.ex+' '+to+': report '+A.weeklyLiftState(x)+', rule '+b.state);
      rows++; if(b.state==='down'){down++;any=true}
    });
    if(any)weeksDown++;
  });
  ok(weeksWith>=30,'weeks with lifts: '+weeksWith);
  /* The old report: "going down" in 44 of 45 weeks, on 63 % of the rows. */
  ok(down<rows*0.3,'"going down" on '+down+' of '+rows+' rows');
  ok(weeksDown<weeksWith*0.6,'"lifts going down" in '+weeksDown+' of '+weeksWith+' weeks');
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
      const b=mine(id,day);
      ok((c?c.state:'new')===l.dir,id+' '+day+': card '+(c?c.state:'none')+', list '+l.dir);
      ok((b?b.state:'new')===l.dir,id+' '+day+': list '+l.dir+', rule by hand '+(b?b.state:'none'));
      n++;
    });
  });
  ok(n>100,'only '+n+' lift-days compared');
});

for(const [n,f] of T){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
