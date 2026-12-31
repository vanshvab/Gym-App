/* OVERHUMAN — a plan to a start, day by day: a workout missed, a tired day, more done than planned (domain/start-adapt.js;
   Ivan, 28 Dec: «Це окей, це треба зробити»).
   Fourteen weeks of 12 + 12 + 16 km run (Tue, Thu, Sun) stand behind Monday 14 December. The marathon plan made from them on
   Tue, Thu, Sat, Sun begins Tue tempo 8.5, Thu easy 8.5, Sat easy 8, Sun long 17.5; the half on Tue, Thu, Sun: tempo 12.5,
   easy 12, long 17.5. Which day is right is worked out from these beside each test; the sweep judges by its own rules.
     node test/start-adapt.test.js */
/* what waits for the owner's yes is switched off in the app (WKO_ON, domain/one-week.js) and on in this file */
const boot0=require('./start-plan-boot.js'), boot=(n,e)=>{const Y=boot0(n+',WKO_ON',e);Object.keys(Y.WKO_ON).forEach(k=>{Y.WKO_ON[k]=true});return Y};
const NAMES='blank,save,addDays,thrSet,calList,calGet,calSet,calSkip,calStatus,prepGet,prepList,prepEntries,prepRebuild,prepByHand,normalizePrep,addEvent,illStart,illEnd,illNow,learnRead,'+
  'stpMake,stpOn,stpAsk,stpAgain,stpKm,stpWeek,stpSofter,stpSofterDo,stpFeelSet,stpDecided,staMissed,staTired,staMore,staMove,staOut,staEasy,staSwap,staLeave,staUndo,staSigns,staGym,staStrip,stfC25kMake,soreCheck';
const T='2026-12-14';      // a Monday
let X=boot(NAMES), pass=0, fail=0;
const L=[],t=(n,f)=>L.push([n,f]), J=x=>JSON.stringify(x), copy=x=>JSON.parse(J(x));
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m?m+': ':'')+'got '+J(a)+' want '+J(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}, gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const TUE=day(1),WED=day(2),THU=day(3),FRI=day(4),SAT=day(5),SUN=day(6);
/* swims of 1.2, 1.5 and 2 km (Tue, Thu, Sun), a critical swim speed of 1.0 m/s: Tue tempo 1.4, Thu easy 1.4, Sun long 1.8 km */
const SWIM={sport:'swim',km:1.5,date:'2027-03-01',days:[1,3,6],size:'easy',name:''};
function made(o){
  o=Object.assign({sport:'run',km:42.2,date:'2027-04-04',days:[1,3,5,6],size:'mid'},o);X.fresh(T);const run=o.sport==='run';
  const sw=o.sport==='swim';if(sw&&!o.feel)X.ST.thr={c:{id:'c',kind:'css',sport:'swim',v:1,from:'2026-01-01',at:1,src:'typed',off:false}};
  for(let w=1;w<15;w++)(run?[[1,12],[3,12],[6,16]]:sw?[[1,1.2],[3,1.5],[6,2]]:[[2,40],[4,40],[6,60]]).forEach(([d,km],i)=>X.ST.activities.push({id:'h'+w+i,type:o.sport,date:day(d-7*w),dist:km,dur:km*(run?6:sw?22:2.4),source:'garmin'}));
  const p=X.stpMake(o);ok(p,'ASSUMPTION BROKEN: no plan');return p;
}
const SQUAT='s_back_squat', BENCH='s_bench_press';
const HALF={km:21.1,days:[1,3,6]};
const plan=p=>X.stpWeek(p,p.weeks[0]).map(r=>[gap(T,r.date),r.x.kind,r.x.dist]);
let N=0;
const run=(date,km,o)=>X.ST.activities.push(Object.assign({id:'a'+N++,type:'run',date:date,dist:km,dur:km*(o&&o.type==='swim'?22:6),source:'garmin'},o));
/* this week as planned up to `now`, but for the weekdays in `not` */
const go=(p,now,not)=>{X.at(now);X.stpWeek(p,p.weeks[0]).forEach(r=>{if(r.date<now&&(not||[]).indexOf(gap(T,r.date))<0)run(r.date,r.x.dist,{type:p.sports[0]})})};
/* thirty nights of 7:20 and 60 ms give or take, then this one */
const night=(now,sleep,hrv)=>{X.ST.daily={};for(let i=1;i<31;i++)X.ST.daily[day(-i,now)]={sleep:{total:440+(i%2?10:-10)},hrv:60+(i%2?3:-3)};X.ST.daily[now]={sleep:{total:sleep||440},hrv:hrv||60}};
const on=()=>X.stpOn('run')||X.stpOn('bike')||X.stpOn('swim');

