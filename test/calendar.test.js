/* OVERHUMAN — the training calendar (domain/calendar.js): plans, what was done of them, a pause or a shift
   Spec: docs/redesign/calendar.md 2–4, docs/team/specs/bike.md 2.8. The sync between two phones is in test/sync.test.js.
   Loads were worked out apart from the app, second by second in Python: sweet spot 73.332, short hard 61.358, easy 12.5.
   The activities are a Garmin history (test/fixtures/made/garmin.json).
     node test/calendar.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/endur-stats.js',
  'domain/thresholds.js','domain/train-load.js','domain/fuel.js','domain/workout-build.js','domain/swim-drills.js','domain/calendar.js'];
let NOW=new Date(2026,11,10,9,0,0).getTime();
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...new Set([...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__a={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__a;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const near=(a,b,m)=>{if(!(Math.abs(a-b)<0.01))throw new Error((m||'')+' got '+a+' want '+b)};
const T='2026-12-10', day=n=>A.addDays(T,n);
const fresh=()=>{A.ST=A.blank();A.ST.activities=[];A.ST.sessions=[];A.ST.daily={};A.ST.profile.born=1986;
  A.ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2020-01-01',at:1,src:'typed',off:false}};return A.ST};
const act=(x)=>{const a=Object.assign({id:'a'+A.ST.activities.length,type:'bike',date:T,source:'garmin'},x);A.ST.activities.push(a);return a};
const at=(ms,f)=>{const was=NOW;NOW=ms;try{return f()}finally{NOW=was}};
const D=(y,m,d)=>new Date(y,m-1,d,9).getTime();
/* a plan for a day that is now behind: put while it was still ahead */
const put=(p,w)=>at(new Date(p.date+'T00:30:00').getTime()-864e5*30,()=>A.calPut(p,w));

t('an entry carries every field, is stamped, and lives in the saved state',()=>{
  fresh();const x=A.calPut({date:day(3),sport:'bike',kind:'tempo',dur:45,zone:3,name:'Tempo'});
  is(Object.keys(x).sort(),['at','by','date','dist','dur','fact','id','kind','meso','name','note','off','prep','ser','skip','sport','src','stages','stw','steps','sub','t','zone'].sort());
  is(Object.values(x).includes(undefined),false);is(JSON.parse(mem['overhuman.v1']).cal[x.id],x);if(!(x.at>0))throw new Error('no stamp')});
t('a day behind, a day that does not exist and a sport nobody knows are not plans',()=>{
  fresh();is([A.calPut({date:day(-1),sport:'bike'}),A.calPut({date:'2026-02-30',sport:'bike'}),A.calPut({date:day(1),sport:'chess'}),A.calPut({date:day(1),sport:'bike',kind:'x'})],[null,null,null,null]);
  is(A.calList().length,0)});
t('a workout is planned as a copy: the library changing later does not change it',()=>{
  fresh();const w=A.stwFromTpl('sweetspot','bike'),x=A.calPut({date:day(2),name:'SS'},w);w.steps[0].dur.v=1;is(x.steps[0].dur.v,600);is([x.src,x.sport,x.name],['stw','bike','SS'])});
t('a gym day put on a date from two phones is one entry',()=>{
  fresh();A.calPut({date:day(1),meso:{id:'M',w:2,d:0}});A.calPut({date:day(3),meso:{id:'M',w:2,d:0}});is(A.calList().map(x=>[x.id,x.date]),[['m:M:2:0',day(3)]])});
t('moved, skipped and brought back, switched off: each a later decision, nothing removed',()=>{
  fresh();const id=A.calPut({date:day(1),sport:'run',dur:40}).id;let a=A.calGet(id).at;
  const later=x=>{if(!(x.at>a))throw new Error('not later');a=x.at};
  later(A.calMove(id,day(4),600));is([A.calGet(id).date,A.calGet(id).t],[day(4),600]);is(A.calMove(id,day(-2)),null);
  later(A.calSkip(id,true));is(A.calStatus(A.calGet(id)),'skipped');later(A.calSkip(id,false));is(A.calStatus(A.calGet(id)),'planned');
  later(A.calOff(id));is([A.calGet(id),A.calList().length,!!A.ST.cal[id]],[null,0,true])});
t('eight weekly runs over New Year; this one and the later ones move by a day, the earlier stay',()=>{
  fresh();const s=A.calSeries({date:day(0),sport:'run',kind:'easy',dur:40},8);
  is(s.map(x=>x.date),['2026-12-10','2026-12-17','2026-12-24','2026-12-31','2027-01-07','2027-01-14','2027-01-21','2027-01-28']);
  A.calSerSet(s[3].id,{date:'2027-01-01',dur:50});
  is(A.calList().map(x=>x.date+' '+x.dur),['2026-12-10 40','2026-12-17 40','2026-12-24 40','2027-01-01 50','2027-01-08 50','2027-01-15 50','2027-01-22 50','2027-01-29 50']);
  is(A.calSeries({date:day(0),sport:'run'},500).length,26)});

