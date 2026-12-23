/* OVERHUMAN — the rest timer's keys are rectangles under the island, and Save is pinned on every finish screen

   Ivan, 22 Dec, of the running rest timer: «Не подобається, що всі оці кнопочки круглі. Мені треба, щоб вони були як
   всі інші кнопки: прямокутні з заокругленими краями», and the bar «трошки нижче», clear of the Dynamic Island. Of the
   finish: «кнопочку просили раніше зробити, щоб вона приклеювалася до екрану, щоб швидко заповнити дані й натиснути, а
   не шукати її десь знизу».

   The finish had its pinned Save since 15 Dec, but not for a day changed in the gym (a movement swapped, added, taken
   out; a set more): there the page had no bar at all and two buttons at its very end. Now Save is pinned there too and
   asks the program question on the spot, so nothing is decided about the plan unasked.

   Expected, by hand: the safe area of the 402×874 phone is 62 px, the first clear line 62 + 24 = 86; a circle of 44 px
   has a corner of 22 px (50%), the kit's controls 12 px (--r-sm).

     node test/rest-keys-save-bar.test.js                                                                   */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const DAY="NAV=[];ST.draft=null;beginDay(ST.mesos.find(function(m){return m.active}),0,mesoWeek(ST.mesos.find(function(m){return m.active})));"+
  "ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});";
const FIN="ST.draft.fin={jpAsked:true};save();NAV=[{screen:'finish',params:{}}];render()";
/* The three finishes: the day as planned; a movement taken out; the plan's day empty and filled in the gym. */
const CASES=[
  ['the day as planned',DAY+FIN,0,false],
  ['a movement taken out in the gym',DAY+"ST.draft.entries.pop();"+FIN,1,false],
  ['a day that was empty in the plan',DAY+"ST.mesos.find(function(m){return m.active}).days[0].slots=[];ST.draft.plan=[];"+FIN,1,true]];

/* Where an element stands and whether a finger at its centre meets it. */
const AT=function(sel){const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect(),
  h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return{top:r.top,bottom:r.bottom,h:r.height,hit:!!h&&(h===e||e.contains(h)),vh:window.visualViewport.height}};
const seen=(p,what)=>{ok(p,what+' is not on the screen at all');
  ok(p.top>=0&&p.bottom<=p.vh+0.5&&p.hit,what+' is out of reach: '+JSON.stringify(p));ok(p.h>=44,what+' is '+p.h+' px tall')};

