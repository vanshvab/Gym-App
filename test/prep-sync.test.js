/* OVERHUMAN — a preparation plan changed on two or three phones apart (domain/prep.js, data/sync.js)
   The phones run the app's own store, calendar and sync; the account is a stand-in with the server's rule: a push from an
   older revision is refused with the account's copy (worker/sync.js, checked with the real one in test/sync.test.js).
   What must come out is worked out beside the app: the latest decision about the plan wins whole, a workout a person
   changed keeps its latest change, and all phones and the account hold the same.
     node test/prep-sync.test.js [histories, 300] */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/endur-stats.js',
  'domain/thresholds.js','domain/train-load.js','domain/fuel.js','domain/workout-build.js','domain/swim-drills.js','domain/calendar.js','domain/prep.js','data/api.js','data/sync.js'];
const SRC=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const T0=new Date(2026,11,10,9,0,0).getTime(), T='2026-12-10';      // a Thursday
let NOW=T0;
const J=x=>JSON.parse(JSON.stringify(x));

function phone(){
  const mem={}, own={skew:0};
  class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW+own.skew)}static now(){return NOW+own.skew}}
  const ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},setTimeout:()=>0,clearTimeout(){},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    API:(...a)=>own.acc.call(...a)};
  vm.createContext(ctx);
  vm.runInContext(SRC+`;api=(p,o)=>API(p,o);globalThis.__x={zero(){STAMP_LAST=0},get ST(){return ST},set ST(v){ST=v},blank,save,CL,calList,calGet,calSet,calOff,calSkip,calUndo,calPause,calPauseDo,
    prepMake,prepRebuild,prepStop,prepOff,prepGet,prepList,normalizePrep,prepByHand,stwCheck,addDays,syncPush,syncPull,syncRemember}`,ctx);
  const X=ctx.__x;
  own.X=X;
  own.reset=acc=>{own.acc=acc;own.skew=0;X.zero();X.ST=X.blank();X.ST.activities=[];X.ST.sessions=[];const c=X.CL();c.token='t';c.user={handle:'a',name:'A'};
    c.consent={sync:{granted:true,at:1,v:'2'},ai:null,cycle:{granted:true,at:1,v:'1'}};X.save()};
  return own;
}
function account(){
  const a={rev:0,data:null,posts:0};
  a.call=async(p,o)=>{
    if(!o)return a.rev?{rev:a.rev,enc:'json',data:a.data,updated_at:1}:{rev:0};
    if((o.body.base||0)!==a.rev){const e=new Error('409');e.status=409;e.data={rev:a.rev,enc:'json',data:a.data,updated_at:1};throw e}
    a.rev++;a.posts++;a.data=o.body.data;return{rev:a.rev,updated_at:1};
  };
  return a;
}
/* A plan of two weeks, `n` workouts in each, every one `min` minutes long: the length tells whose plan an entry is of. */
const MON='2026-12-07', plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const DAYS=[4,5,6,3,1,2];
const weeks=(n,min,count)=>Array.from({length:count||2},(_,i)=>({w:i+1,from:plus(MON,7*i),phase:'base',light:false,
  slots:DAYS.slice(0,n).map((d,s)=>({s:s,d:d,sp:'run',k:'easy',min:min,km:null,zone:2,st:null}))}));
const plan=(n,min,count)=>({goal:'10',sports:['run'],level:'ama',by:{run:'min'},weeks:weeks(n,min,count)});

let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const ok=(c,m)=>{if(!c)throw new Error(m)};
const P=[phone(),phone(),phone()];
const start=n=>{NOW=T0;const acc=account();P.slice(0,n).forEach(p=>p.reset(acc));return acc};
const same=s=>{const q=J(s),by=o=>Object.keys(o||{}).sort().map(k=>o[k]);return JSON.stringify([by(q.prep),by(q.cal)])};
const agree=(ph,acc)=>{const a=ph.map(p=>same(p.X.ST)).concat([same(JSON.parse(acc.data))]);return new Set(a).size===1};
const settle=async ph=>{for(let r=0;r<4;r++)for(const p of ph)await p.X.syncPull()};
const shown=X=>X.calList().map(x=>x.date.slice(5)+' '+x.dur);
/* two phones that both hold the plan */
async function two(o){const acc=start(2),[a,b]=P;const id=a.X.prepMake(o||plan(4,40)).id;await a.X.syncPush();await b.X.syncPull();ok(b.X.prepGet(id),'ASSUMPTION BROKEN: no plan on the second phone');return{acc,a,b,id,ph:[a,b]}}

