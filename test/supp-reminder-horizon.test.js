/* OVERHUMAN — a supplement reminder that never came.

   Found 24 Dec 2026, Ivan the same day: «Нагадування треба». The phone sent the
   server today and the six days after it, and only when the app was opened. So a
   dose taken every 7 days was never in the plan on the day it was taken (the next
   one was the eighth day), and a daily one fell silent a week after the app was
   last opened.

   The phone is the real domain and the real screen file on a clock of its own; the
   server is the real Worker over the real schema (test/worker-harness.js); the cron
   runs every quarter of an hour of the days that pass, and what is counted is what
   reaches the browser's push service. Every expected hour is worked out by hand. A
   dose is asked for at its time and once more an hour later if it is not ticked.

     node test/supp-reminder-horizon.test.js                                    */
const fs=require('fs'),path=require('path'),vm=require('vm');
const H=require('./worker-harness.js');
const {webcrypto}=require('crypto');
const JS=path.join(H.ROOT,'public','js');
const FILES=['core/dates.js','core/store.js','core/lang.js','core/private.js','data/strings/supp.js','domain/supplements.js','ui/screen-supps.js'];
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a).slice(0,300)+' want '+JSON.stringify(b).slice(0,300))}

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
  W.until=async to=>{const end=Real.parse(to);for(;NOW<end;NOW+=15*60e3)await P.runSupps(W.env,'https://overhuman.app')};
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
      P.posts++;P.busy++;let r;try{const s=P.slow;P.slow=null;if(s)await s;r=await W.call(q.method,p,q.body,me)}finally{P.busy--}if(r.status!==200){P.refused.push(r.status);throw new Error('refused')}return r.data}};
  ctx.window=ctx; vm.createContext(ctx);
  for(const f of FILES)vm.runInContext(fs.readFileSync(path.join(JS,f),'utf8'),ctx,{filename:f});
  vm.runInContext('suppPick=function(){}',ctx);
  P.run=s=>vm.runInContext(s,ctx);
  P.timers=()=>{for(let i=0;i<timers.length;i++){const f=timers[i];timers[i]=null;if(f)f()}};
  /* until nothing is put off and no request is on its way */
  P.settle=async()=>{for(let quiet=0;quiet<3;){P.timers();await new Promise(r=>setImmediate(r));quiet=P.busy||timers.some(Boolean)?0:quiet+1}};
  P.fire=async k=>{(on[k]||[]).forEach(f=>f({}));await P.settle()};
  P.open=async who=>{P.run('load()');if(who)P.run('CL().token="x";CL().user={id:"'+who.id+'"}');await P.fire('DOMContentLoaded');return P};
  P.add=async r=>{const id=P.run('(function(){const d=suppSaveCustom('+JSON.stringify(Object.assign({amount:1,unit:'caps'},r))+');save();suppSync();return d&&d.id})()');ok(id,'not saved');await P.settle();return id};
  return P;
}
async function start(now){
  at(now); const W=await server(), me=W.user('lifter');
  is((await W.subscribe(me)).status,200,'subscribed');
  return{W,me,p:await phone(W,me).open(me)};
}
const days=(from,n)=>Array.from({length:n},(_,i)=>new Real(Real.parse(from)+i*864e5).toISOString().slice(0,10));
const both=list=>list.flatMap(d=>[d+' 09:00',d+' 10:00']);

