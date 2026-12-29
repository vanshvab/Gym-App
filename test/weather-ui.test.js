/* OVERHUMAN — the weather for a workout outside, in the running app (ui/weather.js; Ivan, 28 Dec: «погода клас»).
   The real app with a real reload; the Worker's answer is the recorded Oslo forecast of 28 Dec 2026 as the Worker cuts it.
   The clock stands on that Monday, 15:20 in Oslo. By hand (test/weather.test.js): the long ride of two hours on Wednesday has
   08:00-10:00 before the snow, on Tuesday 13:00-15:00.
     node test/weather-ui.test.js */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js'), ROWS=require('./fixtures/metno/oslo-cut.json').rows;
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')}, is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
(async()=>{
  const sent=[];let mode='ok', gate=null;
  const NOW=Date.parse('2026-12-28T14:20:00Z');
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-28T15:20:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo',geolocation:{latitude:59.91273,longitude:10.74609},permissions:['geolocation']},
    wire:pg=>pg.route('**/api/weather',async r=>{sent.push(r.request());if(gate)await gate;
      if(mode==='down')return r.fulfill({status:502,contentType:'application/json',body:'{"error":"weather.none"}'});
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rows:ROWS,upd:NOW-16*60e3,exp:NOW+15*60e3,old:false})})})});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), errs=[];pg.on('pageerror',e=>errs.push(e.message));
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},js);await P.settled()}, tap=async s=>{must(await pg.$(s),'nothing at '+s);await P.tap(s);await P.settled()};
  const text=s=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},s), has=async(s,re)=>{const x=await text(s);ok(x!=null&&re.test(x),re+' not in: '+x)};
  const top=()=>ev(()=>{const n=NAV[NAV.length-1];return n?n.screen:null}), HOME="NAV=[];TAB='train';viewSet('sport.scope','bike');";
  /* the plan's first easy ride today, the long one on Wednesday */
  const PLAN=S.FILL+';'+S.ZERO+S.BIKE+"{const l=calList().filter(x=>x.sport==='bike'&&x.date<addDays(today(),9)),k=l.find(x=>x.kind==='long');calSet(l[0].id,{date:today()});calSet(k.id,{date:'2026-12-30'})};"+HOME;
  const longOn=()=>ev(()=>calList().filter(x=>x.sport==='bike'&&x.kind==='long').map(x=>x.date).sort()[0]);

  await t('before a place is chosen the card only invites, and nothing is sent',async()=>{await run(PLAN);await has('#spdcard .wx-line',/^See the best hours/);is(sent.length,0)});
  await t('the first screen says why and what happens to the place; the phone is not asked by itself',async()=>{
    await tap('#spdcard .wx-line');is(await top(),'weather');await has('#view',/When is it best to go out\?.*through our server to MET Norway.*rounded to about 1 km.*kept on this phone only/);is(sent.length,0);
  });
  await t('a town typed: no GPS, the forecast comes, Back returns to the card, and the card kept its height all along',async()=>{
    let free;gate=new Promise(r=>free=r);await ev(()=>{NAV=[];render()});await P.settled();const h0=await ev(()=>document.getElementById('spdcard').offsetHeight);
    await tap('#spdcard .wx-line');await tap('#wx_pick');await pg.fill('#sq','Oslo');await pg.waitForSelector('[onclick^="wxPickCity"]',{timeout:20000});await tap('[onclick^="wxPickCity"]');
    is(await top(),'weather');await ev(()=>{NAV=[];render()});await P.settled();const h1=await ev(()=>document.getElementById('spdcard').offsetHeight);
    free();gate=null;await pg.waitForFunction(()=>/best/.test((document.querySelector('#spdcard .wx-line')||{}).innerText||''));
    is([h1,await ev(()=>document.getElementById('spdcard').offsetHeight)],[h0,h0],'the card jumped');await has('#spdcard .wx-line',/^1° · best 18:00–19:00$/);
  });
  await t('what went out: one POST with the rounded place in the body, nothing in the URL; and no place in the state that is synced',async()=>{
    is(sent.length,1);is(sent[0].postDataJSON(),{lat:59.91,lon:10.75});ok(/\/api\/weather$/.test(sent[0].url()));ok(await ev(()=>!/"lat"|weather/.test(JSON.stringify(ST))),'in the state');
  });
  await t('the reload keeps the place and the forecast, and asks nothing before it runs out',async()=>{
    await pg.reload();await pg.waitForFunction(()=>typeof render==="function"&&typeof ST==="object"&&typeof signedIn==="function"&&signedIn());await P.settled();await run(HOME);await has('#spdcard .wx-line',/best 18:00–19:00/);is(sent.length,1);
  });
  /* Ivan, 29 Dec: «я не бачу більше порад щодо погоди… вона зникла». A day with no programme draws its own card
     (sport-day-card.js sportFree), and that card hid the page's weather line without carrying one. */
  await t('with no programme the weather still stands on today\'s card outside, and is silent on the trainer',async()=>{
    const saved=await ev(()=>JSON.stringify({c:ST.cal,p:ST.prep,f:ST.forms}));
    await run(S.FILL+';'+S.ZERO+HOME);await has('#spdcard',/^Today · no programme/);await has('#spdcard .wx-line',/best/);
    await run("viewSet('bike.place','trainer')");is(await text('#spdcard .wx-line'),null);
    await run("viewSet('bike.place','out')");
    await ev(j=>{const o=JSON.parse(j);ST.cal=o.c;ST.prep=o.p;ST.forms=o.f;normalizePrep();render()},saved);await P.settled();ok(await longOn(),'the plan is back');
  });
  await t('the long ride on the icy Wednesday: the hint names Tuesday, one tap moves it, Undo brings it back',async()=>{
    await has('.wx-better',/Long ride, Wed.* 30 Dec Better weather: Tue.* 29 Dec 2° · best 13:00–15:00/);is(await longOn(),'2026-12-30');
    await tap('#wx_move');is(await longOn(),'2026-12-29');is(await text('.wx-better'),null);
    await ev(()=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Undo').click());await P.settled();is(await longOn(),'2026-12-30');
  });
  await t('its own page: the hours before the snow, the warning, no word of anything being safe; the other days a tap away',async()=>{
    await run("go('weather',{sport:'bike',date:'2026-12-30',id:calList().find(x=>x.kind==='long').id})");
    await has('.wx-big',/^08:00–10:00$/);await has('.wx-haz',/Ice or snow likely, 10:00–19:00/);is(await ev(()=>document.querySelectorAll('.wx-h.on').length),2);
    ok(await ev(()=>!document.getElementById('wx_in')),'indoors for Wednesday would move today\'s ride inside');
    ok(!/\bsafe/i.test(await text('#view')));await has('.wx-foot',/Forecast from 28 Dec, 15:04.*Based on data from MET Norway, CC BY 4\.0/);
    await tap('.wx-day:nth-child(2)');await has('.wx-big',/^13:00–15:00$/);await tap('.k-back');is(await top(),null);
  });
  await t('ice on the day itself: the same ride goes to the trainer in one tap, and there the weather is silent',async()=>{
    await run("calSet(calList().find(x=>x.kind==='long').id,{date:'2026-12-29'});"+
      "{const m=wxMine();wxKeep(m.lat,m.lon,Object.assign({},m.fc,{rows:m.fc.rows.map(r=>Object.assign({},r,{t:r.t-2*864e5}))}))};go('weather',{sport:'bike',date:today(),id:calList().find(x=>x.sport==='bike'&&x.date===today()).id})");
    await has('.wx-haz',/Ice or snow likely/);await tap('#wx_in');is(await top(),null);await has('#spdplace',/Indoor trainer/);is(await text('.wx-line'),null);is(await text('.wx-better'),null);
    await run("viewSet('bike.place','out')");
  });
  await t('the service is down and nothing is kept: a quiet line, no figures, no second request on every draw',async()=>{
    mode='down';const n=sent.length;await run("wxSetPlace(60.39,5.32,'Bergen')");await pg.waitForFunction(()=>/No forecast right now/.test((document.querySelector('#spdcard .wx-line')||{}).innerText||''));await run('0');await run('0');is(sent.length,n+1);ok(!/\d/.test(await text('#spdcard .wx-line')));mode='ok';
  });
  await t('"Use my location" keeps and sends only the hundredth of a degree, about a kilometre',async()=>{
    await run("WXTRY=0;go('weather',{sport:'bike',date:today()})");await tap('#wx_gps');await pg.waitForFunction(()=>wxMine().fc);is(await ev(()=>[wxMine().lat,wxMine().lon,wxMine().name]),[59.91,10.75,'']);
    is(sent[sent.length-1].postDataJSON(),{lat:59.91,lon:10.75});ok(!/59\.912|10\.746/.test(await ev(()=>JSON.stringify(localStorage))),'the exact place is on the phone');
  });
  /* the app put away and opened again */
  const front=async()=>{await ev(()=>document.dispatchEvent(new Event('visibilitychange')));await pg.waitForFunction(()=>WXREAD&&!WXBUSY);await P.settled()};
  await t('the app opened again: a walk round the corner asks nothing, a trip to Bergen brings the forecast from there, by itself',async()=>{
    const n=sent.length;await pg.context().setGeolocation({latitude:59.9201,longitude:10.7501});await front();is(sent.length,n,'after 1 km');is(await ev(()=>wxMine().lat),59.91);
    await run('0');await run('0');is(sent.length,n,'on a draw');
    await pg.context().setGeolocation({latitude:60.39299,longitude:5.32415});await run('0');is(await ev(()=>wxMine().lat),59.91,'read again without coming back to the app');
    await front();is(sent.length,n+1);is(sent[n].postDataJSON(),{lat:60.39,lon:5.32});is(await ev(()=>[wxMine().lat,wxMine().lon,!!wxMine().fc]),[60.39,5.32,true]);
  });
  await t('a chosen town stays the town wherever the phone is',async()=>{
    await ev(()=>{const m=wxMine();wxSetPlace(59.91,10.75,'Oslo');wxKeep(59.91,10.75,m.fc)});const n=sent.length;await ev(()=>{WXREAD=false});await run('0');await P.settled();is([await ev(()=>wxMine().name),sent.length,await ev(()=>WXREAD)],['Oslo',n,false]);
    await tap('#wx_gps');await pg.waitForFunction(()=>wxHere()&&wxMine().fc);
  });
  await t('location no longer allowed: the kept place goes with it and the page invites again',async()=>{
    const n=sent.length;await ev(()=>{window.__q=navigator.permissions.query;navigator.permissions.query=async()=>({state:'denied'})});await front();is(await ev(()=>wxMine()),null);ok(await pg.$('#wx_pick'));is(sent.length,n);
    await ev(()=>{navigator.permissions.query=window.__q});await tap('#wx_gps');await pg.waitForFunction(()=>wxHere()&&wxMine().fc);
  });
  await t('switched off: the place is deleted, the line is gone, and it survives the reload; the row brings it back',async()=>{
    await tap('#view .swrow');ok(await ev(()=>wxOff()&&!wxMine().lat));await ev(()=>{NAV=[];render()});await P.settled();is(await text('.wx-line'),null);
    await pg.reload();await pg.waitForFunction(()=>typeof render==="function"&&typeof ST==="object"&&typeof signedIn==="function"&&signedIn());await P.settled();await run(HOME);is(await text('.wx-line'),null);const n=sent.length;await run("go('weather',{sport:'bike',date:today()})");is(sent.length,n);await tap('#view .swrow');ok(await ev(()=>!wxOff()));ok(await pg.$('#wx_pick'));
  });
  await t('signed out there is no weather and nothing is asked',async()=>{const n=sent.length;await run("wxSetPlace(59.9,10.8,'');window.__s=CL().token;CL().token='';"+HOME);is(await text('.wx-line'),null);await ev(()=>{CL().token=window.__s});is(sent.length,n)});
  await t('nothing broke on the way',()=>is(errs,[]));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
