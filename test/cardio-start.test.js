/* Cardio is started in the app (Ivan, 27 Dec): «Треба якась можливість запускати біг на біговій доріжці або інший
   спорт на іншому тренажері», «з будь якого меню», «навіть якщо доріжка це кінець силового треневання», «можна з
   окремого екрану. В розділах по спортам», «у кожного спорту свій колір!».

   Through the running app with real taps, and a real reload in the middle.

     node test/cardio-start.test.js                                                           */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-27T18:42:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, E=(f,a)=>pg.evaluate(f,a), tap=s=>pg.click(s);
  const fin=async()=>{if(!await E(()=>document.getElementById('sr_stop')))await tap('#cd_pause');await tap('#sr_stop')};   // Finish stands beside a paused clock (the look of 28 Dec)
  /* minutes go by: every stored moment of the session moves back */
  const later=min=>E(m=>{const r=smoRun(),d=m*60000;r.t0-=d;r.c.s0-=d;if(r.tp)r.tp-=d;cardioWrite(r);render()},min);
  const clean=()=>E(()=>{ST.settings.sportRun='';ST.draft=null;ST.activities=[];ST.sessions=[];ST.profile.sex='m';ST.profile.born=1990;delete ST.profile.bday;
    ST.profile.bw=[{date:today(),kg:84}];save();NAV=[];setTab('food')});
  const top=()=>E(()=>NAV.length?NAV[NAV.length-1].screen:TAB);

  await t('from the Food menu: treadmill, 10 minutes, a pause that is not counted, 1.6 km at 140, and it is a run in Sport',async()=>{
    await clean(); await E(()=>tscRun('food','cardio'));
    eq(await top(),'cstart'); await tap('.cd-tile[data-k="treadmill"]'); await tap('#cd_next'); await tap('#cd_start');
    eq(await top(),'srun'); await later(6); await tap('#cd_pause');
    await E(()=>{const r=smoRun();r.tp-=300000;r.t0-=300000;r.c.s0-=300000;cardioWrite(r);render()});   // five minutes stood still
    eq(await pg.textContent('#plt_hv'),'6:00','on pause'); await tap('#cd_pause'); await later(4); await fin();
    await pg.fill('#sr_dist','1.6'); await pg.fill('#sr_hr','140');
    const kcal=await pg.textContent('#cd_kcal'), sp=await pg.textContent('#cd_speed');
    // on foot the pace a runner reads, not the speed (usability check, 29 Dec): 10 min over 1.6 km = 375 s a km
    if(!/^6:15 \/km$/.test(sp))throw new Error('pace: '+sp); eq(await pg.textContent('#cd_speedr .cd-what>span:first-child'),'Pace'); if(!/^\d+ kcal$/.test(kcal))throw new Error('kcal: '+kcal);
    await tap('#sr_save');
    eq(await top(),'food','back where it was started');
    eq(await E(()=>acts().map(a=>[a.type,a.mach,a.place,Math.round(a.dur),a.dist,a.hr,a.source])),[['treadmill','treadmill','gym',10,1.6,140,'manual']]);
    eq(await E(()=>[sportList('run').length,actCalled(acts()[0]),smoRun()]),[1,'Treadmill',null]);
  });
  await t('the result says the time once: its field comes with the pencil, and calories and time follow what is typed',async()=>{
    await clean(); await E(()=>cardioOpen({k:'treadmill'})); await tap('#cd_start'); await later(33); await fin();
    const seen=async()=>[await pg.isVisible('#sr_min'),await pg.isVisible('#cd_minedit'),await pg.textContent('#cd_speed'),await pg.textContent('#cd_time')], was=await pg.textContent('#cd_kcal');
    eq(await seen(),[false,true,'—','33:00']); if(/33 min/.test(await pg.textContent('.cd-sum')))throw new Error('the time is said twice');
    await tap('#cd_minedit'); eq(await E(()=>document.activeElement.id),'sr_min'); await pg.fill('#sr_min','30'); await pg.fill('#sr_dist','5');
    eq(await seen(),[true,false,'6:00 /km','30:00']); if(await pg.textContent('#cd_kcal')===was)throw new Error('the calories did not follow the time');
    /* the field under the finger stands still while it is typed into, with the figures of a photo above it too */
    await E(()=>{CD_READ={id:smoRun().t0,got:{sec:1930,dist:5.2,hrAvg:142,hrMax:163,steps:4210}};$('#sr_dist').value='';cardioCalc()});
    const y=()=>E(()=>['sr_dist','sr_hr'].map(i=>Math.round(document.getElementById(i).getBoundingClientRect().top+scrollY))), y0=await y();
    for(const [id,v] of [['sr_dist',''],['sr_dist','7'],['sr_hr',''],['sr_hr','99']]){await pg.fill('#'+id,v);eq(await y(),y0,'the fields jumped after '+id+'='+v)}
    await E(()=>{smoRunClear();NAV=[];render()});
  });
  /* three headings since 28 Dec: Workout, Connection, What comes from where */
  await t('before the start: Connect opens Connections, and Back returns; a heading stands nearer to its own card',async()=>{
    await clean(); await E(()=>cardioOpen({k:'treadmill'}));
    const gaps=await E(()=>[...document.querySelectorAll('.cd-ready>.k-group')].map(g=>{const h=g.querySelector('.k-sec').getBoundingClientRect(),up=g.previousElementSibling.getBoundingClientRect(),own=g.querySelector('.k-list').getBoundingClientRect();return[h.top-up.bottom,own.top-h.bottom]}));
    if(gaps.length!==3||gaps.some(x=>x[0]<2*x[1]))throw new Error('gaps above and below the headings: '+JSON.stringify(gaps));
    await tap('.k-row:has(.cd-connect)'); eq(await top(),'connect'); await E(()=>navBack()); eq(await top(),'cready');
  });
  await t('at the end of a gym workout: the button under the treadmill writes into that set, and it is one record',async()=>{
    await clean();
    await E(()=>{ST.draft={id:'d1',date:today(),started:Date.now()-3000000,mesoId:null,week:0,entries:[{exId:'s_bench_press',sets:[{w:70,reps:8,rir:2,done:true}]},
      {exId:'s_treadmill',sets:[{km:'',sec:'',done:false}]}]};save();openLog()});
    await tap('#cd_log_1'); await tap('#cd_start'); await later(10); await fin();
    await pg.fill('#sr_dist','1.6'); await pg.fill('#sr_hr','140'); await tap('#sr_save');
    eq(await top(),'log','back in the workout');
    eq(await E(()=>{const s=ST.draft.entries[1].sets[0];return[s.km,Math.round(s.sec/60),s.hr,s.done,acts().length]}),[1.6,10,140,true,0]);
    await E(()=>{commitSession(ST.draft,{});NAV=[];render()});
    eq(await E(()=>sportList('run').map(a=>[a.dist,Math.round(a.dur),a.hr])),[[1.6,10,140]],'Run');
  });
  await t('the workout is thrown away meanwhile: the treadmill is not lost, it is a run of its own',async()=>{
    await clean();
    await E(()=>{ST.draft={id:'d2',date:today(),started:Date.now(),mesoId:null,week:0,entries:[{exId:'s_treadmill',sets:[{km:'',sec:'',done:false}]}]};save();openLog()});
    await tap('#cd_log_0'); await tap('#cd_start'); await later(5); await E(()=>{ST.draft=null;save()}); await fin(); await tap('#sr_save');
    eq(await E(()=>acts().map(a=>[a.type,Math.round(a.dur)])),[['treadmill',5]]);
  });
  await t('the app is closed on a pause: it is still paused at 3 minutes, and a second start opens it instead of starting over',async()=>{
    await clean(); await E(()=>cardioOpen({k:'row'})); await tap('#cd_start'); await later(3); await tap('#cd_pause');
    const was=await E(()=>ST.settings.sportRun);
    await pg.reload({waitUntil:'load'}); await pg.waitForTimeout(600);
    eq(await E(()=>ST.settings.sportRun),was);
    await E(()=>{NAV=[];setTab('me');cardioOpen({mode:'run'})});
    eq([await top(),await E(()=>smoRun().c.k),await pg.textContent('#sr_clock')],['srun','row','3:00']); await E(()=>{smoRunClear();NAV=[];render()});
  });
  await t('from Run, Bike and Swim the sport is chosen already, each start in its own colour',async()=>{
    await clean(); const seen=[];
    for(const sc of ['run','bike','swim']){
      await E(s=>{NAV=[];viewSet('sport.scope',s);setTab('train')},sc); const hue=await E(()=>getComputedStyle(document.getElementById('cd_entry')).backgroundColor);
      const want=await E(s=>{const e=document.createElement('i');e.style.color=sportHue(s);document.body.appendChild(e);const c=getComputedStyle(e).color;e.remove();return c},sc);
      eq(hue,want,sc); await tap('#cd_entry'); eq(await top(),'cready',sc+': Start goes straight to the start, as Strava does');
      await tap('#cd_kind'); seen.push(await E(()=>[...document.querySelectorAll('.cd-tile')].map(x=>x.dataset.k)));
    }
    eq(seen,[['treadmill','run','trail'],['bike','trainer','airbike','ride'],['pool','openwater']]);
  });
  /* Ivan, 29 Dec: «Ride — це що? І що таке exercise bike?… ці тренажери, які підключаються замість заднього колеса… треба його…
     додати як окремий пункт». Each bike says what it is under its name, and the smart trainer is a choice of its own that starts. */
  await t('the bikes say what they are, and a smart trainer is its own choice that starts and is saved as indoor cycling',async()=>{
    await clean(); await E(()=>{NAV=[{screen:'cstart',params:{mode:'bike'}}];render()}); await pg.waitForTimeout(400);
    const l=await E(()=>[...document.querySelectorAll('.cd-tile')].map(x=>[x.dataset.k,!!(x.querySelector('small')&&x.querySelector('small').textContent.trim())]));
    eq(l,[['bike',true],['trainer',true],['airbike',true],['ride',true]],'four bikes, each with its line');
    eq(await E(()=>[t('cardio.n.ride')!==t('cardio.n.bike'),cardioDef('trainer').g,cardioDef('trainer').at]),[true,'indoor_cycling',['home']]);
    await tap('.cd-tile[data-k="trainer"]'); await pg.waitForTimeout(200); await tap('#cd_next'); await pg.waitForTimeout(400);
    eq(await E(()=>[NAV[NAV.length-1].screen,document.querySelector('#cd_kind')?document.querySelector('#cd_kind').textContent.includes(cardioName('trainer')):!!document.querySelector('.cd-ready')]),['cready',true]);
  });
  await t('the bike page with no plan says what Start rides and changes it in a popup that slides like the gyms: one answer for the card, the start and the place',async()=>{
    await clean(); await E(()=>{NAV=[];viewSet('sport.scope','bike');viewSet('bike.place','out');viewSet('cardio.pick.bike','ride');setTab('train')}); await pg.waitForTimeout(300);
    eq(await E(()=>[!!document.querySelector('#sportgo #spdplace'),document.querySelector('#sportgo #spdplace').textContent.includes(t('spd.out'))]),[true,true],'the place over Start');
    await tap('#sportgo #spdplace'); await pg.waitForTimeout(600);
    eq(await E(()=>[!!document.querySelector('#scrim #cdkcar'),[...document.querySelectorAll('#cdkcar .cdk-s')].map(x=>x.dataset.k),document.getElementById('cdknow').textContent.includes(cardioName('ride'))]),
      [true,['bike','trainer','airbike','ride'],true],'the slider opens on the kind picked, every bike a slide');
    await E(()=>cdkSlide(1)); await pg.waitForTimeout(700);
    eq(await E(()=>[document.getElementById('cdknow').textContent.includes(cardioName('trainer')),[...document.querySelectorAll('#cdkdots b')].map(b=>b.classList.contains('on'))]),[true,[false,true,false,false]],'a swipe moves the name and the dash');
    await tap('#cdkgo'); await pg.waitForTimeout(300);
    eq(await E(()=>[!!document.querySelector('#scrim #cdk'),viewOf('bike.place'),cardioPicked('bike').k,document.querySelector('#sportgo #spdplace').textContent.includes(t('spd.trainer'))]),[false,'trainer','trainer',true],'Choose takes the one in the middle');
    await tap('#cd_entry'); eq(await E(()=>[NAV[NAV.length-1].screen,NAV[NAV.length-1].params.k||cardioPicked('bike').k]),['cready','trainer'],'Start opens the trainer');
    await tap('#cd_kind'); await pg.waitForTimeout(600); await tap('.cdk-s[data-k="airbike"]'); await pg.waitForTimeout(300);
    eq(await E(()=>[NAV[NAV.length-1].screen,document.getElementById('cd_kind').textContent.includes(cardioName('airbike')),viewOf('bike.place')]),['cready',true,'trainer'],'a tap on a picture picks it on the start screen; a bike of no place leaves the place');
    await E(()=>{NAV=[];render()}); await pg.waitForTimeout(300);
    eq(await E(()=>document.querySelector('#sportgo #spdplace').textContent.includes(cardioName('airbike'))),true,'a bike of no place says its own name');
  });
  await t('every machine slides in with a sharp picture: a 192 px one stretched over the stage was a blur (30 Dec)',async()=>{
    const fs=require('fs'),D=__dirname+'/../public/img/eq/cardio-big/';
    const ks=await E(()=>CARDIO.filter(c=>!CARDIO_SPORT_PIC[c.k]&&c.k!=='row').map(c=>c.k).sort());
    eq(fs.readdirSync(D).sort(),ks.map(k=>k+'.webp'),'one file for every machine that is a slide');
    for(const k of ks){const b=fs.readFileSync(D+k+'.webp');   // VP8X: the alpha flag, then the canvas, 24 bits each, less one
      eq([b.toString('latin1',8,16),!!(b[20]&16),b.includes('trainedAlgorithmicMedia'),b.length<80*1024,b.readUIntLE(27,3)+1>=700],['WEBPVP8X',true,true,true,true],k)}
    eq([fs.readdirSync(D+'../cardio-s').sort(),fs.readdirSync(D+'../cardio-s').every(f=>{const b=fs.readFileSync(D+'../cardio-s/'+f);return b.includes('trainedAlgorithmicMedia')&&b.length<20*1024})],[await E(()=>CARDIO_OWN.flatMap(k=>[k+'.webp',k+'-l.webp']).sort()),true],'the small ones');
    for(const m of ['bike','run'])eq(await E(async m=>{cardioKindSheet(m);const L=[...document.querySelectorAll('#cdkcar img')];await Promise.all(L.map(i=>i.decode()));
      const r=L.filter(i=>i.naturalHeight<600||getComputedStyle(i).filter!=='none').map(i=>i.src);closeSheet();return r},m),[],m+': small, or coloured by a filter');
  });
  await t('a stationary bike from the watch wears the stationary bike, never the outdoor one (30 Dec); outdoors stays outdoors',async()=>{
    eq(await E(()=>[{type:'spin',gtype:'indoor_cycling'},{type:'spin',gtype:'virtual_ride'},{type:'treadmill',gtype:'treadmill_running'},{type:'other',gtype:'indoor_rowing'},
      {type:'other',gtype:'elliptical'},{type:'other',gtype:'stair_climbing'},{type:'spin',mach:'airbike'},{type:'bike',gtype:'road_biking'},{type:'run',gtype:'running'}].map(a=>(actImg(a).match(/src="([^"]+)"/)||[])[1])),
      ['eq/cardio-s/bike','eq/cardio-s/trainer','eq/cardio-s/treadmill','eq/cardio/row','eq/cardio/elliptical','eq/cardio/stairs','eq/cardio-s/airbike','sport/bike','sport/run'].map(x=>'/img/'+x+'.webp'));
  });
  await t('Start a run: one tap to the start, outdoors at first; the kind is changed there and that kind is the one that runs',async()=>{
    await clean(); await E(()=>{NAV=[];viewSet('sport.scope','run');setTab('train')}); await tap('#cd_entry');
    eq([await top(),await E(()=>document.querySelector('#cd_kind .k-value, #cd_kind').textContent.indexOf(cardioName('run'))>=0)],['cready',true],'outdoors stands chosen');
    await tap('#cd_kind'); eq([await top(),await E(()=>!!document.querySelector('#scrim #cdkcar'))],['cready',true],'the kinds slide in a popup over the start'); await tap('.cd-tile[data-k="treadmill"]');
    eq([await top(),await E(()=>document.getElementById('cd_kind').textContent.indexOf(cardioName('treadmill'))>=0)],['cready',true],'back on the start with the treadmill');
    await tap('#cd_start'); eq([await top(),await E(()=>smoRun().c.k)],['srun','treadmill']); await E(()=>{smoRunClear();NAV=[];render()});
  });
  await t('the pool is typed in metres and kept in kilometres; a distance too long for the time is asked about, not saved',async()=>{
    await clean(); await E(()=>cardioOpen({k:'pool',mode:'swim'})); await tap('#cd_start'); await later(30); await fin();
    await pg.fill('#sr_dist','99000'); await tap('#sr_save'); eq(await E(()=>acts().length),0,'saved 99 km');
    await pg.fill('#sr_dist','1500'); await tap('#sr_save'); eq(await E(()=>acts().map(a=>[a.type,a.dist,a.place])),[['swim',1.5,'pool']]);
  });
  await t('the watch has recorded the same run: its record stays, nothing is added; its gym recording is not this run',async()=>{
    await clean(); await E(()=>cardioOpen({k:'treadmill'})); await tap('#cd_start'); await later(20); await fin();
    await E(()=>{const d=new Date(smoRun().t0);ST.activities=[{id:'w',type:'strength',date:iso(d),t:pad2(d.getHours())+':'+pad2(d.getMinutes()),dur:20,source:'garmin'}];save();render()});
    eq(await E(()=>!!document.getElementById('sr_save')),true,'the gym recording took it');
    await E(()=>{ST.activities[0].type='treadmill';save();render()}); await tap('#sr_done');
    eq(await E(()=>acts().map(a=>a.id)),['w']);
  });
  /* Usability check, 29 Dec: a run's clock ran while the header said «Шукаю GPS», and 2 seconds offered 10 kcal to save. Outdoors
     with no fix the start waits for one and begins by itself, or at once without it; indoors nothing waits; under a minute says so. */
  await t('outdoors the start waits for the GPS fix and begins by itself, or without it; indoors no wait; under a minute says so and still saves',async()=>{
    await E(()=>{window.__geo={cb:null,n:0};Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(){},clearWatch(){__geo.cb=null},
      watchPosition(ok){__geo.cb=ok;__geo.n++;return __geo.n}}})});
    const fix=acc=>E(a=>__geo.cb&&__geo.cb({timestamp:Date.now(),coords:{latitude:59.91,longitude:10.75,accuracy:a,altitude:20,altitudeAccuracy:5,speed:null}}),acc);
    await clean(); await E(()=>{NAV=[];go('cready',{k:'run',mode:'run'})}); await tap('#cd_start');
    eq(await E(()=>[!!document.querySelector('#scrim #cdgps'),smoRun()]),[true,null],'waits, nothing recorded yet');
    await fix(80); eq(await E(()=>[!!document.querySelector('#scrim #cdgps'),smoRun()]),[true,null],'a fix of 80 m is not good enough');
    await fix(8); await pg.waitForTimeout(300);
    eq(await E(()=>[!document.querySelector('#scrim #cdgps'),!!smoRun()&&smoRun().c.k,NAV[NAV.length-1].screen]),[true,'run','srun'],'began at the good fix');
    await E(()=>{ST.settings.sportRun='';save()});
    await clean(); await E(()=>{NAV=[];go('cready',{k:'ride',mode:'bike'})}); await tap('#cd_start'); await tap('#cdgps_go'); await pg.waitForTimeout(200);
    eq(await E(()=>[!document.querySelector('#scrim #cdgps'),!!smoRun()&&smoRun().c.k]),[true,'ride'],'started without GPS');
    await later(0.5); await fin(); eq(await E(()=>!!document.getElementById('cd_short')),true,'30 seconds: says it is under a minute');
    await tap('#sr_save'); eq(await E(()=>acts().length),1,'and keeps it when asked');
    await clean(); await E(()=>{NAV=[];go('cready',{k:'treadmill',mode:'run'})}); await tap('#cd_start');
    eq(await E(()=>[!!document.querySelector('#scrim #cdgps'),!!smoRun()]),[false,true],'indoors no wait');
    await later(2); await fin(); eq(await E(()=>!!document.getElementById('cd_short')),false,'two minutes are not short');
    await E(()=>{ST.settings.sportRun='';save()});
  });
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
