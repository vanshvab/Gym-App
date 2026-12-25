/* OVERHUMAN — Location through the running app (ui/screen-location.js), with real reloads.

   Ivan, 14 Dec: «Береться раз. Не постійно трекати. Перевіряти раз на місяць чи кілька.»
   Boots through test/probe.js, signed in (the row exists only with an account), with the
   Worker's location/guess answered by the test — the one thing the phone asks the server.
   The page is served with the real public/_headers, so the Permissions-Policy that once said
   geolocation=() is the one in force here.

     node test/location-e2e.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)})}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const NOW='2026-12-14T09:00:00+01:00', D=864e5, T0=new Date(NOW).getTime();
const SIGNED="ST.profile.name='Alex Berg';ST.cloud={token:'t',user:{id:'u1',handle:'alexb',name:'Alex Berg'},synced:{},email:'alex@example.com'};";

/* A booted, signed-in app whose server answers location/guess with `net` and nothing else
   (every other /api call gets a 503, as a Worker that is down: nothing signs out, nothing syncs).
   `calls` counts the guesses asked for; navigator.geolocation is spied on before any script runs. */
async function app(o){
  const box={net:o.net||'',calls:0,open:false};
  /* Before the page is opened (o.wire, test/probe.js): a route set after boot() came too late on a loaded runner — the app's
     check, 1.5 s after the load, had asked nobody and was not made again. */
  const wire=async function(page){
    await page.route('**/api/**',function(r){
      if(box.open&&/\/api\/location\/guess/.test(r.request().url())){box.calls++;return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({country:box.net})})}
      return r.fulfill({status:503,contentType:'application/json',body:'{"error":"down"}'});
    });
    await page.addInitScript(function(){
      window.__geo=0;
      if(navigator.geolocation){const g=navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
        navigator.geolocation.getCurrentPosition=function(){window.__geo++;return g.apply(null,arguments)}}
      /* The app's own timer for the check (app.js), seen firing: see checked() below. */
      const st=window.setTimeout;
      window.setTimeout=function(f){const a=[].slice.call(arguments);
        if(f&&f.name==='locOpenCheck')a[0]=function(){f();window.__locOpened=true};
        return st.apply(window,a)};
    });
  };
  const P=await boot(Object.assign({lang:o.lang||'en',seed:'lifter',clock:NOW,state:SIGNED+(o.state||''),wire},
    {page:Object.assign({viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:o.tz||'Europe/Oslo'},o.page||{})}));
  if(!P)return null;
  /* A test about the check opens the app anew, with the state already in it. The server answers only once the first page
     is gone, or that page's own check could be the one that is answered. */
  if(o.net)await P.page.reload({waitUntil:'commit'});
  box.open=true;
  await P.page.waitForLoadState('load');
  P.box=box;
  return P;
}
/* The check made when the app opens has run to its end, however slow the machine: a condition, not a number of
   seconds. One that never comes is a failure here. */
const checked=P=>P.page.waitForFunction(()=>window.__locOpened===true&&!LOC_OPENING,null,{timeout:30000});
const sheetUp=P=>P.page.evaluate(()=>!!document.querySelector('#scrim .sheetc #locask'));

