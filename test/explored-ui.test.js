/* OVERHUMAN — My map on the phone (ui/screen-explored.js, ui/map-fog.js, data/map-store.js), through the running app: a workout
   file goes in by the Import screen, the fog lifts along it, and where it went is nowhere but in the phone's own store.
   Whose the tracks are is checked with real accounts: the real Worker over the real schema (test/worker-harness.js), its letter
   with the code caught on the way out. The file is a device's (test/fixtures/rides/run.tcx.gz), placed along Besseggen by the distances it recorded.

     node test/explored-ui.test.js */
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const crypto=require('crypto'), H=require('./worker-harness.js');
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
const BOX=[], net=async(u,i)=>{if(String(u)!=='https://api.resend.com/emails')throw new Error('network unavailable in tests');BOX.push(JSON.parse(i.body));return new Response('{"id":"1"}',{status:200,headers:{'content-type':'application/json'}})};
/* what POST /api/auth/verify answers with: a session of its own and the public user */
const reply=(W,u)=>{const k=crypto.randomBytes(32).toString('hex');W.DB.db.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)').run(crypto.createHash('sha256').update(k).digest('hex'),u.id,1,Date.now()+1e10);return{token:k,user:{id:u.id,handle:u.handle,name:u.handle}}};
(async()=>{
  const W=await H.boot({env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'},net});
  for(const keep of [false,true]){
    const sent=[];
    const P=await boot({lang:'en',seed:'none',session:!keep,page:{serviceWorkers:'block'},wire:async p=>{
      if(keep)await p.route('**/api/**',async r=>{const q=r.request(),u=new URL(q.url()),i={method:q.method(),headers:q.headers()},b=q.postData();if(b!=null&&!/^(GET|HEAD)$/.test(i.method))i.body=b;
        const a=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,i)),h={};a.headers.forEach((v,k)=>{h[k]=v});await r.fulfill({status:a.status,headers:h,body:Buffer.from(await a.arrayBuffer())})});
      /* the places that travel with the app (public/data/explore/) are the fixtures here: Jotunheimen and a corner of Oslo, each with its box */
      await p.route('**/data/explore/**',r=>{const n=decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop()), X=path.join(DIR,'explore');
        if(n==='index.json')return r.fulfill({contentType:'application/json',body:JSON.stringify({v:1,explore:fs.readdirSync(X).map(f=>{const d=JSON.parse(fs.readFileSync(path.join(X,f),'utf8'));return{id:d.id,n:d.n,uk:d.n,box:d.box}})})});
        const f=path.join(X,n); if(!fs.existsSync(f))return r.fulfill({status:404,body:''}); r.fulfill({contentType:'application/json',body:fs.readFileSync(f)})});
      await p.route('**/api/map/**',r=>{const f=path.join(DIR,decodeURIComponent(new URL(r.request().url()).pathname.slice(9)));if(!fs.existsSync(f)||/pmtiles/.test(f))return r.fulfill({status:404,body:''});r.fulfill({contentType:'application/json',body:fs.readFileSync(f)})});
      p.on('request',r=>sent.push(r.url()+' '+(r.postData()||'')));
    }});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(1)}
    const p=P.page, ev=(f,a)=>p.evaluate(f,a), txt=s=>ev(q=>[...document.querySelectorAll(q)].map(e=>e.innerText.trim()).join(' | '),s);
    const bring=async()=>{await ev(()=>importFilesSheet());await p.setInputFiles('#imp_f',[{name:'run.tcx',mimeType:'application/octet-stream',buffer:FILE}]);await p.waitForFunction(()=>IMP&&IMP.plan,null,{timeout:20000});await ev(()=>importGo());await p.waitForSelector('#imp_rides_done');await p.waitForTimeout(300)};
    const open=async()=>{await ev(()=>{closeSheet();viewSet('explored.place','jotunheimen');EXP_M=null;TAB='train';NAV=[];go('explored')});await p.waitForSelector('.ex-big')};
    /* What a phone holds with nobody signed in is measured too, and then the sign-in screen lets no sheet open: it stands aside here.
       After a sign-out, and for a new person, "My map" is off again: off() says so, then switches it on to look under it. */
    if(keep)await ev(()=>{window.gateOn=()=>false;render()});
    const off=async m=>{await ev(()=>{closeSheet();viewSet('explored.place','jotunheimen');EXP_M=null;TAB='train';NAV=[];go('explored')});await p.waitForSelector('.ex-h');is(await ev(()=>exploring()),false,m||'off');await p.click('.ex .k-btn');await p.waitForSelector('.ex-big');is(await txt('.ex-big b'),'0%')};
    if(!keep){
      await t('one quiet row on the sport pages, offering it while it is off, and a file leaves no place behind',async()=>{is(await ev(()=>{const d=document.createElement('div');d.innerHTML=exploredEntry();return[d.querySelector('.k-label').textContent,d.querySelector('.k-sub').textContent,exploredRow('run')!=='',exploredRow('swim')]}),['My map','Walk a city and see how much of it you know',true,'']);await bring();is(await ev(()=>acts().length),1);is(await ev(()=>trackIds()),[])});
      await t('off is how everybody starts: the screen says what it is and offers it, with no count and nothing to delete',async()=>{await ev(()=>{closeSheet();viewSet('explored.place','jotunheimen');EXP_M=null;TAB='train';NAV=[];go('explored')});await p.waitForSelector('.ex-h');
        is(await ev(()=>[!!document.querySelector('.ex-big'),!!document.querySelector('.ex [role=switch]'),!!document.querySelector('.ex .k-row')]),[false,false,false])});
      await t('switched off, the note under the button stands whole above the tab bar on an iPhone 13; mountains are not called a city; the bars have a track to see in light',async()=>{
        const was=p.viewportSize(); await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(300);
        const y=await ev(()=>[[...document.querySelectorAll('.ex-note')].pop().getBoundingClientRect().bottom,document.querySelector('#tabbar').getBoundingClientRect().top]); ok(y[0]<=y[1],'the note ends at '+y[0]+', the bar starts at '+y[1]);
        ok(!/city/i.test(await txt('.ex')),'a city in the mountains');
        const c=await ev(()=>{const h=document.documentElement,o=h.dataset.theme;h.dataset.theme='light';const d=document.createElement('div');d.className='ex-row';d.innerHTML='<i></i>';document.querySelector('.ex').appendChild(d);
          const px=c=>{const x=document.createElement('canvas').getContext('2d');x.fillStyle=getComputedStyle(document.body).backgroundColor;x.fillRect(0,0,1,1);if(c){x.fillStyle=c;x.fillRect(0,0,1,1)}return x.getImageData(0,0,1,1).data[0]};
          const r=[px(),px(getComputedStyle(d.firstChild).backgroundColor)];d.remove();if(o)h.dataset.theme=o;else delete h.dataset.theme;return r}); ok(c[0]-c[1]>=20,'track '+c[1]+' on '+c[0]);
        await p.setViewportSize(was);
      });
      await t('Glittertinden was named in light and not in dark: the ground stands clear of the title in both',async()=>{
        const at=await ev(async()=>{const o=document.documentElement.dataset.theme,out=[];for(const th of ['dark','light']){ST.settings.theme=th;applyTheme();render();await new Promise(r=>setTimeout(r,900));MAPV.key='';mapUpdate();
          const b=MAPWANT.box,m=document.getElementById('ohmap').getBoundingClientRect(),h=document.querySelector('.ex .k-head').getBoundingClientRect(),q=MAPV.map.project([b[0],b[3]]);out.push(Math.round(m.top+q.y-h.bottom))}ST.settings.theme=o||'dark';applyTheme();render();return out});
        ok(at[0]>=0&&at[1]>=0,'the north edge under the title, dark and light: '+at);
      });
      await t('ordinary routes never carry the clouds, switched on or off',async()=>{for(const v of ['0','1']){await ev(v=>{exSwitch(v);NAV=[];rtOpen('run')},v);await p.waitForTimeout(500);is(await ev(()=>[!!document.querySelector('.rt-map'),!!document.querySelector('#view .ex,#view .ex-map'),!!(typeof MAPV!=='undefined'&&MAPV&&MAPV.want&&MAPV.want.fog)]),[true,false,false],v)}await ev(()=>exSwitch('0'))});
      await t('switched on by a tap: 0 % and what to do about it; the same file now leaves its track; switched off, the next one does not',async()=>{await ev(()=>{NAV=[];go('explored')});await p.waitForSelector('.ex-h');await p.click('.ex .k-btn');await p.waitForSelector('.ex-big');is(await txt('.ex-big b'),'0%');ok((await txt('.ex-note')).length>20,'no words');
        await ev(()=>rmAct(acts()[0].id));await ev(()=>{ST.extGone=[];save()});await bring();is((await ev(()=>trackIds())).length,1,'on');
        await ev(()=>rmAct(acts()[0].id));await open();is(await ev(()=>trackIds()),[],'gone with its workout');await p.click('.ex [role=switch]');await p.waitForSelector('.ex-h');
        await ev(()=>{ST.extGone=[];save()});await bring();is(await ev(()=>trackIds()),[],'off again')});
      await P.close();continue;
    }
    await t('with the switch on, a file opens the trail it went along',async()=>{
      await ev(()=>exSwitch('1')); await bring(); is(await ev(()=>trackIds()),[await ev(()=>acts()[0].ext)]); await open();
      /* 2.66 km by the domain test, where the distances and the trails are the same; the real place holds 235.9, this cut 15.9 */
      const r=await ev(()=>{const s=exSee();return[s.m/1000,s.all/1000]}); ok(Math.abs(r[0]-2.66)<.3,'opened '+r[0]); ok((await txt('.ex-big b'))===Math.round(r[0]/r[1]*100)+'%',await txt('.ex-big b'));
    });
    await t('where it went is in no request, not in the state, the storage or the backup (the AI reads the state)',async()=>{
      const r=await ev(async()=>{let b=null;const was=URL.createObjectURL;URL.createObjectURL=x=>{b=x;return'blob:x'};try{exportData()}finally{URL.createObjectURL=was}
        return{state:JSON.stringify(ST),local:JSON.stringify(Object.assign({},localStorage)),file:b?await b.text():''}});
      ok(r.file.length>200,'no backup'); for(const k in r)ok(!SPOT.test(r[k].replace(/[\d-]{10}T[\d:.]+Z?/g,'')),k+': '+(SPOT.exec(r[k])||[])[0]); ok(sent.length>5,'nothing was asked'); is(sent.filter(u=>SPOT.test(u)),[]);
      const T=await ev(async()=>JSON.stringify(await mapKv(trackKey(acts()[0].ext)))); ok(/6150|6149/.test(T),'the track itself should hold the place: '+T.slice(0,80)); is(Object.keys(JSON.parse(T)).sort(),['at','id','k','p']);
    });
    await t('undoing the import takes the track with it, deleting the workout too',async()=>{
      await ev(()=>undoImport(ST.imports[ST.imports.length-1].id)); await p.waitForTimeout(300); is(await ev(()=>trackIds()),[],'undone');
      await bring(); is((await ev(()=>trackIds())).length,1); await ev(()=>rmAct(acts()[0].id)); await open(); is(await ev(()=>trackIds()),[],'deleted'); is(await txt('.ex-big b'),'0%');
    });
    await t('"Delete the tracks" asks, then the fog is back and the workout stays',async()=>{
      await ev(()=>{ST.extGone=[];save()}); await bring(); await open(); ok((await txt('.ex-big b'))!=='0%','nothing opened');
      await p.click('.ex .k-row[onclick="exDrop()"]'); await p.waitForSelector('#scrim .btn.danger'); ok(/1 track/.test(await txt('#sheet h3, #scrim h3')),await txt('#scrim h3')); await p.click('#scrim .btn.danger');
      await p.waitForFunction(()=>EXP_M&&!EXP_M.wait&&document.querySelector('.ex-big b')&&document.querySelector('.ex-big b').innerText==='0%'); is(await ev(async()=>[(await trackIds()).length,acts().length]),[0,1]);
    });
    const kept=()=>ev(async()=>(await mapKeys()).map(String).filter(k=>/^(trk|exp)/.test(k)).sort()), gone=()=>p.waitForFunction(()=>document.querySelector('.ex-big b')&&document.querySelector('.ex-big b').innerText==='0%');
    const land=async u=>{await ev(r=>{authLanded(r)},reply(W,u));await p.waitForFunction(()=>signedIn()&&!SYNCING&&CL().rev>0&&syncSettled(),null,{timeout:15000});await ev(()=>closeSheet())};
    const out=async()=>{ok(await ev(()=>signOut()),'the sign-out was refused')};
    await t('"Clear everything" leaves no track and nothing worked out from one, whoever they belonged to',async()=>{
      await ev(()=>{acts().slice().forEach(a=>rmAct(a.id));ST.extGone=[];save()}); await bring(); await open(); ok((await txt('.ex-big b'))!=='0%','nothing opened');
      await ev(async()=>{await mapKvPut('trk/@one/x',{id:'x'});await mapKvPut('exp/@one/oslo',{v:1});await mapKvPut('gpx-own',1)}); const id=await ev(()=>acts()[0].ext);
      is(await kept(),['exp/@one/oslo','exp/jotunheimen','trk/'+id,'trk/@one/x'].sort());
      await ev(()=>{TAB='me';NAV=[{screen:'dataio',params:{}}];render()}); await p.click('[onclick="wipe()"]'); await p.waitForSelector('.wipe-page'); await p.click('[data-wipe="all"]'); await p.click('#wipe_go'); await p.waitForSelector('#wipe_yes'); await p.click('#wipe_yes'); await p.waitForFunction(()=>!acts().length,null,{timeout:15000}); await p.waitForTimeout(400);
      is(await kept(),[]); is(await ev(()=>mapKv('gpx-own')),1,'the wipe took something that is no track'); await off('cleared');
    });
    const anna=W.user('anna','Anna'), bob=W.user('bob','Bob'), carl=W.user('carl','Carl');
    await t('the same person goes on: the first account signed into gets what this phone kept, signed out it is not seen, signed in again it is back',async()=>{
      await bring(); const id=await ev(()=>acts()[0].ext); await land(anna); is(await ev(()=>trackIds()),[id]); is(await kept(),['trk-own','trk/@'+anna.id+'/'+id].sort()); await open(); ok((await txt('.ex-big b'))!=='0%','the map is empty after the sign-in');
      await out(); is(await ev(()=>trackIds()),[],'signed out'); await off('signed out');
      await ev(()=>trackPut({id:'between',k:'run',at:'2026-01-01',p:[1,1,1,1]})); await land(anna); is((await ev(()=>trackIds())).sort(),['between',id].sort(),'Anna again');
    });
    await t('another person signing in on the same phone finds nothing: not the first one\'s tracks, not those kept with nobody signed in',async()=>{
      await out(); await ev(()=>trackPut({id:'guest',k:'run',at:'2026-01-01',p:[1,1,1,1]})); await land(bob); is(await ev(()=>trackIds()),[]); await off('Bob');
      ok(!(await kept()).some(k=>/guest/.test(k)),'a track of nobody\'s is still there'); await out(); is(await ev(()=>trackIds()),[]); await land(anna); is((await ev(()=>trackIds())).length,2,'Anna\'s own');
    });
    await t('the account deleted: its tracks go from this phone, the workouts stay, and the next person who signs in sees none',async()=>{
      await open(); ok((await txt('.ex-big b'))!=='0%','nothing to lose'); ok((await kept()).some(k=>k.indexOf('exp/@'+anna.id)===0),'nothing worked out');
      await ev(()=>eraseAsk()); await p.waitForSelector('#er_ask'); await p.click('#er_ask'); await p.waitForSelector('#er_code'); await p.fill('#er_code',/\b(\d{6})\b/.exec(BOX[BOX.length-1].subject)[1]); await p.click('[onclick^="eraseConfirm"]');
      await p.waitForFunction(()=>!signedIn()); await p.waitForTimeout(400); is(W.DB.db.prepare('SELECT COUNT(*) AS c FROM users WHERE id=?').get(anna.id).c,0);
      is((await kept()).filter(k=>/^trk\//.test(k)||k.indexOf(anna.id+'/')>0),[]); is(await ev(()=>mapKv('trk-own')),'*','the id of a deleted account is kept'); is(await ev(()=>acts().length),1,'the workout'); await open(); await gone();
      await ev(()=>trackPut({id:'after',k:'run',at:'2026-01-01',p:[1,1,1,1]})); is(await ev(()=>trackIds()),['after'],'with nobody signed in'); await land(carl); is(await ev(()=>trackIds()),[]); await open(); is(await txt('.ex-big b'),'0%'); is((await kept()).filter(k=>/^trk\//.test(k)),[]);
    });
    await t('the page closed in the middle of it: the next start finishes the deletion',async()=>{
      await ev(async()=>{await mapKvPut('trk/@dan/x',{id:'x'});localStorage.setItem(TRACK_GONE,'dan')}); await p.reload({waitUntil:'load'}); await p.waitForTimeout(400); await ev(()=>{save()}); await p.waitForTimeout(400);
      is((await kept()).filter(k=>/dan/.test(k)),[]); is(await ev(()=>localStorage.getItem(TRACK_GONE)),null);
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
