/* OVERHUMAN — a smart trainer that follows the workout, and the sensors beside it
   (Ivan, 28 Dec: «коли вийдемо на застосунок, щоб все було вже готово … і коли його одобрили, щоб вже все працювало»).

   What the devices say is read by domain/ble.js; who carries the bytes is data/trainer.js. Here is what is decided:
     trnWatts   the player's step (domain/step-play.js, plrNow) as watts of the day, with the load the person chose
     trnTick    the next bytes for the trainer, or null: one command at a time, the next only after the answer
     trnGot     the trainer's answer to it; trnTold what it says by itself
     trnRec*    one sample a second of the ride, and what they add to the record that is saved

   Safety. The watts asked for never leave the trainer's own range or three times the threshold (S351), and grow by RISE a second
   at most, downwards at once. With nobody pedalling nothing is held: the pedals are free until they turn again. A pause,
   the end, a step without watts and "off" all free them. A trainer that refuses, or does not answer, is left alone after
   that: `ctl` says so, the screen says so, and the ride goes on with its numbers.

   Pure: no DOM, no Bluetooth. */

/* RISE watts a second; STALL seconds with no pedalling; ANSWER seconds for a reply; TRIES refusals before the app stops
   asking; FRESH seconds a reading stands for. */
const TRN={RISE:50,STALL:3,ANSWER:5,TRIES:3,FRESH:3};                                          // @source S489
/* Metres round a 28-inch wheel by the width of its tyre, for a speed sensor. */
const TRN_WHEEL={23:2.096,25:2.105,28:2.136,32:2.155};                                          // @source S490

/* ---------- what a device is ---------- */
/* c2: a Concept2 PM5, found by the base of its own UUIDs (it is told apart from a Fitness Machine and read its own way, first) */
const TRN_SVC={c2:'ce060000'+BLE_C2_BASE,ftms:0x1826,power:0x1818,csc:0x1816,hr:0x180D}, TRN_BAT=[0x180F,0x2A19];
const TRN_CHR={bike:0x2AD2,feat:0x2ACC,range:0x2AD8,ctl:0x2AD9,stat:0x2ADA,power:0x2A63,csc:0x2A5B,hr:0x2A37,tread:0x2ACD,cross:0x2ACE,step:0x2ACF,stair:0x2AD0,row:0x2AD1};
/* The machines of the Fitness Machine Service, in the order their data is asked for: the first that answers is what the device is.
   Only a bike is ever told anything (the control point); the rest are read. */
const TRN_FM=['bike','tread','row','cross','step','stair'];
const trnUuid=n=>typeof n==='string'?n:'0000'+n.toString(16).padStart(4,'0')+'-0000-1000-8000-00805f9b34fb';
/* one of a PM5's own: its 16 bits in Concept2's base */
const trnC2=n=>'ce06'+n.toString(16).padStart(4,'0')+BLE_C2_BASE;
/* Services as they are announced → ['ftms', 'power', …], the trainer first. */
const trnKinds=list=>Object.keys(TRN_SVC).filter(k=>(list||[]).some(u=>{u=String(u).toLowerCase();return k==='c2'?u.slice(0,4)==='ce06'&&u.slice(8)===BLE_C2_BASE:u===trnUuid(TRN_SVC[k])}));

/* ---------- the target ---------- */
/* o: what the player says now. Watts, or null for a step without them (by pulse, by feel, no threshold, past the end). */
function trnWatts(o){
  const f=o&&!o.pos.end&&o.flat[o.pos.i], s=f&&f.s; if(!s||!s.tgt||s.tgt.m!=='power'||o.x.sport!=='bike')return null;
  /* «from 267 W» has no upper end: its lower one is held, not the middle of a number nobody chose */
  const g=stwOpenHi(s.tgt)?Object.assign({},s.tgt,{hi:s.tgt.lo}):s.tgt;
  const p=bleCtlPlan({steps:[Object.assign({},s,{tgt:plrTgt(g,o.load)})]},o.x.date)[0]; if(p.w==null)return null;
  const w=p.sec>0?bleCtlAt([p],Math.min(o.pos.sec,p.sec-0.001)).w:p.w;
  const thr=thrAt('power','bike',o.x.date); return thr>0?Math.min(w,Math.round(thr*STW_PCT[1]/100)):w;
}

