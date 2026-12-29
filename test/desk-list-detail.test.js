/* OVERHUMAN — Settings on a computer: the list beside the open section (ui/desktop.js deskLd)

   Ivan, 28 Dec, of the picture of Settings with its list on the left and Training on the right: «гарно робимо так».

     1. 1440, Settings on top: its own screen is the list on the left (with its Back), the right asks to choose.
     2. A row opens its section on the right; the list stays, that row lit, the list's Back put away (the section has
        its own), the section's Back there.
     3. Another row of the list opens its section in the same place: one level, not two, so Back returns to the list
        in one step, and the browser's back the same.
     4. A section of a section (Training › Effort) keeps Training lit.
     5. Narrowed to 1000 px the page is the phone's again: one screen, no list beside it; widened, the list comes back.
     6. At 390 nothing of it: the phone is untouched.
     7. Activities the same way: the log on the left, an activity's page on the right, its row lit, a row swaps it.
     8. Recipes (Ivan, 28 Dec, of the picture: «Попереднє питання так»): the Food tab's catalogue on the left with its
        strips laid as cards side by side, the recipe on the right, its card lit, another card swaps it, Back returns
        to the catalogue in one step; in the Diary mode nothing of it.
     9. The bar between the two (Ivan, 28 Dec: «розтягувати екрани… або згортати його повністю»): dragged 200 px right the
        list is 200 px wider and keeps it after a reload; its button hides the list, and it stays hidden after a reload;
        the other button closes the page and the list takes the window. Chats: the list of chats beside the open one.

     node test/desk-list-detail.test.js */
const {boot}=require('./probe.js');
const require_acts=require('./sweep.js').SCREENS.find(x=>x[0]==='activities: swim and run')[1];
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+String(e&&e.message||e).split('\n')[0])}};
const ok=(c,m)=>{if(!c)throw new Error(m||'not ok')};
/* Back stands in the fixed layer beside the page (#pinhost, ui/kit.js): whose it is, is the column it stands over. */
const STATE=()=>({nav:NAV.map(x=>x.screen).join('>'),ld:document.body.classList.contains('dkld'),
  list:!!document.querySelector('#view>.dkld-l'),own:!!document.querySelector('#view>.dkld-l.own'),
  pick:!!document.querySelector('#view>.dkld-d .dkld-pick'),
  lit:[...document.querySelectorAll('#view>.dkld-l .dkld-on')].map(e=>e.id).join(','),
  listBack:[...document.querySelectorAll('#view>.dkld-l .k-back,#pinhost .k-back')].filter(b=>{const r=b.getClientRects()[0],c=document.querySelector('#view>.dkld-l');if(!r||!c||getComputedStyle(b).visibility==='hidden')return false;const q=c.getBoundingClientRect();return r.left>=q.left-1&&r.right<=q.right+1}).length,
  detBack:[...document.querySelectorAll('#view>.dkld-d .k-back,#pinhost .k-back')].filter(b=>{const r=b.getClientRects()[0],c=document.querySelector('#view>.dkld-d');if(!r||!c||getComputedStyle(b).visibility==='hidden')return false;const q=c.getBoundingClientRect();return r.left>=q.left-1&&r.right<=q.right+1}).length,
  title:(document.querySelector('#view>.dkld-d .k-title')||{}).textContent||''});

