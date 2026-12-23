/* OVERHUMAN — the Garmin screen and the sync, in the running app

   The server's answers are stood in (the Worker side is
   test/worker-garmin.test.js); what is checked here is what the person sees
   in each state, in both languages, that the owner's panel appears only when
   the server says so, and that pulled records land in the state with the
   device named.

     node test/garmin-screen.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const GARMIN_NAME_RX=/Garmin Connect/g;
const SIGNIN="CL().token='tok';CL().user={handle:'anna',name:'Anna'};";
const REC=[{source:'garmin_starter',kind:'activity',ext:'garmin:111',date:'2026-12-08',device:'Forerunner 965',data:{type:'run',date:'2026-12-08',t:'09:00',ext:'garmin:111',dur:40,dist:8},at:5},
  {source:'garmin_starter',kind:'sleep',ext:'sleep:2026-12-08',date:'2026-12-08',device:'Forerunner 965',data:{sleep:{deep:60,light:240,rem:90,awake:10,total:390}},at:6},
  {source:'garmin_starter',kind:'hrv',ext:'hrv:2026-12-08',date:'2026-12-08',device:null,data:{hrv:61},at:7}];
(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-09T10:00:00',state:SIGNIN,page:{viewport:{width:375,height:740},hasTouch:true,isMobile:true,
      /* The answers below are stood in with page.route, and Playwright does not
         promise to route what a service worker handles: blocked, as in the
         other API-routing tests (api-errors, exercise-card, logger-row83).
         Without it the run went red now and then on CI only (main 2984356f,
         PR #58, 14 Dec): one browser's /api calls reached the test's file
         server and came back 404. */
      serviceWorkers:'block'}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), w=ms=>pg.waitForTimeout(ms);
    let STATUS={}; const calls=[], routed=new Set(), unrouted=[];
    /* Evidence for a red run: an /api answer that did not come from the route
       below came from somewhere else (the file server's 404, a service worker). */
    pg.on('response',r=>{if(/\/api\//.test(r.url())&&!routed.has(r.request()))unrouted.push(r.status()+' '+r.url().replace(/^https?:\/\/[^/]+/,'')+' fromServiceWorker='+r.fromServiceWorker())});
    const evidence=async()=>{const n={};unrouted.forEach(x=>{n[x]=(n[x]||0)+1});return'unrouted /api: '+JSON.stringify(n)+'; controller: '+
      await ev(()=>!!(navigator.serviceWorker&&navigator.serviceWorker.controller)).catch(e=>'? '+e.message)+'; calls: '+JSON.stringify(calls)};
    await pg.route('**/api/integrations/garmin/**',async route=>{
      routed.add(route.request());
      const u=new URL(route.request().url()), p=u.pathname.replace('/api/integrations/garmin/','');calls.push(route.request().method()+' '+p);
      const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
      if(p==='status')return J(STATUS);
      if(p==='data')return J(+u.searchParams.get('since')>=7?{records:[],next:7,more:false}:{records:REC,next:7,more:false});
      if(p==='connect')return J({error:'garmin.full',waitlist:{position:3}},409);
      return J({ok:true});
    });
    /* Drawn once the status has come back: garminOpen() empties GSTAT, the
       answer fills it and is drawn in the same turn, and the screen's wait
       (uiWait) is gone. Asked from here, not with waitForFunction, whose
       polling runs on the page's timers, and the page's clock is
       Playwright's (clockRun). */
    const drawn=async()=>{
      for(const end=Date.now()+10000;Date.now()<end;await w(50))
        if(await ev(()=>{const k=document.querySelector('.k-screen');return GSTAT!==null&&!!k&&!k.querySelector('.k-wait')}))return;
      throw new Error('the Garmin screen still waits for the status after 10 s — '+await evidence());
    };
    const view=async st=>{STATUS=st;await ev(()=>{NAV=[];TAB='me';garminOpen()});await drawn();return ev(()=>document.querySelector('.k-screen').innerText)};
    const cyr=s=>/[а-яіїєґ]/i.test(s);
    await t(lang+': not connected — what comes, what is kept, and Connect; no owner panel',async()=>{
      const s=await view({available:true,connected:null,full:false,waitlist:null});
      ok(/Connect Garmin|Підключити Garmin/.test(s),s);eq(await ev(()=>!!document.getElementById('g_personal')),false,'owner panel');
      if(lang==='en')eq(cyr(s),false,'Cyrillic in English');
    });
    await t(lang+': full — the queue position and Leave the queue',async()=>{
      const s=await view({available:true,connected:null,full:true,waitlist:{position:4,invited:false}});
      ok(/number 4|4-й/.test(s),s);ok(/Leave the queue|Вийти з черги/.test(s));
    });
    await t(lang+': connected — "Garmin [model]", when Garmin last synced, Disconnect; no button to sync',async()=>{
      const s=await view({available:true,connected:{since:1,device:'Forerunner 965',lastPush:Date.parse('2026-12-09T08:40:00')},full:false,waitlist:null,lastRecord:Date.parse('2026-12-09T08:00:00Z')});
      ok(/Garmin Forerunner 965/.test(s),'attribution: '+s);
      ok(/Last sync with Garmin: .*08:40|Остання синхронізація з Garmin: .*08:40/.test(s),'last sync: '+s);
      ok(!/Sync now|Синхронізувати/.test(s),'a sync button is back: '+s); ok(/Disconnect|Відключити/.test(s),s);
      ok(!/earlier days|попередні дні/.test(s),'the no-history note stays only until data arrives');
    });
    await t(lang+': connected, nothing pushed yet — it comes by itself, earlier days do not',async()=>{
      const s=await view({available:true,connected:{since:1,device:null,lastPush:null},full:false,waitlist:null});
      ok(/arrives by itself|прийдуть самі/.test(s)&&/earlier days are not included|попередні дні не надходять/.test(s),s);
    });
    /* «Sync goes quiet and does not say» (Ivan, 22 Dec: «все так»): the list of connections says it, in words and colour. */
    /* The list opens drawn with the status it had and is drawn again when both services have answered: the line is read
       once it says what the new status says (CI, 23 Dec: it read the screen before that second drawing). */
    const line=async st=>{STATUS=st;await ev(()=>{NAV=[];TAB='me';connectOpen()});
      for(const end=Date.now()+8000;Date.now()<end;await w(50))if(await ev(()=>{const r=[...document.querySelectorAll('.k-row')].find(x=>/garminOpen/.test(x.getAttribute('onclick')||'')),s=r&&r.querySelector('.k-sub');return GSTAT!==null&&!!s&&s.textContent===garminRowSub()}))break;
      return ev(()=>{const r=[...document.querySelectorAll('.k-row')].find(x=>/garminOpen/.test(x.getAttribute('onclick')||'')),s=r&&r.querySelector('.k-sub');return s?[s.textContent,!!s.querySelector('.conn-bad'),s.scrollWidth<=s.clientWidth+1]:null})};
    await t(lang+': the list of connections says when Garmin last sent something, or since when it is silent',async()=>{
      const C=at=>({available:true,connected:{since:1,device:null,lastPush:Date.parse(at)},full:false,waitlist:null});
      /* the page stands at 9 Dec, 10:00 */
      const a=await line(C('2026-12-09T00:12:00'));ok(/^(Updated|Оновлено) .*9.*00:12$/.test(a[0])&&!a[1]&&a[2],'fresh, a little after midnight: '+a);
      const b=await line(C('2026-12-07T10:30:00'));ok(!b[1],'47.5 h is not silence yet: '+b);
      const c=await line(C('2026-12-06T07:00:00'));ok(/^(No new data since|Немає нових даних з) .*6.*07:00$/.test(c[0])&&c[1]&&c[2],'silent: '+c);
      ok(/let the watch sync|дай годиннику синхронізуватися/.test(await view(C('2026-12-06T07:00:00'))),'what to do is said inside');
      ok(!/let the watch sync|дай годиннику синхронізуватися/.test(await view(C('2026-12-09T08:00:00'))),'and only when it is needed');
      const d=await line({available:true,connected:null,personal:{ready:true,key:true,lastPull:1,error:'401'}});ok(/failed|не вдалося/.test(d[0])&&d[1],'a failed pull: '+d);
    });
    await t(lang+': full and not in the queue — why, and Join; no "number —"',async()=>{
      const s=await view({available:true,connected:null,full:true,waitlist:null});
      ok(/Join the queue|Стати в чергу/.test(s)&&/48/.test(s),s); ok(!/—/.test(s.replace(GARMIN_NAME_RX,'')),'a dash for a position: '+s);
    });
    await t(lang+': the Personal API panel only when the server sends it',async()=>{
      await view({available:true,connected:null,full:false,waitlist:null,personal:{ready:true,key:true,lastPull:null,capacity:{used:12,cap:900}}});
      eq(await ev(()=>!!document.getElementById('g_personal')&&!!document.getElementById('g_key')),true);
    });
    await t(lang+': Sync writes the records into the state with the device, once',async()=>{
      await ev(()=>{ST.activities=(ST.activities||[]).filter(a=>a.ext!=='garmin:111');ST.settings.garminAt=0;ST.settings.garminOn=true});
      await ev(()=>garminSync(true));await ev(()=>garminSync(true));
      const r=await ev(()=>({acts:ST.activities.filter(a=>a.ext==='garmin:111').map(a=>[a.source,a.via,a.dev,a.dist]),day:ST.daily['2026-12-08'],at:ST.settings.garminAt}));
      eq(r.acts,[['garmin','garmin_starter','Forerunner 965',8]]);eq([r.day.hrv,r.day.sleep.total,r.day.dev,r.day.via,r.at],[61,390,'Forerunner 965','garmin_starter',7]);
    });
    await t(lang+': an activity deleted here is not brought back by the next sync',async()=>{
      await ev(()=>{const a=ST.activities.find(x=>x.ext==='garmin:111');rmAct(a.id);ST.settings.garminAt=0});
      await ev(()=>garminSync(true));
      eq(await ev(()=>ST.activities.filter(a=>a.ext==='garmin:111').length),0);
    });
    await t(lang+': consent withdrawn — what came through the Starter connection leaves this phone, an archive import and a typed activity stay',async()=>{
      const r=await ev(()=>{
        ST.activities=(ST.activities||[]).filter(a=>a.ext!=='garmin:111'&&a.id!=='hand1');
        ST.extGone=(ST.extGone||[]).filter(x=>x!=='garmin:111');          // the test before deleted it by hand
        ST.activities.push({id:'hand1',type:'walk',date:'2026-12-08',dur:30,source:'manual'});
        ST.daily['2026-12-08']={steps:7000,src:'Garmin',imp:'b1'};        // the archive import's reading of that day
        ST.settings.garminAt=0;ST.settings.garminPurgedA=0;ST.settings.garminPurgedH=0;
        return garminSync(true).then(()=>{
          const before=JSON.parse(JSON.stringify(ST.daily['2026-12-08']));
          const id=ST.activities.find(a=>a.ext==='garmin:111').id;
          garminPurge({activity:1000,health:2000});
          const one=JSON.parse(JSON.stringify(ST.daily['2026-12-08']));
          garminPurge({activity:1000,health:2000});                          // seen again: nothing more happens
          return{before,one,again:ST.daily['2026-12-08'],ids:ST.activities.filter(a=>a.date==='2026-12-08').map(a=>a.id),gone:isGone('act',id),
            merged:[syncMerge(one,before),syncMerge(before,one)]};
        });
      });
      eq(r.before.gk,['hrv','sleep'],'which readings came through Garmin');
      eq(r.one,{steps:7000,src:'Garmin',imp:'b1',at:2000}); eq(r.again,r.one,'idempotent');
      eq(r.ids,['hand1']); ok(r.gone,'the removed activity has its tombstone');
      eq(r.merged,[r.one,r.one],'the other phone\'s copy does not join the readings back, either way round');
    });
    await t(lang+': what Garmin sent, Starter or Personal, stays out of what the weekly AI is shown',async()=>{
      const r=await ev(()=>{const f={week:'2026-W50',recovery:{sleep:{now:7,norm:7.5}},recGarmin:weeklyGarminApi('2026-12-07','2026-12-13')};
        ST.daily['2026-12-09']={hrv:60,via:'garmin_starter',gk:['hrv']};
        const on=weeklyGarminApi('2026-12-07','2026-12-13'), off=weeklyGarminApi('2026-11-30','2026-12-06');
        ST.daily['2026-11-25']={hrv:60,via:'garmin_personal'};
        const own=weeklyGarminApi('2026-11-23','2026-11-29'); delete ST.daily['2026-11-25'];
        return{on,off,own,sent:weeklyRequest(Object.assign(f,{recGarmin:on}),[],'en').facts.recovery,kept:weeklyRequest(Object.assign({},f,{recGarmin:false}),[],'en').facts.recovery}});
      eq([r.on,r.off,r.own,r.sent],[true,false,true,null]); eq(r.kept,{sleep:{now:7,norm:7.5}});
    });
    await t(lang+': the Recovery card names "Garmin [model]" at its top',async()=>{
      eq(await ev(()=>{ST.daily['2026-12-09']={hrv:60,via:'garmin_starter',gk:['hrv'],dev:'Forerunner 965'};return recAttr(['2026-12-08','2026-12-09'])}),'<div class="recattr">Garmin Forerunner 965</div>');
      eq(await ev(()=>recAttr(['2026-01-01'])),'');
    });
    await t(lang+': back from Garmin with ?garmin=full says so and opens the screen',async()=>{
      STATUS={available:true,connected:null,full:true,waitlist:{position:1,invited:false}};
      await ev(()=>{history.replaceState(null,'','/?garmin=full');garminBack()});await w(500);
      eq(await ev(()=>NAV.length&&NAV[NAV.length-1].screen),'garmin');
      ok(/queue|черз/i.test(await ev(()=>(document.getElementById('island')||{}).innerText||'')),'the toast');
    });
    await t(lang+': no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
    if(fail)console.log(lang+' evidence — '+await evidence());
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