/* ---------- the trainer ----------
   ctl: '' not asked yet, 'ok', 'no' refused (why: 'refused', 'silent', 'watts' cannot hold watts, 'taken').
   sent: what stands on the trainer now, {op:'free'} or {op:'power', w}; null when the app has set nothing. held: it has
   held watts for the app at least once, so at the end it is let go whatever it answered since. */
function trnNew(can,range){
  return{can:Object.assign({res:true,power:true,sim:true},can),lo:range?range.lo:0,hi:range?range.hi:2000,ctl:'',why:'',erg:true,sent:null,wait:null,held:false,fails:0,taken:0,at:0,still:null,end:0};
}
/* Lost and found: the same trainer, which remembers nothing; what the person chose stays. */
function trnAgain(T){return Object.assign(T,{ctl:'',why:'',sent:null,wait:null,held:false,fails:0,taken:0,at:0,still:null,end:0})}
function trnNo(T,why){T.ctl='no';T.why=why;T.wait=null;T.sent=null;return T}
/* The lightest the trainer can be: a flat road; without that the lowest resistance; without that its lowest watts. */
const trnFree=T=>T.can.sim?['sim',{grade:0}]:T.can.res?['resistance',0]:T.can.power?['power',T.lo]:null;
function trnSend(T,op,v,now,as){
  const b=bleCmd(op,v); if(!b)return null;
  T.wait={op:op,as:as,at:now}; return b;
}
/* D: {run: the workout goes on, w: watts or null}. live: {w, rpm} just read. now: ms. */
function trnTick(T,D,live,now){
  if(!T||T.end===3)return null;
  if(T.wait){
    if(now-T.wait.at<TRN.ANSWER*1000)return null;
    trnGot(T,{op:T.wait.op,ok:false,code:'silent'},now);
  }
  /* the end: free, stop, and the control given back */
  if(T.end){
    if(T.ctl!=='ok'&&!T.held){T.end=3;return null}
    const f=trnFree(T);
    if(T.end===1){T.end=2;if(f&&T.held&&!(T.sent&&T.sent.op==='free'))return trnSend(T,f[0],f[1],now,{op:'free'})}
    T.end=3; return trnSend(T,'reset',null,now,null);
  }
  if(T.ctl==='no')return null;
  if(T.ctl==='')return trnSend(T,'control',null,now,null);
  /* nobody pedalling: only when the device says so, never when it says nothing */
  const l=live||{}, turns=l.w>0||l.rpm>0, stands=!turns&&(l.w===0||l.rpm===0);
  if(turns)T.still=null; else if(stands&&T.still==null)T.still=now;
  const held=T.sent&&T.sent.op==='power', stall=stands&&(!held||now-T.still>=TRN.STALL*1000);
  const want=T.erg&&D.run&&D.w!=null&&T.can.power&&!stall?Math.max(T.lo,Math.min(T.hi,D.w)):null;
  if(want==null){
    if(!held)return null;                                                  // the app holds nothing: nothing to let go of
    const f=trnFree(T); return f?trnSend(T,f[0],f[1],now,{op:'free'}):null;
  }
  const was=held?T.sent.w:Math.max(T.lo,Math.min(T.hi,l.w>0?l.w:0));
  if(held&&was===want)return null;
  if(want>was&&now-T.at<1000)return null;
  const w=want>was?Math.min(want,was+TRN.RISE):want; T.at=now;
  return trnSend(T,'power',w,now,{op:'power',w:w});
}
/* r: bleReply of the control point, or one made here for silence. */
function trnGot(T,r,now){
  const q=T&&T.wait; if(!q||!r||r.op!==q.op)return T;
  T.wait=null;
  if(r.ok){if(q.op!=='control')T.fails=0;if(q.op==='control')T.ctl='ok';else if(q.op==='reset'){T.ctl='';T.sent=null}else if(q.as){T.sent=q.as;if(q.as.op==='power')T.held=true}return T}
  if(T.end){if(T.end<3&&q.as&&q.as.op==='free'&&trnFreeNext(T,q.op))T.end=1;return T}
  if(q.op==='control')return trnNo(T,r.code==='silent'?'silent':'refused');
  if(q.as&&q.as.op==='free'){if(!trnFreeNext(T,q.op))T.sent={op:'free'};return T}      // the next way to let go
  if(r.code==='unsupported')return trnNo(T,'watts');
  if(++T.fails>=TRN.TRIES)return trnNo(T,r.code==='silent'?'silent':'refused');
  if(r.code==='not-permitted')T.ctl='';                                    // the control went to somebody else: asked for again
  return T;
}
/* A way of letting go that did not work is not tried again; false when none is left. */
function trnFreeNext(T,op){if(op==='sim')T.can.sim=false;else if(op==='resistance')T.can.res=false;else return false;return!!trnFree(T)}
/* s: bleStatus */
function trnTold(T,s){
  if(!T||T.ctl==='no'||T.end)return T;
  if(s==='key'){T.erg=false;return T}
  if(s==='reset'&&!T.wait){T.ctl='';T.sent=null}
  if(s==='lost'){if(++T.taken>=TRN.TRIES)return trnNo(T,'taken');T.ctl='';T.sent=null;T.wait=null}
  return T;
}

