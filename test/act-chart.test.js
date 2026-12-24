/* OVERHUMAN — the chart of a ride on its screen (ui/ride-chart.js), and what the screen says when a part is missing

   Ivan, 24 Dec: laps of a file are not intervals of a plan; no power sensor, no pulse, gaps, no plan, very short,
   very long, indoors without distance; the bottom bar must not cover the last row. Through the running app: files real
   devices wrote (test/fixtures/rides) go in by its own file picker, the page is really reloaded.
   Expected seconds are from another decoder (`trace` in expected.json).

     node test/act-chart.test.js                                           */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot,must}=require('./probe.js');
const FX=path.join(__dirname,'fixtures','rides'), E=JSON.parse(fs.readFileSync(path.join(FX,'expected.json'),'utf8'));
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const file=n=>({name:n.replace(/\.gz$/,''),mimeType:'application/octet-stream',buffer:zlib.gunzipSync(fs.readFileSync(path.join(FX,n)))});
(async()=>{
  const P=await boot({lang:'en',seed:'none',state:"ST.profile.bday='1990-01-01';ST.profile.sex='m';",page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.innerText).join(' | ').replace(/[\u00a0\u202f]/g,' '),s);
  const thr=v=>ev(v=>{ST.thr=v?{p:{id:'p',kind:'power',sport:'bike',v:v,from:'2010-01-01',at:1,src:'typed',off:false}}:{};save()},v);
  const pick=async(...n)=>{await ev(()=>importFilesSheet());await p.setInputFiles('#imp_f',n.map(file));await p.waitForFunction(()=>IMP&&IMP.plan&&document.querySelector('#imp_rides'),null,{timeout:20000})};
  const go=async()=>{await ev(()=>{const b=document.querySelector('#scrim [onclick="importGo()"]');if(!b)throw new Error('no import button');b.click()});await p.waitForSelector('#imp_rides_done')};
  /* a clean phone, then one file through the importer, then its workout on the screen */
  const wipe=()=>ev(async()=>{closeSheet();for(const a of acts())traceDrop(traceExts(a));ST.activities=[];ST.cal={};ST.extGone=[];ST.imports=[];NAV=[];RIDETR={id:null};save();render()});
  const open=async()=>{await ev(()=>{closeSheet();NAV=[];RIDETR={id:null};actDetail(acts()[0].id)});await p.waitForFunction(()=>RIDETR.done);await p.waitForTimeout(250)};
  const show=async f=>{await wipe();await pick(f);await go();await open()};
  const charts=()=>ev(()=>[...document.querySelectorAll('#ride_ch .rd-ch')].map(s=>s.getAttribute('aria-label').split('.')[0]));
  const heads=()=>text('.sectitle');
  try{
    await thr(250);
    await t('a ride from a .FIT has power and pulse over its time, and still has them after the app is reopened',async()=>{
      await show('garmin-edge810-power.fit.gz');is(await charts(),['Power, W','Pulse, bpm']);
      await p.reload({waitUntil:'load'});await p.waitForTimeout(600);await open();is(await charts(),['Power, W','Pulse, bpm']);
      is(await ev(()=>/"hist"|"noPw"/.test(JSON.stringify(ST))),false,'the trace is in the state');
    });
    await t('time in power zones is the other decoder\'s, by the threshold of that day, and follows it',async()=>{
      const z=E['garmin-edge810-power.fit.gz'].trace.z250, say=await text('.ac-z.pz b');
      const len=s=>{const m=Math.round(s/60),h=Math.floor(m/60);return(h?h+' h ':'')+(m%60||!h?m%60+' min':'')};
      is(say.split(' | ').map(s=>s.trim()),z.map(s=>len(s).trim()));must(/250 W/.test(await text('#view')),'the threshold is not named');
      await thr(null);await ev(()=>render());must(!/Time in power zones/i.test(await heads()),'zones with no threshold');await thr(250);
    });
    await t('no plan: they are laps, with no target and no grade, and the screen says who split them',async()=>{
      await ev(()=>render());must(/Laps/i.test(await heads())&&!/Intervals/i.test(await heads()),await heads());
      must(!/Target/i.test(await text('.cv-t')),'a target');must(/There was no plan/.test(await text('#view')),'no word on who split them');is(await ev(()=>document.querySelectorAll('.rd-aim').length),0);
      must(!/on target/.test(await text('#view')),'a grade');
    });
    await t('touching the line reads that moment: the watts and beats the file has there',async()=>{
      const b=await ev(()=>{const s=document.querySelector('.rd-ch');s.scrollIntoView({block:'center'});const r=s.getBoundingClientRect();return[r.left,r.top,r.width,r.height]});
      await p.mouse.click(b[0]+b[2]*.5,b[1]+b[3]*.5);const s=await text('.fm-read');must(/^\d+:\d\d(:\d\d)? · \d+ W · \d+ bpm$/.test(s),s);
    });
    await t('what Load and Weighted power mean is one tap away',async()=>{
      await ev(()=>document.querySelector('[onclick*="actLoadWhat"]').click());await p.waitForTimeout(300);must(/An hour at your threshold/.test(await text('#scrim')),await text('#scrim'));await ev(()=>closeSheet());
      await ev(()=>document.querySelector('[onclick*="actNpInfo"]').click());await p.waitForTimeout(300);must(/counts hard stretches for more/.test(await text('#scrim')),'weighted');await ev(()=>closeSheet());await p.waitForTimeout(300);
    });
    await t('ridden to a plan: they are intervals, and each target lies behind its own stretch',async()=>{
      await show('garmin-edge800-indoor.fit.gz');
      await ev(()=>{const a=acts()[0],S=(k,i,lo,hi)=>({k:k,dur:{t:'time',v:a.laps[i].s},tgt:{m:'power',lo:lo,hi:hi}});
        ST.cal={c:{id:'c',at:1,off:false,date:a.date,t:null,sport:'bike',sub:'',src:'stw',kind:'',dur:null,dist:null,zone:null,name:'Two tens',stw:'',steps:[S('warm',0,50,60),S('work',1,100,110),S('rest',2,50,60),S('work',3,100,110),S('cool',4,30,45)],meso:null,note:'',ser:'',skip:false,fact:{k:'act',id:a.id},by:null}};save();render()});
      must(/Intervals/i.test(await heads())&&!/Laps/i.test(await heads()),await heads());
      const g=await ev(()=>{const s=document.querySelector('.rd-ch');return{w:s.viewBox.baseVal.width,r:[...s.querySelectorAll('.rd-aim')].map(x=>[+x.getAttribute('x'),+x.getAttribute('width')])}});
      const T=E['garmin-edge800-indoor.fit.gz'].trace, X=x=>38+x/T.span*(g.w-46);is(g.r.length,5);
      g.r.forEach((r,i)=>{if(Math.abs(r[0]-X(T.at[i]))>1)throw new Error('band '+i+' starts at '+r[0]+', its lap at '+X(T.at[i]))});
    });
    await t('a plan the laps do not follow: laps, no target, and the reason',async()=>{
      await ev(()=>{ST.cal.c.steps=ST.cal.c.steps.slice(0,2);ST.cal.c.steps[0].dur.v=900;save();render()});must(/Laps/i.test(await heads()),await heads());must(/do not match the steps of the plan/.test(await text('#view')),'no reason');is(await ev(()=>document.querySelectorAll('.rd-aim').length),0);
    });
    await t('indoors: no distance is asked about or drawn as zero',async()=>{const s=await text('.actgrid');must(s.length>20&&!/Distance|0 km|NaN|—/.test(s),s)});
    await t('no pulse: power alone, one quiet line about it, no empty zones',async()=>{
      await show('zwift.fit.gz');is(await charts(),['Power, W']);must(/There is no pulse in this ride/.test(await text('#ride_miss')),'silent');must(!/heart-rate zones/i.test(await heads()),'empty zones');
    });
    await t('no power sensor: pulse alone, one quiet line about it, no table of watts',async()=>{
      await show('edge1000-pulse.gpx.gz');is(await charts(),['Pulse, bpm']);must(/There is no power in this ride/.test(await text('#ride_miss')),'silent');must(!/power zones|Best efforts/i.test(await heads()),await heads());
      is(await ev(()=>acts()[0].hr>140),true,'GPX pulse');
    });
    await t('a two-minute ride from a .TCX is whole: both lines, five laps, no hour in sight',async()=>{
      await show('edge1000-power.tcx.gz');is(await charts(),['Power, W','Pulse, bpm']);is(await ev(()=>document.querySelector('.cv-t').tBodies[0].rows.length),5);
      must(!/NaN|undefined|Infinity/.test(await text('#view')),'broken number');
      const over=await ev(()=>[...document.querySelectorAll('.rd-ch')].some(s=>{const r=[...s.querySelectorAll('text')].filter(x=>/:|min|sec|^0$/.test(x.textContent)).map(x=>x.getBoundingClientRect()).filter(x=>x.top>s.getBoundingClientRect().top+s.getBoundingClientRect().height*.8).sort((a,b)=>a.left-b.left);return r.some((x,i)=>i&&x.left<r[i-1].right)}));is(over,false,'times on the axis overlap');
    });
    await t('six and a half hours with long stops: holes stay holes, and the words say how long',async()=>{
      await show('wahoo-elemnt.fit.gz');const s=await text('#ride_ch');must(/Gaps of 2 h 49 min in all/.test(s),s);must(/No power for 2 min/.test(s)&&/No pulse for 1 min/.test(s),s);
      is(await ev(()=>document.querySelector('.rd-ch path').getAttribute('d').split('M').length>3),true,'the line runs through the stops');
    });
    await t('pulse for a part of a workout: no minutes in zones, and why',async()=>{
      await show('coros-pace2.fit.gz');must(/recorded for only \d+ % of the workout/.test(await text('#view')),'silent');is(await ev(()=>document.querySelectorAll('.ac-z').length),0);
    });
    await t('at the end of the page the bottom bar covers nothing, long ride and short',async()=>{
      for(const f of ['garmin-edge810-power.fit.gz','edge1000-power.tcx.gz']){await show(f);
        const r=await ev(async()=>{document.querySelectorAll('html,main,#view').forEach(e=>{e.scrollTop=1e6});window.scrollTo(0,1e6);await new Promise(r=>setTimeout(r,300));const b=[...document.querySelectorAll('#view button')].filter(x=>/Delete/.test(x.innerText))[0].getBoundingClientRect(),n=document.elementFromPoint(b.left+b.width/2,b.bottom-3);return[/Delete/.test(n.closest('button')?.innerText||''),b.bottom<=innerHeight]});
        is(r,[true,true],f)}
    });
    await t('on another phone: it says the chart is not here; the same file brings it and adds no second workout',async()=>{
      await show('garmin-edge810-power.fit.gz');await ev(async()=>{for(const x of traceExts(acts()[0])){delete TRACEHAVE[x];await photoDel(traceKey(x))}});await open();
      is(await charts(),[]);must(/No chart on this phone/.test(await text('#ride_ch')),'nothing said');
      await pick('garmin-edge810-power.fit.gz');must(/The chart will appear on this phone[^:]*: 1/.test(await text('#imp_rides')),await text('#imp_rides'));await go();must(/Charts added on this phone: 1/.test(await text('#imp_rides_done')),'done');
      is(await ev(()=>acts().length),1);await open();is(await charts(),['Power, W','Pulse, bpm']);
      await pick('garmin-edge810-power.fit.gz');must(!/chart will appear/.test(await text('#imp_rides')),'offered again');await ev(()=>importCancel());
    });
    const left=ext=>ev(async x=>!!await photoGet(traceKey(x)),ext);
    await t('deleting the workout takes its chart off the phone; undoing the import does too',async()=>{
      await open();const x=await ev(()=>traceExts(acts()[0])[0]);is(await left(x),true);
      await ev(()=>actDelAsk(acts()[0].id));await p.waitForTimeout(300);await ev(()=>document.querySelector('#scrim .btn.danger').click());await p.waitForTimeout(500);is([await ev(()=>acts().length),await left(x)],[0,false]);
      await wipe();await pick('garmin-edge810-power.fit.gz');await go();is(await left(x),true);await ev(()=>{closeSheet();undoImport(importsLive()[0].id);save()});await p.waitForTimeout(400);is([await ev(()=>acts().length),await left(x)],[0,false]);
    });
    await t('no page errors',()=>is(P.errors,[]));
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
