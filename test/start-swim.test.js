/* OVERHUMAN — swimming in the plan to a start (domain/start-plan.js, domain/start-free.js; Ivan, 28 Dec, of the picture
   swim-2026-12-28: «Все виглядає топ, публікуй»)
   Every expected figure is worked out by hand beside its test: a critical swim speed of 1.0 m/s is 1:40 per 100 m, a piece at
   95–100 % of it is 0.95–1.0 m/s, so 100 m take 100–105 s; the swim from nothing is the table of S475 added up.
     node test/start-swim.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,addDays,calAll,prepGet,stpOn,stpMake,stpSizes,stpKm,stpGoal,stpBase,stpBy,stfC25k,stfC25kMake,stfC25kAgain,stfTop,stwAbs,STF_SWIM0,STP_SPORTS';
const T='2026-12-14';      // a Monday
let X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
/* twelve weeks of 1.2, 1.5 and 2 km on Tuesday, Thursday and Sunday, 22 minutes a kilometre: 4.7 km a week, 2 km the longest */
function swims(){
  for(let w=0;w<12;w++)[[1,1.2],[3,1.5],[6,2]].forEach(([d,km],i)=>X.ST.activities.push({id:'s'+w+'-'+i,type:'swim',date:day(-7*(w+1)+d),dist:km,dur:km*22,source:'garmin'}));
  X.ST.activities.sort((a,b)=>a.date<b.date?1:-1);
}
const css=v=>{X.ST.thr={c:{id:'c',kind:'css',sport:'swim',v:v,from:'2026-01-01',at:1,src:'typed',off:false}}};
const flat=st=>[].concat(...st.map(x=>Array.isArray(x[1])?Array.from({length:x[0]},()=>x[1]).flat():[x]));
const metres=st=>flat(st).filter(x=>x[4]==='m').reduce((a,x)=>a+x[1],0);
const plan=(km,weeks)=>X.stpMake({sport:'swim',km:km,date:day(7*weeks),days:[1,3,6],size:'easy',pain:false,name:''});
const slots=p=>[].concat(...p.weeks.map(w=>w.slots||[]));

/* ---------- what is done, and the goals ---------- */
t('swimming is a sport a plan can be made for, its usual week and longest swim read off the swims',()=>{
  X.fresh(T);swims();ok(X.STP_SPORTS.indexOf('swim')>=0);
  const B=X.stpBase('swim');is([B.week,B.long,B.n,B.held],[4.7,2,36,12]);
});
/* S473: the 1.9 km row is [1.9, 1 week of taper, 4 km least week, 1.2 km least longest, then 6/2.2, 8/2.6, 10.5/3] */
t('the goals are the swims of the four triathlons, each with its least week and longest swim',()=>{
  X.fresh(T);const g=X.stpGoal('swim',1.9);is([g.km,g.taper,g.week,g.long,g.easy.week,g.mid.long,g.hard.week],[1.9,1,4,1.2,6,2.6,10.5]);
  is([.75,1.5,3.8].map(k=>X.stpGoal('swim',k).week),[1.5,3,6]);is(X.stpGoal('swim',5),null,'past the full distance');
});

/* ---------- led by the critical swim speed ---------- */
t('with a critical swim speed the swims are led by pace, and the calendar aims them at it',()=>{
  X.fresh(T);swims();css(1);is(X.stpBy('swim',T),'pace');
  const p=plan(1.9,12);ok(p,'no plan');is(p.by,{swim:'pace'});
  const e=X.calAll().find(x=>x.prep&&x.prep.id===p.id&&x.kind==='easy');ok(e&&e.steps,'an easy swim with steps');is(e.steps[0].tgt.m,'css','the target is the swim threshold, not the run pace');
});
/* a long swim at 80–88 %: 0.84 m/s; 1.1 km take 1100 / 0.84 = 1309.5 s, 21.8 minutes, 22. An easy swim has its drills since
   29 Dec (test/swim-drills.test.js); its swum parts keep the same aim. */
t('a long swim takes the time of its metres at the middle of 80–88 % of the swim threshold',()=>{
  X.fresh(T);swims();css(1);const p=plan(1.9,12);
  slots(p).filter(s=>s.k==='long'&&!s.f).forEach(s=>{is(s.st,[['work',Math.round(s.km*1000),80,88,'m']]);is(s.min,Math.round(s.km*1000/.84/60),s.km+' km')});
  slots(p).filter(s=>s.k==='easy').forEach(s=>{is(metres(s.st),Math.round(s.km*1000),s.km+' km');flat(s.st).filter(x=>x[0]!=='rest'&&!x[5]).forEach(x=>is([x[2],x[3]],[80,88]))});
});
/* since 30 Dec (Ivan, of the picture plavannia: «Так, будуй усе»; S1130): hundreds at the threshold with 15 s, 200 m with 20 s and
   400 m with 30 s four to six seconds slower: of 100 s for 100 m that is 100/106 = 94 % to 100/104 = 96 % */
