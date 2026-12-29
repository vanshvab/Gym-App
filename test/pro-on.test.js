/* OVERHUMAN — Pro is shown, and nobody loses anything (Ivan, 25 Dec: «Ну тоді включай, вмикай про»)

   With the settings of wrangler.toml, both deploys, and no payments connected: the row, the tester's card and the Pro
   screen are there, with no way to order; an account of the first 30 has its year, an older one its three months; when
   those months are over nothing is limited, because nothing can be bought.
     node test/pro-on.test.js */
const fs=require('fs'),path=require('path');
const W0=require('./worker-harness.js');
const {boot,SIGNBACK}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const TOML=fs.readFileSync(path.join(__dirname,'../wrangler.toml'),'utf8');
const vals=k=>[...TOML.matchAll(new RegExp('^'+k+'\\s*=\\s*"([^"]*)"','gm'))].map(m=>m[1]);
const SHIPPED=Object.fromEntries(['PRO_LAUNCH','PRO_SPLIT','PRO_LATER','PRO_YEARLY','STRIPE_PRICE_MONTH','STRIPE_PRICE_YEAR'].map(k=>[k,vals(k)[0]]));
const DAY=864e5, LAUNCH=Date.parse('2026-12-25T00:00:00Z');
(async()=>{
  const B=await import(path.join(__dirname,'../worker/billing.js')), real=Date.now;
  const at=async(ms,f)=>{Date.now=()=>ms;try{return await f()}finally{Date.now=real}};
  const W=await at(LAUNCH,()=>W0.boot({env:Object.assign({AI_PROVIDERS:'claude'},SHIPPED)}));
  const ids=[];for(let i=1;i<=31;i++){const u=W.user('u'+i);W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(LAUNCH-(100-i)*DAY,u.id);ids.push(u)}
  let later=null;
  const me=(u,ms)=>at(ms,async()=>(await W.call('GET','billing/me',undefined,u)).data);
  await t('both deploys carry the same day, 25 December 2026, and what needs Pro is closed without it before the shop opens too',()=>{
    eq([vals('PRO_LAUNCH'),vals('PRO_SPLIT')],[['2026-12-25','2026-12-25'],['1','1']])});
  await t('Pro is shown and cannot be bought; the first 30 have a year, the next one three months',async()=>{
    const a=await me(ids[0],LAUNCH+DAY), b=await me(ids[30],LAUNCH+DAY);
    for(const m of [a,b])eq([m.shown,m.launched,m.shop,m.canBuy,m.enforced,m.pro],[true,true,false,false,true,true]);
    eq([a.source,new Date(a.until).toISOString().slice(0,10),b.source,new Date(b.until).toISOString().slice(0,10)],['tester','2027-12-25','early','2027-03-25']);
    eq((await at(LAUNCH+DAY,()=>W.call('POST','billing/checkout',{plan:'month',now:true,lang:'en'},ids[30]))).data.error,'billing.off')});
  await t('two years on, with the free months over and still no payments, what Pro holds is closed and nothing can be bought',async()=>{
    W.DB.db.prepare('UPDATE sessions SET expires_at = ?, created_at = ?').run(LAUNCH+800*DAY,LAUNCH+729*DAY);
    for(const u of [ids[0],ids[30]]){const m=await me(u,LAUNCH+730*DAY);
      eq([m.shown,m.canBuy,m.enforced,m.pro],[true,false,true,false]);later=m;
      eq(await at(LAUNCH+730*DAY,async()=>[await B.planRefuses(W.env,u,'explain'),await B.planRefuses(W.env,u,'voice'),await B.planRefuses(W.env,u,'meal'),await B.planRefuses(W.env,u,'import'),await B.integrationsFull(W.env,u.id,99)]),[true,true,true,false,false])}});
  const first={me:await me(ids[0],LAUNCH+DAY),plan:await at(LAUNCH+DAY,async()=>(await W.call('GET','billing/plan',undefined,null)).data)};
  const answer={};
  for(const lang of ['en','uk']){
    Object.assign(answer,first);
    const P=await boot({lang,seed:'lifter',clockRun:'2026-12-26T12:00:00+01:00',page:{viewport:{width:390,height:844},serviceWorkers:'block'},
      wire:p=>p.route('**/api/billing/**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(/plan$/.test(r.request().url())?answer.plan:answer.me)}))});
    if(!P){console.log('SKIP no browser');process.exit(0)}
    const pg=P.page; await pg.evaluate(s=>{(0,eval)(s)},SIGNBACK); await pg.evaluate(()=>proLoad());
    await t(lang+': More has the plan and the tester card, a tap opens the Pro screen, and there is nothing to order on it',async()=>{
      await pg.evaluate(()=>{TAB='me';NAV=[];render()});await pg.waitForTimeout(200);
      eq(await pg.evaluate(()=>[!!document.querySelector('#p_plan'),!!document.querySelector('#p_tester,.pro-tester')]),[true,true]);
      await pg.evaluate(()=>proOpen());await pg.waitForTimeout(300);
      const r=await pg.evaluate(()=>({s:NAV.map(x=>x.screen),x:document.querySelector('#view').innerText,order:document.querySelectorAll('#view [onclick*="proorder"],#view [onclick*="proBuy"],#view .k-btn.primary').length}));
      eq([r.s,r.order],[['pro'],0]);ok(lang==='uk'?/Купити Pro ще не можна/.test(r.x):/cannot be bought yet|can’t be bought yet|can’t buy Pro yet|not on sale/i.test(r.x),r.x.slice(-160))});
    await t(lang+': the page, told that the free months are over: the free plan holds, voice is closed, connections are not limited yet',async()=>{
      answer.me=later;await pg.evaluate(()=>proLoad(true));
      eq(await pg.evaluate(()=>[planRoom(),statsSince(),statsOpen(null),proLimit('integrations'),proShut('voice'),proShut('meal')].map((x,i)=>i===1?!!x:x)),[true,true,false,null,true,true])});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n0 passed, 1 failed');process.exit(1)});
