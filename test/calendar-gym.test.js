/* OVERHUMAN — the gym program over the days, and where the plan takes Fitness and Form
   (domain/calendar.js calGymForecast, domain/train-load.js loadForecast). Spec: docs/redesign/calendar.md 4.5, 8.2.
   Every expected date was laid on a calendar by hand and every load worked out on paper: sets × 3 × effort × kind
   (docs/science/sources.md S07). The Fitness / Fatigue check carries its own loop, written from the published formula.
     node test/calendar-gym.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
/* the whole domain, in the order the page loads it */
const PAGE=[...fs.readFileSync(path.join(ROOT,'..','index.html'),'utf8').matchAll(/<script src="js\/([^"]+)"/g)].map(m=>m[1]);
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','data/ex-images.js'].concat(PAGE.filter(f=>/^domain\/(?!food-)/.test(f)));
/* Thursday, 10 December 2026, nine in the morning */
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
const near=(a,b,m)=>{if(!(Math.abs(a-b)<1e-6))throw new Error((m||'')+' got '+a+' want '+b)};
const on=(d,f)=>{const was=NOW;NOW=new Date(d+'T09:00:00').getTime();try{return f()}finally{NOW=was}};
const ex=n=>{const e=A.CAT.find(x=>x.name===n);if(!e)throw new Error('ASSUMPTION BROKEN: no '+n);return e.id};
const BENCH=ex('Bench Press'), SQUAT=ex('Smith Machine Squat');
const T='2026-12-10', day=n=>A.addDays(T,n);
/* Upper: 3 sets of the bench. Lower: 4 sets of the Smith squat. Four weeks from RIR 3 to 0, then the deload. */
const up={name:'Upper',slots:[{exId:BENCH,sets:3}]}, low={name:'Lower',slots:[{exId:SQUAT,sets:4}]};
function fresh(o){
  A.ST=A.blank();A.ST.activities=[];A.ST.sessions=[];A.ST.daily={};
  const m=A.newMeso(Object.assign({name:'UL',weeks:4,startRIR:3,endRIR:0,goal:'bulk',days:[up,low,up,low]},o));
  m.id='M';A.ST.mesos=[m];A.save();return m;
}
const short=l=>l.map(x=>x.date.slice(5)+' '+x.w+'.'+x.d);
const lay=(m,n)=>short(A.calGymForecast(m,day(n)));
const did=(date,w,d)=>{A.ST.sessions.push({id:'s'+A.ST.sessions.length,date:date,mesoId:'M',week:w,dayIdx:d,entries:[{exId:d%2?SQUAT:BENCH,sets:[{done:true,w:50,reps:8,rir:2}]}]});A.save()};

t('four days a week, no history: Mon, Tue, Wed, Fri; five weeks with the deload, each day once',()=>{
  const m=fresh();
  is(lay(m,60),['12-11 1.0','12-14 1.1','12-15 1.2','12-16 1.3','12-18 2.0','12-21 2.1','12-22 2.2','12-23 2.3','12-25 3.0','12-28 3.1','12-29 3.2','12-30 3.3',
    '01-01 4.0','01-04 4.1','01-05 4.2','01-06 4.3','01-08 5.0','01-11 5.1','01-12 5.2','01-13 5.3']);
  is(lay(m,5),['12-11 1.0','12-14 1.1','12-15 1.2'],'up to the day asked')});
t('the weekdays named in My day are the ones used',()=>{
  const m=fresh();A.dayEdit().train={days:[1,3,5,6],at:1080};A.save();is(lay(m,9),['12-10 1.0','12-12 1.1','12-13 1.2','12-15 1.3','12-17 2.0','12-19 2.1'])});
t('a day marked as rest pushes the next one on; a day marked as training is taken',()=>{
  const m=fresh();A.setPlanDay('2026-12-14',false);A.setPlanDay('2026-12-17',true);A.save();is(lay(m,8),['12-11 1.0','12-15 1.1','12-16 1.2','12-17 1.3','12-18 2.0'])});
t('trained today: today is taken, and what was done is not ahead any more',()=>{
  const m=fresh();A.setPlanDay(T,true);did(T,1,0);is(lay(m,6),['12-11 1.1','12-14 1.2','12-15 1.3','12-16 2.0'])});
t('legs trained yesterday: the forecast starts with the day the app recommends, not the next in line',()=>{
  const m=fresh({days:[up,low,low,up]});did('2026-12-09',1,1);did('2026-12-07',1,0);
  is(A.weekRecDay(m,1,NOW).day,3,'ASSUMPTION BROKEN');is(lay(m,5),['12-11 1.3','12-14 1.2','12-15 2.0'])});
