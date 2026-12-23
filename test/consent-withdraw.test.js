/* OVERHUMAN — two switches that had to reach where the decision is kept.

   1. «Turned off body fat from photos, but the account still had it allowed.»
      The estimate's consent lives on the account (worker/consent.js, kind
      bodyai): the first estimate writes it, and the route refuses once it is
      withdrawn (worker/body-ai.js). The screen's Turn off only changed the
      phone's own setting, so the account kept «granted». Expected now, through
      the running app and the REAL Worker (every /api call handed to
      worker/index.js over the real schema):
        - Agree writes granted on the account; ⋯ → Turn off writes withdrawn;
        - a request sent anyway (a phone that still thinks it is on) is refused
          by the account and nothing reaches the model;
        - after a reload the phone holds the account's answer;
        - turning it on again gives it again;
        - a phone turned off before this fix tells the account at its next start;
        - turned off on another device later than this one turned it on: off here too.

   2. «Program import with AI could not be turned off.» The yes was a bare
      `true`, asked once, with no switch anywhere, and not dated, so a stale
      device could hand it back. Expected now:
        - Settings → Private has the switch; off makes the import ask again;
        - the answer is {v, at}; the old `true` becomes {v:true, at:<the field's
          own time, or 1>} where the state arrives (a reload), not on a read;
        - between two devices the later answer wins, off included, and a bare
          `true` from an old device never undoes a dated off.

   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const SENT=[];
async function net(url,init){
  SENT.push(1);
  return new Response(JSON.stringify({id:'msg_01',type:'message',role:'assistant',model:'claude-sonnet-5-5',
    content:[{type:'text',text:JSON.stringify({refuse:null,range_low:13,range_high:17,confidence:'medium',comparable:true,trend:'leaner',notes:[]})}],
    stop_reason:'end_turn',stop_sequence:null,usage:{input_tokens:3400,output_tokens:60}}),{status:200});
}
async function wire(page,W,calls){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    const b=q.postData(); if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
    if(calls)calls.push(init.method+' '+u.pathname+(b&&/consents/.test(u.pathname)?' '+b:''));
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
/* Two check-ins with photos, drawn on a canvas (as test/body-ai-screen.test.js). */
const SEED=`(async function(){for(const d of ['2026-11-01','2026-11-29'])for(const pose of ['front','side','back']){
  const c=document.createElement('canvas');c.width=600;c.height=800;const g=c.getContext('2d');
  g.fillStyle=d==='2026-11-01'?'#405060':'#806040';g.fillRect(0,0,600,800);
  for(let i=0;i<3000;i++){g.fillStyle='rgba('+(i*37%255)+','+(i*91%255)+',90,.2)';g.fillRect((i*53)%600,(i*97)%800,4,4)}
  await bpStore(d,pose,await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))}})()`;
const PROFILE="ST.profile.sex='m';ST.profile.height=181;ST.profile.born=1995;";
const reload=async p=>{await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(1200)};