/* ---------- how much ---------- */
t('the planned load of a ride is what the ride written that way would give',()=>{
  fresh();[['sweetspot',73.332,71],['vo2',61.358,50],['recovery',12.5,30]].forEach(([k,l,m])=>{const p=A.calPlan(A.calPut({date:day(1)},A.stwFromTpl(k,'bike')));near(p.load,l,k);is(p.min,m,k)})});
t('every bike template ridden exactly as written is Done',()=>{
  Object.keys(A.STW_TPL).filter(k=>A.STW_TPL[k].sports.includes('bike')).forEach(k=>{fresh();const w=A.stwFromTpl(k,'bike'),x=A.calPut({date:T},w);
    act({dur:A.stwTotals(w).sec/60,np:A.stwWeighted(A.stwFlat(w.steps).map(s=>({f:A.stwF(s.tgt),sec:s.dur.v})))*250});is(A.calStatus(x),'done',k);near(A.calLink(T).by[x.id].share,1,k)})});
t('a simple workout in a zone; with no zone, the middle of six weeks; with no history, not known',()=>{
  fresh();near(A.calPlan(A.calPut({date:day(1),sport:'bike',dur:60,zone:2})).load,(0.655*0.655)*100);
  is(A.calPlan(A.calPut({date:day(1),sport:'bike',dur:60})).load,null);
  [[10,125],[20,200],[30,250],[50,250]].forEach(([n,w])=>act({date:day(-n),dur:60,np:w}));    /* 25, 64, 100 an hour; the fourth is older than six weeks */
  near(A.calPlan(A.calPut({date:day(1),sport:'bike',dur:90})).load,96)});

/* ---------- plan and done ---------- */
t('49 % is not this workout, 50 and 79 partly, 80, 100 and 120 done, 121 over',()=>{
  [[49,'missed',1],[50,'partial',0],[79,'partial',0],[80,'done',0],[100,'done',0],[120,'done',0],[121,'more',0]].forEach(([p,st,loose])=>{
    fresh();const x=put({date:day(-1),sport:'other',dur:100});act({type:'hike',date:day(-1),dur:p});is([A.calStatus(x),A.calLink(day(-1)).loose.length],[st,loose],p+' %')})});
t('another sport and another day do not count; today is not missed yet',()=>{
  fresh();const x=put({date:day(-1),sport:'run',dur:40}),y=A.calPut({date:T,sport:'run',dur:40});act({type:'bike',date:day(-1),dur:40});act({type:'run',date:day(-2),dur:40});
  is([A.calStatus(x),A.calStatus(y)],['missed','today'])});
t('two rides that fit one plan: asked, not guessed; the answer holds, "none of them" too',()=>{
  fresh();const x=put({date:day(-1),sport:'bike',dur:60});act({id:'r1',date:day(-1),dur:60});act({id:'r2',date:day(-1),dur:55});
  is([A.calStatus(x),A.calLink(day(-1)).by[x.id].ask.map(f=>f.id),A.calLink(day(-1)).loose.length],['ask',['r1','r2'],0]);
  A.calFact(x.id,{k:'act',id:'r2'});is([A.calStatus(A.calGet(x.id)),A.calLink(day(-1)).loose.map(f=>f.id)],['done',['r1']]);
  A.calFact(x.id,false);is([A.calStatus(A.calGet(x.id)),A.calLink(day(-1)).loose.length],['missed',2]);
  A.calFact(x.id,null);is(A.calStatus(A.calGet(x.id)),'ask')});
t('a short ride to work is not taken for the plan, and the nearest in time is',()=>{
  fresh();const x=put({date:day(-1),sport:'bike',dur:90,t:17*60}),y=put({date:day(-1),sport:'bike',dur:60,t:7*60});
  act({id:'w',date:day(-1),dur:12,t:'16:58'});act({id:'eve',date:day(-1),dur:88,t:'17:20'});act({id:'mor',date:day(-1),dur:61,t:'07:05'});
  const l=A.calLink(day(-1));is([l.by[x.id].fact.id,l.by[y.id].fact.id,l.loose.map(f=>f.id)],['eve','mor',['w']])});