/* ---------- the readings ----------
   One value of each kind out of all the devices, by an order: watts from a power meter, a device made to measure them,
   else from the trainer; cadence from a sensor of its own, then the pedals, then the trainer; pulse from the strap. The person may
   put another kind first (`pick`: {w: 'power'}). A reading older than FRESH seconds is no reading. */
/* 'gym': a machine of the same service that is not a bike (a treadmill, a rower …), a source of its own so that it never stands
   in for the trainer; last, after every device made for the value. */
const TRN_ORDER={w:['power','ftms','gym'],rpm:['csc','power','ftms'],hr:['hr','ftms','gym'],kmh:['csc','ftms','gym']};
/* What only a gym machine tells (domain/ble.js, bleMachine): one source each, the machine. */
const TRN_FM_V=['dist','incl','up','spm','n','floors','pace','kcal','sec'];
TRN_FM_V.forEach(k=>{TRN_ORDER[k]=['gym']});
function trnLiveNew(){return{}}
/* fm: which machine an 'ftms' device is (TRN_FM), a bike when not said */
function trnRead(L,dev,kind,bytes,now,circ,fm){
  const put=(k,v)=>{if(v!=null)(L[k]=L[k]||{})[kind]={v:v,at:now,dev:dev}};
  const turn=c=>{                                                          // revolutions into rpm: 0 once they stop coming
    if(!c)return; const m=L.c=L.c||{}, k=dev+kind, was=m[k];
    const v=was&&bleCadence(was.c,c); if(v!=null)put('rpm',Math.round(v));
    if(!was||was.c.revs!==c.revs)m[k]={c:c,at:now}; else if(now-was.at>=TRN.FRESH*1000)put('rpm',0);
  };
  const roll=x=>{
    if(!x||!circ)return; const m=L.r=L.r||{}, was=m[dev];
    if(!was||was.x.revs!==x.revs){const v=was&&bleSpeed(was.x,x,circ);if(v!=null&&v<40)put('kmh',v*3.6);m[dev]={x:x,at:now}}
    else if(now-was.at>=TRN.FRESH*1000)put('kmh',0);
  };
  if(kind==='hr'){const r=bleHr(bytes);if(r&&r.contact!==false)put('hr',r.hr);return!!r}
  /* a PM5: kind 'c2.0032' and so on, the characteristic it came by; its own kind of machine is noted for the device (L.fm) */
  if(kind.slice(0,3)==='c2.'){const r=blePm5(parseInt(kind.slice(3),16),bytes);if(r){if(r.kind)(L.fm=L.fm||{})[dev]=r.kind;kind='gym';['w','hr','kmh'].concat(TRN_FM_V).forEach(k=>put(k,r[k]))}return!!r}
  if(kind==='ftms'&&fm&&fm!=='bike'){const r=bleMachine(fm,bytes);if(r){kind='gym';['w','hr','kmh'].concat(TRN_FM_V).forEach(k=>put(k,r[k]))}return!!r}
  if(kind==='ftms'){const r=bleBike(bytes);if(r){put('w',r.w);put('rpm',r.rpm==null?null:Math.round(r.rpm));put('hr',r.hr);put('kmh',r.kmh)}return!!r}
  if(kind==='power'){const r=blePower(bytes);if(r){put('w',r.w);turn(r.crank)}return!!r}
  if(kind==='csc'){const r=bleCsc(bytes);if(r){turn(r.crank);roll(r.wheel)}return!!r}
  return false;
}
/* {w, rpm, hr, kmh} now, null where nothing fresh is known; dev: whose watts they are, or whose pulse */
const trnOrder=(k,pick)=>{const f=(pick||{})[k];return TRN_ORDER[k].indexOf(f)<0?TRN_ORDER[k]:[f].concat(TRN_ORDER[k].filter(s=>s!==f))};
function trnNow(L,now,pick){
  const o={dev:'',by:{}};
  Object.keys(TRN_ORDER).forEach(function(k){
    const x=trnOrder(k,pick).map(s=>(L[k]||{})[s]).find(r=>r&&now-r.at<=TRN.FRESH*1000); if(!x&&TRN_FM_V.indexOf(k)>=0)return;   // a gym machine's own figures only when one tells them
    o[k]=x?x.v:null; if(x)o.by[k]=x.dev; if(x&&!o.dev&&(k==='w'||k==='hr'))o.dev=x.dev;
  });
  return o;
}

