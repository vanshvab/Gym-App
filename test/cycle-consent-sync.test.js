/* OVERHUMAN — the cycle's consent, on every device and every version of the app.

   Two phones of one account (core/store.js, core/private.js, data/api.js, data/sync.js,
   data/consent.js as they ship), the real Worker and the real schema (test/worker-harness.js).
   One turns "Cycle in the account" off in Settings; the other is an open app that has not heard
   of it, one that was offline, or one still on an earlier version of the app (the same files
   without the client's half of the rule).

   Expected, from the agreed behaviour (GDPR Art. 9 and 7(3); privacy.html), not read off the code:
     - with the consent off the account's copy says nothing of the cycle, whoever syncs: the words
       and dates below are looked for in the whole stored text, not in one field;
     - everything else in the same state (a workout) is stored;
     - no phone loses its own records;
     - given again, the account and the other phone have the records of whichever phone still held them.

     node test/cycle-consent-sync.test.js                                                        */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const {boot,ROOT}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* First days of the de-identified Period Calendar backup (test/fixtures/real/period-calendar-deidentified.pc). */
const P1='2016-11-01', P2='2016-12-24', GONE='2016-09-24', DATES=[P1,P2,GONE];
const FILES=['core/dates','core/store','core/private','data/api','data/sync','data/consent'];
const SRC=FILES.map(f=>fs.readFileSync(path.join(ROOT,'public','js',f+'.js'),'utf8')).join('\n;\n');

async function world(){
  const W=await boot({}), u=W.user('nina','Nina');
  W.DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run(u.id,'cycle','1');
  const text=()=>{
    const m=W.DB.db.prepare('SELECT enc FROM user_state WHERE user_id=?').get(u.id); if(!m)return'';
    const d=W.DB.db.prepare('SELECT data FROM user_state_parts WHERE user_id=? ORDER BY part').all(u.id).map(r=>r.data).join('');
    return m.enc==='gzip64'?zlib.gunzipSync(Buffer.from(d,'base64')).toString():d;
  };
  return Object.assign(W,{u,text,dev:o=>device(W,u,o||{})});
}
function device(W,u,o){
  const mem={}, net={on:true}, sent=[];
  const ctx={console:{log(){}},Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Promise,
    Blob,Response,CompressionStream,DecompressionStream,Uint8Array,btoa,atob,setTimeout:()=>0,clearTimeout(){},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]},
      key:i=>Object.keys(mem)[i],get length(){return Object.keys(mem).length}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:String,$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB',
    fetch:async(p,q)=>{
      if(!net.on)throw new TypeError('Failed to fetch');
      if(q&&q.method==='POST'&&/state$/.test(p)){const b=JSON.parse(q.body);
        sent.push(b.enc==='gzip64'?zlib.gunzipSync(Buffer.from(b.data,'base64')).toString():b.data)}
      return W.fetchRaw(new Request('https://overhuman.app'+p,q))}};
  let src=SRC;
  if(o.earlier){
    const cut=src.replace('syncCycKind(kind)?[]:','');
    ok(cut!==src,'ASSUMPTION BROKEN: the journal line of data/sync.js moved');
    src=cut+`
;consentFresh=undefined;syncCycBack=async function(){};syncCycFoodKeep=o=>o;
syncSnapshot=function(){const o={};Object.keys(ST).forEach(k=>{if(SYNC_SKIP.indexOf(k)<0)o[k]=ST[k]});return o};`;
  }
  vm.createContext(ctx);
  vm.runInContext(src+`
;globalThis.X={get ST(){return ST},syncNow,save,CL,PRIV:()=>PRIV,addPeriod,removePeriod,setPrivDay,privDay,setCycle,hasCycle,
  privLocal,privAskDue,consentSet,consentLoad,ageForget(){CONSENTREAD=0},
  lists:{SYNC_GONE,SYNC_HISTORY,SYNC_DECISIONS,SYNC_PICKS,syncNote,syncPickKey}};`,ctx);
  const X=ctx.X; X.net=net; X.sent=sent; X.mem=mem;
  X.CL().token=u.token; X.CL().user={id:u.id,handle:'nina',name:'Nina'};
  X.CL().consent={sync:{granted:true,at:1,v:'2'},ai:{granted:true,at:1,v:'1'},cycle:{granted:true,at:1,v:'1'}};
  X.save();
  return X;
}
const train=(X,id)=>{X.ST.sessions.push({id,date:'2026-12-20',name:'Push',entries:[]});X.save()};
/* Everything the stored text could say of the cycle: its dates, its lists' names, its keys, and not an empty record. */
function silent(text,m){
  ok(text,m+': no copy at all, so this proves nothing');
  DATES.forEach(d=>ok(text.indexOf(d)<0,m+': the copy names '+d));
  const hit=text.match(/period first days|cycle days|"(pick:|rec:)?cyc(day|le)?[.:][^"]*"|"why":"water"/);
  ok(!hit,m+': the copy says '+(hit&&hit[0]));
  const c=JSON.parse(text).cycle;
  ok(!c||JSON.stringify(c)==='{"has":null,"ask":null,"periods":[],"days":[]}',m+': the copy holds '+JSON.stringify(c));
}
/* Both phones hold the same cycle: two periods, one day, one period taken back. */
async function pair(o){
  const W=await world(), A=W.dev(), B=W.dev(o);
  A.setCycle(true); [P1,P2,GONE].forEach(d=>A.addPeriod(d)); A.setPrivDay(P2,{flow:2}); A.removePeriod(GONE);
  train(A,'a1'); await A.syncNow(true); await B.syncNow(true);
  is([B.PRIV().periods,B.privDay(P2),B.hasCycle()],[[P1,P2],{flow:2},true],'ASSUMPTION BROKEN: the second phone');
  ok(W.text().indexOf(P2)>0,'ASSUMPTION BROKEN: the consent is on and the account has no cycle');
  B.ageForget();
  return {W,A,B};
}
const holds=(X,m)=>is([X.PRIV().periods,X.privDay(P2),X.hasCycle()],[[P1,P2],{flow:2},true],m);

