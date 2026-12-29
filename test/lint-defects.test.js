/* The lints catch the seven faults Ivan found on the concept canvas (10 Dec).
   The canvas was never linted; the app is. This proves the app's lints would
   have stopped each of them: each fault is put back into the real block of
   the new design (beta) that does the same job, and the lint must turn red on
   it — and must be quiet on the same block as it really is.

     1-3  a main button with its fill gone: dark text on a dark card
          (a11y-lint `contrast`, text against what is really behind it)
          «Записати заїзд» (Sport · Bike), «+ Додати їжу» (Food), «Почати» (Sport · Gym)
     4-7  a card of fixed height cutting its own content (layout-lint `clip`)
          «Форма −9» (Analytics · Bike), «Тема, мова, одиниці» (More · Settings),
          «Тижневий звіт» (Analytics, light), «Присідання зі штангою» (lifts, light)

   On the canvas: Form, Settings and Records are blocks the beta does not have
   yet (they say "coming"); the fault is put back into the block that stands in
   their place on the same screen. */
const {boot}=require('./probe.js');
const {LINT,LINT_CLOCK}=require('./layout-lint.test.js');
const {A11Y}=require('./a11y-lint.test.js');

/* go: opens the screen; find: the block (by selector; text in both languages
   only where no selector names it). */
const ON="ST.settings.newDesign=true;NAV=[];";
const CASES=[
  {n:'«Почати вело» (Sport · Bike; the main button since 28 Dec, «Скласти тренування» before): the main button keeps its text and loses its fill',
   theme:'dark', go:ON+"viewSet('sport.scope','bike');TAB='train'", find:"#spdstart, #sportgo button.primary", fault:'fill'},   // with no plan the page's Start is today's ready workout's (#spdstart, #779)
  {n:'«+ Додати їжу» (Food): the main button keeps its dark text and loses its fill',
   theme:'dark', go:ON+"viewSet('food.scope','log');TAB='food'",
   find:"[...document.querySelectorAll('#view button.primary')].find(b=>/Додати їжу|Add food/.test(b.textContent))", js:true, fault:'fill'},
  {n:'«Почати» (Sport · Gym, D1 Upper Heavy): the main button keeps its dark text and loses its fill',
   theme:'dark', go:ON+"viewSet('sport.scope','gym');TAB='train'",
   find:"[...document.querySelectorAll('#view button.primary')].find(b=>/startDay/.test(b.getAttribute('onclick')||''))", js:true, fault:'fill'},
  {n:'«Форма −9» (Analytics · Bike): a card of fixed height cuts its last line',
   theme:'dark', go:ON+"viewSet('stats.scope','bike');TAB='prog'", find:"#view .ndsoon", fault:'clip'},
  {n:'«Тема, мова, одиниці» (More · Settings): a card of fixed height cuts its last line',
   /* Settings is a screen since 20 Dec, its rows the iPhone's since 21 Dec: the row's padding holds its text in
      whatever height it is given, so the box that can cut it is the row's text column */
   theme:'dark', go:ON+"TAB='me';NAV=[];setSheet()", find:"#view #p_look .k-main", fault:'clip', sheet:true},
  {n:'«Тижневий звіт» (Analytics, light): a card of fixed height cuts its last line',
   theme:'light', go:ON+"viewSet('stats.scope','all');TAB='prog'", find:"#view .pgtile", fault:'clip'},
  {n:'«Присідання зі штангою» (lifts, light): a list card of fixed height cuts its last row',
   theme:'light', go:ON+"viewSet('stats.scope','gym');TAB='prog'", find:"#view .card[data-dir]", fault:'clip'},
  /* Ivan's iPhone, 11 Dec: the blocks of Health glued together where one was moved from another screen */
  {n:'Health: «Вага» glued under «Як покращити» (no space between the blocks)',
   theme:'dark', go:ON+"TAB='health'", find:"#view .k-blocks", fault:'gap', heading:'#hweight>.sectitle', match:'#hweight>div.sectitle'},
  {n:'Health: «Нагадування» glued under «Фото тіла» (no space between the blocks)',
   theme:'dark', go:ON+"TAB='health'", find:"#view .k-blocks", fault:'gap', heading:'#hremind>.sectitle', match:'#hremind>div.sectitle'},
  /* Ivan's iPhone, 11 Dec: More · «Дані» sat on its card (the kit's heading leaned on a parent gap that was not there) */
  {n:'More: the «Дані» heading sits on its card (no space under a group heading)',
   theme:'light', go:ON+"TAB='me'", find:"[...document.querySelectorAll('#view .k-group')].find(g=>/^(Дані|Data)$/.test(g.querySelector('.k-sec').textContent.trim()))",
   js:true, fault:'hgap'}
];