t('a ride given by hand to the plan of the day before does not answer today\'s plan as well',()=>{
  fresh();const x=put({date:day(-2),sport:'bike',dur:60}),y=put({date:day(-1),sport:'bike',dur:60});act({id:'r',date:day(-1),dur:60});is(A.calStatus(y),'done');
  A.calFact(x.id,{k:'act',id:'r'});is([A.calStatus(A.calGet(x.id)),A.calStatus(A.calGet(y.id))],['done','missed']);is(A.calItems(day(-1),day(-1)).map(i=>!!i.plan),[true])});
t('a gym day answers by the program itself, whatever day it was done on',()=>{
  fresh();const x=put({date:day(-2),meso:{id:'M',w:1,d:0}});A.ST.sessions.push({id:'s1',date:day(-1),mesoId:'M',week:1,dayIdx:0,entries:[]});A.save();
  is(A.calStatus(x),'done');is(A.calItems(day(-3),T).map(i=>[!!i.plan,i.fact&&i.fact.id]),[[true,'s1']])});

/* ---------- on a history of 31 months ---------- */
const HIST=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/made/garmin.json'),'utf8'));
let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%n};
t('400 random weeks of rides with random plans: every plan and every workout stands there exactly once',()=>{
  fresh();A.ST.activities=HIST.acts.map((a,i)=>Object.assign({id:'g'+i},a));A.ST.sessions=[];
  const first=HIST.from;let seen=0,asks=0,links=0;
  for(let i=0;i<400;i++){const a=HIST.acts[Math.floor(rnd(HIST.acts.length*100)/100)],d=i%4?a.date:A.addDays(first,rnd(900));A.ST.cal['c'+i]={id:'c'+i,at:1,off:false,date:d,t:rnd(3)?null:rnd(1440),sport:i%4?A.actSport(a.type):['bike','run','swim'][i%3],sub:'',src:'free',kind:'easy',dur:20+rnd(100),dist:null,zone:rnd(6)||null,name:'',stw:'',steps:null,meso:null,note:'',ser:'',skip:!rnd(9),fact:null,by:null}}
  A.save();
  const all=A.calItems('2023-01-01','2027-01-01'), plans=all.filter(i=>i.plan).map(i=>i.plan.id), facts=all.flatMap(i=>i.fact?[i.fact.k+i.fact.id]:[]);
  is([plans.length,new Set(plans).size],[400,400]);is(facts.length,new Set(facts).size,'a workout twice');
  const asked=new Set(all.flatMap(i=>i.ask?i.ask.map(f=>f.k+f.id):[]));asked.forEach(k=>{if(facts.includes(k))throw new Error('asked and used: '+k)});
  is(facts.length+asked.size,A.calFacts('2023-01-01','2027-01-01').length,'a workout lost');
  all.forEach(i=>{if(i.ask)asks++;if(i.plan&&i.fact){links++;if(i.fact.sport!==i.plan.sport||i.fact.date!==i.plan.date||i.plan.skip)throw new Error('wrong link')}});
  if(links<50||asks<10)throw new Error('nothing to check: '+links+' '+asks);
  /* week by week it is the same picture */
  let n=0;for(let d=A.weekStart('2023-01-02');d<'2027-01-01';d=A.addDays(d,7))n+=A.calItems(d,A.addDays(d,6)).length;is(n,all.length+0)});
t('reading writes nothing',()=>{const s=JSON.stringify(A.ST);A.calItems('2023-01-01','2027-01-01');A.calPlannedLoad(T,day(60));A.calWeekSummary(A.weekStart(T));A.calPause(T,5,'shift');is(JSON.stringify(A.ST)===s,true);
  A.ST=A.blank();delete A.ST.cal;const b=JSON.stringify(A.ST);is([A.calItems(T,day(7)),A.calPlannedLoad(T,day(7))],[[],{}]);is(JSON.stringify(A.ST),b)});
t('the load ahead: a skipped one adds nothing, one not known says so, a done one is no longer ahead',()=>{
  fresh();A.calPut({date:day(1)},A.stwFromTpl('recovery','bike'));A.calPut({date:day(1),sport:'bike',dur:60,zone:2});A.calSkip(A.calPut({date:day(1),sport:'bike',dur:60,zone:5}).id,true);
  A.calPut({date:day(2),sport:'run',dur:30});A.calPut({date:T,sport:'other',dur:30});act({type:'hike',dur:30});
  const p=A.calPlannedLoad(T,day(7));is(Object.keys(p),[day(1),day(2)]);near(p[day(1)].total,12.5+42.9025);is([p[day(1)].known,p[day(2)].known,p[day(2)].total],[true,false,0])});