/* ---------- power match: the pedals say the watts, the trainer holds them ----------
   Two meters never agree: pedals that read 200 W may sit on a trainer that reads 220 W. When the watts come from a power meter
   (pedals, cranks) and a trainer holds a step, the trainer is asked for what IT must read for the PEDALS to show the target: the
   target times the trainer's watts over the pedals'. That ratio is learnt from seconds when both speak, steady and above MIN
   watts: a plain mean of the first TAU, then each new second weighs 1/TAU, so an old offset fades; a ratio outside LO..HI is a meter gone wrong, not an offset, and is not learnt.
   Until N seconds are learnt the target goes as it is. The way TrainerRoad (PowerMatch) and Zwift do it.            */
const TRN_MATCH={MIN:50,LO:0.8,HI:1.25,TAU:30,N:10};                                             // @source S601
/* pair: whose two meters these are; a new pair learns from nothing */
function trnMatchNew(pair){return{pair:pair||'',k:1,n:0,sec:-1}}
/* tw: the trainer's own watts, pw: the power meter's, of the same second */
function trnMatchAdd(M,tw,pw,sec){
  if(!M||sec===M.sec||!(tw>=TRN_MATCH.MIN&&pw>=TRN_MATCH.MIN))return M;
  const r=tw/pw; if(r<TRN_MATCH.LO||r>TRN_MATCH.HI)return M;
  M.sec=sec; M.n++; M.k+=(r-M.k)/Math.min(M.n,TRN_MATCH.TAU); return M;
}
/* the watts to ask of the trainer for w watts on the power meter */
const trnMatched=(M,w)=>w==null||!M||M.n<TRN_MATCH.N?w:Math.round(w*M.k);
/* From the readings: {tw, pw, pair} when the watts shown are a power meter's and the trainer tid tells its own now; else null. */
function trnMatchOf(L,tid,now,pick){
  const o=trnNow(L,now,pick), m=(L.w||{}).ftms; if(!tid||o.w==null||!o.by.w||o.by.w===tid)return null;
  if(!m||m.dev!==tid||now-m.at>TRN.FRESH*1000)return null;
  return{tw:m.v,pw:o.w,pair:tid+'|'+o.by.w};
}

/* What one device says now: {w, rpm, hr, kmh}, the fresh ones only. */
function trnOf(L,id,now){
  const o={}; Object.keys(TRN_ORDER).forEach(k=>Object.keys(L[k]||{}).forEach(s=>{const x=L[k][s];if(x.dev===id&&now-x.at<=TRN.FRESH*1000)o[k]=x.v})); return o;
}
/* The word for a device. link: 'on' linked, 'busy' linking, 'away', 'odd'; heard: it says something now; was: it was linked since the
   app opened; seek: it is being looked for. Linked is not enough to be 'on': only readings are. */
const trnStOf=(link,heard,was,seek)=>link==='odd'?'odd':link==='on'?heard?'on':'mute':!seek&&link!=='busy'?'away':was?'lost':'seek';

