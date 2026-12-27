/* OVERHUMAN — how long a cut may run (Ivan, 27 Dec: «12 тижнів це максимум по сушці»; of a week eaten over: «це не
   вважається сушкою», «цей тиждень не вийшов, ми можемо продовжити ще плюс 1 тиждень»).

   What the person sees: a cut ends in maintenance after 12 weeks in a row, never without a week's notice; a week the
   food log shows was no deficit is not one of the 12 and can be added at the end; a new cut waits two weeks.

   The owner's real weigh-ins and history (test/real-nutrition.js). The food is a flat day, as in
   test/suggested-changes.test.js, so every expected figure is worked out by hand: the burn is set to 2 600 kcal, and at
   about 84 kg "holding" is 0.1 % of the weight a week, 0.084 kg × 7 700 ÷ 7 = 92 kcal a day, so a week is no cut from
   about 2 508 kcal a day. */
const R=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const START='2025-08-01';                                   // + 77 days = 17 Oct (11 weeks), + 84 = 24 Oct (12 weeks)
const plus=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
function cut(day,o){const A=R.lifter(day,{goal:'cut',phaseStart:START});A.ST.food.log=[];if(o&&o.preset)A.startPhase({kind:'cut',preset:o.preset});return A}
function eat(A,from,kcal,days,x){for(let i=0;i<(days||7);i++){const d=plus(from,i);A.ST.food.log.push({id:'e'+d,date:d,name:'meal',g:100,per:Object.assign({kcal:kcal,p:180,c:200,f:70},x)})}}
const burns=(A,k)=>{A.ST.food.plan={tdee:k,n:3,date:START,held:0,kcal:0,floor:null};A.ST.food.checkins=[]};
const later=(A,day)=>{const B=R.boot(day+'T12:00:00');B.ST=JSON.parse(JSON.stringify(A.ST));B.normalizeFood();return B};
const open=(A,day)=>{const B=later(A,day);B.phaseDue();return B};

