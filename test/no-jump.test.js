/* A switch does not move the page.

   Regression for what the owner saw (video, 2026-12-06 22:13): Progress →
   Trend, a tap on By week / By month and the page landed somewhere else, the
   Trend title gone off the top. The whole screen was being redrawn for a
   change inside one card. The claim, for every switch, tab and ‹ › on
   Progress and in the weekly report (the body map's Front/Back exists only
   in a card under 300 px and its figures share one height): after the tap the control is within
   1 px of where it was on screen, and a switch that changes one card
   redraws only that card (a node elsewhere on the page survives the tap).

   Through test/probe.js on the iPhone 13 viewport, tapping as a finger does. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

(async function(){
  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const pg=P.page;
  /* iOS Safari has no scroll anchoring; Chrome does, and quietly fixes up a
     page that grew or shrank above the reader. Turned off here so the page
     behaves as on the owner's iPhone. */
  const noAnchor=()=>pg.addStyleTag({content:'*{overflow-anchor:none!important}'});
  await noAnchor();
  /* A finger on the control's centre, where it is on screen. page.tap()
     would first scroll the target "into view" on its own and measure that. */
  async function finger(sel){
    const c=await pg.evaluate(q=>{const r=document.querySelector(q).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},sel);
    await pg.touchscreen.tap(c[0],c[1]);
  }
  /* Put the control at `at` px from the top of the screen, mark a node outside
     its card, tap, and read where the control is now and whether the mark
     survived. */
  async function tapAt(sel,at,outside,effect){
    const there=await pg.evaluate(([q,at,out])=>{
      const e=document.querySelector(q); if(!e)return false;
      window.scrollTo({top:Math.max(0,e.getBoundingClientRect().top+scrollY-at),behavior:'instant'});
      if(out){const o=document.querySelector(out); if(o)o.setAttribute('data-keep','1')}
      return true;
    },[sel,at,outside]);
    if(!there)throw new Error('no '+sel+' on the screen');
    await pg.waitForTimeout(150);
    const before=await pg.evaluate(q=>document.querySelector(q).getBoundingClientRect().top,sel);
    await finger(sel); await pg.waitForTimeout(250);
    return pg.evaluate(([q,out,b,eff])=>{
      const e=document.querySelector(q);
      return{moved:e?Math.abs(e.getBoundingClientRect().top-b):null,
        kept:out?!!document.querySelector(out+'[data-keep="1"]'):true,took:eval(eff)};
    },[sel,outside,before,effect]);
  }
  const check=(r,what)=>{
    ok(r.took,what+': the tap did nothing — nothing was checked');
    ok(r.moved!=null,what+': the control is gone after the tap');
    ok(r.moved<=1,what+': the control moved '+r.moved.toFixed(1)+' px');
    ok(r.kept,what+': the whole screen was redrawn for a change in one card');
  };

  await P.screen("TAB='prog';NAV=[];progRange('12w',null);VWK=0",'#progtrend');
  /* Since 14 Dec the period is one segmented control (4 wk · 12 wk · 6 mo · 1 yr; Ivan: «не кругами») in place of
     By week / By month; the claim is the same for every segment. */
  await t('Progress → Trend: the period (1 yr, back to 12 wk, 4 wk) keeps the switch under the finger, the card redrawn alone',async()=>{
    check(await tapAt('button[onclick^="progRange(\'1y\'"]',300,'.anlist',"TRDPER()==='1y'&&PRANGE()==='m'"),'1 yr');
    check(await tapAt('button[onclick^="progRange(\'12w\'"]',300,'.anlist',"TRDPER()==='12w'&&PRANGE()==='w'"),'12 wk');
    check(await tapAt('button[onclick^="progRange(\'1y\'"]',600,'.anlist',"TRDPER()==='1y'"),'1 yr, low on the screen');
    check(await tapAt('button[onclick^="progRange(\'4w\'"]',300,'.anlist',"TRDPER()==='4w'"),'4 wk');
  });
  await t('Progress → Trend: the metric switch keeps the control under the finger, the card redrawn alone',async()=>{
    check(await tapAt('button[onclick^="trdMetric(\'vol\'"]',300,'.anlist',"TRDMET()==='vol'"),'Volume');
    check(await tapAt('button[onclick^="trdMetric(\'sets\'"]',300,'.anlist',"TRDMET()==='sets'"),'Sets');
  });
  await t('Progress → weekly volume: ‹ and › keep the arrow under the finger, the card redrawn alone',async()=>{
    check(await tapAt('button[onclick^="vcWeek(1"]',300,'#progtrend','VWK===1'),'previous week');
    check(await tapAt('button[onclick^="vcWeek(-1"]',300,'#progtrend','VWK===0'),'next week');
  });
  /* Analytics > Gym (Ivan, 13 Dec, iPhone recording): Duration / Volume / Sets under the weekly chart and Current / All
     and the open / close of "Progress by exercise" moved the page — the control left the finger. The real Hevy export is
     imported so the list is long (40 movements) and the page really changes height. */
  await pg.evaluate(csv=>{importCommit([importInspect('workouts.csv',csv)],{});save()},fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8'));
  await P.screen("ST.settings.newDesign=true;ST.settings.exProgAll=false;viewSet('prog.exOpen',0);viewSet('me.chart','dur');TAB='prog';NAV=[]",'#mechart'); await noAnchor();
  await t('Analytics > Gym: Duration, Volume, Sets keep the switch under the finger, the chart card redrawn alone',async()=>{
    check(await tapAt('button[data-k="mech-vol"]',500,'#progtrend',"MECH()==='vol'"),'Volume');
    check(await tapAt('button[data-k="mech-sets"]',500,'#progtrend',"MECH()==='sets'"),'Sets');
    check(await tapAt('button[data-k="mech-dur"]',300,'#progtrend',"MECH()==='dur'"),'Duration, high on the screen');
  });
  await t('Analytics > Gym: Current / All and the list opening keep the control under the finger, the list redrawn alone',async()=>{
    check(await tapAt('#expscope button[onclick^="exProgScope(\'all\'"]',500,'#progtrend',"ST.settings.exProgAll===true"),'All');
    check(await tapAt('button.pextog',500,'#progtrend',"PEXOPEN()"),'open the list');
    check(await tapAt('#expscope button[onclick^="exProgScope(\'cur\'"]',500,'#progtrend',"ST.settings.exProgAll===false"),'Current, with the list open');
    check(await tapAt('button.pextog',500,'#progtrend',"!PEXOPEN()"),'close the list');
  });
  await t('Statistics: a period, a day of the week and a step keep the chip under the finger, redrawing only their part',async()=>{
    await P.screen("TAB='prog';NAV=[{screen:'stats'}];STATS_UI.ws=null;STATS_UI.day=null",'#stser'); await noAnchor();
    check(await tapAt('button[onclick^="statsPer(\'y1\'"]',200,'#stbody .k-sec',"statsPref().per==='y1'"),'period: year');
    const d=await P.value("statsWeekView(weekStart(today())).days[0].date");
    check(await tapAt('button[onclick^="statsDay(\''+d+'\'"]',300,'#stsum .k-sec',"STATS_UI.day==='"+d+"'"),'a day of the week');
    check(await tapAt('button[onclick^="statsStep(\'m\'"]',400,'#stbody .k-sec',"statsPref().step==='m'"),'step: by month');
  });
  await t('uiKeep: a redraw that shortens what is above the tapped control, or replaces the control itself, leaves it where it was',async()=>{
    await P.screen("TAB='prog';NAV=[]",'#progtrend'); await noAnchor();
    const r=await pg.evaluate(()=>{
      window.scrollTo({top:900,behavior:'instant'});
      const card=document.getElementById('progtrend'), b=card.querySelector('button'), y0=b.getBoundingClientRect().top;
      /* 1. Something above it gets 200 px shorter. */
      const above=document.querySelector('.anlist'), h=above.style.height;
      uiKeep(b,()=>{above.style.height=Math.max(0,above.getBoundingClientRect().height-200)+'px'});
      const y1=b.getBoundingClientRect().top;
      above.style.height=h;
      /* 2. The control is replaced by a copy (a redraw) while that happens. */
      window.scrollTo({top:900,behavior:'instant'});
      const b2=card.querySelector('button'), y2=b2.getBoundingClientRect().top;
      uiKeep(b2,()=>{above.style.height=Math.max(0,above.getBoundingClientRect().height-150)+'px';uiRedraw('progtrend',progTrendHTML())});
      const n=document.querySelector('#progtrend button'), y3=n.getBoundingClientRect().top;
      above.style.height=h;
      return[Math.abs(y1-y0),Math.abs(y3-y2)];
    });
    ok(r[0]<=1,'moved '+r[0].toFixed(1)+' px when the content above shrank');
    ok(r[1]<=1,'moved '+r[1].toFixed(1)+' px when the control itself was redrawn');
  });
  await t('Weekly report: › back to this week keeps the switcher under the finger',async()=>{
    /* From the week before (a shorter page) to this one (long enough to stay
       scrolled), the way back a finger takes. */
    await P.screen("TAB='prog';NAV=[{screen:'weekly',params:{from:addDays(weeklyWindow(new Date()).from,-7)}}]",'.wk-nav'); await noAnchor();
    /* Scrolled a little: any further and the switcher is under the sticky
       header, where no finger reaches it. */
    await pg.evaluate(()=>window.scrollTo(0,16)); await pg.waitForTimeout(100);
    const sel='.wk-step[onclick^="weeklyStep(1"]';
    const hb=await pg.evaluate(q=>[document.querySelector('.k-head').getBoundingClientRect().bottom,document.querySelector(q).getBoundingClientRect().top],sel);
    ok(hb[1]>=hb[0],'the switcher is under the header — the tap would not reach it');
    ok(await pg.evaluate(()=>scrollY)===16,'the page is too short to scroll — nothing is checked');
    const b=await pg.evaluate(q=>document.querySelector(q).getBoundingClientRect().top,sel);
    await finger(sel); await pg.waitForTimeout(250);
    const r=await pg.evaluate(()=>({top:document.querySelectorAll('.wk-nav .wk-step')[1].getBoundingClientRect().top,
      now:JSON.stringify(NAV[NAV.length-1].params)}));
    ok(r.now==='{}','› did not go to this week: '+r.now);
    ok(Math.abs(r.top-b)<=1,'the switcher moved '+Math.abs(r.top-b).toFixed(1)+' px');
  });

  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