for(const [who,o] of [['an open app that has not heard of it',{}],['an earlier version of the app',{earlier:true}]]){
  t('turned off on one phone, the account keeps no cycle after the other one syncs: '+who,async()=>{
    const {W,A,B}=await pair(o);
    await A.consentSet('cycle',false);
    silent(W.text(),'right after');
    await B.syncNow(true); silent(W.text(),'the other phone took the account\'s copy');
    train(B,'b1'); await B.syncNow(false); silent(W.text(),'the other phone sent a workout');
    B.addPeriod('2016-08-23'); await B.syncNow(false);
    ok(W.text().indexOf('2016-08-23')<0,'a period added later on the other phone reached the account');
    train(A,'a2'); await A.syncNow(true); silent(W.text(),'the first phone synced again');
    is(JSON.parse(W.text()).sessions.map(s=>s.id).sort(),['a1','a2','b1'],'the workouts of both');
    is(B.PRIV().periods,['2016-08-23',P1,P2],'the other phone still has its records:');
    holds(A,'the first phone still has its records:');
  });

  t('it was offline while the consent was turned off, then sends what it has: '+who,async()=>{
    const {W,A,B}=await pair(o);
    B.net.on=false; train(B,'b1'); await B.syncNow(false);
    await A.consentSet('cycle',false); train(A,'a2'); await A.syncNow(false);
    B.net.on=true; await B.syncNow(false);              // from an older revision: a conflict, merged and sent
    silent(W.text(),'after the offline phone came back');
    is(JSON.parse(W.text()).sessions.map(s=>s.id).sort(),['a1','a2','b1'],'the workouts of both');
    holds(B,'the phone that was offline:'); holds(A,'the phone it was turned off on:');
  });

  t('given again, the cycle comes back from the phone that still holds it: '+who,async()=>{
    const {W,A,B}=await pair(o);
    await A.consentSet('cycle',false); await A.syncNow(true); await B.syncNow(true);
    if(o.earlier)await B.consentLoad();                 // an earlier version reads the answers when it starts
    ok(B.privLocal(),'the other phone does not know'); holds(B,'kept there:');
    /* A phone with nothing on it says yes; the records are only on B. */
    const C=W.dev(); await C.consentLoad(); is(C.PRIV().periods,[],'a new phone starts without');
    await C.consentSet('cycle',true); await C.syncNow(true);
    B.ageForget(); if(o.earlier)await B.consentLoad();
    await B.syncNow(true);
    ok(W.text().indexOf(P1)>0&&W.text().indexOf(P2)>0,'the account does not have it back');
    C.ageForget(); await C.syncNow(true); holds(C,'the new phone:');
  });
}