/* ---------- one missed ---------- */
t('the first one of the week missed: next morning the free day before the next run is offered, and nothing moves by itself',()=>{
  const p=made(), was=J(X.ST.cal);is(plan(p),[[1,'tempo',8.5],[3,'easy',8.5],[5,'easy',8],[6,'long',17.5]],'ASSUMPTION BROKEN');
  X.at(TUE);is(X.stpAsk(p),null,'asked on the day itself');go(p,WED,[1]);const a=X.stpAsk(p);is([a.k,a.from,a.to,a.others],['missed',TUE,WED,[]]);is(J(X.ST.cal),was);
  night(WED,300);is(X.stpAsk(p).to,FRI,'hard work after five hours of sleep')});
t('asked later, the day after an easy one is free and two before the long one: Friday; with only Saturday left it is left out',()=>{
  const p=made(HALF);go(p,THU,[1]);is(X.stpAsk(p).to,FRI,'Thursday has a run of its own');go(p,FRI,[1]);is(X.stpAsk(p).to,FRI);
  /* Saturday is free and stands before the long run: hard work never does */
  const q=made(HALF);go(q,SAT,[1]);const a=X.stpAsk(q);is([a.k,a.to],['missed',null]);X.staOut(q,a);is(X.calStatus(X.calGet(a.x.id)),'skipped');is(X.staMissed(on()),null)});
t('an easy one may stand before the long one; the long one missed goes to the day after; the last one missed is next week\'s affair',()=>{
  const p=made(HALF);go(p,SAT,[3]);is([X.stpAsk(p).to,X.stpAsk(p).x.kind],[SAT,'easy']);
  const q=made({km:21.1,days:[1,3,5]});is(plan(q).map(r=>r[1]),['tempo','easy','long'],'ASSUMPTION BROKEN');go(q,SUN,[5]);is([X.stpAsk(q).x.kind,X.stpAsk(q).to],['long',SUN]);
  const r=made();go(r,day(7),[6]);is(X.staMissed(r),null);is([X.stpAsk(r).k,X.stpAsk(r).max],['over',17.6],'the next long one is 19 km, the longest done 16')});
t('two missed: the hard one goes before the easy one, one moves and the other is left out, and it is not asked twice',()=>{
  const p=made(HALF);go(p,FRI,[1,3]);const a=X.stpAsk(p);is([a.x.kind,a.to,a.others.length],['tempo',FRI,1]);X.staMove(p,a);
  is(plan(on()),[[3,'easy',12],[4,'tempo',12.5],[6,'long',17.5]]);is(X.calList().filter(x=>x.skip).map(x=>x.date),[THU]);is(X.staMissed(on()),null);X.at(SAT);is(X.staMissed(on()),null,'missed again and asked again')});
t('after the tap the plan, the calendar and the week are one: the workout once, on its new day, as big a week as before',()=>{
  const p=made(), km=X.stpKm(p.weeks[0]);go(p,WED,[1]);X.staMove(p,X.stpAsk(p));const q=on();
  is(plan(q),[[2,'tempo',8.5],[3,'easy',8.5],[5,'easy',8],[6,'long',17.5]]);is(q.weeks[0].slots.map(s=>s.d),[2,3,5,6]);is(X.stpKm(q.weeks[0]),km);is(J(q.weeks.slice(1)),J(p.weeks.slice(1)));
  is(X.calList().filter(x=>x.prep&&x.date<=SUN).map(x=>x.date),[WED,THU,SAT,SUN]);ok(X.prepEntries(q).every(x=>!X.prepByHand(x,q)),'an entry left the plan')});
t('taken back: the plan, the calendar and the question are what they were',()=>{
  for(const [now,not] of [[WED,[1]],[FRI,[1,3]]]){const p=made(HALF);go(p,now,not);const a=X.stpAsk(p), see=()=>X.calList().filter(x=>x.prep).map(x=>[x.id,x.date,x.skip,x.kind,x.dist]), was=J(see()), u=X.staMove(p,a);ok(J(see())!==was);
    ok(X.staUndo(u));is(J(see()),was);is(J(on().weeks),J(p.weeks));is([X.stpAsk(on()).k,X.stpAsk(on()).to],['missed',a.to])}
  const p=made();go(p,WED,[1]);const u=X.staMove(p,X.stpAsk(p));X.prepRebuild(p.id,{});ok(!X.staUndo(u),'a later decision was undone')});
