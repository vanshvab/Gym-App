/* OVERHUMAN — a builder workout as a file for another app (Ivan, 22 Dec: «давай додамо»; docs/team/specs/bike.md 2.7)
   Layer rule: files under domain/ never touch the DOM. Nothing here is stored: a file is a copy, worked out on asking.

   .ZWO  Zwift, MyWhoosh, ROUVY, Karoo. Percent of threshold, so it follows the threshold set there. Bike and power
         only: a step by heart rate, by distance or until the Lap button has no equal in it and is never turned into guessed watts.
           Warmup, Cooldown   a ramp FROM PowerLow TO PowerHigh, in a cool-down as well (PowerLow="1" PowerHigh="0.25"
                              goes 100 % → 25 %), so a cool-down is written with its range turned round
           Ramp               the same FROM and TO for a ramp anywhere else, up or down
           SteadyState        one Power: the middle of the step's range, which is what our load counts
           IntervalsT         Repeat × (OnDuration at OnPower, OffDuration at OffPower)
           FreeRide           a step with no target
         Zwift publishes no description of the format. Tags and attributes: the community reference over its own
         workouts, github.com/h4l/zwift-workout-file-reference (read 23 Dec 2026).
   .FIT  a watch or a bike computer by cable: the very steps the Garmin connection would send (gwCardio, gwFitSteps)
         for that day's thresholds, in a FIT workout file: file_id, workout, workout_step (FIT SDK profile). */

