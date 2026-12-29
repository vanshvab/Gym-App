/* OVERHUMAN — the phone's GPS while a workout outdoors runs (Ivan, 28 Dec: «ті люди, які не мають якогось Garmin обладнання…
   відповідно бачити … швидкість»). It only listens and hands every fix to domain/gps-live.js, which keeps no place; the recorder
   of domain/trainer.js takes the metres and the climb from there, as it takes the readings of a sensor.

   On while such a workout runs and its person wants it, off at once when it ends. Behind a dark screen the system stops it, and
   the way made then is not counted. */
const GPSM={id:null,ride:0,st:'',G:null,batt:null,S:{since:null,go:0},trk:[]};
/* The one switch of the phone's GPS in a workout. Off: nothing asks for the position, reads it or speaks of it, and a workout
   outdoors has its time, laps and sensors, as indoors. It goes on together with the sentence of the privacy page. */
let GPS_OPEN=true;
const gpsCan=()=>GPS_OPEN&&typeof navigator!=='undefined'&&!!navigator.geolocation;
const gpsOut=k=>cardioDef(k).at[0]==='out';
const gpsWanted=()=>viewOf('ride.gps','1')!=='0';
function gpsOn(){const r=typeof smoRun==='function'?smoRun():null;return!!(r&&r.c&&!r.t1&&gpsOut(r.c.k)&&gpsWanted()&&gpsCan())}
/* '' off, 'wait' no fix yet or lost, 'on', 'denied' */
const gpsState=now=>!gpsOn()?'':GPSM.st==='denied'?'denied':GPSM.G&&(now||Date.now())-GPSM.G.at<=GPS.FRESH*1000&&GPSM.G.live?'on':'wait';
const gpsLive=now=>gpsOn()&&GPSM.G?gpsNow(GPSM.G,now||Date.now()):null;
function gpsFix(p){
  const r=smoRun(), c=p&&p.coords; if(!r||!GPSM.G||!c)return;
  const now=Date.now(), t=Math.abs(p.timestamp-now)<864e5?p.timestamp:now; GPSM.st='on';
  const used=gpsAdd(GPSM.G,{t:t,lat:c.latitude,lon:c.longitude,acc:c.accuracy,alt:c.altitude,altAcc:c.altitudeAccuracy,spd:c.speed},!!r.tp);
  if(used!==false)gpsTrackAdd(c.latitude,c.longitude);
  if(used!==false&&typeof liveFix==='function')liveFix({t:t,lat:c.latitude,lon:c.longitude},GPSM.G.m/1000,Math.round((now-r.t0)/1000));   // to the people picked, in memory only (data/live.js)
}
/* ---------- the way, for My map (Ivan, 29 Dec: keep where I walked and rode) ----------
   The fixes the distance believed, in memory only while the workout runs, reset at the start of each. Only while My map is
   on (exploring(), data/map-store.js) is anything of it written: at its end the line becomes a track of My map, on this phone only, like one from an imported file
   (trackPut). Nothing of it goes to the state, the account, the server, a friend or an AI. A page the system throws
   away keeps what it had in the map store (`trk-live`), and the next start of the same workout goes on with it.
   gpsTrack(): the line so far, for a map drawn during the workout. */
const GPS_TRK_MAX=40000;      // 11 hours at a fix a second: a day out, and a bound on memory, not a rule of the sport
const GPS_TRK_STEP=5;      // m: under the 30 m a fix must be sure to, so no street is skipped
const GPS_LIVE='trk-live';
const gpsTrack=()=>GPSM.trk.slice();
/* a fix within 5 m of the last one kept says nothing new; the line is kept whether or not My map is on, in memory only */
function gpsTrackAdd(lat,lon){
  const T=GPSM.trk, l=T[T.length-1]; if(T.length>=GPS_TRK_MAX)return;
  if(l&&locKm(l.lat,l.lon,lat,lon)*1000<GPS_TRK_STEP)return;
  T.push({lat:lat,lon:lon});
}
const gpsRideId=r=>r&&r.c?r.c.s0||r.t0:0;
function gpsTrackKeep(){
  const r=smoRun(); if(!GPSM.trk.length||!exploring()||!r||gpsRideId(r)!==GPSM.ride||typeof mapKvPut!=='function')return Promise.resolve();
  return mapKvPut(GPS_LIVE,{ride:GPSM.ride,who:photoOwner()||'',p:GPSM.trk.slice()}).catch(()=>{});
}
async function gpsTrackBack(){
  const r=smoRun(); if(!r||typeof mapKv!=='function')return;
  try{const x=await mapKv(GPS_LIVE);if(x&&x.ride===gpsRideId(smoRun())&&x.who===(photoOwner()||'')&&Array.isArray(x.p)){
    if(GPSM.ride!==x.ride){GPSM.ride=x.ride;GPSM.G=null;GPSM.trk=[]}GPSM.trk=x.p.concat(GPSM.trk).slice(0,GPS_TRK_MAX)}}catch(e){}
}
/* The workout is over (trnRecEnd, data/trainer.js): kept as a track when it was saved as a workout outdoors of a kind My map
   counts, with the id of the record it became, so deleting the workout takes the track with it (trackSweep). */
function gpsTrackEnd(r,rec,saved){
  const p=GPSM.ride===gpsRideId(r)?GPSM.trk:[], d=r&&r.c&&cardioDef(r.c.k), k=d&&RIDE_TRACK[d.type];
  GPSM.trk=[]; if(typeof mapKvDel==='function')mapKvDel(GPS_LIVE).catch(()=>{});
  if(!saved||!rec||!k||!gpsOut(r.c.k)||!exploring()||p.length<2)return;
  const packed=exploreKeep(p); if(!packed)return;
  trackPut({id:'file:'+Math.round(rec.id/1000),k:k,at:iso(new Date(rec.id)),p:packed}).catch(()=>{});
}
if(typeof addEventListener==='function'){
  addEventListener('load',function(){setTimeout(gpsTrackBack,300)});
  addEventListener('pagehide',gpsTrackKeep);
  if(typeof setInterval==='function')setInterval(function(){if(gpsOn())gpsTrackKeep()},30000);      // a page thrown away without pagehide loses half a minute at most
}
/* The phone's position is asked for here and nowhere else: the workout's own watch, and the wait for a fix before an outdoor
   start (ui/cardio.js cardioGpsWarm), which takes from it only when and how sure (test/location.test.js counts the callers). */
function gpsWatch(fix,err){return navigator.geolocation.watchPosition(fix,err,{enableHighAccuracy:true,maximumAge:0,timeout:30000})}
function gpsUnwatch(id){try{navigator.geolocation.clearWatch(id)}catch(e){}}
function gpsKeep(){
  const on=gpsOn();
  if(!on){if(GPSM.id!=null){gpsUnwatch(GPSM.id);GPSM.id=null;GPSM.G=null;GPSM.st=''}return}
  const r=smoRun(), ride=r.c.s0||r.t0; if(GPSM.ride!==ride){GPSM.trk=[]}if(GPSM.ride!==ride||!GPSM.G){GPSM.ride=ride;GPSM.G=gpsNew()}
  if(GPSM.id!=null)return;
  GPSM.st='wait';
  GPSM.id=gpsWatch(gpsFix,function(e){GPSM.st=e&&e.code===1?'denied':'wait'});
  if(navigator.getBattery)navigator.getBattery().then(function(b){const say=()=>{GPSM.batt=Math.round(b.level*100)};say();b.addEventListener('levelchange',say)}).catch(function(){});
}
if(typeof setInterval==='function'&&typeof document!=='undefined')setInterval(gpsKeep,1000);
