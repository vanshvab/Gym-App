/* OVERHUMAN — the figures on the screen of a running workout: which there are, what each is worth now, and which of them the
   person put on the screen (Ivan, 28 Dec: «не видно ні пульсу, нічого… немає кастомізації, як можна налаштувати цей екран»,
   «все, що існує, все треба додати»).

   Nothing is measured or kept here. The readings are read as they are, the sensors' (domain/trainer.js) and the phone's
   (domain/gps-live.js) in one:
     live   {w, rpm, hr, kmh, m, alt, up, down, grade, acc, set, gap, batt}: now, null where nothing fresh is known
     rows   [[second of moving time, watts, rpm, pulse, km/h, step, metres so far, height, metres climbed]], −1 for no reading and
            null in the last three; a second with nothing is not there
   A figure that has no reading is null, never 0, never its last number and never worked out from something else.

   What a phone or a standard sensor cannot give is not in the list: no lactate, no temperature, no left and right leg.

   Pure: no DOM. */

/* TOL: a target narrower than this many per cent either side of its middle is judged as if it were that wide: nobody holds one
   watt. NOW: a speed is the mean of so many seconds. RATE: seconds the climb per hour is measured over. DIM: seconds without a touch
   before the screen dims. */
const PLF={TOL:5,NOW:3,RATE:60,DIM:15};                               // @source S491

/* ---------- the list ---------- */
/* id, g: its group. from: the reading it needs ('' none, 'plan' a workout with steps, 'lap' a lap that ended). how: now, a
   number of seconds, or over the step, this lap, the lap before (prev), the whole (all); top: the highest of the whole, topLap
   of the lap. as: what it is said in. */
const PLF_HOW={'':'now',3:3,5:5,10:10,30:30,Avg:'all',Max:'top',Step:'step',Lap:'lap',Prev:'prev',LapMax:'topLap'};      // @source S491
const plfMake=(id,g,from,as,hows)=>hows.map(h=>({id:id+h,g:h==='Step'?'step':g,from:from,how:h===''&&from==='kmh'?PLF.NOW:PLF_HOW[h],as:as}));
const PLF_LIST=[].concat(                                             // @source S491
  plfMake('spd','speed','kmh','kmh',['',10,'Avg','Max','Step','Lap','Prev','LapMax']),
  plfMake('pace','pace','kmh','pace',['',10,'Avg','Max','Step','Lap','Prev']),
  plfMake('hr','hr','hr','bpm',['','Avg','Max','Step','Lap','Prev','LapMax']),
  plfMake('w','power','w','w',['',3,5,10,30,'Avg','Max','Step','Lap','Prev','LapMax']),
  plfMake('rpm','cad','rpm','rpm',['','Avg','Max','Step','Lap','Prev']),
  [['hrZone','hr','hr','zone','now'],['hrZoneT','hr','hr','time'],['hrPct','hr','hr','pctMax','now'],['hrRes','hr','hr','pctRes','now'],['hrThr','effort','hr','pctThr','now'],
   ['wZone','power','w','zone',3],['wZoneT','power','w','time'],['wThr','effort','w','pctThr',3],['wKg','power','w','wkg',3],['wKgLap','power','w','wkg','lap'],
   ['wEven','power','w','w'],['kj','power','w','kj'],['kjLap','power','w','kj'],
   ['dist','dist','kmh','km'],['distStep','step','kmh','km'],['distLap','dist','kmh','km'],['distPrev','dist','lap','km'],['distLeft','step','kmh','km'],
   ['tAll','time','','time'],['tFull','time','','time'],['tStop','time','','time'],['clock','time','','clock'],['sunset','time','set','clock'],['tSun','time','set','time'],
   ['tLeft','time','plan','time'],['tEnd','time','plan','clock'],['tStep','step','plan','time'],['next','step','plan','next'],
   ['lapN','lap','','n'],['lapT','lap','','time'],['lapPrevT','lap','lap','time'],['lapAvgT','lap','lap','time'],['lapBest','lap','lap','time'],
   ['alt','climb','alt','m'],['altMax','climb','alt','m'],['altMin','climb','alt','m'],['up','climb','up','m'],['upLap','climb','up','m'],['down','climb','down','m'],
   ['runN','snow','snow','n'],['runDown','snow','snow','m'],['runT','snow','snow','time'],
   ['grade','climb','grade','pct'],['upRate','climb','alt','mh'],
   ['batt','phone','batt','pct'],['gpsAcc','phone','acc','m'],['gpsGap','phone','gap','time']
  ].map(x=>({id:x[0],g:x[1],from:x[2],as:x[3],how:x[4]})));
