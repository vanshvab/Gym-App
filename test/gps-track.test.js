/* My map keeps the way of a run, ride, walk or hike recorded in the app (Ivan, 29 Dec: «хочу, щоб запам'ятовував, де я ходив»),
   on this phone only: data/gps.js keeps the line in memory, and while My map is on it becomes a track at the end (trackPut).
   Real taps through the running app; the GPS says where a real ride of a Garmin Edge went (test/fixtures/rides), as in
   test/play-tiles.test.js.      node test/gps-track.test.js [part of a name]                                              */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot}=require('./probe.js'), {install}=require('./fake-trainer.js');
const FIX=[...zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures','rides','edge1000-pulse.gpx.gz'))).toString().matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)">\s*<ele>([^<]+)<\/ele>\s*<time>([^<]+)</g)].map(m=>[Date.parse(m[4]),+m[1],+m[2],+m[3]]);
let pass=0,fail=0; const only=process.argv[2]||'', SHOTS='', LANG='en', THEME='dark', W=390, H=844;
async function t(n,f){if(only&&!n.includes(only))return;try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,4).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
/* The ride from 14:52:52 on, a fix as the file has them; __gps.go(ms of the page's clock when it starts). */
/* like a phone, any number of watches at once: «Перед стартом» looks for the signal before the recording does */
const gps=fix=>{
  const G=window.__gps={on:false,deny:false,fix:fix,at:0,moves:true}; let cb=null,W={},WI=0, n=0;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(){},clearWatch(i){delete W[i];if(!Object.keys(W).length){cb=null;G.on=false}},
    watchPosition(ok,no){G.on=true;if(G.deny){setTimeout(()=>no({code:1}),50);return 1}W[++WI]=ok;cb=x=>Object.values(W).forEach(f=>f(x));G.at=Date.now();n=0;return WI}}});
  setInterval(()=>{if(!cb||!G.moves)return;const t=Date.now()-G.at;while(n<fix.length&&fix[n][0]-fix[0][0]<=t){const f=fix[n++];cb&&cb({timestamp:G.at+f[0]-fix[0][0],coords:{latitude:f[1],longitude:f[2],accuracy:5,altitude:f[3],altitudeAccuracy:4,speed:null}})}
    if(n>=fix.length){const f=fix[n-1];cb&&cb({timestamp:Date.now(),coords:{latitude:f[1],longitude:f[2],accuracy:5,altitude:f[3],altitudeAccuracy:4,speed:0}})}},500);
};
(async()=>{
  const P=await boot({lang:LANG,seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{colorScheme:THEME,viewport:{width:W,height:H},deviceScaleFactor:SHOTS?2:1,isMobile:true,hasTouch:true,serviceWorkers:'block'},
    wire:async p=>{await install(p);await p.addInitScript(gps,FIX)}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, errs=[]; p.on('pageerror',e=>errs.push(e.message));
  const E=(f,a)=>p.evaluate(f,a), tap=s=>p.click(s), text=id=>E(i=>{const e=document.getElementById(i);return e?e.textContent.trim():null},id);
  const run=async ms=>{while(ms>8000){const d=ms>30000?3000:1000;await p.clock.fastForward(d);ms-=d}await p.clock.runFor(Math.max(0,Math.round(ms)))};
  const shot=async n=>{if(SHOTS){await run(1500);await p.waitForTimeout(700);await p.screenshot({path:path.join(SHOTS,n+'-'+LANG+'-'+THEME+'-'+W+'.png')})}};
  const clean=()=>E(()=>{GPS_OPEN=true;closeSheet();ST.cal={};ST.draft=null;ST.activities=[];ST.settings.sportRun='';ST.settings.tiles={};ST.settings.view={};ST.profile.bw=[{date:today(),kg:84}];ST.thr={};thrSet('power','bike',250,'2026-01-01');thrSet('max','all',180,'2026-01-01');thrSet('rest','all',50,'2026-01-01');
    Object.assign(__fake,{mode:'ok',legs:true,away:{},mute:{}});__gps.deny=false;__gps.moves=true;save();NAV=[];setTab('train');render()});

  const forget=()=>E(()=>{trnKnown().forEach(k=>trnForget(k.id))});
  const start=async k=>{await E(k=>{NAV=[];go('cready',{k:k,mode:cardioDef(k).mode})},k);await run(300);await tap('#cd_start');await run(1200)};
  const kv=()=>E(async()=>(await mapKeys()).map(String).filter(k=>/^trk/.test(k)).sort());
  const ride=async ms=>{await forget();await clean();await E(()=>{trackWipe(true)});await run(4000);await start('ride');await run(ms)};
  const finish=async()=>{if(!(await p.$('#sr_stop'))){await tap('#cd_pause');await run(800)}await tap('#sr_stop');await run(800);await tap('#sr_save');await run(1500)};
  const nowhere=async()=>{
    const s=await E(()=>JSON.stringify([ST,localStorage,syncSnapshot()]));
    if(/"l(at|on)"|52\.1\d{3}/.test(s))throw new Error('a position is in the state, localStorage or what the sync sends');
  };
  await t('My map on: a ride recorded in the app becomes a track of My map, with the id of the workout it became, and only on the phone',async()=>{
    await ride(30000); await E(()=>{ST.settings.explore=true;save()}); await run(60000);
    const n=await E(()=>gpsTrack().length); if(!(n>20))throw new Error('the line has '+n+' points');
    await finish(); const ext=await E(()=>acts()[0].ext); eq(await E(()=>trackIds()),[ext]);
    const r=await E(id=>mapKv(trackKey(id)),ext); eq([r.k,r.p&&r.p.length>10],['bike',true]); eq(await E(()=>gpsTrack().length),0,'the line after the end');
    eq((await kv()).filter(k=>k==='trk-live'),[],'the way of a running workout stays after it ended'); await nowhere();
  });
  await t('My map off: the line is drawn in memory for the ride, and nothing of it is written anywhere',async()=>{
    await E(()=>{ST.settings.explore=false;save()}); await ride(60000);
    if(!(await E(()=>gpsTrack().length)>20))throw new Error('no line in memory for a map of the ride');
    await E(()=>gpsTrackKeep()); eq(await kv(),[],'kept while off'); await finish(); eq(await E(()=>trackIds()),[]); await nowhere();
  });
  await t('the page thrown away in the middle of a ride: the way so far comes back with the same workout',async()=>{
    await E(()=>{ST.settings.explore=true;save()}); await ride(60000); const n=await E(()=>gpsTrack().length);
    await E(()=>gpsTrackKeep()); eq(await kv(),['trk-live']);
    await p.reload({waitUntil:'load'}); await run(3000); const m=await E(()=>gpsTrack().length); if(m<n)throw new Error('back with '+m+' of '+n);
    await run(1500); eq(await E(()=>!!smoRun()&&!!document.querySelector('#cd_pause,#sr_stop')),true,'the ride is not on screen after the reload'); await finish(); eq((await E(()=>trackIds())).length,1);
  });
  await t('the workout deleted takes its track; erasing the rides takes the rest, a running way included',async()=>{
    const ext=await E(()=>acts()[0].ext); await E(id=>{const a=acts()[0];rmAct(a.id);save();return trackSweep(ST.extGone)},ext); await run(500); eq(await E(()=>trackIds()),[]);
    await E(()=>mapKvPut('trk-live',{ride:1,who:'',p:[{lat:1,lon:1}]})); await E(()=>trackWipe(false)); eq((await kv()).filter(k=>k!=='trk-own'),[]);
  });
  await t('no page error on the way',async()=>eq(errs,[]));
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