t('the phone it was turned off on goes on syncing the rest',async()=>{
  const {W,A}=await pair();
  await A.consentSet('cycle',false);
  for(const id of ['a2','a3']){train(A,id);await A.syncNow(false);ok(W.text().indexOf('"'+id+'"')>0,id+' did not reach the account')}
  silent(W.text(),'after two more workouts');
});

t('a phone that has read the answer sends nothing of the cycle itself',async()=>{
  const {A,B}=await pair();
  B.sent.length=0;
  await A.consentSet('cycle',false); A.sent.length=0;
  train(A,'a2'); await A.syncNow(false);
  train(B,'b1'); await B.syncNow(true);
  ok(A.sent.length&&B.sent.length,'nothing was sent, so this proves nothing');
  A.sent.concat(B.sent).forEach((x,i)=>silent(x,'request '+i));
});

/* A check-in held for the water around a period, and a plan measured over one cycle (domain/nutrition.js). */
const FOOD={checkins:[{date:'2016-12-22',kcal:2100,tdee:2400,why:'water',step:0},{date:'2016-12-01',kcal:2100,tdee:2400,why:'settling'}],
  plan:{date:'2016-12-01',kcal:2100,tdee:2400,days:31,last:'water'}};
t('what the diet worked out from the cycle goes with it, the check-ins and the plan stay',async()=>{
  const {W,A}=await pair();
  A.ST.profile.sex='f'; Object.assign(A.ST.food,JSON.parse(JSON.stringify(FOOD))); A.save(); await A.syncNow(false);
  const want={checkins:[{date:'2016-12-22',kcal:2100,tdee:2400,step:0},FOOD.checkins[1]],plan:{date:'2016-12-01',kcal:2100,tdee:2400,last:null}};
  const food=()=>{const f=JSON.parse(W.text()).food;return{checkins:f.checkins,plan:f.plan}};
  is(food(),FOOD,'with the consent:');
  await A.consentSet('cycle',false); is(food(),want,'without it:');
  await A.syncNow(true); train(A,'a2'); await A.syncNow(false);
  is(food(),want,'after the next sync:');
  is([A.ST.food.checkins[0].why,A.ST.food.plan.days,A.ST.food.plan.last],['water',31,'water'],'on the phone itself:');
});

t('the copy a device, the connector or the owner is given follows the answer too',async()=>{
  const {W}=await pair();
  const before=(await W.call('GET','state',undefined,W.u)).data;
  ok(zlib.gunzipSync(Buffer.from(before.data,'base64')).toString().indexOf(P2)>0,'with the consent the cycle is not there');
  /* the row as it stands, the answer alone changed */
  W.DB.db.prepare("UPDATE consents SET granted=0 WHERE kind='cycle'").run();
  silent(zlib.gunzipSync(Buffer.from((await W.call('GET','state',undefined,W.u)).data.data,'base64')).toString(),'GET state');
  const late=await W.call('POST','state',{base:0,enc:'json',data:'{"sessions":[]}'},W.u);
  is(late.status,409); silent(zlib.gunzipSync(Buffer.from(late.data.data,'base64')).toString(),'the conflict reply');
});

t('an answer changed while a state is being written applies to that state',async()=>{
  for(const kind of ['cycle','sync']){
    const W=await world(), batch=W.env.DB.batch;
    let once=true;
    W.env.DB.batch=async l=>{const r=await batch(l);
      if(once&&l.some(s=>/INSERT INTO user_state /.test(s.sql))){once=false;W.DB.db.prepare('UPDATE consents SET granted=0 WHERE kind=?').run(kind)}
      return r};
    const r=await W.call('POST','state',{base:0,enc:'json',data:JSON.stringify({sessions:[{id:'s1'}],cycle:{has:null,ask:null,periods:[{id:P1,date:P1,at:1}],days:[]}})},W.u);
    is([r.status,once],[200,false]);
    if(kind==='sync')is(W.text(),'','the copy'); else {silent(W.text(),'the copy');ok(W.text().indexOf('s1')>0)}
  }
});

