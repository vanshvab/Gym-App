/* The voice coach in the running app (ui/voice-coach.js): a walk recorded with the phone's GPS, a ride's settings, the switch.
   Ivan, 29 Dec 2026: «Ой, давай зробимо. Постав його як план, і щоб не забулося і не загубилося.»

   The GPS stands where the browser's does and says where a real walk went (test/fixtures/rides/track.gpx.gz, GPSBabel's sample,
   13.7 km in two hours). speechSynthesis is replaced by one that behaves like the browser's: one sentence at a time, its end
   comes when it has been said (here 60 ms a character). What is checked is what a person would hear, and when.

     node test/voice-coach.test.js                                                                                    */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot}=require('./probe.js');
const FIX=[...zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures','rides','track.gpx.gz'))).toString().matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)">\s*<ele>([^<]+)<\/ele>\s*<time>([^<]+)</g)].map(m=>[Date.parse(m[4]),+m[1],+m[2],+m[3]]);
let pass=0,fail=0; const LANG=process.env.VC_LANG||'en';
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,4).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
const gps=fix=>{
  /* as the browser's: each watch has its id and clearWatch(id) stops that one only (the start screen's wait for a fix and the
     workout's own watch can stand together, ui/cardio.js cardioGpsWarm) */
  const G=window.__gps={on:false,fix:fix,at:0}; let cb=null,W={},WI=0, n=0;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(){},clearWatch(i){delete W[i];if(!Object.keys(W).length){cb=null;G.on=false}},
    watchPosition(ok){G.on=true;W[++WI]=ok;cb=x=>Object.values(W).forEach(f=>f(x));G.at=Date.now();n=0;return WI}}});
  setInterval(()=>{if(!cb)return;const t=Date.now()-G.at;while(n<fix.length&&fix[n][0]-fix[0][0]<=t){const f=fix[n++];cb&&cb({timestamp:G.at+f[0]-fix[0][0],coords:{latitude:f[1],longitude:f[2],accuracy:5,altitude:f[3],altitudeAccuracy:4,speed:null}})}},500);
  /* the browser's speech: one sentence at a time; what was said, with the page's clock and the metres the app had then */
  const S=window.__said=[]; let cur=null;
  window.SpeechSynthesisUtterance=function(x){this.text=x};
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
    speak(u){if(cur)throw new Error('spoke over a sentence');cur=u;let m=null;try{m=Math.round(pltSrc(smoRun(),null).live.m)}catch(e){}
      S.push({at:Date.now(),text:u.text,m:m});setTimeout(()=>{if(cur===u){cur=null;u.onend&&u.onend({})}},u.text.length*60)},
    cancel(){const u=cur;cur=null;if(u&&u.onerror)u.onerror({})}}});
};

