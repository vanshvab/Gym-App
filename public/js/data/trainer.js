/* OVERHUMAN — Bluetooth: the devices, their connections, and the ride they serve (domain/trainer.js decides, ui/trainer.js shows).

   ONE interface carries the bytes, whoever is behind it (the contract: docs/team/specs/store-shell.md, `ble`):
     state()                    'on' | 'off' | 'denied' | 'none'; the phone asks its permission at the first call
     watch(cb)                  the same word, each time it changes
     scan(services, cb)         cb({id, name, services}) for each device; stop()
     connect(id, lost)          → its services; lost() once when it goes; close(id)
     read / write / notify      (id, service, characteristic, …), whole 128-bit names, Uint8Array
     settings()                 the phone's own page where Bluetooth is allowed
     hold(on, words)            the ride goes on with the screen locked
     pick                       true: the system shows its own list, and scan() answers with the one chosen there
   In the store apps it is native/phone-ble.js. A browser that has Web Bluetooth (Chrome, never Safari) may be the same, and
   is asked only on a device where the site was once opened with ?trainer: for trying a trainer, not offered to anyone.

   What is remembered is this phone's alone: a device's id means nothing on another one, so it is not in the state. */

const TRN_KEY='overhuman.sensors', TRN_SCAN=20000, TRN_RETRY=5000, TRN_REST=60000, TRN_KEEP=10000;
/* bt: the word of state(). dev: id → {id, name, kinds, st: 'busy' | 'on' | 'away' | 'odd', again}. T: the trainer, tid whose it is.
   want: a screen that needs them is open; rest: when the last such one closed. */
const TRNM={bt:'',scan:0,found:{},dev:{},T:null,tid:'',L:trnLiveNew(),M:null,want:false,rest:0,ride:0,kept:0,wheel:false,hold:false};

function trnLink(){return shellHas('ble')||trnWeb()}
/* ---------- the browser's own Bluetooth ---------- */
let TRNWEB=null;
function trnWeb(){
  if(storeApp()||viewOf('trn.web','')!=='1')return null; if(TRNWEB)return TRNWEB;
  const B=typeof navigator!=='undefined'&&navigator.bluetooth; if(!B)return null;
  const D={}, ch=async(id,s,c)=>(await D[id].gatt.getPrimaryService(s)).getCharacteristic(c), u8=v=>new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
  return TRNWEB={pick:true,
    state:async()=>await B.getAvailability()?'on':'off',
    watch:cb=>{if(B.addEventListener)B.addEventListener('availabilitychanged',e=>cb(e.value?'on':'off'))},
    scan:async(services,cb)=>{const d=await B.requestDevice({filters:services.map(s=>({services:[s]})),optionalServices:services.concat(trnUuid(TRN_BAT[0]))});D[d.id]=d;cb({id:d.id,name:d.name||'',services:[]})},
    stop:async()=>{},
    connect:async(id,lost)=>{
      if(!D[id]&&B.getDevices)(await B.getDevices()).forEach(d=>{D[d.id]=d});
      if(!D[id])throw new Error('away');
      D[id].ongattserverdisconnected=lost; const g=await D[id].gatt.connect(); return(await g.getPrimaryServices()).map(s=>s.uuid);
    },
    close:async id=>{const d=D[id];if(d){d.ongattserverdisconnected=null;d.gatt.disconnect()}},
    read:async(id,s,c)=>u8(await(await ch(id,s,c)).readValue()),
    write:async(id,s,c,b)=>(await ch(id,s,c)).writeValueWithResponse(b),
    notify:async(id,s,c,cb)=>{const x=await ch(id,s,c);x.oncharacteristicvaluechanged=e=>cb(u8(e.target.value));await x.startNotifications()},
  };
}
if(typeof location!=='undefined'&&/[?&]trainer\b/.test(location.search||'')&&typeof addEventListener==='function')addEventListener('load',function(){if(viewOf('trn.web','')!=='1'){viewSet('trn.web','1');renderBg()}});

