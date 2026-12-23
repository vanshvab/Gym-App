/* OVERHUMAN — My map on the phone (ui/screen-explored.js, ui/map-fog.js, data/map-store.js), through the running app: a workout
   file goes in by the Import screen, the fog lifts along it, and where it went is nowhere but in the phone's own store.
   The file is a device's (test/fixtures/rides/run.tcx.gz), placed along Besseggen by the distances it recorded.

     node test/explored-ui.test.js */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const {boot}=require('./probe.js'), FX=path.join(__dirname,'fixtures'), DIR=path.join(FX,'maps');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(v,m){if(!v)throw new Error(m)}
const ROW=JSON.parse(fs.readFileSync(path.join(DIR,'routes/osm/8_122.json'),'utf8')).rows[0], PTS=[], AT=[0]; {let y=0,x=0;for(let i=0;i<ROW.p.length;i+=2){y+=ROW.p[i];x+=ROW.p[i+1];PTS.push([y/1e5,x/1e5])}}
for(let i=1;i<PTS.length;i++)AT.push(AT[i-1]+Math.hypot((PTS[i][0]-PTS[i-1][0])*111195,(PTS[i][1]-PTS[i-1][1])*111195*Math.cos(61.5*Math.PI/180)));
const on=m=>{let i=1;while(i<AT.length-1&&AT[i]<m)i++;const f=(m-AT[i-1])/(AT[i]-AT[i-1]);return[0,1].map(k=>(PTS[i-1][k]+(PTS[i][k]-PTS[i-1][k])*f).toFixed(8))};
const FILE=Buffer.from(zlib.gunzipSync(fs.readFileSync(path.join(FX,'rides/run.tcx.gz'))).toString('utf8').replace(/(<Trackpoint>\s*<Time>[^<]*<\/Time>)([\s\S]*?<DistanceMeters>)([\d.]+)/g,(q,a,c,m)=>{const z=on(+m);
  return a+'<Position><LatitudeDegrees>'+z[0]+'</LatitudeDegrees><LongitudeDegrees>'+z[1]+'</LongitudeDegrees></Position>'+c+m}));
