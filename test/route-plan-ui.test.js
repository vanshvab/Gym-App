/* Planning a route and following it, through the running app (ui/screen-route-plan.js, data/route-files.js, ui/ride-route.js;
   Ivan, 29 Dec: «не можу завчасно підготувати якийсь маршрут», «Немає якихось ні звуків, ні стрілочок, ні голосу»).

   The map's files are the real ones, cut small: the streets round Grünerløkka and Majorstuen (test/fixtures/route-oslo.json.gz,
   Overture 2026-12-16.0, © OpenStreetMap contributors) and Kartverket's addresses of Nobels gate (test/fixtures/addr-oslo.json,
   CC BY 4.0), served where the bucket would serve them. The places come from the register itself: Birkelunden is the park at
   59.9258, 10.7605; Nobels gate 32 stands at the address the CSV gives.

     node test/route-plan-ui.test.js */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(v,m){if(!v)throw new Error(m)}
const SQ=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/route-oslo.json.gz')))), AD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/addr-oslo.json'),'utf8'));
const FILES={'route/index.json':{v:1,sq:[.25,.5],files:{'59.75_10.50':1}},'route/59.75_10.50.json':SQ,'addr/streets.json':AD.streets,'addr/59.75_10.50.json':AD.sq};
const A={lat:59.9258,lon:10.7605}, START=[59.9258,10.7605];
(async()=>{
  const asked=[];
  const P=await boot({lang:'uk',seed:'none',page:{geolocation:{latitude:A.lat,longitude:A.lon,accuracy:5},permissions:['geolocation'],serviceWorkers:'block'},wire:async p=>{
    await p.route('**/api/map/**',r=>{const u=decodeURIComponent(new URL(r.request().url()).pathname.slice(9));asked.push(r.request().url()+' '+(r.request().postData()||''));
      return FILES[u]?r.fulfill({contentType:'application/json',body:JSON.stringify(FILES[u])}):r.fulfill({status:404,body:''})});
  }});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a);
  await ev(()=>{window.__geo=0;const g=navigator.geolocation,a=g.getCurrentPosition.bind(g),w=g.watchPosition.bind(g);g.getCurrentPosition=(...x)=>{window.__geo++;return a(...x)};g.watchPosition=(...x)=>{window.__geo++;return w(...x)};
    window.__said=[];speechSynthesis.speak=u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend({}),50)}  /* like the phone's: it ends, and says so */});
  await t('the start is "My location", and the phone is not asked where it is while planning (Ivan, 24 Dec: GPS only from Start to Finish)',async()=>{
    await ev(()=>{TAB='train';NAV=[];RP=null;rpOpen('bike')}); await p.waitForSelector('.rt-plan');
    ok((await ev(()=>document.querySelector('.rt-plan').innerText)).includes('Моє місце'),'no My location');
    is(await ev(()=>window.__geo),0,'asked on opening');
  });
  await t('"Nobels gate 32, Oslo" is found by its number, and Oslo comes before Brandbu',async()=>{
    await ev(()=>openSearch('routeTo',{end:'b'})); await p.fill('#sq','nobels gate 32');
    await p.waitForFunction(()=>document.querySelectorAll('#sbody .k-row, .k-row').length&&[...document.querySelectorAll('.k-row')].some(e=>/Nobels gate 32/.test(e.innerText)),null,{timeout:15000});
    const rows=await ev(()=>[...document.querySelectorAll('.k-row')].filter(e=>/Nobels gate 32/.test(e.innerText)).map(e=>e.innerText.replace(/\s+/g,' ')));
    ok(/Oslo/.test(rows[0])&&/Brandbu/.test(rows[1]),rows.join(' | '));
    await ev(()=>rpStreet(0)); await p.waitForSelector('.rt-plan');
    const b=await ev(()=>RP.b); is(b.n,'Nobels gate 32, Oslo');
    /* the CSV row: Nobels gate 32, 0268 OSLO */
    const n32=AD.sq.s[Object.keys(AD.sq.s)[0]].find(x=>x[0]==='32'), r=AD.streets.rows[+Object.keys(AD.sq.s)[0]];
    ok(Math.abs(b.lat-(r[3]+n32[1])/1e5)<1e-6&&Math.abs(b.lon-(r[4]+n32[2])/1e5)<1e-6,'not where the register puts number 32');
    is(await ev(()=>!!RP.r||RP.busy),false,'a route laid without a start');
    is(await ev(()=>window.__geo),0,'asked while choosing');
  });
  await t('a start from the map lays the route on the phone: about 4.6 km by bike, nothing of either place sent',async()=>{
    await ev(()=>{rpPickOn('a')}); await ev(s=>MAPWANT.pick({lat:s[0],lon:s[1]}),START);
    await p.waitForFunction(()=>RP&&RP.r,null,{timeout:30000});
    const km=await ev(()=>RP.r.km); ok(km>3.3&&km<5,'km '+km);      // 3.3 km as the crow flies (route-plan.test.js)
    ok((await ev(()=>document.querySelector('.rp-sum').innerText)).includes('км'),'no length shown');
    /* heights from the square (scripts/maps/add_heights.py over the open terrain tiles): the climb is shown and the line drawn,
       between the route's own lowest and highest point */
    const hz=await ev(()=>({up:RP.r.up,low:RP.r.low,top:RP.r.top,alts:RP.r.pts.map(p=>p.alt),say:document.querySelector('.rp-sum').innerText,
      prof:document.querySelector('svg.rp-prof')&&document.querySelector('svg.rp-prof').getAttribute('aria-label')}));
    ok(hz.alts.every(a=>Number.isFinite(a)),'a point without a height');
    is([hz.low,hz.top],[Math.min(...hz.alts),Math.max(...hz.alts)]);
    ok(hz.up>0&&hz.say.includes(hz.up+' м угору'),'no climb shown: '+hz.say);
    ok(hz.prof&&hz.prof.includes(String(hz.low))&&hz.prof.includes(String(hz.top)),'no height line: '+hz.prof);
    is(asked.filter(u=>/59\.92|10\.76|10\.70/.test(u)),[],'a place in a request');
    is(await ev(()=>/59\.925|10\.760/.test(JSON.stringify(ST)+JSON.stringify(Object.assign({},localStorage)))),false,'a place written down');
  });
  await t('the whole planning screen is one screen high on an iPhone 13',async()=>{
    is(await ev(()=>{const s=document.querySelector('.k-screen');return s.scrollHeight<=innerHeight+1||[s.scrollHeight,innerHeight]}),true);
    /* and nothing of it sits under the bar: the last row (Send to watch, once the route is laid) ends above Save and Start */
    is(await ev(()=>{const r=[...document.querySelectorAll('.rt-plan .k-row')].pop().getBoundingClientRect(), b=document.querySelector('.rt-plan .k-bar').getBoundingClientRect();
      return r.bottom<=b.top+1||[Math.round(r.bottom),Math.round(b.top)]}),true);
  });
  await t('Send to watch hands the share sheet one GPX course with every point of the route and its height, and sends nothing to us',async()=>{
    const got=await ev(async()=>{
      let sent=null; const was=[navigator.share,navigator.canShare];
      navigator.canShare=d=>!!(d&&d.files); navigator.share=async d=>{sent=d};
      const n=performance.getEntriesByType('resource').length;
      const row=[...document.querySelectorAll('.k-row')].find(b=>(b.getAttribute('onclick')||'').includes('rpWatch'));
      row.click(); await new Promise(r=>setTimeout(r,300));
      navigator.share=was[0]; navigator.canShare=was[1];
      const f=sent&&sent.files&&sent.files[0], x=f?await f.text():'';
      return{n:sent?sent.files.length:0,name:f&&f.name,type:f&&f.type,pts:(x.match(/<trkpt /g)||[]).length,ele:(x.match(/<ele>/g)||[]).length,
        want:RP.r.pts.length,first:RP.r.pts[0],firstEle:(x.match(/<ele>([\d.-]+)<\/ele>/)||[])[1],
        net:performance.getEntriesByType('resource').slice(n).map(e=>e.name).filter(u=>!/\/api\/map\//.test(u)&&/\/api\//.test(u))};
    });
    is(got.n,1); ok(/\.gpx$/.test(got.name)&&got.type==='application/gpx+xml','not a gpx file: '+got.name+' '+got.type);
    is([got.pts,got.ele],[got.want,got.want]);
    is(+got.firstEle,got.first.alt);
    is(got.net,[]);
  });
  await t('Start keeps it as an own route, hands it to the next ride, and follows it with the turn card and the voice',async()=>{
    const pts=await ev(()=>RP.r.pts);
    await ev(()=>rpKeep(document.querySelector('.wkstart'),1));
    await p.waitForFunction(()=>{const e=NAV[NAV.length-1];return e&&(e.screen==='trailSafe'||e.screen==='trailGo')},null,{timeout:20000});
    ok(await ev(()=>!!routeForRide()&&routeForRide().pts.length>10),'the ride has no route');
    await ev(()=>{const e=NAV[NAV.length-1];if(e.screen==='trailSafe')rtSafeYes(e.params.id,e.params.c)}); await p.waitForSelector('.rt-go');
    let acc=0,last=0;
    for(let i=1;i<pts.length&&acc<330;i++){const a=pts[i-1],b=pts[i];acc+=Math.hypot((b.lat-a.lat)*111195,(b.lon-a.lon)*111195*Math.cos(a.lat*Math.PI/180));
      if(acc-last<20)continue;last=acc;await p.context().setGeolocation({latitude:b.lat,longitude:b.lon,accuracy:5});await p.waitForTimeout(1200)}
    const said=await ev(()=>window.__said), ban=await ev(()=>document.querySelector('.rn-ban')&&document.querySelector('.rn-ban').innerText.replace(/\s+/g,' '));
    ok(said.some(x=>/^Через \d+ м .+ на /.test(x)),'no turn said ahead: '+JSON.stringify(said));
    ok(said.some(x=>/^(Ліворуч|Праворуч|Тримайся) .*на /.test(x)),'no turn said at the turn: '+JSON.stringify(said));
    ok(ban&&/\d+ м/.test(ban),'no card: '+ban);
  });
  console.log('\n'+pass+' passed, '+fail+' failed'); await P.close(); process.exit(fail?1:0);
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
