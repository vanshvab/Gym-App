/* The weekly report.

   Real data first: the owner's own Hevy history (test/fixtures/real, nine
   workouts, de-identified) goes in through the app's verified importer, and
   every figure the report shows for it is counted again here from the
   imported sets with the published formulas — never read off weeklyFacts.
   Where no real file exists (a weigh-in series, a report day), the check is
   a property over generated inputs against an independent formula. The
   Worker half runs as shipped on a stand-in D1 that keeps what the feature
   rests on: primary keys, INSERT OR IGNORE's row count and ON CONFLICT …
   WHERE. The end-to-end half goes through test/probe.js with real reloads.

     node test/weekly.test.js                                                */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/strength.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/recovery.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/weekly.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,render:()=>{},openLog:()=>{},toast:()=>{},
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
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return iso(x)};

(async()=>{
const W=await import(path.join(__dirname,'..','worker','ai-coach.js'));
const A=boot();
const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
ok(A.importCommit([A.importInspect('workouts.csv',csv)],{}),'the verified Hevy adapter refused the real file');
const SS=A.ST.sessions;

/* ---------- when the report is due ---------- */
t('the report\'s seven whole days end the day before it is due, for every hour of six weeks and every report day, against a brute-force walk back',()=>{
  const start=new Date(2026,10,2,0,0);
  for(let dow=0;dow<7;dow++)for(const hour of [0,7,18,23]){
    for(let h=0;h<6*7*24;h+=1){
      const now=new Date(start.getTime()+h*3600e3);
      /* Independently: step back a day at a time to the report weekday; if it
         is today and the hour has not come, go back one more week. */
      const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
      while(((d.getDay()+6)%7)!==dow)d.setDate(d.getDate()-1);
      if(iso(d)===iso(now)&&now.getHours()<hour)d.setDate(d.getDate()-7);
      d.setDate(d.getDate()-1);                  // the due day is not over: the week ends the day before
      const to=iso(d); d.setDate(d.getDate()-6);
      is(A.weeklyWindow(now,{dow,hour}),{from:iso(d),to:to},now+' dow '+dow+' '+hour+':00');
    }
  }
});
t('Friday 18:00 until the lifter picks another, and a broken setting falls back to it',()=>{
  is(A.weeklyPref(),{dow:4,hour:18});
  A.ST.settings.weekly={dow:9,hour:18,at:1}; is(A.weeklyPref(),{dow:4,hour:18},'a weekday that does not exist');
  A.ST.settings.weekly={dow:0,hour:7,at:1}; is(A.weeklyPref(),{dow:0,hour:7});
  A.ST.settings.weekly=null;
});

/* ---------- the owner's real week, counted again by hand ---------- */
/* The busiest real week: the seven days with the most imported sessions. */
const dates=SS.map(s=>s.date).sort();
let best=null;
dates.forEach(d=>{const n=dates.filter(x=>x>=d&&x<=plus(d,6)).length;if(!best||n>best.n)best={from:d,n}});
const F=A.weeklyFacts(best.from);
const inWeek=SS.filter(s=>s.date>=best.from&&s.date<=plus(best.from,6));
t('the real week: workouts counted as the CSV has them',()=>{
  /* The CSV's own start times, read here without the importer. */
  const csvDates=new Set();
  csv.split('\n').slice(1).forEach(l=>{const m=l.match(/"(\d{1,2}) (\w{3}) (\d{4}), \d\d:\d\d"/);if(m)csvDates.add(m[0])});
  ok(csvDates.size===9,'the file holds nine workouts, read '+csvDates.size);
  is(F.sessions.done,inWeek.length);
  ok(best.n>=3,'the busiest week of the real file has '+best.n+' workouts');
});
t('the real weeks, busiest and thinnest: direct sets per muscle against MEV and MRV, counted from the sets themselves',()=>{
  let thinW=null;
  dates.forEach(d=>{const n=dates.filter(x=>x>=d&&x<=plus(d,6)).length;if(!thinW||n<thinW.n)thinW={from:d,n}});
  [best.from,thinW.from].forEach(from=>{
  const F=A.weeklyFacts(from), inWeek=SS.filter(s=>s.date>=from&&s.date<=plus(from,6));
  const dir={};
  inWeek.forEach(s=>s.entries.forEach(en=>{
    const ex=A.CAT.find(e=>e.id===en.exId); if(!ex)return;
    const n=en.sets.filter(x=>x.done!==false&&!x.warm).length;
    ex.pri.forEach(k=>dir[k]=(dir[k]||0)+n);
  }));
  const want=Object.keys(dir).filter(k=>{const L=A.lm(k);return L&&!L.opt&&L.mev>0&&dir[k]>0}).sort();
  is(F.volume.map(x=>x.m).sort(),want,from+': which muscles — one not trained and not in a plan is not "under MEV"');
  F.volume.forEach(x=>{is(x.v,dir[x.m],x.m+' sets');is([x.mev,x.mrv],[A.lm(x.m).mev,A.lm(x.m).mrv],x.m+' landmarks')});
  });
});
t('the real week: a lift is read only with six sessions of evidence — the nine-workout file has none, so no lift is called',()=>{
  /* liftTrend (test/lift-trend.test.js holds the rule on the full real
     export): the last 3 sessions against the 3 before, six at least, in the
     56 days to the week's end. Counted here from the imported sessions. */
  const to=plus(best.from,6), n={};
  SS.filter(s=>s.date>plus(to,-56)&&s.date<=to).forEach(s=>new Set(s.entries.filter(en=>en.sets.some(x=>x.done&&!x.warm&&x.reps>0)).map(en=>en.exId)).forEach(id=>{n[id]=(n[id]||0)+1}));
  const six=Object.keys(n).filter(id=>n[id]>=6&&A.CAT.some(e=>e.id===id));
  is(six,[],'a lift of the real nine workouts with six sessions');
  is(F.lifts,[],'no lift can be called on this file');
});
t('the real history has no weigh-ins, food, watch or photos: each part is "no data", never a guess',()=>{
  is([F.weight,F.food,F.recovery,F.photos],[null,null,null,null]);
});

/* ---------- the weight line ---------- */
t('the pace of any past week is the 21-day straight line ending that week — property over 400 generated series',()=>{
  let seed=7; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const keep=A.ST.profile.bw.slice();
  for(let k=0;k<400;k++){
    const end=plus('2026-06-01',Math.floor(rnd()*120)), slope=(rnd()-0.5)*0.2, bw=[];
    for(let d=-40;d<=10;d++)if(rnd()<0.7)bw.push({date:plus(end,d),kg:Math.round((80+slope*d+(rnd()-0.5)*1.2)*10)/10});
    A.ST.profile.bw=bw;
    /* Independent least squares over the 21 days ending `end`; weigh-ins after it ignored. */
    const since=plus(end,-21), pts=bw.filter(b=>b.date>=since&&b.date<=end).map(b=>({x:Math.round((new Date(b.date+'T12:00:00')-new Date(since+'T12:00:00'))/864e5),y:b.kg}));
    const xs=pts.map(p=>p.x), span=pts.length?Math.max(...xs)-Math.min(...xs):0;
    const got=A.weightPace(end);
    if(pts.length<5||span<10){ok(got===null,'too few points for a line, yet a pace: '+end);continue}
    const mx=xs.reduce((a,b)=>a+b)/xs.length, my=pts.reduce((a,p)=>a+p.y,0)/pts.length;
    const slopeW=pts.reduce((a,p)=>a+(p.x-mx)*(p.y-my),0)/pts.reduce((a,p)=>a+(p.x-mx)*(p.x-mx),0)*7;
    ok(got&&Math.abs(got.perWeek-slopeW)<1e-9,end+': '+(got&&got.perWeek)+' vs '+slopeW);
  }
  A.ST.profile.bw=keep;
});

/* ---------- decisions, on the real history inside a block ---------- */
function blockFromReal(){
  /* The real movements as a one-day block in week 1, so next week is week 2. */
  const ex=[...new Set(inWeek.flatMap(s=>s.entries.map(e=>e.exId)))].filter(id=>A.CAT.some(e=>e.id===id)).slice(0,6);
  const m=A.newMeso({name:'CUT MESO1',weeks:4,goal:'cut',days:[{name:'A',slots:ex.map(id=>({exId:id,sets:2}))}]});
  A.activateMeso(m);
  return m;
}
/* The real week with the fewest workouts: that is where muscles fall short. */
let thin=null;
dates.forEach(d=>{const n=dates.filter(x=>x>=d&&x<=plus(d,6)).length;if(!thin||n<thin.n)thin={from:d,n}});
/* Next week's direct sets for one muscle, counted here from the slots the
   way RP counts them: every planned set of a movement whose primary
   muscles include it. */
const directOf=(m,k,wk)=>m.days.reduce((a,d,di)=>a+d.slots.reduce((b,sl,si)=>{
  const ex=A.exById(sl.exId); return b+(ex&&A.exCountsVolume(ex)&&ex.pri.includes(k)?A.plannedSets(m,di,si,wk):0)},0),0);
const wsOf=m=>JSON.stringify(m.days.map(d=>d.slots.map(s=>[s.ws,s.dl])));
t('every muscle under MEV is in one decision: at least what it lacks up to two sets, before → after true to the plan, from next week only',()=>{
  const m=blockFromReal(), f=A.weeklyFacts(thin.from), decs=A.weeklyDecisions(f);
  const w=A.mesoWeek(m)+1;
  const under=f.volume.filter(x=>x.v<x.mev&&A.weeklySlotsOf(m,x.m).length);
  ok(under.length>=2,'the real week has fewer than two muscles under MEV with a slot — the grouping would go unchecked');
  const up=decs.find(d=>d.kind==='setsUp');
  ok(up&&up.id==='setsUp','muscles under MEV and no decision: '+under.map(x=>x.m));
  is(up.items.map(x=>x.m).sort(),under.map(x=>x.m).sort(),'the muscles in the decision');
  is(up.from,w,'from next week');
  const before={}; under.forEach(x=>before[x.m]=directOf(m,x.m,w));
  const cur=under.map(x=>directOf(m,x.m,w-1)), last=under.map(x=>directOf(m,x.m,m.weeks));
  up.items.forEach(it=>{
    const x=f.volume.find(v=>v.m===it.m);
    is(it.was,before[it.m],it.m+' before');
    ok(it.to-it.was>=Math.min(2,x.mev-x.v),it.m+' gets less than it lacks (up to two): '+(it.to-it.was));
  });
  const ws=wsOf(m), undo=A.weeklyApply(up);
  ok(undo,'apply did nothing');
  up.items.forEach(it=>is(directOf(m,it.m,w),it.to,it.m+': the card said '+it.to));
  is(under.map(x=>directOf(m,x.m,w-1)),cur,'the week being trained was changed');
  is(under.map(x=>directOf(m,x.m,m.weeks)),under.map(x=>{const it=up.items.find(i=>i.m===x.m);return last[under.indexOf(x)]+it.to-it.was}),'carried to the end of the block');
  ok(A.weeklyUndo(undo),'undo refused on an untouched plan');
  is(wsOf(m),ws,'undo did not put the plan back exactly');
});
/* What Ivan saw (audit U10): "+2 sets: back, biceps, calves, chest, hamstrings,
   quads, side delts, triceps · these muscles got less than MEV this week" under
   "No workouts logged this week". The same real block and the thin real week:
   the sets decision is there when the week was trained, and gone for a week
   with no workout in it (the week after the last imported session). */
t('a week with no workout gets no "+2 sets" decision: the muscles were missed, the plan is not thin',()=>{
  const m=blockFromReal();
  ok(A.weeklyDecisions(A.weeklyFacts(thin.from)).some(d=>d.kind==='setsUp'),'the trained thin week lost its decision');
  const empty=plus(dates[dates.length-1],1), f=A.weeklyFacts(empty);
  is(f.sessions.done,0,'the week after the last session has a workout');
  ok(f.volume.length&&f.volume.every(x=>x.v===0&&x.v<x.mev),'the empty week is not under MEV everywhere — the check would be vacuous');
  is(A.weeklyDecisions(f).filter(d=>d.kind==='setsUp'||d.kind==='setsDown'),[],'sets decided for a week with no workout');
  is(A.weeklySummary(f,[]).bad.map(x=>x.k),['weekly.noWorkouts']);
});
t('undo refuses, writing nothing, once the plan has moved on',()=>{
  const m=blockFromReal(), up=A.weeklyDecisions(A.weeklyFacts(thin.from)).find(d=>d.kind==='setsUp');
  const undo=A.weeklyApply(up);
  const sl=m.days[undo.slots[0].di].slots[undo.slots[0].si];
  sl.exId=A.CAT.find(e=>e.id!==sl.exId).id;                   // the movement was swapped since
  const ws=wsOf(m);
  ok(!A.weeklyUndo(undo),'undo wrote over a swapped slot');
  is(wsOf(m),ws,'a refused undo changed the plan');
  ok(!A.weeklyUndo(null),'nothing to undo, yet true');
});
t('a muscle above MRV loses the sets above it, as many as its slots can give',()=>{
  const m=blockFromReal(), f=A.weeklyFacts(best.from), w=A.mesoWeek(m)+1;
  /* Make one real muscle over its ceiling the way a lifter would: more sets. */
  const k=f.volume[0].m; f.volume[0].v=f.volume[0].mrv+3;
  const d=A.weeklyDecisions(f).find(x=>x.kind==='setsDown');
  const it=d&&d.items.find(x=>x.m===k);
  ok(it,'no decision for a muscle 3 sets above MRV');
  /* What the slots can give: every set but the last one of each. */
  const room=m.days.reduce((a,dd,di)=>a+dd.slots.reduce((b,sl,si)=>{const ex=A.exById(sl.exId);
    return b+(ex&&ex.pri.includes(k)?A.plannedSets(m,di,si,w)-1:0)},0),0);
  is(it.was-it.to,Math.min(3,room),'the sets above MRV, within what the slots hold');
  is(it.was,directOf(m,k,w),'before');
});
t('the pace against the phase band: inside ok, the wrong way bad, too fast or slow warn — property over 2000 cases',()=>{
  for(let i=0;i<2000;i++){
    const sign=[-1,1][i%2], a=+(0.05+Math.random()*1.15).toFixed(2), b=+(a+0.05+Math.random()*0.75).toFixed(2);   // a phase band is never 0–0: that is no direction to be wrong about (1 run in ~150 drew it)
    const lo=sign<0?-b:a, hi=sign<0?-a:b, pace=+((Math.random()*4-2)).toFixed(2);
    const want=pace>=lo&&pace<=hi?'ok':(pace*sign<0?'bad':'warn');
    is(A.weeklyPaceState({pace,lo,hi}),want,JSON.stringify({pace,lo,hi}));
  }
  is(A.weeklyPaceState({pace:-0.3,lo:null,hi:null}),null,'no band, no verdict');
});
t('the food log for the week: days with records, finished days, days that count — property over 300 generated weeks',()=>{
  const keep={log:A.ST.food.log,days:A.ST.food.days};
  try{for(let r=0;r<300;r++){
    const from=plus(A.today(),-7-Math.floor(Math.random()*30)), log=[], days={};
    let logged=0,counted=0;
    for(let i=0;i<7;i++){
      const d=plus(from,i), n=Math.floor(Math.random()*3);
      for(let j=0;j<n;j++)log.push({id:'f'+r+i+j,date:d,name:'x',g:100,per:{kcal:200+j,p:10}});
      if(n&&Math.random()<0.3)days[d]={ok:false,by:'me'};
      if(n){logged++;if(!days[d])counted++}
    }
    A.ST.food.log=log; A.ST.food.days=days;
    is(A.weeklyFoodLog(from,plus(from,6)),{logged,counted,finished:7},from);
    const f=A.weeklyFood(from,plus(from,6));
    ok(counted>=4?f&&f.days===counted:f===null,'the verdict on '+counted+' counted days');
  }}finally{A.ST.food.log=keep.log;A.ST.food.days=keep.days}
});
t('each summary line names what it counts: the muscles and the lifts, as the facts have them',()=>{
  const s=A.weeklySummary(F,[]);
  const line=k=>s.good.concat(s.bad).find(x=>x.k===k);
  const inR=F.volume.filter(x=>x.v>=x.mev&&x.v<=x.mrv).map(x=>x.m);
  if(inR.length)is(line('weekly.inRange').mus,inR,'between MEV and MRV');
  const under=F.volume.filter(x=>x.v<x.mev).map(x=>x.m);
  if(under.length)is(line('weekly.underMev').mus,under,'under MEV');
  const up=F.lifts.filter(x=>x.state==='up').map(x=>x.ex);
  if(up.length)is(line('weekly.liftsUp').ex,up,'going up');
  ok(inR.length+under.length+up.length,'the real week names nothing — the check would be vacuous');
  /* A decision already does what the focus line would say. */
  const f2=JSON.parse(JSON.stringify(F)); f2.volume=[{m:'biceps',v:2,mev:8,mrv:20}];
  ok(A.weeklySummary(f2,[]).focus.some(x=>x.k==='weekly.focusUnder'),'no focus line without a decision');
  ok(!A.weeklySummary(f2,[{id:'setsUp',kind:'setsUp'}]).focus.some(x=>x.k==='weekly.focusUnder'),'the focus repeats the decision');
  f2.volume=[{m:'chest',v:26,mev:8,mrv:22}];
  ok(A.weeklySummary(f2,[]).focus.some(x=>x.k==='weekly.focusOver'),'no focus line over MRV without a decision');
  ok(!A.weeklySummary(f2,[{id:'setsDown',kind:'setsDown'}]).focus.some(x=>x.k==='weekly.focusOver'),'the focus repeats the decision to take sets off');
});
t('no decisions about sets when next week is the deload, or without a block',()=>{
  const m=blockFromReal();
  m.weeks=A.mesoWeek(m);                              // this week is the last hard one
  ok(!A.weeklyDecisions(A.weeklyFacts(best.from)).some(d=>d.kind!=='kcal'),'a set decision for a deload week');
  m.active=false;
  ok(!A.weeklyDecisions(A.weeklyFacts(best.from)).some(d=>d.kind!=='kcal'),'a set decision with no block');
});
t('the summary says only what the facts carry, and the request carries no photo, only a count',()=>{
  const s=A.weeklySummary(F);
  ok(!s.good.concat(s.bad).some(x=>/protein|sleep/i.test(x.k)),'protein or sleep with no food or watch data');
  const r=A.weeklyRequest(Object.assign({},F,{photos:[{date:best.from,poses:['front','side']}]}),[],'uk');
  is(r.facts.photos,{n:2});
  ok(W.weeklyBody(r),'the Worker refuses what the app sends');
});

/* ---------- the Worker ---------- */
const good=()=>JSON.parse(JSON.stringify(A.weeklyRequest(F,[{id:'setsUp',kind:'setsUp',from:2,items:[{m:'biceps',n:2,was:6,to:8},{m:'calves',n:1,was:4,to:5}]},{id:'kcal',kind:'kcal',was:2400,to:2300}],'uk')));
t('anything that is not the facts is refused',()=>{
  const m=fn=>{const x=good();fn(x);return x};
  ok(W.weeklyBody(good()),'a good body refused');
  const bad=[null,{},m(x=>x.week='last week'),m(x=>x.facts.note='болить коліно'),m(x=>x.facts.photos={n:1,data:'base64…'}),
    m(x=>x.facts.weight={trend:80,prev:81,pace:-0.4,target:null,name:'Іван'}),m(x=>x.facts.weight={trend:80,prev:81,pace:-9,target:null}),
    m(x=>x.facts.food={days:5,kcal:2000,p:100,goalKcal:null,goalP:null,items:['борщ']}),m(x=>x.facts.volume=[{m:'Груди',v:1,mev:8,mrv:20}]),
    m(x=>x.facts.lifts=[{ex:'Мій жим',prev:1,now:2,state:'up'}]),
    m(x=>x.facts.lifts=[{ex:'s_iso_lateral_row',prev:117.2,now:126.1,state:'great'}]),m(x=>x.facts.lifts=[{ex:'s_iso_lateral_row',prev:117.2,now:126.1,state:null}]),m(x=>x.facts.recovery={sleep:{now:30,norm:7},hrv:null,rhr:null}),
    m(x=>x.facts.decisions=[{id:'kcal',kind:'kcal',was:2400,to:2300,why:'x'}]),m(x=>x.facts.decisions=[{id:'setsDown',kind:'setsUp',from:2,items:[{m:'biceps',n:2,was:6,to:8}]}]),
    m(x=>x.facts.decisions[0].items=[]),m(x=>x.facts.decisions[0].items.push({m:'biceps',n:1,was:6,to:7})),m(x=>x.facts.decisions[0].items[0].m='Біцепс'),
    m(x=>x.facts.decisions[0].items[0].note='болить'),m(x=>x.facts.decisions[0].items[0].n=0),m(x=>x.facts.decisions[0].from=40),
    m(x=>x.facts.weight={trend:80,prev:81,pace:-0.4,target:null,lo:-0.8,hi:-0.4}),
    m(x=>x.facts.decisions=[{id:'delete',kind:'drop'}]),m(x=>x.facts.decisions.push({id:'kcal',kind:'kcal',was:1,to:2},{id:'kcal',kind:'kcal',was:1,to:2}))];
  bad.forEach((b,i)=>ok(W.weeklyBody(b)===null,'case '+i+' slipped through'));
});
const D=W.weeklyBody(good());
/* Audit T5: the prompt described the rule audit A4 removed ("this week vs the
   4 weeks before") and sent no verdict, so the AI could call a lift up that
   the screen calls holding. */
t('an old client that sends no state still gets its weekly summary, and the AI is told not to judge those lifts',()=>{
  /* What a client cached before this change sends: {ex, prev, now} only. */
  const old=good(); old.facts.lifts=[{ex:'s_iso_lateral_row',prev:117.2,now:126.1}];
  const d=W.weeklyBody(old);
  ok(d,'the Worker refuses an old client, which then loses its AI summary');
  ok(/a lift with no state: do not say whether it went up, held or went down/.test(W.weeklyPrompt(d)),'the prompt lets the AI guess a lift with no state from prev and now');
});
t('the weekly AI prompt describes the lift rule the screen uses and tells the AI to follow each lift\'s verdict',()=>{
  ok(W.weeklyBody(good()).facts.lifts.every(x=>/^(up|flat|down)$/.test(x.state)),'a lift went out with no verdict');
  const p=W.weeklyPrompt(D);
  ok(!/4 weeks before|four weeks/i.test(p),'the prompt still describes "this week vs the 4 weeks before"');
  ok(/last three sessions/.test(p)&&/three sessions before/.test(p),'the prompt does not say what the two numbers are');
  ok(/exactly as its state says/.test(p)&&/never judge it from the two numbers/.test(p),'the prompt does not tell the AI to follow the verdict');
});
t('the AI words only the three lists: a decision\'s own wording is never taken, any figure not in the facts throws the reply away',()=>{
  const r=g=>W.weeklyParse(JSON.stringify(Object.assign({good:[],bad:[],focus:['Додай сет біцепсу.']},g)),D);
  const x=r({decisions:[{id:'setsUp',text:'Ще 2 сети на біцепс з тижня 2.'}]});
  is(x,{good:[],bad:[],focus:['Додай сет біцепсу.']},'the decisions\' words came back');
  ok(r({good:['Біцепс: з 6 до 8 сетів.']}),'figures from a decision refused');
  ok(!r({good:['Біцепс: з 6 до 9 сетів.']}),'9 was never decided');
  ok(!r({focus:[]}),'a reply with no focus');
  ok(W.weeklyPrompt(D).indexOf('<decision id>')<0&&/JSON only: \{"good":\["\.\.\."\],"bad":\["\.\.\."\],"focus":\["\.\.\."\]\}$/.test(W.weeklyPrompt(D)),'the prompt still asks for the decisions\' wording');
});
function makeDB(){
  const weekly=new Map(), pushed=new Map(), prefs=new Map();
  const users=[{id:'u1',last_seen:Date.now()},{id:'u2',last_seen:Date.now()},{id:'u3',last_seen:Date.now()-30*864e5}];
  const subs=['u1','u2','u3'], settings={u1:'Europe/Oslo',u2:'Europe/Oslo',u3:'Europe/Oslo'};
  return{weekly,pushed,prefs,batch:async()=>{},
    prepare(sql){
      const st={args:[],bind(...a){st.args=a;return st}};
      st.first=async()=>{if(/FROM ai_weekly/.test(sql)){const r=weekly.get(st.args[0]+'|'+st.args[1]);return r?{body:r.body}:null}return null};
      st.run=async()=>{
        const a=st.args;
        if(/INSERT OR IGNORE INTO ai_weekly/.test(sql)){const k=a[0]+'|'+a[1];if(weekly.has(k))return{meta:{changes:0}};weekly.set(k,{body:a[3]});return{meta:{changes:1}}}
        if(/INSERT OR IGNORE INTO weekly_push/.test(sql)){const k=a[0]+'|'+a[1];if(pushed.has(k))return{meta:{changes:0}};pushed.set(k,a[2]);return{meta:{changes:1}}}
        if(/INSERT INTO weekly_prefs/.test(sql)){
          /* ON CONFLICT … DO UPDATE … WHERE excluded.at >= weekly_prefs.at, as SQLite does it. */
          const old=prefs.get(a[0]), row={dow:a[1],hour:a[2],tz:a[3],at:a[4]};
          if(!old||!/WHERE excluded\.at >= weekly_prefs\.at/.test(sql)||row.at>=old.at){prefs.set(a[0],row);return{meta:{changes:1}}}
          return{meta:{changes:0}};
        }
        return{meta:{changes:0}};
      };
      st.all=async()=>{
        if(/FROM push_subs/.test(sql)){
          const since=/u\.last_seen > \?1/.test(sql)?st.args[0]:-Infinity;
          return{results:subs.filter(id=>users.find(u=>u.id===id).last_seen>since).map(id=>{const p=prefs.get(id);
            return{user_id:id,tz:p?p.tz:settings[id],dow:p?p.dow:st.args[1],hour:p?p.hour:st.args[2]}})};
        }
        return{results:[]};
      };
      return st;
    }};
}
function dep(reply){
  const calls=[];
  return{calls,aiProviders:env=>env.on===false?[]:['claude'],aiHash:async()=>'h',
    json:(o,s)=>({status:s||200,body:o}),bad:(m,s)=>({status:s||400,body:{error:m}}),
    aiAsk:async(env,me,kind,prompt)=>{calls.push({kind,prompt});return reply}};
}
const goodReply={text:JSON.stringify({good:['Тиждень зроблено.'],bad:[],focus:['Додай сет біцепсу.']})};
t('recovery goes to the AI from the person\'s own files; with a day from Garmin\'s API in the week or the 30 days before it, it does not, and the report keeps it',async()=>{
  const from=best.from, was=A.ST.daily;
  try{
    /* 7 h every night of the week and of the 30 before it: now 7, usual 7. */
    const nights=()=>{const d={};for(let i=-30;i<7;i++)d[plus(from,i)]={sleep:{total:420}};return d};
    const sent=o=>{A.ST.daily=Object.assign(nights(),o);const f=A.weeklyFacts(from);is(f.recovery&&f.recovery.sleep,{now:7,norm:7},'the report');return A.weeklyRequest(f,[],'en').facts.recovery};
    const day=via=>({sleep:{total:420},via});
    is((sent({})||{}).sleep,{now:7,norm:7},'files only');
    for(const via of ['garmin_starter','garmin_personal'])for(const n of [0,6,-1,-30])is(sent({[plus(from,n)]:day(via)}),null,via+' day '+n);
    is((sent({[plus(from,-31)]:day('garmin_personal')})||{}).sleep,{now:7,norm:7},'a day nothing here is counted from');
  }finally{A.ST.daily=was}
});
t('one generation a week; a refused reply is not kept; no key and a bad body cost nothing',async()=>{
  let env={DB:makeDB()}, Dp=dep(goodReply);
  const a=await W.weeklyRoute(env,{id:'u1'},good(),Dp), b=await W.weeklyRoute(env,{id:'u1'},good(),Dp);
  ok(a.body.focus&&b.body.stored,'the second ask was not served from storage'); is(Dp.calls.length,1);
  is(a.body,{good:['Тиждень зроблено.'],bad:[],focus:['Додай сет біцепсу.']});
  env={DB:makeDB()};
  is((await W.weeklyRoute(env,{id:'u1'},good(),dep({text:'{"good":[],"bad":[],"focus":["97 сетів"]}'}))).body,{off:true,reason:'shape'});
  is(env.DB.weekly.size,0,'a refused reply was kept as the week\'s answer');
  Dp=dep(goodReply);
  is((await W.weeklyRoute({DB:makeDB(),on:false},{id:'u1'},good(),Dp)).body,{off:true,reason:'unset'});
  is((await W.weeklyRoute({DB:makeDB()},{id:'u1'},{week:'x'},Dp)).status,400); is(Dp.calls.length,0);
});
t('the report time: a sound choice is kept, a stale one does not undo a newer one, anything else is 400',async()=>{
  const env={DB:makeDB()}, Dp=dep({});
  is((await W.weeklyPrefsRoute(env,{id:'u1'},{dow:0,hour:7,tz:'Europe/Oslo',at:2000},Dp)).body,{ok:true});
  await W.weeklyPrefsRoute(env,{id:'u1'},{dow:5,hour:9,tz:'Europe/Oslo',at:1000},Dp);
  is(env.DB.prefs.get('u1').dow,0,'an older choice from another device won');
  const bad=[null,{},{dow:7,hour:7,tz:'UTC',at:1},{dow:1,hour:24,tz:'UTC',at:1},{dow:1,hour:7,tz:'Mars/Olympus',at:1},
    {dow:1,hour:7,tz:'../etc',at:1},{dow:'1',hour:7,tz:'UTC',at:1},{dow:1,hour:7,tz:'UTC',at:1,x:1}];
  for(const b of bad)is((await W.weeklyPrefsRoute(env,{id:'u1'},b,Dp)).status,400,JSON.stringify(b));
});
/* 2026-12-11 is a Friday, 2026-12-07 a Monday. Oslo is UTC+1 in December. */
t('one push at the chosen day and hour in the chosen time zone, Friday 18:00 without a choice, never twice',async()=>{
  const env={DB:makeDB()}, sent=[];
  const pdep={notify:async(e,u,msg)=>sent.push({u,msg}),L:(uk,en)=>({uk,en})};
  await W.weeklyPrefsRoute(env,{id:'u2'},{dow:0,hour:7,tz:'Europe/Oslo',at:1},dep({}));
  const real=Date.now;
  const at=s=>{Date.now=()=>Date.parse(s)};
  try{
    at('2026-12-07T06:30:00Z'); await W.runWeekly(env,'https://x',pdep);         // Monday 07:30 Oslo
    is(sent.map(x=>x.u),['u2'],'Monday 07:30: only the one who chose Monday 7');
    at('2026-12-11T06:30:00Z'); await W.runWeekly(env,'https://x',pdep);         // Friday 07:30 — Monday's hour, the wrong day
    is(sent.length,1,'the one who chose Monday 7 heard again on Friday at 7');
    at('2026-12-11T16:30:00Z'); await W.runWeekly(env,'https://x',pdep);         // Friday 17:30 — not yet
    is(sent.length,1,'pushed before 18:00');
    at('2026-12-11T17:15:00Z'); await W.runWeekly(env,'https://x',pdep);
    at('2026-12-11T17:30:00Z'); await W.runWeekly(env,'https://x',pdep);         // the cron again
    is(sent.map(x=>x.u),['u2','u1'],'u1 on Friday once; u3 has not opened the app in a month');
    is(sent[1].msg.url,'/?open=weekly'); is(sent[1].msg.tag,'weekly-2026-12-04','the week is keyed by its first day: Friday 4 to Thursday 10, the days before the report');
  }finally{Date.now=real}
});

for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* ---------- end to end ---------- */
let P=null;
try{P=await require('./probe.js').boot({lang:'uk',seed:'lifter'})}catch(e){console.log('FAIL boot: '+e.message);fail++}
if(!P)console.log('SKIP end-to-end: playwright is not installed here');
else{
  const e2e=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
  /* The fixture's block is in its last hard week, so next week is the deload
     and there is nothing to decide. A six-week block of the same days makes
     next week a hard one. */
  await P.page.evaluate(()=>{const m=ST.mesos.find(x=>x.active);m.weeks=6;
    m.days.forEach(d=>d.slots.forEach(s=>{while(s.ws.length<6)s.ws.push(s.ws[s.ws.length-1])}));save()});
  await P.screen("TAB='prog';NAV=[]",'[data-pg=week]');
  await e2e('the progress tab opens the report as a screen of its own, every part present',async()=>{
    await P.page.click('[data-pg=week]'); await P.page.waitForTimeout(200);
    is(await P.value("NAV[NAV.length-1].screen"),'weekly');
    ok(await P.page.$$eval('.k-screen .k-sec',els=>els.length)>=7,'fewer sections than the report has');
    ok(await P.says('.k-screen','Немає даних','No data'),'a part with no records does not say so');
  });
  await e2e('a decision is applied with one tap, says so, and stays applied after a reload',async()=>{
    ok(await P.value("document.querySelectorAll('.wk-apply').length")>=1,'no Apply on a week with muscles under MEV');
    const before=await P.value("JSON.stringify(ST.mesos.find(m=>m.active).days.map(d=>d.slots.map(s=>s.ws)))");
    await P.page.click('.wk-apply'); await P.page.waitForTimeout(200);
    ok(await P.value("JSON.stringify(ST.mesos.find(m=>m.active).days.map(d=>d.slots.map(s=>s.ws)))")!==before,'the plan did not change');
    const wk=await P.value("weeklyWindow(new Date()).from");
    ok(await P.value("Object.keys(ST.weekly['"+wk+"'].applied).length===1"),'not recorded');
    ok(await P.value("Object.keys((JSON.parse(localStorage.getItem(KEY)).weekly||{})['"+wk+"']&&JSON.parse(localStorage.getItem(KEY)).weekly['"+wk+"'].applied||{}).length===1"),'"Applied" was not saved the moment it was tapped');
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(700);
    await P.page.evaluate(()=>{TAB='prog';NAV=[{screen:'weekly',params:{}}];render()}); await P.page.waitForTimeout(150);
    ok(await P.says('.k-screen','Застосовано','Applied'),'"Applied" did not survive a reload');
  });
  await e2e('the focus names the muscles and shows each one\'s sets before → after',async()=>{
    /* Since 28 Dec the card's head counts the muscles and the sets ("More sets for 5 muscles: +9");
       each muscle is named in its own row under it, with its sets before → after. */
    const head=await P.value("(document.querySelector('.wk-dec')||{}).textContent||''");
    ok(/\+\d/.test(await P.value("(document.querySelector('.wk-dechead .k-label')||{}).textContent||''")),'the head does not say how many sets are added');
    const d=await P.value("JSON.stringify(weeklyDecShown(weeklyFacts(weeklyWindow(new Date()).from)).find(x=>x.kind!=='kcal'))");
    const dec=JSON.parse(d);
    for(const it of dec.items){
      const name=await P.value("tr(mn('"+it.m+"'))");
      ok(head.toLowerCase().indexOf(name.toLowerCase())>=0,'the plan card does not name '+name+': '+head);
      ok(await P.says('.k-screen',it.was+' → '+it.to,it.was+' → '+it.to),'no before → after for '+it.m);
    }
  });
  await e2e('undo puts the plan back exactly, and stays undone after a reload',async()=>{
    const wk=await P.value("weeklyWindow(new Date()).from");
    const id=await P.value("Object.keys(ST.weekly['"+wk+"'].applied)[0]");
    /* The slots as they were before Apply, kept by Apply itself. */
    const want=await P.value("JSON.stringify(ST.weekly['"+wk+"'].applied['"+id+"'].undo.slots.map(o=>o.ws))");
    const live="JSON.stringify(ST.weekly['"+wk+"'].applied['"+id+"'].undo.slots.map(o=>ST.mesos.find(m=>m.active).days[o.di].slots[o.si].ws))";
    ok(await P.value(live)!==want,'Apply left the slots as they were — undo would prove nothing');
    const map=await P.value("JSON.stringify(ST.weekly['"+wk+"'].applied['"+id+"'].undo.slots.map(o=>[o.di,o.si]))");
    await P.page.click('.wk-undo'); await P.page.waitForTimeout(200);
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(700);
    is(await P.value("JSON.stringify(JSON.parse('"+map+"').map(([d,s])=>ST.mesos.find(m=>m.active).days[d].slots[s].ws))"),want,'the plan after undo and a reload');
    is(await P.value("JSON.stringify(ST.weekly['"+wk+"'].applied['"+id+"'].undone)"),'true','undone did not survive a reload');
    await P.page.evaluate(()=>{TAB='prog';NAV=[{screen:'weekly',params:{}}];render()}); await P.page.waitForTimeout(150);
    ok(await P.value("document.querySelectorAll('.wk-apply').length")>=1,'no Apply after an undo');
  });
  await e2e('the week switcher steps back and forth in place, never past this week',async()=>{
    const cur=await P.value("weeklyWindow(new Date()).from"), depth=await P.value("NAV.length");
    ok(await P.value("document.querySelectorAll('.wk-step')[1].disabled"),'next week is open from this week');
    await P.page.click('.wk-step'); await P.page.waitForTimeout(150);
    is(await P.value("NAV[NAV.length-1].params.from"),await P.value("addDays('"+cur+"',-7)"),'one week back');
    is(await P.value("NAV.length"),depth,'stepping stacked a screen — Back would walk the weeks');
    await P.page.click('.wk-step:not([disabled]) >> nth=1'); await P.page.waitForTimeout(150);
    is(await P.value("JSON.stringify(NAV[NAV.length-1].params)"),'{}','back to this week');
  });
  await e2e('the radar\'s muscle names: at least 12 px drawn (11 in the detailed view), inside the chart, AA contrast on the card (recheck N2)',async()=>{
    const vp=P.page.viewportSize();
    for(const [mode,scheme,width] of [['group','dark',375],['muscle','dark',375],['group','light',430],['muscle','light',390]]){
      await P.page.setViewportSize({width:width,height:vp.height}); await P.page.emulateMedia({colorScheme:scheme});
      await P.page.evaluate(m=>{ST.settings.distMode=m;viewSet('mus.look','radar');TAB='prog';NAV=[{screen:'weekly',params:{}}];render()},mode);
      await P.page.waitForTimeout(150);
      const r=JSON.parse(await P.value(`JSON.stringify((function(){
        const svg=document.querySelector('.rdr'); if(!svg)return null;
        const k=svg.getScreenCTM().a, box=svg.getBoundingClientRect();
        const rgb=c=>c.match(/[\\d.]+/g).slice(0,3).map(Number);
        const lum=c=>{const v=rgb(c).map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]};
        let bgEl=svg; while(bgEl&&(getComputedStyle(bgEl).backgroundColor==='rgba(0, 0, 0, 0)'||getComputedStyle(bgEl).backgroundColor==='transparent'))bgEl=bgEl.parentElement;
        const bg=getComputedStyle(bgEl||document.body).backgroundColor;
        return [...svg.querySelectorAll('.rdrname')].map(e=>{const b=e.getBoundingClientRect(),c=getComputedStyle(e);
          const L1=lum(c.fill),L2=lum(bg);
          return{t:e.textContent,px:parseFloat(c.fontSize)*k,in:b.left>=box.left-0.5&&b.right<=box.right+0.5&&b.top>=box.top-0.5&&b.bottom<=box.bottom+0.5,
            cr:(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05)}});
      })())`));
      const what=mode+' '+scheme+' '+width;
      ok(r&&r.length>=3,what+': no radar names on the report');
      const min=mode==='muscle'?11:12;
      r.forEach(x=>{
        ok(x.px>=min-0.05,what+': "'+x.t+'" is drawn at '+x.px.toFixed(1)+' px');
        ok(x.in,what+': "'+x.t+'" runs out of the chart');
        ok(x.cr>=4.5,what+': "'+x.t+'" contrast '+x.cr.toFixed(2));
      });
    }
    await P.page.evaluate(()=>{ST.settings.distMode='group';viewSet('mus.look','zones')});
    await P.page.setViewportSize(vp); await P.page.emulateMedia({colorScheme:null});
  });
  await e2e('the zone bars\' names, states and sets: at least 12 px, inside their row, AA contrast on the card (recheck N2, carried from the radar)',async()=>{
    const vp=P.page.viewportSize();
    for(const [mode,scheme,width] of [['group','dark',375],['muscle','dark',375],['group','light',430],['muscle','light',390]]){
      await P.page.setViewportSize({width:width,height:vp.height}); await P.page.emulateMedia({colorScheme:scheme});
      await P.page.evaluate(m=>{ST.settings.distMode=m;viewSet('mus.look','zones');TAB='prog';NAV=[{screen:'weekly',params:{}}];render()},mode);
      await P.page.waitForTimeout(150);
      const r=JSON.parse(await P.value(`JSON.stringify((function(){
        const card=document.querySelector('#dzcard'); if(!card)return null;
        const rgb=c=>c.match(/[\\d.]+/g).slice(0,3).map(Number);
        const lum=c=>{const v=rgb(c).map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]};
        return [...card.querySelectorAll('.dz-row')].map(row=>{
          let bgEl=row; while(bgEl&&(getComputedStyle(bgEl).backgroundColor==='rgba(0, 0, 0, 0)'||getComputedStyle(bgEl).backgroundColor==='transparent'))bgEl=bgEl.parentElement;
          const bg=getComputedStyle(bgEl||document.body).backgroundColor, rb=row.getBoundingClientRect();
          return [...row.querySelectorAll('.dz-name,.dz-st,.dz-n')].map(e=>{const b=e.getBoundingClientRect(),c=getComputedStyle(e);
            const L1=lum(c.color),L2=lum(bg);
            return{t:e.textContent,px:parseFloat(c.fontSize),in:b.left>=rb.left-0.5&&b.right<=rb.right+0.5,
              cr:(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05)}});
        }).flat();
      })())`));
      const what=mode+' '+scheme+' '+width;
      ok(r&&r.length>=9,what+': no zone bars on the report');
      r.forEach(x=>{
        ok(x.px>=12-0.05,what+': "'+x.t+'" is drawn at '+x.px.toFixed(1)+' px');
        ok(x.in,what+': "'+x.t+'" runs out of its row');
        ok(x.cr>=4.5,what+': "'+x.t+'" contrast '+x.cr.toFixed(2));
      });
    }
    await P.page.evaluate(()=>{ST.settings.distMode='group'});
    await P.page.setViewportSize(vp); await P.page.emulateMedia({colorScheme:null});
  });
  await e2e('the source line closes the report, and its end clears the tab bar',async()=>{
    is(await P.value("document.querySelector('.k-body').lastElementChild.id"),'wksrc');
    await P.page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight)); await P.page.waitForTimeout(150);
    const gap=await P.value("document.querySelector('nav.tabbar').getBoundingClientRect().top-document.getElementById('wksrc').getBoundingClientRect().bottom");
    ok(gap>=0,'the last line is '+(-gap)+' px under the tab bar');
  });
  await e2e('the report time is a choice in a popup, kept after a reload, and sent to the server',async()=>{
    await P.page.evaluate(()=>{CL().token='t';CL().user={id:'u'};window.__prefs=null;
      window.api=async(p,o)=>{if(p==='ai/weekly-prefs')window.__prefs=o.body;return{}}});
    await P.page.evaluate(()=>weeklyWhen()); await P.page.waitForTimeout(150);
    ok(!(await P.page.$('#scrim input')),'the popup takes typing');
    await P.page.evaluate(()=>weeklyWhenDay(0)); await P.page.evaluate(()=>weeklyWhenHour(8)); await P.page.waitForTimeout(100);
    is(await P.value("JSON.stringify(window.__prefs&&{d:window.__prefs.dow,h:window.__prefs.hour})"),JSON.stringify({d:0,h:8}));
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(700);
    is(await P.value("JSON.stringify(weeklyPref())"),JSON.stringify({dow:0,hour:8}));
  });
  await e2e('the archive opens an earlier week, with the week before under each figure',async()=>{
    await P.page.evaluate(()=>{if(typeof closeSheet==='function')closeSheet();TAB='prog';NAV=[{screen:'weeklyArchive',params:{}}];render()}); await P.page.waitForTimeout(150);
    const n=await P.value("document.querySelectorAll('.k-screen button.k-row').length");
    ok(n>=1,'the archive is empty on a fixture with weeks of training');
    await P.page.click('.k-screen button.k-row'); await P.page.waitForTimeout(200);
    is(await P.value("NAV[NAV.length-1].screen"),'weekly');
    ok(await P.value("!!NAV[NAV.length-1].params.from"),'opened the current week, not the chosen one');
  });
  await e2e('in English nothing on the report is left in Cyrillic',async()=>{
    await P.page.evaluate(()=>{ST.settings.lang='en';save();TAB='prog';NAV=[{screen:'weekly',params:{}}];render()}); await P.page.waitForTimeout(200);
    const cyr=await P.value("(document.querySelector('.k-screen').innerText.match(/[\\u0400-\\u04FF]+/g)||[]).join(' ')");
    is(cyr,'','Cyrillic on the English report');
  });
  await e2e('the screens draw without errors',async()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
}
console.log('');console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
