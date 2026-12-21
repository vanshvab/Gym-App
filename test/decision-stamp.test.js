/* "Back to auto" on a plan day came back as the mark on the other phone
   (goal-minor-plan-mark B7, red on CI 1 run in 5, 21 Dec).

   Marking a coming day as a training day and setting it back to auto are two
   decisions, each stamped `at` (domain/nutrition.js setPlanDay, clearPlanDay);
   the sync takes the newer one whole (data/sync.js syncMerge). Both were
   stamped Date.now(). Tapped back to back — and on CI 11 pairs in 20 — they
   landed in the same millisecond: then neither was newer, the merge kept its
   own side, and on the phone that merged the mark first "set" came back.

   Now every decision's stamp comes from one clock, stampAt() (core/store.js),
   strictly increasing on a device and kept across a reload; and two devices
   that do decide in the same millisecond agree on one winner (syncNewer).

   The domain as the app loads it, every non-UI script of index.html, with
   the clock held on one millisecond: the two taps cannot be told apart by
   Date.now(), which is exactly the case that went wrong.
     node test/decision-stamp.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];

/* one millisecond, held: 2026-12-21 10:00:00.000 in Oslo */
const MS=Date.UTC(2026,11,21,9,0,0,0);
let NOW=MS;
class FrozenDate extends Date{constructor(...a){a.length?super(...a):super(NOW)} static now(){return NOW}}

function domain(stored){
  const mem=Object.assign({},stored||{}), ctx={console,Math,Date:FrozenDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
    Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return {A:ctx.__x,mem};
}

let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const copy=x=>JSON.parse(JSON.stringify(x));

t('set then clear in the same millisecond comes back "auto" on the other phone, either way round',()=>{
  const {A}=domain();
  const d=A.addDays(A.today(),2);
  is(A.planSource(d),'auto','before anything is marked');
  A.setPlanDay(d,true); A.save();
  const marked=copy(A.ST.food.planDays);                // the phone that still holds the mark
  A.clearPlanDay(d); A.save();
  const cleared=copy(A.ST.food.planDays);               // "back to auto", the same millisecond
  is(A.planSource(d),'auto','on this phone');
  A.ST.food.planDays=A.syncMerge(marked,cleared); const ab=A.planSource(d);
  A.ST.food.planDays=A.syncMerge(cleared,marked); const ba=A.planSource(d);
  is([ab,ba],['auto','auto'],'merged (marked, cleared) and (cleared, marked):');
});

t('every decision on one phone gets a later stamp than the one before, with the clock standing still',()=>{
  const {A}=domain();
  const s=[A.stampAt(),A.stampAt(),A.stampAt()];
  is(s,[MS,MS+1,MS+2]);
});

t('after a reload with the clock set back, a new decision is still stamped later than the last one',()=>{
  const {A,mem}=domain();
  A.ST.cloud={token:null,user:null,synced:{},email:''};
  const last=[A.stampAt(),A.stampAt()][1]; A.save();      // MS+1, written with the state
  NOW=MS-60000;                                          // the phone's clock went back a minute
  try{
    const B=domain(mem).A; B.load();                    // the app's own start: core/store.js load()
    is(B.ST.cloud.stampAt,last,'the last stamp came back with the state');
    is(B.stampAt(),last+1,'the first stamp after the reload');
  }finally{NOW=MS}
});

t('two phones that decide in the same millisecond end with the same answer, whichever merges',()=>{
  const {A}=domain();
  const here={on:true,at:MS}, there={on:false,at:MS};
  const one=A.syncMerge({d:here},{d:there}).d, two=A.syncMerge({d:there},{d:here}).d;
  is(one,two,'phone 1 and phone 2:');
  /* worked by hand: '{"on":true,…' sorts after '{"on":false,…' ('t' > 'f') */
  is(one.on,true);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