const PLF_BY={}; PLF_LIST.forEach(f=>{PLF_BY[f.id]=f});
const plfDef=id=>Object.prototype.hasOwnProperty.call(PLF_BY,id)?PLF_BY[id]:null;
const PLF_COL={w:1,rpm:2,hr:3,kmh:4,m:6,alt:7,up:8};      // @source S491

/* ---------- what a figure is worth now ---------- */
/* The session as the figures read it. o: plrNow of a workout with steps, or null for a free ride. */
function plfSrc(r,o,live,rows,now){
  /* The phone's counter begins from nothing after a reload and the recorder goes on: the one further on is the ride's. */
  const L=Object.assign({},live), end=(rows||[])[(rows||[]).length-1]||[]; ['m','up'].forEach(k=>{const x=end[PLF_COL[k]];if(x!=null&&!(L[k]>=x))L[k]=x});
  const sec=plrMs(r,now)/1000, lap=lapList(r,now,L.m);
  return{k:r.c.k,snow:cardioDef(r.c.k).mode==='snow'?snowLive(rows):null,sport:cardioDef(r.c.k).mode,date:o?o.x.date:today(),o:o,live:L,rows:rows||[],sec:sec,from:o?sec-o.pos.sec:0,now:now||Date.now(),s0:r.c.s0||r.t0,laps:lap};
}
/* The readings of a column from one second to another. Legs that stand still are a reading of the power (0 W is part of its average)
   and not of the cadence, as bike computers count; a pulse is never 0. */
function plfCol(rows,from,a,b){
  const c=PLF_COL[from], low=from==='rpm'||from==='hr'?1:0, out=[]; a=Math.ceil((a||0)-1e-6);
  for(let i=rows.length-1;i>=0&&rows[i][0]>=a;i--){const v=rows[i][c];if((b==null||rows[i][0]<b)&&v!=null&&(from==='alt'||v>=low))out.push(v)}
  return out;                                                          // the newest first
}
const plfMean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null, plfTop=a=>a.length?a.reduce((x,y)=>Math.max(x,y)):null;
/* The seconds a window covers: [from, to), null when there is no such window. */
function plfSpan(how,s){
  const n=s.laps.length;
  if(how==='step')return s.o&&!s.o.pos.end?[s.from,null]:null;
  if(how==='lap'||how==='topLap')return[s.laps[n-1].at,null];
  if(how==='prev')return n>1?[s.laps[n-2].at,s.laps[n-1].at]:null;
  return[0,null];
}
/* A reading over a window. The step's seconds are counted from when it began, not by its number: gone back to, it starts afresh. */
function plfRaw(from,how,s){
  const l=s.live[from];
  if(how==='now')return l==null?null:l;
  if(typeof how==='number'){if(l==null)return null;const m=plfMean(plfCol(s.rows,from,Math.floor(s.sec)-how+1));return m==null?l:m}      // lost: nothing, not its last seconds
  const w=plfSpan(how,s); if(!w)return null;
  const a=plfCol(s.rows,from,w[0],w[1]); return how==='top'||how==='topLap'?plfTop(a):plfMean(a);
}
/* Metres made in a window: by the counter of the phone where it runs, else the speed second by second; null with neither. */
function plfWay(s,a,b){
  const at=x=>{for(let i=s.rows.length-1;i>=0;i--)if(s.rows[i][0]<x&&s.rows[i][PLF_COL.m]!=null)return s.rows[i][PLF_COL.m];return 0};
  const end=b==null?s.live.m:at(b); if(end!=null&&(b==null||end>0))return Math.max(0,end-(a>0?at(Math.ceil(a-1e-6)):0));
  const v=plfCol(s.rows,'kmh',a,b); return v.length?v.reduce((x,y)=>x+y,0)/3.6:null;
}
/* Seconds in each of the five zones, null with nothing to count them by: of the pulse the same zones the finished session is saved
   with, of the power the ones of a workout's steps. */
