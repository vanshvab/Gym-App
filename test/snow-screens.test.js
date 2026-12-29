/* The snow screens, through the running app: the day filled, the season that says what it does not know, and a day recorded with the
   phone (Ivan, 28 Dec: «Має все працювати, має бути гарно. І екрани мають бути подібні до бігу, велосипеда, плавання»).
   The season's days are from the made watch fixture (test/fixtures/made), moved to winter; the runs in them are constructed (test/snow-day.js), and so is
   the day the phone's GPS plays.   node test/snow-screens.test.js [part of a name]      SHOTS=<folder> keeps pictures */
const fs=require('fs'),path=require('path'),D=require('./snow-day.js'),{boot}=require('./probe.js');
let pass=0,fail=0; const only=process.argv[2]||'',SHOTS=process.env.SHOTS||'',LANG=process.env.SN_LANG||'en',THEME=process.env.SN_THEME||'dark';
async function t(n,f){if(only&&!n.includes(only))return;try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,4).join(' '));fail++}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}, near=(a,b,d,m)=>{if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+', want '+b+' ± '+d)};
const plus=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const REAL=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/made/garmin.json'),'utf8')).acts.filter(a=>a.type==='snowboard'||a.type==='ski').map((a,i)=>Object.assign({},a,{id:'s'+i,date:plus(a.date,210)})).filter(a=>a.date<='2026-05-01');
const LAST=REAL.reduce((m,a)=>a.date>m.date?a:m), PLAY=D.day(0).filter(r=>r.t%2===0).map(r=>[r.t*1000,60+r.km/111.195,10,r.alt]);
/* like a phone, any number of watches at once: «Перед стартом» looks for the signal before the recording does */
const gps=fix=>{const G=window.__gps={on:false}; let cb=null,W={},WI=0,at=0,n=0;Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(){},clearWatch(i){delete W[i];if(!Object.keys(W).length){cb=null;G.on=false}},watchPosition(ok){G.on=true;W[++WI]=ok;cb=x=>Object.values(W).forEach(f=>f(x));at=Date.now();n=0;return WI}}});
  setInterval(()=>{if(!cb||G.mute)return;const t=Date.now()-at,f=()=>fix[Math.min(n,fix.length-1)];while(n<fix.length&&fix[n][0]<=t){const x=f();n++;cb&&cb({timestamp:at+x[0],coords:{latitude:x[1],longitude:x[2],accuracy:4,altitude:x[3],altitudeAccuracy:3,speed:null}})}},500)};
