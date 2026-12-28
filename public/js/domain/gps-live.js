/* OVERHUMAN — the phone's own GPS as one more source of readings, laps, and the pause that comes by itself at a stop (Ivan,
   28 Dec: «ті люди, які не мають якогось Garmin обладнання… щоб вони могли запускати і бачити все, що можна бачити на Garmin
   комп'ютері»).

   Fixes go in as the phone gives them, {t: ms, lat, lon, acc: m, alt, altAcc, spd: m/s or null}, and out come live readings
   like a sensor's, {kmh, m: metres so far, alt, up and down: metres climbed and descended, grade: %, acc, set: sunset, gap:
   seconds without GPS}.

   Where the person was is never kept: G holds the last few seconds in memory to measure from, and neither the state, nor the
   seconds of the ride, nor anything that leaves the phone has a position in it (test/gps-live.test.js).

   A ride with a plan and one without are the same session (domain/cardio.js); its laps are kept with it.

   Pure: no DOM, no geolocation. */

/* ACC: a fix less certain than this many metres is not used. STILL: nearer than this to the last counted point is standing, for
   a phone on a bench drifts. TOP: faster than this many m/s is a jump of the signal. WIN: seconds the speed is measured over when
   the phone does not give it. FRESH: seconds a fix stands for. GAP: after a longer silence (the site asleep behind a dark screen)
   the way between is not known and not counted. UP: metres the height must change by to be a climb. RUN: metres the slope is
   measured over. STOP: km/h under which a sport stands; WAIT: for so many seconds. */
const GPS={ACC:30,STILL:3,TOP:36,WIN:6,FRESH:5,GAP:30,UP:10,RUN:100,WAIT:3,STOP:{bike:3,run:2,other:1}};      // @source S492
function gpsNew(){return{m:0,up:0,down:0,gap:0,at:-1,odd:0,p:null,win:[],ref:null,slope:[],live:null}}
/* paused: the way made while the clock stands is not counted. False: the fix was not used. */
function gpsAdd(G,f,paused){
  if(!f||!isFinite(f.t)||f.lat==null||f.lon==null||!isFinite(f.lat)||!isFinite(f.lon)||!(f.acc<=GPS.ACC)||f.t<=G.at)return false;
  const w=G.win, l=w[w.length-1], dt=l?(f.t-l.t)/1000:0;
  if(dt>GPS.GAP){if(!paused)G.gap+=dt;G.p=null;G.ref=null;w.length=0;G.slope.length=0}
  else if(l&&trackStep(l,f)/dt>GPS.TOP){if(++G.odd<3)return false;G.p=null;w.length=0}      // three in a row: the signal is back, elsewhere
  G.odd=0; G.at=f.t; w.push({t:f.t,lat:f.lat,lon:f.lon}); while(w.length>2&&f.t-w[1].t>=GPS.WIN*1000)w.shift();
  const still=Math.max(GPS.STILL,f.acc/4), d=G.p?trackStep(G.p,f):0;
  if(!G.p||paused||d>=still){if(G.p&&!paused)G.m+=d;G.p={lat:f.lat,lon:f.lon}}
  const way=trackStep(w[0],f), s=(f.t-w[0].t)/1000, v=f.spd!=null&&f.spd>=0?f.spd:s>0?(way<still?0:way/s):null;
  const alt=f.alt!=null&&isFinite(f.alt)&&!(f.altAcc>GPS.ACC)?f.alt:null, h=G.slope;
  if(alt!=null&&(G.ref==null||paused))G.ref=alt;
  if(alt!=null&&Math.abs(alt-G.ref)>=GPS.UP){if(alt>G.ref)G.up+=alt-G.ref;else G.down+=G.ref-alt;G.ref=alt}
  if(alt!=null&&!paused){h.push([G.m,alt]);while(h.length>2&&G.m-h[1][0]>=GPS.RUN)h.shift()}
  const run=h.length?G.m-h[0][0]:0, any=G.ref!=null;
  G.live={kmh:v==null?null:v*3.6,m:G.m,alt:alt,up:any?G.up:null,down:any?G.down:null,grade:alt!=null&&run>=GPS.RUN?(alt-h[0][1])/run*100:null,
    acc:f.acc,set:gpsSunset(f.t,f.lat,f.lon),gap:G.gap};
  return true;
}
/* The readings now. What was measured so far stays when the signal is lost; what is only true now does not. */
function gpsNow(G,now){
  const l=G&&G.live; if(!l)return null;
  return now-G.at<=GPS.FRESH*1000?l:Object.assign({},l,{kmh:null,alt:null,grade:null,acc:null});
}
const GPS_KEYS=['kmh','m','alt','up','down','grade','acc','set','gap'];
/* One set of readings: what a sensor says goes first, for a wheel knows its speed better than the sky. */
function gpsJoin(live,g){
  const o=Object.assign({w:null,rpm:null,hr:null},live); GPS_KEYS.forEach(k=>{if(o[k]==null)o[k]=g&&g[k]!=null?g[k]:null}); return o;
}
/* When the sun sets that day at this place, in ms; null where it does not. The low-accuracy formulas of the Astronomical
   Almanac, good to a couple of minutes; −0.833° is the edge of the sun with the bend of the air. */