(async()=>{
  const P=await boot({lang:LANG,seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{colorScheme:'dark',viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'},
    wire:async p=>{await p.addInitScript(gps,FIX)}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, errs=[]; p.on('pageerror',e=>errs.push(e.message));
  const E=(f,a)=>p.evaluate(f,a);
  const run=async ms=>{while(ms>8000){const d=ms>30000?3000:1000;await p.clock.fastForward(d);ms-=d}await p.clock.runFor(Math.max(0,Math.round(ms)))};
  const clean=()=>E(()=>{GPS_OPEN=true;closeSheet();ST.cal={};ST.draft=null;ST.settings.sportRun='';ST.settings.view={};save();NAV=[];setTab('train');render();__said.length=0});
  const start=async k=>{await E(k=>{NAV=[];go('cready',{k:k,mode:cardioDef(k).mode})},k);await run(300);await p.click('#cd_start');await run(1200)};

  await t('a walk: it says it started, then each kilometre once, in order, when the app has walked it',async()=>{
    await clean(); await start('walk'); await run(80*60e3);
    const s=await E(()=>__said.slice());
    eq(s[0].text,LANG==='en'?'Started.':'Почали.','the first sentence');
    const km=s.filter(x=>/Kilometre|Кілометр/.test(x.text));
    if(km.length<2)throw new Error('two kilometres in 80 minutes of the walk, heard '+JSON.stringify(s.map(x=>x.text)));
    km.forEach((x,i)=>{
      if(!new RegExp('^(Kilometre|Кілометр) '+(i+1)+'\\.').test(x.text))throw new Error('kilometre '+(i+1)+' said as '+x.text);
      /* said within the beat and a half after the app's own distance passed the kilometre (a beat is 1 s; at 1.9 m/s that is under 6 m) */
      if(!(x.m>=(i+1)*1000&&x.m<(i+1)*1000+30))throw new Error('kilometre '+(i+1)+' said at '+x.m+' m');
    });
    if(LANG==='en')eq(/^Kilometre 1\. \d+ \d\d per kilometre\. Time: \d+ minutes? \d+ seconds?\.$/.test(km[0].text),true,km[0].text);
  });
  await t('a pause is said, and so is going on; no kilometre while paused',async()=>{
    const n=await E(()=>__said.length);
    await E(()=>cardioTurn()); await run(4000); await E(()=>cardioTurn()); await run(4000);
    eq(await E(n=>__said.slice(n).map(x=>x.text),n),LANG==='en'?['Paused.','Resumed.']:['Пауза.','Продовжуємо.']);
  });
  await t('the voice switched off: nothing more is said, and the switch is still off after a reload',async()=>{
    await E(()=>{voiceSheet('walk')}); await run(300);
    await p.click('#vc_sheet [role=switch]'); await run(300);
    const n=await E(()=>__said.length); await run(15*60e3); eq(await E(n=>__said.length-n,n),0,'sentences after the switch');
    await p.reload(); await run(1500); eq(await E(()=>voiceOn()),false);
  });
  await t('one tap on the row turns the voice coach off mid-walk: silence at once, its settings row gone, still off after a reload',async()=>{
    await clean(); await E(()=>{viewSet('ride.voice','1')}); await start('walk'); await run(3000);
    await E(()=>go('pset',{k:'walk'})); await run(400);
    eq(await E(()=>!!document.querySelector('.vc-more')),true,'the settings row while on');
    await E(()=>{__said.length=0;voiceSay('Kilometre 9.',{prio:4,kind:'split'})});
    await p.click('#vc_row [role=switch]'); await run(300);
    eq(await E(()=>[voiceOn(),!!document.querySelector('.vc-more'),!!VSAYQ.now]),[false,false,false],'off, row gone, nothing speaking');
    await run(15*60e3); eq(await E(()=>__said.filter(x=>x.text!=='Kilometre 9.').length),0,'nothing said after the tap');
    await p.reload(); await run(1500); eq(await E(()=>voiceOn()),false,'still off');
    await E(()=>{viewSet('ride.voice','1')});
  });
  await t('a ride: every 5 km by default, its speed and power, a choice of 1, 5 and 10 km that is kept',async()=>{
    await clean(); await E(()=>{viewSet('ride.voice','1');voiceSheet('ride')}); await run(300);
    eq(await E(()=>[...document.querySelectorAll('#seg-vc_every [role=tab], #seg-vc_every button')].map(b=>b.textContent.trim())),LANG==='en'?['1 km','5 km','10 km']:['1 км','5 км','10 км']);
    eq(await E(()=>vcEvery('ride')),5000);
    await p.click('#seg-vc_every button:nth-of-type(1)'); await run(300); eq(await E(()=>vcEvery('ride')),1000);
    eq(await E(()=>!!document.querySelector('#vc_sheet [onclick*="power"]')),true,'power on a ride');
    eq(await E(w=>voiceRow('ride').includes(w),LANG==='en'?'Every 1 km':'Кожен 1 км'),true,'the row says what was chosen');
    eq(await E(()=>[voiceRow('pool'),voiceRow('ski')]),['',''],'no voice in a pool or on snow');
  });
  await t('the example is heard at once',async()=>{
    await E(()=>{__said.length=0}); await p.click('#vc_listen'); await run(200);
    eq(await E(()=>__said.map(x=>x.text)),LANG==='en'?['1 kilometre. 28 kilometres an hour. Time: 2 minutes 9 seconds. Heart rate 152. Power 210 watts.']:['1 кілометр. 28 кілометрів на годину. Час: 2 хвилини 9 секунд. Пульс 152. Потужність 210 ват.']);
  });
  if(errs.length){fail++;console.log('FAIL page errors: '+errs.slice(0,3).join(' | '))}
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
