/* OVERHUMAN — a pregnancy in the cycle records: the app sets no pace for weight and says nothing it cannot know
   (Ivan, 28 Dec: option B). Each test is one thing a person saw, or must never see.

   The person of test/year-plan-boot.js as a woman of 170 cm, 70 kg on each of the last 30 days, 2 700 kcal a day measured.
   By hand, as test/year-plan.test.js works it out from the published rates (S141) and 7 700 kcal a kilogram:
     a cut at 0.6 % of 70 kg a week is 0.42 kg, 462 kcal a day: 2 700 − 462 = 2 238, to ten 2 240;
     maintenance is the expenditure itself: 2 700.
   "Pregnancy normally lasts from 37 weeks to 42 weeks from the first day of your last period" (NHS): 42 × 7 = 294 days.
   Caffeine: 400 mg a day for an adult, 200 mg in pregnancy (EFSA 2015; Mattilsynet; NHS).
     node test/pregnancy.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {person}=require('./year-plan-boot.js');
let pass=0,fail=0;const Q=[];
function t(n,f){Q.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const D='2026-12-14', LAST='2026-11-20';
/* a woman on a running cut, with a cycle; mark: a file marked her newest first day */
function her(o){
  o=o||{};const A=person(D,Object.assign({sex:'f',height:170,kg:70},o));
  /* the phase again, now that the expenditure is the measured 2 700 (person() sets it after its own start) */
  if(o.kind!=='maintain'){A.startPhase({kind:'maintain'});A.startPhase({kind:o.kind||'cut',preset:'rec',start:D})}
  A.PRIV=Object.assign({},A.PRIV,{cycle:{has:true,asked:'2026-09-01'},periods:['2026-09-25','2026-10-23',LAST],preg:o.mark===false?{}:{[LAST]:true}});
  return A;
}
const kind=A=>A.ST.food.phase.kind, kcal=A=>A.ST.food.goals.kcal;

