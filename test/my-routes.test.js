/* OVERHUMAN — My routes (domain/my-routes.js, ui/screen-myroutes.js): the bests, a month and a year, the marks of a place
   and one route, worked out by hand and then through the running app on real streets of Torshov in Oslo
   (test/fixtures/maps/explore/oslo.json, OpenStreetMap and Overture, ODbL).

     node test/my-routes.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'../public/js'), FX=path.join(__dirname,'fixtures'), DIR=path.join(FX,'maps');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ± '+d)}
function ok(v,m){if(!v)throw new Error(m)}
const ctx={console}; vm.createContext(ctx);
vm.runInContext(['domain/geo.js','domain/my-routes.js'].map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  '\n;globalThis.X={myrLen,myrRows,myrBest,myrPeriod,myrMarks,myrCut,myrShape,MYR_HIDE,MYR_MARKS,MYR_SHORT}',ctx);
const X=ctx.X;
/* by hand: on a sphere of 6 371 km a hundredth of a degree of latitude is 6 371 000 × 0.01 × π / 180 = 1 111.95 m */
const DEG=6371000*Math.PI/180, north=(m,lat0)=>({lat:(lat0||60)+m/DEG,lon:10});
const line=(from,to,step)=>{const o=[];for(let m=from;m<=to;m+=step)o.push(north(m));return o};
const OSLO=JSON.parse(fs.readFileSync(path.join(DIR,'explore/oslo.json'),'utf8'));
const RIDGE=JSON.parse(fs.readFileSync(path.join(DIR,'routes/osm/8_122.json'),'utf8')).rows[0].p;      // a marked trail at Besseggen
const unpack=p=>{let y=0,x=0;const o=[];for(let i=0;i<p.length;i+=2){y+=p[i];x+=p[i+1];o.push({lat:y/1e5,lon:x/1e5})}return o};
const hav=(a,b)=>{const r=Math.PI/180,h=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 2*6371000*Math.asin(Math.sqrt(h))};
const len=pts=>pts.slice(1).reduce((s,p,i)=>s+hav(pts[i],p),0);

