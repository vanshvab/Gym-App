/* OVERHUMAN — the water card's level, and the one unit of the card.

   What Ivan asked for: the level rising in proportion to what was drunk, and the unit chosen in the settings
   (his is ml) used everywhere on the card — figure, buttons, what is left, week. Since 13 Dec (variant A, his pick:
   «simpler, lower, more convenient») the level is a slim bar instead of the bottle.

   The card in fl oz, worked out by hand: 2950 ml / 29.5735 = 99.75 → 100,
   250 ml = 8.45 → 8, 500 ml = 16.9 → 17, 1180 ml = 39.9 → 40,
   left 1770 ml = 59.85 → 60.

   The bar is the share of the goal: 1180 of 2950 → 40 %; 2950 → 100 %; 3500 → still 100 %, in the ok tone.
   With no entry it is empty.

   Since 14 Dec (option A, Ivan: «Цей») the figure is in litres when the unit is ml — "1.18 of 2.95 L",
   1180 / 1000 = 1.18, 2950 / 1000 = 2.95, left 1770 → 1.77 — and the two buttons carry the amounts in ml,
   250 and 500. In fl oz everything stays in fl oz.

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const near=(a,b,m)=>{if(Math.abs(a-b)>1e-6)throw new Error((m||'')+' got '+a+' want '+b)};


const SEED="setWaterOn(true);setWaterGoal(2950);setWaterServe(250);ST.water.log={};";
async function run(lang,unit){
  const p=await boot({lang,seed:'lifter',state:SEED+(unit?"setWaterUnit('"+unit+"');":"")});
  if(!p)return null;
  const out={};
  await p.screen("TAB='food';NAV=[];FDAY=null",'.wcard .wbar');
  /* the drawn width of the fill against its track, in whole per cent */
  const bar=()=>p.page.evaluate(()=>{const b=document.querySelector('.wcard .wbar');
    return Math.round(b.querySelector('i').getBoundingClientRect().width/b.getBoundingClientRect().width*100)+'%'+(b.classList.contains('ok')?' ok':'')});
  out.empty=await bar();
  for(const [k,ml] of [['40',1180],['100',2950],['over',3500]]){
    await p.page.evaluate('ST.water.log={};ST.water.log[today()]='+ml+';render()');
    await p.settled();
    out[k]=await bar();
  }
  out.bottle=await p.page.evaluate(()=>!!document.querySelector('.wbot,.wglasses,.wg'));
  await p.page.evaluate('ST.water.log={};ST.water.log[today()]=1180;render()');
  const txt=sel=>p.page.evaluate(s=>[...document.querySelectorAll(s)].map(e=>e.textContent.replace(/\s/g,'')),sel);
  out.readout=(await txt('.wnum')).join('|');
  out.btns=await txt('.wbtns .btn:not(.wic)');
  out.sub=(await txt('.wpill')).join('|');
  const before=await p.value('waterOf(today())');
  await p.page.click('.wbtns .btn.primary');
  out.after=await p.value('waterOf(today())');
  out.before=before;out.day=await p.value('today()');
  /* a reading does not write */
  out.stable=await p.value('JSON.stringify(ST.water)');
  await p.page.evaluate('render()');
  out.stable2=await p.value('JSON.stringify(ST.water)');
  out.clean=p.clean();out.errors=p.errors;
  await p.close();
  return out;
}

(async function(){
  const u=await run('uk');
  if(!u){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const e=await run('en');
  const oz=await run('en','floz');

  t('an empty bar with no entry; the bar is the share of the goal',function(){
    is(u.empty,'0%');is(u['40'],'40%');is(u['100'],'100% ok');
  });
  t('past the goal the bar stays full, in the ok tone',function(){is(u.over,'100% ok')});
  t('one short card: no bottle, no row of glasses',function(){ok(!u.bottle&&!e.bottle)});
  t('ml chosen: the figure in litres, the buttons in ml — no ounces',function(){
    is(u.readout,'1,18з2,95л');is(e.readout,'1.18of2.95L');
    is(u.btns.join(','),'250мл,500мл');is(e.btns.join(','),'250ml,500ml');
    is(e.sub,'1.77Lleft');is(u.sub,'1,77ллишилось');
  });
  t('fl oz chosen: the same card in fl oz and nothing in ml',function(){
    is(oz.readout,'40of100floz');is(oz.btns.join(','),'8floz,17floz');is(oz.sub,'60flozleft');
  });
  t('one tap on the first button adds a serving: 1180 + 250 = 1430',function(){
    is(u.before,1180);is(u.after,1430);
  });
  t('drawing does not write the state',function(){is(u.stable,u.stable2)});
  [u,e,oz].forEach(function(r,i){t('no page errors ('+i+')',function(){ok(r.clean,r.errors.join(' | '))})});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