/* ---------- the ride, second by second ----------
   {id: when it began, dev, s: [[second of moving time, watts, rpm, pulse, km/h, step, metres so far, height, metres climbed]]}, −1
   for no reading, null for the last three. A second with nothing at all is not kept, so a lost sensor is a hole and not a zero.
   The metres and the climb come from the phone's GPS (domain/gps-live.js), which counts from nothing when the page is opened
   again: raw is what it said last and off what had been made before, so the way of a ride only grows. Never a position. */
let TRNREC=null;
const trnRecOf=r=>r&&r.c&&TRNREC&&TRNREC.id===(r.c.s0||r.t0)?TRNREC:null;
const trnLast=(s,c)=>{for(let i=s.length-1;i>=0;i--)if(s[i][c]!=null)return s[i][c];return null};
function trnRecAdd(r,ms,live,step){
  const id=r.c.s0||r.t0; if(!TRNREC||TRNREC.id!==id)TRNREC={v:1,id:id,dev:'',s:[]};
  const sec=Math.floor(ms/1000), l=TRNREC.s[TRNREC.s.length-1]; if(l&&l[0]>=sec)return false;
  if([live.w,live.rpm,live.hr,live.kmh,live.m].every(v=>v==null))return false;
  if(live.w!=null&&live.dev)TRNREC.dev=live.dev;
  const n=v=>v==null?-1:Math.round(v), R=TRNREC, one=v=>Math.round(v*10)/10, so=(k,c)=>{
    const v=live[k]; if(v==null)return null; R.raw=R.raw||{}; R.off=R.off||{};
    if(R.raw[k]==null||v<R.raw[k])R.off[k]=trnLast(R.s,c)||0;
    R.raw[k]=v; return one(R.off[k]+v);
  };
  TRNREC.s.push([sec,n(live.w),n(live.rpm),n(live.hr),live.kmh==null?-1:one(live.kmh),step==null?-1:step,so('m',6),live.alt==null?null:one(live.alt),so('up',8)]);
  return true;
}
/* What was kept before a reload, and what has come since, in one. */
function trnRecJoin(old){
  if(!old||!old.s||!old.s.length)return;
  if(!TRNREC||TRNREC.id!==old.id){if(!TRNREC)TRNREC=old;return}
  const last=old.s[old.s.length-1][0]; if(TRNREC.s.length&&TRNREC.s[0][0]<=old.s[0][0])return;
  const m=trnLast(old.s,6)||0, up=trnLast(old.s,8)||0, on=(v,b)=>v==null?null:Math.round((v+b)*10)/10, o=TRNREC.off;
  TRNREC={v:1,id:old.id,dev:TRNREC.dev||old.dev,raw:TRNREC.raw,off:o&&{m:(o.m||0)+m,up:(o.up||0)+up},
    s:old.s.concat(TRNREC.s.filter(x=>x[0]>last).map(x=>x.slice(0,6).concat([on(x[6],m),x[7]==null?null:x[7],on(x[8],up)])))};
}
/* The seconds as one leg of a file, the shape domain/import-rides.js counts every ride from; a lap is a step. */
/* own: the laps the person made, [[ms, metres]] (domain/gps-live.js): they are the laps of the record, before the steps of a plan. */
function trnLeg(rec,key,sec,own){
  const t0=rec.id/1000, laps=[], v=x=>x>=0?x:null; let was=null;
  const recs=rec.s.map(x=>({t:t0+x[0],pw:v(x[1]),cad:x[2]>0?x[2]:null,hr:x[3]>0?x[3]:null,km:x[6]!=null?x[6]/1000:null,alt:x[7]!=null?x[7]:null,v:v(x[4])}));
  rec.s.forEach(function(x){
    if(x[5]<0)return;
    if(!was||was.i!==x[5]){if(was)was.s=x[0]-was.from;was={i:x[5],from:x[0],w:[],h:[],c:[]};laps.push(was)}
    if(x[1]>=0)was.w.push(x[1]); if(x[3]>0)was.h.push(x[3]); if(x[2]>0)was.c.push(x[2]);
  });
  if(was)was.s=sec-was.from;
  const mean=a=>a.length?a.reduce((p,q)=>p+q,0)/a.length:0;
  if(own&&own.length){
    laps.length=0; let from=0, m=0;
    own.concat([[sec*1000,trnLast(rec.s,6)==null?-1:trnLast(rec.s,6)]]).forEach(function(l){
      const to=l[0]/1000, in_=rec.s.filter(x=>x[0]>=from&&x[0]<to), col=k=>in_.map(x=>x[k]).filter(v=>v>(k===1?-1:0));
      laps.push({i:laps.length,from:from,s:to-from,w:col(1),h:col(3),c:col(2),km:l[1]>=0&&m>=0?(l[1]-m)/1000:null}); from=to; m=l[1];
    });
  }
  const up=trnLast(rec.s,8);
  return{key:key,start:t0,timer:sec,recs:recs,up:up==null?undefined:up,laps:laps.length>1?laps.filter(l=>l.s>0).map(l=>({s:l.s,at:t0+l.from,pw:mean(l.w),hr:mean(l.h),cad:mean(l.c),km:l.km})):[]};
}
/* What domain/import-rides.js makes of them, as of a file: worked out once per second ridden, for it is asked again at every key
   typed into the finish. null: nothing recorded, or less than a minute. */
