/* OVERHUMAN — an old «Body» screen drew Health's weight, tape, fat and photos a second time

   Ivan, 23 Dec: «Тобто нічого зайвого бути не має. Дублікатів також». The food analysis, Strategy, the weekly report
   and a restored check-in form still opened it, in another area's colours and without Health's own blocks.
   docs/redesign/ia.md 2: `body` opens Health at Weight. It does now: the one page, at Weight, with Back pinned on
   screen, and Back returns to the very place the link was tapped, scrolled as it was. A half-typed check-in is
   offered again and opens over Health with what was typed.

   Boots through test/probe.js on the lifter; three real nights of the Garmin fixture make Health long above Weight. */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const NIGHTS=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','garmin-format','week-bad-night.json'),'utf8'));

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, settle=()=>pg.waitForTimeout(700);
  await pg.evaluate(g=>{ST.daily=garminDays(g);ST.profile.ms=[{date:'2026-12-06',waist:84,chest:104}];save()},NIGHTS);
  const blocks=()=>pg.evaluate(()=>[...document.querySelectorAll('#view .k-blk')].map(b=>b.id||b.className+'|'+(b.querySelector('.sectitle')||{}).textContent));

  await t('it is Health itself, opened at Weight, with Back in sight and Health lit in the bar',async()=>{
    await pg.evaluate(()=>{TAB='health';NAV=[];render()});const want=await blocks();
    ok(want.length>5&&want.indexOf('hweight')>0,'Health is not drawn: '+want);
    await pg.evaluate(()=>{setTab('food');go('body')});await settle();
    is(await blocks(),want,'the blocks');
    const r=await pg.evaluate(()=>{const b=document.querySelector('.k-back').getBoundingClientRect(),w=document.querySelector('#hweight').getBoundingClientRect();
      return{back:b.top>=0&&b.bottom<=innerHeight&&document.elementFromPoint(b.left+b.width/2,b.top+b.height/2).closest('.k-back')!=null,under:w.top>=b.bottom-1&&w.top<b.bottom+40,y:scrollY,
        lit:document.querySelector('#tabbar [aria-current="page"]').getAttribute('data-tab'),hue:document.documentElement.getAttribute('data-area')}});
    ok(r.y>300,'Weight is not down the page here, so nothing is measured: '+r.y);
    is([r.back,r.under,r.lit,r.hue],[true,true,'health','health']);
  });
  await t('a redraw on it does not jump back to Weight, and a screen opened from it returns to where it was',async()=>{
    await pg.evaluate(()=>window.scrollTo(0,document.querySelector('#hremind').offsetTop-300));const y=await pg.evaluate(()=>Math.round(scrollY));
    await pg.evaluate(()=>render());is(await pg.evaluate(()=>Math.round(scrollY)),y,'after a redraw');
    await pg.evaluate(()=>go('day'));await settle();await pg.evaluate(()=>navBack());await settle();
    ok(Math.abs(await pg.evaluate(()=>scrollY)-y)<=2,'after Back it stands at '+await pg.evaluate(()=>scrollY)+', not '+y);
  });
  await t('Back from it returns to the place the link was tapped: the food analysis, scrolled as it was',async()=>{
    await pg.evaluate(()=>{setTab('food');go('foodAn',{k:'trend'})});await settle();
    const y=await pg.evaluate(()=>{const b=document.querySelector('#view [onclick="go(\'body\')"]');window.scrollTo(0,b.getBoundingClientRect().top+scrollY-500);return scrollY});
    must(y>50,'the link is on the first screenful, so the scroll is not measured');await settle();
    await pg.evaluate(()=>document.querySelector('#view [onclick="go(\'body\')"]').click());await settle();is(await pg.evaluate(()=>NAV.map(x=>x.screen)),['foodAn','body']);
    await pg.evaluate(()=>document.querySelector('.k-back').click());await settle();
    const r=await pg.evaluate(()=>[TAB,NAV.map(x=>x.screen).join(),scrollY,document.querySelector('#tabbar [aria-current="page"]').getAttribute('data-tab')]);
    is([r[0],r[1],r[3]],['food','foodAn','food']);ok(Math.abs(r[2]-y)<=2,'scroll '+r[2]+', was '+y);
  });
  await t('a half-typed check-in opens again over Health, with what was typed',async()=>{
    await pg.evaluate(()=>{NAV=[];setTab('health');msSheet()});
    await pg.fill('#ms_waist','83.5');await pg.waitForTimeout(500);
    await pg.reload();await pg.waitForFunction(()=>typeof FORM_DEFS!=='undefined'&&typeof ST!=='undefined');
    const id=await pg.evaluate(()=>Object.keys(ST.forms||{}).find(k=>/^ms:/.test(k)));ok(id,'no draft was kept');
    await pg.evaluate(id=>{setTab('food');uiFormDefOf(id).open(ST.forms[id].f)},id);await settle();
    is(await pg.evaluate(()=>[TAB,NAV.length,document.querySelector('#ms_waist').value]),['health',0,'83.5']);
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