t('run on another day, or cut short: it is not asked to be run again on top',()=>{
  const p=made();go(p,THU,[1]);run(WED,8.5);is(X.staMissed(p),null);
  const q=made();X.at(WED);run(TUE,4);is(X.calStatus(q&&X.calList().find(x=>x.date===TUE)),'missed','ASSUMPTION BROKEN: under half counts');is(X.staMissed(q),null)});
t('a workout moved by hand and then missed is offered too, stays the person\'s own, and comes back',()=>{
  const p=made(), x=X.calList().find(y=>y.date===TUE);X.calSet(x.id,{date:WED});go(p,FRI,[2]);const a=X.stpAsk(p);is([a.from,a.to],[WED,FRI]);const u=X.staMove(p,a);is(X.calGet(x.id).date,FRI);is(on().rev,0);X.staUndo(u);is(X.calGet(x.id).date,WED)});
t('counted again after a move: every workout once, and no more in the week than the plan had',()=>{
  const p=made();go(p,WED,[1]);X.staMove(p,X.stpAsk(p));X.prepRebuild(p.id,X.stpAgain(on()).patch);
  const l=X.calList().filter(x=>x.prep&&x.date<=SUN), n={};l.forEach(x=>{n[x.date]=(n[x.date]||0)+1});ok(Object.values(n).every(k=>k===1),J(n));ok(l.reduce((s,x)=>s+x.dist,0)<=42.5,J(l.map(x=>[x.date,x.dist])));is(X.stpWeek(on(),on().weeks[0]).filter(r=>r.x).length,l.length)});
t('days changed about, one of them done, then counted again: the coming one is not lost behind the done one',()=>{
  const p=made();X.at(TUE);night(TUE,300);X.staSwap(p,X.stpAsk(p));X.ST.daily={};run(TUE,8.5);X.at(WED);X.prepRebuild(p.id,X.stpAgain(on()).patch);const q=on(), w=q.weeks[0];
  is(new Set(w.slots.map(s=>s.s)).size,w.slots.length);is(X.calList().filter(x=>x.prep&&x.date<=SUN).map(x=>x.date),w.slots.map(s=>day(s.d)))});
t('a day moved does not answer the question about last week',()=>{
  /* 10 of 42.5 km in the first week, and Tuesday of the second missed */
  const p=made();run(SAT,10);X.at(day(9));const a=X.staMissed(p);ok(a&&a.to,'ASSUMPTION BROKEN');X.staMove(p,a);const q=on();is(X.stpDecided(q),p.v);
  const k=X.stpAsk(q);ok(k&&(k.k==='less'||k.k==='over'),J(k));X.prepRebuild(p.id,{});is(on().since,0);ok(X.stpDecided(on())>p.v)});
t('the day before the start, a start on the way, days away, a day with little time: none of them is offered',()=>{
  const p=made(HALF);X.at(WED);X.ST.prep[p.id].own={away:[{from:WED,to:WED}]};is(X.staMissed(p).to,FRI);
  X.ST.prep[p.id].own={tWk:60};is(X.staMissed(p).to,null,'12.5 km in an hour');X.ST.prep[p.id].own=null;
  const r=X.calList().find(x=>x.kind==='race');
  X.ST.cal.z=Object.assign({},r,{id:'z',date:FRI,dist:5});is(X.staMissed(p).to,WED);X.ST.cal.z.date=THU;X.save();is(X.staMissed(p).to,null)});
t('hard work of the other sport beside it counts',()=>{
  const p=made(HALF);X.ST.cal.z=Object.assign({},X.calList()[0],{id:'z',prep:null,sport:'bike',src:'free',steps:null,kind:'int',date:TUE});go(p,WED,[1]);X.ST.cal.z.fact=null;run(TUE,30,{type:'bike',dur:60,hr:150});
  is(X.staMissed(p).to,FRI,'the day after hard riding')});