/* ---------- remembered ---------- */
function trnKnown(){
  try{const l=JSON.parse(localStorage.getItem(TRN_KEY)||'[]');return Array.isArray(l)?l.filter(x=>x&&x.id&&Array.isArray(x.kinds)):[]}catch(e){return[]}
}
function trnKnownSet(l){try{localStorage.setItem(TRN_KEY,JSON.stringify(l))}catch(e){}}
function trnRemember(d){
  const l=trnKnown().filter(x=>x.id!==d.id); l.push({id:d.id,name:String(d.name||'').slice(0,60),kinds:d.kinds,fm:d.fm||''}); trnKnownSet(l);
}
function trnForget(id){trnKnownSet(trnKnown().filter(x=>x.id!==id)); trnClose(id); delete TRNM.dev[id]; if(TRNM.tid===id){TRNM.T=null;TRNM.tid=''} trnSay()}
function trnClose(id){
  const d=TRNM.dev[id], B=trnLink(); if(!d)return; d.st='away';
  if(B)Promise.resolve(B.close(id)).catch(()=>{});
}
/* Every device on the screen: the remembered ones, with what is known of them now. */
const trnDevs=()=>trnKnown().map(k=>Object.assign({st:'away'},k,TRNM.dev[k.id]||{},{name:k.name}));
const trnSeeking=()=>(TRNM.want||trnRiding())&&!TRNM.scan&&(!TRNM.bt||TRNM.bt==='on'||TRNM.bt==='…');
const trnPick=()=>({w:viewOf('trn.src.w',''),rpm:viewOf('trn.src.rpm',''),hr:viewOf('trn.src.hr',''),kmh:viewOf('trn.src.kmh','')});
function trnSrcSet(k,kind){if(!TRN_ORDER[k])return;viewSet('trn.src.'+k,TRN_ORDER[k].indexOf(kind)<0?'':kind);trnBeat()}
/* The one list every screen reads: each remembered device with its word (trnStOf), what it says now, its battery, and which
   values the session takes from it. */
function trnStatus(){
  const now=Date.now(), by=trnNow(TRNM.L,now,trnPick()).by, seek=trnSeeking();
  return trnDevs().map(function(d){
    const live=trnOf(TRNM.L,d.id,now);
    return{id:d.id,name:d.name,kinds:d.kinds,fm:d.fm||'',live:live,bat:d.bat==null?null:d.bat,st:trnStOf(d.st,d.st==='on'&&Object.keys(live).length>0,!!d.was,seek),gives:Object.keys(by).filter(k=>by[k]===d.id)};
  });
}
/* For the place of one value: the device it comes from now, or else the first that should give it, whatever its state; null when
   none is remembered. Hardly a trainer tells a pulse, so it answers for one only once it has. */
function trnStatusOf(k){
  const l=trnStatus(), now=l.find(d=>d.gives.indexOf(k)>=0); if(now)return now;
  for(const s of trnOrder(k,trnPick())){
    const d=(k!=='hr'||s==='hr'||(TRNM.L.hr||{})[s])&&l.find(x=>trnGym(x)?s==='gym':x.kinds[0]===s||s==='power'&&x.kinds[0]!=='ftms'&&x.kinds.indexOf(s)>=0); if(d)return d;
  }
  return null;
}
/* a machine of the service that is not a bike: read, never told anything */
const trnGym=d=>!!(d&&d.fm&&d.fm!=='bike');
const trnIs=kind=>trnKnown().some(k=>k.kinds.indexOf(kind)>=0);
const trnOnNow=kind=>Object.values(TRNM.dev).some(d=>d.st==='on'&&d.kinds.indexOf(kind)>=0);