function gpsSunset(t,lat,lon){
  const r=Math.PI/180, J=Math.floor(t/864e5+lon/360), n=J+.5-lon/360-10957.5, g=(357.529+.98560028*n)*r, q=280.459+.98564736*n,      // @source S492
    L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*r, e=23.439*r, dec=Math.asin(Math.sin(e)*Math.sin(L)), ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L))/r;
  const eq=((q-ra+180)%360+360)%360-180, c=(Math.sin(-.833*r)-Math.sin(lat*r)*Math.sin(dec))/(Math.cos(lat*r)*Math.cos(dec)); if(!(Math.abs(c)<=1))return null;
  return Math.round((J+.5-lon/360)*864e5+(Math.acos(c)/r-eq)*240000);
}

/* ---------- the pause at a stop ---------- */
/* S: {since, go} in memory. 'pause' once it has stood for WAIT seconds, 'go' when it moves again, '' nothing to do. Only a
   pause that came by itself ends by itself: Pause tapped by hand is the person's word. */
function gpsAuto(S,r,kmh,now){
  if(!r||!r.c||r.t1||kmh==null||cardioDef(r.c.k).mode==='snow'){      // a lift and its queue are part of a day on snow
    S.since=null;S.go=0;return''}
  const stands=kmh<(GPS.STOP[cardioDef(r.c.k).mode]||GPS.STOP.other);
  if(r.tp){S.since=null;if(!r.c.auto)return'';S.go=stands?0:(S.go||0)+1;if(S.go<2)return'';S.go=0;return'go'}
  S.go=0; if(!stands){S.since=null;return''}
  if(S.since==null)S.since=now;
  return now-S.since>=GPS.WAIT*1000?'pause':'';
}
/* The clock stops at the moment the person did, not when it was noticed. */
function gpsAutoPause(since){const r=smoRun();if(!r||!r.c||r.t1||r.tp)return false;r.c.auto=1;r.tp=Math.max(since,r.t0);return cardioWrite(r)}

/* ---------- laps ---------- */
/* A lap is the moment it ended: [ms of the session's own time, metres then, −1 when no distance is known]. A hundred are kept: the
   session travels as one string. */
const LAP_MAX=100;      // @source S492
function lapAdd(now,m){
  const r=smoRun(); if(!r||!r.c||r.t1)return false;
  const l=r.c.laps||[], ms=Math.round(plrMs(r,now)); if(l.length>=LAP_MAX||ms-(l.length?l[l.length-1][0]:0)<1000)return false;
  r.c.laps=l.concat([[ms,m!=null&&m>=0?Math.round(m):-1]]); return cardioWrite(r);
}
/* Laps every so many km by themselves: the metres of the mark that has been passed, to end the lap at; 0 none. */
function lapDue(r,m,km){
  if(!(km>0)||m==null||!r||!r.c||r.t1||r.tp)return 0;
  const l=r.c.laps||[], from=l.length?l[l.length-1][1]:0; return from>=0&&m-from>=km*1000?from+km*1000:0;
}
/* [{at: the second it began, sec, m: its metres or null}], the one that goes on last. */
function lapList(r,now,m){
  const out=[]; let t=0, d=0;
  (r.c.laps||[]).concat([[plrMs(r,now),m==null?-1:m]]).forEach(x=>{out.push({at:t/1000,sec:(x[0]-t)/1000,m:x[1]>=0&&d>=0?x[1]-d:null});t=x[0];d=x[1]});
  return out;
}
const lapText=l=>l.map(x=>x[0].toString(36)+(x[1]>=0?'-'+x[1].toString(36):'')).join('.');
function lapRead(s){
  const l=String(s||'').split('.').map(x=>{const m=/^([0-9a-z]{1,8})(?:-([0-9a-z]{1,6}))?$/.exec(x);return m?[parseInt(m[1],36),m[2]?parseInt(m[2],36):-1]:null});
  return l.every((x,i)=>x&&(!i||x[0]>l[i-1][0]))?l.slice(0,LAP_MAX):null;
}