/* strength put on a day in the calendar: day 0 of the program is the squat, day 1 the bench */
const gym=(date,d,skip)=>{X.ST.mesos=[{id:'g',name:'',weeks:4,days:[{name:'A',slots:[{exId:SQUAT,sets:3}]},{name:'B',slots:[{exId:BENCH,sets:3}]}]}];const id='m:g:1:'+d+(date||'');X.ST.cal[id]={id:id,src:'meso',sport:'gym',date:date,t:null,skip:!!skip,fact:null,meso:{id:'g',w:1,d:d},at:1};X.save()};
t('Tuesday\'s intervals missed, strength on Wednesday: a day with strength is not a free day, so Friday, and Wednesday only when nothing else is left, and said',()=>{
  const at=p=>{const a=X.staMissed(p);return a&&[a.to,a.at]};
  const p=made(HALF);go(p,WED,[1]);is(at(p),[WED,''],'ASSUMPTION BROKEN');gym(WED,1);is(X.staGym(WED),'gym');is(at(p),[FRI,''],'called a free day');
  /* strength on both: legs on Friday, so no hard run there; Saturday is before the long one */
  gym(FRI,0);is(X.staGym(FRI),'legs');is(at(p),[WED,'gym']);
  /* legs on both: nowhere, and it can be left out */
  gym(WED,0);X.ST.cal['m:g:1:1'+WED].skip=true;X.save();is(at(p),[null,'']);
  /* the program's day left out frees its day */
  X.ST.cal['m:g:1:0'+WED].skip=true;X.save();is(at(p),[WED,''])});
t('legs yesterday, done: the day after comes last, and strength already done today is on the day too',()=>{
  const p=made(HALF);go(p,WED,[1]);X.ST.sessions=[{id:'s1',date:TUE,entries:[{exId:SQUAT,sets:[]}]}];X.save();is([X.staMissed(p).to,X.staMissed(p).at],[FRI,'']);
  gym(FRI,0);is([X.staMissed(p).to,X.staMissed(p).at],[WED,'after']);X.ST.sessions[0].entries[0].exId=BENCH;X.save();is(X.staMissed(p).at,'');X.ST.sessions[0].date=WED;X.save();is(X.staMissed(p).at,'gym')});
t('an easy one missed goes to a day without strength when there is one, to a leg day when there is not',()=>{
  const p=made(HALF);go(p,FRI,[3]);is([X.staMissed(p).x.kind,X.staMissed(p).to],['easy',FRI],'ASSUMPTION BROKEN');gym(FRI,0);is([X.staMissed(p).to,X.staMissed(p).at],[SAT,'']);gym(SAT,1);is([X.staMissed(p).to,X.staMissed(p).at],[FRI,'gym'])});
t('a tired day: the hard one is not given to a leg day, and a day with strength is said',()=>{
  const p=made();X.at(TUE);night(TUE,300);gym(THU,1);is([X.stpAsk(p).swap.date,X.stpAsk(p).swap.at],[THU,'gym']);gym(THU,0);is([X.stpAsk(p).k,X.stpAsk(p).swap,X.stpAsk(p).first],['tired',null,'easy'])});
t('the week drawn: where it was, where it will be, strength on its day; a swap has both days, one made easy stands on its own',()=>{
  const see=(p,a)=>X.staStrip(p,a).map(x=>x.l.map(o=>[o.sport,o.slot?o.slot.k:'',o.to].join(' ').trim()));
  const p=made(HALF);gym(WED,1);go(p,WED,[1]);is(see(p,X.staMissed(p)),[[],['run tempo gone'],['gym'],['run easy'],['run tempo new'],[],['run long']]);
  const q=made();X.at(TUE);night(TUE,300);is(see(q,X.stpAsk(q)),[[],['run tempo gone','run easy new'],[],['run easy gone','run tempo new'],[],['run easy'],['run long']]);
  gym(THU,0);is(see(q,X.stpAsk(q)),[[],['run tempo gone','run easy new'],[],['run easy','gym'],[],['run easy'],['run long']])});

/* ---------- a tired day ---------- */
t('nothing known about the body is nothing said; an ordinary night too; an easy day is not asked about',()=>{
  const p=made();X.at(TUE);is(X.stpAsk(p),null);night(TUE);is(X.stpAsk(p),null);X.ST.daily={[TUE]:{sleep:{total:300},hrv:30}};is(X.staSigns(p),[],'one night with nothing to hold it against');
  go(p,THU);night(THU,300);is(X.stpAsk(p),null)});