function trnSum(r,type,gtype){
  const rec=trnRecOf(r); if(!rec||!rec.s.length||!cardioSec(r))return null;
  const key=[gtype,cardioSec(r),rec.s.length,(r.c.laps||[]).length].join('|');
  if(!rec.sum||rec.sum.key!==key)rec.sum={key:key,x:rideRecord({dev:rec.dev},trnLeg(rec,gtype,cardioSec(r),swimIs(r)&&r.c.plan?null:r.c.laps),(d,ty)=>hrOn(d,loadSportKey(ty)).max).rec||null};
  return rec.sum.x;
}
/* What the seconds add to the record of a finished session. What the person typed stays. */
function trnInto(a,r,f){
  const x=trnSum(r,a.type,a.gtype); if(!x)return a;
  ['pw','np','best','cad','hrMax','zones','hrCov','laps','lapsN'].forEach(k=>{if(x[k]!=null)a[k]=x[k]});
  /* on snow the way and the climb are the lifts': the runs and the descent are what was done */
  if(snowIs(a)){SNOW_KEYS.forEach(k=>{if(x[k]!=null)a[k]=x[k]});if(a.prof&&r.t0-(r.c.s0||r.t0)>6e4)a.prof=Object.assign({},a.prof,{x:1})}
  else ['dist','elev'].forEach(k=>{if(!(f&&f[k]>0)&&x[k])a[k]=x[k]});
  if(!(f&&f.hr>0)&&x.hr)a.hr=x.hr; else if(f&&f.hr!==x.hr){delete a.zones;delete a.hrCov;if(a.hrMax<f.hr)delete a.hrMax}
  a.source='file'; a.ext=x.ext; a.dev=TRNREC.dev||'Bluetooth'; a.phone=1;             // one of the recorded ones from here on: its chart, its bests, the same ride of a watch
  return a;
}
/* The watch has this ride already: its record stays, and what it lacks is filled from the trainer and the sensors. */
function trnFillWatch(w,r){
  const rec=trnRecOf(r); if(!w||!rec||!rec.s.length)return false;
  const a=trnInto({type:w.type,gtype:w.gtype},r,null); if(a.source!=='file'||actExts(w).indexOf(a.ext)>=0)return false;
  Object.assign(w,actFill(w,a)); w.srcs=(w.srcs||[]).concat({ext:a.ext,app:a.dev}); return true;
}
const trnTrace=r=>{const rec=trnRecOf(r);return rec&&rec.s.length?rideTrace(trnLeg(rec,'',cardioSec(r))):null};
/* {hr, km} to stand in the fields of the finish: the mean pulse, when the strap was there nearly all the time, and the way the
   trainer or the wheel says was ridden. */
function trnMeans(r){
  const d=cardioDef(r.c.k), x=trnSum(r,d.type,d.g); if(!x)return{hr:0,km:0};
  return{hr:x.hrCov?0:x.hr||0,km:x.dist||Math.round(TRNREC.s.reduce((s,y)=>s+(y[4]>0?y[4]/3600:0),0)*100)/100,x:x};
}
