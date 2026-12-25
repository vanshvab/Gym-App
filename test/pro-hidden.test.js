/* OVERHUMAN — with no launch date nothing of Pro is seen: the switch that hides it still works. Pro is shown again since
   25 Dec (Ivan: «Ну тоді включай, вмикай про»; test/pro-on.test.js); it was hidden on 24 Dec (Ivan: «Pro ХОВАЄМО й відкладаємо, нічого не видаляємо … інакше
   1 січня запуск стане сам за датою»; «з годинником на 2 січня 2027 лімітів немає, Pro ніде не видно»)

   The settings are the ones in wrangler.toml with the date taken out; the clock, the server's and the page's, stands at 2 January
   2027. Held: no limit of the free plan holds; the word Pro, a price, a plan row, a label, a card or a "Soon" about it is on
   no screen and no sheet, in both languages, nor on the public pages; a link to Pro opens the first tab; the phone shows
   nothing while the server has not answered; the first 30 keep their places and their year starts at a launch set later;
   the AI's own ceilings stand. The page is answered by the real Worker.

     node test/pro-hidden.test.js
*/
const fs=require('fs'),path=require('path');
const W0=require('./worker-harness.js');
const {boot,SIGNBACK}=require('./probe.js');
const SW=require('./sweep.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const NOW='2027-01-02T12:00:00+01:00', T0=Date.parse(NOW), DAY=864e5;
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'), TOML=read('wrangler.toml');
const vals=k=>[...TOML.matchAll(new RegExp('^'+k+'\\s*=\\s*"([^"]*)"','gm'))].map(m=>m[1]);
const SHIPPED=Object.fromEntries(['PRO_LAUNCH','PRO_SPLIT','PRO_LATER','PRO_YEARLY','STRIPE_PRICE_MONTH','STRIPE_PRICE_YEAR','AI_DAY_USD_MAX','AI_NEW_DAYS'].map(k=>[k,k==='PRO_LAUNCH'?'':vals(k)[0]]));
/* "Hevy Pro" is another company's plan, "Like A Pro" a video's name, "Pro Max" a phone. */
const BAD={pro:/(?<!Hevy |Like A )\bPro\b(?! Max)/, price:/\d[\d\s.,]*(kr|кр)(?![a-zа-яіїєґ])|\bNOK\b/i, stripe:/stripe/i, subscription:/\bsubscription\b|підписк[аиу]\b.*(оплат|скасу)/i};
const PRO_EL='#p_plan,#p_tester,.k-pro,.pro,.pro-mark,.pro-tester,.pro-plate,[onclick*="proOpen"],[onclick*="proTap"],[onclick*="proFrom"]';
/* The owner's Admin keeps its list of what Pro holds; the partner programme is off (PARTNER_ON); the last two are the Pro screens, which here open the first tab. */
const SKIP=/partner|ambassador|admin|adm-/i;
(async()=>{
  const B=await import(path.join(__dirname,'../worker/billing.js'));
  const real=Date.now; Date.now=()=>T0;
  const log={ai:0};
  const net=async u=>{if(/api\.anthropic\.com/.test(String(u))){log.ai++;return new Response(JSON.stringify({id:'m',type:'message',role:'assistant',model:'claude-haiku-5-5',content:[{type:'text',text:'Keep going.'}],stop_reason:'end_turn',stop_sequence:null,usage:{input_tokens:300,output_tokens:50}}),{status:200,headers:{'content-type':'application/json'}})}throw new Error('unexpected host '+u)};
  const stand=over=>W0.boot({net,env:Object.assign({AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude'},SHIPPED,over)});
  const born=(W,u,at)=>W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(at,u.id);
  const explain=(W,u,code)=>W.call('POST','ai/explain',{brief:{code,title:'Volume',line:'Within range'},lang:'en'},u);

  await t('both deploys carry one launch date, and nothing keeps a value typed into the Cloudflare dashboard over the file',()=>{
    eq([vals('PRO_LAUNCH').length,new Set(vals('PRO_LAUNCH')).size],[2,1]);ok(!/^\s*keep_vars/m.test(TOML),'keep_vars');
    for(const f of fs.readdirSync(path.join(__dirname,'../.github/workflows')))ok(!/keep-vars/.test(read('.github/workflows/'+f)),f)});
  await t('2 January 2027, an old account and a new one: everything open, no limit, nothing sold, and the page is told to show nothing',async()=>{
    const W=await stand(), a=W.user('anna'), b=W.user('ben'); born(W,a,T0-400*DAY); born(W,b,T0-DAY);
    for(const u of [a,b]){
      const m=(await W.call('GET','billing/me',undefined,u)).data;
      eq([m.shown,m.launched,m.enforced,m.canBuy,m.shop,m.until],[false,false,false,false,false,null]);
      eq([m.features.programmes,m.features.statsMonths,m.features.integrations,Object.values(m.features.open).every(Boolean)],[null,null,null,true]);
      eq([await B.planRefuses(W.env,u,'explain'),await B.integrationsFull(W.env,u.id,99)],[false,false]);
      eq((await explain(W,u,'x-'+u.id)).status,200);
      eq((await W.call('POST','billing/checkout',{plan:'month',now:true,lang:'en'},u)).data.error,'billing.off')}
    eq((await W.call('GET','billing/plan',undefined,null)).data.shown,false)});
  await t('a date that is unreadable shows nothing either; one ahead or behind does',async()=>{
    for(const [v,want] of [['soon',false],['2027-13-45',false],['2027-06-01',true],['2026-12-01',true]])eq(B.proShown({PRO_LAUNCH:v}),want,v)});
  await t('the first 30 keep their places with no launch, and at a launch on 1 June 2027 their year runs to 1 June 2028',async()=>{
    const W=await stand(), ids=[]; for(let i=1;i<=31;i++){const u=W.user('u'+i);born(W,u,T0-(100-i)*DAY);ids.push(u)}
    const e=(u,at)=>B.entitlement(W.env,u.id,at);
    eq([(await e(ids[0],T0)).seat,(await e(ids[29],T0)).seat,(await e(ids[30],T0)).seat],[{n:1,of:30},{n:30,of:30},null]);
    W.env.PRO_LAUNCH='2027-06-01'; const at=Date.parse('2027-06-02T00:00:00Z');
    for(const u of [ids[0],ids[29]]){const x=await e(u,at);eq([x.source,new Date(x.until).toISOString().slice(0,10)],['tester','2028-06-01'])}
    eq((await e(ids[30],at)).source,'early')});
  await t('the money stop still stops: with the day\'s ceiling spent the AI is refused and Claude is not asked',async()=>{
    const W=await stand(), a=W.user('anna'); born(W,a,T0-400*DAY);
    eq((await explain(W,a,'one')).status,200); const n=log.ai;
    W.DB.db.prepare("INSERT INTO ai_calls (id,user_id,kind,created_at,provider,model,tok_in,tok_out,usd,tier,fresh) VALUES ('big','someone','import',?,'claude','x',0,0,?,'',0)").run(T0-1000,+SHIPPED.AI_DAY_USD_MAX);
    const r=await explain(W,a,'two'); eq([r.data.limit||r.data.reason,log.ai],['breaker',n],JSON.stringify(r.data))});

  /* ---------- the page ---------- */
  const W=await stand(), me=W.user('marta'); born(W,me,T0-30*DAY);        // one of the first 30: the card would be hers
  const answer={me:(await W.call('GET','billing/me',undefined,me)).data,plan:(await W.call('GET','billing/plan',undefined,null)).data};
  Date.now=real;
  const look=(EL)=>{
    const out=[];
    document.querySelectorAll('body *').forEach(e=>{
      if(/^(SCRIPT|STYLE)$/.test(e.tagName))return;
      e.childNodes.forEach(n=>{if(n.nodeType===3&&n.nodeValue.trim())out.push(n.nodeValue.trim())});
      ['aria-label','placeholder','title','alt'].forEach(a=>{const v=e.getAttribute(a);if(v)out.push(v)})});
    const el=document.querySelector(EL);
    return{x:out,el:el?el.outerHTML.slice(0,120):'',open:!!document.querySelector('#scrim')}};
  for(const lang of ['en','uk']){
    let P, silent=false; const N=lang+': ';
    try{P=await boot({lang,seed:'lifter',clockRun:NOW,page:{viewport:{width:390,height:844},serviceWorkers:'block',timezoneId:'Europe/Oslo'},
      wire:p=>p.route('**/api/billing/**',r=>silent?r.abort():r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(/plan$/.test(r.request().url())?answer.plan:answer.me)}))})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, BASE=pg.url().split('?')[0], run=js=>pg.evaluate(js=>{(0,eval)(js)},js), at=()=>pg.evaluate(()=>[TAB,NAV.map(x=>x.screen)]);
    const RESET='if(SHEET)closeSheet();ST.draft=null;ST.planDraft=null;'+SIGNBACK+'ST.settings.lang="'+lang+'";';
    await run(RESET+'render()'); await pg.evaluate(()=>proLoad());
    const bad=[], lost=[]; let n=0, sheets=0;
    const see=async(what,sheet)=>{const r=await pg.evaluate(look,PRO_EL);if(sheet&&!r.open)return false;n++;
      if(r.el)bad.push(what+' [drawn] '+r.el);for(const k in BAD)for(const x of r.x)if(BAD[k].test(x))bad.push(what+' ['+k+'] '+x.slice(0,110));return true};
    for(const [name,js] of SW.SCREENS.concat(SW.LANG_SCREENS))if(!SKIP.test(name)){
      try{await run('if(SHEET)closeSheet();'+js.replace(/PROON=true;/,'')+';ST.planDraft=null;render()');await pg.waitForTimeout(40);await see('screen '+name)}catch(e){lost.push(name+': '+e.message.split('\n')[0])}}
    for(const [name,js] of SW.SHEETS.map(s=>[s[0],s[1]+'('+(s[2]||'')+')']).concat(SW.LANG_SHEETS))if(!SKIP.test(name)){
      try{await run(RESET+"TAB='me';NAV=[];render();"+js);await pg.waitForTimeout(60);if(await see('sheet '+name,true))sheets++}catch(e){/* a sheet that needs its state: the sweeps list those */}}
    await run(RESET+"NAV=[];render()");
    for(const [w,js] of Object.entries({More:"TAB='me'",Connections:"TAB='me';NAV=[{screen:'connect',params:{}}]",Claude:"TAB='me';NAV=[{screen:'claude',params:{}}]",'Bring a friend':"TAB='me';NAV=[{screen:'bring',params:{}}]",
      Settings:"TAB='me';NAV=[{screen:'settings',params:{}}]",'a long statistic':"TAB='prog';NAV=[{screen:'stats',params:{}}]",Bike:"NAV=[];TAB='train';viewSet('sport.scope','bike')"})){await run('NAV=[];'+js+';render()');await pg.waitForTimeout(150);await see(w)}
    await t(N+n+' screens and sheets: no Pro, no price, no plan, no card of the first 30',async()=>ok(!bad.length,bad.length+'\n    '+[...new Set(bad)].slice(0,25).join('\n    ')));
    await t(N+'the walk was a walk: nearly every screen drew and most sheets opened',async()=>ok(lost.length<=3&&n>200&&sheets>40,JSON.stringify({n,sheets,lost})));
    await t(N+'nothing of the free plan holds on the page: programs, periods, services, AI',async()=>
      eq(await pg.evaluate(()=>[planRoom(),statsSince(),statsOpen(null),proLimit('integrations'),proMarked('explain'),proOwn()]),[true,null,true,null,false,false]));
    const first=await pg.evaluate(()=>TABS[0].id);
    await t(N+'every way to the Pro screens opens the first tab: a tap, the order, a stack kept from before, and a link',async()=>{
      for(const js of ["NAV=[];TAB='me';proOpen()","NAV=[];TAB='me';go('proorder')","TAB='prog';NAV=[{screen:'stats',params:{}},{screen:'pro',params:{}},{screen:'proorder',params:{}}];render()"]){await run(js);eq(await at(),[first,[]],js)}
      /* the place an earlier version kept on the phone, a minute old */
      await pg.evaluate(k=>{window.addEventListener('pagehide',()=>localStorage.setItem(k,JSON.stringify({v:2,tab:'me',nav:[{screen:'pro',params:{}}],ys:[0,0],logY:0,at:Date.now()})))},'overhuman.ui');
      await pg.reload({waitUntil:'load'});await pg.waitForFunction(()=>typeof proOpen==='function'&&!!document.querySelector('nav.tabbar'));await pg.waitForTimeout(1500);eq(await at(),[first,[]],'kept place');
      for(const q of ['?pro=back','?pro=done']){await pg.goto(BASE+q,{waitUntil:'load'});await pg.waitForFunction(()=>typeof proOpen==='function'&&!!document.querySelector('nav.tabbar'));await pg.waitForTimeout(2000);
        eq(await at(),[first,[]],q);eq(await pg.evaluate(()=>[location.search,document.querySelectorAll('.pro').length]),['',0],q)}});
    await t(N+'with no answer from the server, an offline start included: nothing of Pro either',async()=>{
      silent=true;await pg.goto(BASE,{waitUntil:'load'});await pg.waitForFunction(()=>typeof proOpen==='function'&&!!document.querySelector('nav.tabbar'));await pg.waitForTimeout(2000);
      await run("NAV=[];TAB='me';render()");await pg.waitForTimeout(300);const r=await pg.evaluate(look,PRO_EL);
      eq([r.el,r.x.filter(x=>BAD.pro.test(x)),await pg.evaluate(()=>[proShown(),proState()])],['',[],[false,null]]);
      await run('proOpen()');eq(await at(),[first,[]])});
    await t(N+'nothing the page keeps on the phone holds a launch or a plan',async()=>
      ok(!/"launched"|"shown"|"canBuy"|2027-01-01T00|PROON/.test(await pg.evaluate(()=>JSON.stringify(localStorage)))));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n0 passed, 1 failed');process.exit(1)});