function plfZones(s,from){
  const p=from==='w', m=p?thrAt('power','bike',s.date):hrOn(s.date).max, z=[0,0,0,0,0]; if(!(m>0))return null;
  plfCol(s.rows,from||'hr',0).forEach(v=>{z[(p?zoneOf('power',v/m):bleZoneMax(v,m))-1]++}); return z;
}
/* {v: the number, as: its unit, z: the zone, at: 'in' | 'above' | 'below' the target of the step, '' with nothing to judge by, min:
   at least so much}. pace: seconds per km, per 100 m in the water. next: the step itself. */
function plfVal(id,s){
  const f=plfDef(id), r={v:null,as:f?f.as:'',z:0,at:''}; if(!f)return r;
  const L=s.live, n=s.laps.length, done=s.laps.slice(0,n-1), o=s.o, hr=()=>hrOn(s.date), ftp=()=>thrAt('power','bike',s.date), own={
    tAll:()=>s.sec, tFull:()=>(s.now-s.s0)/1000, tStop:()=>Math.max(0,(s.now-s.s0)/1000-s.sec), clock:()=>s.now, sunset:()=>L.set, tSun:()=>L.set>s.now?(L.set-s.now)/1000:null,
    tStep:()=>o?o.pos.sec:null, next:()=>o&&(o.flat[o.pos.i+1]||{}).s||null,
    tLeft:()=>{if(!o||o.left.open&&!(o.left.sec>0))return null;r.min=o.left.open;return o.left.sec},
    tEnd:()=>{if(!o||o.pos.end||o.left.open&&!(o.left.sec>0))return null;r.min=o.left.open;return s.now+o.left.sec*1000},
    lapN:()=>n, lapT:()=>s.laps[n-1].sec, lapPrevT:()=>n>1?done[n-2].sec:null, lapAvgT:()=>plfMean(done.map(x=>x.sec)), lapBest:()=>done.length?Math.min(...done.map(x=>x.sec)):null,
    dist:()=>plfWay(s,0,null), distStep:()=>o&&!o.pos.end?plfWay(s,s.from,null):null, distLap:()=>s.laps[n-1].m!=null?s.laps[n-1].m:plfWay(s,s.laps[n-1].at,null), distPrev:()=>n>1?done[n-2].m!=null?done[n-2].m:plfWay(s,done[n-2].at,s.laps[n-1].at):null,
    distLeft:()=>{const d=o&&!o.pos.end&&o.flat[o.pos.i].s.dur, w=d&&d.t==='dist'?plfWay(s,s.from,null):null;return w==null?null:Math.max(0,d.v-w)},
    alt:()=>L.alt, altMax:()=>plfTop(plfCol(s.rows,'alt',0)), altMin:()=>{const a=plfCol(s.rows,'alt',0);return a.length?a.reduce((x,y)=>Math.min(x,y)):null},
    up:()=>L.up, down:()=>s.snow?s.snow.down:L.down,      // on snow the sum of the runs, so that it never disagrees with them
     grade:()=>L.grade, upLap:()=>{if(L.up==null)return null;const a=s.laps[n-1].at,b=a>0?plfCol(s.rows,'up',0,Math.ceil(a))[0]:0;return Math.max(0,L.up-(b||0))},
    upRate:()=>{const a=plfCol(s.rows,'alt',s.sec-PLF.RATE);return L.alt==null||a.length<PLF.RATE?null:Math.max(0,(a[0]-a[a.length-1])/(a.length-1)*3600)},
    hrZoneT:()=>{const z=L.hr!=null&&plfZones(s);return z?z[bleZoneMax(L.hr,hr().max)-1]:null}, wZoneT:()=>{const z=L.w!=null&&plfZones(s,'w');return z?z[zoneOf('power',plfRaw('w',3,s)/ftp())-1]:null},
    wEven:()=>bleNp(plfCol(s.rows,'w',0)), kj:()=>{const a=plfCol(s.rows,'w',0);return a.length?a.reduce((x,y)=>x+y,0)/1000:null}, kjLap:()=>{const a=plfCol(s.rows,'w',s.laps[n-1].at);return a.length?a.reduce((x,y)=>x+y,0)/1000:null},
    /* the run that goes on, or the last one; before the first there is none yet */
    runN:()=>s.snow?s.snow.runs.length:null, runDown:()=>s.snow?(s.snow.runs[s.snow.runs.length-1]||{down:0}).down:null, runT:()=>s.snow?(s.snow.runs[s.snow.runs.length-1]||{s:0}).s:null,
    batt:()=>L.batt, gpsAcc:()=>L.acc, gpsGap:()=>L.gap
  }[id];
  if(own){const v=own();r.v=v==null?null:v;if(r.v!=null&&f.as==='km')r.v/=1000;return r}
  const x=plfRaw(f.from,f.how,s); if(x==null)return r; r.v=x;
  const part=(v,m)=>m>0?v/m*100:null, h=f.from==='hr'?hr():null;
  if(f.as==='pace')r.v=x>0?(s.sport==='swim'?360:3600)/x:null;
  if(f.as==='pctMax')r.v=part(x,h.max);
  if(f.as==='pctRes')r.v=h.max>h.rest?Math.max(0,part(x-h.rest,h.max-h.rest)):null;
  if(f.as==='pctThr')r.v=part(x,h?h.thr:ftp());
  if(f.as==='wkg'){const kg=bwOn(s.date);r.v=kg>0?x/kg:null}
  if(id==='hr'||id==='hrZone')r.z=h.max>0?bleZoneMax(x,h.max):0;
  if(id==='w'||id==='w3'||id==='wZone')r.z=ftp()>0?zoneOf('power',x/ftp()):0;
  if(f.as==='zone')r.v=r.z||null;
  r.at=r.v==null||['all','top','prev','topLap','lap'].indexOf(f.how)>=0?'':plfJudge(f,x,s);
  return r;
}
/* Where a reading stands against the target of the step now. A faster pace is above. */
function plfJudge(f,x,s){
  const o=s.o, st=o&&!o.pos.end&&o.flat[o.pos.i].s; if(!st)return'';
  let lo=null, hi=null;
  if(f.from==='rpm'){if(!st.cad)return'';lo=st.cad.lo;hi=st.cad.hi}
  else{
    const g=st.tgt, m=g&&({power:'w',hr:'hr',pace:'kmh',css:'kmh'})[g.m]; if(!g||m!==f.from)return'';
    let t=plrTgt(g,o.load); if(g.ramp&&o.pos.left!=null){const e=stwEnds(t),p=e[0]+(e[1]-e[0])*o.pos.sec/st.dur.v;t=Object.assign({},t,{lo:p,hi:p})}
    const a=stwAbs(t,o.x.sport,o.x.date); if(!a)return''; const u=a.unit==='m/s'?3.6:1;
    lo=stwOpenLo(g)?0:a.lo*u; hi=stwOpenHi(g)?Infinity:a.hi*u;
  }
  if(lo>0&&hi<Infinity){const mid=(lo+hi)/2;lo=Math.min(lo,mid*(1-PLF.TOL/100));hi=Math.max(hi,mid*(1+PLF.TOL/100))}
  return x<lo-1e-9?'below':x>hi+1e-9?'above':'in';
}
/* ---------- what is on the screen ---------- */
/* Ten for each sport, the most a page holds; a smaller page shows the first ones. */
const PLF_DEF={bike:['w3','hr','rpm','wStep','spd','dist','wAvg','tAll','up','clock'],run:['pace','hr','dist','rpm','paceStep','paceLap','tAll','hrAvg','up','clock'],
  swim:['dist','pace','tAll','tLeft','hr','lapN','lapT','paceAvg','clock','tStep'],walk:['hr','dist','up','tAll','pace','hrAvg','alt','grade','clock','sunset'],
  snow:['spd','runDown','spdMax','down','tFull','runN','runT','hr','alt','clock'],
  other:['hr','tAll','tLeft','hrStep','hrAvg','clock','rpm','w3','hrZoneT','tStep']};
