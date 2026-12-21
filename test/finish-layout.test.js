/* The finish screen, held to the layout lint's rules (test/layout-lint.test.js) on iPhone SE / 13 / Pro Max, in
   Ukrainian and English. It is not in the lint's own sweep yet: its body-map switch is not drawn by the kit's
   switch (uiSeg) — the same 'seg' line the exercise card and Progress carry in the lint's baseline — and redrawing
   it changes how it looks, which is Ivan's to decide. Every other rule is held here.

   What was seen (15 Dec, adding the screen to the sweep): the wellbeing answers 1–5 were 38 px tall to the finger,
   "Don't ask about this" 38, the body-map switch 32, and the (i) after "Stimulating reps" reached past its
   caption. Each is now 44 px to the finger and looks as before: the plate a person sees is measured too. */
const {boot,must}=require('./probe.js');
const L=require('./layout-lint.test.js');
const DEVICES=[['SE',375,667],['13',390,664],['Pro Max',430,739]];
const OPEN="NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));"+
  "ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=s.w||40;s.reps=s.reps||8;s.rir=2;s.done=true})});"+
  "NAV=[{screen:'finish',params:{}}];render()";
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
(async function(){
  const P=await boot({lang:'uk',seed:'lifter',clock:L.LINT_CLOCK,page:{viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page; await pg.addScriptTag({content:'window.__LINT='+L.LINT.toString()});
  for(const [dev,w,h] of DEVICES)for(const lang of ['uk','en']){
    await pg.setViewportSize({width:w,height:h});
    await t('iPhone '+dev+', '+lang+': the finish screen keeps the layout rules',async function(){
      await pg.evaluate(function(a){if(SHEET)closeSheet();ST.settings.lang=a.lang;ST.settings.newDesign=false;/* eslint-disable no-eval */eval(a.go)},{lang,go:OPEN});
      await pg.waitForTimeout(260);
      const seen=await pg.evaluate(function(){return{fin:!!document.querySelector('.finbody'),scale:document.querySelectorAll('.scale button').length,
        info:!!document.querySelector('.bento .tile .cap .k-info'),sw:[...document.querySelectorAll('.finbody .bmsw button')].filter(function(b){return b.offsetParent}).length}});
      must(seen.fin,'the finish screen is not drawn');
      must(seen.scale===20,'the four wellbeing questions are not drawn ('+seen.scale+' answers)');
      must(seen.info,'no (i) in the totals');
      if(dev==='SE')must(seen.sw===2,'the body map shows no switch on the SE, so its size is not measured');
      const v=await pg.evaluate(function(o){return window.__LINT(o)},{root:null,only:null,hscroll:'.fselacts,.dashrow,.hstrip,.dots,.weeks,.vcscroll,.chartbox,.exreps,.daystrip,.favrow,.recslides,.k-segstrip,.exchips',layers:'#view,main,.scrim,.sheet,.sfscroll,.srch,.srchbody,.chatv,.thread'});
      const bad=v.filter(function(x){return x.c!=='seg'});
      if(bad.length)throw new Error(bad.map(function(x){return x.c+' '+x.s+' '+x.d}).join('\n    '));
    });
  }
  /* "Don't ask about this" lost its plate on 21 Dec (Ivan: it looked like the confirm button — test/well-stop-asking.test.js):
     it is a line of text now, still 44 px to the finger. */
  await t('the answers and the switch look as they did: plates 38 and 32 px tall; "Stop asking" is 44 px to the finger',async function(){
    await pg.setViewportSize({width:375,height:667});
    await pg.evaluate(function(go){ST.settings.lang='uk';eval(go)},OPEN);await pg.waitForTimeout(260);
    const p=await pg.evaluate(function(){
      /* the painted plate: the box less its clear border when the background stops at the padding */
      const plate=function(e){const c=getComputedStyle(e),r=e.getBoundingClientRect();
        return Math.round(c.backgroundClip==='padding-box'?r.height-parseFloat(c.borderTopWidth)-parseFloat(c.borderBottomWidth):r.height)};
      const sc=document.querySelector('.scale button'), off=document.querySelector('.wellacts .wellstop'), sw=[...document.querySelectorAll('.finbody .bmsw button')].find(function(b){return b.offsetParent});
      return{scale:plate(sc),off:Math.round(off.getBoundingClientRect().height),sw:plate(sw)}});
    must(p.scale===38&&p.off>=44&&p.sw===32,'plates '+JSON.stringify(p));
  });
  await t('no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.slice(0,3).join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
