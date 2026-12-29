/* Where the runs of a day on snow come from by themselves (docs/GARMIN.md): the original file through the person's own Garmin key,
   and the pushed summary once Garmin's own names of its fields are written down. Garmin is a mock of the endpoint its public client
   documents (download_activity: a ZIP); the day is constructed (test/snow-day.js).
     node test/snow-sources.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib'), H=require('./worker-harness.js'), D=require('./snow-day.js');
let pass=0,fail=0; const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const crc32=b=>{let c=~0;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c&1?(c>>>1)^0xedb88320:c>>>1}return(~c)>>>0};
function zip1(name,data){const n=Buffer.from(name),z=zlib.deflateRawSync(data),l=Buffer.alloc(30),c=Buffer.alloc(46),e=Buffer.alloc(22);l.writeUInt32LE(0x04034b50,0);c.writeUInt32LE(0x02014b50,0);
  [[l,8,14],[c,10,16]].forEach(([b,m,k])=>{b.writeUInt16LE(8,m);b.writeUInt32LE(crc32(data),k);b.writeUInt32LE(z.length,k+4);b.writeUInt32LE(data.length,k+8);b.writeUInt16LE(n.length,k+12)});
  e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(1,8);e.writeUInt16LE(1,10);e.writeUInt32LE(46+n.length,12);e.writeUInt32LE(30+n.length+z.length,16);return Buffer.concat([l,n,z,c,n,e])}
const START=Date.UTC(2026,0,4,9,0,0)/1000, ZIP=zip1('1_ACTIVITY.fit',D.dayFit({start:START}));
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url'), JWT=b64({alg:'RS256'})+'.'+b64({exp:Math.floor(Date.now()/1000)+86400})+'.s', API='https://personal.connectapi.garmin.com';
const LOG=[]; let mode='ok';
async function net(url,init){url=String(url);LOG.push(url);const auth=(init&&init.headers&&init.headers.authorization)||'';
  if(url===API+'/personalapitoken-service/personal-api/personal-api-key/token')return new Response(JWT);
  if(url===API+'/download-service/files/activity/777'){if(auth!=='Bearer '+JWT)return new Response('',{status:401});if(mode==='429')return new Response('',{status:429,headers:{'retry-after':'120'}});if(mode==='404')return new Response('',{status:404});return new Response(ZIP)}
  throw new Error('network unavailable in tests: '+url)}
const KEY=Buffer.alloc(32,7).toString('base64'), ENV={GARMIN_CLIENT_ID:'c',GARMIN_CLIENT_SECRET:'s',GARMIN_TOKEN_KEY:KEY,GARMIN_WEBHOOK_SECRET:'hook0123456789abcdef0123',GARMIN_PERSONAL_EMAILS:'owner@example.no'};
(async()=>{
  const W=await H.boot({env:ENV,net}), a=W.user('anna'), o=W.user('owner'), F='https://overhuman.app/api/integrations/garmin/personal/file/';
  const get=(id,who)=>W.fetchRaw(new Request(F+id,{headers:who?{authorization:'Bearer '+who.token}:{}}));
  await t('the original file: nobody signed out, nobody but the owner of the key, and nothing before the key',async()=>{
    is([(await get(777)).status,(await get(777,a)).status,(await get(777,o)).status],[401,403,409]); is(LOG.length,0,'Garmin was asked');
  });
  await t('the file passes through as Garmin gave it and is not kept',async()=>{
    is((await W.call('POST','integrations/garmin/personal/key',{key:'PERSONAL-KEY-0123456789'},o)).status,200);
    const r=await get(777,o); is([r.status,r.headers.get('cache-control')],[200,'no-store']); is(Buffer.compare(Buffer.from(await r.arrayBuffer()),ZIP),0);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM garmin_records').get().n,0);
  });
  await t('no file is 404; when Garmin asks to wait, the next question does not reach it',async()=>{
    mode='404'; is((await get(777,o)).status,404); mode='429'; is((await get(777,o)).status,429); LOG.length=0; is([(await get(777,o)).status,LOG.length],[429,0]); mode='ok';
  });
  await t('a pushed day: descent and top speed are read only by the names written down for it, on snow alone',async()=>{
    const {garminNormalize}=await import(path.join(__dirname,'..','worker','garmin.js')); const it={summaryId:'1',activityType:'RESORT_SKIING_SNOWBOARDING_WS',startTimeInSeconds:START,startTimeOffsetInSeconds:3600,durationInSeconds:7200,nameA:4120.4,nameB:16.4};
    const off=garminNormalize('activity',it), on=garminNormalize('activity',it,{down:'nameA',vmax:'nameB'}), run=garminNormalize('activity',Object.assign({},it,{activityType:'RUNNING'}),{down:'nameA',vmax:'nameB'});
    is([off.data.down,off.data.vmax,on.data.down,on.data.vmax,run.data.down],[undefined,undefined,4120,59,undefined]);
  });
  /* the phone */
  const JS=path.join(__dirname,'..','public','js'), FILES=['core/dates.js','domain/activities.js','domain/act-merge.js','domain/sport-map.js','domain/ble-session.js','domain/fit.js','domain/snow-runs.js','data/zip.js','data/snow-files.js'];
  const asked=[]; let answer=()=>new Response(ZIP), saved=0;
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,RegExp,Set,Map,Promise,Blob,Response,DecompressionStream,TextDecoder,AbortSignal,isFinite,parseFloat,parseInt,
    CL:()=>({token:'T'}),save(){saved++},stMemo:(...x)=>x[x.length-1](),renderBg(){},fetch:async u=>{asked.push(u.split('/').pop());return answer()}}; vm.createContext(ctx);
  vm.runInContext('let ST={activities:[]};'+FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+'\n;globalThis.A={snowFiles,snowWants,set:l=>{ST.activities=l},get:()=>ST.activities}',ctx); const A=ctx.A;
  const day=(n,o)=>Object.assign({id:'d'+n,type:'snowboard',gtype:'resort_snowboarding',source:'garmin',via:'garmin_personal',ext:'garmin:'+n,date:'2026-01-'+String(n).padStart(2,'0'),t:'10:00',dur:200,elev:565},o);
  await t('a sync brings the runs of the four newest days, writes nothing over what was there, and asks no day twice',async()=>{
    A.set([1,2,3,4,5,6].map(n=>day(n)).concat(day(7,{gtype:'running',type:'run'}))); is(await A.snowFiles(),4); is(asked,['6','5','4','3']); const x=A.get()[5]; is([x.runs.length,x.elev,x.dur],[2,565,200]);
    if(Math.abs(x.down-500)>5)throw new Error('descent '+x.down); asked.length=0; await A.snowFiles(); is(asked,['2','1']); asked.length=0; is([await A.snowFiles(),asked.length],[0,0]);
  });
  await t('a day with no file is not asked about again; asked to wait, the phone stops',async()=>{
    A.set([day(1),day(2)]); answer=()=>new Response('',{status:404}); asked.length=0; await A.snowFiles(); is([A.get().map(x=>x.runs),asked.length],[[[],[]],2]); 
    A.set([day(1),day(2)]); answer=()=>new Response('',{status:429}); asked.length=0; await A.snowFiles(); is([asked.length,'runs' in A.get()[1]],[1,false]);
  });
  await t('no key of one\'s own: nothing is asked',async()=>{A.set([day(1,{via:'garmin_starter'}),day(2,{via:undefined})]);asked.length=0;await A.snowFiles();is(asked.length,0)});
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