/* A new list, answer or mark of the cycle has to be known to the server too. */
t('every place the app keeps the cycle in is one the server takes out',async()=>{
  const {cycleCut}=await import(path.join(ROOT,'worker','consent.js'));
  const X=(await world()).dev(), L=X.lists, probe={cycle:{x:1}};
  const at=(o,p)=>p.reduce((v,k)=>v==null?v:v[k],o), touches=pick=>{let hit=false;
    const spy=new Proxy({},{get:(_,k)=>{if(k==='cycle')hit=true;return undefined}});try{pick(spy)}catch(e){}return hit};
  const gone=L.SYNC_GONE.filter(g=>touches(g[1])).map(g=>g[0]);
  is(gone,['cyc','cycday']);
  gone.forEach(k=>{const o={gone:{[k+':'+P1]:1,'sess:x':1}};ok(cycleCut(o),k);is(o.gone,{'sess:x':1},k)});
  const hist=L.SYNC_HISTORY.filter(h=>touches(h[1]));
  is(hist.length,2);
  hist.forEach(h=>[{kept:h[0],n:1,days:[P1]},{held:h[0],n:1,sending:0}].forEach(e=>{
    const st={synclog:[{at:1,kept:'sessions',n:1,days:['2026-12-01']}]}; L.syncNote(st,e);
    ok(cycleCut(st),h[0]); is(st.synclog,[{at:1,kept:'sessions',n:1,days:['2026-12-01']}],h[0]);
  }));
  const stamps=L.SYNC_DECISIONS.concat(L.SYNC_PICKS).filter(p=>p[0]==='cycle').map(p=>p.join('.'));
  is(stamps,['cycle.has','cycle.ask','cycle.pg']);   // pg: her word on a pregnancy (28 Dec), cut with the rest below
  stamps.concat(stamps.map(k=>'pick:'+k),['rec:cyc:i:'+P1]).forEach(k=>{const o={stamps:{[k]:1,'water.on':1}};ok(cycleCut(o),k);is(o.stamps,{'water.on':1},k)});
  ok(cycleCut(probe)); is(at(probe,['cycle']),undefined);
  /* and a state without any of it is not touched */
  const plain={cycle:{has:null,ask:null,periods:[],days:[]},stamps:{'settings.lang':1},synclog:[{at:1,kept:'sessions'}],phlog:[{who:'startPhase'}],
    food:{plan:{days:28,last:'held'},checkins:[{why:'settling'}]}}, was=JSON.stringify(plain);
  is([cycleCut(plain),JSON.stringify(plain)],[false,was]);
  const man={profile:{sex:'m'},food:{plan:{days:17}}}; is([cycleCut(man),man.food.plan.days],[false,17]);
});

/* ---------- the shared patterns (data/research.js): the same rule, a phone at a time ---------- */
t('shared patterns turned off: what each phone sent under its own id is deleted, also after no connection',async()=>{
  const W=await boot({}), rows=()=>W.DB.db.prepare('SELECT COUNT(*) n FROM research').get().n;
  const phone=()=>{
    const mem={}, net={on:true};
    const ctx={ST:{settings:{}},crypto:require('crypto').webcrypto,Uint8Array,Array,JSON,Date,console,encodeURIComponent,
      localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
      document:{addEventListener(){}},save(){},stampAt:()=>Date.now(),today:()=>'2026-12-20',dayGap:()=>9,
      suppMine:()=>[{id:'creatine'}],suppDef:()=>({id:'creatine',n:'Creatine'}),
      suppPattern:()=>({metrics:[{k:'sleep',enough:true,with:{m:4},without:{m:3}}]}),
      fetch:async(p,q)=>{if(!net.on)throw new TypeError('Failed to fetch');return W.fetchRaw(new Request('https://overhuman.app'+p,q))}};
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(ROOT,'public/js/data/research.js'),'utf8')+';globalThis.X={ST,researchSend,researchRevoke,researchCid}',ctx);
    return Object.assign(ctx.X,{net});
  };
  const A=phone(), B=phone(), yes={v:'yes',at:1};
  A.ST.settings.research=yes; B.ST.settings.research=yes;
  await A.researchSend(true); await B.researchSend(true); is(rows(),2,'ASSUMPTION BROKEN: both sent');
  A.net.on=false; await A.researchRevoke(); is(rows(),2);
  A.net.on=true; await A.researchSend(false); is(rows(),1,'the phone that had no connection');
  B.ST.settings.research=A.ST.settings.research;        // the answer arrives with the sync
  await B.researchSend(false); is(rows(),0,'the other phone');
  is([A.researchCid(false),B.researchCid(false)],[null,null],'the ids are forgotten');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
