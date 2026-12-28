/* OVERHUMAN — Ivan's corrections of the map screens, 23 Dec (ui/screen-routes.js, ui/screen-explored.js), through the running
   app with the real small map of Besseggen: a line and its row find each other, the filter says it is on, a route of several
   days is marked, following tells an unsure and a lost position from being off the trail, finishing asks, nothing ends under
   the tab bar. The phone's positions are given by hand, one by one, through the browser's own callback.

     node test/trails-move.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js'), DIR=path.join(__dirname,'fixtures/maps');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(v,m){if(!v)throw new Error(m)}
const ID='osm:1417687', D=1/111195;
(async()=>{
  const P=await boot({lang:'en',seed:'none',page:{hasTouch:true,serviceWorkers:'block'},wire:async p=>{
    await p.route('**/api/map/**',r=>{
      const f=path.join(DIR,decodeURIComponent(new URL(r.request().url()).pathname.slice(9))); if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
      const h=/bytes=(\d+)-(\d+)/.exec(r.request().headers().range||''), b=fs.readFileSync(f); if(!h)return r.fulfill({contentType:'application/json',body:b});
      const z=Math.min(b.length-1,+h[2]);
      return r.fulfill({status:206,headers:{'content-type':'application/octet-stream','content-range':`bytes ${h[1]}-${z}/${b.length}`,etag:'"a"'},body:b.subarray(+h[1],z+1)})});
  }});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const sent=[]; P.page.on('request',r=>sent.push(r.url()+' '+(r.postData()||'')));
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), see=(s,ms)=>p.waitForSelector(s,{timeout:ms||8000}), txt=s=>ev(q=>[...document.querySelectorAll(q)].map(e=>e.innerText.trim()),s);
  /* a second, real-shaped route beside the first: the same line 0.01° south, longer than a day by its own figures */
  await ev(()=>{TAB='sport';NAV=[];go('routes')}); await see('.rt-sel');
  await ev(()=>{const a=RT_ROWS[0],p=a.p.slice();p[0]-=1000;RT_ROWS=[a,Object.assign({},a,{id:'osm:2',n:'Long way',km:60.67,up:2955,down:2890,p:p,f:null})];render()});
  const lines=()=>ev(()=>mapLines().features.map(f=>[f.properties.id,f.properties.on,f.properties.q]));

  await t('a tap on a row shows which line it is and fades the others; the arrow opens the page',async()=>{
    is((await lines()).map(x=>x.slice(1)),[[0,0],[0,0]],'nothing chosen: all alike'); ok(/Tap a line/.test((await txt('.rt-named'))[0]),'no hint');
    await ev(()=>[...document.querySelectorAll('.k-list .rt-sel')].find(e=>/Long way/.test(e.innerText)).click());
    is(await ev(()=>NAV[NAV.length-1].screen),'routes','the row left the map'); is((await lines()).sort(),[[ID,0,1],['osm:2',1,0]].sort());
    ok(/Long way/.test((await txt('.rt-named'))[0])); is(await ev(()=>document.querySelectorAll('.k-list .rt-sel[aria-current]').length),1);
    await p.click('.rt-named .iconbtn'); is(await ev(()=>{const n=NAV[NAV.length-1];return[n.screen,n.params.id]}),['trail','osm:2']);
    await ev(()=>navBack());
  });
  await t('a tap on a line of the map names it, bare ground lets it go; where the map cannot be drawn the same handler answers',async()=>{
    await see('.rt-sel'); await p.waitForFunction(()=>(MAPV&&MAPV.map&&MAPV.map.loaded()&&MAPV.map.getLayer('rt'))||document.querySelector('.ohm-say p'),null,{timeout:40000}); await ev(()=>{RT_SEL=null;render()});
    const q=await ev(()=>{if(!MAPV)return null;const a=RT_ONE['osm:1417687'],m=document.getElementById('ohmap').getBoundingClientRect(),c=a.map(x=>MAPV.map.project([x.lon,x.lat])).filter(x=>x.x>30&&x.y>70&&x.x<m.width-70&&x.y<m.height-60);const x=c[c.length>>1];return[m.left+x.x,m.top+x.y]});
    if(q){await p.waitForTimeout(400);await p.mouse.click(q[0],q[1]);await p.waitForFunction(()=>RT_SEL)}else await ev(()=>rtTap(['osm:1417687']));
    is(await ev(()=>RT_SEL),ID); ok(/Besseggen/.test((await txt('.rt-named'))[0]));
    is(await ev(()=>{rtTap(['osm:1417687','osm:2']);return RT_SEL}),'osm:2','one path of two routes: the second tap gives the other'); is(await ev(()=>{rtTap([]);return RT_SEL}),null);
  });
  await t('the button is called Filter, and says when it is on',async()=>{
    is(await txt('.rt-f'),['Filter']); await ev(()=>{rtFilt('km.hike','20-1000000000');closeSheet()});
    is(await ev(()=>{const e=document.querySelector('.rt-f');return[e.innerText.replace(/\s+/g,' ').trim(),e.getAttribute('aria-label'),e.classList.contains('on'),e.getAttribute('aria-pressed')]}),['Filter 1','Filter, 1 on',true,'true']);
  });
  await t('a route of several days says so in the list, and a day\'s walk does not',async()=>{
    is((await txt('.k-list .rt-row')).filter(x=>/Several days/.test(x)).length,1); await ev(()=>rtClear());
    is((await txt('.k-list .rt-row')).map(x=>[/Long way/.test(x),/Several days/.test(x)]).sort(),[[false,false],[true,true]]);
    ok(/Several days/.test(await ev(()=>rtSub({k:'hike',km:43.78,up:1537,down:1500}))),'the search row');
  });

  /* ---- on the way: the phone's callback, and a clock, in the test's hands */
  await ev(()=>{const G={n:0};window.__geo=G;const real=Date.now.bind(Date);G.skew=0;Date.now=()=>real()+G.skew;
    G.web=PLACE_SRC;PLACE_SRC={can:()=>true,watch:(f,e)=>{G.f=f;G.e=e;G.n++;return()=>{G.cleared=(G.cleared||0)+1}}};
    G.give=(lat,lon,acc,o)=>G.f(Object.assign({lat:lat,lon:lon,acc:acc,head:null,speed:null,at:Date.now()},o))});
  await ev(id=>{RT_CUR=null;NAV=[];go('routes');go('trail',{id:id,c:'8_122'})},ID); await see('.rt-one .k-tile');
  await t('before Start: it works only with the screen on, and what to do about the battery',async()=>{
    const r=await ev(()=>{const c=document.querySelector('.rt-care'),b=[...document.querySelectorAll('.k-btn')].find(x=>/^Start$/.test(x.innerText.trim()));return{t:c.innerText,above:c.getBoundingClientRect().bottom<=b.getBoundingClientRect().top}});
    ok(/screen is on/.test(r.t)&&/full battery/.test(r.t)&&r.above,JSON.stringify(r));
  });
  await t('in the store app the note about the screen is not there, before Start or on the way; the battery advice stays',async()=>{
    const r=await ev(()=>{const at=()=>{RT_GO={at:null,st:null};return[document.querySelector('.rt-one .rt-care').innerText,rtPanel()]},web=[storeApp(),...at()];window.Capacitor={getPlatform:()=>'web'};web.push(storeApp());
      window.Capacitor={getPlatform:()=>'ios'};render();const own=[storeApp(),...at()];delete window.Capacitor;render();RT_GO=null;return{web,own}});
    is([r.web[0],r.web[3],r.own[0]],['','','ios'],'a shell that says it is the web is the web'); ok(/screen is on/.test(r.web[1])&&/screen is on/.test(r.web[2]),'web '+r.web);
    ok(!/screen/i.test(r.own[1])&&/battery/.test(r.own[1])&&/power bank/.test(r.own[1])&&!/screen is on|rt-care/.test(r.own[2])&&/Finish/.test(r.own[2]),'store app '+r.own);
  });
  await t('the browser gives its positions in the plain form the screen reads, says when it is refused, and can be stopped',async()=>{
    is(await ev(()=>{const g=navigator.geolocation,out=[];let cb,no,off;g.watchPosition=(a,b)=>{cb=a;no=b;return 7};g.clearWatch=id=>{off=id};
      const stop=__geo.web.watch(p=>out.push(p),d=>out.push(d)); cb({coords:{latitude:61.5,longitude:8.8,accuracy:9,heading:null,speed:1.2},timestamp:123}); no({code:1});no({code:3});stop();
      delete g.watchPosition;delete g.clearWatch;return[out,off]}),[[{lat:61.5,lon:8.8,acc:9,head:null,speed:1.2,at:123},true,false],7]);
  });
  const tap=(q,re)=>ev(([q,re])=>[...document.querySelectorAll(q)].find(b=>new RegExp(re).test(b.innerText.trim())).click(),[q,re]), top=()=>ev(()=>NAV.map(n=>n.screen).join(' '));
  await t('the first Start shows the safety text and starts nothing; Back goes to the route, still not started',async()=>{
    await tap('.rt-one .k-btn','^Start$'); await see('.rt-safer'); is(await top(),'routes trail trailSafe'); is(await ev(()=>[RT_GO,__geo.n,ST.settings.trailSafe===undefined,!!document.querySelector('.sheet')]),[null,0,true,false]);
    const s=(await txt('.rt-safer')).join(' | '); [/map and GPS can be wrong/,/closed or dangerous/,/yr\.no/,/varsom\.no/,/paper map/,/not a rescue device/,/112 is the police/,/113 is for a medical emergency/].forEach(r=>ok(r.test(s),r+' in '+s));
    is(await ev(()=>[...document.querySelectorAll('.rt-safer .k-label')].filter(e=>e.scrollWidth>e.clientWidth+1).length),0,'a line is cut');
    await ev(()=>navBack()); await see('.rt-one .k-tile'); is([await top(),await ev(()=>[RT_GO,__geo.n,ST.settings.trailSafe===undefined])],['routes trail',[null,0,true]]);
  });
  await t('agreed to: it is kept with its version and moment, the way starts, and Finish leads to the route; it is not asked again until the text changes',async()=>{
    await tap('.rt-one .k-btn','^Start$'); await see('.rt-safer'); await tap('.k-btn','^I understand'); await see('#rtpanel'); is([await top(),await ev(()=>[!!RT_GO,__geo.n])],['routes trail trailGo',[true,1]]);
    ok(await ev(()=>{const s=ST.settings.trailSafe;return s.v===RT_SAFE_V&&Math.abs(Date.now()-s.at)<60000}),'the answer');
    await ev(()=>navBack()); await see('.rt-one .k-tile'); await tap('.rt-one .k-btn','^Start$'); is([await top(),await ev(()=>__geo.n)],['routes trail trailGo',2],'asked twice'); await ev(()=>navBack());
    await ev(()=>{ST.settings.trailSafe.v=RT_SAFE_V-1;rtGo(RT_CUR.id,'8_122')}); is([await top(),await ev(()=>__geo.n)],['routes trail trailSafe',2],'an older text counts for the new one'); await tap('.k-btn','^I understand'); await see('#rtpanel');
  });
  await t('the same words are behind the (i), on the route and on the way, where reading them ends nothing',async()=>{
    const n=await ev(()=>__geo.n); await p.click('#rtpanel .k-info'); await see('.sheet .rt-safer'); ok(/112 is the police/.test((await txt('.sheet'))[0])); is(await ev(()=>[!!RT_GO,__geo.n]),[true,n]); await ev(()=>closeSheet());
    await ev(()=>navBack()); await see('.rt-one .k-tile'); await p.click('.rt-one .rt-care .k-info'); await see('.sheet .rt-safer'); is(await ev(()=>RT_GO),null); await ev(()=>closeSheet()); await tap('.rt-one .k-btn','^Start$'); await see('#rtpanel');
  });
  const Q=await ev(()=>RT_CUR.r.pts.map(x=>[x.lat,x.lon])), give=(la,lo,acc,o)=>ev(a=>__geo.give(...a),[la,lo,acc,o||{}]), say=async()=>(await txt('#rtpanel'))[0], mark=()=>ev(()=>{const e=MAPV&&MAPV.me&&MAPV.me.getElement();return e?[e.classList.contains('old'),e.classList.contains('dir'),e.style.getPropertyValue('--dir')]:null});
  await t('on the way: how much is left, the climb and the time to the finish; the passed part is told from the rest',async()=>{
    for(const i of [0,100,200,300,400,500])await give(Q[i][0],Q[i][1],6);
    const s=await say(), want=await ev(()=>{const G=RT_GO,o=RT_CUR.row,L=routeLeft(o,G.st.km/G.st.all);return[rtKm(L.km)+' km',L.up+' m','≈ '+rtTime(L.min)]});
    want.forEach(w=>ok(s.replace(/,/g,'').includes(w),w+' in '+s)); ok(/to go/.test(s)&&/climb to go/.test(s)&&/to the finish/.test(s)&&/done/.test(s)&&/screen is on/.test(s),s);
    is(await ev(()=>mapLines().features.map(f=>f.properties.w)),[1,0]);
  });
  await t('the arrow is there while the person walks, and not while they stand',async()=>{
    await give(Q[504][0],Q[504][1],6,{head:271,speed:1.1}); let m=await mark(); if(m)is(m,[false,true,'271deg']); is(await ev(()=>RT_GO.at.dir),271);
    await give(Q[504][0],Q[504][1],6,{head:271,speed:0}); m=await mark(); if(m)is(m.slice(0,2),[false,false]); is(await ev(()=>RT_GO.at.dir),null);
  });
  const [la,lo]=Q[504];
  await t('an unsure position says so and raises no alarm; off the trail does, with the distance; the two are never one',async()=>{
    for(let i=0;i<5;i++)await give(la+200*D,lo,150); let s=await say(); ok(/GPS is not exact: ±150 m/.test(s)&&!/off the route/.test(s)&&!/to go/.test(s),s); is(await ev(()=>!!document.querySelector('.rt-off.out')),false);
    for(let i=0;i<3;i++)await give(la+200*D,lo,7); s=await say(); const n=await ev(()=>Math.round(RT_GO.st.off)); ok(n>50&&n<=201,'off '+n);
    ok(s.includes((n<100?n:Math.round(n/10)*10)+' m to the trail')&&/off the route/.test(s)&&!/GPS/.test(s),s);
    await give(la+200*D,lo,150); s=await say(); ok(/not exact/.test(s)&&/Last sure position: \d+ m off the trail/.test(s)&&/Follow the marks/.test(s),s); is(await ev(()=>document.querySelectorAll('.rt-off span span').length),2,'two lines, no more');
    await give(la,lo,7); s=await say(); ok(/to go/.test(s)&&!/off the route/.test(s),s);
  });
  await t('the signal is lost: an old position is never shown as now; the phone is asked again, and a new one puts it right',async()=>{
    const n=await ev(()=>__geo.n); await ev(()=>{__geo.skew+=30000;rtBeat()}); ok(/to go/.test(await say()),'30 s is still now'); ok(await ev(()=>__geo.n)>n,'the phone was not asked again');
    await ev(()=>{__geo.skew+=20000;rtBeat()}); const s=await say(); ok(/No GPS signal/.test(s)&&/Position from \d\d:\d\d( [AP]M)?, not now/.test(s)&&/Follow the marks/.test(s)&&!/to go/.test(s)&&!/off the route/.test(s),s); const m=await mark(); if(m)is(m.slice(0,2),[true,false]);
    /* a cached reading from before is no news */
    await ev(a=>__geo.f({lat:a[0],lon:a[1],acc:5,head:90,speed:1,at:Date.now()-50000+1000}),[la,lo]); ok(/No GPS signal/.test(await say()),'an old reading taken for a new one');
    await give(la,lo,7); ok(/to go/.test(await say())); const k=await mark(); if(k)is(k[0],false);
  });
  await t('Finish asks first: a mistaken tap goes on, the second yes ends it and lets the position go',async()=>{
    const fin=()=>ev(()=>[...document.querySelectorAll('#rtpanel button')].find(b=>/Finish/.test(b.innerText)).click());
    await fin(); await see('.sheet'); is(await ev(()=>[!!RT_GO,NAV[NAV.length-1].screen]),[true,'trailGo']);
    await p.waitForFunction(()=>{const s=document.querySelector('.sheet'),b=s&&[...s.querySelectorAll('button')].find(x=>/Finish/.test(x.innerText));return b&&b.getBoundingClientRect().bottom<=innerHeight&&s.getAnimations().every(a=>a.playState==='finished')});      // the sheet has come up
    const top=await ev(()=>{const b=[...document.querySelectorAll('.sheet button')].find(x=>/Finish/.test(x.innerText)).getBoundingClientRect(),m=document.querySelector('.rt-full').getBoundingClientRect();return[!!document.elementFromPoint(b.left+b.width/2,b.top+b.height/2).closest('.sheet'),Math.round(m.height)>=innerHeight]});
    is(top,[true,true],'the question is under the panel, or the map behind it has shrunk');
    await ev(()=>closeSheet()); is(await ev(()=>!!RT_GO),true);
    await ev(()=>document.querySelector('.rt-full .ohm-tl').click()); await see('.sheet'); is(await ev(()=>!!RT_GO),true,'the arrow of the same screen ended it without asking');
    await ev(()=>[...document.querySelectorAll('.sheet button')].find(b=>/Finish/.test(b.innerText)).click()); await p.waitForFunction(()=>!RT_GO&&NAV[NAV.length-1].screen==='trail');
  });
  /* Everything the place could stay in, looked at one by one. The digits are of no other number. */
  const LA=la+.000012345678, SIGN=String(LA).slice(0,11);
  const walk=async()=>{await ev(id=>{NAV=[];go('routes');go('trail',{id:id,c:'8_122'})},ID); await see('.rt-one .k-tile'); await tap('.rt-one .k-btn','^Start$'); await see('#rtpanel'); await ev(()=>{RT_GO.free=false});
    for(const i of [440,460,480,504])await give(i===504?LA:Q[i][0],Q[i][1],9,{head:200,speed:1.2}); await p.waitForTimeout(700); await ev(()=>{window.__was=RT_GO;save()})};
  const left=()=>ev(async sign=>{
    const has=o=>{const seen=new Set();try{return(JSON.stringify(o,(k,v)=>{if(v&&typeof v==='object'){if(seen.has(v))return;seen.add(v)}return v})||'').includes(sign)}catch(e){return'unread: '+e.message}};
    const kept=[]; for(const d of await indexedDB.databases()){const b=await new Promise((y,n)=>{const r=indexedDB.open(d.name);r.onsuccess=()=>y(r.result);r.onerror=n});for(const s of b.objectStoreNames){const a=await new Promise(y=>{const r=b.transaction(s).objectStore(s).getAll();r.onsuccess=()=>y(r.result)});if(has(a))kept.push(d.name+'/'+s)}b.close()}
    const M=MAPV&&MAPV.map, src=k=>{const s=M&&M.style&&M.getSource(k);return s?s.serialize().data:null}, acc=src('acc'), rt=src('rt'), c=M&&M.getCenter();
    return{following:RT_GO,held:window.__was&&Object.keys(window.__was),mark:MAPME,markOnMap:!!(MAPV&&MAPV.me)||!!document.querySelector('.ohm-mk.me')||!!(MAPV&&MAPV.el.querySelector('.ohm-mk.me')),
      ring:acc?acc.features.length:0,ringNow:mapAcc().features.length,walked:(rt?rt.features:[]).concat(mapLines().features).filter(f=>f.properties.w).length,went:(MAPWANT&&MAPWANT.went||[]).length,panel:rtPut.h,
      view:c&&window.__at?locKm(c.lat,c.lng,__at[0],__at[1])<.05:false,state:has(ST),other:[NAV,RT_CUR,RT_AT,MAPWANT&&Object.assign({},MAPWANT,{tap:0,drag:0}),CL()].some(x=>has(x)),storage:has(Object.assign({},localStorage))||has(Object.assign({},sessionStorage)),page:document.documentElement.outerHTML.includes(sign),db:kept};
  },SIGN);
  const none={following:null,held:[],mark:null,markOnMap:false,ring:0,ringNow:0,walked:0,went:0,panel:null,view:false,state:false,other:false,storage:false,page:false,db:[]};
  await ev(a=>{window.__at=a},[LA,Q[504][1]]);
  await t('while following, the place is in memory and on the map, and nowhere it would be kept',async()=>{
    await walk(); const r=await left(); ok(r.following&&r.mark&&r.walked>0&&r.went>0&&r.panel&&r.held.includes('fixes'),'the look finds nothing where there is something: '+JSON.stringify(r)); if(await ev(()=>!!MAPV))ok(r.markOnMap&&r.ring===1&&r.view,'on the map '+JSON.stringify([r.markOnMap,r.ring,r.view]));
    is([r.state,r.other,r.storage,r.db],[false,false,false,[]],'kept');
  });
  const ways=[['Finish',async()=>{await tap('#rtpanel .k-btn','^Finish$');await see('.sheet');await tap('.sheet button','^Finish$')}],['Back',()=>ev(()=>navBack())],['another tab',()=>ev(()=>setTab('food'))],
    ['the page of the map\'s sources',()=>p.click('.rt-full .ohm-by')],['the search',()=>ev(()=>openSearch('trail'))]];
  for(const [name,leave] of ways)await t('left by '+name+': the watch is stopped and nothing of the place is left, in memory, on the map or on the phone',async()=>{
    if(!await ev(()=>!!RT_GO))await walk(); const n=await ev(()=>[__geo.n,__geo.cleared||0]); await leave(); await p.waitForFunction(()=>NAV.every(x=>x.screen!=='trailGo')||rtTop('trailGo')===null); await p.waitForTimeout(700);
    is(await left(),none); is(await ev(()=>[__geo.n,__geo.cleared]),[n[0],n[1]+1],'the watch'); is(await ev(()=>__geo.cleared-__geo.n),0,'a watch still runs');
    await ev(a=>{__geo.give(a[0],a[1],9);rtBeat();document.dispatchEvent(new Event('visibilitychange'))},[LA,Q[504][1]]); await p.waitForTimeout(100); is(await left(),none,'a late reading is taken'); is(await ev(()=>__geo.n),n[0],'asked again after the end');
  });
  await t('come back to from another page, or opened anew, it does not start by itself: only Start does',async()=>{
    await walk(); await p.click('.rt-full .ohm-by'); await p.waitForFunction(()=>rtTop('mapBy')); const n=await ev(()=>__geo.n); await ev(()=>navBack()); await see('#rtpanel'); is(await ev(()=>[RT_GO,__geo.n]),[null,n]); is(await txt('#rtpanel .k-btn'),['Start']);
    await ev(()=>document.querySelector('.rt-full .ohm-tl').click()); is(await top(),'routes trail','nothing to finish, and it asked'); is(await ev(()=>resumeTarget({v:2,tab:'sport',nav:[{screen:'routes',params:{}},{screen:'trail',params:{}},{screen:'trailGo',params:{}}],ys:[],logY:0,at:Date.now()},Date.now(),{}).nav.map(x=>x.screen)),['routes','trail']);
  });
  await t('nothing that was asked of any server says where the person was',async()=>{ok(sent.length>1,'nothing was looked at'); const d=SIGN.slice(0,8); is(sent.filter(u=>u.includes(d)),[])});
  await t('scrolled to the end, the last row, the height chart and the credit stand clear of the tab bar and of the edge, on three phones',async()=>{
    for(const [w,h] of [[375,667],[390,844],[430,932]]){
      await p.setViewportSize({width:w,height:h});
      for(const s of ['routes','trail','explored']){
        await ev(([s,id])=>{NAV=[];go(s,s==='trail'?{id:id,c:'8_122'}:{})},[s,ID]); await see(s==='routes'?'.rt-sel':s==='trail'?'.rt-one .k-tile':'.ex-h,.ex-big'); await ev(()=>window.scrollTo(0,1e6)); await p.waitForTimeout(300);
        const r=await ev(()=>{const bar=document.querySelector('#tabbar').getBoundingClientRect().top,v=[...document.querySelectorAll('.rt .k-body *')].filter(e=>!e.closest('[data-ohm]')&&e.getBoundingClientRect().height>0),low=Math.max(...v.map(e=>e.getBoundingClientRect().bottom));return Math.round(bar-low)});
        ok(r>=8,s+' on '+w+': '+r+' px over the bar');
      }
      await ev(id=>{NAV=[];go('trailGo',{id:id,c:'8_122'})},ID); await see('.rt-full .ohm-by'); const g=await ev(()=>innerWidth-document.querySelector('.rt-full .ohm-by>span').getBoundingClientRect().right); ok(g>=8,'the credit is '+g+' px from the edge');
    }
  });
  await t('My map: light on a light page, dark on a dark one, and what is left to pass is drawn',async()=>{
    const lum=c=>{const n=parseInt(c.slice(1),16);return((n>>16)*.3+(n>>8&255)*.59+(n&255)*.11)/255};
    const r=await ev(async()=>{const out={};for(const th of ['dark','light']){ST.settings.theme=th;applyTheme();out[th]=MINE_INK[exLook()].land}return out}); ok(lum(r.light)>.85&&lum(r.dark)<.25,JSON.stringify(r));
    is(await ev(()=>{const S=exSee(),n=a=>a.reduce((x,l)=>x+l.c.length-1,0);return n(S.lit)+n(S.todo)===EXP_M.P.seg.length&&S.todo.length>0}),true);
  });
  await t('the app drew without errors',async()=>{const e=P.errors.filter(x=>!/ERR_INTERNET|Failed to load resource/.test(String(x)));is(e,[])});
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