(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:402,height:874},isMobile:true,hasTouch:true}});
    if(!P){console.log('FAIL playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, cdp=await pg.context().newCDPSession(pg);
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:62,bottom:34}});
    const still=()=>pg.evaluate(()=>document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}}));
    const scroll=async f=>{await pg.evaluate(f=>window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),f);await pg.waitForTimeout(80)};

    await P.screen(DAY+"ST.draft.entries[0].sets[0].done=false;openLog()",'.logbar');
    const y0=await pg.evaluate(()=>document.querySelector('.exblock').getBoundingClientRect().top);
    await pg.evaluate(()=>startRest(143,0));await still();
    await t(lang+': the rest timer\'s keys are rounded rectangles, 44 px, not circles',async()=>{
      const k=await pg.evaluate(()=>[...document.querySelectorAll('.restrow .rwell,.restrow .rkey,.logbar .iconbtn')].map(e=>{
        const r=e.getBoundingClientRect(),c=getComputedStyle(e).borderTopLeftRadius;
        return{n:e.className,key:e.tagName==='BUTTON',w:r.width,h:r.height,r:/%$/.test(c)?parseFloat(c)/100*r.height:parseFloat(c),kit:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--r-sm'))}}));
      ok(k.length===5,'ASSUMPTION BROKEN: '+k.length+' pieces, not the clock, three keys and the collapse key');
      k.forEach(x=>{ok(x.r===12&&x.kit===12,x.n+' has a corner of '+x.r+' px on '+x.h);ok(!x.key||(x.w>=44&&x.h>=44),x.n+' is '+x.w+'×'+x.h)})});
    await t(lang+': the rest row and Finish stand under the island\'s fade and in reach, at rest and scrolled',async()=>{
      for(const f of [0,.1,.5,1]){await scroll(f);
        const tops=await pg.evaluate(()=>[...document.querySelectorAll('.restrow .rwell,.restrow .rkey,.restrow b,.logbar button')].map(e=>Math.round(e.getBoundingClientRect().top)));
        ok(tops.length===7&&Math.min(...tops)>=86,'scrolled '+f+': tops '+tops+', the first clear line is 86');
        for(const s of ['.restrow .rkey','.restrow .rkey.skip','.logbar .btn.primary'])seen(await pg.evaluate(AT,s),s+' scrolled '+f)}
      await scroll(0)});
    await t(lang+': starting the rest moves nothing under it; its line touches neither row',async()=>{
      const g=await pg.evaluate(()=>{const b=s=>document.querySelector(s).getBoundingClientRect();
        return{y:b('.exblock').top,k:b('.restrow .rkey').bottom,l0:b('.restrow .rbar').top,l1:b('.restrow .rbar').bottom,f:b('.logbar .btn').top}});
      ok(Math.abs(g.y-y0)<0.5,'the first movement went from '+y0+' to '+g.y);
      ok(g.l0-g.k>=6&&g.f-g.l1>=6,'the line stands '+(g.l0-g.k)+' under the keys and '+(g.f-g.l1)+' over Finish')});
    await t(lang+': with the keyboard up in the workout, Finish is still in reach under the fade',async()=>{
      await P.keyboard(336);await still();const p=await pg.evaluate(AT,'.logbar .btn.primary');await P.keyboard(0);
      seen(p,'Finish');ok(p.top>=86,'Finish at '+p.top)});

    for(const [name,go,changed,blank] of CASES){
      await P.screen(go,'.findiscard');await still();
      await t(lang+' · '+name+': Save is on the screen at every scroll position',async()=>{
        ok((await pg.evaluate(()=>routineChanges(ST.draft).length>0))===!!changed,'ASSUMPTION BROKEN: the day is not '+name);
        for(const f of [0,.25,.5,.75,1]){await scroll(f);const p=await pg.evaluate(AT,'#finsave');seen(p,'Save, scrolled '+f);
          const nav=await pg.evaluate(()=>document.querySelector('nav.tabbar').getBoundingClientRect().top);
          ok(p.bottom<=nav+0.5,'Save ends at '+p.bottom+' under the tab bar at '+nav)}
        const end=await pg.evaluate(()=>[document.querySelector('.findiscard .btn').getBoundingClientRect().bottom,document.querySelector('.k-bar').getBoundingClientRect().top]);
        ok(end[0]<=end[1]+0.5,'the page\'s last button ends at '+end[0]+' under the bar at '+end[1])});
      await t(lang+' · '+name+': typing the note, Save stands on the keyboard and hides nothing',async()=>{
        await pg.evaluate(()=>document.querySelector('#fin_note').focus());
        await P.keyboard(336,'#fin_note');await pg.waitForTimeout(250);await still();
        const p=await pg.evaluate(AT,'#finsave'), n=await pg.evaluate(AT,'#fin_note'), bar=await pg.evaluate(()=>document.querySelector('.k-bar').getBoundingClientRect().top);
        await P.keyboard(0);
        ok(p&&p.vh===538,'ASSUMPTION BROKEN: the keyboard is not up: '+JSON.stringify(p));
        seen(p,'Save');ok(p.vh-p.bottom<=24,'Save floats '+(p.vh-p.bottom)+' px over the keyboard');
        ok(n.top>=86&&n.bottom<=bar+0.5,'the note '+n.top+'–'+n.bottom+' is not whole over the bar at '+bar)});
      if(!changed)continue;
      await t(lang+' · '+name+': Save asks what to do with the program, and the answer is what happens',async()=>{
        await scroll(0);const n=await pg.evaluate(()=>ST.sessions.length);
        await pg.tap('#finsave');await pg.waitForTimeout(350);
        ok(await pg.evaluate(()=>!!ST.draft)&&await pg.evaluate(()=>ST.sessions.length)===n,'saved before the question was answered');
        const id=await pg.evaluate(()=>{const m=ST.mesos.find(x=>x.active);window.__want=ST.draft.entries.map(e=>e.exId);return m.id});
        ok(await pg.evaluate(()=>[...document.querySelectorAll('#scrim .sheet button[onclick^="finishSession("]')].map(b=>b.getAttribute('onclick')).join())===
          (blank?'finishSession(true),finishSession(false)':'finishSession(false),finishSession(true)'),'the sheet does not hold the two answers');
        await pg.tap('#scrim .sheet button[onclick="finishSession(true)"]');await pg.waitForTimeout(350);
        ok(await pg.evaluate(()=>ST.sessions.length)===n+1,'no workout was saved');
        const r=await pg.evaluate(id=>{const m=ST.mesos.find(x=>x.id===id);return[m.days[0].slots.map(s=>s.exId).sort().join(),window.__want.slice().sort().join()]},id);
        ok(r[0]===r[1],'the program\'s day is '+r[0]+', trained '+r[1]);
        await pg.evaluate(()=>{if(SHEET)closeSheet()});await pg.waitForTimeout(100)});
    }
    await t(lang+': no page errors',async()=>ok(!P.errors.length,P.errors.slice(0,3).join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