t('five hours of sleep before the tempo: it changes places with Thursday\'s easy one, both days in one tap, and back',()=>{
  /* Saturday's easy one stands before the long run, so Thursday is the only place */
  const p=made(), km=X.stpKm(p.weeks[0]);X.at(TUE);night(TUE,300);const a=X.stpAsk(p);is([a.k,a.first,a.swap.date,a.signs],['tired','swap',THU,[{k:'sleep',v:300,usual:440}]]);
  const u=X.staSwap(p,a);is(plan(on()),[[1,'easy',8.5],[3,'tempo',8.5],[5,'easy',8],[6,'long',17.5]]);is(X.stpKm(on().weeks[0]),km);is(X.stpAsk(on()),null);X.staUndo(u);is(J(on().weeks),J(p.weeks));is(plan(on()),plan(p));is(X.stpAsk(on()).k,'tired')});
t('made easy: the same kilometres with no hard minute, in the plan and in the calendar the watch reads',()=>{
  X.fresh(T);const p=made();X.thrSet('pace','run',3.6,day(-30));const q=X.stpMake({sport:'run',km:42.2,date:'2027-04-04',days:[1,3,5,6],size:'mid'});X.at(TUE);night(TUE,300,40);
  const a=X.stpAsk(q);is(a.signs.map(s=>s.k),['sleep','hrv']);X.staEasy(q,a);const e=X.calList().find(x=>x.prep&&x.date===TUE), s=on().weeks[0].slots[0];
  is([e.kind,e.dist,s.k,s.hard],['easy',a.x.dist,'easy',0]);is(e.steps.length,1);is([e.steps[0].tgt.lo,e.steps[0].tgt.hi],[74,84]);is(X.stpAsk(on()),null)});
t('"as planned" is kept: not asked again today, asked on another hard day',()=>{
  const p=made();X.at(TUE);night(TUE,300);X.staLeave(X.stpAsk(p),p);is(X.stpAsk(p),null);X.ST=copy(X.ST);is(X.stpAsk(on()),null,'after a reload');
  X.ST.activities=X.ST.activities.concat(p.weeks[0].slots.map(s=>({id:'q'+s.d,type:'run',date:day(s.d),dist:s.km,dur:s.min,source:'garmin'})));X.at(day(8));night(day(8),300);is(X.stpAsk(on()).k,'tired')});
/* 28 Dec, check 5 point 5: "Illness stops only the gym … the run plan [restarts] on the 9th" at full strength. Ill from the
   Saturday before, better on Monday; Tuesday's tempo is the first run since: it is offered easy, with the day the illness
   ended. With a run done since the end (Monday) nothing is asked; nor when the illness ended eight days before. */
function back(Y){
  let p=made();X.at(day(-2));X.illStart();X.at(T);X.illEnd(X.illNow());X.at(TUE);let a=X.stpAsk(X.stpOn('run'));
  is([a&&a.k,a&&a.first,a&&a.swap,a&&a.signs.map(s=>[s.k,s.date])],['tired','easy',null,[['back',T]]]);
  p=made();X.at(day(-2));X.illStart();X.at(T);X.illEnd(X.illNow());run(T,5);X.at(TUE);is(X.stpAsk(X.stpOn('run')),null,'a run was done since');
  p=made();X.ST.profile.events=[{kind:'ill',date:day(-12),end:day(-7),id:'e1',at:1}];X.save();X.at(TUE);is(X.stpAsk(X.stpOn('run')),null,'ended eight days before');
}
t('the first run after an illness is offered easy and says so; after a run done since, or an illness long over, nothing is asked',()=>back(X));
t('a marked leg: easy is offered and no swap, on top of the plan\'s own word about it; answered, that word stands',()=>{
  const p=made();X.at(TUE);X.ST.profile.inj=[{area:'knee',at:1}];X.save();const a=X.stpAsk(p);is([a.k,a.first,a.swap,a.signs[0].k],['tired','easy',null,'mark']);X.staLeave(a,p);is(X.stpAsk(p).k,'body')});
/* 28 Dec: an illness that is still open is one stop for every module until the person says they are better (before: from
   the eighth day the run and the ride went on with an easy day while the gym still said ill) */
t('an illness marked today stops the plan; one that still lasts on the tenth day stops it still, and is asked about',()=>{
  const p=made();X.at(TUE);X.illStart();is([X.stpAsk(p).k,X.stpAsk(p).stop.code],['body','ill']);
  const q=made();X.at(day(-2));X.illStart();X.at(day(8));q.weeks[0].slots.forEach(s=>run(day(s.d),s.km));const a=X.stpAsk(q);is([a.k,a.stop.code,a.stop.open,a.stop.long],['body','ill',true,true]);
  X.illEnd(X.illNow(),'plan');X.save();const b=X.stpAsk(X.stpOn('run'));ok(!b||b.k!=='body','still stopped after "I am better"')});
