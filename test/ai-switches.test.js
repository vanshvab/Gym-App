/* AI in Settings: a switch beside every feature, and one question before everything goes off.

   Ivan, 23 Dec: «там ще мав би бути десь ai розділ та свічі на кожну фічу де він застосовується і загальний
   увімкнути і вимкнути всюди. після вимкнути усюди, роби застереження та рекомендації де варто лишити… і потім
   вимкнути усюди і лишити рекомендовані».

   Expected (from his words, not read off the code):
     - Settings itself has the AI row and it opens the AI screen;
     - each of the seven features has its own switch there; a tap on it flips that one alone, for good (a reload);
     - switching everything off asks first: nothing changes until an answer, and pulling the sheet away changes nothing;
     - «Turn off everywhere» withdraws the consent and keeps each feature's own answer;
     - «Keep the recommended three» leaves on exactly programs and files, a label, a supplement by name;
     - reading programs and the body-photo estimate have consents of their own that say what is sent: a switch in
       the list never gives them unread.
   Through the running app and the REAL Worker, with a real reload. If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
const SEVEN=['bodyfat','draft','explain','import','label','swap','weekly'];

async function run(lang){
  const W=await H.boot({net:async()=>{throw new Error('network unavailable in tests')}});
  const a=W.user('anna','Anna');
  const p=await boot({wire:pg=>wire(pg,W),lang,seed:'lifter',state:SIGNIN(a)+"ST.profile.born=1990;ST.profile.bday='1990-05-05';ST.profile.sex='m';ST.settings.bfAiOn=false;ST.settings.aiImport=null;"});
  if(!p)return null;
  const o={}, pg=p.page;pg.setDefaultTimeout(8000);pg.setDefaultNavigationTimeout(30000);const ev=s=>pg.evaluate(s);
  const row=(k,s)=>'#view .acc-ai[data-feat="'+k+'"] '+(s||'[role="switch"]');
  const on=()=>ev("[...document.querySelectorAll('#view .acc-ai [role=\"switch\"][aria-checked=\"true\"]')].map(e=>e.closest('.acc-ai').dataset.feat).sort()");
  const master=()=>ev("document.querySelector('#view .swrow[onclick^=\"accAiAllS\"]').getAttribute('aria-checked')");
  const asked=()=>ev("!!document.querySelector('#scrim #aioff')");
  const open=async()=>{await ev("closeSheet();NAV=[{screen:'settings'}];render()");await pg.click('#p_ai');await pg.waitForSelector(row('swap'))};
  const tap=s=>pg.click(s);
  await ev("consentLoad&&consentLoad()");await pg.waitForFunction("CL().consent&&CL().consent.ai&&CL().consent.ai.granted");

  await open();
  o.seven=await ev("[...document.querySelectorAll('#view .acc-ai')].map(e=>e.dataset.feat).sort()");
  o.start=await on();
  /* the knob stands at the right when on, at the left when off */
  o.knob=await ev("['swap','import'].map(k=>new DOMMatrix(getComputedStyle(document.querySelector('#view .acc-ai[data-feat=\"'+k+'\"] .sw'),'::after').transform).e>0)");
  await tap(row('swap'));o.flipped=await on();
  await tap(row('swap','.acc-aib'));o.detail=await ev("NAV[NAV.length-1].screen+' '+NAV[NAV.length-1].params.k");

  /* the two with a consent of their own */
  await open();await tap(row('import'));
  o.importAsks=await ev("!!document.querySelector('#scrim [onclick^=\"piConsentYes\"]')&&!aiImportOk()");
  await ev("closeSheet()");await open();await tap(row('bodyfat'));
  o.bodyOpens=await ev("NAV[NAV.length-1].screen+' '+NAV[NAV.length-1].params.k+' '+accBfOn()");

  /* everything off: asked, and nothing moves until answered */
  await open();await tap('#view .swrow[onclick^="accAiAllS"]');
  o.ask=[await asked(),await master(),await on()];
  await ev("closeSheet()");await pg.waitForTimeout(400);o.dismissed=[await master(),await on()];

  /* keep the recommended: import was never allowed, so its own question comes, then exactly two are on */
  await tap('#view .swrow[onclick^="accAiAllS"]');await tap('#scrim #aikeep');
  await pg.waitForSelector('#scrim [onclick^="piConsentYes"]');o.keptBefore=await on();
  await tap('#scrim [onclick^="piConsentYes"]');await pg.waitForTimeout(500);
  o.kept=[await master(),await on()];
  await ev("save()");await pg.reload({waitUntil:'load'});await pg.waitForFunction("typeof NAV!=='undefined'&&CL().consent&&CL().consent.ai");
  await open();o.keptReload=[await master(),await on()];

  /* off everywhere, and back */
  await tap('#view .swrow[onclick^="accAiAllS"]');await tap('#scrim #aioff');
  await pg.waitForFunction("aiAllOff()");await pg.waitForTimeout(400);
  o.off=[await master(),await on(),await ev("[...document.querySelectorAll('#view .acc-ai [role=\"switch\"]')].every(e=>e.disabled)")];
  o.account=W.DB.db.prepare("SELECT granted FROM consents WHERE kind='ai'").get().granted;
  await tap('#view .swrow[onclick^="accAiAllS"]');await pg.waitForFunction("!aiAllOff()");await pg.waitForTimeout(400);
  o.back=[await asked(),await master(),await on()];
  o.errors=p.errors;
  await p.browser.close();
  return o;
}
(async()=>{
  const all=await Promise.all(['en','uk'].map(async l=>[l,await run(l)]));
  if(!all[0][1]){console.log('SKIP: no Playwright');console.log('0 passed, 0 failed');return}
  const five=SEVEN.filter(k=>k!=='bodyfat'&&k!=='import'), four=five.filter(k=>k!=='swap'), two=['import','label'];
  all.forEach(([l,o])=>{const n=s=>s+' ('+l+')';
    t(n('Settings has the AI row, and the screen a switch for each of the seven'),()=>is([o.seven,o.start],[SEVEN,five]));
    t(n('the knob stands where the answer is'),()=>is(o.knob,[true,false]));
    t(n('a switch flips its own feature alone; the name opens what it sends'),()=>is([o.flipped,o.detail],[four,'accDet swap']));
    t(n('reading programs and body photos are never allowed unread'),()=>is([o.importAsks,o.bodyOpens],[true,'accDet bodyfat false']));
    t(n('everything off asks first, and closing the question changes nothing'),()=>is([o.ask,o.dismissed],[[true,'true',four],['true',four]]));
    t(n('keep the recommended leaves exactly two, after a reload too'),()=>is([o.keptBefore,o.kept,o.keptReload],[['label'],['true',two],['true',two]]));
    t(n('off everywhere: the account says no, every switch off and held'),()=>is([o.off,o.account],[['false',[],true],0]));
    t(n('on again: no question, and each answer as it was'),()=>is(o.back,[false,'true',two]));
    t(n('nothing broke on the page'),()=>is(o.errors,[]));
  });
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e&&e.stack||e));console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
