/* OVERHUMAN — "the food bottom bar trembles while scrolling"

   Ivan, 15 Dec (his iPhone, the app from Safari): «В їжі ота нижня плашка,
   вона ще досі тремтить. При скролі.» — "still", after #92.

   The cause, in kit.js: vvSync() ran on every visualViewport resize and
   scroll and wrote --kbh = innerHeight − visible height − offsetTop whether
   or not anything had the focus. iOS moves the visual viewport while a page
   scrolls with no keyboard at all — Safari's toolbar folds and unfolds
   (tens of px), the rubber band at either end shifts offsetTop — and every
   such event lifted the Add bar (.k-bar bottom: nav + --kbh) and padded the
   page (body.k-hasbar main) by that much, frame after frame. kitFit() also
   re-measured the screen's height from the visible height on each of them.

   What is held, through the running app (test/probe.js), old design and new,
   English and Ukrainian, iPhone SE / 13 / Pro Max, nothing focused:
   1. the food card's Add bar and the food tab's tab bar keep their bottom on
      the window's bottom edge in every frame of a scroll during which the
      visual viewport moves the way Safari's toolbar and rubber band move it
      (height down by up to 80 px, offsetTop up to 12 px), --kbh stays 0 and
      the keyboard state is never set;
   2. the keyboard is not lost: with a field focused and a 336 px keyboard
      the bar stands on it (bottom = window − 336), and back where it was
      (on the tab bar) once it goes down.

     node test/food-bar-trembles-scrolling.test.js
   @serial: it reads the bar frame by frame while the page scrolls
*/
const {boot,must}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7039010019811'];
let pass=0,fail=0;
function t(n,c,why){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(why?': '+why:''))}}
const PHONES={'iPhone SE':{width:375,height:667},'iPhone 13':{width:390,height:844},'iPhone 15 Pro Max':{width:430,height:932}};

/* One frame per step: scroll, move the visual viewport the way iOS does with
   no keyboard, let vvSync hear it as the resize/scroll event would, and read
   where the bar is drawn in the next frame. */