(async function(){
  const probe=await app({});
  if(!probe){console.log('SKIP: playwright is not installed here');process.exit(0)}
  await probe.close();

  /* ---------- set the city on the screen, reload, still there ---------- */
  await t('a city picked in the search is still there after the app is closed and reopened',async()=>{
    const P=await app({lang:'en'});
    await P.sheet('idSheet()','#p_loc');
    is((await P.textOf('#p_loc')).replace(/\s+/g,' ').trim(),'Location Not set','the row before');
    await P.tap('#p_loc');
    must(await P.page.$('#loc_city'),'the Location screen did not open from its row');
    await P.tap('#loc_city');
    await P.page.waitForSelector('#sq'); await P.page.waitForFunction(()=>Array.isArray(LOC_CITIES),null,{timeout:15000});
    await P.page.fill('#sq','Bergen');
    await P.page.waitForFunction(()=>/Bergen/.test((document.querySelector('#slocal .k-row')||{}).textContent||''));
    await P.tap('#slocal .k-row');
    must(await P.page.$('#loc_city'),'picking a city did not return to the Location screen');
    ok(/Bergen/.test(await P.textOf('#loc_city')),'the screen does not show Bergen');
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(800);
    is(await P.value("NAV.length?NAV[NAV.length-1].screen:''"),'loc','the app did not come back to the Location screen');
    is(await P.value('[ST.profile.loc.country,ST.profile.loc.city,ST.profile.loc.source]'),['NO','Bergen','list']);
    await P.sheet('idSheet()','#p_loc');
    is((await P.textOf('#p_loc')).replace(/\s+/g,' ').trim(),'Location Bergen, Norway','the row after the reload');
    ok(P.clean(),P.errors.join(' ; '));
    await P.close();
  });

  /* Ivan, 15 Dec: «Це взагалі не питання а умови використання», «Не повинно бути цього свіча»: local offers are
     part of the terms, so the screen has no switch for them. An "off" stored before (another device, an old
     backup) is still honoured: it is put in the state here, not tapped. */
  await t('an offers "off" already in the state is still off after a reload, and the screen draws no switch for it',async()=>{
    const P=await app({lang:'uk',state:"ST.profile.loc={country:'NO',city:'Voss',source:'list',confirmed:true,at:Date.now()};"});
    await P.screen("go('loc')",'#loc_gps');
    is(await P.value('localOffersOn()'),true,'on until the person says no');
    await P.page.evaluate(()=>{ST.profile.locOffers={on:false,at:Date.now()};save()});
    is(await P.value("(JSON.parse(localStorage.getItem(KEY)).profile.locOffers||{}).on"),false,'not written through to storage');
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(800);
    is(await P.value('localOffersOn()'),false,'came back on after the reload');
    is(await P.value("document.querySelectorAll('#view .swrow').length"),1,'switches on the screen');
    await P.close();
  });

  for(const lang of ['en','uk'])await t('the Location screen has no "Show local offers" switch ('+lang+')',async()=>{
    const P=await app({lang,state:"ST.profile.loc={country:'NO',city:'Voss',source:'list',confirmed:true,at:Date.now()};"});
    await P.screen("go('loc')",'#loc_gps');
    const sw=await P.page.evaluate(()=>[...document.querySelectorAll('#view .swrow')].map(r=>r.textContent.replace(/\s+/g,' ').trim()));
    is(sw.length,1,'switches: '+JSON.stringify(sw));
    is(await P.value("document.querySelector('#view .swrow').textContent.indexOf(t('location.friends'))>=0"),true,'the one switch left is "Visible to friends"');
    const txt=(await P.textOf('#view')).replace(/\s+/g,' ');
    ok(!/Show local offers|Показувати місцеві пропозиції|Tours and discounts|Тури й знижки/.test(txt),'the offers switch is still drawn: '+txt);
    await P.close();
  });

  /* ---------- the check on app open ---------- */
  await t('29 days after the last check, opening the app asks the server nothing',async()=>{
    const P=await app({net:'SE',state:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'',cityId:3143244,source:'list',confirmed:1,at:"+(T0-90*D)+",checkedAt:"+(T0-29*D)+"};"});
    await checked(P);                          // the boot's own check has run
    is(await P.value('locOnOpen()'),'','the check ran');
    is(P.box.calls,0,'the network country was asked for');
    await P.close();
  });

  await t('asked about Sweden every morning while on a VPN: a Swedish connection with a Norwegian phone asks nothing, and not again that day',async()=>{
    const P=await app({net:'SE',tz:'Europe/Oslo',state:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'',cityId:3143244,source:'list',confirmed:1,at:"+(T0-90*D)+",checkedAt:"+(T0-31*D)+"};"});
    await checked(P);
    is(await P.value("ST.profile.loc.checkedAt"),T0,'one of the two signals still says Norway: checked, quietly');
    ok(!(await sheetUp(P)),'the question was put');
    /* And with the phone's clock also set to Sweden by hand while the connection says Germany: the two disagree. */
    await P.page.evaluate(t0=>{ST.profile.loc.checkedAt=t0-31*864e5;ST.profile.loc.country='NO';save()},T0);
    P.box.net='DE';
    const r=await P.page.evaluate(()=>{const z=locZone;locZone=()=>'Europe/Stockholm';return locOnOpen().finally(()=>{locZone=z})});
    is(r,'retry'); ok(!(await sheetUp(P)),'asked while the signals disagree');
    is(await P.value('CL().locTry'),T0,'the disagreement is not written down, so the next open asks the server again');
    const n=P.box.calls;
    is(await P.value('locOnOpen()'),'','opened again the same day');
    is(P.box.calls,n,'the server was asked again within the day');
    is(await P.value('window.__geo'),0,'the Geolocation API was called by a check');
    await P.close();
  });

  await t('both the connection and the time zone say Sweden: "Still in Oslo?" once, and not again after the answer',async()=>{
    const P=await app({lang:'uk',net:'SE',tz:'Europe/Stockholm',state:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'Осло',cityId:3143244,source:'list',confirmed:1,at:"+(T0-90*D)+",checkedAt:"+(T0-31*D)+"};"});
    await checked(P);
    ok(await sheetUp(P),'the question did not come');
    ok(await P.says('#locask','Досі тут: Осло?','Still in Oslo?'),'the question is not about Oslo');
    is(await P.value("[ST.profile.loc.country,ST.profile.loc.checkedAt]"),['NO',T0],'the place changed without the person, or the check was not written');
    await P.tap('#loc_yes');
    is(await P.value("[ST.profile.loc.confirmed,ST.profile.loc.at]"),[1,T0],'"Yes, still here" is a decision');
    await P.page.reload({waitUntil:'load'}); await checked(P);
    ok(!(await sheetUp(P)),'asked again after the reload');
    is(await P.value('window.__geo||0'),0,'the Geolocation API was called by a check');
    await P.close();
  });

  await t('the question never opens over another sheet: it waits for the next open',async()=>{
    const P=await app({net:'SE',tz:'Europe/Stockholm',state:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'',cityId:3143244,source:'list',confirmed:1,at:"+(T0-90*D)+",checkedAt:"+(T0-31*D)+"};"});
    await checked(P);                          // the boot's own check asks; that sheet is put away
    await P.page.evaluate(()=>closeSheet()); await P.page.waitForTimeout(400);
    await P.page.evaluate(t0=>{ST.profile.loc.checkedAt=t0-31*864e5;save()},T0);
    await P.sheet('gyPickSheet()');            // a sheet (Profile, the one this opened, is a screen since 20 Dec)
    is(await P.value('locOnOpen()'),'wait');
    is(await P.value('ST.profile.loc.checkedAt'),T0-31*D,'the check was spent without asking');
    await P.close();
  });

  await t('"Update…" opens Location with Sweden proposed and writes nothing until the person picks',async()=>{
    const P=await app({net:'SE',tz:'Europe/Stockholm',state:"ST.profile.loc={country:'NO',city:'Oslo',cityUk:'',cityId:3143244,source:'list',confirmed:1,at:"+(T0-90*D)+",checkedAt:"+(T0-31*D)+"};"});
    await checked(P);
    ok(await sheetUp(P),'the question did not come');
    await P.tap('#loc_upd');
    must(await P.page.$('#loc_prop'),'the proposal is not on the Location screen');
    is(await P.value('ST.profile.loc.country'),'NO','written before the person picked');
    await P.tap('#loc_keep');
    is(await P.value('[ST.profile.loc.country,ST.profile.loc.city]'),['SE','']);
    await P.close();
  });

  await t('nothing set and both signals say Norway: the country is guessed once, shown as a guess, never a city',async()=>{
    const P=await app({net:'NO',tz:'Europe/Oslo'});
    await checked(P);
    is(await P.value('[ST.profile.loc.country,ST.profile.loc.city,ST.profile.loc.source,ST.profile.loc.at]'),['NO','','net',0]);
    await P.sheet('idSheet()','#p_loc');
    is((await P.textOf('#p_loc')).replace(/\s+/g,' ').trim(),'Location Norway · guessed');
    await P.close();
  });

  await t('signed out there is no Location row and no check',async()=>{
    const P=await app({net:'NO'});
    await P.page.evaluate(()=>{CL().token=null;CL().user=null;save()});
    is(await P.value('locOnOpen()'),'');
    await P.page.evaluate(()=>{render();idSheet()});
    ok(await P.page.$('.signin'),'Profile is drawn without an account');   // signed out there is the sign-in screen only (22 Dec)
    ok(!(await P.page.$('#p_loc')),'the row is drawn without an account');
    await P.close();
  });

  /* ---------- "Use my location" ---------- */
  await t('"Use my location" keeps the nearest city and nothing of the position',async()=>{
    const P=await app({lang:'en',page:{geolocation:{latitude:59.9111,longitude:10.7528},permissions:['geolocation']}});
    await P.screen("go('loc')",'#loc_gps');
    await P.tap('#loc_gps');
    await P.page.waitForFunction(()=>ST.profile.loc&&ST.profile.loc.source==='gps',null,{timeout:15000});
    is(await P.value('[ST.profile.loc.country,ST.profile.loc.city,ST.profile.loc.source]'),['NO','Oslo','gps']);
    is(await P.value('window.__geo'),1,'asked for the position once, on the tap');
    const all=await P.value("JSON.stringify(ST)+localStorage.getItem(KEY)+JSON.stringify(Object.assign({},localStorage))");
    ok(!/59\.911|10\.752|latitude|longitude|accuracy/.test(all),'a coordinate is in the state or in storage');
    is(await P.value('Object.keys(ST.profile.loc).sort()'),['at','checkedAt','city','cityId','cityUk','confirmed','country','source']);
    ok(P.clean(),P.errors.join(' ; '));
    await P.close();
  });

  /* ---------- rule E: the backup file carries it, on combined data ---------- */
  await t('the backup file carries the location with the training history, and brings both back',async()=>{
    const P=await app({lang:'en'});
    await P.page.evaluate(()=>{locSetPlace({country:'NO',city:'Oslo',cityId:3143244,source:'list'});locPrefSet('offers',false);locPrefSet('share',true)});
    const [dl]=await Promise.all([P.page.waitForEvent('download'),P.page.evaluate(()=>exportData())]);
    const file=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));
    is([file.profile.loc.city,file.profile.locOffers.on,file.profile.locShare.on],['Oslo',false,true],'the file');
    ok(file.sessions.length>0,'the history is not in the same file');
    ok(!('cloud' in file),'the account block is in the file');
    const back=await P.page.evaluate(async txt=>{
      ST.profile.loc=null;delete ST.profile.locOffers;delete ST.profile.locShare;save();
      const f=new File([txt],'b.json',{type:'application/json'});
      doImport({files:[f]}); await new Promise(r=>setTimeout(r,400));
      return[locPlace()&&locPlace().city,localOffersOn(),locPref('share'),ST.sessions.length];
    },JSON.stringify(file));
    is(back.slice(0,3),['Oslo',false,true],'restored from the file');
    ok(back[3]===file.sessions.length,'the history did not come back with it');
    await P.close();
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
