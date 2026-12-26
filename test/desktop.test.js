/* OVERHUMAN — the desktop layer, and the phone it must not touch
   @serial: it compares screenshots pixel for pixel; under the load of two other browsers the 13 dark logger was caught mid-paint (14 Dec, three runs in a row in the merge queue, green alone)

   What Ivan saw (7 Dec): on a PC the app was the phone layout stretched — a
   tab bar across a 1440 px monitor, cards 720 px wide in the middle of
   nothing, sheets rising from the bottom edge of a desktop screen. The wide
   layer (the <style id="desktop"> block in index.html, behaviour in
   ui/desktop.js) answers that without editing a screen.

   Checked here:
     1. A phone is pixel for pixel what it was: SE and 13, dark and light,
        every tab, a pushed screen, the logger and two sheets are shot with
        the desktop block on and off and the two shots must be identical; and
        nothing of desktop.js is on the page (no columns, no dialog role, no
        inert page behind a sheet).
     2. 768: the tab bar stays at the bottom; a sheet is a centred dialog.
     3. 1024 / 1440 / 1920, Ukrainian and English: the tab bar is a sidebar
        the height of the window with each tab's name fitting; the content
        starts right of it and is centred in what is left; nothing scrolls
        sideways; the toast centres on the content, not on the window.
     4. 1440 / 1920: a tab's dashboard flows in two columns, every node and
        id of the screen still there and in the same reading order; a pushed
        screen and a window narrowed under 1280 go back to one column; the
        cutting settles at once (the first version answered its own moves and
        cut the screen again, for ever — the page hung).
     5. A dialog: named by its title, aria-modal, takes focus, the page behind
        is inert, Escape closes it and focus returns to the button that opened
        it. Escape on the search is its Back.
     6. Hover: a tab answers the mouse on a wide screen. A tablet keyboard
        keeps the sidebar (the phone rule hides the tab bar with it up).

     node test/desktop.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

/* the one design's five (15 Dec, Ivan: «старого дизайну не повинно бути взагалі ні в кого»); Strategy is Food's mode */
const TABS=[['health',"NAV=[];TAB='health'"],['train',"NAV=[];TAB='train'"],['food',"NAV=[];TAB='food'"],
  ['prog',"NAV=[];TAB='prog'"],['me',"NAV=[];TAB='me'"]];
const PHONE_SCREENS=TABS.concat([['exercises',"NAV=[{screen:'exList',params:{}}]"],
  ['logger',"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))"],
  /* Settings, the 'profile' sheet until 20 Dec: a screen now */
  ['settings',"NAV=[{screen:'settings',params:{}}]"]]);
const PHONE_SHEETS=[['goals','goalsSheet()'],['gym','gyPickSheet()']];
const SIDE=232;

async function go(P,js){
  await P.page.evaluate(c=>{/* eslint-disable no-eval */eval(c);render();scrollTo(0,0)},js);
  await P.page.waitForTimeout(250);
}
async function closeAll(P){await P.page.evaluate(()=>{if(typeof closeSheet==='function')closeSheet()});await P.page.waitForTimeout(150)}

