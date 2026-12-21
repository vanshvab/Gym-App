/* OVERHUMAN — design audit 2026-12-06, the nutrition findings (V11, D5, D8).

   V11  The water sheet and "Цілі вручну" showed Save before anything changed.
        Now Save is drawn hidden (it keeps its place, so the sheet does not grow
        while typing) and shows once a field differs from what it was drawn
        with, hiding again when the value goes back.
   D5   The phase screen's title was a 15 px sheet heading; now the kit's title.
   D8   Strategy: "Зважувань у перший тиждень 4 / 2" read as more than the
        whole; the check-in tile's seven bars had no figure; "+0.18%" had no
        "per week". The weigh-in rows are now one row of the model card,
        counted up to what the engine needs (see test/model-feeds.test.js).


   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
const fs=require('fs'),path=require('path');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8'));
const SEED="ST.profile.bw=[];"+JSON.stringify(FIX.weighins)+".forEach(function(w){addBW(w.kg,addDays(today(),-w.daysAgo))});"+
  "setWaterOn(true);setWaterGoal(2500);ST.food.goals={kcal:2400,p:180,c:250,f:70};";

async function idle(p){return p.page.evaluate(()=>{const b=document.querySelector('#scrim [data-save]');return b?b.classList.contains('k-idle'):null})}
async function typeInto(p,sel,v){await p.page.fill(sel,v);await p.page.dispatchEvent(sel,'input')}

async function run(lang){
  const p=await boot({lang,seed:'lifter',state:SEED});
  if(!p)return null;
  const o={lang};
  /* the water settings are a screen since 14 Dec (they take typing), reached from the Food screen's edit
     mode since 21 Dec (Ivan: «Я в кінці сторінки лишив би, мені здається») */
  await p.screen("TAB='food';NAV=[];viewSet('cards.edit','food')",'.wcard .ced-set');
  await p.page.evaluate("viewSet('cards.edit','')");
  await p.screen("waterOpen()",'.wscr #w_goal');
  const idleW=()=>p.page.evaluate(()=>{const b=document.querySelector('.k-screen [data-save]');return b?b.classList.contains('k-idle'):null});
  o.w0=await idleW();
  await typeInto(p,'#w_goal','2600'); o.w1=await idleW();
  await typeInto(p,'#w_goal','2500'); o.w2=await idleW();
  await p.screen("NAV=[]",'.wcard');
  await p.sheet('goalsSheet()','#g_k');
  o.g0=await idle(p);
  await typeInto(p,'#g_p','190'); o.g1=await idle(p);
  await p.page.evaluate('closeSheet()');
  await p.screen("TAB='food';NAV=[{screen:'phase',params:{}}]",'.k-title');
  o.phaseTitle=await p.textOf('.k-title');
  o.tiles=await p.page.evaluate(()=>{const d=document.createElement('div');d.innerHTML=stratShortcuts();
    return {week:(d.querySelector('.vweek b')||{}).textContent,goal:d.querySelector('.vgoal').closest('button').textContent}});
  o.since=await p.value("(function(){var l=foodState().lastCheckIn;return l?Math.min(7,dayGap(l,today())):7})()");
  o.clean=p.clean(); o.errors=p.errors;
  await p.close();
  return o;
}

(async function(){
  const uk=await run('uk');
  if(!uk){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const en=await run('en');
  [uk,en].forEach(function(r){
    t(r.lang+' V11: the water settings show Save only after the goal changes, and hides it when it goes back',function(){
      is(r.w0,true,'drawn');is(r.w1,false,'changed');is(r.w2,true,'back');
    });
    t(r.lang+' V11: "targets by hand" shows Save only after a figure changes',function(){is(r.g0,true,'drawn');is(r.g1,false,'changed')});
    t(r.lang+' D8: the check-in bars carry their figure, the goal rate says per week',function(){
      is(r.tiles.week,r.since+'/7');ok(/(ваги на тиждень|of bodyweight a week)/.test(r.tiles.goal),r.tiles.goal);
    });
    t(r.lang+' no page errors',function(){ok(r.clean,r.errors.join(' | '))});
  });
  t('D5: the phase screen has the kit title, in both languages',function(){is(uk.phaseTitle,'Фаза');is(en.phaseTitle,'Phase')});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