const SCROLL=function(a){
  return new Promise(function(res){
    const real=window.__realVV||window.visualViewport;window.__realVV=real;
    const out=[];let i=0;const N=48;
    const step=function(){
      if(i>=N){Object.defineProperty(window,'visualViewport',{configurable:true,value:real});vvSync();res(out);return}
      /* Safari's toolbar: folds over the first frames of a scroll down and
         unfolds on the way back; the rubber band nudges offsetTop. */
      const fold=Math.round(80*Math.abs(Math.sin(i/7))), top=i%5===0?12:i%3===0?4:0;
      Object.defineProperty(window,'visualViewport',{configurable:true,value:{width:innerWidth,height:innerHeight-fold-top,offsetTop:top,offsetLeft:0,
        pageTop:scrollY+top,pageLeft:0,scale:1,addEventListener:function(){},removeEventListener:function(){}}});
      window.scrollBy(0,i<N/2?a.dy:-a.dy);
      vvSync();
      requestAnimationFrame(function(){
        const e=document.querySelector(a.sel), r=e.getBoundingClientRect(), cs=getComputedStyle(e);
        out.push({off:+(innerHeight-r.bottom).toFixed(1),shown:cs.display!=='none'&&cs.visibility!=='hidden',
          kb:document.documentElement.classList.contains('kb'),kbh:getComputedStyle(document.documentElement).getPropertyValue('--kbh').trim()});
        i++;step();
      });
    };
    step();
  });
};

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-15T12:00:00',page:{viewport:PHONES['iPhone 13'],hasTouch:true,isMobile:true,deviceScaleFactor:2}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    for(const nd of [false,true])for(const ph of Object.keys(PHONES)){
      await pg.setViewportSize(PHONES[ph]);
      const tag=ph+', '+lang+', '+(nd?'new':'old')+' design';
      /* 1a. the food card, its Add bar, the pad put away, the long page */
      await ev(a=>{ST.settings.newDesign=a.nd;ST.food.log=[];save();if(SHEET)closeSheet();NAV=[];setTab('food');render();
        FMEAL=null;FMEALT=null;FHOUR=null;openPortion(offFood(a.r))},{nd,r:RAW});
      await pg.waitForTimeout(300);await P.settled();
      await ev(()=>{padClose();if(document.activeElement)document.activeElement.blur();const d=document.querySelector('details.pfnut');if(d)d.open=true;window.scrollTo(0,0)});
      await pg.waitForTimeout(150);await P.settled();
      const s=await ev(()=>({bar:!!document.querySelector('.k-bar .pfslim'),pad:!!document.getElementById('kpad'),nd:!!ST.settings.newDesign,
        focus:document.activeElement===document.body,max:document.documentElement.scrollHeight-innerHeight}));
      must(s.bar&&!s.pad&&s.nd===nd&&s.focus&&s.max>100,'the food card with its Add bar, no pad, nothing focused, a page that scrolls: '+JSON.stringify(s));
      const a=await ev(SCROLL,{sel:'.k-bar',dy:Math.max(4,Math.floor(s.max/30))});
      must(a.length===48,'every frame was read');
      const moved=a.filter(x=>Math.abs(x.off)>1);
      t(tag+': the food card\'s Add bar keeps its bottom on the edge in every frame while the page scrolls and Safari\'s toolbar folds',
        !moved.length&&a.every(x=>x.shown&&!x.kb&&x.kbh==='0px'),
        'window bottom − bar bottom, px: '+a.map(x=>x.off).join(',')+' | kb '+a.filter(x=>x.kb).length+' frames | --kbh '+[...new Set(a.map(x=>x.kbh))].join(' '));

      /* 1b. the food tab itself: its only bottom element is the tab bar */
      await ev(nd=>{if(SHEET)closeSheet();NAV=[];setTab('food');render();window.scrollTo(0,0)},nd);
      await pg.waitForTimeout(200);await P.settled();
      const b=await ev(SCROLL,{sel:'#tabbar',dy:20});
      t(tag+': the food tab\'s tab bar stays shown on the edge in every frame of the same scroll',
        b.every(x=>x.shown&&Math.abs(x.off)<=1&&!x.kb),'window bottom − tab bar bottom, px: '+b.map(x=>x.off+(x.shown?'':'(hidden)')).join(','));

      /* 2. the keyboard still lifts the bar when a field has the focus */
      if(!nd){
        await ev(()=>{NAV=[{screen:'planFolder',params:{}}];render()});await pg.waitForTimeout(200);
        must(await ev(()=>!!document.querySelector('.k-bar')&&!!document.getElementById('pf_name')),'the folder screen with its bar and its name field');
        const before=await ev(()=>Math.round(innerHeight-document.querySelector('.k-bar').getBoundingClientRect().bottom));
        await P.keyboard(336,'#pf_name');await P.settled();
        const up=await ev(()=>{const r=document.querySelector('.k-bar').getBoundingClientRect();return{off:Math.round(innerHeight-r.bottom),kb:document.documentElement.classList.contains('kb'),f:document.activeElement&&document.activeElement.id}});
        await ev(()=>document.activeElement.blur());await P.keyboard(0);await P.settled();
        const down=await ev(()=>{const r=document.querySelector('.k-bar').getBoundingClientRect();return{off:Math.round(innerHeight-r.bottom),kb:document.documentElement.classList.contains('kb')}});
        t(tag+': with the name field focused the bar stands on a 336 px keyboard, and goes back to the edge with it',
          up.kb&&up.f==='pf_name'&&Math.abs(up.off-336)<=1&&!down.kb&&Math.abs(down.off-before)<=1,'before '+before+' up '+JSON.stringify(up)+' down '+JSON.stringify(down));
      }
    }
    t(lang+': no page errors',P.clean(),P.errors.join(' | '));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
