/* OVERHUMAN — the tabs laid out for a computer (ui/desk-pages.js, the plans; ui/desktop.js, the moving)

   Ivan, 24 Dec, of the six pages: «система з пʼяти розкладок ЗАТВЕРДЖЕНА, телефон не змінюється», «Усе, що є на
   телефоні, лишається доступним і на ПК. Керування з клавіатури й видимий фокус», «На ПК без горизонтальної прокрутки».

   For every page with a plan, at 1280, 1440 and 1920, both themes and languages:
     nothing lost       every card and control the phone's drawing has is there, visible, once
     nothing cut        no sideways scroll of the page, no card overlaps another, no text runs out of its button
     steady             a redraw nobody asked for keeps the very nodes, the scroll and the focus
     back               narrowed under 1280 the screen's nodes stand in the order they were drawn in
   and what each page says for itself below.

     node test/desk-pages.test.js [page] */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m||'not ok')};
const t=async(n,f)=>{try{await f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+String(e&&e.message||e).split('\n')[0])}};
const FOOD="[['breakfast',480,'spinach-omelette'],['lunch',780,'chicken-rice-broccoli'],['snack',960,'yogurt-berries']].forEach(function(x,n){const r=RECIPES.find(q=>q.id===x[2]),m=recipeMacros(r),g=r.items.reduce((s,i)=>s+i[1],0),k=100/g;ST.food.log.push({id:'pc'+n,date:today(),t:x[1],name:rcpName(r.id),g:g,per:{kcal:m.kcal*k,p:m.p*k,c:m.c*k,f:m.f*k},nut:{}})});";
/* page: how it is opened, and the place its first card must stand in */
const PAGES={food:{go:"NAV=[];TAB='food';viewSet('food.scope','log')",has:'.dkm .dvhead'},
  health:{go:"NAV=[];TAB='health'",has:'.s7>#hweight'},
  /* Bike, Run and Swim have a page of their own since 25 Dec (test/desk-sport.test.js); this is what its switch puts back */
  bike:{go:"DKS_ON=false;NAV=[];TAB='train';viewSet('sport.scope','bike')",has:'.dkg .calb'}};
const only=process.argv[2];

const open=async(o)=>{const P=await boot({lang:o.lang||'uk',seed:'lifter',clock:'2026-12-21T17:30:00',page:{viewport:{width:o.w,height:900},colorScheme:o.th||'dark',reducedMotion:'reduce'}});
  await P.page.evaluate(([th,f])=>{ST.settings.theme=th;applyTheme();(0,eval)('(function(){'+f+'})()');save()},[o.th||'dark',FOOD]);return P};
const go=async(P,js)=>{await P.page.evaluate(c=>{(0,eval)(c);render();scrollTo(0,0)},js);await P.page.waitForTimeout(250)};
/* What a person can press or read as a card, by what it does and says. */
const LIST=()=>{const key=e=>[e.tagName,e.id,e.getAttribute('onclick')||'',(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,60)].join('|');
  return[...document.querySelectorAll('#view button,#view a,#view input,#view .card,#view .sectitle')].filter(e=>!e.closest('.dkown')).map(e=>({k:key(e),v:e.getClientRects().length>0}))};