let pass=0,fail=0;
function t(n,f){return f().then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:375,height:667},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  await pg.addScriptTag({content:'window.__LINT='+LINT.toString()+';window.__A11Y='+A11Y.toString()});
  await pg.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}'});
  /* Draws the screen, marks the block's parent as the area to lint and returns
     what the lint says there: before the fault and after it. */
  const run=c=>pg.evaluate(function(c){
    if(SHEET)closeSheet();
    ST.settings.lang='uk';ST.settings.theme=c.theme;applyTheme();
    eval(c.go);if(!c.sheet)render();
    const el=c.js?eval(c.find):document.querySelector(c.find);
    if(!el)return{missing:true};
    document.querySelectorAll('[data-lint-here]').forEach(x=>x.removeAttribute('data-lint-here'));
    el.parentElement.setAttribute('data-lint-here','');
    const want=c.fault==='fill'?'contrast':c.fault==='gap'?'stick':c.fault==='hgap'?'hgap':'clip';
    /* for a seam, only the finding on that block's heading counts */
    const hd=c.heading?document.querySelector(c.heading):null;
    const lint=()=>(c.fault==='fill'?window.__A11Y({root:'[data-lint-here]'}):window.__LINT({root:'[data-lint-here]'}))
      .filter(x=>x.c===want&&(!c.match||x.s.indexOf(c.match)>=0));
    const before=lint();
    if(c.fault==='gap'){if(!hd)return{missing:true};
      /* the seam as it was: the space at the seam gone, and the heading's own margin with it */
      el.style.setProperty('gap','0','important');hd.style.setProperty('margin-top','0','important')}
    else if(c.fault==='hgap'){
      /* the group as it was: no gap of its own, the heading's margin of --sp-2 minus --sp-3 */
      el.style.setProperty('gap','0','important');el.querySelector('.k-sec').style.setProperty('margin-bottom','-4px','important')}
    else if(c.fault==='fill'){el.style.setProperty('background','transparent','important');el.style.setProperty('background-image','none','important')}
    else{
      /* the card made shorter, 2 px at a time, until half of a line of its text is hidden — as on the canvas */
      el.style.setProperty('min-height','0','important');el.style.setProperty('overflow','hidden','important');
      const half=()=>{const r=el.getBoundingClientRect(),tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        for(let n=tw.nextNode();n;n=tw.nextNode()){if(!n.nodeValue.trim())continue;const rg=document.createRange();rg.selectNodeContents(n);
          for(const q of rg.getClientRects())if(q.bottom-r.bottom>=0.5*q.height||r.top-q.top>=0.5*q.height)return true}return false};
      let h=el.getBoundingClientRect().height;
      while(!half()&&h>4){h-=2;el.style.setProperty('height',h+'px','important')}}
    const after=lint();
    const out={before,after,text:el.textContent.trim().slice(0,40)};
    if(SHEET)closeSheet();
    return out;
  },c);
  for(const c of CASES){
    const r=await run(c);
    await t(c.n+' — the lint is red on it',async()=>{
      if(r.missing)throw new Error('ASSUMPTION BROKEN: block not found ('+c.find+')');
      if(!r.after.length)throw new Error('the lint said nothing about «'+r.text+'»');
    });
    await t(c.n+' — and quiet on the real beta block',async()=>{
      if(r.missing)throw new Error('ASSUMPTION BROKEN: block not found');
      if(r.before.length)throw new Error(JSON.stringify(r.before));
    });
  }
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
