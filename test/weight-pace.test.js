/* OVERHUMAN — one weight pace, the same on every screen.

   What Ivan saw: the analysis said he was losing about 1.4 kg a week, while
   the home tile, the profile and the body screen showed a much slower pace —
   the profile's "кг/тиждень" was half of it. Those three took the difference
   between the two halves of a fortnight (about one week of change) and the
   profile then halved it as if it were two. There is now one function,
   weightPace() in domain/training.js — a straight line through the last 21
   days — and every screen prints weightPaceText() of it.

   The weigh-ins are the owner's real ones (test/fixtures/real/
   hevy-bodyweight-anon.json), placed so the last one is today.

   The expected pace is worked out by hand, not read off the code. The eight
   weigh-ins inside the 21 days, as (day since the window opened, kg):
     (3,86.5) (4,85.8) (5,86.0) (6,85.6) (7,84.8) (8,85.4) (13,84.4) (21,82.6)
   mean x = 67/8 = 8.375, mean y = 681.1/8 = 85.1375
   Sxy = Σ(x−x̄)(y−ȳ) = −49.3125,  Sxx = Σ(x−x̄)² = 247.875
   slope = −0.198941 kg a day → −1.39259 kg a week → shown −1.39
   share = −1.39259 / 85.1375 = −1.6357 % → shown 1.64
   The slope's standard error (how much of the pace the scale's day-to-day
   noise could account for), used by the diet engine's verdict:
   residuals about the line Σr² = 0.60847, s² = 0.60847 / (8 − 2),
   se = √(s² / Sxx) × 7 = √(0.101412 / 247.875) × 7 = 0.14159 kg a week
   The old rule on the same data: last 14 days = 84.8, 85.4, 84.4, 82.6;
   later half 83.5 minus earlier half 85.1 = −1.6 "kg in 2 weeks", and the
   profile's −0.80 kg a week — 0.59 short of the line.

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
const fs=require('fs'),path=require('path');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8'));
const SEED="ST.profile.bw=[];"+JSON.stringify(FIX.weighins)+".forEach(function(w){addBW(w.kg,addDays(today(),-w.daysAgo))});"+
  "ST.profile.goal='cut';";
/* The twelve-week chart's Weight mode went with the classic More tab (15 Dec, Ivan: «старого дизайну не
   повинно бути взагалі ні в кого»; the chart is in Analytics without it, R3): the weight and its pace are
   Health's weight card, read in its place. */
/* Ukrainian writes the decimal with a comma (Intl, uk-UA), English with a dot. */
/* The percent carries the minus too: it used to read "1.64%" beside "−1.39" (audit U5/N23). */
const WANT={uk:'−1,39 кг/тиждень · −1,64% ваги',en:'−1.39 kg/week · −1.64% of bodyweight'};

async function read(lang){
  const p=await boot({lang,seed:'lifter',state:SEED});
  if(!p)return null;
  const out={lang};
  out.n=await p.value('ST.profile.bw.length');
  out.pace=await p.value('(function(){var w=weightPace();return w&&{perWeek:w.perWeek,pct:w.pct,n:w.n,se:w.se}})()');
  out.phase=await p.value('phasePace()');
  await p.screen("TAB='train';NAV=[]",'.bento .tile .sub');
  out.home=await p.textOf('.bento .tile .sub');
  await p.screen("TAB='health';NAV=[]",'.bhead span');
  out.health=await p.textOf('.bhead span');
  await p.sheet('bwSheet()','#scrim p.tiny b.num');
  out.sheet=await p.textOf('#scrim p.tiny b.num');
  await p.page.evaluate('closeSheet()');
  await p.screen("TAB='train';NAV=[{screen:'body',params:{}}]",'.bhead span');
  out.body=await p.textOf('.bhead span');
  await p.screen("TAB='prog';NAV=[]",'.ptitle');
  out.analysis=await p.value("(function(){var c=coach().find(function(x){return /^cut/.test(x.code)});return c?tr(c.s):null})()");
  out.clean=p.clean(); out.errors=p.errors;
  await p.close();
  return out;
}

(async function(){
  const uk=await read('uk');
  if(!uk){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const en=await read('en');

  t('the real weigh-ins went in and the window holds the eight recent ones',function(){
    is(uk.n,FIX.weighins.length,'weigh-ins stored');
    ok(uk.pace,'weightPace() gave nothing on eight weigh-ins across 19 days');
    is(uk.pace.n,8,'weigh-ins inside 21 days');
  });
  t('the pace is the hand-computed line: −1.3926 kg a week, −1.6357 % of bodyweight',function(){
    ok(Math.abs(uk.pace.perWeek-(-1.39259))<0.00005,'kg a week '+uk.pace.perWeek);
    ok(Math.abs(uk.pace.pct-(-1.6357))<0.0001,'% a week '+uk.pace.pct);
  });
  t('its standard error is the hand-computed 0.14159 kg a week',function(){
    ok(Math.abs(uk.pace.se-0.14159)<0.00005,'se '+uk.pace.se);
  });
  t('the analysis note is drawn from the line, so there is something to compare with',function(){
    is(uk.phase,null,'the diet engine measured its own pace, so the analysis would not show the line at all');
    ok(uk.analysis,'no cut pace note in the analysis');
  });
  [uk,en].forEach(function(r){
    const want=WANT[r.lang];
    t(r.lang+': the home tile, Health, the weight sheet and body screen show the same weight pace as the analysis, not half of it',function(){
      is(r.home,want,'home tile');
      ok(r.health.indexOf(want)>=0,'Health weight card: '+r.health);
      is(r.sheet,want,'weight sheet');
      ok(r.body.indexOf(want)>=0,'body screen: '+r.body);
      ok(r.analysis&&r.analysis.indexOf(want)===0,'analysis: '+r.analysis);
    });
    t(r.lang+': no page errors while drawing them',function(){ok(r.clean,r.errors.join(' | '))});
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