/* ---------- finding ---------- */
async function trnState(){
  const B=trnLink(); if(!B)return'none';
  if(!TRNM.watched&&B.watch){TRNM.watched=true;B.watch(function(s){TRNM.bt=s;if(s!=='on')Object.values(TRNM.dev).forEach(d=>{if(d.st==='on')trnLost(d.id)});else trnKeep(true);trnSay()})}
  try{TRNM.bt=await B.state()}catch(e){TRNM.bt='none'}
  return TRNM.bt;
}
async function trnFind(){
  const B=trnLink(); if(!B||TRNM.scan)return; const at=TRNM.scan=Date.now(); TRNM.found={}; trnSay();
  const over=()=>{if(TRNM.scan===at){TRNM.scan=0;trnSay()}};
  if(!B.pick&&await trnState()!=='on')return over();
  try{
    await B.scan(Object.values(TRN_SVC).map(trnUuid),function(d){
      if(TRNM.scan!==at||!d||!d.id)return;
      const was=TRNM.found[d.id]; TRNM.found[d.id]={id:d.id,name:d.name||was&&was.name||'',kinds:trnKinds(d.services)};
      if(B.pick)trnTake(d.id); else if(!was||was.name!==TRNM.found[d.id].name)trnSay();
    });
  }catch(e){return over()}                                                  // the system's list closed with nothing chosen, or a scan that would not start
  if(B.pick)return over();
  setTimeout(function(){if(TRNM.scan===at)trnFindStop()},TRN_SCAN);
}
function trnFindStop(){const B=trnLink();if(!TRNM.scan)return;TRNM.scan=0;if(B)Promise.resolve(B.stop()).catch(()=>{});trnSay()}
/* A found device, tapped: connected, and remembered only once it turned out to be one the app can read. */
async function trnTake(id){
  const f=TRNM.found[id]; if(!f)return false;
  TRNM.dev[id]={id:id,name:f.name,kinds:f.kinds,st:'away'};
  const ok=await trnConnect(id); if(!ok)return false;
  const d=TRNM.dev[id]; delete TRNM.found[id]; d.name=d.name||f.name;
  /* one trainer, one strap …: the new one takes the place of the old one of its kind */
  trnKnown().filter(k=>k.id!==id&&k.kinds[0]===d.kinds[0]&&(k.fm||'bike')===(d.fm||'bike')).forEach(k=>trnForget(k.id));
  trnRemember(d); trnSay(); return true;
}

/* ---------- connecting ---------- */
async function trnConnect(id){
  const B=trnLink(), d=TRNM.dev[id]; if(!B||!d||d.st==='on'||d.st==='busy')return false;
  d.st='busy'; trnSay();
  const U=trnUuid, C=TRN_CHR, sub=(k,c,cb)=>B.notify(id,U(TRN_SVC[k]),U(c),cb), hear=k=>b=>trnHear(id,k,b), quiet=p=>p.then(()=>true,()=>false);
  try{
    const kinds=trnKinds(await B.connect(id,()=>trnLost(id))); let any=false;
    if(kinds.indexOf('c2')>=0){
      /* a PM5: its own four notifications, nothing written; a Fitness Machine it may also offer is not read twice */
      if(kinds.indexOf('ftms')>=0)kinds.splice(kinds.indexOf('ftms'),1);
      d.fm=d.fm||'c2';
      for(const c of BLE_C2.chr)any=await quiet(B.notify(id,trnC2(BLE_C2.svc),trnC2(c),b=>trnHear(id,'c2.'+c.toString(16).padStart(4,'0'),b)))||any;
      if(!any)kinds.splice(kinds.indexOf('c2'),1);
    }
    if(kinds.indexOf('ftms')>=0){
      /* which machine: the first of its data that can be subscribed to. Only a bike gets the control point. */
      let fm='';
      for(const m of d.fm?[d.fm].concat(TRN_FM.filter(x=>x!==d.fm)):TRN_FM)if(await quiet(sub('ftms',C[m],hear('ftms')))){fm=m;break}   // what it was last time, first
      d.fm=fm;
      if(fm&&fm!=='bike')any=true;                                          // a treadmill, a rower …: read, never told anything
      else if(fm==='bike'){
        any=true;
        let can=null, range=null;
        try{can=bleFeat(await B.read(id,U(TRN_SVC.ftms),U(C.feat)))}catch(e){}
        try{range=blePowerRange(await B.read(id,U(TRN_SVC.ftms),U(C.range)))}catch(e){}
        await quiet(sub('ftms',C.stat,b=>{if(TRNM.tid===id&&TRNM.T){trnTold(TRNM.T,bleStatus(b));trnBeat()}}));
        const T=TRNM.tid===id&&TRNM.T?trnAgain(TRNM.T):trnNew(can,range); T.erg=viewOf('trn.erg','1')!=='0'; TRNM.T=T; TRNM.tid=id;
        /* its answers first, or a command would be sent into silence */
        if(!await quiet(sub('ftms',C.ctl,b=>{if(TRNM.T===T){trnGot(T,bleReply(b),Date.now());trnSay(true);trnBeat()}}))||!T.can.power)trnNo(T,'watts');
      }else kinds.splice(kinds.indexOf('ftms'),1);                          // it sends nothing the app can read
    }
    if(kinds.indexOf('ftms')<0)for(const k of['power','csc','hr'])if(kinds.indexOf(k)>=0)any=await quiet(sub(k,C[k],hear(k)))||any;
    if(any){                                                                // its battery, when it has one to tell
      const bat=b=>{if(b&&b.length&&b[0]<=100&&d.bat!==b[0]){d.bat=b[0];trnSay()}};
      try{bat(await B.read(id,U(TRN_BAT[0]),U(TRN_BAT[1])));await quiet(B.notify(id,U(TRN_BAT[0]),U(TRN_BAT[1]),bat))}catch(e){}
    }
    if(!any)throw Object.assign(new Error('odd'),{odd:true});
    if(d.st!=='busy')return false;                                          // it went away meanwhile
    d.kinds=kinds; d.st='on'; d.was=true; d.again=0; trnSay(); trnBeat(); return true;
  }catch(e){
    Promise.resolve(B.close(id)).catch(()=>{});
    d.st=e&&e.odd?'odd':'away'; d.again=Date.now()+TRN_RETRY; trnSay(); return false;
  }
}
function trnLost(id){
  const d=TRNM.dev[id]; if(!d||d.st==='away')return;
  d.st='away'; d.again=Date.now()+1000;
  if(TRNM.tid===id&&TRNM.T)trnAgain(TRNM.T);
  if(trnRiding()&&typeof trnGone==='function')trnGone(d);
  trnSay();
}
/* The remembered ones are looked for by themselves while a screen or a ride needs them, and let go a minute after. */
function trnKeep(now){
  const B=trnLink(); if(!B||B.pick&&!B.scan)return; const need=TRNM.want||trnRiding(), at=Date.now();
  if(!need){
    if(!TRNM.rest)TRNM.rest=at;
    else if(at-TRNM.rest>TRN_REST&&!(TRNM.T&&TRNM.T.end&&TRNM.T.end<3))Object.values(TRNM.dev).forEach(d=>{if(d.st==='on')trnClose(d.id)});
    return;
  }
  TRNM.rest=0; if(TRNM.scan||TRNM.bt&&TRNM.bt!=='on')return;
  const l=trnKnown(); if(!l.length)return;
  if(!TRNM.bt){TRNM.bt='…';trnState().then(function(s){trnSay();if(s==='on')trnKeep(true)});return}
  l.forEach(function(k){
    const d=TRNM.dev[k.id]=TRNM.dev[k.id]||{id:k.id,name:k.name,kinds:k.kinds,fm:k.fm||'',st:'away',again:0};
    if(d.st==='away'&&(now||at>=(d.again||0)))trnConnect(k.id);
  });
}

