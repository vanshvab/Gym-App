/* OVERHUMAN — the year plan: what is counted, what is refused, what is asked (Ivan, 25 Dec, of the picture: «Дуже кайфово»)
   The man of test/year-plan-boot.js: 181 cm, 84 kg on every one of the last 30 days, 2 700 kcal a day. By hand, from the
   published rates (S141) and 7 700 kcal a kilogram:
     a cut at 0.6 % of bodyweight a week from 84 kg is 0.504 kg a week, 554 kcal a day: 2 146, to ten 2 150;
     four weeks of it: 84 × 0.994⁴ = 82.0; down to 79 kg: ln(79/84)/ln(0.994) = 10.2, so 11 whole weeks
     (78 kg takes 13, over the limit of 12 since 27 Dec);
     resting energy moves by 10 kcal a kilogram (Mifflin–St Jeor), so 6 kg lighter burns 60 × the activity factor less;
     body mass index 18.5 at 181 cm: 18.5 × 1.81² = 60.6, so nothing under 60.7 kg.
     node test/year-plan.test.js */
const {person}=require('./year-plan-boot.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const D='2026-12-14';
const W=(id,kind,goal,preset)=>({id,kind,by:'w',goal,weeks:null,preset:preset||'rec'}), N=(id,kind,weeks,preset)=>({id,kind,by:'n',goal:null,weeks,preset:preset||'rec'});
const codes=(A,list,from)=>{const r=A.yearBuild({from:from||'today',list},null);return r.bad.map(b=>b.i+' '+b.code).join(',')};

t('84 to 79 kg takes 11 weeks at 0.6 % a week; four weeks of the same end at 82 kg',()=>{
  const A=person(D), r=A.yearBuild({from:'today',list:[W('a','cut',79),N('b','maintain',9)]},null);
  is(r.bad,[]);is([r.list[0].weeks,r.list[0].w1,r.list[0].b],[11,79,'2027-03-01']);is([r.list[1].a,r.list[1].b,r.list[1].w1],['2027-03-01','2027-05-03',79]);
  is(A.yearBuild({from:'today',list:[N('a','cut',4)]},null).list[0].w1,82);
  is(codes(A,[W('a','cut',78)]),'0 long','13 weeks');
});
t('calories and protein are what the app itself sets for that phase at that weight',()=>{
  const A=person(D);is(A.yearSave({from:'today',list:[N('m','maintain',4),W('a','cut',80)]},'on').bad,[]);
  const y=A.yearOn(), f=A.yearFood(y,1);
  is(f.kcal,2150,'the cut from 84 kg');
  const g=A.targetsFor(2700,{kind:'cut',pct:.6},84,null).m;is([f.kcal,f.p],[g.kcal,g.p],'the same as targetsFor');
});
t('a period that runs shows the targets in force, not a second figure',()=>{
  const A=person(D);A.yearSave({from:'today',list:[W('a','cut',80)]},'on');
  is(A.yearFood(A.yearOn(),0),{kcal:A.ST.food.goals.kcal,p:A.ST.food.goals.p,now:true});
});
t('the calorie floor makes a cut slower than its pace, never the calories lower',()=>{
  /* 60 kg of fat-free mass × 25 kcal is the floor for a man: 1 500 with no training counted; 1 900 of expenditure leaves at
     most 400 kcal a day, 0.36 kg a week, where 0.875 % of 72 kg asks for 0.63 */
  const A=person(D,{kg:72,bf:16.7,tdee:1900}), p={id:'a',kind:'cut',preset:'fast'}, r=A.yrRun(p,72,null,7);
  ok(r.lim,'the floor did not bind');const lost=72-r.w;
  const fl=A.dietTarget({tdee:1900,weight:72,kind:'cut',pct:.875,ffm:A.leanMass().ffm,sex:'m',exKcal:A.measuredExKcal()});
  ok(fl.stop,'ASSUMPTION BROKEN: no floor');ok(Math.abs(lost-(1900-fl.stop.floor)*7/7700)<.03,lost+' against the floor '+fl.stop.floor);ok(lost<.45,'faster than the floor allows: '+lost);
});
t('a goal on the wrong side of the weight, an empty goal and no weeks are refused',()=>{
  const A=person(D);is(codes(A,[W('a','cut',85)]),'0 under');is(codes(A,[W('a','bulk',83)]),'0 over');is(codes(A,[W('a','cut',null)]),'0 goal');is(codes(A,[N('a','maintain',null)]),'0 weeks');
});
t('no cut under a body mass index of 18.5; without a height no cut at all',()=>{
  const A=person(D,{kg:63});is(codes(A,[W('a','cut',60)]),'0 bmi');is(A.yearLightest().kg,60.7);is(codes(A,[W('a','cut',60.7)]),'');
  is(codes(person(D,{height:0}),[W('a','cut',80)]),'0 height');
});
t('no cut that ends under 10 % of body fat for a man; no bulk from 20 %',()=>{
  /* 12 %: 73.9 kg lean, 10 % is reached at 82.2 kg */
  is(codes(person(D,{bf:12}),[W('a','cut',81.5)]),'0 lean');is(codes(person(D,{bf:12}),[W('a','cut',82.5)]),'');
  is(codes(person(D,{bf:21,kind:'maintain'}),[N('a','bulk',8)]),'0 fat');
});
t('fat-free mass at a later weight is never taken for less than today: 84 kg at 20 % is 67.2 kg, still 67.2 at 78 kg, 72 at 90',()=>{
  const A=person(D,{bf:20});is([A.yrLean(84).ffm,A.yrLean(78).ffm,A.yrLean(90).ffm],[67.2,67.2,72]);
});
t('no cut under 18, and none before the age is known',()=>{
  is(codes(person(D,{born:2010,kind:'maintain'}),[N('a','cut',4)]),'0 minor');is(codes(person(D,{born:null,kind:'maintain'}),[N('a','cut',4)]),'0 age');
});
t('no cut while a pregnancy is marked in the cycle records',()=>{
  const A=person(D,{sex:'f',height:170,kg:70});is(codes(A,[N('a','cut',4)]),'');
  A.PRIV=Object.assign({},A.PRIV,{cycle:{has:true},periods:['2026-11-20'],preg:{'2026-11-20':true}});
  ok(A.hasCycle(),'ASSUMPTION BROKEN: no cycle');
  is(codes(A,[N('a','cut',4)]),'0 preg');is(codes(A,[N('a','maintain',4)]),'');
});
t('12 weeks is the longest cut (Ivan, 27 Dec): the one that already runs counts, a short pause does not reset it, two thirds of it does',()=>{
  const A=person(D);is(codes(A,[N('a','cut',13,'slow')]),'0 long');is(codes(A,[N('a','cut',12,'slow')]),'');
  is(codes(A,[N('a','cut',10,'slow'),N('b','maintain',2),N('c','cut',3,'slow')]),'2 soon');       // 10 + 3 with 2 of 7 weeks between
  is(codes(A,[N('a','cut',10,'slow'),N('b','maintain',2),N('c','cut',2,'slow')]),'');              // a diet break inside 12
  is(codes(A,[N('a','cut',10,'slow'),N('b','maintain',7),N('c','cut',10,'slow')]),'');
  const B=person(D,{start:'2026-10-05'});                                                         // ten weeks already
  is(codes(B,[N('a','cut',3,'slow')]),'0 long','from today');is(codes(B,[N('a','cut',13,'slow')],'phase'),'0 long','with the phase');is(codes(B,[N('a','cut',12,'slow')],'phase'),'');
});
t('the fast pace is for six weeks',()=>{const A=person(D);is(codes(A,[N('a','cut',7,'fast')]),'0 fast');is(codes(A,[N('a','cut',6,'fast')]),'')});
t('six periods and 52 weeks at most',()=>{
  const A=person(D), m=n=>Array.from({length:n},(_,i)=>N('p'+i,'maintain',4));
  is(codes(A,m(6)),'');is(codes(A,m(7)),'6 many');is(codes(A,[N('a','maintain',53)]),'0 year');is(codes(A,[N('a','maintain',52)]),'');
});
t('what is refused is not written',()=>{
  const A=person(D), s=JSON.stringify(A.ST);ok(A.yearSave({from:'today',list:[N('a','cut',17,'slow')]},'on').bad.length);is(JSON.stringify(A.ST),s);
});
t('the band starts at today’s weight and only widens, by the slowest and the fastest pace of each period',()=>{
  /* slow cut: 0.25–0.5 % a week around 0.375: ± 0.125 % of 84 kg, 0.105 kg a week, 0.42 after four; then ± 0.1 % */
  const A=person(D);A.yearSave({from:'today',list:[N('a','cut',4,'slow'),N('b','maintain',4)]},'on');
  const b=A.yearBand(A.yearOn());is(b[0],[D,84,84]);
  ok(Math.abs((b[1][1]-b[1][2])/2-.42)<.03,JSON.stringify(b[1]));const w=b.map(x=>x[1]-x[2]);ok(w[1]>w[0]&&w[2]>w[1],w.join(' '));
  ok(Math.abs((w[2]-w[1])/2-.33)<.03,'four weeks at ±0.1 % of 82.7: '+(w[2]-w[1])/2);
});
t('the suggestion follows the running phase and passes every guard',()=>{
  const A=person(D,{start:'2026-11-30'}), s=A.yearSuggest();
  is([s.src,s.list.map(p=>p.kind+' '+p.weeks)],['phase',['cut 8','maintain 5','bulk 16']]);is(s.bad,[]);
  is(person(D,{kind:'bulk'}).yearSuggest().list.map(p=>p.kind),['bulk','maintain','cut']);
  const M=person(D,{born:2010,kind:'maintain'}).yearSuggest();ok(M.list.every(p=>p.kind!=='cut'),'a cut suggested under 18');
  const H=person(D,{height:0}).yearSuggest();ok(H.list.every(p=>p.kind!=='cut'));is(H.note.bad[0].code,'height','why the cut that runs is not there');
});
t('the next period changes nothing by itself: it is asked, "not now" is kept, and yes changes the phase with a line in the journal',()=>{
  const A=person(D);A.yearSave({from:'today',list:[N('a','cut',4),N('b','maintain',4)]},'on');is(A.yearDue(),null);
  A.clock('2027-01-11');const g=JSON.stringify([A.ST.food.phase,A.ST.food.goals]);
  const d=A.yearDue();is([d.i,d.p.kind,d.asked],[1,'maintain',false]);is(JSON.stringify([A.ST.food.phase,A.ST.food.goals]),g,'changed without a tap');
  A.yearAnswer(1,'no');is(A.yearDue().asked,true);is(JSON.stringify([A.ST.food.phase,A.ST.food.goals]),g);
  const n=A.ST.phlog.length;A.yearGo(1);is([A.ST.food.phase.kind,A.ST.food.phase.start,A.ST.food.phase.weeks],['maintain','2027-01-11',4]);is(A.yearDue(),null);
  ok(A.ST.phlog.length>n&&A.ST.phlog.some(x=>/yearGo/.test(JSON.stringify(x))),'no line in the journal');
});
t('maintenance after a recomposition is the same phase: nothing is asked',()=>{
  const A=person(D,{kind:'maintain'});A.yearSave({from:'today',list:[N('a','recomp',4),N('b','maintain',4)]},'on');A.clock('2027-01-11');is(A.yearDue(),null);
});
t('a plan in force keeps the days that are behind when a later period changes',()=>{
  const A=person(D);A.yearSave({from:'today',list:[N('a','cut',4),N('b','maintain',4)]},'on');A.clock('2027-01-20');
  for(let i=0;i<30;i++)A.addBW(83,A.addDays('2027-01-20',-i));
  const was=JSON.stringify(A.yearOn().list[0]), s=A.yearSpec();s.list[1].weeks=6;is(A.yearSave(s).bad,[]);
  const y=A.yearOn();is(JSON.stringify(y.list[0]),was);is([y.list[1].a,y.list[1].b,y.list[1].w1],['2027-01-11','2027-02-22',83]);is(y.st,'on');
});
t('counted again from today: the weight of today, what is left of the period, the finished one gone',()=>{
  const A=person(D);A.yearSave({from:'today',list:[N('a','maintain',4),N('b','cut',6),N('c','maintain',4)]},'on');A.clock('2027-01-20');
  for(let i=0;i<30;i++)A.addBW(83,A.addDays('2027-01-20',-i));
  is(A.yearAgain().bad,[]);const y=A.yearOn();is([y.from,y.w,y.list.map(p=>p.id+' '+p.weeks)],['2027-01-20',83,['b 5','c 4']]);
});
t('a start inside a cut, the weeks from a cut to a start and the biggest running week are read from the calendar',()=>{
  const A=person(D);A.yearSave({from:'today',list:[N('a','cut',4),N('b','maintain',4),N('c','bulk',8)]},'on');
  is(A.yearFit(A.yearOn()),[]);
  A.calPut({date:'2027-01-03',sport:'run',kind:'race',dist:10,name:'Ten'});A.calPut({date:'2027-02-08',sport:'run',kind:'race',dist:21.1,name:'Half'});
  A.calPut({date:'2027-01-19',sport:'run',kind:'long',dist:30});
  const f=A.yearFit(A.yearOn());is(f.map(x=>x.k+' '+(x.x?x.x.name:x.p.kind)+(x.days?' '+x.days:'')),['in Ten','after Half 28','run maintain']);
});
t('the plan travels: the later decision wins whole, a copy keeps it to the letter, an unreadable one is no plan',()=>{
  const A=person(D);A.yearSave({from:'today',list:[N('a','cut',4),N('b','maintain',4)]},'on');const one=JSON.parse(JSON.stringify(A.ST));
  A.yearDrop();const off=JSON.parse(JSON.stringify(A.ST));
  is(A.syncMerge(one,off).food.year.st,'off','deleted later');is(A.syncMerge(off,one).food.year.st,'off');
  ok(A.SYNC_DECISIONS.some(p=>p.join('.')==='food.year'),'not a decision on every path');
  const y=JSON.stringify(one.food.year);A.ST=one;A.normalizeFood();is(JSON.stringify(A.ST.food.year),y,'the copy came back changed');
  for(const bad of [5,{st:'on'},{at:1,st:'on',from:D,w:84,list:[{id:'a',kind:'cut',a:D,b:D,w0:84,w1:80}]},Object.assign({},one.food.year,{list:[Object.assign({},one.food.year.list[0],{id:'x");alert(1)//'})]})]){
    A.ST.food.year=bad;A.normalizeFood();is(A.ST.food.year,null);is(A.yearOn(),null)}
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