async function bodyai(lang){
  const W=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_STRONG_DAY:'5'}});
  const u=W.user('ivan');
  const signin=`CL().token=${JSON.stringify(u.token)};CL().user={handle:'ivan',name:'Ivan'};`;
  const calls=[];
  const p=await boot({wire:pg=>wire(pg,W,calls),lang,seed:'none',state:signin+PROFILE});
  if(!p)return null;
  await p.page.evaluate(SEED);
  const n0=SENT.length;
  const row=()=>{const r=W.DB.db.prepare("SELECT granted,at FROM consents WHERE user_id=? AND kind='bodyai'").get(u.id);return r?r.granted:null};
  const o={};

  await p.screen("NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
  await p.page.evaluate('bfaiAgree()');
  await p.page.waitForFunction(()=>CL().consent&&CL().consent.bodyai&&CL().consent.bodyai.granted===true,null,{timeout:8000});
  o.afterAgree=row();
  await p.screen("NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-bar');
  await p.page.evaluate('bfaiRun()');
  await p.page.waitForFunction(()=>!BFAI.busy&&document.getElementById('bfairesult'),null,{timeout:10000});
  o.sentOn=SENT.length-n0;

  /* ⋯ → Turn off, the way the menu does it */
  await p.sheet('bfaiMore()');
  await p.page.evaluate(()=>[...document.querySelectorAll('#scrim .menu button')].find(b=>/bfaiOff/.test(b.getAttribute('onclick')||'')).click());
  await p.page.waitForFunction(()=>CL().consent.bodyai&&CL().consent.bodyai.granted===false,null,{timeout:8000}).catch(()=>{});
  o.afterOff=row();
  o.posted=calls.filter(c=>/POST \/api\/consents/.test(c)).map(c=>JSON.parse(c.slice(c.indexOf('{'))).granted);

  /* a phone that still believes it is on: the account says no, nothing is sent */
  await p.page.evaluate("ST.settings.bfAiOn=true;BFAI=Object.assign({},BFAI0);bfaiSetPrev('none')");
  await p.page.evaluate('bfaiRun()');
  await p.page.waitForFunction(()=>!BFAI.busy&&(BFAI.err||BFAI.refuse||document.getElementById('bfairesult')),null,{timeout:10000}).catch(()=>{});
  o.sentOff=SENT.length-n0; o.err=await p.value('BFAI.err');
  await p.page.evaluate("ST.settings.bfAiOn=false;save()");

  await reload(p);
  o.reloaded=await p.value("({c:CL().consent.bodyai.granted,on:ST.settings.bfAiOn})");
  await p.screen("NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
  o.offScreen=await p.value("!document.getElementById('bfairesult')&&!!document.querySelector('.k-bar .k-btn')");

  await p.page.evaluate('bfaiAgree()');
  await p.page.waitForFunction(()=>CL().consent.bodyai.granted===true,null,{timeout:8000}).catch(()=>{});
  o.again=row();

  /* turned off before this fix: the phone is off, the account still says yes */
  await p.page.evaluate("ST.settings.bfAiOn=false;save()");
  W.DB.db.prepare("UPDATE consents SET granted=1,at=? WHERE user_id=? AND kind='bodyai'").run(Date.now()-86400000,u.id);
  await reload(p);
  await p.page.waitForFunction(()=>CL().consent&&CL().consent.bodyai&&CL().consent.bodyai.granted===false,null,{timeout:8000}).catch(()=>{});
  o.settledOff=row();

  /* turned on here a day ago, off on another device just now: off here too */
  await p.page.evaluate("ST.settings.bfAiOn=true;save();ST.stamps['settings.bfAiOn']=Date.now()-86400000;ST.settings.bfAiAt=Date.now()-86400000;save()");
  W.DB.db.prepare("UPDATE consents SET granted=0,at=? WHERE user_id=? AND kind='bodyai'").run(Date.now(),u.id);
  await reload(p);
  await p.page.waitForFunction(()=>ST.settings.bfAiOn===false,null,{timeout:8000}).catch(()=>{});
  o.otherDevice=await p.value("({on:ST.settings.bfAiOn})"); o.stillOff=row();
  o.clean=p.errors.slice();
  await p.close();
  return o;
}

async function aiImport(lang){
  const p=await boot({lang,seed:'none',state:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};",
    wire:pg=>pg.route('**/api/**',r=>r.fulfill({status:503,body:'{}'}))});
  if(!p)return null;
  const o={};
  o.before=await p.value('aiImportOk()');
  await p.page.evaluate('piConsentYes()');
  /* the switch lives in Settings › Access and privacy › AI › Programs and files since Settings took the iPhone's shape
     (21 Dec: the root's Privacy panel moved there — one switch, one record, ST.settings.aiImport) */
  await p.sheet("setSheet();go('access');go('accAi');go('accDet',{k:'import'})",'#view .swrow[onclick^="accFeatS"]');
  o.rowOn=await p.value(`document.querySelector('#view .swrow[onclick^="accFeatS"]').getAttribute('aria-checked')`);
  o.rowText=await p.textOf('#view .swrow[onclick^="accFeatS"]');
  o.feat=await p.value("NAV[NAV.length-1].screen+':'+NAV[NAV.length-1].params.k");
  await p.page.click('#view .swrow[onclick^="accFeatS"]');
  await p.page.waitForTimeout(200);
  o.rowOff=await p.value(`document.querySelector('#view .swrow[onclick^="accFeatS"]').getAttribute('aria-checked')`);
  o.rec=await p.value("({v:ST.settings.aiImport.v,at:ST.settings.aiImport.at>0,ok:aiImportOk()})");
  await p.page.evaluate('closeSheet()');
  /* the import asks again, and nothing goes until it is answered */
  await p.page.evaluate("window.__ran=0;piConsent(function(){window.__ran++})");
  await p.page.waitForTimeout(150);
  o.asks=await p.value("({sheet:!!document.querySelector('#scrim .sheetc')&&document.querySelector('#scrim .sheetc').innerText.length>0,ran:window.__ran})");
  await p.page.evaluate('closeSheet()');
  await reload(p);
  o.reloaded=await p.value("({v:ST.settings.aiImport.v,ok:aiImportOk()})");

  /* the old bare true, with and without the field's own time */
  await p.page.evaluate("ST.settings.aiImport=true;save();ST.stamps['settings.aiImport']=1765000000000;save()");
  await reload(p);
  o.migStamp=await p.value('ST.settings.aiImport');
  await p.page.evaluate("ST.settings.aiImport=true;save();delete ST.stamps['settings.aiImport'];save()");
  await reload(p);
  o.migNone=await p.value('ST.settings.aiImport');

  /* two devices: the later answer wins, off included; a bare true never undoes a dated off */
  o.sync=await p.value(`(function(){CL().rev=CL().rev||1;/* later than any answer this device has held, so the push guard's memory is this one */
    const T=Date.now()+3600000,off={v:false,at:T};
    const keep=syncKeepDecisions({settings:{aiImport:{v:true,at:T-60000}}},{settings:{aiImport:off}}).settings.aiImport;
    const take=syncKeepDecisions({settings:{aiImport:{v:false,at:T+60000}}},{settings:{aiImport:{v:true,at:T}}}).settings.aiImport;
    const bare=syncKeepDecisions({settings:{aiImport:true}},{settings:{aiImport:off}}).settings.aiImport;
    ST.settings.aiImport=off;save();
    const pushed=syncGuardPush({settings:{aiImport:{v:true,at:T-1}}}).settings.aiImport;
    return{T:T,keep:keep,take:take,bare:bare,pushed:pushed}})()`);
  o.clean=p.errors.slice();
  await p.close();
  return o;
}

(async function(){
  for(const lang of ['uk','en']){
    const b=await bodyai(lang);
    if(!b){console.log('SKIP: playwright is not installed here');process.exit(0)}
    t(lang+': turned off body fat from photos, but the account still had it allowed — Turn off now withdraws it on the account',function(){
      is(b.afterAgree,1,'Agree did not give it on the account'); is(b.sentOn,1,'the estimate before turning off');
      is(b.afterOff,0,'the account still says allowed after Turn off');
      is(b.posted,[true,false],'what the phone told the account');
    });
    t(lang+': with it withdrawn, a request sent anyway is refused by the account and nothing reaches the model',function(){
      is(b.sentOff,1,'a photo went to the model after Turn off'); ok(b.err,'no error shown');
    });
    t(lang+': after a reload the phone holds the account\'s answer, and the screen asks again',function(){
      is(b.reloaded,{c:false,on:false}); ok(b.offScreen,'the screen does not offer to turn it on');
    });
    t(lang+': turning it on again gives it again on the account',function(){is(b.again,1)});
    t(lang+': a phone turned off before this fix tells the account at its next start',function(){is(b.settledOff,0)});
    t(lang+': turned off on another device after this one turned it on: off here too',function(){
      is(b.otherDevice,{on:false}); is(b.stillOff,0,'the phone gave it back to the account');
    });
    t(lang+': no page errors (body fat)',function(){is(b.clean,[])});

    const a=await aiImport(lang);
    t(lang+': program import with AI could not be turned off — Settings → Private has the switch, and off makes the import ask again',function(){
      is(a.before,false); is(a.rowOn,'true'); is(a.rowOff,'false');
      /* the switch names the programs, on the AI feature's own screen */
      ok((lang==='uk'?/програм/i:/Programs/).test(a.rowText)&&a.feat==='accDet:import',a.rowText+' on '+a.feat);
      is(a.rec,{v:false,at:true,ok:false},'the off is a dated value'); is(a.asks,{sheet:true,ran:0});
    });
    t(lang+': the off survives a reload',function(){is(a.reloaded,{v:false,ok:false})});
    t(lang+': the old bare yes becomes a dated one where the state arrives: the field\'s own time, or 1',function(){
      is(a.migStamp,{v:true,at:1765000000000}); is(a.migNone,{v:true,at:1});
    });
    t(lang+': between two devices the later answer wins, off included; a bare yes never undoes a dated off',function(){
      const T=a.sync.T;
      is(a.sync.keep,{v:false,at:T},'an older yes arriving'); is(a.sync.take,{v:false,at:T+60000},'a newer off arriving');
      is(a.sync.bare,{v:false,at:T},'a bare true arriving'); is(a.sync.pushed,{v:false,at:T},'an older yes about to be pushed');
    });
    t(lang+': no page errors (import)',function(){is(a.clean,[])});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));process.exit(1)});