/* ---------- the ride ---------- */
const trnRun=()=>{const r=typeof smoRun==='function'?smoRun():null;return r&&r.c?r:null};
const trnRiding=()=>{const r=trnRun();return!!r&&!r.t1};
function trnHear(id,kind,bytes){
  const w=TRNM.wheel; if(kind==='csc'&&!w){const x=bleCsc(bytes);if(x&&x.wheel){TRNM.wheel=true;trnSay()}}
  trnRead(TRNM.L,id,kind,bytes,Date.now(),TRN_WHEEL[viewOf('trn.tyre',28)],(TRNM.dev[id]||{}).fm);
  /* a PM5 says which machine it sits on: a rower, a ski or a bike machine */
  const d=TRNM.dev[id], fm=(TRNM.L.fm||{})[id]; if(d&&fm&&d.fm!==fm){d.fm=fm;if(d.st==='on')trnRemember(d);trnSay()}
  trnBeat();
}
const trnNowLive=()=>trnNow(TRNM.L,Date.now(),trnPick());
/* Every half a second, and with every reading: a phone that lets a locked page's clock sleep still wakes it for a reading. */
function trnBeat(){
  const B=trnLink(), now=Date.now(), r=trnRun(), on=!!r&&!r.t1; if(!B&&!gpsOn())return;
  /* the phone's own GPS is one more source (domain/gps-live.js): what a sensor says goes first */
  const live=gpsJoin(trnNow(TRNM.L,now,trnPick()),gpsLive(now)); live.dev=(TRNM.dev[live.dev]||{}).name||'';
  const o=on&&typeof plrNow==='function'?plrNow(now):null;
  if(on&&!r.tp)trnRecAdd(r,now-r.t0,live,o&&!o.pos.end?o.pos.i:null);
  if(TRNREC&&TRNREC.s.length&&now-TRNM.kept>TRN_KEEP&&r&&TRNREC.s.length!==TRNM.n){TRNM.kept=now;TRNM.n=TRNREC.s.length;trnRecKeep()}
  const T=TRNM.T, d=TRNM.dev[TRNM.tid];
  if(B&&T&&d&&d.st==='on'){
    /* power match: the pedals' watts are the ones held, the trainer is told what it must read for them */
    const pm=trnMatchOf(TRNM.L,TRNM.tid,now,trnPick());
    if(pm){if(!TRNM.M||TRNM.M.pair!==pm.pair)TRNM.M=trnMatchNew(pm.pair);if(on&&!r.tp)trnMatchAdd(TRNM.M,pm.tw,pm.pw,Math.floor(now/1000))}
    const want=o?trnWatts(o):null, w=trnMatched(pm&&TRNM.M,want), id=on?r.c.s0||r.t0:0; TRNM.ask={w:want,to:w};
    if(on&&TRNM.ride!==id){TRNM.ride=id;if(T.end)trnAgain(T)}
    if(!on&&!T.end&&(T.held||T.ctl==='ok'||T.wait))T.end=1;
    /* the control is asked for only when there are watts to hold: a ride by feel leaves the trainer to its own app or buttons */
    if(T.end||T.ctl!==''||w!=null){
      const b=trnTick(T,{run:on&&!r.tp,w:w},live,now);
      if(b){const q=T.wait;Promise.resolve(B.write(TRNM.tid,trnUuid(TRN_SVC.ftms),trnUuid(TRN_CHR.ctl),b)).catch(function(){if(T.wait===q){trnGot(T,{op:q.op,ok:false,code:'silent'},Date.now());trnSay(true)}})}
    }
  }
  const hold=on&&Object.values(TRNM.dev).some(x=>x.st==='on');
  if(hold!==TRNM.hold){TRNM.hold=hold;if(B&&B.hold)Promise.resolve(B.hold(hold,hold?trnHoldWords():null)).catch(()=>{})}
  if(typeof trnDraw==='function')trnDraw(live);
  const st=trnStatus().map(x=>x.id+x.st).join(); if(st!==TRNM.sts){TRNM.sts=st;trnSay()}      // fell silent, or speaks again
}
if(typeof setInterval==='function'&&typeof document!=='undefined'){
  setInterval(function(){if(trnLink()||gpsOn())trnBeat()},500);
  setInterval(function(){if(trnLink())trnKeep()},1000);
}
function trnErg(v){viewSet('trn.erg',v==='0'?'0':'1');if(TRNM.T)TRNM.T.erg=v!=='0';trnBeat()}

