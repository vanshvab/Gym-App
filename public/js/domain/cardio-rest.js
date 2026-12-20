/* OVERHUMAN — cardio and the muscles it leaves recovering (B1, Task P2)
   Layer rule: files under domain/ never touch the DOM.

   Spec: docs/redesign/load-model.md 2.5. A ride or a run the day before
   costs the legs: after 36 min of cycling or intervals the leg press is
   still down at 4 and 8 h and back by 24 h, while the bench press does not
   move (Sporer & Wenger 2003). A long run or hike adds eccentric damage,
   hence 48 h for those two only. Swimming loads the upper body the same way.

   Each activity's Load is train-load.js's (loadOfAct); this file only maps
   it to muscles and a window:

     legs   bike, spin, run, treadmill, hike, walk, ski, snowboard
            → quads, hams, glutes, calves
              Load 20 to under 50  → 8 h
              Load 50 to 100       → 24 h
              Load over 100        → 48 h for run and hike, else 24 h
     swim   → back, sdelt, fdelt, triceps, chest
              Load 30 to 60        → 8 h
              Load over 60         → 24 h

   A boundary belongs to the longer window (50 is 24 h): the cautious side.
   The window starts when the activity ENDED — its start (date + `t`, local
   time; noon when the time is not known, as sessMs does for a session) plus
   its duration. A strength session from a watch is a gym session, not
   cardio, and is left to the logger. Nothing known about the Load (no pulse,
   no effort, no threshold): nothing is said — never a guess.

   It changes only which day is recommended and the logger's hint, through
   muscleTiredness() (week-flow.js) as the reason 'cardio'; volumes (MEV/MRV)
   are not touched. Nothing is stored: it is read off ST.activities every
   time.                                                                    */

const CARDIO_REST={  // @source S43
  LEGS:['quads','hams','glutes','calves'],
  UPPER:['back','sdelt','fdelt','triceps','chest'],
  LEG_TYPES:{bike:1,spin:1,run:1,treadmill:1,hike:1,walk:1,ski:1,snowboard:1},
  LONG_TYPES:{run:1,hike:1},        /* the only ones that reach 48 h (spec 2.5) */
  LOOK_H:48                         /* no window is longer than this */
};

/* Hours a muscle group stays recovering after one activity of this type and
   Load; 0 when the activity says nothing about any muscle. */
function cardioRestH(type,load){
  if(!(load>0))return 0;
  if(type==='swim')return load>60?24:load>=30?8:0;
  if(!CARDIO_REST.LEG_TYPES[type])return 0;
  if(load>100)return CARDIO_REST.LONG_TYPES[type]?48:24;
  return load>=50?24:load>=20?8:0;
}
const cardioMuscles=type=>type==='swim'?CARDIO_REST.UPPER:CARDIO_REST.LEG_TYPES[type]?CARDIO_REST.LEGS:[];

/* When the activity ended, in ms; null when it cannot be told. */
function cardioEndMs(a){
  if(!a||!a.date||!(a.dur>0))return null;
  const p=String(a.date).split('-'), tm=/^(\d{1,2}):(\d{2})/.exec(a.t||'');
  if(p.length!==3)return null;
  const start=new Date(+p[0],+p[1]-1,+p[2],tm?+tm[1]:12,tm?+tm[2]:0).getTime();
  return isFinite(start)?start+a.dur*60000:null;
}

/* The muscles still recovering from cardio at `now` (ms):
   {[muscle]:{until:<ms>, act:<activity id>, load}} — the activity whose
   window ends last, per muscle. Only activities that ended before `now`. */
function cardioTired(now){
  const t=now||Date.now(), out={};
  if(typeof loadOfAct!=='function')return out;
  const from=iso(t-(CARDIO_REST.LOOK_H+24)*3600e3);
  (Array.isArray(ST.activities)?ST.activities:[]).forEach(function(a){
    if(!a||!a.date||a.date<from||a.type==='strength')return;
    const ms=cardioMuscles(a.type); if(!ms.length)return;
    const end=cardioEndMs(a); if(end==null||end>t)return;
    const L=loadOfAct(a).load, h=cardioRestH(a.type,L); if(!h)return;
    const until=end+h*3600e3; if(until<=t)return;
    ms.forEach(function(k){if(!out[k]||until>out[k].until)out[k]={until:until,act:a.id,load:L}});
  });
  return out;
}

/* muscleTiredness()'s one call: the reasons it already has stay (a strong
   soreness, the hours since a gym session); a muscle with none that cardio
   left recovering gains 'cardio'. Returns the same object. */
function cardioTiredInto(out,now){
  const c=cardioTired(now);
  Object.keys(c).forEach(k=>{if(MUS[k]&&!out[k])out[k]='cardio'});
  return out;
}
