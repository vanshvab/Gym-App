/* OVERHUMAN — where you are, for the people you pick, while a workout runs (worker/live.js; the wording in
   data/strings/live.js, confirmed by the Fable check, 29 Dec).

   Off until Ivan's yes to the finished whole: LIVE_UI false means no row, no route and nothing sent. While a recorded run,
   ride, walk, hike or ski day runs with it on, every GPS fix is held in memory and sent in a batch about every 15 s. Nothing
   of it is written to the state, the storage or a log: what has not been sent when the page goes is lost. Hidden page (the
   web version with the screen off): the server is told, so the people watching read "screen off", not "lost signal".

   The hooks the recording screens call, each typeof-guarded there (agreed with their thread, 29 Dec):
     liveGo(k)          at Start (ui/cardio.js cardioBegin), k the cardio kind
     liveFix(p, km, s)  each fix the distance used (data/gps.js gpsFix), p {t, lat, lon}
     liveEnd(done)      Finish saved (true) or the workout thrown away (false) (ui/sport-modes.js) */
let LIVE_UI=false;              // let: the sweep may open it to measure the screens; nothing in the app writes it
const LIVE_SEND=15000;          // ms between batches: a viewer polls every 20 s (public/live.html)
const LIVE_BUF=500;             // places in one batch at most (worker/live.js takes 500)
/* The cardio kinds with a place outdoors, as the server names their sport; the others are never shown. */
const LIVE_KINDS={run:'run',trail:'run',ride:'ride',walk:'walk',hike:'hike',ski:'ski',snowboard:'ski'};
const LV={on:false,buf:[],last:0,km:0,s:0,sport:'',err:'',c:null,load:null};
const liveKind=k=>LIVE_KINDS[k]||'';
/* Turned on for the next workouts: a view choice of this phone (core/view.js); the people picked live on the server. */
const liveWant=()=>LIVE_UI&&viewOf('live.on','0')==='1'&&consentOk('live');
const liveSharing=()=>LV.on;

/* The addresses, their states and the people picked: read once a screen needs them, kept here while the app runs. */
function liveContacts(force){
  if(!LIVE_UI||!signedIn())return Promise.resolve(null);
  if(!force&&LV.c)return Promise.resolve(LV.c);
  if(!LV.load)LV.load=api('live/contacts').then(r=>{LV.c=r;return r}).catch(()=>null).finally(()=>{LV.load=null});
  return LV.load;
}
async function livePicks(to,mail){LV.c=await api('live/picks',{method:'POST',body:{to:to,mail:mail}});return LV.c}
async function liveMailAdd(email){LV.c=await api('live/contacts',{method:'POST',body:{email:email,lang:LANGUAGE()}});return LV.c}
async function liveMailDrop(id){LV.c=await api('live/contacts/drop',{method:'POST',body:{id:id}});return LV.c}
const livePicked=c=>c&&c.picks?c.picks.to.length+c.picks.mail.filter(i=>(c.contacts||[]).some(x=>x.id===i&&x.state==='ok')).length:0;

async function liveGo(k){
  const sp=liveKind(k); if(LV.on||!sp||!liveWant())return;
  const c=await liveContacts(); if(!livePicked(c))return;
  LV.on=true; LV.sport=sp; LV.buf=[]; LV.last=Date.now(); LV.err='';
  try{await api('live/start',{method:'POST',body:{sport:sp,lang:LANGUAGE()}})}
  catch(e){LV.on=false;LV.err=e.code||'x'}
}
function liveFix(p,km,s){
  if(!LV.on||!p)return;
  LV.buf.push({t:p.t,lat:p.lat,lon:p.lon}); if(LV.buf.length>LIVE_BUF)LV.buf.shift();
  if(isFinite(km))LV.km=km; if(isFinite(s))LV.s=s;
  if(Date.now()-LV.last>=LIVE_SEND)liveFlush(false);
}
async function liveFlush(off){
  if(!LV.on)return; const pts=LV.buf.splice(0,LIVE_BUF); LV.last=Date.now();
  try{await api('live/at',{method:'POST',body:Object.assign({pts:pts,km:LV.km,s:LV.s},off?{off:true}:{})})}
  catch(e){LV.buf=pts.concat(LV.buf).slice(-LIVE_BUF)}       // offline: the next batch takes them, in memory only
}
async function liveEnd(done){
  if(!LV.on)return; await liveFlush(false); LV.on=false; LV.buf=[];
  let tz=''; try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
  try{await api('live/stop',{method:'POST',body:{done:!!done,lang:LANGUAGE(),tz:tz}})}catch(e){}
}
