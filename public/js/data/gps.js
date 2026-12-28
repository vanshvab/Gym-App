/* OVERHUMAN — the phone's GPS while a workout outdoors runs (Ivan, 28 Dec: «ті люди, які не мають якогось Garmin обладнання…
   відповідно бачити … швидкість»). It only listens and hands every fix to domain/gps-live.js, which keeps no place; the recorder
   of domain/trainer.js takes the metres and the climb from there, as it takes the readings of a sensor.

   On while such a workout runs and its person wants it, off at once when it ends. Behind a dark screen the system stops it, and
   the way made then is not counted. */
const GPSM={id:null,ride:0,st:'',G:null,batt:null,S:{since:null,go:0}};
/* The one switch of the phone's GPS in a workout. Off: nothing asks for the position, reads it or speaks of it, and a workout
   outdoors has its time, laps and sensors, as indoors. It goes on together with the sentence of the privacy page. */
let GPS_OPEN=false;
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
  gpsAdd(GPSM.G,{t:t,lat:c.latitude,lon:c.longitude,acc:c.accuracy,alt:c.altitude,altAcc:c.altitudeAccuracy,spd:c.speed},!!r.tp);
}
function gpsKeep(){
  const on=gpsOn();
  if(!on){if(GPSM.id!=null){navigator.geolocation.clearWatch(GPSM.id);GPSM.id=null;GPSM.G=null;GPSM.st=''}return}
  const r=smoRun(), ride=r.c.s0||r.t0; if(GPSM.ride!==ride||!GPSM.G){GPSM.ride=ride;GPSM.G=gpsNew()}
  if(GPSM.id!=null)return;
  GPSM.st='wait';
  GPSM.id=navigator.geolocation.watchPosition(gpsFix,function(e){GPSM.st=e&&e.code===1?'denied':'wait'},{enableHighAccuracy:true,maximumAge:0,timeout:30000});
  if(navigator.getBattery)navigator.getBattery().then(function(b){const say=()=>{GPSM.batt=Math.round(b.level*100)};say();b.addEventListener('levelchange',say)}).catch(function(){});
}
if(typeof setInterval==='function'&&typeof document!=='undefined')setInterval(gpsKeep,1000);
