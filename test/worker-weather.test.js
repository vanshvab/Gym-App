/* OVERHUMAN — Worker: the forecast for a workout outside (worker/weather.js), against replies recorded from MET Norway on
   28 Dec 2026 (test/fixtures/metno/, CC BY 4.0). What is held comes from the service's terms and the privacy rule of the
   route: only a rounded place goes out, with the app's public name; never again before Expires; If-Modified-Since after it;
   a stranger is turned away before anything is asked; nothing of the place is written to a table or a log line.
     node test/worker-weather.test.js */
const fs=require('fs'),path=require('path');
const {boot}=require('./worker-harness.js');
const FX=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','metno',f+'.json'),'utf8'));
let pass=0,fail=0;const T=[],t=(n,f)=>T.push([n,f]);
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}, ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const NOW=Date.parse('2026-12-28T14:12:00Z');
(async()=>{
  /* caches.default as Cloudflare has it: a copy by URL, answered as a new Response each time */
  const kept=new Map(), key=r=>typeof r==='string'?r:r.url;
  globalThis.caches={default:{match:async r=>{const x=kept.get(key(r));return x?new Response(x.body,{headers:x.headers}):undefined},put:async(r,s)=>{kept.set(key(r),{body:await s.text(),headers:[...s.headers]})}}};
  const W=await import(path.join(__dirname,'..','worker','weather.js'));
  const asked=[], met=(f,status=200,extra)=>async(url,init)=>{asked.push({url:String(url),init});const x=FX(f);return new Response(status===304||status>=400?null:JSON.stringify(x.body),{status,headers:Object.assign({},x.headers,extra)})};
  const ask=(b,f,now=NOW)=>W.weatherRoute(b,f,now), clean=()=>{kept.clear();asked.length=0;W.wxReset()};
  const logs=[], log=console.log;

  t('only the place, to two decimals, and the app\'s public name go out',async()=>{
    clean();const r=await ask({lat:59.91273,lon:10.74609},met('oslo'));is(r.status,200);
    is(asked[0].url,'https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=59.91&lon=10.75');
    is(asked[0].init.headers,{'user-agent':'OVERHUMAN/1.0 (+https://overhuman.app)',accept:'application/json','cf-connecting-ip':'2a06:98c0:3600::103'});
  });
  t('the reply is cut to what is read: the first hour of Oslo as recorded, a missing gust stays missing',async()=>{
    /* recorded for 14:00Z: 0.9 degrees, wind 1.3, gust 2.2, no rain, fog; the Kyiv file has no gusts and no thunder at all */
    clean();const o=await (await ask({lat:59.9,lon:10.8},met('oslo'))).json(), a=o.rows.find(r=>r.t===Date.parse('2026-12-28T14:00:00Z'));
    is([a.n,a.c,a.f,a.w,a.g,a.p,a.s],[1,0.9,0.9,1.3,2.2,0,'fog']);is(o.old,false);ok(o.rows.some(r=>r.n===6));
    const k=await (await ask({lat:50.5,lon:30.5},met('kyiv'))).json();ok(k.rows.every(r=>r.g===null&&r.th===null));ok(JSON.stringify(k).length<FX('kyiv').body.properties.timeseries.length*160,'not cut');
  });
  t('the forecast the screens are swept with is this recording, cut by this Worker',()=>is(W.wxTrim(FX('oslo').body).rows,FX('oslo-cut').rows));
  t('two people within one square of about a kilometre are one request; after Expires it is asked with If-Modified-Since, and 304 renews the copy',async()=>{
    clean();await ask({lat:59.901,lon:10.803},met('oslo'));await ask({lat:59.898,lon:10.798},met('oslo'));is(asked.length,1,'asked');
    /* Expires was 14:35:57, half of the hourly update from 14:12 is 14:42: the later of the two */
    await ask({lat:59.9,lon:10.8},met('oslo'),Date.parse('2026-12-28T14:41:00Z'));is(asked.length,1,'asked before its time');
    const late=Date.parse('2026-12-28T14:43:00Z'), r=await (await ask({lat:59.9,lon:10.8},met('oslo',304,{expires:'Mon, 28 Dec 2026 15:20:00 GMT'}),late)).json();
    is(asked[1].init.headers['if-modified-since'],'Mon, 28 Dec 2026 14:04:38 GMT');is(r.exp,Date.parse('2026-12-28T15:20:00Z'));is(r.old,false);ok(r.rows.length>50);
  });
  t('outside the Nordics, where the model is new every six hours, a copy stands for three',async()=>{
    clean();const r=await (await ask({lat:50.5,lon:30.5},met('kyiv'))).json();is(r.exp,NOW+3*3600e3);
  });
  t('told to slow down (429): the old copy with its own time, marked old, and nobody asks again for ten minutes',async()=>{
    clean();const first=await (await ask({lat:59.9,lon:10.8},met('oslo'))).json(), late=NOW+3600e3;
    const r=await (await ask({lat:59.9,lon:10.8},met('oslo',429),late)).json();is(r.old,true);is(r.upd,first.upd);is(asked.length,2);
    is((await ask({lat:60.4,lon:5.3},met('oslo'),late+5*60e3)).status,429);is(asked.length,2,'asked while throttled');
    is((await ask({lat:60.4,lon:5.3},met('oslo'),late+11*60e3)).status,200);
  });
  t('down, forbidden, or something that is not a forecast: 502 with no figures, never made up',async()=>{
    for(const f of [met('oslo',500),met('oslo',403),async()=>{throw new Error('down')},async()=>new Response('<html>',{status:200}),async()=>new Response('{"properties":{"timeseries":[]}}',{status:200})]){
      clean();const r=await ask({lat:59.9,lon:10.8},f);is([r.status,await r.json()],[502,{error:'weather.none'}]);is(kept.size,0);
    }
  });
  t('not a place is refused and nothing goes out',async()=>{
    clean();for(const b of [null,{},[],{lat:'59.9',lon:10},{lat:91,lon:0},{lat:0,lon:181},{lat:NaN,lon:1}])is((await ask(b,met('oslo'))).status,400,JSON.stringify(b));is(asked.length,0);
  });

  t('a stranger is turned away before anything is asked; a member is answered; no place in any table or log line',async()=>{
    clean();const H=await boot({net:met('oslo')}), a=H.user('anna');console.log=(...x)=>logs.push(x.join(' '));
    let s,r,g;try{s=await H.call('POST','weather',{lat:59.9127,lon:10.7461});r=await H.call('POST','weather',{lat:59.9127,lon:10.7461},a,{'cf-connecting-ip':'192.0.2.7'});g=await H.call('GET','weather',undefined,a)}finally{console.log=log}
    is(s.status,401);ok(!s.data.rows);is(r.status,200);ok(r.data.rows.length>50);is(asked.length,1);ok(g.status===404||g.status===405,'GET '+g.status);
    ok(!/anna|59\.912|10\.746|Bearer|forwarded|192\.0/i.test(JSON.stringify(asked[0].init.headers)+asked[0].url),'more than the place went out');
    const tables=H.DB.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    ok(!/59\.9|10\.7/.test(JSON.stringify(tables.map(x=>H.DB.db.prepare('SELECT * FROM "'+x.name+'"').all()))),'the place is in a table');
    ok(!/59\.9|10\.7/.test(logs.join('\n')),'the place is in the log');
  });
  t('a burst from many places at once: five a second go on, the rest are told to come back, and the next second is free',async()=>{
    clean();const st=[];for(let i=0;i<7;i++)st.push((await ask({lat:50+i,lon:10},met('oslo'))).status);
    is(st,[200,200,200,200,200,429,429]);is(asked.length,5);is((await ask({lat:56,lon:10},met('oslo'),NOW+1000)).status,200);
  });
  t('one member cannot flood it: the 31st request in a quarter of an hour is 429',async()=>{
    clean();const H=await boot({net:met('oslo')}), a=H.user('anna');let l;for(let i=0;i<31;i++)l=await H.call('POST','weather',{lat:59.9,lon:10.8},a,{'cf-connecting-ip':'192.0.2.7'});
    is(l.status,429);is(asked.length<=1,true,'asked '+asked.length);
  });
  for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