t('fast work is pieces of 100, 200 or 400 m that change from week to week, the rest easy before and after',()=>{
  X.fresh(T);swims();css(1);const p=plan(1.9,12), fast=slots(p).filter(s=>s.f==='key');ok(fast.length>3,'fast swims '+fast.length);const seen={};
  fast.forEach(s=>{const r=s.st.find(x=>Array.isArray(x[1])&&!x[1][0][5]);ok(r,'no repeat');const m=r[1][0][1];seen[m]=1;
    is(r[1],[['work',m].concat(m===100?[98,102]:[94,96],['m']),['rest',{100:15,200:20,400:30}[m]]]);ok(r[0]*m>=400&&r[0]*m<=s.km*600,'the set is at most 60 % of the swim');
    is(metres(s.st),Math.round(s.km*1000),'the metres add up to the swim');is(s.hard,Math.round(m*r[0]/(m===100?1:.95)),'seconds of fast work')});
  ok(seen[100]&&seen[200],Object.keys(seen).join());
});
/* the last two weeks before the taper: three of 30 % and two of 45 % of the start's distance, at 85-90 % with 30 s */
t('the long swims before a start are swum in pieces of its distance',()=>{
  X.fresh(T);swims();css(1);const p=plan(1.9,12), l=slots(p).filter(s=>s.f==='steady');ok(l.length,'none');
  l.forEach(s=>{const r=s.st.find(x=>Array.isArray(x[1]));ok(r[0]===2&&r[1][0][1]===900||r[0]<=3&&r[1][0][1]===600,r[0]+' x '+r[1][0][1]);is(r[1][0].slice(2),[85,90,'m']);is(r[1][1],['rest',30]);is(metres(s.st),Math.round(s.km*1000))});
});
t('the pace of a piece in the person\'s numbers: 95–100 % of 1.0 m/s is 100 to 105 seconds per 100 m',()=>{
  X.fresh(T);css(1);const r=X.stwAbs({m:'css',lo:95,hi:100},'swim',T);is([Math.round(100/r.hi),Math.round(100/r.lo)],[100,105]);
});

/* ---------- without one ---------- */
t('without a critical swim speed the swims go by feel and the pieces carry no pace',()=>{
  X.fresh(T);swims();is(X.stpBy('swim',T),'min');const p=plan(1.9,12);ok(p,'no plan');is(p.by,{swim:'min'});
  const f=slots(p).filter(s=>s.f==='key');ok(f.length,'no fast swim');f.forEach(s=>{const r=s.st.find(x=>Array.isArray(x[1])&&!x[1][0][5]);is(r[1][0].slice(2),[null,null,'m'])});
  slots(p).filter(s=>s.k==='easy').forEach(s=>{is(s.zone,2);flat(s.st).forEach(x=>ok(x[2]==null,'a pace in a swim by feel'))});
});

/* ---------- from nothing ---------- */
/* S475, a week's three sessions alike: 8×25=200, 10×25=250, 6×50=300, 8×50=400, 5×100=500, 6×100=600, 4×200=800, 3×300=900, 2×500=1000, 1000;
   since 29 Dec with the drill first (S595): 2 × 25 m in weeks 1–4, 4 × 25 m from week 5 with 100 m easy before it:
   250, 300, 350, 450, 700, 800, 1000, 1100, 1200, 1200 */
t('from nothing: ten weeks of three pool sessions, from 8 × 25 m to 1000 m without stopping',()=>{
  X.fresh(T);const W=X.stfC25k(T,[1,3,5],1,'swim');is(W.length,10);
  is(W.map(w=>Math.round(w.slots[0].km*1000)),[250,300,350,450,700,800,1000,1100,1200,1200]);
  is(W.map(X.stfTop),[25,25,50,50,100,100,200,300,500,1000]);
  W.forEach(w=>{is(w.slots.map(s=>[s.d,s.sp,s.k,s.f]),[[1,'swim','easy','learn'],[3,'swim','easy','learn'],[5,'swim','easy','learn']]);is(metres(w.slots[0].st),Math.round(w.slots[0].km*1000))});
  is(W[0].slots[0].st,[[2,[['work',25,null,null,'m',{dr:'bbb'}],['rest',20]]],[8,[['work',25,null,null,'m'],['rest',40]]]]);
  is(W[9].slots[1].st,[['warm',100,null,null,'m'],[4,[['work',25,null,null,'m',{dr:'catchup'}],['rest',20]]],['work',1000,null,null,'m']]);
});
/* made on a Monday, ten weeks end on the 70th day, a Sunday */
t('a person who never swam gets the plan; it is the swim plan in force and leaves running alone',()=>{
  X.fresh(T);const p=X.stfC25kMake([1,3,5],'swim');ok(p,'no plan');is([p.free,p.sports,p.goal.km,p.weeks.length,p.to],['c25k',['swim'],1,10,day(69)]);
  is(X.stpOn('swim').id,p.id);is(X.stpOn('run'),null);
  const e=X.calAll().filter(x=>x.prep&&x.prep.id===p.id).sort((a,b)=>a.date<b.date?-1:1);is([e[0].date,e[0].sport,e[0].dist],[day(1),'swim',.25]);
});
/* on day 9 the swimmer is in week 2: it comes again from day 14, and eleven weeks end on day 76 */
t('a week of the swim done again: the next week is the same and every later week one week later',()=>{
  X.fresh(T);const p=X.stfC25kMake([0,2,4],'swim');X.at(day(9));const a=X.stfC25kAgain(X.prepGet(p.id));
  is(a.weeks.length,11);is(a.weeks.map(X.stfTop),[25,25,25,50,50,100,100,200,300,500,1000]);is(a.to,day(76));
});

(async function(){
  for(const [n,f] of L){try{f();pass++;console.log('PASS',n)}catch(e){fail++;console.log('FAIL',n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
