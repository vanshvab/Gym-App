/* A sheet's backdrop reaches both edges of the screen (15 Dec, the chat: the
   dimmed backdrop was 375 px wide on a 390 px screen and a light strip of the
   page showed down its right side, the same under every sheet).

   Why: the scroll lock (html.sheet-open, index.html) keeps the scrollbar's
   gutter so the page does not shift sideways when it is locked, and a fixed
   layer's box stops at that gutter. Where scrollbars take room — a computer,
   and the screenshots taken without phone emulation — the backdrop stopped
   15 px short. A phone draws its scrollbar over the page, so the lint (which
   emulates one) never saw it: this test runs without that emulation.

   Every sheet of the layout lint, on the three iPhone widths, in both designs. */
const {boot,must}=require('./probe.js');
const {SHEETS,LINT_CLOCK}=require('./layout-lint.test.js');
const DEVICES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
(async function(){
  const P=await boot({lang:'uk',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  await pg.addScriptTag({content:'window.__OFF='+require('fs').readFileSync(require('path').join(__dirname,'fixtures','real','off-products.json'),'utf8')});
  /* the premise: a reserved scrollbar gutter takes room in this browser, as on a computer */
  const bar=await pg.evaluate(function(){const d=document.createElement('div');d.style.cssText='position:fixed;top:0;left:0;width:100px;height:50px;overflow:hidden;scrollbar-gutter:stable';document.body.appendChild(d);const g=d.offsetWidth-d.clientWidth;d.remove();return g});
  must(bar>0,'a scrollbar gutter takes no room in this browser, so the gutter this test is about cannot appear');
  let opened=0;
  for(const [dev,w,h] of DEVICES){
    await pg.setViewportSize({width:w,height:h});
    for(const nd of [false,true])await t('iPhone '+dev+', '+(nd?'new':'old')+' design: every sheet\'s backdrop covers the whole width',async function(){
      const short=[];
      for(const S of SHEETS){
        await pg.evaluate(function(a){if(SHEET)closeSheet();ST.settings.newDesign=a.nd;/* eslint-disable no-eval */eval(a.go)},{go:S.go,nd});
        await pg.waitForTimeout(120);
        const r=await pg.evaluate(function(){const s=document.getElementById('scrim');if(!s||!s.querySelector('.sheet'))return null;
          document.getAnimations().forEach(function(x){try{x.finish()}catch(e){}});
          /* what is under a finger at the very right edge, and at the left one: the backdrop, not the page or nothing */
          const at=function(x){const e=document.elementFromPoint(x,Math.round(innerHeight/3));return !!(e&&e.closest('#scrim'))};
          const b=s.getBoundingClientRect();return{l:b.left,r:b.right,W:innerWidth,right:at(innerWidth-1),left:at(0)}});
        if(!r)continue;
        opened++;
        if(r.l>0.5||r.r<r.W-0.5||!r.right||!r.left)short.push(S.id+' '+Math.round(r.l)+'..'+Math.round(r.r)+' of '+r.W+(r.right?'':', the right edge is not under it'));
      }
      await pg.evaluate(function(){if(SHEET)closeSheet()});
      if(short.length)throw new Error(short.length+' backdrop(s) short of the edge:\n    '+short.join('\n    '));
    });
  }
  await t('the sheets opened',async function(){must(opened>=SHEETS.length,'only '+opened+' sheet openings over '+DEVICES.length*2+' passes of '+SHEETS.length)});
  await t('no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.slice(0,3).join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
