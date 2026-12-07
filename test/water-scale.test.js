/* OVERHUMAN — the water bottle's level, and the one unit of the card.

   What Ivan asked for: a clear wide-mouth bottle with NOTHING printed on it
   (7 Dec 12:35), the level inside rising in proportion to what was drunk, no
   row of glasses, and the unit chosen in the settings (his is ml) used
   everywhere on the card — readout, buttons, week, summary.

   The card in fl oz, worked out by hand: 2950 ml / 29.5735 = 99.75 → 100,
   250 ml = 8.45 → 8, 500 ml = 16.9 → 17, 1180 ml = 39.9 → 40,
   left 1770 ml = 59.85 → 60.

   The level (the water's surface is at y = 216 - 134 * level):
     1180 ml of 2950 → level 0.4   → y 162.4
     2950 ml          → level 1     → y 82.0
     3500 ml          → past the goal, capped at 1.1 → y 68.6
   Adding a serving of 250 raises the level by 250/2950 of 134 = 11.36 px: the
   water starts that far below where it ends (--dy 11.4px) and rises. With no
   entry there is no water at all.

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
  await p.screen("TAB='food';NAV=[];FDAY=null",'.wbot');
  const y=()=>p.page.evaluate(()=>{const e=document.querySelector('.wbot .wbwave:not(.b)');return e?e.getAttribute('d').split(' ')[1]:null});
  out.empty=await p.page.evaluate(()=>!document.querySelector('.wbot .wbwave'));
  out.glassRow=await p.page.evaluate(()=>!!document.querySelector('.wglasses,.wg'));
  for(const [k,ml] of [['40',1180],['100',2950],['over',3500]]){
    await p.page.evaluate('ST.water.log={};ST.water.log[today()]='+ml+';render()');
    out[k]=await y();
  }
  await p.page.evaluate('ST.water.log={};ST.water.log[today()]=1180;render()');
  const txt=sel=>p.page.evaluate(s=>[...document.querySelectorAll(s)].map(e=>e.textContent.replace(/\s/g,'')),sel);
  out.printed=await p.page.evaluate(()=>document.querySelectorAll('.wbot text').length);
  out.readout=(await txt('.readout, .wof')).join('|');
  out.btns=await txt('.wbtns .btn:not(.wic)');
  out.sub=(await txt('.wpill')).join('|');
  const before=await p.value('JSON.stringify(ST.water.log)');
  await p.page.click('.wbtns .btn.primary');
  out.rise=await p.page.evaluate(()=>{const e=document.querySelector('.wbot .wbwater.rise');return e?e.getAttribute('style'):null});
  out.after=await p.value('JSON.stringify(ST.water.log)');
  out.before=before;
  /* a redraw half way through goes on from the same moment (the same rise,
     started that many ms ago), and once the motion is over a redraw is still */
  await p.page.waitForTimeout(200);
  await p.page.evaluate('render()');
  out.mid=await p.page.evaluate(()=>{const e=document.querySelector('.wbot .wbwater.rise');return e?e.getAttribute('style'):null});
  await p.page.waitForTimeout(1500);
  await p.page.evaluate('render()');
  out.rest=await p.page.evaluate(()=>!document.querySelector('.wbot .wbwater.rise,.wbot .wbcrest.slosh'));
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

  t('no water with no entry; the level is proportional to the goal',function(){
    ok(u.empty,'empty bottle draws water');
    is(u['40'],'162.4');is(u['100'],'82.0');
  });
  t('past the goal the level climbs a little way and stops',function(){is(u.over,'68.6')});
  t('the old row of glasses is gone and nothing is printed on the bottle',function(){ok(!u.glassRow&&!e.glassRow);is(u.printed,0,'text on the bottle')});
  t('ml chosen: the card says ml everywhere — no litres, no ounces',function(){
        is(u.readout,'1180|/2950мл');is(e.readout,'1,180|/2,950ml');
    is(u.btns.join(','),'+250мл,+500мл');is(e.btns.join(','),'+250ml,+500ml');
    is(e.sub,'1,770mlleft');is(u.sub,'1770мллишилось');
  });
  t('fl oz chosen: the same card in fl oz and nothing in ml',function(){
    is(oz.readout,'40|/100floz');is(oz.btns.join(','),'+8floz,+17floz');is(oz.sub,'60flozleft');
  });
  t('adding a serving makes the water rise 11.4 px from where it was, once, and a redraw half way does not restart it',function(){
    ok(u.after!==u.before,'the tap did not log');
    ok(/--dy:11\.4px/.test(u.rise||''),'rise '+u.rise);
    ok(/--dy:11\.4px/.test(u.mid||'')&&/animation-delay:-([2-9]\d\d)ms/.test(u.mid||''),'a redraw at ~200 ms restarted the rise: '+u.mid);
    ok(u.rest,'after the motion a redraw moves the water again');
  });
  t('drawing does not write the state',function(){is(u.stable,u.stable2)});
  [u,e,oz].forEach(function(r,i){t('no page errors ('+i+')',function(){ok(r.clean,r.errors.join(' | '))})});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
