/* OVERHUMAN — the gear goes into the account only with its own yes (core/gear-keep.js, data/sync.js, data/consent.js)

   Two phones of one account as they ship, the real Worker and the real schema (test/worker-harness.js).
   Expected, from what was agreed on 24 Dec («до відповіді воно лишається на телефоні»), not read off the code:
     - no answer, or no: the whole stored text does not name the bike, while a workout made beside it is there;
     - nothing the account sends takes the gear off the phone;
     - yes: the other phone has it. Taken back: the account forgets it, whoever syncs next, and both phones keep it;
     - a service whose workouts have to go takes the choices made on them: its ids are left nowhere, on no phone;
     - signing out leaves nothing of it in the app for the next account, and it is back for its owner.

     node test/gear-consent.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const {boot,ROOT}=require('./worker-harness');
let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const FILES=['core/dates','core/store','core/private','core/gear-keep','domain/activities','domain/act-merge','domain/gear','data/api','data/sync','data/consent','data/links'];
const SRC=FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f+'.js'),'utf8')).join('\n;\n');

async function world(){
  const W=await boot({}), u=W.user('nina','Nina'), v=W.user('olha','Olha');
  const text=()=>{
    const m=W.DB.db.prepare('SELECT enc FROM user_state WHERE user_id=?').get(u.id); if(!m)return'';
    const d=W.DB.db.prepare('SELECT data FROM user_state_parts WHERE user_id=? ORDER BY part').all(u.id).map(r=>r.data).join('');
    return m.enc==='gzip64'?zlib.gunzipSync(Buffer.from(d,'base64')).toString():d;
  };
  return Object.assign(W,{u,v,text,dev:()=>device(W,u)});
}
function device(W,u){
  const mem={}, net={on:true,full:false};
  const ctx={console:{log(){}},Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,Intl,
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{if(net.full&&k==='overhuman.gear.v1')throw new Error('QuotaExceededError');mem[k]=String(v)},removeItem:k=>{delete mem[k]},
      key:i=>Object.keys(mem)[i],get length(){return Object.keys(mem).length}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,t:s=>s,strings(){},esc:String,$:()=>null,sheet(){},closeSheet(){},seenWipe(){},LOC:()=>'en-GB',
    fetch:async(p,q)=>{if(!net.on)throw new TypeError('Failed to fetch');return W.fetchRaw(new Request('https://overhuman.app'+p,q))}};
  vm.createContext(ctx);
  vm.runInContext(SRC+`
;globalThis.X={get ST(){return ST},gearAssign,gearUsed,linkPurge,syncNow,save,CL,gearAdd,gearEdit,gearThings,gearHere,gearAskDue,wipePrivate,
  consentSet,consentLoad,syncLeave,syncArrive,authForget,authKeep,ageForget(){CONSENTREAD=0}};`,ctx);
  const X=ctx.X; X.net=net; X.mem=mem;
  X.in=who=>{const r={token:who.token,user:{id:who.id,handle:who.handle||'x',name:'N'}};is(X.syncArrive(r.user),'');X.authKeep(r)};
  X.names=()=>X.gearThings().map(x=>x.name).sort();
  X.in(u); return X;
}
const train=(X,id)=>{X.ST.sessions.push({id,date:'2026-12-20',name:'Push',entries:[]});X.save()};
const load=async X=>{X.ageForget();await X.consentLoad()};
const knows=(W,s)=>W.text().indexOf(s)>=0;
/* One phone with a bike, the copy kept, nothing said about the gear. */
async function one(){
  const W=await world(), A=W.dev(); await load(A); A.gearAdd({kind:'bike',name:'Gravel'}); train(A,'a1'); await A.syncNow(true);
  ok(knows(W,'"a1"'),'ASSUMPTION BROKEN: the copy is not kept'); return{W,A};
}

