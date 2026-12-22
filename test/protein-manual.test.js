/* OVERHUMAN — a protein level the person picks is the protein the plan uses.

   Ivan, 15 Dec, about the protein note on the check-in: «Це скоріш за все було
   ручне уведення. Воно має працювати.» He set his protein by hand and the plan
   counted another figure. The ways a person sets protein by hand, and what
   each one did before this fix:

     Strategy › Protein (food.prot = 'min' | 'best' | 'sure')
         on a cut with a body-fat estimate the level was only a floor under the
         lean-mass rule (Helms 2.3–3.1 g per kg of fat-free mass), so picking
         "Minimum · 2.0 g/kg" left the target where it was;
         with targets kept by hand (style 'manual') or protein held by the
         person (style 'macros'), retarget writes nothing, so the level
         changed nothing at all.
     Targets by hand (goalsSheet → setManualTargets): the typed grams are
         kept — that path already worked and is held here too.

   Real data: the owner's weigh-ins from the Hevy measurement export (dates as
   the fixture keeps them), his body fat 14 %, a cut, the clock on 25 Oct 2025.
   Expected values by hand: the trend weight on that day is read from the page
   (trendAt), and the target is round(2.0 × trend); the lean-mass rule there
   gives more — Helms' figure is at least 2.3 × fat-free mass = 2.3 × 0.86 × w,
   which is 1.98 × w, and the position in the range puts it at 2.35 × w on
   this cut, so "2.0 g/kg" only shows up when the choice is honoured.

     node test/protein-manual.test.js                                        */
const {boot}=require('./probe.js');
const {weighins}=require('./real-nutrition.js');
const DAY='2025-10-25';
const BW=JSON.stringify(weighins().filter(x=>x[0]<=DAY));

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const STATE=`(function(){
  const P=ST.profile;P.sex='m';P.born=1990;P.height=181;P.bw=[];
  ${BW}.forEach(function(x){addBW(x[1],x[0])});
  startPhase({kind:'cut',preset:'rec',start:addDays(today(),-35)});
  setBodyFat(14);
  ST.food.prot=null;            /* untouched: the engine's own rule */
  retarget();save();
})()`;

(async()=>{
  const P=await boot({lang:'en',seed:'none',clock:DAY+'T15:30:00',state:STATE});
  if(!P){console.log('SKIP no playwright');process.exit(1)}
  const v=e=>P.value(e);
  const w=await v('trendAt(trendSeries(30),today())');
  const want=Math.round(2.0*w);

  await t('precondition: a cut, a body-fat estimate, and the engine alone asks for more than 2.0 g/kg',async()=>{
    eq(await v('curPhase().kind'),'cut');
    ok(await v('!!leanMass()'),'lean mass');
    const p=await v('foodState().goals.p');
    ok(p>want+5,'engine '+p+' vs 2.0 × '+w.toFixed(2)+' = '+want);
  });

  await t('I set protein to 2.0 g/kg by hand and the plan counted something else: the level is the target now',async()=>{
    await P.screen("go('strategy')",'.pgavg, .sectitle');
    await P.page.evaluate(()=>protSheet());
    await P.page.click('button.choice[onclick*="\'min\'"]');
    eq(await v('foodState().goals.p'),want,'goals.p');
  });

  await t('the choice survives a reload, and Strategy\'s button says 2.0 g/kg',async()=>{
    await P.page.reload();await P.page.waitForTimeout(800);
    eq(await v('foodState().prot'),'min');
    eq(await v('foodState().goals.p'),want,'goals.p after reload');
    await P.screen("go('strategy')",'.pgavg, .sectitle');
    const btn=await v(`[...document.querySelectorAll('button')].map(b=>b.textContent).find(s=>/Protein ·/.test(s))||''`);
    ok(/Protein · 2\.0 g\/kg/.test(btn),btn);
  });

  await t('the explanation names the chosen 2.0 and the arithmetic that uses it',async()=>{
    const m=await v(`(function(){const x=targetsFor(2800,curPhase(),trendAt(trendSeries(30),today()),leanMass());return x.m.why.p})()`);
    ok(/^2\.0 g\/kg × [\d.]+ kg = \d+ g$/.test(m.calc),m.calc);
    ok(/Your level is 2\.0 g per kilogram/.test(m.text[0]),m.text[0]);
    ok(/lean-mass rule/.test(m.text[1]||''),'the engine\'s figure stays as a note: '+m.text[1]);
  });

  await t('targets kept by hand: picking a level changes protein, calories stay, carbs take the difference',async()=>{
    await P.page.evaluate(()=>{setManualTargets({kcal:2310,p:217,c:246,f:51})});
    await P.page.evaluate(()=>protSheet());
    await P.page.click('button.choice[onclick*="\'min\'"]');
    /* by hand: carbs = (2310 − 4p − 9 × 51) / 4 */
    eq(await v('foodState().goals'),{kcal:2310,p:want,c:Math.round((2310-4*want-9*51)/4),f:51,fib:35});
    eq(await v('dietStyle()'),'manual','still the person\'s own targets');
    await P.page.reload();await P.page.waitForTimeout(800);
    eq(await v('foodState().goals.p'),want,'after reload');
  });

  await t('typed grams are kept as typed (the path that already worked)',async()=>{
    await P.page.evaluate(()=>{setManualTargets({kcal:2310,p:190,c:255,f:51})});
    await P.page.reload();await P.page.waitForTimeout(800);
    eq(await v('[foodState().goals.p,dietStyle()]'),[190,'manual']);
  });

  await t('no page errors',async()=>{eq(P.errors,[])});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