t('a day put on a date stays there, no other gym day lands on it, and the next week waits for it',()=>{
  const m=fresh();A.calPut({date:'2026-12-19',meso:{id:'M',w:1,d:1}});
  is(lay(m,14),['12-11 1.0','12-14 1.2','12-15 1.3','12-21 2.0','12-22 2.1','12-23 2.2']);
  A.calPut({date:'2026-12-14',meso:{id:'M',w:1,d:1}});is(lay(m,6),['12-11 1.0','12-15 1.2','12-16 1.3'])});
t('put on a date and missed: the program does not go on without it',()=>{
  const m=fresh();A.calPut({date:'2026-12-10',meso:{id:'M',w:1,d:0}});
  on('2026-12-11',()=>{is(A.calStatus(A.calGet('m:M:1:0')),'missed');is(short(A.calGymForecast(m,'2026-12-15')),['12-11 1.0','12-14 1.1','12-15 1.2'])})});
t('a day skipped on purpose is not laid out again',()=>{
  const m=fresh();A.calPut({date:'2026-12-11',meso:{id:'M',w:1,d:0}});A.calSkip('m:M:1:0',true);is(lay(m,5),['12-11 1.1','12-14 1.2','12-15 1.3'])});
t('a missed usual day is nobody’s fault: tomorrow the same days stand one slot later',()=>{
  const m=fresh();on('2026-12-12',()=>is(short(A.calGymForecast(m,'2026-12-18')),['12-14 1.0','12-15 1.1','12-16 1.2','12-18 1.3']))});
t('a program that is off, ended or finished lays nothing; one with no end only this week and the next',()=>{
  const m=fresh();m.active=false;A.save();is(lay(m,60),[]);m.active=true;m.ended={at:1,week:1};A.save();is(lay(m,60),[]);
  m.ended=null;m.closed={5:1};A.save();is(lay(m,60),[]);
  const p=fresh({plain:true,startRIR:2});is(lay(p,60).length,8);is(lay(p,60)[7],'12-23 2.3')});
t('any number of days, marks and fixed dates: one gym day a date, weeks in order, each day once, none on a rest day',()=>{
  let s=7;const rnd=n=>(s=(s*16807)%2147483647)%n;
  for(let k=0;k<150;k++){
    const n=1+rnd(6), m=fresh({days:Array.from({length:n},(_,i)=>i%2?low:up),weeks:2+rnd(4)});
    for(let i=0;i<8;i++)A.setPlanDay(day(rnd(25)),!!rnd(2));
    if(rnd(2))A.calPut({date:day(rnd(6)),meso:{id:'M',w:1,d:rnd(n)}});
    const l=A.calGymForecast(m,day(40)), pin=A.calList(), dates=l.map(x=>x.date).concat(pin.map(x=>x.date));
    is(new Set(dates).size,dates.length,'two on a date, '+k);is(new Set(l.map(x=>x.w+'.'+x.d)).size,l.length,'twice');
    l.forEach((x,i)=>{if(i&&(x.w<l[i-1].w||x.date<=l[i-1].date))throw new Error('out of order '+k);if(A.planMark(x.date)===false)throw new Error('on a rest day')})}});

/* ---------- load ---------- */
t('the load of a day still ahead: its planned sets at the week’s reserve',()=>{
  const m=fresh();
  /* bench: 3 sets × 3 × 1.0 at RIR 3 (0.85), 2 (1.00), 1 (1.15), and 1 again: the bench never goes to 0; the deload: 1 set at 5 (0.50); Smith squat, down to 0 (1.30): 4 × 3 × 1.5 */
  near(A.loadOfPlanDay(m,1,0),7.65);near(A.loadOfPlanDay(m,2,0),9);near(A.loadOfPlanDay(m,3,0),10.35);near(A.loadOfPlanDay(m,4,0),10.35);near(A.loadOfPlanDay(m,1,1),15.3);
  near(A.loadOfPlanDay(m,4,1),23.4);near(A.loadOfPlanDay(m,5,0),1.5);is(A.loadOfPlanDay(m,1,9),null);is(A.loadOfPlanDay(null,1,0),null)});
t('a day trained exactly as planned gives the load that was planned',()=>{
  const m=fresh(), s={mesoId:'M',week:1,dayIdx:1,entries:[{exId:SQUAT,sets:Array.from({length:4},()=>({done:true,w:80,reps:8}))}]};
  near(A.loadOfSession(s).load,A.loadOfPlanDay(m,1,1))});
