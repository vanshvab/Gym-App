/* OVERHUMAN — the size of the text: Standard, Larger, Largest (Ivan, 28 Dec: «Ну, окей, хай буде.»)

   Through the running app with a real reload. What is expected is worked out here: letters up to 17 px grow by the factor,
   a larger figure by as many px as 17 does, Standard is what the style sheet says, and the bar of tabs keeps its size.

     node test/text-size.test.js                                                                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+String(e.message).slice(0,600));fail++}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
/* Every word a screen shows with the size it is drawn at; the names on the training day's card and a macro's figure are fitted to their place (ui/day-card.js). */
const sizes=p=>p.evaluate(()=>[...document.querySelectorAll('#view *,nav.tabbar .tlbl')].filter(e=>!e.closest('svg')&&e.getClientRects().length&&!e.matches('.dc-name,.gy-at b,.mtile .num,.mtile .num *')&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))
  .map(e=>[!!e.closest('nav.tabbar,.logbar'),parseFloat(getComputedStyle(e).fontSize),e.className||e.tagName]));
const want=(n,f)=>n+Math.min(n,17)*(f-1);
const SCR={today:"TAB=TABS[0].id;NAV=[];render()",sport:"TAB=TABS[1].id;NAV=[];render()",food:"TAB='food';NAV=[];render()",settings:"TAB='me';NAV=[{screen:'setApp',params:{}}];render()"};
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844}},wire:pg=>pg.route('**/api/**',r=>r.abort())});const p=P.page;
  const go=async k=>{await p.evaluate(j=>{(0,eval)(j)},SCR[k]);await p.waitForTimeout(250)};
  /* The whole style sheet as text, and the same words drawn in the chosen size and then in Standard, with no redraw between. */
  const css=()=>p.evaluate(()=>[...document.styleSheets].map(s=>[...s.cssRules].map(r=>r.cssText).join('\n')).join('\n'));
  const pair=async v=>{const a=await sizes(p);await p.evaluate(()=>{ST.settings.textSize='';applyTextSize()});const b=await sizes(p);await p.evaluate(v=>{ST.settings.textSize=v;applyTextSize()},v);return[a,b]};
  const sheet=await css();
  await t('nobody who has not chosen sees a difference: Standard is on, nothing is set on the page',async()=>{
    is(await p.evaluate(()=>[textSize(),document.documentElement.dataset.text||'',document.documentElement.style.getPropertyValue('--ts')]),['','','']);
    await go('today');ok((await sizes(p)).length>20,'too few words read')});
  for(const [v,f,label] of [['l',1.12,'Більший'],['xl',1.25,'Найбільший']])await t(label+': every word grows as it should, on the tap and after a reload; the bar of tabs keeps its size',async()=>{
    await go('settings');await p.click('#view [onclick="setTextSize(\''+v+'\')"]');await p.waitForTimeout(250);
    for(const round of ['now','after a reload']){
      if(round!=='now'){await p.reload({waitUntil:'load'});await p.waitForTimeout(500)}
      for(const k in SCR){
        await go(k);const [now,std]=await pair(v);is(now.length,std.length,k+' words '+round);
        const bad=now.map((x,i)=>[x,std[i]]).filter(([a,b])=>Math.abs(a[1]-(a[0]?b[1]:want(b[1],f)))>.06).map(([a,b])=>k+' '+a[2]+' '+b[1]+'→'+a[1]);
        is(bad,[],round);
      }
    }
    is(await p.evaluate(()=>JSON.parse(localStorage.getItem('overhuman.v1')).settings.textSize),v);
  });
  await t('the largest: no tile of Today cuts its words',async()=>{
    await go('today');is(await p.evaluate(()=>[...document.querySelectorAll('.ht-tile :is(.ht-lb,.ht-sub)')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2).map(e=>e.textContent)),[]);
    ok(await p.evaluate(()=>document.querySelectorAll('.ht-tile').length>2))});
  await t('Standard again puts back exactly what was there',async()=>{
    await go('settings');await p.click('#view [onclick="setTextSize(\'\')"]');await p.waitForTimeout(200);
    ok((await css())===sheet,'the style sheet is not what it was');is(await p.evaluate(()=>document.documentElement.dataset.text||''),'')});
  await t('the choice is a tracked setting: the later answer of two devices stands, Standard included',async()=>{
    const r=await p.evaluate(()=>{setTextSize('xl');const a=syncStamps()['settings.textSize'];setTextSize('');return[!!a,syncStamps()['settings.textSize']>=a,ST.settings.textSize]});is(r,[true,true,''])});
  await t('no page errors',async()=>is(P.errors,[]));
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
