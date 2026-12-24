/* OVERHUMAN — the card that puts the app on the phone, and the iPhone's steps (ui/install-card.js; Ivan, 24 Dec: «Роби»).

   What would hurt a person: the card in the middle of a workout, in an app already installed, or again after it was closed;
   and on an iPhone, steps shown while something is still only in Safari, whose storage the Home Screen app does not see.
   The running app, the real Worker and the real schema.

     node test/install-card.test.js            SHOTS=<dir> also saves pictures */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(n,c,m)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(m===undefined?'':': '+JSON.stringify(m)))}};
const UA={
  iphone:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  iphoneChrome:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  android:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  mac:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'};
const signin=u=>`CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};CL().consent={sync:{granted:true,at:Date.now()},ai:{granted:false,at:Date.now()}};CL().age=true;`;
const offline={on:false};
const wire=W=>async page=>{await page.route('**/api/**',async route=>{
  if(offline.on)return route.abort('internetdisconnected');
  const q=route.request(),u=new URL(q.url()),init={method:q.method(),headers:q.headers()},body=q.postData();
  if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
  const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)),hdr={};
  res.headers.forEach((v,k)=>{hdr[k]=v});
  await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())})})};
/* A minute has passed since the page opened. */
const MIN=`if(!window.__pn){window.__pn=performance.now.bind(performance);performance.now=()=>window.__pn()+60000}`;
const SPORT=`TAB='train';NAV=[];render();`;
const OFFER=`(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.__asked=(window.__asked||0)+1};e.userChoice=Promise.resolve({outcome:window.__say||'accepted'});window.dispatchEvent(e);window.__held=e.defaultPrevented})();`;