/* Ready pages to begin from. */
const PLF_SETS={simple:['spd','dist','tAll'],speed:['spd','spdAvg','spdMax','spdLap','dist','tAll'],hills:['grade','up','alt','hr','w3','upRate'],
  steps:['w3','hr','rpm','wStep','tStep','next'],full:['spd','dist','tAll','hr','w3','rpm','grade','up','spdAvg','clock'],
  snow:['spd','runDown','spdMax','down','tFull'],snowAll:['spd','runDown','spdMax','down','tFull','runN','runT','hr','alt','clock'],
  /* each kind's own two or three, the way a Garmin offers its data screens (Ivan, 29 Dec: «2-3 пресета … для Вело … для тренажера … для
     бігу»): on the road the way and the speed; on a trainer the watts; running the pace */
  city:['spd','dist','tAll','hr'],train:['spd','hr','w3','rpm','spdAvg','tAll'],
  trainer:['w3','hr','rpm','tAll'],pulse:['hr','hrZone','w3','tAll'],
  easy:['pace','dist','tAll','hr'],tempo:['pace','paceLap','hr','dist','paceAvg','tAll'],long:['dist','tAll','paceAvg','hr','up','clock'],
  /* swimming the same way (Ivan, 29 Dec: «за таким же принципом всі інші екрани плавання…»): the laps tapped and the pace of each 100 m;
     the step's time left for a set; the whole way and the mean pace for a long swim */
  swimLaps:['dist','lapN','lapT','pace','tAll'],swimInt:['tStep','tLeft','pace','lapN','hr','tAll'],swimLong:['dist','tAll','paceAvg','hr','pace','clock']};