t('not asked yet: the workout is in the account, the bike is not, and the question is due',async()=>{
  const {W,A}=await one(); ok(!knows(W,'Gravel'),'the bike went out'); is([A.gearHere(),A.gearAskDue(),A.names()],[true,true,['Gravel']]);
});
t('the account\'s newer copy arrives, taken whole or merged: the bike stays on the phone',async()=>{
  const {W,A}=await one(), B=W.dev(); await load(B); await B.syncNow(true); is(B.names(),[]); train(B,'b1'); await B.syncNow(false);
  A.ageForget(); await A.syncNow(true); is([A.names(),A.ST.sessions.length],[['Gravel'],2],'taken whole');
  train(B,'b2'); await B.syncNow(false); train(A,'a2'); await A.syncNow(false); is([A.names(),A.ST.sessions.length],[['Gravel'],4],'merged');
  ok(!knows(W,'Gravel'),'the bike went out');
});
t('no: it stays on the phone and is not asked about again, on the other phone either',async()=>{
  const {W,A}=await one(); await A.consentSet('gear',false); await A.syncNow(false); ok(!knows(W,'Gravel'));
  const B=W.dev(); await load(B); is([A.gearAskDue(),B.gearAskDue(),A.gearHere()],[false,false,true]);
});
t('yes: both phones have both bikes, also the one added on the other phone before the answer',async()=>{
  const {W,A}=await one(), B=W.dev(); await load(B); B.gearAdd({kind:'bike',name:'Road'}); await B.syncNow(true); ok(!knows(W,'Road'));
  await A.consentSet('gear',true); await A.syncNow(true); ok(knows(W,'Gravel'),'the yes sent nothing');
  B.ageForget(); await B.syncNow(true); is(B.names(),['Gravel','Road']); A.ageForget(); await A.syncNow(true); is(A.names(),['Gravel','Road']);
});
t('taken back: gone from the account, not sent again by a phone that had not heard, and kept on both',async()=>{
  const {W,A}=await one(); await A.consentSet('gear',true); await A.syncNow(true); const B=W.dev(); await load(B); await B.syncNow(true); is(B.names(),['Gravel']);
  await A.consentSet('gear',false); await A.syncNow(false); ok(!knows(W,'Gravel'),'still in the account');
  B.ageForget(); B.gearEdit(B.gearThings()[0].id,{name:'Gravel two'}); train(B,'b1'); await B.syncNow(false);
  ok(knows(W,'"b1"')&&!knows(W,'Gravel'),'the other phone brought it back'); A.ageForget(); await A.syncNow(true); is([A.names(),B.names()],[['Gravel'],['Gravel two']]);
});
t('signed out: the next account on the phone sees none of it and sends none of it; its owner has it back',async()=>{
  const {W,A}=await one(); is(await A.syncLeave(),''); A.authForget(); is(A.names(),[]);
  A.in(W.v); await load(A); is(A.names(),[],'another person\'s bike'); await A.syncNow(true); is(await A.syncLeave(),''); A.authForget();
  A.in(W.u); await load(A); await A.syncNow(true); is([A.names(),A.ST.sessions.length],[['Gravel'],1]); ok(!knows(W,'Gravel'));
});
t('no room to put it aside: signing out is refused rather than losing it',async()=>{
  const {A}=await one(); A.net.full=true; is(await A.syncLeave(),'onlyHere'); is(A.names(),['Gravel']);
});
t('taken back on one phone, and the other sends a change before anything else: the change does not reach the account',async()=>{
  const {W,A}=await one(); await A.consentSet('gear',true); await A.syncNow(true); const B=W.dev(); await load(B); await B.syncNow(true);
  await A.consentSet('gear',false); B.ageForget(); B.gearEdit(B.gearThings()[0].id,{name:'Commuter'}); await B.syncNow(false); ok(!knows(W,'Commuter'),'sent after the no');
});
t('a phone with nothing but a bike on it signs in: its bike joins the account\'s, not replaced by them',async()=>{
  const {W,A}=await one(); await A.consentSet('gear',true); await A.syncNow(true);
  const B=W.dev(); B.gearAdd({kind:'bike',name:'Road'}); await load(B); await B.syncNow(true); is(B.names(),['Gravel','Road']); ok(knows(W,'Road'));
});
t('the session ran out and another person signs in: none of it is theirs, and the owner has it back',async()=>{
  const {W,A}=await one(); A.CL().token=null; A.CL().user=null; A.in(W.v); is(A.names(),[]);
  await load(A); await A.syncNow(true); is(await A.syncLeave(),''); A.authForget(); A.in(W.u); is(A.names(),['Gravel']);
});
t('what the phone remembers of its decisions does not carry the gear out either',async()=>{
  const {W,A}=await one(); A.ST.gear={item:{},use:{},def:{},name:{}}; train(A,'a2'); await A.syncNow(false); ok(knows(W,'"a2"')&&!knows(W,'Gravel'));
});
t('a bike is all there is, kept with the account, and the person signs out at once: it is sent first',async()=>{
  const W=await world(), A=W.dev(); await load(A); await A.consentSet('gear',true); A.gearAdd({kind:'bike',name:'Gravel'}); is(await A.syncLeave(),''); ok(knows(W,'Gravel'),'signed out with the bike nowhere');
});
t('Clear everything takes what was put aside too',async()=>{
  const {A}=await one(); await A.syncLeave(); ok(/Gravel/.test(A.mem['overhuman.gear.v1']||''),'nothing was put aside'); A.wipePrivate(); is(A.mem['overhuman.gear.v1']===undefined,true);
});

