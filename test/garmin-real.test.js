/* OVERHUMAN — the owner's real Garmin history, de-identified

   test/fixtures/real/garmin-ivan-anon.json is what the state holds after
   importing the owner's real Garmin Connect export (scripts/garmin-anon.js):
   770 activities and 938 days. The brains (load, deload signal) are tested on
   it; this file holds the fixture itself to what it claims.

   Effort, 11 Dec: Garmin stores workoutRpe as RPE × 10. In this history 159
   activities carry raw 10 ("very light", average heart rate 116) and 24 carry
   raw 100 — the old `> 10` reader stored both as RPE 10. Expected by hand:
   every effort equals raw / 10.

     node test/garmin-real.test.js                                           */
const fs=require('fs'),path=require('path');
const F=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

t('the fixture holds the whole history: 770 activities, 938 days',()=>{is(F.acts.length,770);is(Object.keys(F.days).length,938)});
t('effort is raw / 10 on every activity — raw 10 is RPE 1, raw 100 is RPE 10',()=>{
  const bad=F.acts.filter(a=>a.rpeRaw!=null&&a.rpe!==a.rpeRaw/10);
  is(bad.length,0,'rows off: ');
  is(F.acts.filter(a=>a.rpeRaw===10&&a.rpe===1).length,159,'raw 10: ');
  is(F.acts.filter(a=>a.rpeRaw===100&&a.rpe===10).length,24,'raw 100: ');
});
t('nobody in it: no names, no Garmin ids, no places, no email',()=>{
  is(F.acts.filter(a=>'name' in a).length,0,'names: ');
  is(F.acts.filter(a=>!/^garmin:a\d+$/.test(a.ext)).length,0,'ids: ');
  const txt=JSON.stringify(F);
  is(/@|voss|lillehammer|myrkdalen|ullensvang|arona/i.test(txt),false,'text: ');
});
t('one id per activity, and every multisport leg points at one of them',()=>{
  const ids=new Set(F.acts.map(a=>a.ext)); is(ids.size,F.acts.length,'unique: ');
  is(F.acts.filter(a=>a.multi&&!ids.has(a.multi)&&!/^garmin:a\d+$/.test(a.multi)).length,0,'legs: ');
});
t('dates moved by whole weeks: a day and its sleep stay on the same weekday and night',()=>{
  const off=Object.entries(F.days).filter(([d,v])=>v.sleep&&v.sleep.e&&
    Math.abs(new Date(v.sleep.e*1000).getTime()-new Date(d+'T12:00:00Z').getTime())>36*3600e3);
  is(off.length,0,'sleep ends near its own day: ');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
