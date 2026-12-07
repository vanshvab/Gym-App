/* OVERHUMAN — the water bottle's scale, its level, and the one unit of the card.

   What Ivan asked for: a bottle with volume marks printed on it, the level
   inside rising in proportion to what was drunk, no second row of glasses, one
   scale in the unit chosen in the settings (his is ml) and the same unit
   everywhere on the card — readout, buttons, week, summary.

   Expected values, worked out by hand for the goal 2950 ml, serving 250 ml:
     ml marks — quarters 737.5 / 1475 / 2212.5 / 2950 to the nearest 50:
       750, 1500, 2200, 2950 (heights 0.25, 0.5, 0.75, 1)
     fl oz    — 2950/29.5735 = 99.75 oz. Steps 2, 4, 8 give 49, 24, 12 marks
       (over six); 16 gives 6 → marks 16..96, the 16 at 16*29.5735/2950.
       The card in fl oz: 2950 ml = 99.75 → 100, 250 ml = 8.45 → 8,
       500 ml = 16.9 → 17, 1180 ml = 39.9 → 40.
   Goal 800: ml to the nearest 10 (a 50 would repeat): 200, 400, 600, 800.

   The level (the water's surface is at y = 166 - 114 * level):
     1180 ml of 2950 → level 0.4   → y 120.4
     2950 ml          → level 1     → y 52.0
     3500 ml          → past the goal, capped at 1.12 → y 38.3
   Adding a serving of 250 raises the level by 250/2950 of 114 = 9.66 px: the
   water starts that far below where it ends (--dy 9.7px) and rises. With no
   entry there is no water at all.

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
const fs=require('fs'),path=require('path');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const near=(a,b,m)=>{if(Math.abs(a-b)>1e-6)throw new Error((m||'')+' got '+a+' want '+b)};

/* the domain functions, loaded the way the page loads them */
const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','water.js'),'utf8');
const D=new Function(src+';return{waterMarks}')();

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
  out.labels=await txt('.wbot .wbt');
  out.readout=(await txt('.readout')).join('|');
  out.btns=await txt('.wbtns .btn:not(.wic)');
  out.sub=(await txt('.wsub')).join('|');
  const before=await p.value('JSON.stringify(ST.water.log)');
  await p.page.click('.wbtns .btn.primary');
  out.rise=await p.page.evaluate(()=>{const e=document.querySelector('.wbot .wbrise');return e?e.getAttribute('style'):null});
  out.after=await p.value('JSON.stringify(ST.water.log)');
  out.before=before;
  /* a plain redraw with nothing added does not splash again */
  await p.page.evaluate('render()');
  out.rest=await p.page.evaluate(()=>!document.querySelector('.wbot .wbrise'));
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

  t('ml marks are quarters of the goal to the nearest 50',function(){
    is(JSON.stringify(D.waterMarks(2950,'ml').map(m=>m.v)),'[750,1500,2200,2950]');
    is(JSON.stringify(D.waterMarks(2950,'ml').map(m=>m.f)),'[0.25,0.5,0.75,1]');
    is(JSON.stringify(D.waterMarks(800,'ml').map(m=>m.v)),'[200,400,600,800]');
    is(D.waterMarks(0,'ml').length,0);
  });
  t('fl oz: the round step that keeps it to six marks',function(){
    const o=D.waterMarks(2950,'floz');
    is(JSON.stringify(o.map(m=>m.v)),'[16,32,48,64,80,96]');
    near(o[0].f,16*29.5735/2950);
    ok(o.every(m=>m.f>0&&m.f<=1),'inside the bottle');
    is(D.waterMarks(0,'floz').length,0);
  });
  t('no water with no entry; the level is proportional to the goal',function(){
    ok(u.empty,'empty bottle draws water');
    is(u['40'],'120.4');is(u['100'],'52.0');
  });
  t('past the goal the level climbs a little way and stops',function(){is(u.over,'38.3')});
  t('the old row of glasses is gone',function(){ok(!u.glassRow&&!e.glassRow)});
  t('ml chosen: one scale in ml, and the card says ml everywhere — no litres, no ounces',function(){
    is(u.labels.join(','),'750,1500,2200,2950,мл');
    is(e.labels.join(','),'750,1500,2200,2950,ml');
    is(u.readout,'1180/2950мл');is(e.readout,'1,180/2,950ml');
    is(u.btns.join(','),'+250мл,+500мл');is(e.btns.join(','),'+250ml,+500ml');
    is(e.sub,'1,770mlleft');is(u.sub,'1770мллишилось');
  });
  t('fl oz chosen: the same card in fl oz and nothing in ml',function(){
    is(oz.labels.join(','),'16,32,48,64,80,96,floz');
    is(oz.readout,'40/100floz');is(oz.btns.join(','),'+8floz,+17floz');is(oz.sub,'60flozleft');
  });
  t('adding a serving makes the water rise 9.7 px from where it was, once',function(){
    ok(u.after!==u.before,'the tap did not log');
    ok(/--dy:9\.7px/.test(u.rise||''),'rise '+u.rise);
    ok(u.rest,'a plain redraw splashes again');
  });
  t('drawing does not write the state',function(){is(u.stable,u.stable2)});
  [u,e,oz].forEach(function(r,i){t('no page errors ('+i+')',function(){ok(r.clean,r.errors.join(' | '))})});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