const jobs=[];
for(const [n,p] of Object.entries(PAGES).filter(x=>!only||x[0]===only)){
  for(const w of [1280,1440,1920])for(const [lang,th] of [['uk','dark'],['en','light']])jobs.push(async()=>{
    const P=await open({w,lang,th}), pg=P.page, at=n+' '+w+' '+lang+' '+th;
    await go(P,p.go);
    await t(at+': laid out by its plan',async()=>ok(await pg.evaluate(s=>document.body.classList.contains('dkp')&&!!document.querySelector(s)&&!document.querySelector('.dkcols'),p.has),'no plan'));
    await t(at+': nothing the narrow screen has is lost or doubled',async()=>{
      const wide=await pg.evaluate(LIST);await pg.setViewportSize({width:1100,height:900});await pg.waitForTimeout(200);
      const flat=await pg.evaluate(LIST), bare=await pg.evaluate(()=>document.querySelectorAll('.dkx,.dkown').length);
      await pg.setViewportSize({width:w,height:900});await pg.waitForTimeout(200);
      ok(!bare,bare+' places left at 1100');ok(flat.length>5,'premise: a page with controls');
      const s=a=>a.filter(x=>x.v).map(x=>x.k).sort(), A=s(wide), B=s(flat), lost=B.filter(x=>!A.includes(x));
      ok(!lost.length,'lost: '+lost.slice(0,4).join(' ; '));ok(A.length===B.length,A.length+' against '+B.length)});
    await t(at+': no sideways scroll, no card on another, no words out of their button',async()=>{
      const r=await pg.evaluate(()=>{const e=document.documentElement, bad=[];
        const box=[...document.querySelectorAll('.dkx')].filter(x=>!x.querySelector(':scope>.dkx')).map(x=>[...x.children]).map(c=>c.map(x=>[x,x.getBoundingClientRect()]).filter(x=>x[1].width&&x[1].height)).flat();
        for(let i=0;i<box.length;i++)for(let j=i+1;j<box.length;j++){const a=box[i][1],b=box[j][1];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.push('on each other: '+box[i][0].className+' / '+box[j][0].className)}
        document.querySelectorAll('.dkx button b,.dkx button small,.dkx button span').forEach(x=>{if(x.closest('.dashrow'))return;const b=x.closest('button').getBoundingClientRect(),q=x.getBoundingClientRect();if(q.width&&(q.right>b.right+1||x.scrollWidth>x.clientWidth+1&&getComputedStyle(x).display!=='inline'&&getComputedStyle(x).textOverflow!=='ellipsis'))bad.push('out: '+x.textContent.slice(0,30))});
        return{x:e.scrollWidth-e.clientWidth,bad:bad.slice(0,4)}});
      ok(r.x<=0&&!r.bad.length,JSON.stringify(r))});
    await t(at+': a redraw nobody asked for keeps the nodes, the scroll and the focus',async()=>{
      const r=await pg.evaluate(async()=>{const q=[...document.querySelectorAll('.dkx button:not(.dkown)')].filter(e=>e.getClientRects().length), b=q[Math.floor(q.length/2)];scrollTo(0,300);b.focus({preventScroll:true});
        const y=scrollY, cards=[...document.querySelectorAll('#view .card')];renderBg();const s=document.body.classList.contains('dkp')&&!!document.querySelector('.dkx');await new Promise(z=>setTimeout(z,150));
        return{y:scrollY-y,f:document.activeElement===b,same:cards.filter(c=>c.isConnected).length+'/'+cards.length,s,twice:document.querySelectorAll('.dkx .dkx .dkx').length}});
      ok(r.y===0&&r.f&&r.s&&!r.twice&&r.same.split('/')[0]===r.same.split('/')[1],JSON.stringify(r))});
    await t(at+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  });
}

/* Ivan's coordinator, 24 Dec: «на ПК головна кнопка на всю ширину завелика, зроби її звичайною, а календар дай на всю ширину». */
for(const sc of ['bike','run','swim'])if(!only||only==='bike')jobs.push(async()=>{
  const P=await open({w:1440}), pg=P.page;
  for(const full of [0,1]){
    await go(P,"DKS_ON=false;NAV=[];TAB='train';viewSet('sport.scope','"+sc+"');ST.cal={};"+(full?"calPut({date:today()},stwFromTpl('endurance','"+sc+"'))":''));
    await t(sc+(full?' with a plan today':' with nothing today')+': the main button is as wide as a button, the calendar as the page',async()=>{
      const r=await pg.evaluate(()=>{const w=e=>Math.round(e.getBoundingClientRect().width), b=document.querySelector('#sportplan .k-btn');return{b:w(b),h:Math.round(b.getBoundingClientRect().height),cal:w(document.querySelector('.calb')),page:w(document.querySelector('.k-segbar')),
        first:b.getBoundingClientRect().bottom<innerHeight,today:!!document.querySelector('.dkx .cal-head')}});
      ok(r.b>=160&&r.b<=320&&r.h>=44&&r.cal===r.page&&r.cal>1000&&r.first&&r.today===!!full,JSON.stringify(r))});
  }
  await P.close();
});

if(!only||only==='food')jobs.push(async()=>{
  const P=await open({w:1440}), pg=P.page, K=pg.keyboard;await go(P,PAGES.food.go);
  await t('food: "/" opens the search with the caret in it; typed into it, it is a letter',async()=>{
    await K.press('/');await pg.waitForTimeout(500);
    ok(await pg.evaluate(()=>!!document.querySelector('.srch')&&document.activeElement.tagName==='INPUT'),'no search');
    await K.type('a/b');ok(await pg.evaluate(()=>document.activeElement.value)==='a/b',await pg.evaluate(()=>document.activeElement.value));
    await K.press('Escape');await pg.waitForTimeout(300);ok(await pg.evaluate(()=>!document.querySelector('.srch')&&!!document.querySelector('.dkm .dvhead')),'Escape did not bring the diary back')});
  await t('food: ‹ › turn the day\'s cards, with a key press too, and a redraw keeps the card',async()=>{
    const x=()=>pg.evaluate(()=>{const s=document.getElementById('dashrow');return Math.round(s.scrollLeft/s.clientWidth)});ok(await x()===0,'premise');
    await pg.focus('.dash .dkown:last-child');await K.press('Enter');await pg.waitForTimeout(300);ok(await x()===1,'at '+await x());
    await pg.evaluate(()=>renderBg());await pg.waitForTimeout(200);ok(await x()===1,'after a redraw at '+await x());
    await pg.click('.dash .dkown');await pg.waitForTimeout(300);ok(await x()===0,'back at '+await x())});
  await t('food: every quick drink of the caffeine card is whole inside it, with no strip to scroll',async()=>{
    const r=await pg.evaluate(()=>{const c=document.getElementById('cafcard').getBoundingClientRect(),q=[...document.querySelectorAll('.cafq')];return{n:q.length,out:q.filter(e=>e.getBoundingClientRect().right>c.right-8).length,x:document.querySelector('.cafbtns').scrollWidth-document.querySelector('.cafbtns').clientWidth}});
    ok(r.n>=2&&!r.out&&r.x<=0,JSON.stringify(r))});
  await t('food: picking an entry keeps the layout, its bar stands on the bottom',async()=>{
    await pg.evaluate(()=>document.querySelector('.tlopen').click());await pg.waitForTimeout(250);
    ok(await pg.evaluate(()=>document.body.classList.contains('dkp')&&!!document.querySelector('.fselroom>.dkw')),'the page lost its places');
    const b=await pg.evaluate(()=>{const b=document.getElementById('fselbar').getBoundingClientRect(),v=document.getElementById('view').getBoundingClientRect();return[b.bottom,(b.left+b.right)/2-(v.left+v.right)/2,b.left]});ok(b[0]<=900&&b[0]>820&&Math.abs(b[1])<=1&&b[2]>=232,'the bar at '+b);
    await pg.evaluate(()=>{FSEL={};render()})});
  await t('food: the edit mode opens and closes',async()=>{
    await pg.evaluate(()=>cedStart('food'));await pg.waitForTimeout(200);ok(await pg.evaluate(()=>!document.querySelector('.dkw')&&!!document.querySelector('.ced-done')),'edit mode');
    await pg.evaluate(()=>cedDone());await pg.waitForTimeout(200);ok(await pg.evaluate(()=>!!document.querySelector('.dkw')),'not back')});
  await t('food: no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
  await P.close();
});

(async()=>{
  const q=jobs.slice();await Promise.all([0,1,2,3].map(async()=>{while(q.length){const j=q.shift();try{await j()}catch(e){fail++;console.log('  FAIL '+e.message)}}}));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