/* The ones offered first for a layout's own kind; the rest follow. */
const PLF_OWN={ride:['city','train','hills'],bike:['trainer','steps','pulse'],run:['easy','tempo','long'],swim:['swimLaps','swimInt','swimLong']};
const PLF_MAX=10;      // @source S491
const plfSport=k=>{const m=cardioDef(k).mode;return PLF_DEF[m]?m:m==='hike'?'walk':'other'};
/* On the road the speed and the way lead, whatever sensors there are: a free ride outside has no step to average. */
const plfReady=k=>k==='ride'?['spd','dist','hr','w3','tAll','up','rpm','spdAvg','grade','clock']:PLF_DEF[plfSport(k)];
const plfKey=(k,page)=>(k==='ride'?'ride':plfSport(k))+(page&&page!=='main'?'.'+page:'');
/* Kept as one value for a sport and a page, «4:w3,hr,rpm»; '' is the ready one again. A figure of a newer version, or one named
   twice, gives its place to a ready one. */
function plfLayout(k,page){
  const m=/^(\d+):([\w,]*)$/.exec(String(((ST.settings||{}).tiles||{})[plfKey(k,page)]||'')), n=m?+m[1]:0, ids=[], big=page==='big';
  (m?m[2].split(','):[]).concat(plfReady(k)).forEach(id=>{if(ids.length<PLF_MAX&&plfDef(id)&&ids.indexOf(id)<0)ids.push(id)});
  return{n:n>=1&&n<=PLF_MAX?n:big?2:plfSport(k)==='snow'?5:4,ids:ids,own:!!m};
}
function plfKeep(key,v){
  const s=ST.settings; if(!s.tiles||typeof s.tiles!=='object'||Array.isArray(s.tiles))s.tiles={};
  s.tiles[key]=v; save(); return true;
}
const plfSave=(k,page,l)=>plfKeep(plfKey(k,page),l.n+':'+l.ids.join(','));
const plfReset=(k,page)=>plfKeep(plfKey(k,page),'');
function plfSize(k,page,n){const l=plfLayout(k,page);if(!(n>=1&&n<=PLF_MAX&&n===Math.floor(n)))return false;l.n=n;return plfSave(k,page,l)}
function plfUse(k,page,set){const l=PLF_SETS[set];return l?plfSave(k,page,{n:l.length,ids:l}):false}
/* This figure on this place; one that stands elsewhere changes places with it. */
function plfPut(k,page,i,id){
  const l=plfLayout(k,page), was=l.ids.indexOf(id); if(!plfDef(id)||!(i>=0&&i<l.ids.length)||was===i)return false;
  if(was>=0)l.ids[was]=l.ids[i]; l.ids[i]=id; return plfSave(k,page,l);
}
/* Dragged from one place to another: the ones between move over. */
function plfMove(k,page,from,to){
  const l=plfLayout(k,page); if(from===to||!(l.ids[from]&&l.ids[to]))return false;
  l.ids.splice(to,0,l.ids.splice(from,1)[0]); return plfSave(k,page,l);
}
/* The figures marked as favourites, first in the list. */
const plfFavs=()=>String(((ST.settings||{}).tiles||{}).fav||'').split(',').filter(plfDef);
function plfFav(id){if(!plfDef(id))return false;const l=plfFavs(),i=l.indexOf(id);if(i<0)l.push(id);else l.splice(i,1);return plfKeep('fav',l.join(','))}
/* 'on' a reading now, 'lost' there was one in this session, '' none. */
function plfHas(from,s){
  if(!from)return'on'; if(from==='snow'||from==='down'&&s.snow)return s.snow?'on':'';      // the runs so far stand when the signal goes, as on a lift
  if(from==='plan')return s.o?'on':''; if(from==='lap')return s.laps.length>1?'on':'';
  if(s.live[from]!=null)return'on'; const c=PLF_COL[from==='grade'?'alt':from]; return c&&s.rows.some(x=>x[c]!=null&&(from==='alt'||from==='grade'||x[c]>=0))?'lost':'';
}
const plfHasOf=(id,s)=>{const f=plfDef(id);return s.snow&&f.from==='kmh'&&f.how==='top'?'on':plfHas(f.from,s)};      // the top speed of a day on snow stands too
/* Whether a figure can say something in this session: its reading is there and what it is worked out by is known. */
const plfSays=(id,s)=>{const f=plfDef(id);return id==='distLeft'||f.as==='pctThr'||f.as==='wkg'||f.as==='pctMax'||f.as==='pctRes'||f.as==='zone'?plfVal(id,s).v!=null:true};
/* The tiles to draw, in their places: {id, st: 'on' | 'lost' (say so, never the last number) | 'ask'}. Never an empty figure: one with
   no reading asks to connect it (one tile of the screen, the pulse first, and only where a device can be connected: can), and the
   other places go to what is known of the time and the steps. */
