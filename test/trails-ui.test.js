/* OVERHUMAN — Routes on the phone (ui/screen-routes.js, ui/map-view.js, data/map-store.js), through the running app with the
   real small map of Besseggen (test/fixtures/maps) in place of the bucket. What the person does: looks near themselves,
   finds a route by name, opens it, keeps it, saves it and opens it with no network, adds a file of their own, walks off
   the route; and what the phone asks the server for on the way.

     node test/trails-ui.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js'), DIR=path.join(__dirname,'fixtures/maps');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(v,m){if(!v)throw new Error(m)}
const ID='osm:1417687', NAME='Gjendesheim\u00a0– Besseggen\u00a0– Memurubu';
(async()=>{
  const asked=[]; let net=true, empty=true;
  const P=await boot({lang:'en',seed:'none',page:{geolocation:{latitude:61.49412,longitude:8.81057,accuracy:8},permissions:['geolocation'],serviceWorkers:'block'},wire:async p=>{
    /* My map's towns travel with the app (public/data/explore/); here they are the fixtures, and absent while the maps are */
    await p.route('**/data/explore/**',r=>{
      if(!net)return r.abort('internetdisconnected');
      const n=decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop()), X=path.join(DIR,'explore');
      if(empty)return r.fulfill({status:404,body:''});
      if(n==='index.json')return r.fulfill({contentType:'application/json',body:JSON.stringify({v:1,explore:fs.readdirSync(X).map(f=>{const d=JSON.parse(fs.readFileSync(path.join(X,f),'utf8'));return{id:d.id,n:d.n,uk:d.n,box:d.box}})})});
      const f=path.join(X,n); if(!fs.existsSync(f))return r.fulfill({status:404,body:''}); r.fulfill({contentType:'application/json',body:fs.readFileSync(f)})});
    await p.route('**/api/map/**',r=>{
      const u=decodeURIComponent(new URL(r.request().url()).pathname.slice(9)); asked.push(r.request().url()+' '+(r.request().postData()||''));
      if(!net)return r.abort('internetdisconnected');
      const f=path.join(DIR,u); if(empty||!fs.existsSync(f))return r.fulfill({status:404,body:''});
      const h=/bytes=(\d+)-(\d+)/.exec(r.request().headers().range||''), b=fs.readFileSync(f); if(!h)return r.fulfill({contentType:'application/json',body:b});
      const z=Math.min(b.length-1,+h[2]);
      return r.fulfill({status:206,headers:{'content-type':'application/octet-stream','content-range':`bytes ${h[1]}-${z}/${b.length}`,etag:'"a"'},body:b.subarray(+h[1],z+1)})});
  }});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), see=(s,ms)=>p.waitForSelector(s,{timeout:ms||8000}), txt=s=>ev(q=>[...document.querySelectorAll(q)].map(e=>e.innerText.trim()),s);
  await t('no way in until Ivan has seen it',async()=>{is(await ev(()=>['run','bike','hike','walk'].map(routesEntry)),['','','',''])});
  await t('no maps on the server yet: said calmly on both screens, not as a lost connection; once they are there "Try again" opens them',async()=>{
    await ev(()=>{TAB='train';NAV=[];go('routes')}); await p.waitForFunction(()=>/not here yet/.test(document.querySelector('.rt').innerText)); await p.waitForFunction(()=>!document.querySelector('.ohm-say .k-spin,.ohm-say [aria-busy]'),null,{timeout:20000});
    ok(!/connection/i.test(await ev(()=>document.querySelector('.rt').innerText)),'called a lost connection');
    await ev(()=>{NAV=[];go('explored')}); await p.waitForFunction(()=>/not here yet/.test(document.querySelector('.ex').innerText)); ok(!/connection/i.test(await ev(()=>document.querySelector('.ex').innerText)),'my map: a lost connection');
    empty=false; await p.click('.ex .k-btn'); await p.waitForSelector('.ex-h'); await ev(()=>{NAV=[];go('routes');rtAgain()}); await see('.rt-row');
    await ev(()=>{if(MAPV){MAPV.map.remove();MAPV=null}NAV=[];RT_ROWS=null});
  });
  await t('the phone is never asked where it is, not on opening and not on the tap (Ivan: GPS only from Start to Finish): the tap looks round the town of the profile, or opens the search',async()=>{
    await ev(()=>{window.__asked=0;const g=navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);navigator.geolocation.getCurrentPosition=(...a)=>{window.__asked++;return g(...a)};TAB='train';NAV=[];go('routes')});
    await see('.rt-row'); is(await ev(()=>window.__asked),0,'asked on opening');
    await p.click('.ohm-tr'); await see('#sq'); is(await ev(()=>RT_AT),null); await ev(()=>navBack()); await see('.rt-row');
    await ev(()=>{ST.profile.loc={country:'NO',city:'Vågåmo',source:'list',confirmed:1,at:1}}); await p.click('.ohm-tr'); await p.waitForFunction(()=>RT_AT&&RT_ROWS,null,{timeout:15000}); is(await ev(()=>[RT_AT.n,Math.abs(RT_AT.lat-61.88)<.01,window.__asked]),['Vågåmo',true,0]);
    await ev(()=>{delete ST.profile.loc;rtSet({lat:61.49412,lon:8.81057,n:'Gjendesheim'})}); await p.waitForFunction(()=>RT_ROWS); await see('.rt-row');
    const row=(await txt('.rt-row'))[0]; ok(row.includes(NAME),row); ok(/14\.1 km/.test(row)&&/1,041 m climb/.test(row)&&/7 h 20 min/.test(row),row);
  });
  await t('the exact place is in nothing that was sent, and nothing of it is written down',async()=>{
    ok(asked.length>1,'nothing was asked'); is(asked.filter(u=>/61\.4|8\.8|49412|81057/.test(u)),[]);
    is(await ev(()=>/61\.494|8\.8105/.test(JSON.stringify(Object.assign({},localStorage))+JSON.stringify(ST))),false,'stored');
  });
  await t('nothing of this length: said, with a way back',async()=>{
    await ev(()=>{rtFilt('km.hike','0-5');closeSheet()}); is((await txt('.rt-row')).length,0); ok((await txt('.rt .muted')).join().includes('No routes here'),'no words');
    await ev(()=>rtClear()); is((await txt('.rt-row')).length,1);
  });
  await t('found by a part of its name, opened by a tap, Back returns to the search',async()=>{
    await ev(()=>openSearch('trail')); await p.fill('#sq','besseg'); await p.waitForFunction(()=>[...document.querySelectorAll('.k-row')].some(e=>/Besseggen/.test(e.innerText)));
    /* Ivan does not want the mannequin on everything: the row shows the route's own line, west on the left */
    const pic=await ev(()=>{const e=[...document.querySelectorAll('.k-row')].find(e=>/Besseggen/.test(e.innerText)),q=e.querySelector('.rt-shape path');return{img:e.querySelectorAll('img').length,d:q&&q.getAttribute('d')}});
    is(pic.img,0,'a picture of a person'); const xy=pic.d.slice(1).split('L').map(s=>s.split(' ').map(Number)); ok(xy.length>10&&xy[0][0]>90&&xy[xy.length-1][0]<10,'Gjendesheim is the east end, Memurubu the west: '+pic.d);
    is(await ev(()=>rtShape({id:'x',k:'hike',s:'<b>'}).includes('<b>')),false);
    await ev(()=>[...document.querySelectorAll('.k-row')].find(e=>/Besseggen/.test(e.innerText)).click()); await see('.rt-one .k-tile');
    await p.waitForSelector('.ohm-mk.end'); await p.waitForTimeout(600);
    const over=await ev(()=>{const m=document.getElementById('ohmap').getBoundingClientRect(),w=RT_CUR.r.pts.map(p=>MAPV.map.project([p.lon,p.lat])),L=[];w.forEach((b,i)=>{const a=w[i-1]||b;for(let k=0;k<=10;k++)L.push([a.x+(b.x-a.x)*k/10,a.y+(b.y-a.y)*k/10])});
      return[...document.querySelectorAll('.ohm-mk.end b')].map(e=>{const r=e.getBoundingClientRect();return L.filter(q=>q[0]>r.left-m.left&&q[0]<r.right-m.left&&q[1]>r.top-m.top&&q[1]<r.bottom-m.top).length})});
    is(over,[0,0],'Start and Finish cover the line');
    const name=await ev(()=>{const ids=MAPV.map.getStyle().layers.filter(l=>l.type==='symbol').map(l=>l.id),m=document.getElementById('ohmap').getBoundingClientRect();return[...document.querySelectorAll('.ohm-mk.end b')].map(e=>{const r=e.getBoundingClientRect();return MAPV.map.queryRenderedFeatures([r.left-m.left+r.width/2,r.top-m.top+r.height/2],{layers:ids}).length})});
    is(name,[0,0],'Start and Finish cover the name of a hut');
    await ev(()=>navBack()); await see('#sq'); is(await ev(()=>document.getElementById('sq').value),'besseg');
  });
  await t('three routes of one name are told apart by a place, and nobody reads a climb of 0 m',async()=>{
    await ev(()=>{NAV=[];go('routes');openSearch('trail')}); await p.fill('#sq','kyststi'); await see('.rt-row');
    is((await txt('.rt-row .k-label')).sort(),['Kyststi Oslo, Bakken','Kyststi Oslo, Bekkelaget','Kyststi Oslo, Fiskevollen']);
    is(await ev(()=>rtLine({k:'hike',km:6.57,up:0,down:0})),'6.6 km · no climb · 1 h 40 min');
  });
  await t('its page: length, climb, time, difficulty called an estimate, and whose map it is',async()=>{
    await ev(id=>{NAV=[];go('trail',{id:id,c:'8_122'})},ID); await see('.rt-one .k-tile');
    is((await txt('.rt-one .k-tile')).map(x=>x.replace(/\s*\n\s*/g,': ')),['Length, one way: 14.1 km','Climb: 1,041 m','Time on foot: 7 h 20 min','Difficulty, estimate: Very hard']);
    is(await txt('.ohm-by'),['© OpenStreetMap contributors, Overture, Kartverket']);
  });
  await t('the map is drawn: the route on it, and no name cut at the edge; or, with no WebGL here, the line and the reason',async()=>{
    await p.waitForFunction(()=>(MAPV&&MAPV.map&&MAPV.map.loaded())||document.querySelector('.ohm-say p'),null,{timeout:40000});
    const r=await ev(()=>{if(!MAPV||!MAPV.map)return{plain:document.querySelector('.ohm-say').innerText,svg:!!document.querySelector('.ohm-say svg')};
      const m=MAPV.map; return{on:m.queryRenderedFeatures({layers:['rtOn']}).length,filt:JSON.stringify(m.getFilter('peak')).includes('within'),water:m.queryRenderedFeatures({layers:['water']}).length}});
    if(r.plain!=null)ok(r.svg&&r.plain.length>10,JSON.stringify(r)); else ok(r.on>0&&r.filt&&r.water>0,JSON.stringify(r));
  });
  await t('kept with a heart, marked done, and both are in the list and in the backup',async()=>{
    await p.click('.rt-heart'); is(await ev(()=>document.querySelector('.rt-heart').getAttribute('aria-pressed')),'true'); await ev(()=>rtDone());
    const file=await ev(async()=>{let b=null;const was=URL.createObjectURL;URL.createObjectURL=x=>{b=x;return'blob:x'};try{exportData()}finally{URL.createObjectURL=was}return b?await b.text():''});
    is(Object.keys(JSON.parse(file).trails).sort(),['done|'+ID,'fav|'+ID]);
    await ev(()=>{ST.trails={};save()});
    await ev(f=>doImport({files:[new File([f],'overhuman.json',{type:'application/json'})]}),file); await p.waitForFunction(id=>trailOf(id).fav===true,ID);
    await ev(()=>{NAV=[];go('trailsMine')}); ok((await txt('.rt-row,.k-row')).join().includes('Besseggen'),'not in the list');
  });
  await t('saved, then opened with no network after a real restart',async()=>{
    await ev(id=>{NAV=[];go('trail',{id:id,c:'8_122'})},ID); await see('.rt-one .k-tile'); await ev(()=>rtSave(document.querySelector('.rt-one .k-row'))); await p.waitForFunction(()=>RT_CUR.saved&&RT_CUR.saved.bytes>1000,null,{timeout:20000});
    net=false; await p.reload(); await p.waitForFunction(()=>typeof go==='function'&&typeof trailOf==='function'); await p.waitForTimeout(600);
    await ev(id=>{NAV=[];go('trail',{id:id,c:'8_122'})},ID); await see('.rt-one .k-tile'); ok((await txt('.rt-one .k-tile')).join().includes('14.1 km'),'no figures');
    const n=await ev(async()=>{const z=12,x=Math.floor((8.72+180)/360*4096),s=Math.sin(61.503*Math.PI/180),y=Math.floor((.5-Math.log((1+s)/(1-s))/(4*Math.PI))*4096);const d=await mapTile('base',z,x,y);return d?d.byteLength:0}); ok(n>500,'no saved tile: '+n);
  });
  await t('not saved and no network: said in words, with a way to try again',async()=>{
    await ev(()=>{mapIndex.p=null;NAV=[];RT_ROWS=null;RT_ERR=false;go('trail',{id:'osm:2',c:'9_122'})}); await p.waitForFunction(()=>/connection/i.test(document.body.innerText));
  });
  await t('an own GPX file becomes a route with its climb; deleting it asks first and it does not come back',async()=>{
    const gpx=await ev(()=>routeGpx(RT_CUR&&RT_CUR.r||routeOf({src:'own',ext:'own:t',kind:'hike',name:'Two hills',pts:[{lat:60,lon:10,alt:100},{lat:60.01,lon:10,alt:300},{lat:60.02,lon:10,alt:150}]})));
    await ev(g=>rtTake(g,'x.gpx'),gpx); await see('.rt-one .k-tile'); const v=(await txt('.rt-one .k-tile')).join(' '); ok(/2\.2 km/.test(v)&&/200 m/.test(v),v);
    const id=await ev(()=>trailList('own')[0].id); await ev(()=>rtOwnDel()); is(await ev(()=>trailList('own').length),1,'gone before the yes');
    await ev(()=>[...document.querySelectorAll('#scrim button')].find(b=>/Delete/.test(b.innerText)).click()); await p.waitForFunction(()=>!trailList('own').length); is(await ev(i=>trailsAll()['own|'+i].v,id),false);
  });
  await t('following: how much is left; off the route is said after three readings, once back it is gone',async()=>{
    net=true; await ev(id=>{RT_CUR=null;NAV=[];go('trail',{id:id,c:'8_122'})},ID); await see('.rt-one .k-tile');
    await p.waitForFunction(()=>RT_CUR&&RT_CUR.r,null,{timeout:20000});   // the figures just seen can be the page before's, still leaving
    const at=await ev(()=>RT_CUR.r.pts[Math.floor(RT_CUR.r.pts.length*.4)]);
    await p.context().setGeolocation({latitude:at.lat,longitude:at.lon,accuracy:6}); await ev(()=>{ST.settings.trailSafe={v:RT_SAFE_V,at:1};rtGo(RT_CUR.id,'8_122')}); await see('#rtpanel .rt-two',15000);
    const say=await txt('#rtpanel'); ok(/to go/.test(say[0])&&/while the screen is on/.test(say[0]),say[0]);
    await ev(a=>{for(let i=0;i<2;i++)rtMoved({lat:a.lat+.0015,lon:a.lon,acc:6})},at); is((await txt('.rt-off')).length,0,'too early');
    await ev(a=>rtMoved({lat:a.lat+.0015,lon:a.lon,acc:6}),at); ok(/1[67]0 m to the trail[^]*off the route/.test((await txt('.rt-off'))[0]),(await txt('.rt-off'))[0]);
    await ev(a=>rtMoved({lat:a.lat,lon:a.lon,acc:6}),at); is((await txt('.rt-off')).length,0);
    await ev(()=>navBack()); is(await ev(()=>RT_GO),null,'the position is still being read');
  });
  await t('the app drew without errors',async()=>{const e=P.errors.filter(x=>!/ERR_INTERNET|Failed to load resource/.test(String(x)));is(e,[])});
  /* The privacy policy: My map and its places stay on the phone. A done mark with its day and a route's name says where the
     person went and when (coordinator's check, 29 Dec: the marks had been named in the account's copy). */
  await t('a route\'s heart and done mark never go to the account, and the account\'s copy arriving keeps them here',async()=>{
    const r=await ev(()=>{const was=ST.trails;trailSet('r1',{fav:true,done:'2026-12-01'},{n:'Besseggen',k:'hike',km:14,up:1100,c:'61_8'});
      const out=JSON.stringify(syncSnapshot()), mine=JSON.parse(JSON.stringify(ST.trails));
      const acc=JSON.parse(JSON.stringify(ST));delete acc.trails;syncApply(acc);const kept=JSON.stringify(ST.trails)===JSON.stringify(mine);
      ST.trails=was;save();return{sent:/Besseggen|61_8|r1/.test(out)||'trails' in JSON.parse(out),kept:kept}});
    is(r,{sent:false,kept:true});
  });
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