t('opened every week: 11 weeks say when it ends, on the day of 12 it is maintenance',()=>{
  let A=cut('2025-10-10');is(A.phaseDue(),false,'10 weeks: nothing');
  A=open(A,'2025-10-17');is([A.curPhase().kind,A.cutCapNow().end],['cut','2025-10-24'],'11 weeks');
  A=open(A,'2025-10-23');is(A.curPhase().kind,'cut','the day before');
  A=open(A,'2025-10-24');is([A.curPhase().kind,A.curPhase().start,A.ST.profile.goal],['maintain','2025-10-24','maintain']);
  is(A.curPhase().weeks,4,'two thirds of 12 is 8, a month at most');is(A.ST.food.phases[0].end,'2025-10-24','the cut is closed');
  is(A.cutRestNow(),{from:'2025-11-07',best:'2025-11-21'},'two weeks, better four');
});
t('a cut already 13 weeks long is not changed unasked: a week of notice first',()=>{
  let A=cut('2025-10-31');const k=A.ST.food.goals.kcal;
  A=open(A,'2025-10-31');is([A.curPhase().kind,A.ST.food.goals.kcal,A.cutCapNow().end],['cut',k,'2025-11-07']);
  A=open(A,'2025-11-06');is(A.curPhase().kind,'cut');
  A=open(A,'2025-11-07');is(A.curPhase().kind,'maintain');
});
t('the calories go up step by step, never by more than 250 in the first week',()=>{
  let A=cut('2025-10-17');A.phaseDue();const was=A.ST.food.goals.kcal;
  A=open(A,'2025-10-24');const now=A.ST.food.goals.kcal;ok(now>was&&now-was<=250,was+' → '+now);
});
t('a week at the burn or over it is no cut: +300 over 2 600, and 2 520; 2 490 still is',()=>{
  const wk='2025-09-05';
  [[2900,true],[2520,true],[2490,false],[2300,false]].forEach(x=>{
    const A=cut('2025-09-12');burns(A,2600);eat(A,wk,x[0]);const r=A.cutWeekRead(wk,A.trendSeries(40));
    is(r.off,x[1],x[0]+' kcal');is([r.intake,r.tdee],[x[0],2600]);
  });
});
t('over the target but under the burn, or fat over its target: the week counts',()=>{
  const A=cut('2025-09-12');burns(A,2600);eat(A,'2025-09-05',2300,7,{f:140});
  is(A.cutWeekOff(),null);ok(Math.abs(A.cutRun().weeks-6)<1e-9,'six weeks');
});
t('too few days of food, or a burn that is only estimated while the weight falls: the week counts',()=>{
  const A=cut('2025-09-12');burns(A,2600);eat(A,'2025-09-05',3000,4);is(A.cutWeekOff(),null,'4 days');
  A.ST.food.log=[];eat(A,'2025-09-05',3000,5);ok(A.cutWeekOff(),'5 days are enough');
  const B=cut('2025-09-12');B.ST.food.plan=null;B.ST.food.checkins=[];B.ST.profile.bw=[];
  for(let i=0;i<60;i++)B.addBW(90-i*0.1,plus('2025-07-15',i));          // 0.7 kg a week down
  eat(B,'2025-09-05',4000);is(B.cutWeekOff(),null,'an estimate against a falling weight');
  B.ST.profile.bw=[];for(let i=0;i<60;i++)B.addBW(84,plus('2025-07-15',i));
  ok(B.cutWeekOff(),'the same food with the weight standing still');
});
t('two weeks that were no cut: the limit moves two weeks on',()=>{
  let A=cut('2025-10-24');burns(A,2600);eat(A,'2025-09-05',2900,14);
  const r=A.cutRun();is([Math.round(r.weeks*100)/100,r.off],[10,2]);
  is(A.phaseDue(),false,'12 weeks by the calendar, 10 of a cut');
  A=open(A,'2025-10-31');is(A.cutCapNow().end,'2025-11-07');
  A=open(A,'2025-11-07');is(A.curPhase().kind,'maintain');
});
t('the week is named with its numbers; one more is added to the plan once, and it is not asked again',()=>{
  const A=cut('2025-09-12');burns(A,2600);eat(A,'2025-09-05',2900);
  A.ST.food.checkins=[{date:START,kcal:2100}];A.ST.food.phase.weeks=8;
  const o=A.cutWeekOff();is([o.from,o.to,o.intake,o.tdee,o.goal,o.add],['2025-09-05','2025-09-11',2900,2600,2100,true]);
  const at=A.ST.food.phase.at;ok(A.cutWeekAnswer(true));is(A.ST.food.phase.weeks,9);ok(A.ST.food.phase.at>at,'stamped');
  is(A.cutWeekOff(),null);is(A.cutWeekAnswer(true),false);is(A.ST.food.phase.weeks,9);
  const B=cut('2025-09-12');burns(B,2600);eat(B,'2025-09-05',2900);B.ST.food.phase.weeks=8;
  B.cutWeekAnswer(false);is([B.ST.food.phase.weeks,B.cutWeekOff()],[8,null],'left as it is');
});
t('a new cut right after the limit, by every way in, is planned two weeks on and starts nothing',()=>{
  const done=()=>{let A=cut('2025-10-17');A.phaseDue();return open(A,'2025-10-24')};
  const WAYS={start:A=>A.startPhase({kind:'cut',preset:'rec'}),goal:A=>A.switchGoal('cut'),change:A=>A.goalChange('cut',0),plan:A=>A.planPhase({kind:'cut',start:'2025-10-25'})};
  Object.keys(WAYS).forEach(k=>{const A=done();WAYS[k](A);const ph=A.curPhase();
    is([ph.kind,ph.next&&ph.next.kind,ph.next&&ph.next.start],['maintain','cut','2025-11-07'],k)});
  let A=done();A.startPhase({kind:'cut',preset:'rec'});
  A=open(A,'2025-11-07');is([A.curPhase().kind,A.curPhase().start,A.cutLongest('rec')],['cut','2025-11-07',12],'then a full one');
});
t('a break of one week does not start the count again, two weeks do',()=>{
  let A=cut('2025-09-26');A.dietBreak(1);A=open(A,'2025-10-03');                   // 8 weeks, a week off
  is([A.curPhase().kind,A.cutLongest('rec'),A.curPhase().weeks],['cut',4,4],'12 − 8');
  let B=cut('2025-09-26');B.dietBreak(2);B=open(B,'2025-10-10');is(B.cutLongest('rec'),12);
});
t('a break is offered from week 8 to the last week, and not in it: maintenance is coming anyway',()=>{
  ok(cut('2025-10-16').breakOffer(),'10.9 weeks');is(cut('2025-10-17').breakOffer(),null,'11 weeks');
});
t('the aggressive pace: six weeks, and not after six weeks of another one',()=>{
  let A=cut('2025-09-05',{preset:'fast'});A.phaseDue();is(A.cutCapNow().end,'2025-09-12','5 weeks in');
  A=open(A,'2025-09-12');is(A.curPhase().kind,'maintain');
  A.startPhase({kind:'cut',preset:'rec'});is([A.curPhase().kind,A.curPhase().next.start],['maintain','2025-09-26'],'a slower one waits too');
  const B=cut('2025-09-12');is(B.cutFastOk(),false);B.startPhase({kind:'cut',preset:'fast'});is(B.curPhase().preset,'rec');
});
t('no length over the limit is kept, whatever was asked',()=>{
  const A=cut('2025-09-12');A.startPhase({kind:'cut',preset:'slow',weeks:104,start:START});is(A.curPhase().weeks,12);
  const B=R.lifter('2025-09-12',{goal:'bulk'});B.startPhase({kind:'cut',preset:'fast',weeks:40});is(B.curPhase().weeks,6);
});
t('planning the same cut again from tomorrow does not start the count again',()=>{
  let A=cut('2025-10-10');A.planPhase({kind:'cut',preset:'rec',start:'2025-10-11'});A=open(A,'2025-10-12');
  is(A.curPhase().start,'2025-10-11');ok(A.cutRun().weeks>10,'still '+A.cutRun().weeks);
  A.startPhase({kind:'cut',preset:'rec',start:'2025-10-12'});ok(A.cutRun().weeks>10,'and after its first day is moved: '+A.cutRun().weeks);
});
t('the first day moved to today does not start the count again; moved earlier it counts from there',()=>{
  const A=cut('2025-10-17');A.startPhase({kind:'cut',preset:'rec',start:'2025-10-17'});
  is([A.curPhase().start,Math.round(A.cutRun().weeks)],['2025-10-17',11]);
  A.startPhase({kind:'cut',preset:'rec',start:'2025-07-25'});is(Math.round(A.cutRun().weeks),12);
});
t('what was said at the aggressive pace is not notice for the longer limit of a slower one',()=>{
  let A=cut('2025-09-05',{preset:'fast'});A.phaseDue();ok(A.cutCapNow().said,'said at five weeks');
  A.startPhase({kind:'cut',preset:'rec'});A=open(A,'2025-09-08');is(A.cutCapNow().said,false,'taken back');
  A=open(A,'2025-10-28');is([A.curPhase().kind,A.cutCapNow().end],['cut','2025-11-04'],'12.6 weeks: seven days from now');
});
t('a new cut dated back into the rest begins on the day the rest ended',()=>{
  let A=cut('2025-10-17');A.phaseDue();A=open(A,'2025-10-24');A=later(A,'2025-11-20');          // the rest was over on 7 Nov
  A.startPhase({kind:'cut',preset:'rec',start:'2025-10-31'});is([A.curPhase().kind,A.curPhase().start],['cut','2025-11-07']);
});
t('... and dated back into the last cut itself, too',()=>{
  let A=cut('2025-10-17');A.phaseDue();A=open(A,'2025-10-24');A=later(A,'2025-11-20');
  A.startPhase({kind:'cut',preset:'rec',start:'2025-10-02'});is([A.curPhase().kind,A.curPhase().start,Math.round(A.cutRun().weeks*7)],['cut','2025-11-07',13]);
});
t('a first day set eight weeks back by mistake and put right gives the weeks back',()=>{
  const A=R.lifter('2025-10-17',{goal:'bulk'});A.startPhase({kind:'cut',preset:'rec'});
  A.startPhase({kind:'cut',preset:'rec',start:'2025-08-22'});is(Math.round(A.cutRun().weeks),8);
  A.startPhase({kind:'cut',preset:'rec',start:'2025-10-17'});is([A.cutRun().weeks,A.cutLongest('rec')],[0,12]);
  const B=R.lifter('2025-10-17',{goal:'bulk'});B.startPhase({kind:'cut',preset:'rec',start:'2025-08-22'});B.startPhase({kind:'cut',preset:'rec',start:'2025-10-17'});is(B.cutRun().weeks,0,'begun with the wrong day');
});
t('a length shorter than the weeks already done is not kept',()=>{const A=cut('2025-10-10');A.startPhase({kind:'cut',weeks:8});is(A.curPhase().weeks,11,'the eleventh week')});
t('two records of cuts over the same days are counted once',()=>{
  const A=cut('2025-10-10');A.ST.food.phases=[{id:'o',kind:'cut',preset:'rec',start:'2025-07-25',end:'2025-08-29'}].concat(A.ST.food.phases);
  is(Math.round(A.cutRun().weeks*7),77,'25 July to 10 October');
});
t('two phones make the same phase of it, and a later choice of the person is newer',()=>{
  const A=cut('2025-10-17');A.phaseDue();
  const x=open(A,'2025-10-24').curPhase(), y=open(A,'2025-10-24').curPhase();is([x.id,x.at,x.start],[y.id,y.at,y.start]);
  const p=later(A,'2025-10-23');p.startPhase({kind:'cut',preset:'slow'});ok(p.curPhase().at>x.at);
});
t('a bulk planned to follow stays planned',()=>{
  let A=cut('2025-10-17');A.planPhase({kind:'bulk',start:'2025-10-31'});A.phaseDue();A=open(A,'2025-10-24');
  is([A.curPhase().kind,A.curPhase().next.kind,A.curPhase().next.start],['maintain','bulk','2025-10-31']);
});
t('a cut with no known start is left alone',()=>{
  const A=cut('2025-10-31');A.ST.food.phase.start=null;is([A.cutCapNow(),A.phaseDue()],[null,false]);
});
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