t('the days ahead carry the gym too, next to a ride; a fixed day is counted once',()=>{
  fresh();A.calPut({date:day(1),sport:'other',dur:30});A.calPut({date:'2026-12-14',meso:{id:'M',w:1,d:1}});
  const p=A.calPlannedLoad(T,'2026-12-15');is(Object.keys(p).sort(),['2026-12-11','2026-12-14','2026-12-15']);
  near(p['2026-12-11'].total,7.65);is([p['2026-12-11'].known,p['2026-12-11'].unknown],[false,{other:1}]);near(p['2026-12-14'].total,15.3);near(p['2026-12-15'].bySport.gym,7.65)});
t('the calendar shows them as likely, and a week is measured only against what the person planned',()=>{
  fresh();is(A.calItems(T,'2026-12-15').map(i=>i.date.slice(5)+' '+i.st),['12-11 forecast','12-14 forecast','12-15 forecast']);is(A.calItems(T,'2026-12-15','bike'),[]);
  is(A.calWeekSummary('2026-12-14').plan.n,0)});

/* ---------- Fitness, Fatigue, Form ahead ---------- */
const hist=n=>{for(let i=1;i<=n;i++)A.ST.activities.push({id:'r'+i,type:'run',date:day(-i),dur:60,rpe:5,source:'manual'});A.save()};
t('Fitness and Form ahead: the same formula as behind, over the days planned',()=>{
  const m=fresh();hist(60);const f=A.loadForecast(day(13)), per=A.loadOfAct(A.ST.activities[0]).load;
  if(!(per>0))throw new Error('ASSUMPTION BROKEN: the run has no load');
  /* Independent: plain exponential averages divided by the weight of the history so far. */
  const L=Array(60).fill(per).concat([0,7.65,0,0,15.3,7.65,15.3,0,9,0,0,18,9,18]);
  const ewm=(tau,upto)=>{let a=0,w=0;const k=1-Math.exp(-1/tau);for(let i=0;i<upto;i++){a=a*(1-k)+L[i]*k;w=w*(1-k)+k}return a/w};
  is(f.rows.length,14);is([f.rows[0].date,f.rows[13].date,f.until],[T,day(13),day(13)]);
  f.rows.forEach((r,i)=>{near(r.load,L[60+i],'load '+r.date);near(r.fitness,ewm(42,61+i),'fitness '+r.date);near(r.fatigue,ewm(7,61+i),'fatigue '+r.date);near(r.form,ewm(42,60+i)-ewm(7,60+i),'form '+r.date);is(r.known,true)})});
t('what is behind reads the same with a plan and without one',()=>{
  fresh();hist(60);const a=JSON.stringify(A.loadSeries(day(-60),T)), s=JSON.stringify(A.loadState());A.loadForecast(day(30));is(JSON.stringify(A.loadSeries(day(-60),T)),a);is(JSON.stringify(A.loadState()),s);
  is(JSON.stringify(A.loadForecast(day(5)).rows[0].fitness),JSON.stringify(A.loadSeries(T,T)[0].fitness),'today, with nothing planned today')});
t('thirty days of history are not made forty-two by days to come',()=>{
  fresh();hist(30);const f=A.loadForecast(day(20)).rows;is(f.map(r=>r.fitness).filter(x=>x!=null),[]);is(f.map(r=>r.form).filter(x=>x!=null),[]);is(f.every(r=>r.fatigue>0),true)});
t('a workout nobody can weigh adds nothing and says so, for its own sport only; past the last plan is marked',()=>{
  const m=fresh();m.active=false;hist(60);A.calPut({date:day(2),sport:'swim',dur:30});
  const f=A.loadForecast(day(4));is(f.rows.map(r=>[r.load,r.known]),[[0,true],[0,true],[0,false],[0,true],[0,true]]);is(f.until,day(2));
  is(A.loadForecast(day(4),'run').rows.map(r=>r.known),[true,true,true,true,true]);is(A.loadForecast(day(4),'run').until,null)});
t('no history, a day behind: nothing, not zeros dressed as a forecast',()=>{
  A.ST=A.blank();is(A.loadForecast(day(5)),{rows:[],until:null});is(A.loadForecast(day(-3)),{rows:[],until:null})});
t('reading writes nothing, and two months ahead is quick',()=>{
  fresh();hist(60);const s=JSON.stringify(A.ST), t0=process.hrtime.bigint();A.loadForecast(day(60));A.calItems(T,day(60));
  const ms=Number(process.hrtime.bigint()-t0)/1e6;is(JSON.stringify(A.ST)===s,true);if(ms>1000)throw new Error(ms+' ms')});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
