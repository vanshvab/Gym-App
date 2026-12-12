/* OVERHUMAN — the coach judges the scale against the rate that was chosen,
   not against fixed bands of its own (claude/qa/algo-audit-nutrition.md, N5).

   What was wrong: until a check-in exists (two to four weeks of logged food)
   the phase has no pace verdict, and the coach's own card judged the scale
   against fixed bands: a cut 0.5–1 % a week, a bulk "ok" from 0.1 to 0.6 %.
   The owner, on the recommended cut of 0.5–0.75 %, read "0.42–0.85 kg for
   you"; a bulk at 0.35 % a week read "within the target" while the
   recommended bulk is 0.12–0.23 %.

   Real data: the owner's weigh-ins from Hevy (test/fixtures/real/
   hevy-bodyweight-anon.json, placed before the clock as test/weight-pace.test.js
   does) and his Hevy / Garmin history (test/real-nutrition.js); no food logged,
   so there is no check-in. By hand (test/weight-pace.test.js has the least
   squares): the pace over the last 21 days is −1.39 kg a week, the mean of
   those weigh-ins 85.1375 kg; the recommended cut 0.5–0.75 % (DIET_PRESETS:
   Helms 2014, Garthe 2011) is 0.4257–0.6385 → 0.43–0.64 kg; −1.39 is past
   it → "falling faster". The slow cut, 0.25–0.5 %: 0.2128–0.4257 → 0.21–0.43. The cards keep their
   codes, so "Why, and what to do?" (domain/explain.js) stays on them.

     node test/pace-band.test.js                                              */
const fs=require('fs'),path=require('path');
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const BW=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8')).weighins;
const DAY='2026-12-11';
function owner(goal,preset){
  const A=lifter(DAY,{goal:goal||'cut',phaseStart:'2026-10-30'});
  A.ST.profile.bw=[];BW.forEach(w=>A.addBW(w.kg,A.addDays(DAY,-w.daysAgo)));
  A.ST.food.log=[];
  if(preset)A.startPhase({kind:goal,preset,start:'2026-10-30'});
  return A;
}
const card=(A,re)=>A.coach().find(x=>re.test(x.code||''));
t('precondition: no check-in, a pace from the real weigh-ins',()=>{
  const A=owner();
  ok(A.checkIn()===null,'no check-in');
  ok(Math.abs(A.weightPace().perWeek-(-1.39))<0.01,'pace '+A.weightPace().perWeek);
});
t('the recommended cut: the card names 0.5–0.75 % and 0.43–0.64 kg, not 0.5–1 % and 0.85',()=>{
  const A=owner(), c=card(A,/^cut/);
  ok(c&&c.code==='cutfast',c&&c.code);
  ok(/0\.5–0\.75%/.test(c.p)&&/0\.43–0\.64 kg/.test(c.p),c.p);
  ok(!/0\.5–1%/.test(c.p)&&!/0\.85/.test(c.p),'the fixed band is still there: '+c.p);
});
t('the slow cut chosen (0.25–0.5 %): its own band, 0.21–0.43 kg',()=>{
  const A=owner('cut','slow'), c=card(A,/^cut/);
  ok(c&&/0\.25–0\.5%/.test(c.p)&&/0\.21–0\.43 kg/.test(c.p),c&&c.p);
});
t('a bulk at 0.35 % a week is past the recommended 0.12–0.23 %: "faster", not "within the target"',()=>{
  const A=owner('bulk','rec');
  const base=84,step=84*0.0035/7;
  A.ST.profile.bw=[];for(let i=20;i>=0;i-=2)A.addBW(Math.round((base+(20-i)*step)*100)/100,A.addDays(DAY,-i));
  const c=card(A,/^bulk/);
  ok(c&&c.code==='bulkfast',c&&c.code);
});
t('the cards keep their explain button: the codes are explainable',()=>{
  const A=owner(), c=card(A,/^cut/);
  ok(A.explainable(c),'not explainable: '+c.code);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