/* Two phones with a ride of Wahoo's and one of the person's own, a bike chosen on both, all of it in the account. */
async function rides(){
  const {W,A}=await one(), id=A.gearThings()[0].id; await A.consentSet('gear',true);
  A.ST.activities.push({id:'w1',date:'2026-12-20',t:'10:00',type:'bike',dur:60,dist:30,source:'file',ext:'file:1734600001',via:'wahoo'},
    {id:'h1',date:'2026-12-21',t:'10:00',type:'bike',dur:60,dist:12,source:'file',ext:'file:1734700002'}); A.save();
  A.gearAssign(['e:file:1734600001','e:file:1734700002'],id); await A.syncNow(true);
  const B=W.dev(); await load(B); await B.syncNow(true);
  is([A.gearUsed(id).km,B.gearUsed(id).km],[42,42],'ASSUMPTION BROKEN: the rides are not on both phones'); ok(knows(W,'1734600001'),'ASSUMPTION BROKEN: not in the account');
  const left=async()=>{for(const X of[A,B,A,B])await X.syncNow(true);
    is([knows(W,'1734600001'),JSON.stringify(A.mem).includes('1734600001'),JSON.stringify(B.mem).includes('1734600001')],[false,false,false],'the id is still in: account, phone A, phone B');
    is([A.gearUsed(id).km,B.gearUsed(id).km,knows(W,'1734700002')],[12,12,true],'the person\'s own ride')};
  return{W,A,B,id,left};
}
t('Wahoo is disconnected on the server: its ids leave the account and both phones, and no phone brings them back',async()=>{
  const {W,B,left}=await rides(); train(B,'b1');            // B has something of its own to send, and still holds the choice
  is((await W.call('POST','links/wahoo/disconnect',{},W.u)).status,200); ok(!knows(W,'1734600001'),'the server left it in the account'); await left();
});
t('the phone takes Wahoo\'s workouts out while the other phone is away: the same',async()=>{
  const {A,B,left}=await rides(); B.net.on=false; train(B,'b1'); is(A.linkPurge('wahoo'),1); await A.syncNow(true); B.net.on=true; await left();
});
t('gear kept on this phone only, signed out while Wahoo goes, signed in again: what was put aside does not bring the ids back',async()=>{
  const {W,A,B,id}=await rides(); await A.consentSet('gear',false); is(await A.syncLeave(),''); A.authForget();
  ok(JSON.stringify(A.mem).includes('1734600001'),'ASSUMPTION BROKEN: nothing was put aside'); B.linkPurge('wahoo'); await B.syncNow(true);
  A.in(W.u); await load(A); await A.syncNow(true); await A.syncNow(true);
  is([A.gearUsed(id).km,JSON.stringify(A.mem).includes('1734600001')],[12,false]);
});
(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+(e.stack||e.message).split('\n').slice(0,3).join(' | '));fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
