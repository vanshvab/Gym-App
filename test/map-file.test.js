/* OVERHUMAN — the map's files from the server (worker/map.js), read by the real PMTiles reader out of a real small map:
   Besseggen, made by scripts/maps/build_map.py (test/fixtures/maps, OpenStreetMap, ODbL).

     node test/map-file.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const DIR=path.join(__dirname,'fixtures/maps');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* An R2 bucket over the folder: get(key, {range}) → {body, size, httpEtag} or null, as Cloudflare documents it. */
const bucket={asked:[],get(k,o){this.asked.push(k);const f=path.join(DIR,k);if(!fs.existsSync(f))return Promise.resolve(null);const b=fs.readFileSync(f),r=o&&o.range;
  return Promise.resolve({size:b.length,httpEtag:'"a"',body:new Blob([r?b.subarray(r.offset,r.offset+r.length):b]).stream()})}};
(async()=>{
  const {boot}=require('./worker-harness.js'); const W=await boot({});
  const get=(p,h,e)=>{W.env.MAPS=e?undefined:bucket;return W.fetchRaw(new Request('https://x/api/map/'+p,{headers:h||{}}))};
  await t('without a bucket the map is not there, and nothing breaks',async()=>is((await get('index.json',{},W.env)).status,404));
  await t('an empty bucket: not there; a bucket that fails: "try later", so the phone opens its own copy',async()=>{
    const ask=async b=>{W.env.MAPS=b;const r=await W.fetchRaw(new Request('https://x/api/map/index.json'));return[r.status,r.headers.get('cache-control')]};
    is(await ask({get:async()=>null}),[404,'no-store']); is(await ask({get:async()=>{throw new Error('R2 is down')}}),[503,'no-store']);
  });
  await t('a part of the map file, with the right numbers on it',async()=>{
    const r=await get('besseggen.pmtiles',{range:'bytes=0-6'}); is(r.status,206); is(Buffer.from(await r.arrayBuffer()).toString(),'PMTiles');
    is(r.headers.get('content-range'),'bytes 0-6/'+fs.statSync(path.join(DIR,'besseggen.pmtiles')).size);
  });
  await t('never the whole file, never a huge part, never a path out of the bucket',async()=>{
    is([(await get('besseggen.pmtiles')).status,(await get('besseggen.pmtiles',{range:'bytes=0-99999999'})).status,(await get('besseggen.pmtiles',{range:'bytes=5-'})).status],[416,416,416]);
    bucket.asked=[]; is([(await get('..%2f..%2fschema.json')).status,(await get('a/b/c/d.json')).status,(await get('secret.txt')).status],[404,404,404]); is(bucket.asked,[],'the bucket was asked');
  });
  await t('the phone\'s own reader opens a tile with water, paths and the mountain in it',async()=>{
    const ctx={console,fetch:(u,o)=>get(String(u).replace(/^.*\/api\/map\//,''),Object.fromEntries(new Headers(o&&o.headers))),Headers,Response,Request,URL,AbortController,DecompressionStream,TextDecoder,Uint8Array,ArrayBuffer,DataView,Map,Promise,Math,navigator:{userAgent:''},setTimeout,clearTimeout};
    ctx.globalThis=ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/js/vendor/pmtiles-4.5.0.js'),'utf8')+';globalThis.P=pmtiles',ctx);
    const p=new ctx.P.PMTiles('https://x/api/map/besseggen.pmtiles'), n=2**12, x=Math.floor((8.72+180)/360*n), s=Math.sin(61.503*Math.PI/180), y=Math.floor((.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n);
    const d=await p.getZxy(12,x,y), txt=Buffer.from(d.data).toString('latin1');
    for(const w of ['water','road','peak','contour'])if(!txt.includes(w))throw new Error('no layer '+w);
  });
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
