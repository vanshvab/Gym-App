/* "I just folded some menu in the profile and this state froze" (Ivan, 11 Dec 16:42, iPhone, beta).
   After a sheet was closed the whole screen - tab bar included - stayed under a blurred,
   see-through backdrop that took every tap.

   Cause: a sheet pulled down is slid off the screen and its backdrop made transparent by
   dragToClose(); a section sheet ("Theme, language, units" with its "<- Settings" link) is then
   not closed but replaced IN PLACE by its parent, so the transparent backdrop (backdrop-filter:
   blur) and the off-screen sheet stayed.

   Invariant, checked after every way of leaving every sheet: either no #scrim at all, or a
   scrim whose sheet is on the screen and whose backdrop is not overridden - and the page behind
   is never left locked once the last sheet is gone. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}

(async function(){
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:664},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const settle=()=>pg.waitForTimeout(700);
  /* what a person would see */
  const look=()=>pg.evaluate(function(){
    const s=document.getElementById('scrim'), sh=s&&s.querySelector('.sheet');
    const r=sh?sh.getBoundingClientRect():null;
    return {scrim:!!s, bg:s?s.style.background:'', tr:sh?sh.style.transform:'',
      top:r?Math.round(r.top):null, h:window.innerHeight,
      locked:document.documentElement.classList.contains('sheet-open'), SHEET:!!SHEET};
  });
  const sane=async function(what){
    const v=await look();
    if(!v.scrim){
      must(!v.locked,what+': no sheet, but the page is still locked/blurred (sheet-open)');
      must(!v.SHEET,what+': SHEET is set with no scrim');
      return;
    }
    must(v.bg==='',what+': the backdrop is left overridden: "'+v.bg+'" (transparent blur over the screen)');
    must(v.tr===''||v.tr==='none',what+': the sheet is left slid off: '+v.tr);
    must(v.top!=null&&v.top<v.h-60,what+': the sheet is off the screen (top '+v.top+' of '+v.h+')');
  };
  const closeAll=async function(){
    await pg.evaluate(function(){if(SHEET)closeSheet();NAV=[];render()});await settle();
  };
  const pull=async function(){            // the grab bar, down past a quarter of the sheet
    const b=await pg.evaluate(function(){const r=document.querySelector('#scrim .grabwrap').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
    await pg.mouse.move(b.x,b.y);await pg.mouse.down();
    for(let i=1;i<=10;i++)await pg.mouse.move(b.x,b.y+i*40);
    await pg.mouse.up();
  };
  const backdrop=()=>pg.mouse.click(195,12);
  const OPENERS=[
    /* Settings and its sections are screens since 20 Dec (Ivan: «Попереднє меню тоді не має напевно бути
       попапом»); the sheets left are the short answers asked from its rows, over the Settings screen */
    {n:'Settings > Warm-up and cool-down',js:'setSheet();wcSheet(true)'},
    {n:'Settings > Shared patterns',js:'setSheet();researchSheet()'},
    {n:'Settings > When to eat',js:'setSheet();mealSheet()'},
    {n:'Settings > Sounds',js:'setSheet();sndOwnLoad().then(soundsSheet)'},
  ];
  const WAYS=[
    {n:'pulled down',run:async function(){await pull();await settle()}},
    {n:'backdrop tap',run:async function(){await backdrop();await settle()}},
    {n:'Escape',run:async function(){await pg.keyboard.press('Escape');await settle()}},
    {n:'pulled down, then a tap during the slide',run:async function(){await pull();await pg.waitForTimeout(60);await backdrop();await settle()}},
    {n:'two quick backdrop taps',run:async function(){await backdrop();await backdrop();await settle()}},
    {n:'pulled down twice in a row',run:async function(){await pull();await settle();if(await pg.evaluate(function(){return !!document.querySelector('#scrim .grabwrap')}))await pull();await settle()}},
  ];
  for(const nd of [true,false]){
    for(const o of OPENERS){
      for(const w of WAYS){
        await t((nd?'beta':'old')+': '+o.n+' - '+w.n,async function(){
          await pg.evaluate(function(nd){if(SHEET)closeSheet();ST.settings.newDesign=nd;save();TAB='me';NAV=[];render();window.scrollTo(0,0)},nd);
          await settle();
          await pg.evaluate(function(js){(0,eval)(js)},o.js);await settle();
          must(await pg.evaluate(function(){return !!document.getElementById('scrim')}),'the sheet did not open: '+o.js);
          await w.run();
          await sane('after "'+w.n+'"');
          /* and however deep it was, leaving until nothing is open ends clean and the page answers a tap */
          for(let i=0;i<4&&(await look()).scrim;i++){await pull();await settle()}
          await sane('after leaving it all');
          const hit=await pg.evaluate(function(){const e=document.elementFromPoint(195,300);return !!(e&&e.closest('#scrim'))});
          must(!hit,'the middle of the screen still belongs to a backdrop');
        });
      }
    }
  }
  await t('no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.join(' | '))});
  await closeAll();
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