t('a week: planned against done, a skipped plan left out',()=>{
  fresh();const mon=A.weekStart(T);put({date:mon,sport:'other',dur:60});A.calSkip(put({date:A.addDays(mon,1),sport:'other',dur:500}).id,true);A.calPut({date:day(1),sport:'other',dur:90});
  act({type:'hike',date:mon,dur:55,dist:4});act({type:'walk',date:mon,dur:20,dist:1.5});
  const w=A.calWeekSummary(mon);is([w.plan.n,w.plan.min,w.done.n,w.done.min,w.done.dist],[2,150,2,75,5.5])});

/* ---------- pause and shift ---------- */
const plan=()=>{fresh();const P={};
  [['e1',1,'easy'],['h1',3,'int'],['e2',5,'easy'],['h2',7,'tempo'],['e3',9,'rec'],['h3',11,'int'],['e4',13,'easy'],['w1',15,'easy'],['race',20,'race'],['after',25,'easy']]
    .forEach(([k,n,kind])=>{P[k]=A.calPut({id:k,date:day(n),sport:'bike',kind,dur:60}).id});return P};
t('five days out before a race: the race and its week stand, the hard one that ran out of days takes an easy one\'s',()=>{
  plan();const p=A.calPause(day(1),5,'shift');
  /* the race week starts on day 14; day 11 + 5 and 13 + 5 no longer fit; e3 (9 + 5 = 14) neither. Left: e1→6, h1→8, e2→10, h2→12.
     h3 takes the day of the latest easy one, e2: day 10 */
  is(p.move.map(m=>[m.id,m.to]),[['e1',day(6)],['h1',day(8)],['h3',day(10)],['h2',day(12)]]);is([p.drop,p.race],[['e2','e3','e4'],'race']);is(p.next,{id:'e1',from:day(1),to:day(6)});
  is(A.calList().map(x=>x.date),[1,3,5,7,9,11,13,15,20,25].map(day),'shown before it is done')});
t('done, then undone: every date comes back; one changed since keeps its change',()=>{
  plan();const was=A.calList().map(x=>[x.id,x.date,x.skip]),u=A.calPauseDo(A.calPause(day(1),5,'shift'));
  is(A.calList().filter(x=>['w1','race','after'].includes(x.id)).map(x=>x.date),[15,20,25].map(day));is(A.calGet('e2').skip,true);
  A.calUndo(u);is(A.calList().map(x=>[x.id,x.date,x.skip]),was);
  const v=A.calPauseDo(A.calPause(day(1),5,'shift'));A.calMove('h1',day(9));A.calUndo(v);is([A.calGet('h1').date,A.calGet('h2').date],[day(9),day(7)])});
t('skip the days instead: only they go, the rest keeps its dates',()=>{
  plan();const p=A.calPause(day(1),5,'skip');is([p.move,p.drop],[[],['e1','h1','e2']]);is(p.next,{id:'h2',from:day(7),to:day(7)})});
t('without a race everything moves, over the end of a month and the change of the clocks; done and fixed gym days stay',()=>{
  at(D(2026,10,20),()=>{fresh();A.calPut({id:'a',date:'2026-10-24',sport:'run',dur:30});A.calPut({id:'b',date:'2026-10-28',sport:'run',dur:30});
    A.calPut({date:'2026-10-26',meso:{id:'M',w:1,d:0}});A.calPut({id:'t',date:'2026-10-20',sport:'other',dur:30});act({type:'hike',date:'2026-10-20',dur:30});
    is(A.calPause('2026-10-20',4,'shift').move,[{id:'a',from:'2026-10-24',to:'2026-10-28'},{id:'b',from:'2026-10-28',to:'2026-11-01'}])})});
t('nonsense moves nothing',()=>{plan();[[day(1),0],[day(-3),4],['x',4],[day(1),-2]].forEach(([d,n])=>{const p=A.calPause(d,n,'shift');is([p.move,p.drop],[[],[]])});is(A.calPauseDo(A.calPause(day(30),3,'shift')),[]);is(A.calUndo([]),0)});

t('two thousand plans, five years of them: the state and the reading stay light',()=>{
  fresh();A.ST.activities=HIST.acts.map((a,i)=>Object.assign({id:'g'+i},a));const w=A.stwFromTpl('sweetspot','bike');
  for(let i=0;i<2000;i++){const p=A.calEntry({id:'c'+i,date:A.addDays('2024-01-01',i%1000),sport:'bike',dur:60},i%2?w:null);A.ST.cal[p.id]=p}
  let q=Date.now();A.save();const save=Date.now()-q, kb=Math.round(JSON.stringify(A.ST.cal).length/1024);
  q=Date.now();A.calItems(day(-31),day(31));const month=Date.now()-q;
  console.log('     2 000 entries: '+kb+' KB, a save '+save+' ms, two months read in '+month+' ms');
  if(kb>1500||month>1000)throw new Error(kb+' KB, '+month+' ms')});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