/* ---------- the seconds, kept on this phone ----------
   In the photos' store like a finished ride's trace: a page iOS throws away loses ten seconds of a ride and no more. */
const trnRecKey=id=>'live:'+id;
function trnRecKeep(){const c=TRNREC;return c?photoPut(trnRecKey(c.id),{v:1,id:c.id,dev:c.dev,s:c.s}).catch(()=>{}):Promise.resolve()}
async function trnRecBack(){
  const r=trnRun(); if(!r)return; const id=r.c.s0||r.t0;
  try{const x=await photoGet(trnRecKey(id)), now=trnRun();if(x&&x.v===1&&now&&(now.c.s0||now.t0)===id){trnRecJoin(x);trnSay()}}catch(e){}
}
/* The session is over: its trace is kept with the record it became, the raw seconds go. */
function trnRecEnd(r,saved){
  const rec=trnRecOf(r); if(!rec)return; const tr=saved?trnTrace(r):null;
  if(tr){const o={};o['file:'+Math.round(rec.id/1000)]=tr;traceSave(o)}
  if(typeof gpsTrackEnd==='function')gpsTrackEnd(r,rec,saved);      // My map's track of it, on this phone only (data/gps.js)
  TRNREC=null; TRNM.n=0; photoDel(trnRecKey(rec.id)).catch(()=>{});
}
if(typeof addEventListener==='function'){
  addEventListener('load',function(){setTimeout(trnRecBack,300)});
  addEventListener('pagehide',function(){if(TRNREC&&trnRun())trnRecKeep()});
}
/* Something changed that the screen shows. soft: only when the trainer's word did. */
let TRNSAID='';
function trnSay(soft){
  const T=TRNM.T, k=T?T.ctl+T.why+T.erg:''; if(soft&&k===TRNSAID)return; TRNSAID=k;
  if(typeof trnShow==='function')trnShow();
}
