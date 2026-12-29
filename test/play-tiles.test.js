/* The live screen with figures on it (Ivan, 28 Dec: «не видно ні пульсу, нічого», «щоб вони могли запускати і бачити все, що можна
   бачити на Garmin комп'ютері»): a planned workout with a trainer and a strap, and a free ride with the phone's GPS alone.

   Real taps through the running app. The devices are test/fake-trainer.js; the GPS stands where the browser's does and says where
   a real ride of a Garmin Edge went (test/fixtures/rides). Neither is a phone on a handlebar: that is checked by a person.

     node test/play-tiles.test.js [part of a name]        SHOTS=<folder> keeps a picture of every screen            */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot}=require('./probe.js'), {install}=require('./fake-trainer.js');
const FIX=[...zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures','rides','edge1000-pulse.gpx.gz'))).toString().matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)">\s*<ele>([^<]+)<\/ele>\s*<time>([^<]+)</g)].map(m=>[Date.parse(m[4]),+m[1],+m[2],+m[3]]);
let pass=0,fail=0; const only=process.argv[2]||'', SHOTS=process.env.SHOTS||'', LANG=process.env.PLT_LANG||'en', THEME=process.env.PLT_THEME||'dark', W=+process.env.PLT_W||390, H=+process.env.PLT_H||844;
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
  const pair=async ids=>{await E(()=>{NAV=[];go('trn')});for(const id of ids){await tap('#trn_find');await run(900);await tap('[data-near]:has-text("'+id+'")');await run(1500)}};
  const start=async(k,tpl)=>{await E(([k,tpl])=>{NAV=[];go('cready',{k:k,mode:cardioDef(k).mode,plan:tpl?calPut({date:today()},{id:'w1',name:'',sport:'bike',steps:stwFromTpl(tpl,'bike').steps}).id:undefined})},[k,tpl]);await run(300);await tap('#cd_start');await run(1200)};
  const tiles=()=>p.$$eval('#view .plts .plt',l=>l.map(e=>e.dataset.plt+':'+e.dataset.st));
  const page=async k=>{await tap('.plt-dots [data-page="'+k+'"]');await run(600)};

  await t('a planned workout with a trainer and a strap: watts, pulse and its zone, cadence and the average of the step, against the target',async()=>{
    await clean(); await pair(['Test Trainer','Test Strap']); await run(2000); await shot('t0-sens'); await E(()=>{NAV=[];go('cready',{k:'ride',mode:'bike'});go('pset',{k:'ride'})}); await run(500); await shot('t0-set'); await start('bike','threshold'); await run(620e3);
    eq(await tiles(),['w3:on','hr:on','rpm:on','wStep:on']); const w=+(await text('plt_v0')); if(w<235||w>253)throw new Error('244 W is held, the tile says '+w);
    /* 140 of 180 is 78 %, zone 3 */
    eq([await text('plt_v1'),await text('plt_s1'),await text('plt_v2')],LANG==='en'?['140','Zone 3','90']:[await text('plt_v1'),await text('plt_s1'),'90']); if(LANG==='en')eq(await text('plt_s0'),'on target');
    eq(await E(()=>[!!document.getElementById('pl_feel'),!!document.getElementById('trn_erg'),document.querySelector('#plt_state .trn-l').className]),[false,true,'trn-l ok']); await shot('t1-plan');
  });
  await t('nothing on the screen moves while the digits change',async()=>{
    const box=()=>E(()=>[...document.querySelectorAll('.plr>*,.plt,.plt-v small,#pl_past,#pl_left')].map(e=>{const r=e.getBoundingClientRect();return[Math.round(r.x),Math.round(r.y),e.tagName==='SMALL'?0:Math.round(r.height)]}).join(' '));
    const a=await box(); await E(()=>{__fake.legs=false}); await run(6000); eq(await text('plt_v0'),'0'); eq(await box(),a); await E(()=>{__fake.legs=true}); await run(6000);
  });
  await t('the pages: the pulse with the time in each zone, the big numbers; a swipe turns them, but not from the left edge',async()=>{
    await page('hr'); eq([await text('plt_h_hr'),await E(()=>document.querySelector('.plt-zl[data-on="true"] b').textContent)],['140','3']);
    /* 162 = 90 % of 180: zone 4 is 144 to 161 */
    eq(await E(()=>document.querySelectorAll('.plt-zl')[1].children[2].textContent),'144–161'); await shot('t2-hr');
    await page('big'); eq(await E(()=>document.querySelectorAll('.plt-bigs>div').length),3); await shot('t3-big');
    const swipe=(x0,x1)=>E(([a,b])=>{const el=document.querySelector('.plr'),t=x=>new Touch({identifier:1,target:el,clientX:x,clientY:300});el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[t(a)],changedTouches:[t(a)]}));el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[t(b)]}))},[x0,x1]), at=()=>E(()=>document.querySelector('.plr').dataset.page);
    await swipe(10,250); eq(await at(),'big','the left edge is for Back'); await swipe(100,250); eq(await at(),'hr'); await swipe(100,300); eq(await at(),'main'); eq(await text('pl_big')!=null,true);
  });
  await t('the strap goes: no last number, the words say so, and its tile keeps its place; back again by itself',async()=>{
    await E(()=>{__fake.away['HR-1']=1;__fake.gone('HR-1')}); await run(5000); eq(await tiles(),['w3:on','hr:lost','rpm:on','wStep:on']); eq(await text('plt_v1'),'');
    eq(await E(()=>document.querySelector('#plt_state .trn-l').className),'trn-l bad'); await shot('t4-lost'); if(SHOTS){await p.setViewportSize({width:H,height:W});await shot('t4-side');await p.setViewportSize({width:W,height:H})} await E(()=>{__fake.away={}}); await run(12000); eq((await tiles())[1],'hr:on');
  });
  await t('the tiles changed while it runs, with Pause at hand; a reload later they are as chosen and the workout goes on',async()=>{
    await tap('#plt_open'); await run(400); eq(await E(()=>!!document.getElementById('cd_pause')),true); await shot('t5-edit');
    await tap('#plt_2'); await run(200); await tap('.plt-gs .k-chip:has-text("'+(LANG==='en'?'Time':'Час')+'")'); await run(200); await tap('[data-fid="clock"]'); await run(200); {await p.locator('#view .plt[data-n="0"]').evaluate(e=>e.scrollIntoView({block:'center'}));await run(300);const c=async n=>{const b=await p.locator('#view .plt[data-n="'+n+'"] .plt-l').boundingBox();return[b.x+b.width/2,b.y+b.height/2]},a=await c(3),b=await c(0);await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(a[0]-20,a[1]-20);await p.mouse.move(b[0],b[1]+20);await p.mouse.up();await run(300)} eq(await E(()=>plfLayout('bike').ids.slice(0,4)),['wStep','w3','hr','clock']); await tap('#plt_was'); eq(await E(()=>plfLayout('bike').own),false,'as it was');
    await tap('#plt_2'); await run(200); await tap('.plt-gs .k-chip:has-text("'+(LANG==='en'?'Time':'Час')+'")'); await run(200); await tap('[data-fid="clock"]'); await run(200); await tap('[data-cn="6"]'); await run(200);
    await tap('#plt_set2'); await run(400); await tap('[data-scr="dim"]'); await run(200); await shot('t5-set'); await tap('.k-back'); await run(600); await tap('#plt_done'); await run(600); eq(await tiles(),['w3:on','hr:on','clock:on','wStep:on','spd:on','dist:on']);
    const t0=await E(()=>smoRun().t0); await p.clock.runFor(1000); await p.reload(); await p.waitForFunction(()=>typeof smoRun==='function'&&!!smoRun()); await E(()=>{GPS_OPEN=true}); await E(()=>{if(NAV[NAV.length-1]?.screen!=='srun')go('srun')}); await run(3000);
    eq((await tiles()).map(x=>x.split(':')[0]),['w3','hr','clock','wStep','spd','dist']); eq(await E(()=>smoRun().t0),t0);
  });
  await t('on its side: the step, three figures and the buttons, nothing over anything and nothing past the edge',async()=>{
    await tap('.plt-dots [data-page="main"]'); await run(500); await p.setViewportSize({width:H,height:W}); await run(300);
    const bad=await E(()=>{const ink=e=>{const r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();return{n:e.id||e.className,l:b.left,r:b.right,t:b.top,b:b.bottom}};
      const l=[...document.querySelectorAll('#view .plr-big,#view .plt-v,#view .plt-no,#view .plr-x,#view .k-bar>.k-btn')].filter(e=>e.getClientRects().length).map(e=>/k-btn|plr-x/.test(e.className)?(b=>({n:e.id,l:b.left,r:b.right,t:b.top,b:b.bottom}))(e.getBoundingClientRect()):ink(e)), out=[l.length];
      l.forEach((a,i)=>{if(a.l<0||a.r>innerWidth||a.t<0||a.b>innerHeight)out.push('edge '+a.n);l.slice(i+1).forEach(b=>{if(a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1)out.push(a.n+' over '+b.n)})});return out});
    await p.setViewportSize({width:W,height:H}); await run(300); eq(bad,[6]);
  });
  await t('goes dark after 15 seconds; the touch that wakes it taps nothing',async()=>{
    const dark=()=>E(()=>document.documentElement.classList.contains('plr-dark')); await tap('.plt-dots [data-page="main"]'); await run(1000); eq(await dark(),false); await run(15000); eq(await dark(),true);
    const b=await p.locator('#cd_pause').boundingBox(); await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2); await run(300); eq([await dark(),await E(()=>!!smoRun().tp)],[false,false],'the first touch only wakes');
  });
  await t('every figure of the list can be found by name and put on the tile',async()=>{
    await tap('#plt_open'); await run(300); await tap('#plt_fav'); await tap('#plt_all'); await run(500); eq(await E(()=>NAV[NAV.length-1].screen),'search'); await tap('#sres [data-g="hr"]'); await run(300); eq(await E(()=>document.querySelectorAll('#sres .plt-in [data-fid]').length),+(await p.textContent('#sres [data-g="hr"] i'))); await shot('t6-all');
    await p.fill('#sq',LANG==='en'?'close to':'близько'); await run(500); eq(await p.$$eval('#sres [data-fid]',l=>l.map(e=>e.dataset.fid)),['hrThr','wThr']); await tap('#sres [data-fid="hrThr"]'); await run(500);
    eq(await E(()=>[NAV[NAV.length-1].screen,plfLayout('bike').ids[0]]),['ptiles','hrThr']); await tap('#plt_reset'); await run(200); await E(()=>pltFavTap(plfFavs()[0])); eq(await E(()=>plfLayout('bike').own),false);
  });
  await t('a free ride on GPS alone: speed, distance, laps, a pause at a stop, and it is saved with its metres',async()=>{
    await forget(); await clean(); await run(4000); await start('ride'); /* 30 s in, the file rides at 25-28 km/h for ten seconds either side; at 20 s it came out of a corner at
      6.7-13 km/h (15-20 s into the file), and a busy machine a second late read 9.6 (main, 29 Dec) */ await run(30000); eq(await E(()=>[__gps.on,document.querySelector('.plr-free').dataset.page]),[true,'main']);
    const v=parseFloat((await E(()=>(document.querySelector('#view :is(#plt_hv,#plt_v0)')||{}).textContent)).replace(',','.')); /* the first field: the big figure, or the first tile under the map */ if(!(v>10&&v<40))throw new Error('speed '+v); await shot('t7-free'); if(SHOTS){await p.setViewportSize({width:H,height:W});await shot('t7-side');await p.setViewportSize({width:W,height:H})} await tap('#plt_lap'); await run(15000); await page('laps'); eq(await E(()=>document.querySelectorAll('.plt-laps tbody tr').length),2); await shot('t8-laps');
    /* the file ends after 115 seconds; the rider stands from then on */
    await run(100e3); eq(await E(()=>[!!smoRun().tp,smoRun().c.auto]),[true,1],'standing pauses it'); const m=await E(()=>TRNREC.s[TRNREC.s.length-1][6]); if(!(m>560&&m<700))throw new Error('the Garmin counted 581 m without the gap, the phone '+m);
    if(await E(()=>/"l(at|on)"|52\.1/.test(JSON.stringify([ST,TRNREC,localStorage]))))throw new Error('a position is kept');
    await tap('#sr_stop'); await run(800); eq(await E(()=>__gps.on),false,'GPS is off once it ends'); await tap('#sr_save'); await run(600);
    const a=await E(()=>{const a=acts()[0],l=a.laps||[];return{is:[a.type,a.source,l.length],dist:a.dist,laps:l.reduce((s,x)=>s+(x.km||0),0)}}); eq(a.is,['bike','file',2]); if(Math.abs(a.dist-m/1000)>.011||Math.abs(a.laps-a.dist)>.02)throw new Error('saved '+JSON.stringify(a)+' of '+m+' m');
  });
  await t('before a ride: a ready set and Start on one screen; a page of another module stands outdoors on a bike alone, once it is switched on',async()=>{
    await clean(); await E(()=>{PLT_EXTRA={name:()=>'X page',html:()=>'<p id="xx">x</p>'};NAV=[];go('cready',{mode:'bike',pick:1,k:'ride'})}); await E(()=>viewSet('cardio.pick.bike','ride')); await E(()=>render());
    await tap('#cd_tiles'); await run(300); await tap('[data-set="hills"]'); eq(await E(()=>pltPages(ST&&{c:{k:'ride'}},null,pltSrc({c:{k:'ride'},t0:Date.now()},null)).includes('extra')),false,'off until it is asked for');
    await tap('.swrow:has-text("X page")'); await run(200); await tap('#plt_start'); await run(2500); eq(await E(()=>[smoRun().c.k,NAV[NAV.length-1].screen,plfLayout('ride').ids[0]===PLF_SETS.hills[0]]),['ride','srun',true]);
    await tap('.plt-dots [data-page="extra"]'); await run(600); eq(await p.textContent('#view #xx'),'x'); eq(await E(()=>['bike','airbike','run','openwater'].some(pltExtra)),false,'only on a bike outdoors');
    await E(()=>{PLT_EXTRA=null;viewSet('ride.page.ride','main');viewSet('ride.extra','0');plfReset('ride','main');render()});
  });
  await t('GPS not allowed: it says so and the clock goes on',async()=>{
    await clean(); await E(()=>{__gps.deny=true}); await start('ride'); await run(3000); eq(await E(()=>[document.querySelector('#plt_state .trn-l').className,!!smoRun().tp]),['trn-l bad',false]); await shot('t9-denied');
    eq(await E(()=>[plfTiles('ride','main',pltSrc(smoRun(),null),false).map(x=>x.id),document.querySelector('#plt_state span').scrollWidth<=document.querySelector('#plt_state span').clientWidth,document.querySelector('#view').textContent.replace(/\s+/g,' ').includes(t('ptile.gpsLocked').replace(/\s+/g,' '))]),[['tAll','clock'],true,false],'the time once, the words whole');
    await tap('#plt_gps'); await run(400); eq(await E(()=>!!document.querySelector('#plt_gpstry')&&/OVERHUMAN/.test(document.querySelector('#plt_gpstry').closest('.sheet').textContent)),true,'how to allow it'); await E(()=>{__gps.deny=false}); await p.click('#plt_gpstry'); await run(2500); eq(await E(()=>[gpsState()!=='denied',!!document.querySelector('#plt_gps'),document.querySelector('#view').textContent.replace(/\s+/g,' ').includes(t('ptile.gpsLocked').replace(/\s+/g,' '))]),[true,false,false],'allowed: the figures come'); await E(()=>{__gps.deny=true});
  });
  await t('no plan, no sensor, no GPS: every kind has its clock, laps and Finish, and nothing empty',async()=>{
    for(const k of ['bike','airbike','treadmill','pool','openwater']){await clean(); await E(()=>{__gps.deny=true}); await start(k); await run(65000);
      eq(await E(()=>[document.querySelector('#plt_hv').textContent,[...document.querySelectorAll('#view .plt-v b')].filter(b=>/^[—0]?$/.test(b.textContent)&&!b.closest('.plt-ask')).length]).then(a=>[/^1:0\d$/.test(a[0]),a[1]]),[true,0],k);
      await tap('#plt_lap'); await run(5000); eq(await E(()=>plfTiles(smoRun().c.k,'main',pltSrc(smoRun(),null),false).some(x=>x.id==='lapT')),true,k+' the lap once there are two'); await tap('#cd_pause'); if(!await p.$('#view #sr_stop'))throw new Error(k+' has no Finish')}
  });
  await t('the switch of GPS off: nothing asks for the position and nothing speaks of it, outdoors or in',async()=>{
    const F=require('fs'),D=path.join(__dirname,'../public/'),R=f=>F.readFileSync(D+f,'utf8'); if(/let GPS_OPEN=true;/.test(R('js/data/gps.js')))eq([/while an outdoor workout runs/,/поки триває тренування надворі/,/mens en utendørs økt pågår/].map((x,i)=>x.test(R(['','uk/','no/'][i]+'privacy.html'))),[true,true,true],'on only with its sentence');
    for(const k of ['ride','run','trail','openwater']){await clean(); await E(()=>{GPS_OPEN=false;__gps.deny=false;__gps.on=false}); await start(k); await run(5000);
      eq(await E(()=>[__gps.on,!!document.querySelector('#plt_state'),!!document.querySelector('#plt_gps'),/GPS/.test(document.querySelector('#view').textContent),document.querySelector('#plt_hv').dataset.id]),[false,false,false,false,'tAll'],k);
      await E(k=>go('pset',{k:k}),k); await run(300); eq(await E(()=>/GPS|Гори|Hills/.test(document.querySelector('#view').textContent)),false,k+' settings')}
  });
  await t('locked, a touch does nothing; held, it opens',async()=>{
    await clean(); await start('ride'); await run(1500); await tap('#plt_lock'); await run(300); const b=await p.locator('#cd_pause').boundingBox(); await p.touchscreen.tap(b.x+b.width/2,b.y+4); await run(300); eq(await E(()=>!!smoRun().tp),false); await shot('t10-lock');
    await E(()=>pltHold(true)); await run(900); eq(await E(()=>!!document.querySelector('.plt-lockw')),false);
  });
  await t('the sensors\' link goes away in the middle of a ride outdoors: the GPS and the figures go on, no error',async()=>{
    await clean(); await start('ride'); await run(3000); const n=errs.length;
    await E(()=>{TRNM.dev={z:{id:'z',st:'on',kinds:['hr']}};trnBeat();window.__w=trnLink;trnLink=()=>null;TRNM.dev={}}); await run(4000);
    const a=await E(()=>[gpsOn(),TRNM.hold,TRNREC.s.length]); await run(3000); const b=await E(()=>TRNREC.s.length); await E(()=>{trnLink=window.__w});
    eq([a[0],a[1],b>a[2],errs.slice(n)],[true,false,true,[]]);
  });
  await t('no phone measures anything: the workout keeps its words of effort, with no tiles',async()=>{
    await clean(); await E(()=>{window.__w=trnLink;trnLink=()=>null}); await start('airbike','threshold'); eq(await E(()=>[document.querySelectorAll('.plt').length,!!document.getElementById('pl_feel'),!!document.getElementById('plt_open')]),[0,true,false]); await E(()=>{trnLink=window.__w});
  });
  /* Ivan, 29 Dec, on a ride: «кілометри за годину виходять за плитки … вони не мають ніколи виходити». Ten figures on a free ride,
     the speed of the Edge's own file, on the narrow phones: every number and its unit inside its tile, the unit beside the number. */
  await t('the speed in km/h never leaves its tile, ten figures on a narrow phone',async()=>{
    await forget(); await clean(); await run(4000); await start('ride'); await E(()=>{plfUse('ride','main','full');render()}); await run(20000);
    for(const w of [320,375,390]){
      await p.setViewportSize({width:w,height:H}); await run(1200);
      const bad=await E(()=>{const o=[];document.querySelectorAll('#view .plts .plt').forEach(t=>{const R=t.getBoundingClientRect();
        t.querySelectorAll('.plt-v>b,.plt-v>small,.plt-no').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.right>R.right-1||r.left<R.left))o.push(t.dataset.plt+' '+e.textContent)});
        const b=t.querySelector('.plt-v>b'),u=t.querySelector('.plt-v>small');if(b&&u&&u.textContent&&u.getBoundingClientRect().left<b.getBoundingClientRect().right-.5)o.push(t.dataset.plt+' unit over its number')});return o});
      eq(bad,[],w+' px');
      if(w===375)eq(await E(()=>{const t=document.querySelector('#view .plts .plt[data-plt="spdAvg"]');return!!t&&/km\/h|км\/год/.test(t.textContent)&&/\d/.test(t.querySelector('.plt-v>b').textContent)}),true,'a speed in km/h is drawn');
    }
    await p.setViewportSize({width:W,height:H}); await run(500);
  });
  /* Ivan, 29 Dec: «логічніше, щоб воно відразу викидало мене на екран заїзду». */
  await t('a ready set chosen during a ride puts the ride in front at once',async()=>{
    await tap('#plt_open'); await run(400); await tap('#plt_set2'); await run(400); await tap('[data-set="simple"]'); await run(600);
    eq(await E(()=>plfLayout('ride').ids.slice(0,3).join()),'spd,dist,tAll');
    eq(await E(()=>NAV[NAV.length-1].screen),'srun');
  });
  /* Ivan, 29 Dec: «та пауза не дуже зрозуміло, що то пауза»; of the yellow block: «Так, тепер зрозуміло що це пауза. Топ». Standing
     still, the ride says so in one yellow block with the time it has stood, and it buzzes; Pause pressed says «Pause» the same way. */
  await t('a ride standing still says it is paused: a yellow block with the time, a buzz, and Pause pressed says so too',async()=>{
    await forget(); await clean(); await run(4000); await start('ride'); await E(()=>{window.__hz=[];const h=haptic;haptic=k=>{__hz.push(k);h(k)}}); await run(20000);
    eq(await E(()=>!!document.querySelector('#plt_pz')),false,'nothing while it rides');
    await run(130e3); eq(await E(()=>[!!smoRun().tp,smoRun().c.auto,__hz.includes('heavy')]),[true,1,true],'standing pauses it, felt');
    const a=await E(()=>{const b=document.querySelector('#view #plt_pz');return b&&[/Auto-pause|Автопауза/.test(b.textContent),getComputedStyle(b).backgroundColor,document.querySelector('#plt_pzm').textContent]});
    if(!a||!a[0]||!/rgb\(245, 213, 71\)/.test(a[1]))throw new Error('the block '+JSON.stringify(a)); await shot('t11-auto');
    await run(5000); const b=await text('plt_pzm'); if(b===a[2])throw new Error('the time it stands does not move: '+b);
    eq(await E(()=>getComputedStyle(document.querySelector('#view :is(#plt_hv,#plt_v0)')).color),'rgb(245, 213, 71)','the figures in its yellow');
    await tap('#cd_pause'); await run(600); eq(await E(()=>[!!smoRun().tp,!!document.querySelector('#plt_pz')]),[false,false],'Resume');
    await E(()=>{__hz.length=0;__gps.moves=false}); await tap('#cd_pause'); await run(600);
    eq(await E(()=>[!!smoRun().tp,!smoRun().c.auto,/Paused|Пауза/.test(document.querySelector('#plt_pz').textContent),__hz[0]]),[true,true,true,'heavy'],'Pause pressed');
  });
  /* Ivan, 29 Dec: «почала дрижати, як типу iPhone»; «з'явилися 3 кнопочки …
     замінити поле … обрати з списку»; «логічніше, щоб воно відразу викидало мене на екран заїзду». On the ride itself, its clock running. */
  await t('a tile held on the ride wiggles; dragged it changes places, its ⋯ replaces or removes it, Done is the ride, and the clock never stops',async()=>{
    await forget(); await clean(); await run(4000); await start('ride'); await E(()=>{plfUse('ride','main','speed');render()}); await run(3000);
    const ids=()=>E(()=>{const l=plfLayout('ride','main');return l.ids.slice(0,l.n)}), was=await ids();
    const hold=async(sel,ms)=>{const b=await p.locator(sel).first().boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height-14);await p.mouse.down();await run(ms);await p.mouse.up();await run(300)};
    await hold('#view .plts .plt',250); eq(await E(()=>!!document.querySelector('.plt-wig')),false,'a short touch is a touch');
    await hold('#view .plts .plt',700); eq(await E(()=>[document.querySelectorAll('#view .plt-wig .plt[data-n]').length,document.querySelectorAll('#view .plt-wig .plt-more').length,!!smoRun().tp]),[was.length,was.length,false],'held: all of them, each with its ⋯');
    await shot('t12-wig');
    const a=await p.locator('.plt-wig .plt[data-n="1"]').boundingBox(), b=await p.locator('.plt-wig .plt[data-n="4"]').boundingBox();
    await p.mouse.move(a.x+a.width/2,a.y+a.height-12); await p.mouse.down(); for(let i=1;i<=8;i++){await p.mouse.move(a.x+a.width/2+(b.x-a.x)*i/8,a.y+a.height-12+(b.y-a.y)*i/8);await run(20)} await p.mouse.up(); await run(400);
    const moved=was.slice(); moved.splice(4,0,moved.splice(1,1)[0]); eq(await ids(),moved,'dragged from the second place to the fifth');
    await p.click('#plt_more0',{force:true}); await run(600); const other=await E(()=>document.querySelector('.sheet .plt-wrows [data-fid]:not([aria-current])').dataset.fid);
    await tap('.sheet .plt-wrows [data-fid="'+other+'"]'); await run(500); eq((await ids())[0],other,'⋯ put another figure in its place');
    await p.click('#plt_more2',{force:true}); await run(600); await tap('#plt_wdel'); await run(500); eq((await ids()).length,was.length-1,'the bin takes one away'); eq((await ids()).indexOf(moved[2]),-1);
    await tap('#plt_wdone'); await run(400); eq(await E(()=>[!!document.querySelector('.plt-wig'),NAV[NAV.length-1].screen,!!smoRun().tp,!!document.querySelector('#view :is(#plt_hv,#plt_v0)')]),[false,'srun',false,true],'Done: the ride');
  });
  /* Of the first wiggle (29 Dec): ⋯ stood on «25:00» and «17:30», and «Набір вис…», «Котра год…» lost their ends. While the tiles
     wiggle every name and figure stays whole, in its tile and clear of the ⋯, on every phone and with every set. */
  await t('while the tiles wiggle no name or figure is cut or under the ⋯',async()=>{
    await forget(); await clean(); await run(4000); await start('ride'); await run(20000);
    for(const set of ['full','speed','hills'])for(const [w,h] of [[320,667],[375,667],[390,844],[430,932]]){
      await p.setViewportSize({width:w,height:h}); await E(x=>{plfUse('ride','main',x);PLTWIG=true;render()},set); await run(400);
      const bad=await E(()=>{const o=[],X=(a,b)=>!(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom);
        document.querySelectorAll('#view .plt-wig .plt').forEach(t=>{const R=t.getBoundingClientRect(),g=t.querySelector('.plt-more svg').getBoundingClientRect();
          t.querySelectorAll('.plt-l>span,.plt-v>b,.plt-v>small').forEach(e=>{if(!e.textContent.trim())return;const q=document.createRange();q.selectNodeContents(e);const r=q.getBoundingClientRect();
            const why=r.right>R.right+.5?'out':e.getBoundingClientRect().bottom>R.bottom+.5?'low':e.scrollWidth>e.clientWidth+.5?'cut':X(r,g)?'under':'';if(why)o.push(e.textContent+' '+why)})});
        if(!document.querySelector('#view .plt-wig'))o.push('no wiggle');return o});
      eq(bad,[],set+' '+w+' px');
    }
    await p.setViewportSize({width:W,height:H}); await E(()=>{pltWig(false)}); await run(300);
  });
  /* Ivan, 29 Dec: «2-3 пресета … для Вело … для тренажера … для бігу». Each kind offers its own first, the rest after; a layout that is
     none of them says «Your own». */
  await t('a ride, a trainer and a run each offer their own two or three ready sets first, and a changed layout is your own',async()=>{
    eq(await E(()=>['ride','bike','airbike','run','treadmill','trail'].map(k=>pltSetsOf(k).slice(0,3).join())),
      ['city,train,hills','trainer,steps,pulse','trainer,steps,pulse','easy,tempo,long','easy,tempo,long','easy,tempo,long']);
    eq(await E(()=>['ride','bike','run'].map(k=>['simple','speed','full'].every(x=>pltSetsOf(k).includes(x)))),[true,true,true],'the older ones stay');
    eq(await E(()=>pltSetsOf('ride').some(x=>['easy','tempo','long'].includes(x))),false,'no running set on a bike');
    await forget(); await clean(); await run(4000); await start('ride'); await run(3000); await E(()=>{PLTWIG=true;render()}); await run(300);
    await p.click('.plt-wsets [data-set="city"]',{force:true}); await run(300);
    eq(await E(()=>[plfLayout('ride','main').ids.slice(0,4).join(),document.querySelector('.plt-wsets [data-set="city"]').getAttribute('aria-pressed'),!!document.querySelector('.plt-ownset')]),['spd,dist,tAll,hr','true',false]);
    await E(()=>{plfMove('ride','main',0,1);render()}); await run(300);
    eq(await E(()=>[!!document.querySelector('.plt-wsets [aria-pressed="true"]'),/Your own|Свій/.test(document.querySelector('.plt-ownset').textContent)]),[false,true],'moved: your own');
    await E(()=>{pltWig(false)}); await run(300);
  });
  /* Ivan, 29 Dec: «Це завжди повинна бути одна висота екрану … нічого не має свайпатись вниз чи вверх». The ride's first page, two to
     ten tiles, riding and paused, on the small, the usual and the large iPhone: nothing to scroll, and every word and figure in its box. */
  await t('the ride is one screen high with two to ten tiles, riding or paused, and nothing leaves its tile',async()=>{
    await forget(); await clean(); await run(4000); await start('ride'); await run(20000);
    for(const [w,h] of [[375,667],[390,844],[430,932]])for(const tp of [0,1])for(const n of [2,4,6,8,10]){
      await p.setViewportSize({width:w,height:h});
      await E(([n,tp])=>{const r=smoRun();if(r.tp&&!tp)cardioGo();if(!r.tp&&tp)cardioPause();plfUse('ride','main','full');plfSize('ride','main',n);viewSet('ride.page.ride','main');render()},[n,tp]); await run(700);
      const bad=await E(n=>{const o=[];document.querySelectorAll('#view .plr :is(.plt,.plt-hero,.plt-pz)').forEach(t=>{const R=t.getBoundingClientRect();
        t.querySelectorAll('*').forEach(e=>{if(!e.getClientRects().length||e.children.length||!e.textContent.trim())return;const r=e.getBoundingClientRect();
          if(r.right>R.right+.5||r.bottom>R.bottom+.5||r.top<R.top-.5)o.push(e.textContent.trim())})});
        const d=document.scrollingElement.scrollHeight-innerHeight;if(d>0)o.push('scrolls '+d+' px');return o},n);
      eq(bad,[],w+'x'+h+' '+n+' tiles'+(tp?' paused':''));
    }
    for(const [w,h] of [[375,667],[390,844]])for(const tp of [0,1])for(const pg of ['laps','hr','big']){
      await p.setViewportSize({width:w,height:h});
      await E(([pg,tp])=>{const r=smoRun();if(r.tp&&!tp)cardioGo();if(!r.tp&&tp)cardioPause();const q=smoRun();q.c.laps=Array.from({length:14},(v,i)=>[(i+1)*9000,(i+1)*70]);cardioWrite(q);viewSet('ride.page.ride',pg);render()},[pg,tp]); await run(700);
      const got=await E(()=>[document.querySelector('#view .plr').dataset.page,Math.max(0,document.scrollingElement.scrollHeight-innerHeight)]); if(pg!=='hr'&&got[0]!==pg)throw new Error(pg+' page not shown: '+got[0]);
      eq(got[1],0,w+'x'+h+' '+got[0]+(tp?' paused':''));
    }
    await p.setViewportSize({width:W,height:H}); await E(()=>{if(smoRun().tp)cardioGo();viewSet('ride.page.ride','main');render()}); await run(300);
  });
  /* Ivan, 29 Dec: «звук на колах … своя вібрація». A lap, tapped or ended by a kilometre, buzzes three times, unlike a pause, and plays
     its three notes. */
  await t('a lap, tapped or by distance, has its own buzz and its own three notes',async()=>{
    await forget(); await clean(); await run(4000); await start('ride'); await run(8000);
    await E(()=>{window.__hz=[];window.__tn=0;const h=haptic,s=sndTone;haptic=k=>{__hz.push(k);h(k)};sndTone=function(){__tn++;return s.apply(this,arguments)};sndCtx=()=>({state:'running',currentTime:0,createOscillator:()=>({type:'',frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){},stop(){}}),createGain:()=>({gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}),destination:{}})});
    await tap('#plt_lap'); await run(1500); eq(await E(()=>[__hz.includes('lap'),__tn]),[true,3],'tapped');
    await E(()=>{__hz.length=0;__tn=0;pltLap(500)}); await run(500); eq(await E(()=>[__hz[0],__tn>=3]),['lap',true],'by distance');
    eq(await E(()=>JSON.stringify(HAPTIC_MS.lap)!==JSON.stringify(HAPTIC_MS.heavy)&&Array.isArray(HAPTIC_MS.lap)&&HAPTIC_MS.lap.filter((x,i)=>i%2===0).length),3,'three buzzes, not the pause');
  });
  /* Ivan, 29 Dec, of the routes thread's picture: the map with tiles «мені подобається», the map also as a page of its own, the turn
     on top. The ride hosts what ui/ride-route.js offers (routeForRide, rideMap({compact}), rideTurn(fix), rideBanner(turn), rideMapDraw),
     stood in for here exactly as that file documents them, since it lands with the map's own pull request. */
  await t('a route followed: map with tiles first, the map alone second, the next turn on top fed by the live position, one screen high',async()=>{
    await forget(); await clean(); await run(4000);
    await E(()=>{window.__rt={turns:0,draws:0,fix:null};const had=typeof routeForRide==='function';window.__had=had;if(had)return;
      routeForRide=()=>__rt.on?{pts:[[59.92,10.75,10],[59.93,10.76,12]],km:1.4,up:2}:null;
      rideMap=o=>'<div class="rn-map'+(o&&o.compact?' compact':'')+'" id="xmap" aria-label="Map"></div>';
      rideTurn=p=>{__rt.turns++;__rt.fix=p;return{dir:'right',m:200,street:'Markveien'}};
      rideBanner=x=>x?'<div class="rn-ban" id="xban">'+x.m+' '+x.street+'</div>':'';
      rideMapDraw=()=>{__rt.draws++}});
    if(await E(()=>__had))return;   // the real file is here: test/ride-route tests cover it
    await start('ride'); await run(3000); eq(await E(()=>[!!document.querySelector('#xmap'),!!document.querySelector('#plt_turn')]),[false,false],'no route: no route map and no turn');
    await E(()=>{__rt.on=true;render()}); await run(20000);
    eq(await E(()=>[!!document.querySelector('#view .plt-mapc #xmap.compact'),!document.querySelector('#view .plt-hero'),document.querySelectorAll('#view .plt-mapc~.plts .plt').length>0,
      !!document.querySelector('#view .plr>#plt_turn #xban'),__rt.turns>0,__rt.fix&&typeof __rt.fix.lat==='number',__rt.draws>0]),[true,true,true,true,true,true,true],'map with tiles, the turn on top, fed by the fix');
    eq(await E(()=>Math.max(0,document.scrollingElement.scrollHeight-innerHeight)),0,'one screen high');
    await tap('.plt-dots [data-page="map"]'); await run(600);
    eq(await E(()=>[document.querySelector('#view .plr').dataset.page,!!document.querySelector('#view .plt-mapp #xmap:not(.compact)'),!!document.querySelector('#view #plt_turn'),Math.max(0,document.scrollingElement.scrollHeight-innerHeight)]),['map',true,true,0],'the map alone');
    await E(()=>{__rt.on=false;viewSet('ride.page.ride','main');render()}); await run(300);
  });
  /* Ivan, 29 Dec, on the call: the phone remembers the way and shows it on the map while riding. Without a route the same two places
     show where you are and the line so far; indoors and before the first fix there is no map. */
  await t('a ride outdoors without a route: the map of where you are with the tiles, and alone on its own page; none indoors',async()=>{
    await forget(); await clean(); await run(1000);
    await start('treadmill'); await run(3000);
    eq(await E(()=>[!!document.querySelector('#view .plt-mapc'),[...document.querySelectorAll('.plt-dots [data-page]')].some(b=>b.dataset.page==='map')]),[false,false],'indoors: no map');
    await forget(); await clean(); await run(1000);
    await start('ride'); await run(3000);
    await E(()=>{GPSM.G=GPSM.G||{};GPSM.G.win=(GPSM.G.win||[]).concat([{lat:60.3913,lon:5.3221,acc:8,t:Date.now()}]);pltBeat()}); await run(600);
    for(let i=1;i<4;i++){await E(i=>{GPSM.G.win.push({lat:60.3913+i*0.0003,lon:5.3221,acc:8,t:Date.now()});pltBeat()},i); await run(300)}
    eq(await E(()=>[!!document.querySelector('#view .plt-mapc .rlv-map'),document.querySelectorAll('#view .plt-mapc~.plts .plt').length>0,RL&&RL.key===smoRun().t0&&gpsTrack().length>=3,
      [...document.querySelectorAll('.plt-dots [data-page]')].map(b=>b.dataset.page).slice(0,2).join(','),Math.max(0,document.scrollingElement.scrollHeight-innerHeight)]),[true,true,true,'main,map',0],'map with tiles, the line kept, one screen high');
    await tap('.plt-dots [data-page="map"]'); await run(600);
    eq(await E(()=>[!!document.querySelector('#view .plt-mapp .rlv-map:not(.compact)'),Math.max(0,document.scrollingElement.scrollHeight-innerHeight)]),[true,0],'the map alone');
    await E(()=>viewSet('ride.page.ride','main')); await forget(); await clean(); await E(()=>pltBeat());
    eq(await E(()=>[smoRun(),RL]),[null,null],'the line is dropped when the ride is over');
  });
  /* Ivan, 29 Dec: «за таким же принципом всі інші екрани … сноуборд … Біг». The same hold-to-edit on a run and on snow, with each
     kind's own ready sets. */
  await t('a run and a day on snow edit their tiles the same way, with their own ready sets',async()=>{
    for(const [k,first] of [['run','easy'],['snowboard','snow'],['pool','swimLaps'],['openwater','swimLaps']]){
      await clean(); await start(k); await run(3000);
      const b=await p.locator('#view .plr :is(.plt,.plt-hero)').first().boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await run(700); await p.mouse.up(); await run(300);
      eq(await E(()=>[!!document.querySelector('#view .plt-wig'),document.querySelector('.plt-wsets button').dataset.set,!!document.querySelector('#view #sn_line'),Math.max(0,document.scrollingElement.scrollHeight-innerHeight)]),[true,first,false,0],k);
      await p.click('#plt_wdone',{force:true}); await run(300); eq(await E(()=>!!document.querySelector('#view .plt-wig')),false,k+' done');
    }
  });
  /* Ivan, 29 Dec, riding: the set slider «не завжди свайпається», and the screen went dark while he changed the tiles. A redraw
     mid-ride (auto-pause, the sync) drew the strip anew at its start; the menus over the ride let go of the screen. */
  await t('mid-ride the sets slider stays where it was swiped through a redraw, and the screen stays on while the tiles are changed',async()=>{
    await clean();
    await E(()=>{window.__wl={on:0,off:0};Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:()=>{__wl.on++;return Promise.resolve({released:false,release(){this.released=true;__wl.off++;return Promise.resolve()}})}}})});
    await start('ride'); await run(2000);
    eq(await E(()=>[__wl.on,__wl.off]),[1,0],'held on the ride');
    await E(()=>go('pset',{k:'ride'})); await run(600);
    eq(await E(()=>[__wl.on,__wl.off]),[1,0],'still held over the menu');
    const x=await E(()=>{const s=document.getElementById('plt_sets');s.scrollLeft=180;return s.scrollLeft}); if(!(x>100))throw new Error('the strip does not scroll: '+x);
    await E(()=>renderBg()); await run(400);
    eq(await E(()=>document.getElementById('plt_sets').scrollLeft),x,'after a redraw');
    await E(()=>navBack()); await run(600);
    const b=await p.locator('#view .plr :is(.plt,.plt-hero)').first().boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await run(700); await p.mouse.up(); await run(300);
    const y=await E(()=>{const s=document.getElementById('plt_wsets');s.scrollLeft=120;return s.scrollLeft});
    await E(()=>renderBg()); await run(400);
    eq(await E(()=>[document.getElementById('plt_wsets').scrollLeft,__wl.off]),[y,0],'the wiggle\'s strip, the screen held');
    await p.click('#plt_wdone',{force:true}); await run(300);
  });
  await t('no page error on the way',async()=>eq(errs,[]));
  await P.close?.(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);console.log('\n0 passed, 1 failed');process.exit(1)});