t('the last two felt hard: asked on the hard day, and not once it has been made softer',()=>{
  const p=made();go(p,day(8));const l=X.calList().filter(x=>x.prep&&x.date<day(8)).slice(-2);l.forEach(x=>X.stpFeelSet(x.id,'hard'));is(X.stpAsk(p).signs.map(s=>s.k),['feel']);
  ok(X.stpSofter(p),'the softer one is not offered any more');X.stpSofterDo(p);is(X.stpAsk(on()),null)});
t('a coach leads the sport: the plan stays as written, and pain and illness are still said',()=>{
  const p=made();X.at(TUE);night(TUE,300);X.ST.prep[p.id].lead={k:'coach'};is(X.stpAsk(p),null);X.ST.profile.inj=[{area:'knee',at:1}];X.save();is(X.stpAsk(p).k,'tired')});

/* ---------- more than planned ---------- */
t('a week far over its plan: said once, and no coming week changes',()=>{
  /* 42.5 km planned; the biggest step is a tenth or 3 km: 46.75 */
  const p=made();go(p,SUN);run(SUN,17.5);X.at(SUN);is(X.stpAsk(p),null);run(WED,4);is(X.stpAsk(p),null,'46.5 km');run(WED,1);const a=X.stpAsk(p);is([a.k,a.w,a.done,a.plan],['more',1,47.5,42.5]);
  const was=J(p.weeks);X.at(day(7));is(X.stpAsk(p).k,'more');X.staLeave(X.stpAsk(p),p);is(X.stpAsk(p),null);is(J(on().weeks),was)});

/* ---------- on the bike, and everywhere ---------- */
t('a ride missed and a tired ride: the same rules',()=>{
  /* Tue tempo 42, Thu easy 41, Sun long 66 */
  const p=made({sport:'bike',km:100,days:[1,3,6]});is(plan(p),[[1,'tempo',42],[3,'easy',41],[6,'long',66]],'ASSUMPTION BROKEN');go(p,WED,[1]);const a=X.stpAsk(p);is([a.k,a.to],['missed',WED]);X.staMove(p,a);is(plan(on()),[[2,'tempo',42],[3,'easy',41],[6,'long',66]]);
  const q=made({sport:'bike',km:100,days:[1,3,6]});X.at(TUE);night(TUE,300);X.staSwap(q,X.stpAsk(q));is(plan(on()),[[1,'easy',41],[3,'tempo',42],[6,'long',66]])});
/* ---------- in the water ---------- */
const metres=st=>st.reduce((a,x)=>a+(Array.isArray(x[1])?x[0]*metres(x[1]):x[4]==='m'?x[1]:0),0);
t('a swim missed: moved and taken back like a run, its pieces in metres',()=>{
  const p=made(SWIM);is(plan(p),[[1,'tempo',1.4],[3,'easy',1.4],[6,'long',1.8]],'ASSUMPTION BROKEN');go(p,WED,[1]);const a=X.stpAsk(p);is([a.k,a.from,a.to],['missed',TUE,WED]);
  const u=X.staMove(p,a);is(plan(on()),[[2,'tempo',1.4],[3,'easy',1.4],[6,'long',1.8]]);is(metres(on().weeks[0].slots[0].st),1400);X.staUndo(u);is(plan(on())[0],[1,'tempo',1.4])});
t('a short night before a fast swim: the days change places, or the same metres easy at the swim\'s own pace',()=>{
  const p=made(SWIM);X.at(TUE);night(TUE,300);const a=X.stpAsk(p);is([a.k,a.first,a.swap.date],['tired','swap',THU]);
  /* 80-88 % of the critical swim speed, 1400 m at 0.84 m/s = 27.8 min */
  is([a.easy.k,a.easy.km,a.easy.min,a.easy.st],['easy',1.4,28,[['work',1400,80,88,'m']]]);X.staSwap(p,a);is(plan(on()),[[1,'easy',1.4],[3,'tempo',1.4],[6,'long',1.8]]);
  /* with a running pace known and no swim speed the easy one is minutes and metres, never the run's pace */
  const q=made(Object.assign({feel:1},SWIM));X.thrSet('pace','run',4,'2026-01-01');X.at(TUE);night(TUE,300);const b=X.staTired(q);is([b.easy.km,b.easy.st,b.easy.zone,b.easy.min],[1.4,null,2,31],'1.4 km at 22 min a km')});
