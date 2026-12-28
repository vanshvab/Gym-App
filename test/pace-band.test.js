/* OVERHUMAN — the coach judges the scale against the rate that was chosen,
   not against fixed bands of its own (claude/qa/algo-audit-nutrition.md, N5).

   What was wrong: until a check-in exists (two to four weeks of logged food)
   the phase has no pace verdict, and the coach's own card judged the scale
   against fixed bands: a cut 0.5–1 % a week, a bulk "ok" from 0.1 to 0.6 %.
   A person on the recommended cut of 0.5–0.75 % read a band up to 1 % "for
   you"; a bulk at 0.35 % a week read "within the target" while the
   recommended bulk is 0.12–0.23 %.

   Data: made-up weigh-ins (test/fixtures/made/bodyweight.json, placed before
   the clock as test/weight-pace.test.js does) on the lifter of
   test/real-nutrition.js; no food logged,
   so there is no check-in. By hand (test/weight-pace.test.js has the least
   squares): the pace over the last 21 days is −1.32 kg a week, the mean of
   those weigh-ins 79.4875 kg; the recommended cut 0.5–0.75 % (DIET_PRESETS:
   Helms 2014, Garthe 2011) is 0.3974–0.5962 → 0.4–0.6 kg; −1.32 is past
   it → "falling faster". The slow cut, 0.25–0.5 %: 0.1987–0.3974 → 0.2–0.4. The cards keep their
   codes, so "Why, and what to do?" (domain/explain.js) stays on them.

     node test/pace-band.test.js                                              */
const fs=require('fs'),path=require('path');
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const BW=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','bodyweight.json'),'utf8')).weighins;
const DAY='2026-12-11';
function person(goal,preset){
  const A=lifter(DAY,{goal:goal||'cut',phaseStart:'2026-10-30'});
  A.ST.profile.bw=[];BW.forEach(w=>A.addBW(w.kg,A.addDays(DAY,-w.daysAgo)));
  A.ST.food.log=[];
  if(preset)A.startPhase({kind:goal,preset,start:'2026-10-30'});
  return A;
}
const card=(A,re)=>A.coach().find(x=>re.test(x.code||''));
t('precondition: no check-in, a pace from the weigh-ins',()=>{
  const A=person();
  ok(A.checkIn()===null,'no check-in');
  ok(Math.abs(A.weightPace().perWeek-(-1.32))<0.01,'pace '+A.weightPace().perWeek);
});
t('the recommended cut: the card names 0.5–0.75 % and 0.4–0.6 kg, not 0.5–1 % and 0.79',()=>{
  const A=person(), c=card(A,/^cut/);
  ok(c&&c.code==='cutfast',c&&c.code);
  ok(/0\.5–0\.75%/.test(c.p)&&/0\.4–0\.6 kg/.test(c.p),c.p);
  ok(!/0\.5–1%/.test(c.p)&&!/0\.79/.test(c.p),'the fixed band is still there: '+c.p);
});
t('the slow cut chosen (0.25–0.5 %): its own band, 0.2–0.4 kg',()=>{
  const A=person('cut','slow'), c=card(A,/^cut/);
  ok(c&&/0\.25–0\.5%/.test(c.p)&&/0\.2–0\.4 kg/.test(c.p),c&&c.p);
});
t('a bulk at 0.35 % a week is past the recommended 0.12–0.23 %: "faster", not "within the target"',()=>{
  const A=person('bulk','rec');
  const base=80,step=80*0.0035/7;
  A.ST.profile.bw=[];for(let i=20;i>=0;i-=2)A.addBW(Math.round((base+(20-i)*step)*100)/100,A.addDays(DAY,-i));
  const c=card(A,/^bulk/);
  ok(c&&c.code==='bulkfast',c&&c.code);
});
t('the cards keep their explain button: the codes are explainable',()=>{
  const A=person(), c=card(A,/^cut/);
  ok(A.explainable(c),'not explainable: '+c.code);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