const wofPct=p=>String(Math.round(p*10)/1000);                       // 90.5 % -> 0.905
const wofMid=g=>(g.lo+g.hi)/2;
/* Not allowed in XML 1.0 at all, even escaped. */
const wofXml=s=>String(s==null?'':s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/* A name every file system takes. */
function wofName(name,ext){
  let n=String(name||'').replace(/[\u0000-\u001f\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').replace(/^[ .]+|[ .]+$/g,'').trim();
  n=Array.from(n).slice(0,60).join('').trim();
  return(n||'workout')+'.'+ext;
}
/* The steps that a power file cannot say, each once: [{id, why:'hr'|'dist'|'lap'}]. */
function wofUnfit(w){
  const out=[];
  stwEach(w&&w.steps,1,function(s){
    if(s.tgt&&s.tgt.m!=='power')out.push({id:s.id,why:'hr'});
    else if(s.dur.t!=='time')out.push({id:s.id,why:s.dur.t});
  });
  return out;
}
/* {text, file} or {err, steps?}: a stwCheck code; 'power' for a sport the file is not for; 'unfit' with the steps. */
function wofZwo(w,o){
  o=o||{};
  const bad=stwCheck(w); if(bad.length)return{err:bad[0]};
  if(w.sport!=='bike')return{err:'power'};
  const un=wofUnfit(w); if(un.length)return{err:'unfit',steps:un};
  /* the file knows only percents: watts typed as they are need the threshold they are a percent of */
  let need=false; const rel=l=>l.map(s=>{if(s.k==='rep')return Object.assign({},s,{steps:rel(s.steps)});if(!s.tgt)return s;const g=stwRel(s.tgt,o.date);if(!g)need=true;return Object.assign({},s,{tgt:g})}), steps=rel(w.steps);
  if(need)return{err:'thr',need:'power'};
  const name=o.name||w.name||'', cad=(a,s)=>s.cad?' '+a+'="'+Math.round(wofMid(s.cad))+'"':'';
  const one=function(s){
    const d=' Duration="'+Math.round(s.dur.v)+'"', c=cad('Cadence',s);
    if(!s.tgt)return'<FreeRide'+d+' FlatRoad="1"'+c+'/>';
    const lo=wofPct(s.tgt.lo), hi=wofPct(s.tgt.hi), e=stwEnds(s.tgt).map(wofPct);
    if(s.tgt.ramp&&lo!==hi){
      const tag=s.k==='warm'&&s.tgt.ramp==='up'?'Warmup':s.k==='cool'&&s.tgt.ramp==='down'?'Cooldown':'Ramp';
      return'<'+tag+d+' PowerLow="'+e[0]+'" PowerHigh="'+e[1]+'"'+c+'/>';
    }
    if(s.k==='warm'&&lo!==hi)return'<Warmup'+d+' PowerLow="'+lo+'" PowerHigh="'+hi+'"'+c+'/>';
    if(s.k==='cool'&&lo!==hi)return'<Cooldown'+d+' PowerLow="'+hi+'" PowerHigh="'+lo+'"'+c+'/>';
    return'<SteadyState'+d+' Power="'+wofPct(wofMid(s.tgt))+'"'+c+'/>';
  };
  const lines=[];
  (function walk(nodes){
    nodes.forEach(function(x){
      if(x.k!=='rep'){lines.push(one(x));return}
      const a=x.steps[0], b=x.steps[1];
      if(x.steps.length===2&&a.k==='work'&&b.k==='rest'&&a.tgt&&b.tgt&&!a.tgt.ramp&&!b.tgt.ramp)
        lines.push('<IntervalsT Repeat="'+x.n+'" OnDuration="'+Math.round(a.dur.v)+'" OffDuration="'+Math.round(b.dur.v)+
          '" OnPower="'+wofPct(wofMid(a.tgt))+'" OffPower="'+wofPct(wofMid(b.tgt))+'"'+cad('Cadence',a)+cad('CadenceResting',b)+'/>');
      else for(let r=0;r<x.n;r++)walk(x.steps);
    });
  })(steps);
  return{file:wofName(name,'zwo'),text:'<?xml version="1.0" encoding="UTF-8"?>\n<workout_file>\n  <author>OVERHUMAN</author>\n  <name>'+wofXml(name)+
    '</name>\n  <description>'+wofXml(o.note)+'</description>\n  <sportType>bike</sportType>\n  <tags/>\n  <workout>\n    '+
    lines.join('\n    ')+'\n  </workout>\n</workout_file>\n'};
}

/* ---------- .FIT ---------- */
/* The protocol's own checksum (FIT SDK, CRC-16 by half bytes). @source S278 */
const WOF_CRC=[0x0000,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
function wofCrc(u8,n){
  let c=0;
  for(let i=0;i<n;i++)[u8[i]&15,u8[i]>>4].forEach(function(h){const t=WOF_CRC[c&15];c=((c>>4)&0x0fff)^t^WOF_CRC[h]});
  return c;
}
/* Field number, size and base type of what is written; a value left out is the type's "no value". @source S278 */
const WOF_ENUM=[1,0x00,0xff], WOF_U16=[2,0x84,0xffff], WOF_U32=[4,0x86,0xffffffff], WOF_U32Z=[4,0x8c,0];
/* @source S278 */
const WOF_STEP={messageIndex:[254,WOF_U16],intensity:[7,WOF_ENUM],durationType:[1,WOF_ENUM],durationValue:[2,WOF_U32],
  targetType:[3,WOF_ENUM],targetValue:[4,WOF_U32],customTargetValueLow:[5,WOF_U32],customTargetValueHigh:[6,WOF_U32],
  secondaryTargetType:[19,WOF_ENUM],secondaryTargetValue:[20,WOF_U32],
  secondaryCustomTargetValueLow:[21,WOF_U32],secondaryCustomTargetValueHigh:[22,WOF_U32],equipment:[9,WOF_ENUM]};
/* @source S278 */
const WOF_FILE={type:[0,WOF_ENUM],manufacturer:[1,WOF_U16],product:[2,WOF_U16],serialNumber:[3,WOF_U32Z],timeCreated:[4,WOF_U32]};
/* @source S278 */
const WOF_WORKOUT={sport:[4,WOF_ENUM],numValidSteps:[6,WOF_U16]};
/* A swim says that it is one in a pool, and how long the pool is, in centimetres, metric: without them a watch cannot tell it
   from open water. @source S278 */
const WOF_POOL=Object.assign({subSport:[11,WOF_ENUM],poolLength:[14,WOF_U16],poolLengthUnit:[15,WOF_ENUM]},WOF_WORKOUT), WOF_LAP_SWIM=17, WOF_POOLS=[25,50];
/* Standing at the wall is a rest to a Garmin, not an easy swim. @source S278 */
const WOF_REST=1, WOF_RECOVER=4;
/* File type "workout"; the maker number kept for software with none of its own. @source S278 */
const WOF_TYPE_WORKOUT=5, WOF_MAKER_DEV=255;
/* {bytes, file, stairs?} or {err, need?} as gwCardio says; stairs: a ramp is in it as level steps: 'thr' is a target whose threshold is not set. now: ms;
   pool: metres of the pool a swim is for, 25 unless said. */
function wofFit(w,date,o){
  o=o||{};
  const g=gwCardio(w,date); if(!g.model)return g;
  const steps=gwFitSteps(g.model), name=o.name||w.name||'', now=o.now==null?Date.now():o.now, out=[];
  const put=(v,n)=>{for(let i=0;i<n;i++)out.push(Math.floor(v/Math.pow(256,i))&255)};
  const text=new TextEncoder().encode(name), nm=[];
  /* Whole letters only, and the zero byte the protocol ends a string with. */
  for(const ch of new TextDecoder().decode(text)){const b=new TextEncoder().encode(ch);if(nm.length+b.length>48)break;b.forEach(x=>nm.push(x))}
  nm.push(0);
  const message=function(local,num,fields,rows,str){
    const ks=Object.keys(fields);
    put(0x40|local,1);put(0,1);put(0,1);put(num,2);put(ks.length+(str?1:0),1);
    ks.forEach(k=>{put(fields[k][0],1);put(fields[k][1][0],1);put(fields[k][1][1],1)});
    if(str){put(str[0],1);put(str[1].length,1);put(0x07,1)}
    rows.forEach(function(r){
      put(local,1);ks.forEach(k=>put(r[k]==null?fields[k][1][2]:r[k],fields[k][1][0]));
      if(str)str[1].forEach(b=>out.push(b));
    });
  };
  const at=Math.round(now/1000)-FIT_EPOCH;
  message(0,0,WOF_FILE,[{type:WOF_TYPE_WORKOUT,manufacturer:WOF_MAKER_DEV,product:0,serialNumber:at,timeCreated:at}]);
  const swim=g.model.sport==='swim', head={sport:GW_FIT_SPORT[g.model.sport],numValidSteps:steps.length};
  if(swim)steps.forEach(function(s){if(s.intensity===WOF_RECOVER&&s.customTargetValueLow==null)s.intensity=WOF_REST});
  message(1,26,swim?WOF_POOL:WOF_WORKOUT,[swim?Object.assign({subSport:WOF_LAP_SWIM,poolLength:(o.pool||WOF_POOLS[0])*100,poolLengthUnit:0},head):head],[8,nm]);
  message(2,27,WOF_STEP,steps);
  const u8=new Uint8Array(14+out.length+2), v=new DataView(u8.buffer);
  u8[0]=14;u8[1]=0x20;v.setUint16(2,2100,true);v.setUint32(4,out.length,true);u8.set([0x2e,0x46,0x49,0x54],8);
  v.setUint16(12,wofCrc(u8,12),true);
  u8.set(out,14);v.setUint16(14+out.length,wofCrc(u8,14+out.length),true);
  return Object.assign({file:wofName(name,'fit'),bytes:u8},g.stairs?{stairs:true}:{});
}