(async()=>{
  const W=await H.boot({});let n=0;
  const open=async(ua,o={})=>{const u=W.user('lifter'+(++n),'Lifter');
    const p=await boot({lang:o.lang||'en',seed:o.seed||'lifter',state:signin(u)+(o.state||''),wire:wire(W),page:{userAgent:UA[ua],viewport:ua==='mac'?{width:1440,height:900}:{width:390,height:844},deviceScaleFactor:2,colorScheme:o.theme||'dark',hasTouch:ua!=='mac'}});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    p.u=u;p.run=c=>p.page.evaluate(x=>{return eval(x)},c);p.card=()=>p.page.$('#instcard').then(x=>!!x);
    p.title=()=>p.page.$eval('#scrim .sheetc h3',e=>e.textContent).catch(()=>null);return p};
  const shot=(p,f)=>process.env.SHOTS?p.page.evaluate(()=>{const c=document.querySelector('#instcard');if(c)c.scrollIntoView({block:'center'})}).then(()=>p.page.waitForTimeout(700)).then(()=>p.page.screenshot({path:process.env.SHOTS+'/'+f+'.png'})):0;
  const sheetAfter=async(p,js)=>{await p.run(js+';0');await p.page.waitForFunction(()=>document.querySelector('#scrim .sheetc h3'),null,{timeout:15000}).catch(()=>{});return p.title()};

  const A=async()=>{                                 // when it is drawn
    const p=await open('iphone');
    await p.run(SPORT);ok('not in the first minute',!await p.card());
    await p.run(MIN+SPORT);ok('an iPhone in Safari after a minute: the card',await p.card());
    ok('it stands above the weeks, below the next workout',await p.run(`(()=>{const c=$('#instcard'),w=$('.weeks');return !!(c.compareDocumentPosition(w)&4)})()`));
    await shot(p,'card-iphone');
    await p.run(`startDay(ST.mesos.find(m=>m.active).id,0,mesoWeek(ST.mesos.find(m=>m.active)));0`);
    await p.run(SPORT);ok('not while a workout runs',await p.run('!!ST.draft')&&!await p.card());
    ok('steps are not shown during a workout either',await sheetAfter(p,'pushHomeSheet()')==='Finish the workout first',await p.title());
    await p.run('closeSheet();ST.draft=null;save();'+SPORT);ok('back after it',await p.card());
    await p.run('const s=ST.sessions;ST.sessions=s.slice(0,2);'+SPORT+'window.__two=!!$("#instcard");ST.sessions=s.map(x=>Object.assign({},x,{src:"Hevy"}));'+SPORT+'window.__imp=!!$("#instcard");ST.sessions=s;'+SPORT);
    ok('not after two workouts, and an imported history does not count',await p.run('!window.__two&&!window.__imp')&&await p.card());
    await p.page.click('#instcard .iconbtn');ok('closed: gone, and the answer is a value',!await p.card()&&await p.run('ST.settings.inst')==='no');
    await p.run('syncNow(false)');await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(500);
    await p.run(MIN+SPORT);ok('and does not come back after a reload',!await p.card());
    const q=await boot({lang:'en',seed:'none',state:signin(p.u),wire:wire(W),page:{userAgent:UA.iphone}});
    await q.page.evaluate(()=>syncNow(true));ok('nor on the person\'s other phone',await q.page.evaluate(()=>ST.settings.inst)==='no',await q.page.evaluate(()=>ST.settings.inst));
    ok('no errors',p.clean()&&q.clean(),p.errors.concat(q.errors));await q.close();await p.close()};

  const B=async()=>{                                 // who is never asked
    for(const ua of ['iphoneChrome','mac','android']){const p=await open(ua);
      if(ua==='mac')await p.run(OFFER);
      await p.run(MIN+SPORT);ok('no card: '+(ua==='android'?'Android with no offer from the browser':ua),!await p.card());
      if(ua==='mac')ok('a computer keeps the browser\'s own offer',await p.run('window.__held')===false);
      await p.close()}
    /* both are set before our first script, as the Home Screen, an installed app and the phone apps do */
    for(const [n,ua,state] of [['navigator.standalone: the Home Screen and the phone apps','iphone',`Object.defineProperty(navigator,'standalone',{value:true});`],
      ['display-mode standalone: installed from Chrome','android',`{const m=window.matchMedia.bind(window);window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:true,media:q,addEventListener(){},addListener(){}}:m(q)}`]]){
      const p=await open(ua,{state});if(ua==='android')await p.run(OFFER);
      await p.run(MIN+SPORT);ok('no card with '+n,await p.run('standalone()')&&!await p.card());await p.close()}
    const p=await open('android');await p.run(OFFER+MIN+SPORT);const had=await p.card();
    await p.run(`window.dispatchEvent(new Event('appinstalled'))`);await p.run(SPORT);
    ok('installed from the browser\'s own menu: the card goes',had&&!await p.card()&&await p.run('ST.settings.inst')==='yes');await p.close()};

  const C=async()=>{                                 // Android
    const p=await open('android',{lang:'uk'});await p.run(OFFER+MIN+SPORT);ok('Android with the browser\'s offer: the card',await p.card());await shot(p,'card-android');
    await p.page.click('#instgo');await p.page.waitForTimeout(300);
    ok('Install opens the phone\'s own question once, and yes is kept',await p.run('window.__asked===1&&ST.settings.inst')==='yes'&&!await p.card());await p.close();
    const q=await open('android');await q.run('window.__say="dismissed";'+OFFER+MIN+SPORT);await q.page.click('#instgo');await q.page.waitForTimeout(300);
    await q.run(OFFER+SPORT);ok('no in the phone\'s question is a no',await q.run('ST.settings.inst')==='no'&&!await q.card());await q.close()};

  const D=async()=>{                                 // the iPhone: nothing is left behind unsaid
    const p=await open('iphone',{lang:'uk'});await p.run('syncNow(true)');await p.run(MIN+SPORT);
    offlineFor(p,true);
    await p.run(`ST.profile.name='Marta';save();0`);
    await p.page.click('#instgo');await p.page.waitForFunction(()=>document.querySelector('#scrim .sheetc h3'),null,{timeout:20000}).catch(()=>{});
    ok('something not sent and no connection: no steps, said so',await p.run('t("inst.waitT")')===await p.title()&&!await p.page.$('#scrim .hsteps'),await p.title());await shot(p,'sheet-wait');
    offlineFor(p,false);
    await p.page.click('#scrim .k-btn');await p.page.waitForSelector('#scrim .hsteps',{timeout:20000}).catch(()=>{});
    ok('connected again: it is sent first, then the steps',!!await p.page.$('#scrim .hsteps')&&await p.run('syncSettled()'));
    ok('it says the sign-in comes again',(await p.page.$eval('#scrim .sheetc',e=>e.textContent)).includes('Увійти треба ще раз'));
    ok('nothing stays: no list of what stays',!await p.page.$('#inststay'));await shot(p,'sheet-clean');
    /* photos, a cycle and a gym's place are only on the phone */
    await p.run('closeSheet()');
    await p.run(`(async()=>{const c=document.createElement('canvas');c.width=c.height=8;c.getContext('2d').fillRect(0,0,8,8);const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));
      await photoPut('bp-2026-12-07-front',b);await photoPut('bp-2026-12-07-side',b);await photoPut('ava-someone',b);await photoTx('readwrite',s=>s.put(b,'@other/bp-2026-01-01-front'));
      addPeriod(addDays(today(),-10));navigator.canShare=()=>true;navigator.share=async d=>{window.__files=d.files.map(f=>f.name+' '+f.type)}})()`);
    await p.run('instSteps()');await p.page.waitForSelector('#inststay',{timeout:15000}).catch(()=>{});
    ok('photos and the cycle are named; a friend\'s avatar and another account\'s photo are not counted',await p.page.$$eval('#inststay .k-row',r=>r.map(x=>x.querySelector('.k-label').textContent+'|'+((x.querySelector('.k-value')||{}).textContent||''))).then(r=>r.join())==='Фото|2,Цикл і самопочуття|',await p.page.$$eval('#inststay .k-row',r=>r.map(x=>x.textContent)).catch(()=>0));
    await shot(p,'sheet-stay');
    await p.page.click('#instsave');ok('the photos go to the phone\'s own share sheet',JSON.stringify(await p.run('window.__files'))===JSON.stringify(['overhuman-bp-2026-12-07-front.jpg image/jpeg','overhuman-bp-2026-12-07-side.jpg image/jpeg']),await p.run('window.__files'));
    await p.page.click('#inststay button.k-row');ok('the cycle\'s row opens the consent\'s own question, unanswered',!!await p.page.$('#scrim [data-consent="cycle"]')&&await p.run('!consentOk("cycle")'));
    ok('no errors',p.clean(),p.errors);await p.close();
    const q=await open('iphone',{state:'CL().consent={sync:{granted:false,at:Date.now()},ai:{granted:false,at:Date.now()}};'});
    ok('no copy in the account: no steps, the reason',await sheetAfter(q,'instSteps()')==='First keep a copy in your account'&&!await q.page.$('#scrim .hsteps'),await q.title());await shot(q,'sheet-only');
    await q.page.click('#scrim .k-btn');ok('its button opens the consent\'s own question',!!await q.page.$('#scrim [data-consent="sync"]')&&await q.run('!consentOk("sync")'));await q.close()};
  function offlineFor(p,v){offline.on=v}

  await Promise.all([A(),B(),C()]);await D();       // D cuts the connection for everyone: alone
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