(async()=>{
  await t('a line north is as long as a hundredth of a degree says: 1 111.95 m',()=>near(X.myrLen([{lat:0,lon:0},{lat:.01,lon:0}]),1111.95,.01));
  await t('the bests: longest, most new streets, biggest climb, and the shortest of 1 km or more; a tie goes to the earlier day',()=>{
    const rows=[{id:'a',at:'2026-12-03',m:2100,newN:0,up:0},{id:'b',at:'2026-12-14',m:42300,newN:5,up:120},{id:'c',at:'2026-12-21',m:8400,newN:31,up:40},
      {id:'d',at:'2026-12-07',m:12000,newN:2,up:860},{id:'e',at:'2026-12-08',m:600,newN:1,up:0},{id:'f',at:'2026-12-01',m:42300,newN:0,up:0}];
    const B=X.myrBest(rows); is([B.long.id,B.most.id,B.climb.id,B.short.id],['f','c','d','a'],'600 m is under the kilometre, the 1 Dec ride got to 42.3 km first')});
  await t('nothing to pick from is nothing, not a zero: no climb said when no workout had a height',()=>{const B=X.myrBest([{id:'a',at:'x',m:500,newN:0,up:0}]);is([B.long.id,B.most,B.climb,B.short],['a',null,null,null])});
  await t('a month and a year: only their own routes, the new streets and the share of the place added',()=>{
    const rows=[{at:'2026-12-03',m:2000,newN:4,newM:300},{at:'2026-12-20',m:5000,newN:6,newM:900},{at:'2026-11-30',m:7000,newN:9,newM:1800},{at:'2025-12-10',m:1000,newN:1,newM:100}];
    const m=X.myrPeriod(rows,'2026-12',60000), y=X.myrPeriod(rows,'2026',60000);
    is([m.n,m.m,m.newN,m.newM],[2,7000,10,1200]); near(m.add,.02,1e-9,'1 200 of 60 000 m'); is([y.n,y.newN],[3,19])});
  await t('the marks are passed on the day of the track that took the sum over them, and one not reached is still ahead',()=>{
    /* a place of 10 000 m: 10 % is 1 000 m, 25 % 2 500 m. 600 on 1 Dec, 500 on 5 Dec (1 100: over 10 %), 1 500 on 9 Dec (2 600: over 25 %) */
    const rows=[{at:'2026-12-09',newM:1500},{at:'2026-12-01',newM:600},{at:'2026-12-05',newM:500},{at:'2026-12-20',newM:0}];
    is(X.myrMarks(rows,10000).map(x=>[x.p,x.at]),[[10,'2026-12-05'],[25,'2026-12-09'],[50,''],[75,''],[100,'']])});
  await t('a shared line loses 200 m at each end, measured along the way, and one under 400 m keeps nothing',()=>{
    const l=line(0,1000,10), c=X.myrCut(l); near(len(c),600,.5,'1 000 − 2 × 200'); near(hav(l[0],c[0]),200,.5,'start'); near(hav(l[l.length-1],c[c.length-1]),200,.5,'end');
    is(X.myrCut(line(0,390,10)),[],'390 m'); is(X.MYR_HIDE,200)});
  await t('on a real trail at Besseggen: what is cut is 200 m of its own way at each end',()=>{
    const s=unpack(RIDGE), c=X.myrCut(s); ok(len(s)>500,'a long trail');
    near(len(c),len(s)-400,1,'way kept');
  });
  await t('a run the phone recorded and the watch\'s file of it are one route: the watch\'s line, the streets either opened, one count',()=>{
    /* by hand: the phone's track is 1 000 m north, the watch's 980 m (it cut the corner); the phone opened 3 streets (400 m)
       first, the watch's file 1 more (50 m) that the phone had missed. One workout, ext file:1 (phone) and file:2 among its srcs. */
    const tr=[{id:'file:1',k:'run',at:'2026-12-10T08:00:00Z',pts:line(0,1000,10)},{id:'file:2',k:'run',at:'2026-12-10T08:00:04Z',pts:line(0,980,10)},
      {id:'file:3',k:'bike',at:'2026-12-11T08:00:00Z',pts:line(0,2000,10)}];
    const acts=[{ext:'file:1',source:'file',phone:1,dev:'Bluetooth',elev:30,srcs:[{ext:'file:2'}]}];
    const rows=X.myrRows(tr,acts,{'file:1':{m:400,n:3},'file:2':{m:50,n:1}});
    is(rows.map(r=>[r.id,r.ids,r.newN,r.newM,r.up]),[['file:2',['file:1','file:2'],4,450,30],['file:3',['file:3'],0,0,0]]);
    near(rows[0].m,980,.5,'the watch\'s 980 m, not the phone\'s 1 000');
    /* a phone ride from before the phone mark says only "Bluetooth": still the phone's */
    is(X.myrRows(tr.slice(0,2),[{ext:'file:1',source:'file',dev:'Bluetooth',srcs:[{ext:'file:2'}]}],{})[0].id,'file:2');
    /* two files of one workout and no phone among them: the workout's own file */
    is(X.myrRows(tr.slice(0,2),[{ext:'file:2',source:'file',dev:'Edge',srcs:[{ext:'file:1'}]}],{})[0].id,'file:2');
    is(X.myrRows(tr.slice(0,2),[{ext:'file:1',source:'file',dev:'Edge',srcs:[{ext:'file:2'}]}],{})[0].id,'file:1');
    is(X.myrRows(tr,[],{}).length,3,'no workout joins them: three routes')});
  await t('the drawing keeps north up and the line inside its box',()=>{
    const d=X.myrShape([{lat:60,lon:10},{lat:60.01,lon:10}],40,40,5), n=d.match(/-?\d+(\.\d+)?/g).map(Number);
    ok(n[1]>n[3],'the north end is drawn higher'); ok(n.every(v=>v>=5-1e-9&&v<=35+1e-9),'inside the pad: '+d)});

  /* ---------- through the running app ---------- */
  const {boot}=require('./probe.js');
  const P=await boot({lang:'en',seed:'none',page:{serviceWorkers:'block'},wire:async p=>{
    await p.route('**/data/explore/**',r=>{const n=decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop()), Xd=path.join(DIR,'explore');
      if(n==='index.json')return r.fulfill({contentType:'application/json',body:JSON.stringify({v:1,explore:fs.readdirSync(Xd).map(f=>{const d=JSON.parse(fs.readFileSync(path.join(Xd,f),'utf8'));return{id:d.id,n:d.n,uk:d.n,box:d.box}})})});
      const f=path.join(Xd,n); if(!fs.existsSync(f))return r.fulfill({status:404,body:''}); r.fulfill({contentType:'application/json',body:fs.readFileSync(f)})});
    await p.route('**/api/map/**',r=>r.fulfill({status:404,body:''}));
  }});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), txt=s=>ev(q=>[...document.querySelectorAll(q)].map(e=>e.innerText.trim()).join(' | '),s);
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  /* three real lines as three tracks: the Besseggen trail a ride this month, the longest street of Torshov a run this month whose
     workout climbed 140 m, the next one a hike in May */
  const S=[{p:RIDGE,m:len(unpack(RIDGE))}].concat(OSLO.s.map(q=>q.slice(1)).map(q=>({p:q,m:len(unpack(q))})).sort((a,b)=>b.m-a.m).slice(0,2)), month=await ev(()=>today().slice(0,7));
  const T=[{id:'file:1',k:'bike',at:month+'-02T08:00:00.000Z',p:S[0].p},{id:'file:2',k:'run',at:month+'-01T08:00:00.000Z',p:S[1].p},{id:'file:3',k:'hike',at:'2026-05-01T08:00:00.000Z',p:S[2].p}];
  await ev(async T=>{ST.settings.explore=true;ST.activities=[{id:'w2',type:'run',date:T[1].at.slice(0,10),dist:1,dur:10,elev:140,ext:'file:2'}];save();for(const r of T)await trackPut(r)},T);
  const open=async()=>{await ev(()=>{closeSheet();viewSet('explored.place','oslo');MYR=null;EXP_M=null;TAB='train';NAV=[];go('explored')});await p.waitForSelector('.ex-big')};
  await t('My map leads to My routes, with how many there are',async()=>{await open();await p.waitForFunction(()=>/My routes/.test(document.querySelector('.ex').innerText));
    const row=await ev(()=>{const r=[...document.querySelectorAll('.ex .k-row')].find(e=>/My routes/.test(e.innerText));return r&&r.innerText});ok(/3 routes/.test(row),row);
    await ev(()=>[...document.querySelectorAll('.ex .k-row')].find(e=>/My routes/.test(e.innerText)).click());await p.waitForSelector('.myr-tiles')});
  await t('the bests are the real lengths of the streets, worked out here by the haversine',async()=>{
    const b=await txt('.k-group .k-row'), km=m=>(m<10000?Math.round(m/100)/10:Math.round(m/1000)).toLocaleString('en');
    ok(b.indexOf('Longest')>=0&&b.indexOf(km(S[0].m)+' km')>=0,b); ok(b.indexOf('Biggest climb')>=0&&b.indexOf('140 m')>=0,b);
    const got=await ev(()=>{const o={};MYR.rows.forEach(r=>{o[r.id]=r.m});return o}); T.forEach((r,i)=>near(got[r.id],S[i].m,1,r.id));
  });
  await t('this month counts its two routes and their new streets; the year has three only when May is this year',async()=>{
    const n=await ev(()=>document.querySelector('.myr-tiles .k-tvalue').textContent); is(n,'2');
    const g=await ev(()=>{const k=today().slice(0,7);return MYR.rows.filter(r=>r.at.slice(0,7)===k).reduce((s,r)=>s+r.newN,0)});
    is(await ev(()=>document.querySelectorAll('.myr-tiles .k-tvalue')[1].textContent),String(g));
    await ev(()=>myrPerSet('y'));await p.waitForSelector('.k-chip.on');is(await ev(()=>myrPer()),'y');
    is(await ev(()=>document.querySelector('.myr-tiles .k-tvalue').textContent),await ev(()=>today().slice(0,4)==='2026'?'3':'2'));
    await p.reload();await p.waitForFunction(()=>typeof myrPer==='function');is(await ev(()=>myrPer()),'y','the year is kept over a reload');await ev(()=>myrPerSet('m'));
  });
  await t('a route: its line, the stretches near home that a picture leaves out, Share, and Delete asks first',async()=>{
    await ev(()=>{viewSet('explored.place','oslo');MYR=null;NAV=[{screen:'myRoutes',params:{}}];render()});await p.waitForSelector('.myr-tiles');
    await ev(()=>{NAV.push({screen:'myRoute',params:{id:'file:1'}});render()});await p.waitForSelector('.myr-map');
    is(await ev(()=>[document.querySelectorAll('.myr-hid path').length,document.querySelectorAll('.myr-on path').length,!!document.querySelector('.myr-cap')]),[2,1,true]);
    ok(await ev(()=>[...document.querySelectorAll('.k-btn')].some(b=>/Share/.test(b.textContent))),'Share');
    await ev(()=>myrMore());await p.waitForSelector('#scrim .k-row');await p.click('#scrim .k-row');
    await p.waitForFunction(()=>/Delete this route\?/.test(document.getElementById('scrim').innerText));
    is(await ev(()=>trackIds().then(l=>l.length)),3,'nothing goes before the yes');
    await ev(()=>[...document.querySelectorAll('#scrim button')].find(b=>b.textContent.trim()==='Delete').click());
    await p.waitForFunction(()=>NAV[NAV.length-1].screen==='myRoutes');is(await ev(()=>trackIds()),['file:2','file:3']);
  });
  await t('no place of a route is in the state, the stored page or the copy that syncs',async()=>{
    const all=await ev(()=>JSON.stringify(ST)+JSON.stringify(localStorage)+JSON.stringify(syncSnapshot?syncSnapshot():''));
    ok(!/5992\d{3}|1075\d{3}|59\.92\d|10\.7[4-7]\d/.test(all),'a place of Torshov leaked')});
  await t('a route too short to share without its door says so and offers no Share',async()=>{
    await ev(async()=>{await trackPut({id:'file:9',k:'run',at:today()+'T08:00:00.000Z',p:[5992000,1075000,100,0,100,0]});MYR=null;NAV=[{screen:'myRoute',params:{id:'file:9'}}];render()});
    await p.waitForFunction(()=>document.querySelector('.ex-note'));ok(!(await ev(()=>[...document.querySelectorAll('.k-btn')].some(b=>/Share/.test(b.textContent)))),'Share on 222 m')});
  await t('a route in Kyiv and a trail between towns: each kept, measured and placed; no street count or city share where My map has no town',async()=>{
    /* the longest street of Torshov moved whole to Kyiv's centre, as test/fixtures/rides/anon.js moves a track; its length is
       worked out here from the moved points */
    const st=unpack(S[1].p), d=[50.4501-st[0].lat,30.5234-st[0].lon], kyiv=st.map(q=>({lat:q.lat+d[0],lon:q.lon+d[1]}));
    await ev(async a=>{await trackPut({id:'file:20',k:'run',at:today()+'T07:00:00.000Z',p:exploreKeep(a.k)});await trackPut({id:'file:21',k:'hike',at:today()+'T06:00:00.000Z',p:a.r});MYR=null;NAV=[{screen:'myRoutes',params:{}}];render()},{k:kyiv,r:RIDGE});
    await p.waitForFunction(()=>MYR&&!MYR.wait,null,{timeout:60000});
    const r=await ev(()=>{const x=MYR.rows.find(r=>r.id==='file:20'),h=MYR.rows.find(r=>r.id==='file:21');return{town:x.town.name,cc:x.town.cc,mapped:x.mapped,m:x.m,hike:[h.town.cc,h.town.far,h.mapped]}});
    is([r.town,r.cc,r.mapped],['Kyiv','UA',false]); near(r.m,len(kyiv),2,'length in Kyiv');
    is(r.hike,['NO',true,true],'Besseggen: near a town, and inside My map\'s Jotunheimen, whose trails it counts');
    const pl=await txt('.k-group');ok(/Kyiv/.test(pl)&&/Ukraine/.test(pl)&&/near /.test(pl),pl.slice(0,400));
    await ev(()=>{NAV.push({screen:'myRoute',params:{id:'file:20'}});render()});await p.waitForSelector('.myr-map');
    is(await ev(()=>[...document.querySelectorAll('.myr-tiles .k-tlabel')].map(e=>e.textContent)),['distance']);
  });
  await t('the phone and the watch of one run are one route in the list, and deleting it takes both tracks',async()=>{
    /* the longest street of Torshov as the phone recorded it (file:30) and as the watch's file of the same run (file:31) */
    await ev(async a=>{await trackPut({id:'file:30',k:'run',at:today()+'T05:00:00.000Z',p:a});await trackPut({id:'file:31',k:'run',at:today()+'T05:00:03.000Z',p:a});
      ST.activities.push({id:'w30',type:'run',date:today(),dist:1,dur:10,source:'file',phone:1,dev:'Bluetooth',ext:'file:30',srcs:[{ext:'file:31'}]});save();
      MYR=null;NAV=[{screen:'myRoutes',params:{}}];render()},S[1].p);
    await p.waitForFunction(()=>MYR&&!MYR.wait,null,{timeout:60000});
    is(await ev(()=>MYR.rows.filter(r=>r.id==='file:30'||r.id==='file:31').map(r=>[r.id,r.ids])),[['file:31',['file:30','file:31']]]);
    await ev(()=>{NAV.push({screen:'myRoute',params:{id:'file:31'}});render()});await p.waitForSelector('.myr-map');
    await ev(()=>myrMore());await p.waitForSelector('#scrim .k-row');await p.click('#scrim .k-row');
    await p.waitForFunction(()=>/Delete this route\?/.test(document.getElementById('scrim').innerText));
    await ev(()=>[...document.querySelectorAll('#scrim button')].find(b=>b.textContent.trim()==='Delete').click());
    await p.waitForFunction(()=>NAV[NAV.length-1].screen==='myRoutes');
    is(await ev(()=>trackIds().then(l=>l.filter(x=>x==='file:30'||x==='file:31'))),[]);
  });
  await t('no errors in the page',()=>is(errs,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