const PLF_KNOWN=['tAll','tLeft','next','clock','lapT','tStep','lapN'], PLF_SENS=['hr','w','rpm','kmh'];
function plfTiles(k,page,s,can){
  const l=plfLayout(k,page), ids=l.ids.slice(0,l.n), has=ids.map(id=>{const h=plfHasOf(id,s);return h==='on'&&!plfSays(id,s)?'none':h}), from=i=>plfDef(ids[i]).from;
  let ask=-1; if(can)ids.forEach((id,i)=>{if(!has[i]&&PLF_SENS.indexOf(from(i))>=0&&(ask<0||from(i)==='hr'&&from(ask)!=='hr'))ask=i});
  /* A figure put in for one that cannot be shown says something that is not on the screen yet: the lap once there is a second one;
     beside the steps of a plan neither the time since the start, nor what is left, nor what is next. */
  const twice=(s.o?['tAll','tLeft','next','tStep']:[]).concat(s.laps.length>1?[]:['lapT','lapN']);
  const spare=PLF_KNOWN.filter(id=>ids.indexOf(id)<0&&twice.indexOf(id)<0&&plfHas(plfDef(id).from,s));
  const out=ids.map((id,i)=>has[i]==='on'||has[i]==='lost'?{id:id,st:has[i]}:i===ask?{id:id,st:'ask'}:spare.length?{id:spare.shift(),st:'on'}:null).filter(Boolean);
  const at=out.findIndex(x=>x.id==='tAll'); if(!s.o&&at>0&&!has.some(h=>h==='lost')&&has[0]!=='on')out.unshift(out.splice(at,1)[0]);   // the largest number stood in for: the time of the session, not of the day
  return out;
}

/* ---------- the screen of the phone ---------- */
/* The person's own choice for a sport (Ivan, 28 Dec: «обрати варіант, а-ля екран завжди увімкнений… або екран вимикається»): 'on' it
   stays on, 'dim' it goes dark after a while and lights up at a touch, a new step or a lap, 'off' as the phone does it. */
const PLF_SCR=['on','dim','off'];
const plfScreen=k=>{const v=viewOf('screen.'+plfKey(k),'on');return PLF_SCR.indexOf(v)>=0?v:'on'};
const plfScreenSet=(k,v)=>PLF_SCR.indexOf(v)>=0&&!!viewSet('screen.'+plfKey(k),v);
/* {wake: the screen is held on, dim: dark now}. seen: when it was last touched, or a step or a lap began. */
const plfScreenNow=(k,seen,now)=>{const v=plfScreen(k);return{wake:v!=='off',dim:v==='dim'&&now-seen>=PLF.DIM*1000}};
