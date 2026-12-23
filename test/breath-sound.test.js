/* OVERHUMAN — breathing is heard and, where the phone can, felt (ui/breath.js, ui/sounds.js). Ivan, 22 Dec, on an
   iPhone: «немає звуку і вібрації».

   What silenced it, each held here: the page asked for an 'ambient' sound, which an iPhone's silent switch mutes; a
   sound iOS woke later than a quarter of a second after Start skipped the whole first part of the breath; one iOS had
   stopped (a reload, a call, the background) never came back; and the air was about -33 dBFS. The measure of loud
   enough is the app's own rest signal, a sine of peak 0.25: 20·log10(0.25/√2) = -15 dBFS; the breath may be at most
   10 dB under it, so -25, through a phone's speaker, taken here as nothing below 500 Hz (24 dB an octave).
   navigator.audioSession is Safari's alone, so a plain object with its one field stands in for it.

     node test/breath-sound.test.js                                                                            */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' expected '+y+', got '+x)};
const ok=(c,m)=>{if(!c)throw new Error(m)};
const SAFARI=page=>page.addInitScript(()=>{Object.defineProperty(navigator,'audioSession',{value:{type:'auto'},configurable:true})});
const FRESH="ST.settings.sportRun='';viewSet('breath.pat','box');viewSet('breath.mute',0);viewSet('breath.snd','breath');TAB='train';NAV=[{screen:'breath'}]";
(async()=>{
  const p=await boot({lang:'en',seed:'lifter',wire:SAFARI,page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const E=(f,a)=>p.page.evaluate(f,a), wait=ms=>p.page.waitForTimeout(ms), type=()=>E(()=>navigator.audioSession.type);
  const start=async()=>{await p.screen(FRESH,'#br_start');await p.tap('#br_start');await wait(500);ok(await E(()=>SNDAC.state)==='running','ASSUMPTION BROKEN: no sound context runs here')};

  await t('with the phone on silent the session is heard, and a pause, the sound button and the end give the phone back',async()=>{
    await start(); is(await type(),'playback','running:');
    await p.tap('#br_pause'); is(await type(),'ambient','paused:');
    await p.tap('#br_pause'); is(await type(),'playback','going on:');
    await p.tap('#br_snd'); is(await type(),'ambient','silenced:');
    await p.tap('#br_snd'); is(await type(),'playback','sound on again:');
    await p.tap('#br_stop'); is(await type(),'ambient','finished:');
  });
  await t('the end of a rest during a session does not mute it, and after it signals are ambient as before',async()=>{
    await start(); await E(()=>sndPlay('rest','beep')); is(await type(),'playback','in the session:');
    await E("ST.settings.sportRun='';save();NAV=[];render()"); await wait(150); await E(()=>sndPlay('rest','beep')); is(await type(),'ambient','after it:');
  });
  await t('a session with the sound off never takes the phone\'s sound',async()=>{
    await p.screen(FRESH.replace("'breath.mute',0","'breath.mute',1"),'#br_start'); await p.tap('#br_start'); await wait(300); is(await type(),'ambient');
  });
  await t('tapping a sound plays it as the session will, then gives the phone back',async()=>{
    await p.screen(FRESH,'#br_start'); await E(()=>[...document.querySelectorAll('#view button')].find(b=>b.textContent==='Breath').click()); await wait(200);
    is([await type(),await E(()=>!!BRV)],['playback',true]); await wait(6600); is([await type(),await E(()=>!!BRV)],['ambient',false]);
  });
  await t('a sound that wakes a second after Start still joins the first breath in',async()=>{
    await start(); await E(()=>{ST.settings.sportRun='';save();NAV=[{screen:'breath'}];render()});
    const first=await E(async()=>{
      const real=brVoice, calls=[]; window.brVoice=function(a,k){const v=real(a,k),c=v.cycle;v.cycle=function(at,ph,gone){calls.push(ph[0].k);return c(at,ph,gone)};return v};
      const res=SNDAC.resume.bind(SNDAC); await SNDAC.suspend(); SNDAC.resume=()=>new Promise(o=>setTimeout(()=>res().then(o),1000));
      brStart(); await new Promise(o=>setTimeout(o,1700)); delete SNDAC.resume; window.brVoice=real; return calls[0]||'nothing'});
    is(first,'in');
  });
  await t('sound iOS has stopped: the screen asks for a tap, and a tap anywhere brings it back',async()=>{
    await start(); await E(()=>SNDAC.suspend()); await wait(1500);
    ok(/tap the screen/i.test(await E(()=>document.querySelector('#view').innerText)),'nothing says the sound is held');
    await p.page.touchscreen.tap(195,300); await wait(500);
    is([await E(()=>SNDAC.state),await E(()=>!!BRV)],['running',true]);
    ok(!/tap the screen/i.test(await E(()=>document.querySelector('#view').innerText)),'it still asks');
  });
  await t('a context a call has interrupted is woken like a suspended one',async()=>{
    is(await E(()=>{let n=0;Object.defineProperty(SNDAC,'state',{get:()=>'interrupted',configurable:true});SNDAC.resume=()=>{n++};sndCtx();delete SNDAC.state;delete SNDAC.resume;return n}),1);
  });
  const L=await E(async()=>{
    const SR=44100, out=[], db=x=>10*Math.log10(x);
    for(const kind of ['breath','bowls'])for(const sec of BREATHS.map(b=>b.sec)){
      const T=brCycle(sec), go=async phone=>{
        const ac=new OfflineAudioContext(2,SR*T,SR); let to=ac.destination;
        if(phone){const f=[0,1].map(()=>{const x=ac.createBiquadFilter();x.type='highpass';x.frequency.value=500;return x});f[0].connect(f[1]);f[1].connect(ac.destination);Object.defineProperty(ac,'destination',{value:f[0]})}
        brVoice(ac,kind).cycle(.01,brPhases(sec)); return(await ac.startRendering()).getChannelData(0)};
      const full=await go(false), ph=await go(true); let peak=0; full.forEach(x=>{peak=Math.max(peak,Math.abs(x))});
      const w=Math.round(.4*SR); let at=0;
      const parts=sec.map((d,i)=>{const a=Math.round(at*SR),b=Math.round((at+d)*SR);at+=d;let m=0;for(let s=a;d&&s+w<=b;s+=w>>2){let e=0;for(let j=s;j<s+w;j++)e+=ph[j]*ph[j];m=Math.max(m,e/w)}return d?Math.round(db(m)):null});
      out.push({kind,sec:sec.join('-'),peak:Math.round(20*Math.log10(peak)*10)/10,parts})}
    return out});
  await t('every part of a breath is loud enough on a phone, and nothing clips',async()=>{
    L.forEach(x=>{console.log('       '+x.kind+' '+x.sec+': '+x.parts.filter(v=>v!==null).join(' / ')+' dBFS on a phone, peak '+x.peak);});
    L.forEach(x=>{x.parts.forEach(v=>ok(v===null||v>=-25,x.kind+' '+x.sec+' is '+v+' dBFS'));ok(x.peak<=-1,x.kind+' '+x.sec+' peaks at '+x.peak)});
  });
  await t('in, hold and out are three different taps on a phone that vibrates',async()=>{
    const v=await E(()=>{const got=[];Object.defineProperty(navigator,'vibrate',{value:x=>{got.push(JSON.stringify(x));return true},configurable:true});
      const el=n=>{ST.settings.sportRun='meditate@'+(Date.now()-n)+'@0@box-5';BRL.ph={in:'h2',h1:'in',ex:'h1'}[brAt([4,4,4,4],n/1000).k];brTick()};
      ST.settings.sportRun='meditate@'+Date.now()+'@0@box-5';NAV=[{screen:'srun'}];render();got.length=0;el(17000);el(21000);el(25000);return got});
    ok(v.length===3&&new Set(v).size===3,JSON.stringify(v));
  });
  await t('nothing threw',async()=>ok(p.clean(),p.errors.join(' ; ')));
  await p.close();

  /* An iPhone: no navigator.vibrate. The system switch is flipped at the change of phase, and nothing breaks if iOS ignores it. */
  const i=await boot({lang:'uk',seed:'lifter',wire:async pg=>{await SAFARI(pg);await pg.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'vibrate',{value:undefined})})},
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'}});
  await t('on an iPhone the tick is tried at the change of phase and disturbs nothing',async()=>{
    await i.screen("ST.settings.sportRun='meditate@'+(Date.now()-3000)+'@0@box-5';TAB='train';NAV=[{screen:'srun'}]",'#br_pause');
    const n=await i.page.evaluate(()=>new Promise(o=>{let n=0;new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(e=>{if(e.querySelector&&e.querySelector('input[switch]'))n++}))).observe(document.head,{childList:true});setTimeout(()=>o(n),1800)}));
    is(n,1); ok(i.clean(),i.errors.join(' ; ')); is(await i.page.evaluate(()=>!!document.querySelector('#br_pause')),true);
  });
  await i.close();
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