(async()=>{
  const P=await boot({lang:LANG,seed:'lifter',clockRun:'2026-12-28T10:22:00',page:{colorScheme:THEME,viewport:{width:390,height:844},deviceScaleFactor:SHOTS?2:1,isMobile:true,hasTouch:true,serviceWorkers:'block'},wire:async p=>{await p.addInitScript(gps,PLAY)}});
  if(!P){console.log('SKIP: playwright is not installed here\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page,errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.setDefaultTimeout(8000);
  const E=(f,a)=>p.evaluate(f,a), run=async ms=>{while(ms>4000){await p.clock.fastForward(2000);ms-=2000}await p.clock.runFor(Math.max(0,ms))}, tap=s=>p.click(s), text=s=>E(q=>{const e=document.querySelector(q);return e?e.textContent.replace(/\s+/g,' ').trim():null},s);
  const shot=async n=>{if(SHOTS){await p.clock.runFor(900);await p.waitForTimeout(300);await p.screenshot({path:path.join(SHOTS,n+'-'+THEME+'.png')})}};
  await E(({l,th})=>{document.documentElement.setAttribute('data-theme',th);ST.settings.sportModes='snow,bike,run,swim';ST.draft=null;ST.settings.sportRun='';ST.activities=l;save()},{l:REAL,th:THEME});
  const season=async()=>{await E(()=>{NAV=[];TAB='train';viewSet('sport.scope','snow');viewSet('sport.season','2025/26');render()});await run(900)};
  await t('a season with no runs known: every figure it had, how to add the rest, and no zeros',async()=>{
    await season(); is(await E(()=>[!!document.querySelector('#sn_season'),!!document.querySelector('#sn_file'),document.querySelectorAll('.smo-season~.k-tiles .k-tile').length]),[false,true,6]); await E(()=>document.querySelector('.sn-ask').scrollIntoView({block:'center'})); await shot('ask');
  });
  await t('an old day without runs shows what it has: no empty card, no empty list',async()=>{
    await E(id=>{NAV=[];go('act',{id:id})},LAST.id); await run(600); is(await E(()=>[!!document.querySelector('#sn_day'),!!document.querySelector('#sn_runs'),document.querySelectorAll('.sn-tile').length>3]),[false,false,true]);
  });
  /* 18 days get the constructed runs: N times the two runs of 250 m, a day by day another N */
  /* the day lasts as long as the real one did: a break after the third run and a rest at the end take what the runs do not */
  const whole=(l,sec)=>{const left=Math.round(sec-l.reduce((n,x)=>n+x[0],0)); return left>1?l.slice(0,15).concat([[Math.floor(left*.7),0,0]],l.slice(15),[[left-Math.floor(left*.7),0,0]]):l};
  const fill=await E(({days,ids})=>{ids.forEach((id,i)=>{const a=acts().find(x=>x.id===id);Object.assign(a,snowOf({key:'resort_snowboarding',start:0,recs:days[i]}))});save();return ids.length},(()=>{
    const s=REAL.filter(a=>a.date>='2025-07-01'&&a.date<'2026-07-01').sort((a,b)=>a.date<b.date?1:-1).filter((a,i,l)=>!i||l[i-1].date!==a.date).slice(0,18); return{ids:s.map(a=>a.id),days:s.map((a,i)=>D.day(0,whole([].concat(...Array.from({length:2+(i*5)%6},(x,k)=>[[60,0,0],[600,300+20*(k%3),2.5],[60,0,0],[260+30*(k%4),-(300+20*(k%3)),11+k%4+(i%5)*.6],[30,0,0]])),a.dur*60)).filter(r=>r.t%5===0))}})());
  await t('the season: the descent, its best day, the runs, and on how many of its days they are known',async()=>{
    await season(); const S=await E(()=>{const s=snowSeason(acts().filter(a=>a.date>='2025-07-01'&&a.date<'2026-07-01'&&snowIs(a)));return{down:s.down,n:s.n,days:s.nDays,has:s.dRuns}}); is([S.has,S.days,fill],[18,28,18]);
    /* by hand: of 18 days i has 2+(5i mod 6) lifts-and-runs: three times 2,7,6,5,4,3 = 81 */
    is(S.n,81); const txt=await text('#sn_season'); is([txt.replace(/\D/g,'').includes(String(S.down)),LANG!=='en'||/on 18 of 28 days/.test(txt),await E(()=>document.querySelectorAll('.sn-bars i').length),await E(()=>document.querySelectorAll('.smo-season~.k-tiles .k-tile').length),!!await p.$('#sn_file')],[true,true,28,9,false]);
    await E(()=>document.querySelector('.smo-season').scrollIntoView()); await E(()=>scrollBy(0,-20)); await shot('season');
  });
  await t('after the day: descent, runs, time on them, lifts and top speed; five runs, all of them on a tap; the climb is still there',async()=>{
    const id=await E(()=>acts().filter(a=>snowN(a)>=6).sort((a,b)=>a.date<b.date?1:-1)[0].id); await E(i=>{NAV=[];go('act',{id:i})},id); await run(600);
    is(await E(()=>[!!document.querySelector('#sn_day svg .sn-r'),document.querySelectorAll('#sn_runs tbody tr').length,document.querySelectorAll('#sn_runs  [data-b]').length]),[true,5,1]); {/* the line runs to the end of the day, the rest after the last run too: its end is the start and the length */
      const q=await E(()=>{const a=acts().find(x=>x.id===NAV[NAV.length-1].params.id),e=document.querySelectorAll('#sn_day .sn-ax span');return[a.t,a.dur,e[0].textContent,e[2].textContent]}), m=x=>+x.slice(0,2)*60+ +x.slice(3); is(q[2],q[0]); near(m(q[3]),m(q[0])+q[1],2,'the end of the line');}
    await shot('after'); await E(()=>{document.querySelector('#sn_day').scrollIntoView();scrollBy(0,-66)}); if(SHOTS){await p.setViewportSize({width:390,height:1090});await E(()=>scrollTo(0,0));await shot('tiles');await p.setViewportSize({width:390,height:844})}
    const n=await E(i=>snowN(acts().find(a=>a.id===i)),id), g=await text('#sn_tiles'), elev=await E(i=>acts().find(a=>a.id===i).elev,id); await E(()=>document.querySelector('#sn_runs').scrollIntoView({block:'center'})); await shot('runs'); await tap('#sn_all'); await run(300); is(await E(()=>document.querySelectorAll('#sn_runs tbody tr').length),n); if(elev&&!g.replace(/\D/g,'').includes(String(Math.round(elev))))throw new Error('the climb is gone: '+g);
  });
  await t('switched off: no way to record snow with GPS until the switch of the phone\'s GPS is on',async()=>{
    is(await E(()=>{const w=GPS_OPEN;GPS_OPEN=false;const r=gpsCan();GPS_OPEN=w;return r}),false);
  });
  await t('a day with the phone: the run counts itself, the lift shows the run that was, nothing pauses by itself',async()=>{
    await E(()=>{GPS_OPEN=true;NAV=[];smoGo('snow')}); await run(500); await shot('ready'); await E(()=>{NAV=[];go('cready',{k:'snowboard',mode:'snow'})}); await run(400); await tap('#cd_start'); await run(1500); is(await E(()=>[!!document.querySelector('#sn_line'),document.querySelectorAll('.plt-dots [data-page]').length]),[true,3],'its line has its place from the first second'); await run(400e3);
    is(await E(()=>[!!smoRun().tp,snowLive(TRNREC.s).now.k]),[false,'lift']); await run(500e3);
    is(await E(()=>[snowLive(TRNREC.s).now.k,[...document.querySelectorAll('#view .plts .plt')].length,!!document.querySelector('#plt_lap')]),['run',4,false]); near(parseFloat((await text('#plt_hv')).replace(',','.')),54,4,'speed'); await shot('run');
    await run(300e3); is(await E(()=>[snowLive(TRNREC.s).runs.length,!!smoRun().tp]),[1,false]); near(+(await text('#plt_hv')).replace(/\D/g,''),250,8,'the run that was'); await shot('lift');
    await E(()=>{__gps.mute=true}); await run(20e3); is(await E(()=>[gpsState(),document.querySelectorAll('#view .plt[data-st=lost]').length,document.querySelector('#plt_hv').textContent.replace(/\D/g,'')]),['wait',0,'250'],'no signal on the lift: what was ridden still stands'); await E(()=>{__gps.mute=false}); await run(4000);
    await tap('.plt-dots [data-page="laps"]'); await run(500); is(await E(()=>document.querySelectorAll('.plt-laps tbody tr').length),1); await shot('list');
  });
  await t('Finish is held: a tap in a pocket ends nothing, holding does; what is saved is a day on snow, with no place in it',async()=>{
    await run(1100e3); await tap('#sr_stop'); await run(1500); is(await E(()=>!smoRun().t1),true,'a tap ended it');
    const b=await p.locator('#sr_stop').boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await run(400); await p.mouse.up(); await run(1200); is(await E(()=>!smoRun().t1),true,'half a second ended it');
    await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await run(1000); await p.mouse.up(); await run(600); is(await E(()=>[!!smoRun().t1,__gps.on]),[true,false]); is((await text('#sn_dn')).replace(/\D/g,''),'2'); near(+(await text('#sn_ddown')).replace(/\D/g,''),500,12); await shot('stop');
    await tap('#sr_save'); await run(700); const a=await E(()=>actsSorted()[0]); is([a.type,a.runs.length,a.elev,a.dist],['snowboard',2,undefined,undefined]); near(a.down,500,12); near(a.vmax,54,4); near(a.liftT,1100,60);
    if(await E(()=>/"l(at|on)"|60\.0\d{3}/.test(JSON.stringify([ST,TRNREC,localStorage]))))throw new Error('a place is kept');
  });
  await t('every figure of the day is a tile of its own, two or three in a row: none alone, one height in a row, none lost, none empty',async()=>{
    const base=await E(()=>Object.assign({},acts().filter(a=>snowN(a)>=6)[0])); for(const gone of [[],['load'],['load','kcal'],['runs','down','vmax','rideT','liftT','prof'],['kcal','hrMax','hr'],['dist','runs'],['elev','load','kcal','hr','hrMax']]){
      const r=await E(({b,gone})=>{const a=acts().find(x=>x.id===b.id);Object.keys(a).forEach(k=>{delete a[k]});Object.assign(a,b);gone.forEach(k=>{delete a[k]});NAV=[];go('act',{id:b.id});let n=0;actCells(a,()=>{n++;return''});
        const T=[...document.querySelectorAll('.sn-tile')],box=document.querySelector('#sn_tiles').getBoundingClientRect(),R={};T.forEach(e=>{const q=e.getBoundingClientRect();(R[Math.round(q.top)]=R[Math.round(q.top)]||[]).push([Math.round(q.height),q.right])});
        return{n:T.length===n,rows:Object.values(R).every(l=>l.length<=3&&l.every(x=>x[0]===l[0][0])&&Math.abs(l[l.length-1][1]-box.right)<2),empty:T.filter(e=>!e.querySelector('b').textContent.trim()).length}},{b:base,gone}); is(r,{n:true,rows:true,empty:0},'without '+gone)}
    await E(b=>{const a=acts().find(x=>x.id===b.id);Object.assign(a,b);save()},base);
  });
  await t('SE, and the day on 13 and Pro Max too, English and Ukrainian: nothing past its box, nothing past the edge, every tap 44 px high',async()=>{
    const bad=[]; await p.setViewportSize({width:375,height:667}); const W3=[375,390,430];
    const look=async n=>{await run(700);bad.push(...await E(n=>{const o=[],W=innerWidth,v=e=>e.getClientRects().length;if(document.documentElement.scrollWidth>W)o.push(n+' sideways');
      document.querySelectorAll('.sn-h,.sn-tc,.sn-t th,.sn-t td,.sn-ask,.sn-ax span,.sn-l,.plt,.plt-v,.plr-n,.plt-top,.k-tile,.k-tvalue,.sn-tile,.sn-tl,.sn-tl>span,.sn-tv,.sn-hold,.cd-line').forEach(e=>{if(!v(e)||e.className==='sn-tv'&&e.querySelector('.k-info'))return;/* its (i) is 44 px to tap and reaches past the row */const r=e.getBoundingClientRect();if(r.right>W+1||r.left<-1)o.push(n+' edge '+e.className);if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')o.push(n+' text '+(e.className||e.tagName)+' '+e.textContent.slice(0,24))});
      document.querySelectorAll('.sn-ask button,#sn_all,.sn-hold,#cd_pause').forEach(e=>{if(v(e)&&e.getBoundingClientRect().height<43.5)o.push(n+' tap '+e.id)});return o},n))};
    for(const l of ['en','uk']){await E(x=>{ST.settings.lang=x;save();document.documentElement.lang=LANGUAGE();render()},l);
      await season(); await look(l+' season'); const id=await E(()=>acts().filter(a=>snowN(a)>=6)[0].id); await E(i=>{NAV=[];go('act',{id:i})},id); for(const w of W3){await p.setViewportSize({width:w,height:w===375?667:w===390?844:932});await look(l+' day '+w)} await p.setViewportSize({width:375,height:667}); await tap('#sn_all'); await look(l+' all runs');
      await E(()=>{ST.settings.sportRun='';NAV=[];go('cready',{k:'snowboard',mode:'snow'})}); await run(400); await tap('#cd_start'); await run(900e3); await look(l+' run'); await run(300e3); await look(l+' lift'); await tap('.plt-dots [data-page="laps"]'); await look(l+' list'); await tap('.plt-dots [data-page="main"]'); await run(300);
      await E(()=>smoStopNow()); await look(l+' done'); await E(()=>{ST.settings.sportRun='';NAV=[];TAB='train';render()})}
    is(bad,[]);
  });
  await t('nothing threw',async()=>is(errs,[]));
  await P.browser.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n\n0 passed, 1 failed');process.exit(1)});