t('a swim over the plan: 600 m more is the biggest step, 700 m is more than planned',()=>{
  const p=made(SWIM);run(TUE,1.4,{type:'swim'});run(THU,1.4,{type:'swim'});run(SAT,2.4,{type:'swim'});X.at(SUN);is(X.staMore(p),null,'5.2 of 4.6');run(SUN,.1,{type:'swim'});const a=X.staMore(p);is([a.k,Math.round(a.done*10)/10,a.plan],['more',5.3,4.6])});
t('a missed swim past a tenth over the longest is not offered: 2.2 km after 2 km, not 2.24',()=>{
  for(const [km,to] of [[2.2,WED],[2.24,null]]){const p=made(SWIM), x=X.calList().find(y=>y.date===TUE);X.calSet(x.id,{dist:km});go(p,WED,[1]);is(X.staMissed(p).to,to,km+' km')}});
t('sore shoulders and back speak before a swim, sore legs before a run',()=>{
  const sore=(o,m)=>{const p=made(o);X.at(TUE);X.ST.mesos=[{id:'m1',days:[{slots:[]}]}];X.soreCheck({mesoId:'m1',week:1,day:0,ok:false,sore:{[m]:2},strength:null});return X.staSigns(p).map(s=>s.k)};
  is([sore(SWIM,'back'),sore(SWIM,'quads'),sore({},'back'),sore({},'quads')],[['sore'],[],[],['sore']])});
t('the swim from nothing to a kilometre asks none of this: it does its week again',()=>{
  X.fresh(T);const p=X.stfC25kMake([1,3,5],'swim');ok(p&&p.sports[0]==='swim','ASSUMPTION BROKEN');X.at(WED);night(WED,300);is(X.stpAsk(p),null);X.at(FRI);night(FRI,300);is(X.stpAsk(p),null)});
t('two fast swims felt hard: one piece of 100 m less, swum easy at the end, and not a metre lost',()=>{
  /* since 30 Dec the set is up to 60 % of the swim (S1130): 1400 m hold 8 x 100, 300 + 2 x 50 drill before and 200 after ->
     7 x 100 and 300 at the end; the drill is cut out of the 400 m warm-up (7 % of 1400 m is 98 m, two pieces of 50); the rest
     at the wall is no metres, with a running pace or without */
  for(const pace of [0,4]){const p=made(SWIM);if(pace)X.thrSet('pace','run',pace,'2026-01-01');const l=X.calList().filter(x=>x.prep);l.slice(0,2).forEach(x=>run(x.date,x.dist,{type:'swim'}));X.at(FRI);l.slice(0,2).forEach(x=>X.stpFeelSet(x.id,'hard'));
    const r=X.stpSofter(p);ok(r,'ASSUMPTION BROKEN');is([metres(r.was.st),metres(r.now.st),r.now.st[0][1],r.now.st[1][0],r.now.st[2][0],r.now.st[3][1]],[1400,1400,300,2,7,300])}});