const SPOT=/61\.(4[89]|5[01])\d|8\.(6|7|8)\d{3}|61(4[89]|5[01])\d{3}/;      // a place on the ridge, in degrees or as kept
(async()=>{
  for(const keep of [false,true]){
    const sent=[];
    const P=await boot({lang:'en',seed:'none',page:{serviceWorkers:'block'},wire:async p=>{
      if(keep)await p.route('**/js/data/map-store.js*',r=>{const s=fs.readFileSync(path.join(__dirname,'../public/js/data/map-store.js'),'utf8');if(!s.includes('EXPLORED_KEEP=false'))throw new Error('no switch');r.fulfill({contentType:'text/javascript',body:s.replace('EXPLORED_KEEP=false','EXPLORED_KEEP=true')})});
      await p.route('**/api/map/**',r=>{const f=path.join(DIR,decodeURIComponent(new URL(r.request().url()).pathname.slice(9)));if(!fs.existsSync(f)||/pmtiles/.test(f))return r.fulfill({status:404,body:''});r.fulfill({contentType:'application/json',body:fs.readFileSync(f)})});
      p.on('request',r=>sent.push(r.url()+' '+(r.postData()||'')));
    }});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
    const p=P.page, ev=(f,a)=>p.evaluate(f,a), txt=s=>ev(q=>[...document.querySelectorAll(q)].map(e=>e.innerText.trim()).join(' | '),s);
    const bring=async()=>{await ev(()=>importFilesSheet());await p.setInputFiles('#imp_f',[{name:'run.tcx',mimeType:'application/octet-stream',buffer:FILE}]);await p.waitForFunction(()=>IMP&&IMP.plan,null,{timeout:20000});await ev(()=>importGo());await p.waitForSelector('#imp_rides_done');await p.waitForTimeout(300)};
    const open=async()=>{await ev(()=>{closeSheet();viewSet('explored.place','jotunheimen');EXP_M=null;TAB='sport';NAV=[];go('explored')});await p.waitForSelector('.ex-big')};
    if(!keep){
      await t('no way in until Ivan has chosen, and a file leaves no place behind',async()=>{is(await ev(()=>exploredEntry()),'');await bring();is(await ev(()=>acts().length),1);is(await ev(()=>trackIds()),[])});
      await t('nobody has been anywhere: 0 %, and what to do about it',async()=>{await open();is((await txt('.ex-big b')),'0%');ok((await txt('.ex-note')).length>20,'no words');is(await ev(()=>!!document.querySelector('.ex .k-row')),false,'a delete with nothing to delete')});
      await P.close();continue;
    }
    await t('with the switch on, a file opens the trail it went along',async()=>{
      await bring(); is(await ev(()=>trackIds()),[await ev(()=>acts()[0].ext)]); await open();
      /* 2.66 km by the domain test, where the distances and the trails are the same; the real place holds 235.9, this cut 15.9 */
      const r=await ev(()=>{const s=exSee();return[s.m/1000,s.all/1000]}); ok(Math.abs(r[0]-2.66)<.3,'opened '+r[0]); ok((await txt('.ex-big b'))===Math.round(r[0]/r[1]*100)+'%',await txt('.ex-big b'));
    });
    await t('where it went is in no request, not in the state, the storage or the backup (the AI reads the state)',async()=>{
      const r=await ev(async()=>{let b=null;const was=URL.createObjectURL;URL.createObjectURL=x=>{b=x;return'blob:x'};try{exportData()}finally{URL.createObjectURL=was}
        return{state:JSON.stringify(ST),local:JSON.stringify(Object.assign({},localStorage)),file:b?await b.text():''}});
      ok(r.file.length>200,'no backup'); for(const k in r)ok(!SPOT.test(r[k].replace(/[\d-]{10}T[\d:.]+Z?/g,'')),k+': '+(SPOT.exec(r[k])||[])[0]); ok(sent.length>5,'nothing was asked'); is(sent.filter(u=>SPOT.test(u)),[]);
      const T=await ev(async()=>JSON.stringify(await mapKv(trackKey(acts()[0].ext)))); ok(/6150|6149/.test(T),'the track itself should hold the place: '+T.slice(0,80)); is(Object.keys(JSON.parse(T)).sort(),['at','id','k','p']);
    });
    await t('another account on this phone does not see it; nobody\'s joins the one signed into',async()=>{
      is(await ev(async()=>{const real=syncOwner;const at=o=>{window.syncOwner=()=>o};try{const id=(await trackIds())[0];await trackPut({id:id,k:'run',at:'2026-01-01',p:[1,1,1,1]});at('one');const a=(await trackIds()).length;at('two');const b=(await trackIds()).length;at('one');await trackMove('one','');at('');const c=(await trackIds()).length;return[a,b,c]}finally{window.syncOwner=real}}),[1,0,1]);
    });
    await t('undoing the import takes the track with it, deleting the workout too',async()=>{
      await ev(()=>undoImport(ST.imports[ST.imports.length-1].id)); await p.waitForTimeout(300); is(await ev(()=>trackIds()),[],'undone');
      await bring(); is((await ev(()=>trackIds())).length,1); await ev(()=>rmAct(acts()[0].id)); await open(); is(await ev(()=>trackIds()),[],'deleted'); is(await txt('.ex-big b'),'0%');
    });
    await t('"Delete the tracks" asks, then the fog is back and the workout stays',async()=>{
      await ev(()=>{ST.extGone=[];save()}); await bring(); await open(); ok((await txt('.ex-big b'))!=='0%','nothing opened');
      await p.click('.ex .k-row'); await p.waitForSelector('#scrim .btn.danger'); ok(/1 track/.test(await txt('#sheet h3, #scrim h3')),await txt('#scrim h3')); await p.click('#scrim .btn.danger');
      await p.waitForFunction(()=>EXP_M&&!EXP_M.wait&&document.querySelector('.ex-big b')&&document.querySelector('.ex-big b').innerText==='0%'); is(await ev(async()=>[(await trackIds()).length,acts().length]),[0,1]);
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
