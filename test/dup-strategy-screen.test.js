/* OVERHUMAN — Strategy existed twice: a mode of Food and a page of its own with no way back

   Ivan, 23 Dec: «Тобто нічого зайвого бути не має. Дублікатів також». The diary's phase card and the food analysis
   opened a second Strategy, with neither Food's switch nor a Back. docs/redesign/ia.md: `strategy` is an alias of
   Food's Strategy mode. It draws that page now, with the switch and with Back above it; Back returns to the very
   place, scrolled as it was, and the diary stays the mode it was left in; another mode picked on the switch goes to
   the tab itself.

   Boots through test/probe.js on the lifter. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, settle=()=>pg.waitForTimeout(700);
  const at=()=>pg.evaluate(()=>[TAB,NAV.map(x=>x.screen).join('>'),viewOf('food.scope','log'),Math.round(scrollY)]);
  const mode=()=>pg.evaluate(()=>{const b=document.querySelector('.appbar .k-segrow>[aria-selected="true"]');return b&&b.getAttribute('data-v')});
  /* the diary, scrolled to its phase card, and the card tapped the way it is on screen */
  const link='#view [onclick="go(\'strategy\')"]';
  const open=async js=>{await pg.evaluate(js);await settle();
    await pg.evaluate(s=>{const e=document.querySelector(s);window.scrollTo(0,e.getBoundingClientRect().top+scrollY-520)},link);await settle();
    const y=(await at())[3];await pg.evaluate(s=>document.querySelector(s).click(),link);await settle();return y};

  await t('it is Food\'s own Strategy page: the same blocks under the same switch, with Back',async()=>{
    const page=()=>pg.evaluate(()=>[...document.querySelectorAll('#view .sectitle')].map(e=>e.textContent));
    await pg.evaluate("viewSet('food.scope','strategy');setTab('food')");const want=await page();must(want.length>3,'Strategy is not drawn');
    is(await pg.evaluate(()=>document.querySelectorAll(':is(#view,#pinhost) .k-back').length),0,'the tab itself has no Back');
    await open("viewSet('food.scope','log');setTab('food')");
    is(await page(),want);is(await mode(),'strategy');
    is(await pg.evaluate(()=>document.querySelectorAll(':is(#view,#pinhost) .k-back').length),1,'one Back');
    is((await at()).slice(0,3),['food','strategy','log'],'opening it changed the mode the tab was left in');
  });
  await t('Back returns to the diary and to the food analysis, each scrolled as it was',async()=>{
    for(const [js,nav] of [["viewSet('food.scope','log');setTab('food')",''],["setTab('food');go('foodAn',{k:'week'})",'foodAn']]){
      const y=await open(js);await pg.evaluate(()=>document.querySelector('#pinhost>.k-back').click());await settle();
      const r=await at();is(r.slice(0,3),['food',nav,'log'],nav||'diary');ok(Math.abs(r[3]-y)<=2,(nav||'diary')+': scroll '+r[3]+', was '+y);
    }
  });
  await t('from the food analysis in Analytics: Food is the lit tab while Strategy is open, and Back is Analytics again',async()=>{
    const lit=()=>pg.evaluate(()=>[document.querySelector('#tabbar [aria-current="page"]').dataset.tab,document.documentElement.dataset.area]);
    await pg.evaluate("setTab('prog')");const was=await lit();
    const y=await open("setTab('prog');go('foodAn',{k:'week'})");
    is(await mode(),'strategy');is(await lit(),['food','food']);
    await pg.evaluate(()=>document.querySelector('#pinhost>.k-back').click());await settle();
    const r=await at();is(r.slice(0,2),['prog','foodAn']);is(await lit(),was);ok(Math.abs(r[3]-y)<=2,'scroll '+r[3]+', was '+y);
  });
  await t('another mode on the switch goes to the tab itself, not to a second page of it',async()=>{
    const y=await open("viewSet('food.scope','log');setTab('food')");must(y>50,'the phase card is on the first screenful, so the scroll is not measured');
    const pick=v=>pg.evaluate(v=>document.querySelector('.appbar .k-segrow>[data-v="'+v+'"]').click(),v);
    await pick('log');await settle();let r=await at();is(r.slice(0,3),['food','','log']);is(await mode(),'log');ok(Math.abs(r[3]-y)<=2,'the diary: scroll '+r[3]+', was '+y);
    await open("setTab('food')");await pick('recipes');await settle();is((await at()).slice(0,3),['food','','recipes']);is(await mode(),'recipes');
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
