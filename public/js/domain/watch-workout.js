/* OVERHUMAN — a planned workout for the Apple Watch's own Workout app
   Layer rule: files under domain/ never touch the DOM and never ask the phone for anything.

   The shape is the one Apple's WorkoutKit takes (docs/team/specs/devices.md, "To the watch"): one warm-up step, blocks
   of steps each done a number of times, one cool-down step. The targets are absolute, as for a Garmin (gwCardio): percent
   of a threshold means nothing to a watch. Two things differ from Garmin: a block cannot hold a block, so a repeat inside
   a repeat is written out, and a runner's cadence is in steps a minute, not turns.
   native/ios/App/App/Watch makes Apple's types of it and drops what the sport or the system does not take. */

/* The watch shows the week ahead (Apple, "Customizing workouts with WorkoutKit"): later days wait on the phone. @source S520 */
const WTW_DAYS=7;
/* A plan with no hour still needs one there: noon, so that no time zone nearby moves it to another day. @source S520 */
const WTW_NOON=720;

const wtwTwo=(a,b)=>a===b?a:a+'–'+b;
const wtwPace=(m,v)=>stwMS(m/v);
/* The target in words, for a watch that cannot alert by it: it stands in the name of the step. */
function wtwSay(g,sport){
  if(g.type==='speed'){const m=sport==='swim'?100:1000;return t(sport==='swim'?'build.per100':'build.perKm',{v:wtwTwo(wtwPace(m,g.hi),wtwPace(m,g.lo))})}
  return t(g.type==='power'?'cal.watts':'cal.bpm',{v:wtwTwo(String(Math.round(g.lo)),String(Math.round(g.hi)))});
}
const wtwRpm=(c,sport)=>t(sport==='run'?'wsend.stepsMin':'wsend.turnsMin',{v:wtwTwo(String(c.lo),String(c.hi))});
/* One step. Apple asks of a step whether it is work or recovery and alerts by one thing: a cadence beside another target
   goes into its name. */
function wtwStep(s,sport,inside){
  const say=[], o={work:s.kind==='work'};
  if(inside&&(s.kind==='warm'||s.kind==='cool'))say.push(t(s.kind==='warm'?'cal.warm':'cal.cool'));
  if(s.cad&&s.tgt)say.push(wtwRpm(s.cad,sport));
  if(say.length)o.name=say.join(' · ');
  if(s.sec)o.sec=s.sec; else if(s.m)o.m=s.m;          // neither: until the button
  if(s.tgt){o.tgt={t:s.tgt.type==='power'?'power':s.tgt.type==='hr'?'hr':'speed',lo:s.tgt.lo,hi:s.tgt.hi};o.say=wtwSay(s.tgt,sport)}
  else if(s.cad){o.tgt={t:'cad',lo:s.cad.lo,hi:s.cad.hi};o.say=wtwRpm(s.cad,sport)}
  return o;
}
/* The steps of gwCardio as blocks: a row of steps outside a repeat is a block done once. */
function wtwBlocks(nodes,sport){
  const out=[];
  const once=l=>{const p=out[out.length-1];if(p&&p.n===1)p.steps.push(...l);else out.push({n:1,steps:l.slice()})};
  nodes.forEach(function(x){
    if(!x.repeat)return once([wtwStep(x,sport,1)]);
    if(!x.steps.some(y=>y.repeat))return x.repeat===1?once(x.steps.map(y=>wtwStep(y,sport,1))):out.push({n:x.repeat,steps:x.steps.map(y=>wtwStep(y,sport,1))});
    for(let i=0;i<x.repeat;i++)wtwBlocks(x.steps,sport).forEach(b=>b.n===1?once(b.steps):out.push(b));
  });
  return out;
}
/* The same text gives the same id, any change another one: that is how the phone knows a workout already on the watch
   from one that has changed. Four rounds of FNV-1a, written as a UUID of version 8 (one's own making, RFC 9562). */
function wtwId(text){
  let hex='';
  for(let k=0;k<4;k++){
    let h=(0x811c9dc5^Math.imul(k,0x9e3779b1))>>>0;
    for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
    hex+=h.toString(16).padStart(8,'0');
  }
  const v=hex.slice(0,12)+'8'+hex.slice(13,16)+'89ab'[parseInt(hex[16],16)&3]+hex.slice(17);
  return[v.slice(0,8),v.slice(8,12),v.slice(12,16),v.slice(16,20),v.slice(20)].join('-');
}
/* An entry of the calendar as a workout of the watch: {plan, stairs?} or {err, need?} as gwCardio says it. */
function wtwPlan(x,name){
  const g=gwCardio({name:name||x.name||'',sport:x.sport,steps:x.steps},x.date,{steps:true}); if(!g.model)return g;
  const l=g.model.steps.slice(), one=k=>l.length>1&&!l[k?l.length-1:0].repeat&&l[k?l.length-1:0].kind===(k?'cool':'warm');
  const warm=one(0)?wtwStep(l.shift(),x.sport):null, cool=one(1)?wtwStep(l.pop(),x.sport):null;
  const d=x.date.split('-').map(Number), at=x.t==null?WTW_NOON:x.t;
  const p={name:g.model.name,sport:x.sport,on:{y:d[0],m:d[1],d:d[2],h:Math.floor(at/60),min:at%60},warm:warm,blocks:wtwBlocks(l,x.sport),cool:cool};
  return Object.assign({plan:Object.assign({id:wtwId(x.id+'|'+JSON.stringify(p))},p)},g.stairs?{stairs:true}:{});
}

/* ---------- which workouts go ----------
   ST.calSent[id] = {id, at, apple, garmin}: what the person said of one workout — true "send it", false "not this one",
   null nothing. Without a word of theirs the settings decide: "every new workout goes by itself" (settings.autoApple,
   settings.autoGarmin). Whether it has arrived is not kept here: the watch and Garmin are asked. */
const WTW_TO={apple:'autoApple',garmin:'autoGarmin'};
const wtwSport=x=>x.src==='stw'&&(x.sport==='bike'||x.sport==='run'||x.sport==='swim');
const wtwAuto=to=>ST.settings[WTW_TO[to]]===true;
const wtwSaid=(id,to)=>{const r=ST.calSent&&ST.calSent[id];return r&&typeof r[to]==='boolean'?r[to]:null};
const wtwGoes=(x,to)=>{const s=wtwSaid(x.id,to);return s==null?wtwAuto(to):s};
/* One to be sent: a workout with steps, ahead, not skipped and not done. */
const wtwAhead=x=>wtwSport(x)&&!x.skip&&['planned','today'].indexOf(calStatus(x))>=0;
/* Until the day after the last one the watch shows; Garmin keeps a calendar of its own (the window of calendar.md 8.4). @source S520 */
const WTW_GARMIN_DAYS=14;
const wtwList=(to,days)=>{const end=addDays(today(),days);return calList().filter(x=>x.date>=today()&&x.date<end&&wtwAhead(x)&&wtwGoes(x,to))};
function wtwSet(id,to,on){
  const o=ST.calSent&&typeof ST.calSent==='object'?ST.calSent:(ST.calSent={}), was=o[id]||{};
  o[id]={id:id,at:stampAt(),apple:to==='apple'?on:was.apple==null?null:was.apple,garmin:to==='garmin'?on:was.garmin==null?null:was.garmin};
  save();
}
const wtwAutoSet=(to,on)=>{ST.settings[WTW_TO[to]]=!!on;save()};