(async()=>{
/* Thursday 24 December 2026, 11:00 in Oslo, today's dose ticked; the app is not opened again. */
const T0='2026-12-24T11:00:00+01:00', S='2026-12-24';
for(const [what,sched,to,want] of [
  ['a dose every 7 days never came: closed for 8 days, 31 December is asked for',{kind:'every',every:7,start:S},'2027-01-01',['2026-12-31']],
  ['a daily dose fell silent a week after the app was last opened: closed for 8 days, all 8 come',{kind:'daily',start:S},'2027-01-01',days('2026-12-25',8)],
  ['closed for 20 days: every day comes',{kind:'daily',start:S},'2027-01-13',days('2026-12-25',20)],
  ['every 14 days: 7 and 21 January, nothing between',{kind:'every',every:14,start:S},'2027-01-22',['2027-01-07','2027-01-21']],
  ['every 28 days: 21 January',{kind:'every',every:28,start:S},'2027-01-22',['2027-01-21']],
  ['every 60 days is further than the plan reaches and still comes: 22 February',{kind:'every',every:60,start:S},'2027-02-23',['2027-02-22']],
  /* 2 weeks on, 1 off: on 24.12–06.01, off 07.01–13.01, on from 14.01 */
  ['a course that ends while the app is closed: quiet 7–13 January, back on the 14th',{kind:'cycle',on:2,off:1,start:S},'2027-01-16',days('2026-12-25',13).concat(days('2027-01-14',3))]
])await t(what,async()=>{
  const {W,p}=await start(T0), id=await p.add({n:'X',sched,times:['09:00']});
  p.run('suppMark("'+id+'",today(),true);save();suppSync()'); await p.settle();
  await W.until(to+'T12:00:00+01:00'); is(W.got(),both(want));
});

await t('the clocks go forward on 28 March 2027: 08:00 stays 08:00 on the wall; 02:30, which that night does not have, is asked for at 03:30',async()=>{
  const {W,p}=await start('2027-03-26T12:00:00+01:00');
  await p.add({n:'M',sched:{kind:'daily',start:'2027-03-27'},times:['08:00']});
  await p.add({n:'N',sched:{kind:'weekdays',days:[7],start:'2027-03-27'},times:['02:30']});
  await W.until('2027-03-30T00:00:00+02:00');
  is(W.got(),['2027-03-27 08:00','2027-03-27 09:00','2027-03-28 03:30','2027-03-28 08:00','2027-03-28 09:00','2027-03-29 08:00','2027-03-29 09:00']);
});
await t('the clocks go back on 31 October 2027: 02:30 happens twice and is asked for once, then an hour later',async()=>{
  const {W,p}=await start('2027-10-30T12:00:00+02:00');
  await p.add({n:'N',sched:{kind:'daily',start:'2027-10-31'},times:['02:30']});
  await W.until('2027-10-31T12:00:00+01:00'); is(W.got(),['2027-10-31 02:30','2027-10-31 03:30']);
});
await t('another time zone: the app back on screen in New York, not started again, moves the reminders to the clock there',async()=>{
  const {W,p}=await start(T0);
  await p.add({n:'M',sched:{kind:'daily',start:'2026-12-25'},times:['08:00']});
  process.env.TZ='America/New_York'; await p.fire('visibilitychange');
  await W.until('2026-12-26T12:00:00-05:00');
  is(W.got('America/New_York'),['2026-12-25 08:00','2026-12-25 09:00','2026-12-26 08:00','2026-12-26 09:00']);
});

await t('6 items twice a day: 35 days are 420 doses, and the last of them comes',async()=>{
  const {W,me,p}=await start(T0);
  for(let i=0;i<6;i++)await p.add({n:'Item '+i,sched:{kind:'daily',start:S},times:['08:00','20:00']});
  is(p.run('suppSchedule().length'),420);
  at('2027-01-27T12:00:00+01:00'); await W.until('2027-01-27T23:00:00+01:00');   // the 35th day, 24 December being the first
  is(W.got(),['2027-01-27 20:00','2027-01-27 21:00']);
  /* the cron reads every row 96 times a day: the 7-day plan was 84 records of about 90 characters */
  ok(W.plan(me).items.length<84*90,'the row is '+W.plan(me).items.length+' characters');
});
await t('more than a plan holds: the phone leaves off whole days at the end, the server refuses aloud and keeps the plan it had',async()=>{
  const {W,me,p}=await start(T0);
  /* 60 items twice a day are 120: 16 whole days are 1920, the 17th would pass 2000 */
  p.run('for(let i=0;i<60;i++)suppSaveCustom({n:"I"+i,amount:1,unit:"caps",sched:{kind:"daily",start:today()},times:["08:00","20:00"]});save();suppSync()'); await p.settle();
  const l=JSON.parse(p.run('JSON.stringify(suppSchedule())'));
  is([l.length,new Set(l.map(x=>x.date)).size,p.refused],[1920,16,[]]);
  const was=W.plan(me).items, many=Array.from({length:2001},(_,i)=>({date:'2026-12-25',time:'08:00',id:'i'+i,name:'N',taken:false}));
  const r=await W.call('POST','supps',{on:true,tz:'Europe/Oslo',items:many},me);
  is([r.status,r.data.error],[413,'supps.size']); ok(W.plan(me).items===was,'the plan it had is gone');
});
await t('a phone still on the old version sends its 7 days and they come as before; a row written before this version too',async()=>{
  const {W,me}=await start(T0);
  const items=days('2026-12-25',6).map(date=>({date,time:'09:00',id:'vitd',name:{en:'Vitamin D3',uk:'Вітамін D3'},taken:date==='2026-12-27'}));
  const want=both(['2026-12-25','2026-12-26','2026-12-28','2026-12-29','2026-12-30']);
  await W.call('POST','supps',{on:true,tz:'Europe/Oslo',items},me);
  await W.until('2027-01-02T00:00:00+01:00'); is(W.got(),want);
  at(T0); W.raw.length=0; W.DB.db.prepare("UPDATE supp_plans SET items = ?, sent = '{}'").run(JSON.stringify(items));
  await W.until('2027-01-02T00:00:00+01:00'); is(W.got(),want,'the old row');
});

/* ---------- nothing comes that is no longer wanted ---------- */
const LATER='2027-02-02T00:00:00+01:00';
const one=async()=>{const s=await start(T0);s.a=await s.p.add({n:'A',sched:{kind:'daily',start:'2026-12-25'},times:['09:00']});return s};
await t('a newer plan takes the place of the older one whole, and what was asked for is not asked for again',async()=>{
  const {W,p,a}=await one(); await W.until('2026-12-25T09:15:00+01:00');
  p.run('suppSaveCustom({n:"A",amount:1,unit:"caps",sched:{kind:"every",every:7,start:"2026-12-25"},times:["09:00"]},"'+a+'");save();suppSync()'); await p.settle();
  await W.until('2027-01-10T00:00:00+01:00'); is(W.got(),both(['2026-12-25','2027-01-01','2027-01-08']));
});
await t('the switch turned the reminders off and they kept coming: off is kept, in Food and in Settings, and nothing comes for 40 days',async()=>{
  const {W,me,p}=await one();
  const src=fs.readFileSync(path.join(JS,'ui/screen-profile.js'),'utf8'), fn=/\nfunction notifSetSupp\(v\)\{.*\}/.exec(src); ok(fn,'notifSetSupp not found'); p.run(fn[0]);
  for(const f of ['notifSetSupp','suppRemindS']){
    p.run(f+'("1")'); await p.settle(); is(W.plan(me).on_,1,f+' on');
    p.run(f+'("0")'); await p.settle(); is([p.run('ST.supps.remind'),W.plan(me).on_,W.plan(me).items],[false,0,'[]'],f);
  }
  await W.until(LATER); is(W.got(),[]);
});
for(const [what,how] of [['deleted','suppDropAsk(ID)'],['switched off','suppRemindS("0")']]){
  await t(what+' with no signal: the server is told the moment the network is back, and nothing comes',async()=>{
    const {W,me,p,a}=await one();
    p.offline=true; p.run(how.replace('ID','"'+a+'"')); await p.settle(); is(W.plan(me).on_,1,'it could not be told');
    p.offline=false; await p.fire('online'); is([W.plan(me).on_,W.plan(me).items],[0,'[]']);
    await W.until(LATER); is(W.got(),[]);
  });
  await t(what+' and the app closed at once: told the next time it is opened, and only once',async()=>{
    const {W,me,p,a}=await one(); p.run(how.replace('ID','"'+a+'"'));
    const q=await phone(W,me,p.mem).open(); ok(q.run('signedIn()')); is(W.plan(me).on_,0);
    const n=q.posts; await q.fire('visibilitychange'); is(q.posts,n);
    await W.until(LATER); is(W.got(),[]);
  });
}
await t('deleted on another device: this one, once its sync brings the news, sends the shorter plan',async()=>{
  const {W,me,p}=await one();
  /* what data/sync.js syncApply does: a new state in place of the old one, then save() */
  p.run('ST=Object.assign({},ST,{supps:{stack:[],log:{},custom:[],remind:true}});save()'); await p.settle(); is(W.plan(me).on_,0);
});
await t('a new phone signed in, its list not here yet, does not clear the plan the other one sent',async()=>{
  const {W,me}=await one(), was=W.plan(me).items, q=await phone(W,me).open(me);
  q.run('save()'); await q.fire('visibilitychange'); is(q.posts,0); ok(W.plan(me).items===was);
});
await t('an older plan that reached the server after the newer one: the newer one is sent again and stays',async()=>{
  const {W,me,p,a}=await one(); let go; p.slow=new Promise(r=>{go=r});
  p.run('suppSync()'); p.timers();                                        // the plan with the item, held up on the way
  p.run('suppDropAsk("'+a+'")'); p.timers(); while(p.busy>1)await new Promise(r=>setImmediate(r));
  go(); await p.settle(); is([W.plan(me).on_,W.plan(me).items],[0,'[]']);
});
await t('a day later the app comes back on screen without starting again: the plan moves on',async()=>{
  const {p}=await one(), n=p.posts;
  at('2026-12-26T11:00:00+01:00'); await p.fire('visibilitychange'); is(p.posts,n+1);
});
await t('signed out: this phone gets nothing more, another one still signed in does; the account deleted: nobody does',async()=>{
  const {W,me}=await one(); await W.subscribe(me,'tablet');
  /* what signing out sends: ui/account.js signOut → data/pulse.js pushUnsubscribe */
  await W.call('DELETE','push/sub',{endpoint:'https://fcm.googleapis.com/fcm/send/phone'},me);
  await W.until('2026-12-26T00:00:00+01:00'); is([...new Set(W.raw.map(g=>g.to))],['tablet']);
  const {eraseUser}=await import(path.join(H.ROOT,'worker','account.js')); await eraseUser(W.env,me); W.raw.length=0;
  is(W.plan(me)===undefined,true,'the plan is still there'); await W.until('2027-01-05T00:00:00+01:00'); is(W.got(),[]);
});
await t('signing out lets go of the notifications also when another device had switched its own off',async()=>{
  /* settings.push travels with the settings: "off" on a laptop reads as off here, where the subscription still is */
  const fn=/\nasync function signOut\(o\)\{[\s\S]*?\n\}/.exec(fs.readFileSync(path.join(JS,'ui/account.js'),'utf8')); ok(fn,'signOut not found');
  for(const [permission,push,want] of [['granted',false,1],['granted',true,1],['default',false,0]]){
    let off=0; const ctx={ST:{settings:{push}},Notification:{permission},pushOff:async()=>{off++},api(){},appBadge(){},CL:()=>({}),authForget(){},signinOpen(){},render(){},TABS:[{id:'me'}],PULSE:0,NAV:0,TAB:0};
    vm.createContext(ctx); vm.runInContext(fn[0],ctx); await vm.runInContext('signOut()',ctx); is(off,want,permission+' '+push);
  }
});
globalThis.Date=Real;
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
