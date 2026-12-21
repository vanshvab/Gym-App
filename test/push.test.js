/* OVERHUMAN — a push the phone can actually open
   The worker encrypts every push to the subscription itself (RFC 8291). A
   mistake there is silent: the push service accepts the bytes and the phone
   throws them away. So this decrypts what the worker produced exactly the way
   a browser does, with a key pair standing in for the phone's.

     node test/push.test.js                                                  */
const fs=require('fs'),os=require('os'),path=require('path');
const {webcrypto:c}=require('crypto');
let pass=0,fail=0;
const ok=(v,what)=>{if(v){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what)}};
(async()=>{
  /* Imported in place: the module imports its neighbours (./input.js). */
  const {_test:T}=await import(path.join(__dirname,'..','worker','push.js'));
  const s=c.subtle, te=new TextEncoder();
  /* the phone */
  const ua=await s.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const uaPub=new Uint8Array(await s.exportKey('raw',ua.publicKey));
  const auth=c.getRandomValues(new Uint8Array(16));
  const msg=JSON.stringify({title:'Ivan',body:'Привіт, йдемо на ноги о 18:00? 💪'});
  const rec=await T.encrypt({p256dh:T.b64u(uaPub),auth:T.b64u(auth)},msg);
  /* header: salt(16) rs(4) idlen(1) keyid */
  const salt=rec.slice(0,16), rs=new DataView(rec.buffer,rec.byteOffset+16,4).getUint32(0), idl=rec[20];
  ok(rs===4096,'record size is 4096');
  ok(idl===65,'key id is the 65-byte server key');
  const asPub=rec.slice(21,21+idl), ct=rec.slice(21+idl);
  const cat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};
  const hk=async(salt,ikm,info,n)=>new Uint8Array(await s.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await s.importKey('raw',ikm,'HKDF',false,['deriveBits']),n*8));
  const asKey=await s.importKey('raw',asPub,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const shared=new Uint8Array(await s.deriveBits({name:'ECDH',public:asKey},ua.privateKey,256));
  const prk=await hk(auth,shared,cat(te.encode('WebPush: info\0'),uaPub,asPub),32);
  const cek=await hk(salt,prk,te.encode('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hk(salt,prk,te.encode('Content-Encoding: nonce\0'),12);
  let plain=null;
  try{plain=new Uint8Array(await s.decrypt({name:'AES-GCM',iv:nonce},await s.importKey('raw',cek,'AES-GCM',false,['decrypt']),ct))}catch(e){}
  ok(plain,'the phone can decrypt it');
  ok(plain&&plain[plain.length-1]===2,'single record ends with the last-record delimiter');
  ok(plain&&new TextDecoder().decode(plain.slice(0,-1))===msg,'and reads back the same text, Cyrillic and emoji included');
  const rec2=await T.encrypt({p256dh:T.b64u(uaPub),auth:T.b64u(auth)},msg);
  ok(T.b64u(rec2.slice(0,16))!==T.b64u(salt),'every push gets a fresh salt');
  /* reminders: when the hour is one to send in */
  const R=(o)=>Object.assign({on_:1,due:'2026-12-06',hour:9,sends:0,last_sent:null},o), H=3600e3, now=Date.parse('2026-12-06T12:00:00Z');
  ok(!T.remindNow(R(),{date:'2026-12-05',hour:10},now),'not before the due day');
  ok(!T.remindNow(R(),{date:'2026-12-06',hour:8},now),'not before the chosen hour');
  ok(T.remindNow(R(),{date:'2026-12-06',hour:9},now),'at the chosen hour on the due day');
  ok(!T.remindNow(R({sends:1,last_sent:now-2*H}),{date:'2026-12-06',hour:11},now),'not again two hours later');
  ok(T.remindNow(R({sends:1,last_sent:now-4*H}),{date:'2026-12-06',hour:13},now),'again four hours later');
  ok(!T.remindNow(R({sends:3,last_sent:now-10*H}),{date:'2026-12-06',hour:21},now),'after three, not the same evening');
  ok(T.remindNow(R({sends:3,last_sent:now-21*H}),{date:'2026-12-07',hour:9},now),'the next day once');
  ok(!T.remindNow(R({sends:5}),{date:'2026-12-08',hour:9},now),'five at most');
  ok(!T.remindNow(R(),{date:'2026-12-09',hour:9},now),'the round ends two days after the due day');
  ok(!T.remindNow(R(),{date:'2026-12-06',hour:22},now),'quiet after 22:00');
  ok(!T.remindNow(R({on_:0}),{date:'2026-12-06',hour:9},now),'off means off');

  /* language: the app's text in the reader's language, the person's own text untouched */
  const m={title:'Ivan',body:{uk:'Тепер ви друзі',en:'You are now friends'},tag:'fr-ivan'};
  ok(T.localize(m,'en').body==='You are now friends','English reader gets English');
  ok(T.localize(m,'uk').body==='Тепер ви друзі','Ukrainian reader gets Ukrainian');
  ok(T.localize(m,'en').title==='Ivan'&&T.localize(m,'en').tag==='fr-ivan','plain strings pass through');
  ok(T.localize({body:{uk:'Лише так'}},'en').body==='Лише так','a missing English falls back to Ukrainian, not to nothing');

  /* rest timer: only a real, near end is accepted */
  const t0=1e12;
  ok(!!T.restPlan({end:t0+90e3,ex:'Жим',next:'Сет 2'},t0),'a 90-second rest is set');
  ok(T.restPlan({end:t0-1},t0)===null,'an end already past is refused');
  ok(T.restPlan({end:t0+16*60e3},t0)===null,'more than 15 minutes is refused');
  ok(T.restPlan({end:'x'},t0)===null,'nonsense is refused');
  ok(T.restPlan({end:t0+60e3,ex:'x'.repeat(200)},t0).ex.length===60,'names are cut to fit a banner');

  /* settings: muted kinds are dropped, quiet hours make it silent, the rest always rings */
  ok(T.inQuiet(22,8,23)&&T.inQuiet(22,8,3)&&!T.inQuiet(22,8,8)&&!T.inQuiet(22,8,12),'22–8 wraps past midnight');
  ok(T.inQuiet(13,15,14)&&!T.inQuiet(13,15,15),'a daytime window works too');
  ok(!T.inQuiet(9,9,9),'from = to is never quiet');
  const S=o=>Object.assign({off:'[]',q_on:0,q_from:22,q_to:8},o);
  ok(T.gate(null,'msg',3)==='send','no settings means everything goes');
  ok(T.gate(S({off:'["msg"]'}),'msg',12)==='drop','a muted kind is not sent');
  ok(T.gate(S({off:'["friends"]'}),'request',12)==='drop'&&T.gate(S({off:'["friends"]'}),'friend',12)==='drop','friends covers requests and accepts');
  ok(T.gate(S({q_on:1}),'msg',23)==='quiet','quiet hours make it silent');
  ok(T.gate(S({q_on:1}),'rest',23)==='send','the rest still rings at night');
  ok(T.gate(S({q_on:1}),'msg',12)==='send','outside the hours it rings');
  ok(T.gate(S({off:'["msg"]'}),'supp',12)==='send','supplements are switched where they are set up');
  ok(T.gate(S({off:'["invsoon"]'}),'invsoon',12)==='drop','the hour-before reminder can be muted alone');

  /* planned reminders */
  const tr1=T.planMsg('train',{date:'2026-12-07',p:{day:'Push A',week:3}});
  ok(T.localize(tr1,'uk').body==='Push A · тиждень 3'&&T.localize(tr1,'en').body==='Push A · week 3','training day names the block day and week');
  ok(T.localize(T.planMsg('train',{date:'d',p:{day:'Legs',deload:true,first:true}}),'en').title==='Deload week starts','the first deload day says the week starts');
  ok(T.localize(T.planMsg('train',{date:'d',p:{deload:true}}),'uk').title==='Сьогодні розвантаження','a later deload day says deload today');
  ok(T.localize(T.planMsg('water',{date:'d'}),'en').title==='Water','water');
  /* the day before a record test (Ivan, 21 Dec): «Tomorrow: bench press test. Warm-up and attempts are ready.» */
  const pk=T.planMsg('train',{date:'2027-01-14',p:{peak:{en:'Bench Press',uk:'Жим штанги лежачи'},day:'Upper'}});
  ok(T.localize(pk,'en').title==='Tomorrow: Bench Press test'&&T.localize(pk,'en').body==='Warm-up and attempts are ready.','the day before a test says which lift, in English');
  ok(T.localize(pk,'uk').title==='Завтра: тест — Жим штанги лежачи'&&T.localize(pk,'uk').body==='Розминка і спроби готові.','and in Ukrainian');
  ok(pk.tag==='peak-2027-01-14'&&pk.kind==='train','its own tag, so the training reminder of that day is not replaced; muted with training reminders');
  const both=[{date:'2027-01-14',time:'08:00',p:{day:'Upper',week:3}},{date:'2027-01-14',time:'08:00',p:{peak:{en:'Bench Press',uk:'Жим'}}}];
  ok(T.planSends(both).length===2&&T.planSends(both)[1].p.peak,'a training day and the day-before note at the same hour: both are sent');
  ok(T.planSends([{date:'d',time:'09:00'},{date:'d',time:'09:30'}]).length===1,'two water slots missed at once still go out as one');
  const its=[{date:'2026-12-07',time:'09:00'},{date:'2026-12-07',time:'14:00',done:true},{date:'2026-12-08',time:'09:00'}];
  ok(T.planDueNow(its,{},{date:'2026-12-07',min:9*60+10}).length===1,'due at its time');
  ok(T.planDueNow(its,{'2026-12-07|09:00':1},{date:'2026-12-07',min:9*60+10}).length===0,'sent once');
  ok(T.planDueNow(its,{},{date:'2026-12-07',min:14*60+5}).length===0,'a done item stays quiet');
  ok(T.planDueNow(its,{},{date:'2026-12-07',min:9*60+30}).length===0,'late beyond 25 minutes is skipped');
  ok(T.localNow('Europe/Oslo').date.length===10,'local date in the person\'s own time zone');
  /* supplements: at the time, once more an hour later, never twice, never when ticked */
  const it=[{date:'2026-12-04',time:'08:15',id:'vitd',name:'D3',taken:false},{date:'2026-12-04',time:'08:15',id:'multi',name:'Multi',taken:true},{date:'2026-12-05',time:'08:15',id:'vitd',name:'D3',taken:false}];
  const L=(h,m)=>({date:'2026-12-04',min:h*60+m});
  ok(T.suppDueNow(it,{},L(8,0)).length===0,'not before its time');
  const a=T.suppDueNow(it,{},L(8,15));ok(a.length===1&&a[0].x.id==='vitd'&&!a[0].again,'at its time, only the one not ticked');
  ok(T.suppDueNow(it,{[a[0].key]:1},L(8,30)).length===0,'not twice for the same slot');
  const b=T.suppDueNow(it,{[a[0].key]:1},L(9,15));ok(b.length===1&&b[0].again,'once more an hour later');
  ok(T.suppDueNow(it,{},L(11,0)).length===0,'and not after that');
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