t('every week, every set of missed days, every morning: one a day, nothing hard or long side by side, the week never bigger',()=>{
  let n=0, none=0;
  for(const o of [{},HALF,{km:21.1,days:[0,2,4,5]},{days:[1,2,3,5,6],size:'hard'},{sport:'bike',km:100,days:[1,3,5,6]},SWIM])for(const k of [0,1,3,5])for(let m=1;m<8;m++)for(const tired of [0,1]){
    const p=made(o), sp=p.sports[0];
    p.weeks.slice(0,k).forEach(w=>w.slots.forEach(s=>run(day(s.d,w.from),s.km,{type:sp,dur:s.min})));
    const w=p.weeks[k];if(w.slots.length<3)continue;
    for(let now=1;now<7;now++){
      X.ST=copy(X.ST);const base=copy(X.ST), T0=day(now,w.from);X.at(T0);X.normalizePrep();w.slots.forEach((s,i)=>{if(s.d<now&&!(m>>i&1))run(day(s.d,w.from),s.km,{type:sp,dur:s.min})});if(tired)night(T0,300);
      const q=on(), a=X.stpAsk(q), lay=()=>X.calList().filter(x=>x.prep&&!x.skip&&x.date>=w.from&&x.date<=day(6,w.from)&&X.calStatus(x)!=='missed');
      const done=a&&(a.k==='missed'?(a.to?X.staMove(q,a):none++&&null):a.k==='tired'&&a.swap?X.staSwap(q,a):a.k==='tired'?X.staEasy(q,a):null);
      if(done){n++;const l=lay(), tag=J([o,w.w,m,now,a.k]), heavy=x=>['tempo','int','long'].indexOf(x.kind)>=0;
        is(new Set(l.map(x=>x.date)).size,l.length,tag+' two on a day');l.forEach(x=>{if(heavy(x))ok(!l.some(y=>heavy(y)&&gap(x.date,y.date)===1),tag+' side by side '+J(l.map(y=>[y.date,y.kind])))});
        ok(l.reduce((s,x)=>s+x.dist,0)<=X.stpKm(w)+1e-6,tag+' a bigger week');const moved=X.calGet(a.x.id);ok(a.k!=='missed'||moved.date>=T0&&moved.date<=day(6,w.from),tag+' '+moved.date);is(J(on().weeks.filter(y=>y.w!==w.w)),J(q.weeks.filter(y=>y.w!==w.w)),tag)}
      X.ST=base;
    }}
  ok(n>400,'too few looked at: '+n);console.log('      '+n+' weeks moved about, '+none+' with no day left')});

/* ---------- the defects put back ---------- */
const without=(name,from,to,f)=>t('put back: '+name+' is caught',()=>{
  const keep=X;let hit=0;X=boot(NAMES,(file,src)=>{if(src.indexOf(from)<0)return src;hit++;return src.replace(from,to)});
  try{ok(hit===1,'ASSUMPTION BROKEN: the line is in '+hit+' files');const f0=L.find(l=>l[0].indexOf(f)===0);let red=null;const log=console.log;console.log=()=>{};try{f0[1]()}catch(e){red=e}finally{console.log=log}ok(red&&!/ASSUMPTION/.test(red.message),'it still passes: '+(red&&red.message))}finally{X=keep}});
without('hard beside hard','if(heavy&&[-1,1].some(n=>staHard(addDays(d,n),not))||','if(','every week');
without('a strength day called free',"staGym(d)?'gym':",'','Tuesday\'s intervals');
without('a hard one on a leg day',"||staGym(d)==='legs'",'','Tuesday\'s intervals');
without('legs of yesterday not seen',"staGym(addDays(d,-1))==='legs'",'false','legs yesterday');
without('what is run on another day asked for again','extra+r.q.km<=all','r.q.km<=all','run on another day');
without('a second move in the week',"w.slots.some(s=>s.mv)",'false','two missed');
without('a hard one on a tired day',"!(d===T&&tired&&rank(r)<2)&&",'','the first one');
without('one day answering for the last week','{since:u.since,weeks:p.weeks.map','{weeks:p.weeks.map','a day moved');
without('a coming one behind a done one','while(nums.indexOf(s.s)>=0)s.s+=7','','days changed about');
without('one brought back to a day behind lost','all[x.id]||Object','want[x.id]||Object','taken back');
without('a swap in pain',"signs.some(s=>s.k==='mark'||s.k==='ill'||s.k==='back')||",'','a marked leg');
without('the return from an illness',"if((typeof WKO_ON==='object'&&WKO_ON.verdict)&&ie&&ie<=T&&dayGap(ie,T)<STP_TURN.ILL&&!stpActs(p.sports[0],ie,T).length)",'if(0)','the first run after an illness');
without('a plan led by a coach changed','if(stpLed(p))return null;','','a coach leads');
without('a run\'s slack for a swim','Math.min(.05,STP_DAY.STEP[sp]/10)','.05','a missed swim past');
without('sore legs before a swim',"p.sports[0]==='swim'?'UPPER':'LEGS'","'LEGS'",'sore shoulders');
without('the run\'s pace for a swim','!(stpThr(sp)>0)',"!(thrAt('pace','run',today())>0)",'a short night before a fast swim');
without('the rest at the wall counted as metres',"s.sp==='swim'?0:",'','two fast swims');

console.log('a plan to a start, day by day');
L.forEach(([n,f])=>{try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n      '+(e.stack||e).split('\n').slice(0,3).join('\n      '))}});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exitCode=fail?1:0;