(async()=>{
  /* ---- 1. the phone ---- */
  for(const [dev,w,h] of [['SE',375,667],['13',390,844]])for(const scheme of ['dark','light']){
    let P;
    try{P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T10:00:00',
      page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,colorScheme:scheme,reducedMotion:'reduce'}})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, at=dev+' '+scheme;
    await t(at+': the desktop block is on the page (so switching it off means something)',async()=>{
      ok(await pg.evaluate(()=>{const s=document.getElementById('desktop');return !!(s&&s.sheet&&s.sheet.cssRules.length>3)}),'no <style id="desktop"> with rules');
    });
    /* Every computed property of every element, with the block on and off:
       deterministic where a shot over a blurred backdrop is not (the blur is
       re-rastered a pixel differently each time a stylesheet is toggled). */
    const styles=async()=>pg.evaluate(()=>{const snap=()=>[...document.querySelectorAll('body *')].map(e=>{const c=getComputedStyle(e);let s='';
        for(let i=0;i<c.length;i++)s+=c[i]+':'+c.getPropertyValue(c[i])+';';return s});
      const d=document.getElementById('desktop');d.disabled=false;const on=snap();d.disabled=true;const off=snap();d.disabled=false;
      const els=[...document.querySelectorAll('body *')];
      for(let i=0;i<on.length;i++)if(on[i]!==off[i]){const a=on[i].split(';'),b=off[i].split(';');const k=a.findIndex((x,j)=>x!==b[j]);
        return (els[i].id||els[i].className||els[i].tagName)+' '+a[k]+' vs '+b[k]}
      return on.length===off.length?'':'element count';});
    const shoot=async()=>{
      await pg.evaluate(()=>{document.getElementById('desktop').disabled=false});await pg.waitForTimeout(80);
      const on=await pg.screenshot();
      await pg.evaluate(()=>{document.getElementById('desktop').disabled=true});await pg.waitForTimeout(80);
      const off=await pg.screenshot();
      await pg.evaluate(()=>{document.getElementById('desktop').disabled=false});
      return on.equals(off);
    };
    for(const [n,js] of PHONE_SCREENS){
      await go(P,js);
      await t(at+' '+n+': identical with and without the desktop layer',async()=>{ok(await shoot(),'the shot differs')});
      await t(at+' '+n+': every computed style identical with and without it',async()=>{const d=await styles();ok(!d,d)});
      await t(at+' '+n+': no columns, no sidebar class',async()=>{
        const s=await pg.evaluate(()=>({cols:!!document.querySelector('.dkcols,.dkhead,.dksec'),dk2:document.body.classList.contains('dk2')}));
        ok(!s.cols&&!s.dk2,JSON.stringify(s));
      });
    }
    for(const [n,js] of PHONE_SHEETS){
      await go(P,"NAV=[];TAB='train'");
      await pg.evaluate(c=>{eval(c)},js);await pg.waitForTimeout(250);
      await t(at+' sheet '+n+': every computed style identical with and without the desktop layer',async()=>{const d=await styles();ok(!d,d)});
      await t(at+' sheet '+n+': still a sheet — no dialog role, page not inert',async()=>{
        const s=await pg.evaluate(()=>({role:document.querySelector('#scrim .sheet').getAttribute('role'),inert:document.getElementById('view').inert}));
        ok(!s.role&&!s.inert,JSON.stringify(s));
      });
      await closeAll(P);
    }
    await t(at+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }

  /* ---- 2–6. wide screens ---- */
  for(const [w,h] of [[768,1024],[1024,768],[1440,900],[1920,1080]])for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',clock:'2026-12-07T10:00:00',page:{viewport:{width:w,height:h},reducedMotion:'reduce'}});
    const pg=P.page, at=w+' '+lang;
    await go(P,"NAV=[];TAB='train'");

    await t(at+': nothing scrolls sideways',async()=>{
      for(const [n,js] of TABS.concat([['exercises',"NAV=[{screen:'exList',params:{}}]"]])){
        await go(P,js);
        const s=await pg.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));
        ok(s.sw<=s.cw,n+': page '+s.sw+' wide in '+s.cw);
      }
      await go(P,"NAV=[];TAB='train'");
    });

    if(w<1024){
      await t(at+': the tab bar stays on the bottom edge',async()=>{
        const r=await pg.evaluate(()=>{const b=document.getElementById('tabbar').getBoundingClientRect();return{bottom:b.bottom,w:b.width,h:innerHeight}});
        ok(Math.abs(r.bottom-r.h)<=1&&r.w>=w-16,JSON.stringify(r));
      });
    }else{
      await t(at+': the tab bar is a sidebar the height of the window',async()=>{
        const r=await pg.evaluate(()=>{const b=document.getElementById('tabbar').getBoundingClientRect();return{l:b.left,t:b.top,w:b.width,h:b.height,H:innerHeight}});
        ok(r.l===0&&r.t===0&&Math.abs(r.w-232)<=1&&Math.abs(r.h-r.H)<=1,JSON.stringify(r));
      });
      await t(at+': a tablet keyboard does not take the sidebar away (and leave its empty strip)',async()=>{
        await P.keyboard(300);
        const r=await pg.evaluate(()=>({kb:document.documentElement.classList.contains('kb'),d:getComputedStyle(document.getElementById('tabbar')).display,
          pad:getComputedStyle(document.body).paddingLeft}));
        await P.keyboard(0);
        ok(r.kb&&r.d!=='none'&&r.pad==='232px',JSON.stringify(r));
      });
      await t(at+': every tab shows its name, and the name fits',async()=>{
        const r=await pg.evaluate(()=>[...document.querySelectorAll('#tabbar .tlbl')].map(e=>({t:e.textContent,w:e.getBoundingClientRect().width,sw:e.scrollWidth,cw:e.clientWidth})));
        ok(r.length===5,'tabs '+r.length);
        r.forEach(x=>ok(x.w>0&&x.sw<=x.cw,'"'+x.t+'" '+x.sw+'>'+x.cw));
      });
      await t(at+': the content starts right of the sidebar and is centred in what is left',async()=>{
        /* The right edge is the body's: the scrollbar's room is kept (scrollbar-gutter). */
        const r=await pg.evaluate(()=>{const m=document.getElementById('view').getBoundingClientRect();return{l:m.left,r:document.body.getBoundingClientRect().right-m.right}});
        ok(r.l>=232,'main starts at '+r.l);
        ok(Math.abs((r.l-232)-r.r)<=1,'margins '+(r.l-232)+' / '+r.r);
      });
      await t(at+': the toast centres on the content, not on the window',async()=>{
        await pg.evaluate(()=>toast('Saved',{kind:'ok'}));await pg.waitForTimeout(200);
        const r=await pg.evaluate(()=>{const e=document.getElementById('island').getBoundingClientRect();return{l:e.left,c:(e.left+e.right)/2,W:document.body.getBoundingClientRect().right}});
        ok(r.l>232&&Math.abs(r.c-(232+(r.W-232)/2))<=1,JSON.stringify(r));
      });
    }

    if(w>=1280){
      await t(at+': a dashboard (Analytics) flows in two columns, nothing lost and nothing reordered',async()=>{
        await go(P,"NAV=[];TAB='prog'");
        /* The screen as drawn, before anything moved it: its HTML in a detached box. */
        const SEL='[id], .card, .sectitle';
        /* the mode switch and a pinned row move into the app bar (segDock, kit.js), out of the screen's flow */
        const flat=await pg.evaluate(sel=>{const d=document.createElement('div');d.innerHTML=tr(viewFor(null,null));
          d.querySelectorAll('.k-segbar,.k-pinrow').forEach(e=>e.remove());
          return[...d.querySelectorAll(sel)].map(e=>(e.id||e.className).replace(/bm\d+/,'bm'))},SEL);
        const s=await pg.evaluate(sel=>({order:[...document.getElementById('view').querySelectorAll(sel)].map(e=>(e.id||e.className).replace(/bm\d+/,'bm')),   // a body map numbers itself on every draw
          xs:[...new Set([...document.querySelectorAll('#view .dksec')].map(e=>Math.round(e.getBoundingClientRect().left)))],
          dk2:document.body.classList.contains('dk2')}),SEL);
        ok(s.dk2,'no two-column class');
        ok(s.xs.length===2,'sections at '+s.xs.length+' x positions: '+s.xs);
        ok(JSON.stringify(s.order)===JSON.stringify(flat),'reading order changed:\n'+flat.join(',')+'\n'+s.order.join(','));
      });
      await t(at+': the cutting settles at once (no loop answering its own moves)',async()=>{
        for(const tab of ['prog','train']){await go(P,"NAV=[];TAB='"+tab+"'");
        const n=await Promise.race([pg.evaluate(()=>new Promise(res=>{let c=0;const o=new MutationObserver(m=>{c+=m.length});
          render();setTimeout(()=>o.observe(document.getElementById('view'),{childList:true,subtree:true}),200);setTimeout(()=>{o.disconnect();res(c)},600)})),
          new Promise((_,rej)=>setTimeout(()=>rej(new Error('the page hung')),8000))]);
        ok(n===0,tab+': '+n+' changes to the screen 200 ms after one redraw');}
      });
      await t(at+': every tab dashboard is two columns; a pushed screen is one',async()=>{
        /* Health and More are drawn in one column on a wide window, as they have been for everyone since
           14 Dec (main at 64812fe5 draws them so with the new design on): Health is built from the kit's
           blocks and More from its own groups, which the desktop layer does not cut yet — an open item, not a claim */
        /* Food is laid out by its own plan since 24 Dec (test/desk-pages.test.js) */
        /* and Sport since 25 Dec (test/desk-sport.test.js) */
        for(const [n,js] of TABS.filter(x=>x[0]!=='health'&&x[0]!=='me'&&x[0]!=='food'&&x[0]!=='train')){await go(P,js);
          ok(await pg.evaluate(()=>document.body.classList.contains('dk2')&&!!document.querySelector('.dkcols')),n+' is not in two columns')}
        await go(P,"NAV=[{screen:'exList',params:{}}]");
        const s=await pg.evaluate(()=>({dk2:document.body.classList.contains('dk2'),cols:!!document.querySelector('.dkcols')}));
        ok(!s.dk2&&!s.cols,'exercises: '+JSON.stringify(s));
      });
      await t(at+': a window narrowed under 1280 goes back to one column, the nodes back in place',async()=>{
        await go(P,"NAV=[];TAB='prog'");
        await pg.setViewportSize({width:1200,height:h});await pg.waitForTimeout(250);
        const s=await pg.evaluate(()=>({dk2:document.body.classList.contains('dk2'),wrap:!!document.querySelector('.dkcols,.dkhead,.dksec'),
          direct:[...document.getElementById('view').children].some(e=>e.classList.contains('sectitle'))}));
        ok(!s.dk2&&!s.wrap&&s.direct,JSON.stringify(s));
        await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(250);
        ok(await pg.evaluate(()=>!!document.querySelector('.dkcols')),'not two columns again after widening');
      });
    }

    await go(P,"NAV=[];TAB='train'");
    await t(at+': a sheet is a centred dialog',async()=>{
      await pg.evaluate(()=>goalsSheet());await pg.waitForTimeout(300);
      const r=await pg.evaluate(()=>{const s=document.querySelector('#scrim .sheet'),b=s.getBoundingClientRect(),cs=getComputedStyle(s);
        return{l:b.left,r:innerWidth-b.right,t:b.top,b:innerHeight-b.bottom,w:b.width,rad:cs.borderBottomLeftRadius}});
      ok(r.t>=16&&r.b>=16,'top '+r.t+', bottom gap '+r.b);
      ok(Math.abs(r.l-r.r)<=16,'left '+r.l+' right '+r.r);
      ok(r.w<=600&&parseFloat(r.rad)>0,JSON.stringify(r));
      await closeAll(P);
    });
    await t(at+': the dialog is named, modal, takes focus; Escape closes it and focus returns',async()=>{
      await pg.evaluate(()=>{scrollTo(0,0);document.getElementById('otherday').focus()});
      await pg.keyboard.press('Enter');await pg.waitForTimeout(300);
      const o=await pg.evaluate(()=>{const s=document.querySelector('#scrim .sheet');const l=s.getAttribute('aria-labelledby');
        return{role:s.getAttribute('role'),modal:s.getAttribute('aria-modal'),name:l&&document.getElementById(l)?document.getElementById(l).textContent.trim():'',
          focus:s.contains(document.activeElement),inert:document.getElementById('view').inert&&document.getElementById('tabbar').inert}});
      ok(o.role==='dialog'&&o.modal==='true'&&o.name&&o.focus&&o.inert,JSON.stringify(o));
      await pg.keyboard.press('Escape');await pg.waitForTimeout(250);
      const c=await pg.evaluate(()=>({open:!!document.getElementById('scrim'),focus:document.activeElement&&document.activeElement.id,inert:document.getElementById('view').inert}));
      ok(!c.open&&c.focus==='otherday'&&!c.inert,JSON.stringify(c));
    });
    await t(at+': Escape on the search goes back',async()=>{
      await go(P,"NAV=[];TAB='food'");
      await go(P,"NAV=[{screen:'search',params:{id:'food'}}]");
      await pg.keyboard.press('Escape');await pg.waitForTimeout(250);
      ok(await pg.evaluate(()=>!document.querySelector('.srch')),'the search is still open');
    });
    await t(at+': a tab answers the mouse',async()=>{
      await go(P,"NAV=[];TAB='train'");
      const b=await pg.$('#tabbar button:not([aria-current])');
      const before=await b.evaluate(e=>getComputedStyle(e).backgroundImage);
      await b.hover();await pg.waitForTimeout(80);
      const after=await b.evaluate(e=>getComputedStyle(e).backgroundImage);
      ok(before==='none'&&after!=='none',before+' → '+after);
      await pg.mouse.move(0,h-1);
    });
    await t(at+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