t('ASSUMPTION: without a mark this woman is on a cut at 2 240 kcal, and a mark alone writes nothing',()=>{
  const A=her({mark:false});is([kind(A),kcal(A),A.pregNow()],['cut',2240,false]);
  const B=her(), before=JSON.stringify(B.ST);ok(B.pregNow(),'the mark is not read');B.pregInfo();B.cycFromStore(D);B.cafDayLimit();
  is(JSON.stringify(B.ST),before,'a reading wrote the state');
});
t('her cut went on with a deficit although a pregnancy was marked: it stops, calories go to maintenance, nothing counts down',()=>{
  const A=her();ok(A.phaseHoldCheck(),'nothing was done');
  is([kind(A),kcal(A),A.ST.food.phase.weeks,A.ST.profile.goal],['maintain',2700,null,'maintain']);
  is(A.ST.food.phases[0].kind,'cut','the cut is not in the history');ok(!A.phaseHoldCheck(),'done twice');
});
t('a bulk stops the same way, and a cut or a bulk waiting for its day is dropped as a value',()=>{
  const A=her({kind:'bulk'});A.phaseHoldCheck();is(kind(A),'maintain');
  const B=her({kind:'maintain',mark:false});B.planPhase({kind:'cut',start:B.addDays(D,7)});ok(B.ST.food.phase.next,'ASSUMPTION BROKEN: no planned cut');
  B.PRIV=Object.assign({},B.PRIV,{preg:{[LAST]:true}});ok(B.phaseHoldCheck());is(B.ST.food.phase.next,null);
});
t('no way in starts a deficit or a surplus: the phase screen, the goal, a plan for later, the year plan',()=>{
  const A=her({kind:'maintain'});
  is([A.phaseKindFor('cut'),A.phaseKindFor('bulk'),A.phaseKindFor('maintain')],['maintain','maintain','maintain']);
  const r=A.startPhase({kind:'cut',preset:'fast'});is([kind(A),r.swapped,kcal(A)],['maintain',true,2700]);
  A.switchGoal('bulk');is(kind(A),'maintain');A.goalChange('cut',0);is(kind(A),'maintain');
  A.planPhase({kind:'cut',start:A.addDays(D,7)});is(((A.ST.food.phase.next||{}).kind)||'maintain','maintain');
  const bad=A.yearBuild({from:'today',list:[{id:'a',kind:'cut',by:'n',goal:null,weeks:4,preset:'rec'},{id:'b',kind:'bulk',by:'n',goal:null,weeks:8,preset:'rec'}]},null).bad.map(b=>b.i+' '+b.code).join(',');
  is(bad,'0 preg,1 pregb');
});
t('a target she typed herself stays as typed',()=>{
  const A=her();A.setManualTargets({kcal:1900,p:120,c:200,f:60});is([A.dietStyle(),kcal(A)],['manual',1900],'ASSUMPTION BROKEN: not her own target');
  A.phaseHoldCheck();is([kind(A),kcal(A)],['maintain',1900]);
});
t('the weekly loop is frozen and nothing judges the pace: no check-in is due, none is made, no suggestion, no "goal reached"',()=>{
  const A=her({mark:false});
  /* 30 days of 2 700 kcal eaten at a level weight: a measurement the loop would act on */
  for(let i=1;i<=30;i++)A.addFood({date:A.addDays(D,-i),name:'Day',g:100,per:{kcal:2700,p:120,c:300,f:90}});
  A.ST.profile.goalW=71;
  ok(A.checkInDue(),'ASSUMPTION BROKEN: no check-in due without a mark');ok(A.checkIn(),'ASSUMPTION BROKEN: no check-in without a mark, so its absence with one proves nothing');
  /* her goal weight of 71 kg is reached on the cut at 70, and her own typed target is one the plan review speaks about */
  ok(A.goalReached(),'ASSUMPTION BROKEN: the goal weight is not reached without a mark');
  ok(A.suggList().some(x=>x.kind==='goal'),'ASSUMPTION BROKEN: nothing is suggested without a mark');
  A.setManualTargets({kcal:2600,p:120,c:300,f:90});ok(A.planReview(),'ASSUMPTION BROKEN: no plan review without a mark');
  A.PRIV=Object.assign({},A.PRIV,{preg:{[LAST]:true}});
  is([A.goalReached(),A.suggList(),A.planReview()],[null,[],null],'before the phase is even moved');
  A.phaseHoldCheck();
  is([A.checkInDue(),A.checkIn(),A.paceNow(),A.suggList(),A.goalReached(),A.planReview(),A.realPush(7)],[false,null,null,[],null,null,null]);
});
t('the forecast is paused: no next period, no days past it, no fertile days, no water days from a forecast',()=>{
  const A=her({mark:false}), p0=A.cycFromStore(D).p;ok(p0&&!p0.stale&&p0.next,'ASSUMPTION BROKEN: no forecast without a mark');
  A.PRIV=Object.assign({},A.PRIV,{preg:{[LAST]:true}});
  const c=A.cycFromStore(D);is([c.p.stale,c.p.paused,c.p.next,c.p.late,c.p.fertile],[true,true,undefined,undefined,undefined]);
  ok(c.water.every(w=>!w.forecast),'a forecast period still carries water days');
  /* three weeks on, where the old forecast counted days past it */
  A.clock('2027-01-10');ok(!A.cycFromStore('2027-01-10').p.late,'days past the forecast are counted');
});
t('the day\'s caffeine figure is 200 mg, and 400 again without the mark',()=>{
  const A=her();is(A.cafDayLimit(),200);A.setPregnant(false);is(A.cafDayLimit(),400);
});
t('"This is not right": one answer takes a file\'s mark off, and importing the same file again does not put it back',()=>{
  const A=her();A.phaseHoldCheck();A.setPregnant(false);
  is([A.pregNow(),A.PRIV.pg.on,A.ST.cycle.pg.on,typeof A.ST.cycle.pg.at],[false,false,false,'number']);
  A.cyiApplyPriv&&A.cyiApplyPriv({add:[],ends:[],days:[],preg:[LAST]});
  A.PRIV.preg[LAST]=true;A.psave();ok(!A.pregNow(),'the mark came back over her answer');
  is(kind(A),'maintain','the cut started again by itself');
});
t('her own switch: on from today, off by her word, off when a later first day is logged',()=>{
  const A=her({mark:false,kind:'maintain'});A.setPregnant(true);is(A.pregInfo(),{since:D,own:true});
  A.addPeriod(D);ok(A.pregNow(),'a first day logged on the same day ended it');
  A.clock('2027-02-01');A.addPeriod('2027-01-30');ok(!A.pregNow(),'a later first day did not end it');
  const B=her({mark:false,kind:'maintain'});B.setPregnant(true);B.setPregnant(false);ok(!B.pregNow());
  /* said "no" long before a file's mark on a later period: the file's mark holds */
  const C=her({mark:false,kind:'maintain'});C.PRIV.pg={on:false,since:'2026-10-01'};C.PRIV.preg={[LAST]:true};ok(C.pregNow(),'an old no answered a later mark');
});
t('an old mark says nothing about today: it holds through day 294 and not on day 295',()=>{
  const A=her();A.clock(A.addDays(LAST,294));ok(A.pregNow(A.addDays(LAST,294)),'day 294');
  A.clock(A.addDays(LAST,295));ok(!A.pregNow(A.addDays(LAST,295)),'day 295');
  const B=her({kind:'maintain',mark:false});B.PRIV.periods=['2023-03-01'];B.PRIV.preg={'2023-03-01':true};ok(!B.pregNow(),'a mark of 2023 holds a target in 2026');
});
t('"No cycle" said outright hides this too; a mark on an older period is history, not today',()=>{
  const A=her();A.PRIV.cycle={has:false,asked:D};ok(!A.pregNow());
  const B=her();B.PRIV.preg={'2026-09-25':true};ok(!B.pregNow());
});
t('after it ends nothing starts again by itself and nothing is remembered: maintenance stays, a cut is her own tap',()=>{
  const A=her();A.phaseHoldCheck();A.setPregnant(false);
  is([kind(A),A.phaseHoldCheck()],['maintain',false]);
  A.startPhase({kind:'cut',preset:'rec'});is([kind(A),kcal(A)],['cut',2240]);
});
t('the reason never reaches the account: no word of it in the phase, the targets, the journals or anything outside the cycle',()=>{
  const A=her();A.phaseHoldCheck();A.checkIn();
  /* and a cut that waited for its day, dropped by the same rule: its line in the journal too */
  A.setPregnant(false);A.planPhase({kind:'cut',start:A.addDays(D,7)});ok(A.ST.food.phase.next,'ASSUMPTION BROKEN: no planned cut');A.setPregnant(true);
  const n=A.ST.phlog.length;ok(A.phaseHoldCheck()&&A.ST.phlog.length>n,'ASSUMPTION BROKEN: the drop wrote no line');A.save();
  const out=Object.assign({},A.ST);delete out.cycle;
  const j=JSON.stringify(out);
  ok(j.indexOf('"phlog"')>=0&&A.ST.phlog.length,'ASSUMPTION BROKEN: no journal to read');
  ok(!/preg|"pg"|вагітн|holdcheck/i.test(JSON.stringify([A.ST.food,A.ST.phlog,A.ST.synclog||[]])),'the food state or a journal names the reason: '+(JSON.stringify([A.ST.food,A.ST.phlog]).match(/.{30}(preg|"pg"|holdcheck).{0,30}/i)||[''])[0]);
  ok(!/preg|"pg":|вагітн/i.test(j),'something outside the cycle records names it');
});
t('the server takes her word out with the rest of the cycle when the cycle has no consent of its own',async()=>{
  const {cycleCut}=await import(path.join(__dirname,'..','worker','consent.js'));
  const st={profile:{name:'A'},cycle:{has:null,ask:null,periods:[],days:[],pg:{on:true,since:D,at:5}},stamps:{'cycle.pg':5,'food.phase':6}};
  ok(cycleCut(st),'nothing was cut');is(st,{profile:{name:'A'},stamps:{'food.phase':6}});
});
t('nothing that leaves the phone or is seen by others reads the mark: notifications, the feed, friends, sharing, the AI',()=>{
  const root=path.join(__dirname,'..'), hit=[];
  const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(/\.js$/.test(e.name))scan(f)});
  const OUT=/(notif|push|remind|feed|crew|friend|compete|share|invite|partner|coach|claude|mcp|\bai\b|ai-|-ai|bodyai|recap|export|backup|analytics|mail)/i;
  function scan(f){const rel=path.relative(root,f);if(!OUT.test(rel))return;const s=fs.readFileSync(f,'utf8');if(/pregNow|pregInfo|phaseHeld|setPregnant|\.pg\b|pgT|pgB/.test(s))hit.push(rel)}
  walk(path.join(root,'public','js','ui'));walk(path.join(root,'public','js','domain'));walk(path.join(root,'public','js','data'));walk(path.join(root,'worker'));
  ok(fs.readdirSync(path.join(root,'worker')).length>3,'ASSUMPTION BROKEN: nothing was scanned');
  is(hit,[]);
  /* and the words exist only where the person reads them on her own phone */
  const S=path.join(root,'public','js','data','strings'), where=fs.readdirSync(S).filter(f=>/pregnan|вагітн/i.test(fs.readFileSync(path.join(S,f),'utf8'))).sort();
  ok(where.indexOf('food.js')>=0,'ASSUMPTION BROKEN: the card has no text');
  is(where.filter(f=>OUT.test(f)&&f!=='claude.js'),[],'a text for a notification, the feed or sharing speaks of it');
});
(async()=>{for(const [n,f] of Q){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)})();