(async()=>{
  for(const [lang,th] of [['uk','dark'],['en','light']]){
    const P=await boot({lang,seed:'lifter',clock:'2026-12-21T17:30:00',page:{viewport:{width:1440,height:900},colorScheme:th,reducedMotion:'reduce'}});
    if(!P){console.log('FAIL no browser\n\n0 passed, 1 failed');process.exit(1)}
    const p=P.page, at=lang+' '+th;
    const S=()=>p.evaluate(STATE);
    await p.evaluate(()=>{TAB='me';NAV=[];render();go('settings')});await p.waitForTimeout(400);
    await t(at+' 1: Settings on top is the list, with its Back, and the right asks to choose',async()=>{const s=await S();
      ok(s.ld&&s.list&&!s.own&&s.pick&&s.listBack===1,JSON.stringify(s))});
    await p.click('#p_train');await p.waitForTimeout(400);
    await t(at+' 2: a row opens its section on the right, the list beside it, the row lit, one Back',async()=>{const s=await S();
      ok(s.nav==='settings>setTrain'&&s.own&&s.lit==='p_train'&&s.listBack===1&&s.detBack===0&&s.title.length>0,JSON.stringify(s))});
    await p.emulateMedia({reducedMotion:'no-preference'});
    const slid=()=>p.evaluate(()=>!!document.querySelector('.nt-ghost')||document.getAnimations().some(a=>a.effect&&a.effect.target&&a.effect.target.id==='view'));
    await p.click('#view>.dkld-l #p_food');
    const swapSlid=await slid();await p.waitForTimeout(400);
    await t(at+' 3: another row opens in the same place, one level',async()=>{const s=await S();
      ok(s.nav==='settings>setFood'&&s.lit==='p_food',JSON.stringify(s))});
    await t(at+' 3: nothing slides: the list stands still and only the page changes',async()=>ok(!swapSlid,'the page slid in'));
    await p.click('#view>.dkld-l .k-back,#pinhost .k-back');
    const leaveSlid=await slid();await p.waitForTimeout(500);await p.emulateMedia({reducedMotion:'reduce'});
    await t(at+' 3: leaving the place still slides, as on the phone (the check can see a slide)',async()=>ok(leaveSlid,'no slide seen'));
    await p.evaluate(()=>go('settings'));await p.waitForTimeout(300);await p.click('#p_train');await p.waitForTimeout(300);await p.click('#view>.dkld-l #p_food');await p.waitForTimeout(400);
    await p.click('#view>.dkld-l .k-back,#pinhost .k-back');await p.waitForTimeout(400);
    await t(at+' 3: the one Back leaves Settings, as on the phone',async()=>{const s=await S();ok(s.nav===''&&!s.ld,JSON.stringify(s))});
    await p.evaluate(()=>go('settings'));await p.waitForTimeout(300);
    await p.click('#p_train');await p.waitForTimeout(300);await p.click('#view>.dkld-l #p_food');await p.waitForTimeout(300);
    await p.goBack().catch(()=>{});await p.waitForTimeout(500);
    await t(at+' 3: the browser\'s back the same',async()=>{const s=await S();ok(s.nav==='settings',JSON.stringify(s))});
    await p.evaluate(()=>{go('setTrain');go('setEff')});await p.waitForTimeout(400);
    await t(at+' 4: a section of a section keeps its section lit',async()=>{const s=await S();ok(s.nav==='settings>setTrain>setEff'&&s.lit==='p_train'&&s.detBack===1,JSON.stringify(s))});
    await p.setViewportSize({width:1000,height:900});await p.waitForTimeout(400);
    await t(at+' 5: narrowed to 1000 the phone\'s page, one screen',async()=>{const s=await S();ok(!s.ld&&!s.list&&s.nav==='settings>setTrain>setEff'&&
      await p.evaluate(()=>document.querySelectorAll('#view .k-screen').length===1),JSON.stringify(s))});
    await p.setViewportSize({width:1440,height:900});await p.waitForTimeout(400);
    await t(at+' 5: widened, the list comes back',async()=>{const s=await S();ok(s.ld&&s.own&&s.lit==='p_train',JSON.stringify(s))});
    await p.setViewportSize({width:390,height:844});await p.evaluate(()=>{NAV=[];go('settings');go('setFood')});await p.waitForTimeout(400);
    await t(at+' 6: at 390 nothing of it',async()=>{const s=await S();ok(!s.ld&&!s.list,JSON.stringify(s))});
    /* Activities: the same, the log on the left and one activity's page on the right. */
    await p.setViewportSize({width:1440,height:900});
    await p.evaluate(js=>{NAV=[];TAB='prog';(0,eval)(js);render()},require_acts);await p.waitForTimeout(400);
    await t(at+' activities: the log is the list, the right asks to choose',async()=>{const s=await S();ok(s.ld&&!s.own&&s.pick,JSON.stringify(s))});
    await p.click('#view .actrow');await p.waitForTimeout(400);
    await t(at+' activities: one opens on the right, its row lit',async()=>{const s=await S();ok(/^acts>act$/.test(s.nav)&&s.own&&s.lit!==undefined&&
      await p.evaluate(()=>document.querySelectorAll('#view>.dkld-l .actrow.dkld-on').length===1),JSON.stringify(s))});
    await p.click('#view>.dkld-l .actrow:nth-child(2)');await p.waitForTimeout(400);
    await t(at+' activities: another opens in the same place, its row lit',async()=>{const s=await S();ok(s.nav==='acts>act'&&
      await p.evaluate(()=>{const r=document.querySelector('#view>.dkld-l .actrow.dkld-on');return!!r&&r===document.querySelectorAll('#view>.dkld-l .actrow')[1]}),JSON.stringify(s))});
    /* Recipes: the Food tab's catalogue, a recipe on the right. */
    await p.evaluate(()=>{ST.settings.newDesign=true;viewSet('food.scope','recipes');NAV=[];TAB='food';render()});await p.waitForTimeout(400);
    await t(at+' recipes: the catalogue is the list, cards side by side, the right asks to choose',async()=>{const s=await S();ok(s.ld&&!s.own&&s.pick&&
      await p.evaluate(()=>{const c=[...document.querySelectorAll('#view>.dkld-l .rcp-strip')][0];return!!c&&getComputedStyle(c).display==='grid'&&
        c.children[0].getBoundingClientRect().top===c.children[1].getBoundingClientRect().top&&c.scrollWidth<=c.clientWidth}),JSON.stringify(s))});
    const card=n=>p.evaluate(n=>{const c=document.querySelectorAll('#view .rcp-card[onclick^="rcpOpen"]')[n];if(c)c.click()},n);
    const litId=()=>p.evaluate(()=>{const r=document.querySelectorAll('#view>.dkld-l .rcp-card.dkld-on');return r.length===1?(r[0].getAttribute('onclick').match(/'([\w-]+)'/)||[])[1]:r.length})
    await card(0);await p.waitForTimeout(400);
    await t(at+' recipes: one opens on the right, its card lit',async()=>{const s=await S(), id=await p.evaluate(()=>NAV[0]&&NAV[0].params.id);
      ok(s.nav==='rcp'&&s.own&&s.detBack===1&&id&&await litId()===id,JSON.stringify(s)+' '+id)});
    await card(4);await p.waitForTimeout(400);
    await t(at+' recipes: another opens in the same place, its card lit',async()=>{const s=await S(), id=await p.evaluate(()=>NAV[0]&&NAV[0].params.id);
      ok(s.nav==='rcp'&&id&&await litId()===id,JSON.stringify(s)+' '+id)});
    await p.evaluate(()=>navBack());await p.waitForTimeout(400);
    await t(at+' recipes: Back returns to the catalogue in one step',async()=>{const s=await S();ok(s.nav===''&&s.ld&&s.pick,JSON.stringify(s))});
    await p.evaluate(()=>{viewSet('food.scope','log');render()});await p.waitForTimeout(300);
    await t(at+' recipes: the Diary is not laid out',async()=>{const s=await S();ok(!s.ld&&!s.list,JSON.stringify(s))});
    /* The bar: drag, hide the list, reload, hide the page. */
    await p.evaluate(()=>{TAB='me';NAV=[];render();go('settings');go('setTrain')});await p.waitForTimeout(400);
    const lw=()=>p.evaluate(()=>Math.round(document.querySelector('#view>.dkld-l').getBoundingClientRect().width));
    const w0=await lw(), g=await p.locator('#view>.dkld-sp .dkld-grip').boundingBox();
    await p.mouse.move(g.x+12,g.y+300);await p.mouse.down();await p.mouse.move(g.x+212,g.y+300,{steps:5});await p.mouse.up();await p.waitForTimeout(300);
    await t(at+' bar: dragged 200 px, the list is 200 px wider',async()=>{const w=await lw();ok(Math.abs(w-w0-200)<=2,w0+' → '+w)});
    await p.reload();await p.waitForTimeout(1500);
    await t(at+' bar: after a reload the width is kept',async()=>{const w=await lw();ok(Math.abs(w-w0-200)<=2&&await p.evaluate(()=>NAV.map(x=>x.screen).join('>'))==='settings>setTrain',w0+' → '+w)});
    const geo=()=>p.evaluate(()=>{const f=[...document.querySelectorAll('.dkld-fold')].filter(e=>e.getClientRects().length), r=f[0]&&f[0].getBoundingClientRect(),
      L=document.querySelector('#view>.dkld-l').getBoundingClientRect(), D=document.querySelector('#view>.dkld-d').getBoundingClientRect(),
      back=[...document.querySelectorAll('#view>.dkld-d .k-back')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').length,
      bar=[...document.querySelectorAll('#view>.dkld-sp button')].filter(e=>e.getClientRects().length).length;
      return{n:f.length,x:r?Math.round(r.left):-1,y:r?Math.round(r.top):-1,ll:Math.round(L.left),dl:Math.round(D.left),dr:Math.round(D.right),back,bar}});
    const g0=await geo();
    await t(at+' bar: one fold button in the list\'s corner, no Back on the page beside the list, no buttons on the bar',async()=>ok(g0.n===1&&g0.back===0&&g0.bar===0&&g0.x-g0.ll<=48,JSON.stringify(g0)));
    await p.click('#view>.dkld-l .hide-l,#pinhost .hide-l');await p.waitForTimeout(300);
    const g1=await geo();
    await t(at+' bar: folded, nothing jumps: the rail keeps the list\'s left edge, the fold button its place, the page grows to the left',async()=>
      ok(g1.n===1&&Math.abs(g1.ll-g0.ll)<=1&&Math.abs(g1.x-g0.x)<=8&&Math.abs(g1.y-g0.y)<=8&&g1.dl<g0.dl-100&&g1.dr>=g0.dr-1,JSON.stringify([g0,g1])));
    const vis=()=>p.evaluate(()=>{const f=q=>{const e=document.querySelector(q);return!!e&&e.getClientRects().length>0};return{l:f('#view>.dkld-l'),d:f('#view>.dkld-d'),dw:Math.round(document.querySelector('#view>.dkld-d').getBoundingClientRect().width),nav:NAV.map(x=>x.screen).join('>')}});
    const rail=()=>p.evaluate(()=>{const b=[...document.querySelectorAll('#view>.dkld-l .dkld-rb')].filter(e=>e.getClientRects().length);
      return{n:b.length,lit:b.filter(e=>e.classList.contains('dkld-on')).length,pics:b.filter(e=>e.querySelector('svg,img')).length,named:b.filter(e=>e.getAttribute('aria-label')).length,
        w:Math.round(document.querySelector('#view>.dkld-l').getBoundingClientRect().width),rows:[...document.querySelectorAll('#view>.dkld-l .k-row')].filter(e=>e.getClientRects().length).length}});
    await t(at+' bar: the list folds to a rail of its icons, never to nothing; the page stays',async()=>{const s=await vis(), r=await rail();
      ok(s.l&&s.d&&s.dw>300&&s.nav==='settings>setTrain'&&r.n>=8&&r.pics===r.n&&r.named===r.n&&r.lit===1&&r.rows===0&&r.w>=56&&r.w<=80,JSON.stringify([s,r]))});
    await p.reload();await p.waitForTimeout(1500);
    await t(at+' bar: after a reload the list is still a rail',async()=>{const r=await rail();ok(r.n>=8&&r.rows===0,JSON.stringify(r))});
    await p.evaluate(()=>{const rows=[...document.querySelectorAll('#view>.dkld-l .k-row[id^="p_"]')].filter(r=>r.querySelector('.k-pic')), i=rows.findIndex(r=>r.id==='p_food');
      const b=document.querySelectorAll('#view>.dkld-l .dkld-rb')[i];b&&b.click()});await p.waitForTimeout(300);
    await t(at+' bar: a rail icon opens its section in the same place',async()=>{const s=await vis(), r=await rail();ok(s.nav==='settings>setFood'&&r.lit===1,JSON.stringify([s,r]))});
    await p.click('#view>.dkld-l .show-l');await p.waitForTimeout(300);
    await t(at+' bar: brought back at the width it had',async()=>{const w=await lw();ok(Math.abs(w-w0-200)<=2,String(w))});
    await p.evaluate(()=>{viewSet('desk.ld.settings.w',0);viewSet('desk.ld.settings.s','both');render()});await p.waitForTimeout(300);
    /* Folding by the bar: dragged towards the rail the list follows the pointer past its narrowest, and settles. */
    const gb=async()=>p.evaluate(()=>{const r=document.querySelector('#view>.dkld-sp .dkld-grip').getBoundingClientRect();return{x:r.left+12,y:r.top+300}});
    let gg=await gb();
    await p.mouse.move(gg.x,gg.y);await p.mouse.down();await p.mouse.move(gg.x-200,gg.y,{steps:8});
    const mid=await lw();
    await p.mouse.move(gg.x-260,gg.y,{steps:3});await p.mouse.up();await p.waitForTimeout(500);
    await t(at+' bar: dragged to the left the list follows past its narrowest, then folds to the rail',async()=>{const r=await rail();ok(mid<200&&mid>64&&r.n>=8&&r.rows===0&&r.w<=80,mid+' '+JSON.stringify(r))});
    gg=await gb();
    await p.mouse.move(gg.x,gg.y);await p.mouse.down();await p.mouse.move(gg.x+100,gg.y,{steps:8});await p.mouse.up();await p.waitForTimeout(500);
    await t(at+' bar: dragged out of the rail past half way, the list comes back',async()=>{const r=await rail();ok(r.n===0&&r.rows>=8&&r.w>=200,JSON.stringify(r))});
    gg=await gb();
    await p.mouse.move(gg.x,gg.y);await p.mouse.down();await p.mouse.move(gg.x-60,gg.y,{steps:8});await p.mouse.up();await p.waitForTimeout(500);
    await t(at+' bar: let go above half way, it settles back at the narrowest list',async()=>{const w=await lw(), r=await rail();ok(r.n===0&&Math.abs(w-240)<=2,w+' '+JSON.stringify(r))});
    await p.evaluate(()=>{viewSet('desk.ld.settings.w',0);viewSet('desk.ld.settings.s','both')});
    /* Chats: the list beside the open one. */
    await p.evaluate(()=>{window.signedIn=()=>true;window.api=async()=>{throw new Error('offline')};window.pulse=function(){};crewSet('chats');
      CREWDATA.chats={threads:[{handle:'olena',name:'Olena',last_body:'7?',last_at:new Date().toISOString(),unread:0},{handle:'taras_k',name:'Taras',last_body:'ok',last_at:new Date().toISOString(),unread:0}]};
      CHAT={handle:'olena',data:{with:{name:'Olena',handle:'olena'},messages:[{id:'1',mine:false,body:'7?',at:new Date().toISOString()}]}};
      TAB='me';NAV=[{screen:'crew',params:{}},{screen:'chat',params:{}}];render()});await p.waitForTimeout(400);
    await t(at+' chats: the list on the left, its chat lit, the conversation beside it with the side bar',async()=>{const s=await S();ok(s.ld&&s.own&&
      await p.evaluate(()=>{const r=document.querySelector('#view>.dkld-l .cl-thrd.dkld-on'), c=document.querySelector('#view>.dkld-d .chatv'), tb=document.querySelector('nav.tabbar');
        return!!r&&/olena/.test(r.getAttribute('onclick'))&&!!c&&c.getBoundingClientRect().left>document.querySelector('#view>.dkld-l').getBoundingClientRect().right&&tb.getClientRects().length>0&&
          !/[\u0001\u0002]/.test(document.querySelector('#view>.dkld-l').textContent)}),JSON.stringify(s))});
    await t(at+' no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
