/* The trainer in the app of the phone, from finding it to the saved ride (Ivan, 28 Dec: «коли вийдемо на застосунок, щоб все
   було вже готово … і коли його одобрили, щоб вже все працювало»).

   Real taps through the running app, native/phone-ble.js and a stand-in for the Bluetooth plugin that answers in bytes as a
   trainer does (test/fake-trainer.js). It is no trainer: what a real one does is checked by a person on the bike.
   Every ready bike workout is ridden whole by test/trainer-rides.test.js, a run of its own for its length; the watts it must
   hold are written out by hand below.

     node test/trainer-walk.test.js [part of a name]                                            */
const {boot}=require('./probe.js'), {install}=require('./fake-trainer.js');
let pass=0,fail=0; const RIDES='the whole of', only=process.argv[2]||'';
async function t(n,f){if(only?!n.includes(only):n.startsWith(RIDES))return;try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,3).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
/* threshold 250 W; [minutes, watts], the watts the middle of the step's range: 55–65 % → 60 % → 150 W */
const rep=(n,a)=>Array.from({length:n},()=>a).flat();
const PLAN={
  endurance:[[10,138],[60,175],[5,131]],
  recovery:[[30,125]],
  sweetspot:[[10,150],...rep(3,[[12,226],[5,131]]),[10,131]],
  threshold:[[10,150],...rep(2,[[20,244],[5,131]]),[10,131]],
  vo2:[[12,156],...rep(5,[[3,283],[3,131]]),[8,138]],
};
const ALL=['endurance','recovery','sweetspot','threshold','vo2'];
(async()=>{
  const open=(o)=>boot(Object.assign({lang:'en',seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'},wire:p=>install(p)},o||{}));
  let P=await open(); if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const E=(f,a)=>P.page.evaluate(f,a), tap=s=>P.page.click(s), run=async ms=>{while(ms>8000){const d=ms>30000?3000:1000;await P.page.clock.fastForward(d);ms-=d}await P.page.clock.runFor(Math.max(0,Math.round(ms)))}, text=id=>P.page.textContent('#'+id);
  /* a figure of the running workout stands on its tile (ui/play-tiles.js): the number, or the words in its place when there is none */
  const fig=k=>E(k=>{const e=document.querySelector('#view [data-plt^="'+k+'"]');return(e.querySelector('.plt-no')||e.querySelector('.plt-v b')).textContent},k);
  const top=()=>E(()=>NAV.length?NAV[NAV.length-1].screen:TAB);
  const clean=()=>E(()=>{closeSheet();ST.cal={};ST.stw=[];ST.draft=null;ST.activities=[];ST.settings.sportRun='';ST.profile.bw=[{date:today(),kg:84}];thrSet('power','bike',250,'2026-01-01');save();viewSet('sport.scope','bike');viewSet('trn.erg','1');
    Object.assign(__fake,{mode:'ok',legs:true,away:{},mute:{},pmK:0});__fake.log.length=0;__fake.asked.length=0;NAV=[];setTab('train');render()});
  const forget=()=>E(()=>{trnKnown().forEach(k=>trnForget(k.id))});
  const pair=async ids=>{await E(()=>{NAV=[];go('trn')});for(const id of ids){await tap('#trn_find');await run(900);await tap('[data-near]:has-text("'+id+'")');await run(1500)}};
  const lib=async i=>{await tap('#sportplan .k-row');await tap('.cal-tpl:nth-child('+(i+1)+')');await tap('#calw_now');await tap('#cd_kind');await tap('.cd-tile[data-k="bike"]')};
  const held=()=>E(()=>__fake.held), T=()=>E(()=>({ctl:TRNM.T&&TRNM.T.ctl,why:TRNM.T&&TRNM.T.why}));

  await t('nothing is asked of the phone before the person looks for a device; then the trainer and the strap are found, connected and remembered',async()=>{
    await clean(); await lib(3); eq(await E(()=>__fake.init),0,'the permission was asked too early');
    await tap('#cd_trn'); eq(await top(),'trn'); eq(await E(()=>__fake.init),0);
    await tap('#trn_find'); await run(1500); eq(await P.page.$$eval('[data-near] .k-label',a=>a.map(x=>x.textContent)),['Test Trainer','Test Strap','Test Treadmill','Test Rower','PM5 430000000','Test Pedals']);
    await tap('[data-near]:has-text("Test Trainer")'); await run(1500); await tap('[data-near]:has-text("Test Strap")'); await run(2500);
    eq(await P.page.$$eval('[data-st]',a=>a.map(x=>[x.querySelector('.k-label').textContent,x.dataset.st])),[['Test Trainer','on'],['Test Strap','on']]);
    eq([await text('trn_b0'),await text('trn_c0'),await text('trn_b1')],['120','90 rpm','140'],'live'); eq(await E(()=>__fake.asked),[],'the trainer was taken hold of before a ride');
    /* a treadmill and a rower (Ivan, 29 Dec: «Зараз data/trainer.js відкидає доріжку й гребний, це виправити»): connected and read, and
       never told anything; a bike ride does not list them */
    await tap('#trn_find'); await run(1200); await tap('[data-near]:has-text("Test Treadmill")'); await run(1500); await tap('#trn_find'); await run(1200); await tap('[data-near]:has-text("Test Rower")'); await run(2500);
    eq(await E(()=>trnKnown().map(k=>[k.name,k.fm])),[['Test Trainer','bike'],['Test Strap',''],['Test Treadmill','tread'],['Test Rower','row']]);
    eq(await P.page.$$eval('.trn-dv[data-st]',a=>a.map(x=>[x.querySelector('.k-label').textContent,x.dataset.st,x.dataset.k])).then(l=>l.slice(2)),[['Test Treadmill','on','kmh'],['Test Rower','on','w']]);
    eq([await text('trn_b2'),await text('trn_c2'),await text('trn_b3'),await text('trn_c3')],['10.5','2 %','230','28 /min'],'the treadmill: 10.5 km/h at 2 %; the rower: 230 W at 28 strokes a minute');
    eq(await E(()=>__fake.asked),[],'nothing was asked of the treadmill or the rower');
    /* a Concept2 PM5 (Ivan, 29 Dec: «Concept2 PM5 (RowErg, SkiErg, BikeErg): його власний протокол»): its own profile, read only; it
       says it sits on a ski machine, and the screen changes its picture by itself */
    await E(()=>{['TM-1','RW-1'].forEach(trnForget);__fake.c2k=128}); await tap('#trn_find'); await run(1500);
    eq(await P.page.textContent('[data-near]:has-text("PM5 430000000")').then(x=>/Rowing, ski or bike machine/.test(x)),true,'its kind before it is connected');
    await tap('[data-near]:has-text("PM5 430000000")'); await run(2500);
    eq(await E(()=>trnKnown().map(k=>[k.name,k.fm]).slice(2)),[['PM5 430000000','ski']]);
    eq([await text('trn_b2'),(await text('trn_c2')).split(' · ').slice(0,2)],['212',['14.4 km/h','26 /min']],'212 W at 4 m a second, 26 strokes a minute');
    eq(await E(()=>{const o=trnOf(TRNM.L,'C2-1',Date.now()),n=trnNowLive();return[o.w,o.spm,o.pace,n.w,n.by.w]}),[212,26,125,120,'TR-1'],'its own figures; the bike trainer beside it keeps the watts of a ride');
    eq(await E(()=>__fake.asked),[],'nothing was written to it');
    await E(()=>{trnForget('C2-1');__fake.c2k=0}); eq(await E(()=>trnKnown().length),2);
    await E(()=>navBack()); eq(await top(),'cready'); eq(await P.page.$$eval('.cd-ready [data-st]',a=>a.map(x=>x.dataset.st+' '+x.querySelector('.trn-st').textContent)),['on Connected 120 W · 90 rpm','on Connected 140 bpm · Battery 80 %']);
  });
  for(const [i,k] of ALL.entries())await t('the whole of '+k+': every step held at its watts, no jump over 50 W a second, and the ride is saved with them',async()=>{
    await clean(); if(!await E(()=>trnOnNow('ftms'))){await forget();await pair(['Test Trainer','Test Strap'])} await clean();
    await lib(i); await run(1000); await tap('#cd_start');
    const t0=await E(()=>smoRun().t0); let at=0;
    /* the trainer's own answer is looked at in the middle and at the end of every step */
    for(const [min,w] of PLAN[k]){const s=min*60;await run(t0+(at+s/2)*1000-await E(()=>Date.now()));eq(await held(),w,'the middle of the step at '+at/60+' min');
      eq(await text('trn_say'),'It holds '+w+' W'); await run(t0+(at+s-2)*1000-await E(()=>Date.now()));eq(await held(),w,'the end of the step at '+at/60+' min');at+=s}
    await run(4000); eq(await held(),null,'after the last step the pedals are free'); eq(await text('pl_name'),'Plan done');
    const log=await E(()=>__fake.log.filter(x=>x[1]===5)); log.forEach((x,j)=>{if(j&&x[2]-log[j-1][2]>50||j&&x[2]>log[j-1][2]&&x[0]-log[j-1][0]<1000)throw new Error('a jump: '+JSON.stringify([log[j-1],x]))});
    eq(await E(()=>!!__fake.on['TR-1']),true); await tap('#sr_stop'); await run(1500);
    eq(await E(()=>[__fake.ctl,__fake.held]),[false,null],'after Finish the trainer is its own');
    eq(await P.page.inputValue('#sr_hr'),'140'); if(!/By power/.test(await text('cd_kcals')))throw new Error('calories: '+await text('cd_kcals'));
    await tap('#sr_save'); await run(500);
    const a=await E(()=>{const a=acts()[0],l=loadOfAct(a);return{n:acts().length,s:[a.type,a.mach,a.dev,a.source,a.hr,a.cad],pw:a.pw,laps:(a.laps||[]).map(x=>[x.s,x.pw]),load:Math.round(l.load),src:l.src,cal:calStatus(calList()[0]),exp:a.ext}});
    eq([a.n,a.s,a.cal],[1,['spin','bike','Test Trainer','file',140,90],'done']);
    const sec=PLAN[k].reduce((s,x)=>s+x[0]*60,0), mean=PLAN[k].reduce((s,x)=>s+x[0]*60*x[1],0)/sec; if(Math.abs(a.pw-mean)>4)throw new Error('average '+a.pw+' W, the plan has '+Math.round(mean));
    if(k!=='recovery'){eq(a.laps.length,PLAN[k].length,'a lap a step');a.laps.forEach((l,j)=>{const w=PLAN[k][j];if(Math.abs(l[0]-w[0]*60)>3||Math.abs(l[1]-w[1])>5)throw new Error('lap '+(j+1)+' is '+l+', the step '+w)})}
    eq(await E(async()=>{const x=await traceGet(acts()[0]);return[!!x,!!x&&x.pw.length>1500,await photoGet('live:'+Date.parse('2026-12-28'))||null]}),[true,true,null],'the chart');
  });
  await t('the load moves the watts, Pause frees the pedals and Go takes them back, the switch lets go for good',async()=>{
    await clean(); if(!await E(()=>trnOnNow('ftms'))){await forget();await pair(['Test Trainer'])} await clean();
    await lib(3); await tap('#cd_start'); await run(6000); eq(await held(),150);
    await tap('#pl_more'); await run(1500); eq(await held(),158,'105 %'); await tap('#pl_less'); await run(1500); eq(await held(),150);
    await tap('#cd_pause'); await run(1500); eq(await held(),null,'paused'); eq(await text('trn_say'),'Paused: the pedals are free');
    await tap('#cd_pause'); await run(4000); eq(await held(),150);
    await E(()=>{__fake.legs=false}); await run(6000); eq(await held(),null,'nobody pedals'); eq(await text('trn_say'),'Start pedalling: it will hold 150 W');
    await E(()=>{__fake.legs=true}); await run(5000); eq(await held(),150);
    await tap('#pl_go'); await run(500); await tap('#trn_erg'); await run(1500); eq([await held(),await text('trn_say')],[null,'Off: the resistance is yours to set']);
    await run(5000); if(!(+await fig('w3')>100))throw new Error('no live watts with the switch off');
    await tap('#trn_erg'); await run(8000); eq(await held(),244);
  });
  await t('the link breaks in the middle of an interval: it is said, the ride goes on, and it is found again and holds the same watts',async()=>{
    await E(()=>{__fake.away['TR-1']=true;__fake.gone('TR-1')}); await run(700); if(!/Connection lost/.test(await text('trn_say')))throw new Error(await text('trn_say'));
    const at=await text('pl_past'); await run(20000); if(await text('pl_past')===at)throw new Error('the workout stood still'); eq(await fig('w3'),'No signal');
    await E(()=>{__fake.away={}}); await run(16000); eq([await held(),await text('trn_say')],[244,'It holds 244 W']);
    await E(()=>__fake.bluetooth('off')); await run(8000); eq(await held(),null); await E(()=>__fake.bluetooth('on')); await run(12000); eq(await held(),244,'after Bluetooth went off and on');
  });
  await t('the page is thrown away and opened again: the trainer is back by itself, and the seconds before are in the ride',async()=>{
    await run(12000); const n=await E(()=>TRNREC.s.length);
    await P.page.reload({waitUntil:'load'}); await run(12000); eq(await held(),244);
    /* kept every ten seconds, so ten at the most are gone, and twelve have passed since */
    const [first,m]=await E(()=>[TRNREC.s[0][0],TRNREC.s.length]); if(first>5||m<n)throw new Error('of '+n+' seconds '+m+' are left, from second '+first);
    await tap('#pl_go'); await run(6000); eq(await held(),131);
    await tap('#cd_pause'); await tap('#sr_stop'); await run(1500); eq(await E(()=>[__fake.held,__fake.ctl]),[null,false]);
    await tap('#sr_discard'); await tap('.btn.danger'); await run(500); eq(await E(()=>[acts().length,TRNREC]),[0,null],'thrown away');
  });
  await t('a minute after the last screen that needs them the devices are let go',async()=>{
    await E(()=>{NAV=[];setTab('food')}); await run(70000); eq(await E(()=>Object.keys(__fake.on)),[]); await E(()=>{NAV=[];go('trn')}); await run(4000); eq(await E(()=>!!__fake.on['TR-1']),true,'and come back');
  });
  await t('the light is green only while readings come: a strap that falls silent, is lost and comes back in the middle of a workout',async()=>{
    await clean(); await forget(); await pair(['Test Trainer','Test Strap']); await clean(); await lib(3); await tap('#cd_start'); await run(4000);
    const st=()=>E(()=>{const d=trnStatusOf('hr');return[d.st,trnNowLive().hr]}); eq(await st(),['on',140]);
    await E(()=>{__fake.mute['HR-1']=true}); await run(1000); eq((await st())[0],'on','its last reading was under 3 s ago: it comes every second, and the page adds its own time'); await run(3100); eq(await st(),['mute',null]); eq(await fig('hr'),'No signal','a frozen figure');
    await E(()=>{__fake.away['HR-1']=true;__fake.gone('HR-1')}); await run(2000); eq(await st(),['lost',null]); eq(await held(),150,'the trainer goes on');
    await E(()=>{__fake.away={};__fake.mute={}}); await run(12000); eq(await st(),['on',140]);
    await E(()=>{NAV=[];go('trn');__fake.bluetooth('off')}); await run(300); eq(await P.page.$$eval('.trn-dv .num',a=>a.map(x=>x.textContent)),['','','',''],'an old value beside a word that says it is not connected');
    await E(()=>{__fake.bluetooth('on')}); await run(12000);
    await E(()=>{ST.settings.sportRun='';NAV=[];render()}); await run(2000);
  });
  await t('watts from the trainer and from the pedals: the pedals at first, the trainer once it is chosen, and the choice is there after a reload',async()=>{
    await clean(); await forget(); await pair(['Test Trainer','Test Pedals']); await run(2000);
    const who=()=>E(()=>[trnNowLive().w,trnStatusOf('w').name]); eq(await who(),[210,'Test Pedals']);
    await tap('.k-chip:has-text("Trainer")'); await run(600); eq(await who(),[120,'Test Trainer']);
    await P.page.reload({waitUntil:'load'}); await run(500); await E(()=>{NAV=[];go('trn')}); await run(9000); eq(await who(),[120,'Test Trainer']);
    await E(()=>{__fake.away['TR-1']=true;__fake.gone('TR-1')}); await run(4000); eq(await who(),[210,'Test Pedals'],'gone: the other one'); await E(()=>trnSrcSet('w',''));
  });
  await t('pedals and a trainer that disagree by a tenth: the pedals show the step, the trainer is asked for what it must read for that (power match)',async()=>{
    /* threshold workout, warm-up 150 W. The pedals read the trainer's watts / 1.1. Without power match the trainer holds 150 and the
       pedals, which are what is shown and saved, say 136. With it: 150 × 1.1 = 165 asked of the trainer, the pedals say 150. */
    await clean(); await forget(); await pair(['Test Trainer','Test Pedals']); await clean(); await E(()=>{__fake.pmK=1.1});
    await lib(3); await tap('#cd_start'); await run(4000); eq(await held(),150,'before it has learnt, the target goes as it is');
    await run(40000); const h=await held(); if(!(Math.abs(h-165)<=1))throw new Error('the trainer holds '+h+', expected 165 ± 1 (the pedals report whole watts)');
    const w=await E(()=>[trnNowLive().w,trnStatusOf('w').name]); if(!(Math.abs(w[0]-150)<=1&&w[1]==='Test Pedals'))throw new Error('shown '+JSON.stringify(w)); eq(await text('trn_say'),'It holds 150 W','the words say the pedals\' watts, not the trainer\'s 165');
    await E(()=>trnSrcSet('w','ftms')); await run(8000); eq(await held(),150,'the trainer chosen for the watts: nothing to match'); await E(()=>trnSrcSet('w',''));
    await tap('#cd_pause'); await tap('#sr_stop'); await run(1000); await E(()=>{ST.settings.sportRun='';NAV=[];render()});
  });
  for(const [mode,word] of [['refuse',/does not let the app/],['never',/does not let the app/],['silent',/does not answer/],['sensor',/cannot hold watts/]])await t('a trainer that says no ('+mode+'): it is said plainly, and the ride goes on and is saved with its watts',async()=>{
    await clean(); await forget(); await E(m=>{__fake.mode=m},mode); await pair(['Test Trainer']); await clean(); await E(m=>{__fake.mode=m},mode);
    await lib(4); await tap('#cd_start'); await run(25000); if(!word.test(await text('trn_say')))throw new Error('it says: '+await text('trn_say'));
    eq(await E(()=>__fake.log.length),0,'something was held'); const asked=await E(()=>__fake.asked.length); await run(60000); eq(await E(()=>__fake.asked.length),asked,'it keeps asking');
    eq(await fig('w3'),'120'); await tap('#cd_pause'); await tap('#sr_stop'); await tap('#sr_save'); await run(300);
    const pw=await E(()=>acts()[0].pw); if(!(pw>115&&pw<=120))throw new Error('saved with '+pw+' W');
  });
  await t('Bluetooth off, and not allowed: said, with the way to the settings',async()=>{
    await clean(); await forget(); await E(()=>{__fake.bt='off';TRNM.bt='';NAV=[];go('trn')}); await tap('#trn_find'); await run(300);
    if(!/Bluetooth is off/.test(await P.page.textContent('.trn-b')))throw new Error('off is not said'); await E(()=>__fake.bluetooth('on')); await run(300); if(await P.page.$('.trn-b #trn_set'))throw new Error('it still says off');
    await P.close(); P=await open({wire:async p=>{await install(p,'android');await p.addInitScript(()=>{__fake.bt='denied'})}}); await clean(); await E(()=>{__fake.bt='denied';NAV=[];go('trn')}); await tap('#trn_find'); await run(300);
    if(!/not allowed/.test(await P.page.textContent('.trn-b')))throw new Error('denied is not said'); await tap('#trn_set'); eq(await E(()=>__fake.settings),1);
    await E(()=>{__fake.bt='on';NAV=[];go('trn')}); await run(300);
  });
  await t('Android: a quiet notification holds the ride while it runs, and goes with it',async()=>{
    await clean(); await E(()=>{TRNM.bt='on'}); await pair(['Test Trainer']); await clean(); await lib(1); eq(await E(()=>__fake.hold),null); await tap('#cd_start'); await run(1500);
    eq((await E(()=>__fake.hold)).title,'Your ride is on'); await tap('#cd_pause'); await tap('#sr_stop'); await run(1000); eq(await E(()=>__fake.hold),null);
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close();
  P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{viewport:{width:390,height:844},serviceWorkers:'block'}});
  await t('the website: no trainer anywhere, and the row in Sport is the one it was',async()=>{
    await E(()=>{viewSet('sport.scope','bike');NAV=[];setTab('train');render()}); eq(await E(()=>[trnLink(),!!document.getElementById('cd_trn'),[...document.querySelectorAll('#sportplan .k-row[disabled]')].length]),[null,false,1]);
    await E(()=>cardioOpen({k:'bike'})); eq(await P.page.$('#cd_trn'),null); await tap('#cd_start'); await run(3000); eq([await P.page.$('.trn'),await E(()=>TRNREC)],[null,null]); eq(P.errors,[]);
  });
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