/* ---------- laying out ---------- */
t('a plan of six weeks: this week from today and the next three are written, the later two are not; two phones write the same text',async()=>{
  const{a,b,id}=await two(plan(3,40,6));
  is(shown(a.X),['12-11 40','12-12 40','12-13 40','12-18 40','12-19 40','12-20 40','12-25 40','12-26 40','12-27 40','01-01 40','01-02 40','01-03 40']);
  is(same(b.X.ST),same(a.X.ST));
  NOW+=7*864e5;ok(a.X.normalizePrep(),'nothing was written');ok(b.X.normalizePrep(),'nothing was written');
  is(shown(a.X).slice(12),['01-08 40','01-09 40','01-10 40']);is(same(b.X.ST),same(a.X.ST));is(a.X.normalizePrep(),false)});
t('a day of this week already behind gets no entry',async()=>{const{a}=await two(plan(6,30));is(shown(a.X),['12-10 30','12-11 30','12-12 30','12-13 30','12-15 30','12-16 30','12-17 30','12-18 30','12-19 30','12-20 30'])});
t('steps: warm-up, four times 800 m with a rest, cool-down; aimed by pace, by pulse, or by nothing',async()=>{
  const st=[['warm',600,70,80],[4,[['work',800,98,102,'m'],['rest',120,60,70]]],['cool',300,65,75]];
  for(const [by,m] of [['pace','pace'],['pulse','hr'],['min',null]]){
    start(1);const o=plan(1,45);o.by={run:by};o.weeks[0].slots[0].st=st;P[0].X.prepMake(o);const x=P[0].X.calList()[0];
    is(P[0].X.stwCheck(x),[]);is(x.src,'stw');is(x.steps.map(s=>s.k),['warm','rep','cool']);is(x.steps[1].n,4);
    is(x.steps[1].steps[0].dur,{t:'dist',v:800});is(x.steps[1].steps[0].tgt,m?{m:m,lo:98,hi:102}:null);
    const ids=JSON.stringify(x.steps).match(/"id":"[^"]+"/g);is(ids.length,5);is(new Set(ids).size,5)}});

/* ---------- one phone ---------- */
t('a rebuild rewrites its own workouts and leaves the one moved by hand, the one skipped and the one done',async()=>{
  const{a,id}=await two();const X=a.X,l=X.calList();is(l.map(x=>x.date),['2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-17','2026-12-18','2026-12-19','2026-12-20']);
  NOW+=1000;X.calSet(l[1].id,{date:'2026-12-16'});X.calSkip(l[2].id,true);
  X.ST.activities.push({id:'r',type:'run',date:'2026-12-10',dur:40,source:'garmin'});X.save();
  NOW+=1000;X.prepRebuild(id,{weeks:weeks(2,55)});
  is(X.calList().map(x=>x.date.slice(5)+' '+x.dur+(x.skip?' skipped':'')),['12-10 40','12-12 40 skipped','12-16 40','12-18 55','12-19 55'])});
t('undoing a change keeps the workout as the person left it',async()=>{
  const{a,id}=await two();const X=a.X;NOW+=1000;const u=X.calPauseDo(X.calPause('2026-12-11',1,'skip'));is(X.calUndo(u),1);
  NOW+=1000;X.prepRebuild(id,{weeks:weeks(4,55)});is(X.calGet(u[0].id).dur,40)});
t('stopped: what is ahead goes off the calendar, a workout changed by hand stays; on again brings it back',async()=>{
  const{a,id}=await two();const X=a.X,h=X.calList()[2].id;NOW+=1000;X.calSet(h,{dur:20});NOW+=1000;X.prepStop(id);
  is(X.calList().map(x=>x.id),[h]);NOW+=1000;X.prepRebuild(id,{});is(X.calList().length,8);is(X.calGet(h).dur,20)});
t('changed by hand on a phone whose clock is an hour behind: still the person’s, and a rebuild elsewhere leaves it',async()=>{
  const{acc,a,b,id,ph}=await two();b.skew=-36e5;const x=b.X.calList()[0];b.X.CL().stampAt=0;b.X.calSet(x.id,{dur:25});
  ok(b.X.prepByHand(b.X.calGet(x.id),b.X.prepGet(id)),'taken for the plan’s own');
  NOW+=1000;a.X.prepRebuild(id,{weeks:weeks(4,55)});await settle(ph);is(a.X.calGet(x.id).dur,25);ok(agree(ph,acc),'apart')});

/* ---------- two phones ---------- */
const apart=async(fa,fb,first)=>{const c=await two();NOW+=1000;await fa(c);NOW+=1000;await fb(c);
  const o=first==='b'?[c.b,c.a]:[c.a,c.b];for(const p of o)await p.X.syncPull();await settle(o);return c};
for(const first of ['a','b']){
  t('rebuilt on both, the earlier one twice (a higher rev) and longer; '+first+' syncs first: one plan, the later',async()=>{
    const c=await apart(c=>{c.a.X.prepRebuild(c.id,{weeks:weeks(6,50)});NOW+=10;c.a.X.prepRebuild(c.id,{weeks:weeks(6,60)})},c=>c.b.X.prepRebuild(c.id,{weeks:weeks(2,30)}),first);
    is(shown(c.a.X),['12-11 30','12-12 30','12-18 30','12-19 30']);ok(agree(c.ph,c.acc),'apart')});
  t('rebuilt with fewer days first, more days later; '+first+' syncs first: every day of the later one is there',async()=>{
    const c=await apart(c=>c.a.X.prepRebuild(c.id,{weeks:weeks(1,50)}),c=>c.b.X.prepRebuild(c.id,{weeks:weeks(4,30)}),first);
    is(shown(c.b.X),['12-10 30','12-11 30','12-12 30','12-13 30','12-17 30','12-18 30','12-19 30','12-20 30']);ok(agree(c.ph,c.acc),'apart')});
  t('rebuilt on one, stopped later on the other; '+first+' syncs first: nothing is left on the calendar',async()=>{
    const c=await apart(c=>{c.a.X.prepRebuild(c.id,{weeks:weeks(6,50)});NOW+=10;c.a.X.prepRebuild(c.id,{weeks:weeks(6,60)})},c=>c.b.X.prepStop(c.id),first);
    is(shown(c.a.X),[]);is(c.a.X.prepGet(c.id).st,'stopped');ok(agree(c.ph,c.acc),'apart')});
  t('stopped on one, rebuilt later on the other; '+first+' syncs first: the plan is on, whole',async()=>{
    const c=await apart(c=>c.a.X.prepStop(c.id),c=>c.b.X.prepRebuild(c.id,{weeks:weeks(3,45)}),first);
    is(shown(c.a.X),['12-11 45','12-12 45','12-13 45','12-18 45','12-19 45','12-20 45']);ok(agree(c.ph,c.acc),'apart')});
}
t('what was levelled on arrival goes to the account at once, not with the next change',async()=>{
  const{acc,a,b,id}=await two();
  /* an older version of the app merged the two plans and could not level them */
  const s=JSON.parse(acc.data),k=Object.keys(s.cal)[0];s.cal[k]=Object.assign({},s.cal[k],{at:s.prep[id].made+3,dur:99,prep:Object.assign({},s.cal[k].prep,{rev:3,v:5})});acc.data=JSON.stringify(s);acc.rev++;
  await b.X.syncPull();is(b.X.calGet(k).dur,40);is(JSON.parse(acc.data).cal[k].dur,40)});
t('a missed one given another day on one phone stands there once on the other too, and brought back it is missed on both',async()=>{
  /* Friday the 11th missed; on Saturday it goes to Sunday the 13th (domain/start-adapt.js) */
  const{acc,a,b,id,ph}=await two(plan(1,40)), to=d=>a.X.prepRebuild(id,{weeks:a.X.prepGet(id).weeks.map(w=>w.w===1?Object.assign({},w,{slots:w.slots.map(s=>Object.assign({},s,{d}))}):w)}), wk=X=>X.calList().map(x=>x.date).filter(d=>d<'2026-12-14');
  NOW+=2*864e5;is(wk(b.X),['2026-12-11']);to(6);await a.X.syncPush();await settle(ph);is([wk(a.X),wk(b.X)],[['2026-12-13'],['2026-12-13']]);ok(agree(ph,acc),'they differ');
  to(4);await a.X.syncPush();await settle(ph);is([wk(a.X),wk(b.X)],[['2026-12-11'],['2026-12-11']]);ok(agree(ph,acc),'they differ')});
t('a second pass changes nothing and sends nothing',async()=>{
  const c=await apart(c=>c.a.X.prepRebuild(c.id,{weeks:weeks(6,50)}),c=>c.b.X.prepRebuild(c.id,{weeks:weeks(2,30)}));
  const was=same(c.a.X.ST),n=c.acc.posts;is(c.a.X.normalizePrep(),false);is(c.b.X.normalizePrep(),false);await settle(c.ph);is(same(c.a.X.ST),was);is(c.acc.posts,n)});

t('the plan’s rev stays above every entry it has: one behind, one done, one switched off, one changed by hand',async()=>{
  for(const how of ['behind','done','off','hand'])for(const act of ['level','rebuild']){
    start(1);const X=P[0].X,id=X.prepMake(plan(4,40)).id,x=X.calList().find(y=>y.date==='2026-12-10'),made=X.prepGet(id).made;
    X.ST.cal[x.id]=Object.assign({},x,{at:how==='hand'?made+9e5:made+5,off:how==='off',prep:Object.assign({},x.prep,{rev:5})});
    if(how==='done')X.ST.activities.push({id:'r',type:'run',date:x.date,dur:40,source:'garmin'});
    if(how==='behind')NOW+=864e5;
    X.save();if(act==='level')X.normalizePrep();else X.prepRebuild(id,{weeks:weeks(4,50)});
    is(X.prepGet(id).rev,6,how+' '+act)}});

/* ---------- any order of things ---------- */
const HIST=+process.argv[2]||300;
for(const phones of [2,3])t(HIST+' random histories on '+phones+' phones: rebuilt, stopped, changed by hand, done, a day passing, synced',async()=>{
  let seed=7;const R=n=>{seed=(seed*1103515245+12345)%2147483648;return Math.floor(seed/65536)%n};
  const seen={rebuild:0,stop:0,hand:0,done:0,day:0};
  for(let h=0;h<HIST;h++){
    const acc=start(phones),ph=P.slice(0,phones),log=[];
    const id=ph[0].X.prepMake(plan(4,10)).id;await ph[0].X.syncPush();for(const p of ph)await p.X.syncPull();
    let last={n:4,min:10,on:true},len=10;const hand={};
    for(let i=0,m=5+R(9);i<m;i++){
      const w=R(phones),X=ph[w].X,k=R(20);NOW+=60000+R(5000);
      if(k<7){last={n:1+R(6),min:++len,on:true};X.prepRebuild(id,{weeks:weeks(last.n,last.min)});seen.rebuild++;log.push(w+':rebuild '+last.n+'x'+last.min)}
      else if(k<9){last={on:false};X.prepStop(id);seen.stop++;log.push(w+':stop')}
      else if(k<11){const l=X.calList().filter(x=>x.date>='2026-12-14');if(l.length){const x=l[R(l.length)];hand[x.id]=++len;X.calSet(x.id,{dur:len});seen.hand++;log.push(w+':hand '+x.id.slice(-3)+' '+len)}}
      else if(k<12){const d=X.addDays(T,Math.round((NOW-T0)/864e5));X.ST.activities.push({id:'x'+i,type:'run',date:d,dur:12,source:'garmin'});X.save();seen.done++;log.push(w+':done')}
      else if(k<13&&NOW-T0<2*864e5){NOW+=864e5;ph.forEach(p=>{if(p.X.normalizePrep())p.X.save()});seen.day++;log.push('day')}
      else{await X.syncPull();log.push(w+':sync')}
    }
    await settle(ph);
    const X=ph[0].X,say=' in history '+h+': '+log.join(', ');
    ok(agree(ph,acc),'apart'+say);
    /* next week is ahead in every history: it is the latest decision, or the person's own change */
    for(let s=0;s<6;s++){const e='p:'+id+':2:'+s,x=X.calGet(e),want=e in hand?hand[e]:last.on&&s<last.n?last.min:null;if((x?x.dur:null)!==want)throw new Error('slot '+s+' got '+(x?x.dur:null)+' want '+want+say)}
  }
  Object.keys(seen).forEach(k=>ok(seen[k]>HIST/10,'ASSUMPTION BROKEN: hardly any '+k+': '+seen[k]));
});

(async()=>{for(const [n,f] of L){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+(e.stack||e).split('\n').slice(0,3).join(' | '))}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)})();
