/* The phone and the server of the supplement reminders on one clock, for the tests that count what reaches a person:
   the phone is the real domain and the real screen file, the server the real Worker over the real schema
   (test/worker-harness.js), the cron runs every W.step minutes of the time that passes (W.until), and W.got() is what
   reached the browser's push service. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const H=require('./worker-harness.js');
const {webcrypto}=require('crypto');
const JS=path.join(H.ROOT,'public','js');
const FILES=['core/dates.js','core/store.js','core/lang.js','core/private.js','data/strings/supp.js','domain/supplements.js','ui/screen-supps.js'];

/* One clock for the phone, the server and the cron. */
const Real=Date; let NOW=0;
class Clock extends Real{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
globalThis.Date=Clock;
const at=iso=>{NOW=Real.parse(iso)};

async function server(){
  const got=[];
  const W=await H.boot({net:async(url)=>{
    if(/^https:\/\/fcm\.googleapis\.com\//.test(String(url))){got.push({at:NOW,to:String(url).split('/').pop()});return new Response(null,{status:201})}
    throw new Error('network unavailable in tests')}});
  const P=await import(path.join(H.ROOT,'worker','push.js'));
  const keys=await webcrypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const p256dh=Buffer.from(await webcrypto.subtle.exportKey('raw',keys.publicKey)).toString('base64url'), auth=Buffer.alloc(16,7).toString('base64url');
  W.subscribe=(me,name)=>W.call('POST','push/sub',{sub:{endpoint:'https://fcm.googleapis.com/fcm/send/'+(name||'phone'),keys:{p256dh,auth}}},me);
  W.step=15; W.until=async to=>{const end=Real.parse(to);for(;NOW<end;NOW+=W.step*60e3)await P.runSupps(W.env,'https://overhuman.app')};
  W.got=tz=>got.map(g=>new Real(g.at).toLocaleString('sv-SE',{timeZone:tz||'Europe/Oslo'}).slice(0,16));
  W.raw=got; W.plan=me=>W.DB.db.prepare('SELECT * FROM supp_plans WHERE user_id = ?').get(me.id);
  return W;
}
/* `mem` is the phone's storage: the app opened again is another phone() on the same `mem`. */
function phone(W,me,mem){
  process.env.TZ='Europe/Oslo'; mem=mem||{};
  const timers=[], on={}, P={offline:false,mem,posts:0,refused:[],busy:0,slow:null}, listen=(k,f)=>{(on[k]=on[k]||[]).push(f)};
  const ctx={console,Math,Date:Clock,JSON,Object,Array,String,Number,Promise,
    Intl:{DateTimeFormat:function(...a){return a.length?new Intl.DateTimeFormat(...a):{resolvedOptions:()=>({timeZone:process.env.TZ})}}},
    navigator:{languages:['en-GB']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{hidden:false,visibilityState:'visible',addEventListener:listen},addEventListener:listen,
    setTimeout:f=>{timers.push(f);return timers.length},clearTimeout:n=>{if(n)timers[n-1]=null},
    render(){},renderBg(){},sheet(){},closeSheet(){},toast(){},uiFormDef(){},notifSheet(){},confirmSheet:(a,b,c,yes)=>yes(),
    CL:()=>vm.runInContext('ST.cloud||(ST.cloud={})',ctx),signedIn:()=>{const c=ctx.CL();return !!(c.token&&c.user)},
    api:async(p,q)=>{if(P.offline)throw Object.assign(new Error('offline'),{status:0});
      P.posts++;P.busy++;P.sent=q.body;let r;try{const s=P.slow;P.slow=null;if(s)await s;r=await W.call(q.method,p,q.body,me)}finally{P.busy--}if(r.status!==200){P.refused.push(r.status);throw new Error('refused')}return r.data}};
  ctx.window=ctx; vm.createContext(ctx);
  for(const f of FILES)vm.runInContext(fs.readFileSync(path.join(JS,f),'utf8'),ctx,{filename:f});
  vm.runInContext('suppPick=function(){}',ctx);
  P.run=s=>vm.runInContext(s,ctx);
  P.timers=()=>{for(let i=0;i<timers.length;i++){const f=timers[i];timers[i]=null;if(f)f()}};
  /* until nothing is put off and no request is on its way */
  P.settle=async()=>{for(let quiet=0;quiet<3;){P.timers();await new Promise(r=>setImmediate(r));quiet=P.busy||timers.some(Boolean)?0:quiet+1}};
  P.fire=async k=>{(on[k]||[]).forEach(f=>f({}));await P.settle()};
  P.open=async who=>{P.run('load()');if(who)P.run('CL().token="x";CL().user={id:"'+who.id+'"}');await P.fire('DOMContentLoaded');return P};
  P.add=async r=>{const id=P.run('(function(){const d=suppSaveCustom('+JSON.stringify(Object.assign({amount:1,unit:'caps'},r))+');save();suppSync();return d&&d.id})()');if(!id)throw new Error('not saved');await P.settle();return id};
  return P;
}
async function start(now){
  at(now); const W=await server(), me=W.user('lifter');
  if((await W.subscribe(me)).status!==200)throw new Error('not subscribed');
  return{W,me,p:await phone(W,me).open(me)};
}
const days=(from,n)=>Array.from({length:n},(_,i)=>new Real(Real.parse(from)+i*864e5).toISOString().slice(0,10));
module.exports={JS,Real,at,server,phone,start,days};
