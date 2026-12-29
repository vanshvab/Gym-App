/* OVERHUMAN — gear: a bike, shoes, a board, what is mounted on it, and how far each has gone
   Layer rule: files under domain/ never touch the DOM. Nothing on a screen uses this yet: the look waits for Ivan's yes.
   Spec: docs/team/specs/bike.md 4 (13); Ivan, 24 Dec: «слідкувати за одометром. Щоб все було професійно».

   Stored is only what a person decided, each record with its `at` (the sync takes the newer one whole):
     ST.gear.item[id]  a thing {k:'thing', kind, name, pic, note, from, base, sports, out}
                       a part  {k:'part', kind, name, on:[{g, from, to}], base, out, was}   on: where it was mounted, and when
                       a care  {k:'care', kind, name, of, every:{m, v}|null, done:[when]}    of: the thing or part looked after
     ST.gear.use[key]  {g}     which thing a workout was done on: an id, '' for none, null for the rules below to say
     ST.gear.def[type|when] {g}  from that moment new workouts of the kind take this thing ('' for none)
                       Both hold the footwear beside the bike, board or skis too, under 'foot|' + the same key.
     ST.gear.name[name] {g, n} whose name in an imported file this is ('' for not one of mine)
   Nothing is ever removed: `off` is deleted, `out` is retired on that moment and kept for its history.

   A distance is NEVER stored. Every figure is added up from the workouts on each read, so a workout corrected, removed
   or given to another thing moves every number by itself. `base` is what was done before the app, typed by the person.

   A moment is 'YYYY-MM-DDTHH:MM', the wall clock a workout carries. A workout belongs to what was mounted when it began.
   One with no time of day counts as the last of its day: whatever was renewed that day gets it, so a check comes sooner,
   never later. A default never reaches back: a workout from before it was chosen stays as it was.

   A workout has one main thing and, beside it, footwear (Ivan's answer of 24 Dec): the same boots serve two boards, the
   same cycling shoes two bikes, and as a part of one they would lose what they did on the other. The two are chosen apart,
   each with its own default. For running and hiking the shoes are the main thing. The bindings stay a part of the board. */

const GEAR_KINDS={
  bike:     {sports:['bike'],            parts:['chain','cassette','chainring','crank','derailleur','groupset','drive','pads','tyre','cable','fork','saddle','other'], care:['lube','rotate','service','check','other']},
  runshoes: {sports:['run','treadmill'], parts:['insole','other'],            care:['check','other']},
  hikeshoes:{sports:['hike','walk'],     parts:['insole','other'],            care:['proof','check','other']},
  snowboard:{sports:['snowboard'],       parts:['binding','other'],           care:['wax','edge','service','check','other']},
  ski:      {sports:['ski'],             parts:['binding','skin','other'],  care:['wax','edge','service','check','other']},
  trainer:  {sports:['spin'],            parts:['other'],                     care:['calib','service','check','other']},
  bikeshoes:{foot:true, sports:['bike'],              parts:['cleat','insole','other'], care:['check','other']},
  /* Ski boots and snowboard boots are two things (Ivan, 29 Dec: «Немає snowboard boots»). snowboots is the one kind both
     were saved under before: it stays as it was, both sports, and its card asks which it is. Not offered for a new thing. */
  skiboots: {foot:true, sports:['ski'],               parts:['insole','other'],         care:['proof','check','other']},
  boardboots:{foot:true, sports:['snowboard'],        parts:['insole','other'],         care:['proof','check','other']},
  snowboots:{foot:true, old:true, sports:['snowboard','ski'], parts:['insole','other'], care:['proof','check','other']},
  other:    {sports:[],                  parts:['other'],                     care:['service','check','other']}
};
/* What wears a chain fast, read off each ride by itself (Ivan, 29 Dec: tied to where the person rides, the weather
   doing the rest by itself): a ride off the road (the watch's gravel, cyclocross, mountain), or a
   day with rain where the forecast is kept (WET mm in the day, the meteorologists' «rain day»). Indoor rides are dry. */
const GEAR_OFFROAD=['gravel','cyclocross','mtb'];
/* What such a thing or part usually gives, and the check that really decides (Ivan, 29 Dec: «коли його міняти … щоб це все
   було професійно»). Shown in grey under it and offered for its reminder; the person's own number always wins, and the app
   still says «time to check», never «worn» or «safe». Wear moves with weather, weight and care, so it is a range, never one
   figure. Key: a thing's kind; '<thing>/<part>' for a part; '<thing>@<care>' for a care of the thing.
   {m, lo, hi}: a range in a measure of GEAR_MEASURES, or 'chains' / 'cassettes' / 'season' said in words only; tip: the
   check that decides, a key of strings/gear.js `u*`. A part's «check» takes its part's line. by.mud: the range in mud, sand
   and rain; the part's own rides mix the two by their km (gearMix). WET: millimetres in a day that make it a wet one.
   Ivan, 29 Dec: «це брехня, воно так не живе» of 3 000–5 000 for every chain.
   @source S741 */
const GEAR_USUAL={
  runshoes:          {m:'km',lo:500,hi:800,tip:'Shoe'},
  snowboots:         {m:'days',lo:50,hi:100,tip:'Boot'},
  boardboots:        {m:'days',lo:50,hi:100,tip:'Boot'},
  'bike/chain':      {m:'km',lo:3500,hi:6000,tip:'Chain',by:{mud:{lo:300,hi:1000}}},
  'bike/cassette':   {m:'chains',lo:2,hi:3,tip:'Cassette'},
  'bike/chainring':  {m:'cassettes',lo:2,hi:3,tip:'Ring'},
  'bike/tyre':       {m:'km',lo:3000,hi:5000,tip:'Tyre'},
  'bike/pads':       {tip:'Pads'},
  'bikeshoes/cleat': {tip:'Cleat'},
  'snowboard@wax':   {m:'days',lo:3,hi:6,tip:'Wax'},
  'ski@wax':         {m:'days',lo:3,hi:6,tip:'Wax'},
  'snowboard@edge':  {tip:'Edge'},
  'ski@edge':        {tip:'Edge'},
  'snowboard@service':{m:'season',lo:1,hi:2,tip:'Tune'},
  'ski@service':     {m:'season',lo:1,hi:2,tip:'Tune'},
  'trainer@calib':   {tip:'Calib'},
  WET:1
};
/* How a ride was: 'off' off the road, 'wet' in a wet day, 'dry' indoors or on a dry day, '' not known. */
function gearCond(r){
  const g=r&&r.gt||'';
  if(r&&r.type==='spin')return'dry';
  const sub=g&&typeof sportOf==='function'?(sportOf(g)||{}).sub:'';
  if(sub==='indoor'||sub==='virtual')return'dry';
  if(GEAR_OFFROAD.indexOf(sub)>=0)return'off';
  const w=gearWetDay(r&&r.date); return w==null?'':w?'wet':'dry';
}
/* Was this a wet day where the forecast is kept: true, false, or null when no forecast covered it. Read only. */
function gearWetDay(date){
  const m=typeof wxMine==='function'?wxMine():null, d=m&&m.wet&&m.wet[date];
  return d&&d.h>0?d.p>=GEAR_USUAL.WET:null;
}
/* The rides' mix: {km, off, known}: km in all, km off the road or in the wet, km whose way is known. */
function gearMix(rides){
  let km=0,off=0,known=0,n=0,hard=0;
  rides.forEach(r=>{const c=gearCond(r);km+=r.km;if(c){known+=r.km;n++;if(c!=='dry'){off+=r.km;hard++}}});
  return{km:km,off:off,known:known,n:n,hard:hard,all:rides.length};
}
/* The usual line of a kind of part on this thing: the road range and the mud range mixed by the share of the km that went
   off the road or in the wet; each km wears its own share of a chain's life, so the mix is by the lives' reciprocals. No ride
   known: both ranges are said. rides: the part's own; a new part reads the thing's. */
function gearUsualOn(h,kind,rides){
  const u=h&&GEAR_USUAL[h.kind+'/'+kind]; if(!u)return null;
  if(!u.by)return u;
  const x=gearMix(rides||gearRidesOf(h.id)), b=u.by.mud;
  if(!x.known)return Object.assign({},u,{alt:b});
  const f=x.off/x.known, mix=(r,m)=>Math.round(1/((1-f)/r+f/m)/100)*100;
  return{m:u.m,tip:u.tip,lo:mix(u.lo,b.lo),hi:mix(u.hi,b.hi),mix:{n:x.n,hard:x.hard,all:x.all}};
}
/* The usual line of a thing, a part or a care: null where nothing sourced is known. */
function gearUsual(x){
  if(!x)return null;
  if(x.k==='thing')return GEAR_USUAL[x.kind]||null;
  if(x.k==='part'){const r=gearRidesOf(x.id);return gearUsualOn(gearGet((x.on||[]).length?x.on[x.on.length-1].g:''),x.kind,r.length?r:null)}
  if(x.k==='care'){const of=gearGet(x.of);if(!of)return null;if(of.k==='part'||x.kind==='check')return gearUsual(of);return GEAR_USUAL[of.kind+'@'+x.kind]||null}
  return null;
}

/* What a reminder counts: distance, hours, workouts, days it was used, days of the calendar. The number itself is always
   the person's: the app only offers the usual range of GEAR_USUAL, and says «time to check», never «worn» or «safe». */
const GEAR_MEASURES=['km','h','n','days','cal'];
const GEAR_BASE=['km','h','n','days','down'];

/* ---------- reading what is stored ---------- */
const gearMap=k=>{const g=ST.gear, m=g&&typeof g==='object'&&g[k];return m&&typeof m==='object'?m:{}};
const gearGet=id=>{const m=gearMap('item'), x=Object.prototype.hasOwnProperty.call(m,id)?m[id]:null;return x&&!x.off?x:null};
const gearAll=k=>{const m=gearMap('item');return Object.keys(m).map(id=>m[id]).filter(x=>x&&!x.off&&x.k===k)};
/* The same order on every read and every device: a list whose rows trade places cannot be used from memory. First what
   is time to check, then what new workouts take, then the last used; the rest, and every tie, by when it was added, by
   name, by id. Retired ({out:true}): the latest first. */
const gearTie=(a,b)=>(a.made||0)-(b.made||0)||(a.name||'').localeCompare(b.name||'')||(a.id<b.id?-1:a.id>b.id?1:0);
const gearThings=o=>o&&o.out?gearAll('thing').filter(x=>x.out).sort((a,b)=>a.out<b.out?1:a.out>b.out?-1:gearTie(a,b)):gearInUse().slice();
const gearInUse=()=>stMemo('gearInUse',[],function(){
  const due={}, last={}; gearDue().forEach(c=>{const x=gearGet(c.of);due[x.k==='part'?gearHost(x):x.id]=1});
  gearRides().forEach(r=>{if(r.g)last[r.g]=r.when;if(r.foot)last[r.foot]=r.when});
  const def=x=>x.sports.some(s=>{const d=gearDefault(s,gearSlot(x));return!!d&&d.id===x.id});
  return gearAll('thing').filter(x=>!x.out).map(x=>({x:x,due:due[x.id]?0:1,def:def(x)?0:1,last:last[x.id]||''}))
    .sort((a,b)=>a.due-b.due||a.def-b.def||(a.last<b.last?1:a.last>b.last?-1:gearTie(a.x,b.x))).map(o=>o.x);
});

/* 'foot' for what is worn beside the main thing, '' for the main thing itself. */
const gearSlot=x=>x&&x.k==='thing'&&(GEAR_KINDS[x.kind]||{}).foot?'foot':'';
const gearSlotKey=(slot,k)=>slot?slot+'|'+k:k;

/* ---------- a moment ---------- */
function gearNow(){const d=new Date(), p=n=>String(n).padStart(2,'0');return iso(d)+'T'+p(d.getHours())+':'+p(d.getMinutes())}
/* A day, a moment or nothing (now) as a moment; null for what is neither, or is still ahead. */
function gearWhen(w){
  if(w==null)return gearNow();
  const m=/^(\d{4}-\d\d-\d\d)(?:T([01]\d|2[0-3]):([0-5]\d))?$/.exec(w); if(!m||addDays(m[1],0)!==m[1])return null;
  const at=m[1]+'T'+(m[2]?m[2]+':'+m[3]:'00:00'); return at<=gearNow()?at:null;
}

/* ---------- the workouts, each once, and the thing each was done on ---------- */
/* Every name a workout is known by: the outside ids survive an import taken back and brought in again, so they come first.
   The id of what a connected service added to it comes last: a choice is written under the first, and that one can be cut off. */
const gearKeys=a=>a.sessRec?['s:'+a.id]:[a.ext].concat((a.srcs||[]).map(s=>s&&!s.via&&s.ext)).filter(Boolean).map(x=>'e:'+x)
  .concat('i:'+a.id,(a.srcs||[]).filter(s=>s&&s.via&&s.ext).map(s=>'e:'+s.ext));
const gearNameKey=s=>String(s==null?'':s).trim().toLowerCase().replace(/\s+/g,' ');
/* The kinds' defaults in the order they came into force: {type:[{when, g}]}; footwear under 'foot|type'. */
function gearDefs(){
  const m=gearMap('def'), by={};
  Object.keys(m).forEach(k=>{const i=k.lastIndexOf('|'), type=k.slice(0,i);if(m[k]&&i>0)(by[type]=by[type]||[]).push({when:k.slice(i+1),g:m[k].g||''})});
  Object.keys(by).forEach(t=>by[t].sort((a,b)=>a.when<b.when?-1:1));
  return by;
}
const gearDefAt=(defs,type,when)=>{let g='';(defs[type]||[]).forEach(d=>{if(d.when<=when)g=d.g});return g};
/* [{key, keys, id, sess, date, when, type, km, min, down, gt (the watch's word for the sport), g, how, foot, footHow, file}] — foot: the footwear. how: 'hand' chosen on the workout, 'file' by the
   name in the file, 'ask' the file names one nobody has matched yet, 'def' the default of the day, '' none. */
const gearRides=()=>stMemo('gearRides',[],function(){
  const use=gearMap('use'), names=gearMap('name'), defs=gearDefs(), seen={}, out=[];
  const gym=(ST.sessions||[]).filter(s=>s&&s.date).map(s=>({sessRec:s,id:s.id,date:s.date,type:'strength',dur:s.durationMin,t:gearClock(s)}));
  gym.concat(actsIn('0000-00-00','9999-99-99')).forEach(function(a){
    if(!a||!a.date)return;
    const keys=gearKeys(a); if(keys.some(k=>seen[k]))return; keys.forEach(k=>{seen[k]=1});
    const when=a.date+'T'+(/^\d\d:\d\d/.test(a.t||'')?a.t.slice(0,5):'23:59');
    const hand=slot=>{let d=null;keys.forEach(k=>{const u=use[gearSlotKey(slot,k)];if(u&&(!d||(u.at||0)>(d.at||0)))d=u});return d&&d.g!=null?d.g:null};
    /* The name in a file is that of one thing: footwear if that is what it was matched to, else the main thing. */
    const file=gearNameKey(a.gearN), n=file?names[file]:null, named=n&&n.g!=null?n.g:null, shoe=!!named&&gearSlot(gearMap('item')[named])==='foot';
    const pick=function(slot,said){
      const d=hand(slot); if(d!=null)return[d,'hand'];
      if(said)return named!=null?[named,'file']:['','ask'];
      const g=gearDefAt(defs,gearSlotKey(slot,a.type),when); return[g,g?'def':''];
    };
    const [g,how]=pick('',!!file&&!shoe), [foot,footHow]=pick('foot',shoe);
    out.push({key:keys[0],keys:keys,id:a.id,act:a.via?a.id:'',sess:!!a.sessRec,date:a.date,when:when,type:a.type,km:+a.dist>0?+a.dist:0,min:+a.dur>0?+a.dur:0,
      down:+a.down>0?+a.down:0,gt:String(a.gtype||''),g:g,how:how,foot:foot,footHow:footHow,file:how==='ask'?String(a.gearN).trim():''});
  });
  return out.sort((a,b)=>a.when<b.when?-1:a.when>b.when?1:0);
});
/* The hour a gym workout began, or none. */
function gearClock(s){const d=s.started?new Date(s.started):null;return d&&isFinite(d)&&iso(d)===s.date?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):''}
const gearRide=a=>{const k=a&&(a.entries?'s:'+a.id:gearKeys(a)[0]);return gearRides().find(r=>r.keys.indexOf(k)>=0)||null};
/* The thing a workout (an activity or a gym session) was done on, or null. */
const gearOf=(a,slot)=>{const r=gearRide(a), g=r&&(slot?r.foot:r.g);return g?gearGet(g):null};

/* ---------- how far, how long, how often ---------- */
const gearOn=(r,id)=>!!id&&(r.g===id||r.foot===id);
/* The workouts of a thing, or those a part was mounted for. */
function gearRidesOf(id){
  const x=gearMap('item')[id]; if(!x)return[];
  if(x.k==='thing')return gearRides().filter(r=>gearOn(r,id));
  if(x.k!=='part')return[];
  return gearRides().filter(r=>(x.on||[]).some(o=>gearOn(r,o.g)&&r.when>=o.from&&(!o.to||r.when<o.to)));
}
/* {km, h, n, days, down, noKm}. down: metres descended, null when no record says it. noKm: workouts with no distance in
   them, which the distance therefore leaves out. On snow the watch's distance takes in the lifts, as everywhere in the app. */
function gearSum(rides,base){
  const b=base||{}, on={}; let km=0,min=0,down=0,noKm=0;
  rides.forEach(r=>{km+=r.km;min+=r.min;down+=r.down;on[r.date]=1;if(!r.km)noKm++});
  down+=+b.down||0;
  return{km:Math.round((km+(+b.km||0))*100)/100,h:Math.round((min/60+(+b.h||0))*100)/100,n:rides.length+(+b.n||0),
    days:Object.keys(on).length+(+b.days||0),down:down>0?Math.round(down):null,noKm:noKm};
}
/* The odometer of a thing or a part: before the app and since, over every bike a part has been on. */
function gearUsed(id){const x=gearGet(id);return gearSum(x?gearRidesOf(id):[],x&&x.base)}
/* What a part did on one of them. */
const gearUsedOn=(id,g)=>gearSum(gearRidesOf(id).filter(r=>gearOn(r,g)));

/* ---------- parts ---------- */
const gearHost=x=>{const o=(x.on||[])[(x.on||[]).length-1];return o&&!o.to?o.g:''};
/* {now, was}: mounted on this thing now, and what has been on it before, the latest first. */
function gearParts(g){
  const last=x=>x.on.filter(o=>o.g===g).reduce((m,o)=>o.to>m?o.to:m,''), P=gearAll('part');
  return{now:P.filter(x=>!x.out&&gearHost(x)===g).sort(gearTie),
    was:P.filter(x=>(x.out||gearHost(x)!==g)&&(x.on||[]).some(o=>o.g===g)).sort((a,b)=>last(a)<last(b)?1:-1)};
}
/* Parts in use that are on nothing: taken off, or their bike was deleted. */
const gearShelf=()=>gearAll('part').filter(x=>!x.out&&!gearGet(gearHost(x)));

/* ---------- groupsets and chains in turn (Ivan, 29 Dec) ----------
   A groupset is a part like any other, and the drivetrain parts may belong to it: `set` is the groupset's id, '' for none.
   Moving the groupset to another bike moves what belongs to it in the same breath, each keeping its own distance.
   «велосипед 1, 2 і групсет 1, 2 на ньому … кожен групсет ти налаштовуєш окремо». */
const GEAR_SET_KINDS=['chain','cassette','chainring','crank','derailleur','drive'];
const gearSetOf=id=>gearAll('part').filter(x=>!x.out&&x.set===id&&gearHost(x)===gearHost(gearGet(id)||{}));
/* The parts waiting their turn for a thing: taken off it last, not retired, on nothing now.
   «3 різні чейн … спочатку чейн 1, потім чейн 2, потім чейн 3, а потім знову чейн 1». */
const gearQueue=g=>gearShelf().filter(x=>(x.on||[]).length&&x.on[x.on.length-1].g===g).sort((a,b)=>gearUsed(a.id).km-gearUsed(b.id).km||gearTie(a,b));
/* One chain off, the one waiting goes on: each keeps its own distance. The one taken off joins the queue, the one put on
   takes the groupset of the one before. The bike's «rotate» care, if it has one, is done at that moment. */
function gearRotate(id,next,when){
  const x=gearGet(id), n=gearGet(next), g=x&&x.k==='part'&&!x.out?gearHost(x):'', w=gearWhen(when);
  if(!g||!n||n.k!=='part'||n.out||gearHost(n)||n.kind!==x.kind||!w||w<gearMountedFrom(x)||w<gearMountedFrom(n))return false;
  gearPut([Object.assign({},x,{on:gearUnmount(x,w)}),Object.assign({},n,{on:(n.on||[]).concat([{g:g,from:w,to:''}]),set:x.set||''})]);
  gearAll('care').filter(c=>c.of===g&&c.kind==='rotate').forEach(c=>gearCareDone(c.id,w));
  return true;
}

/* ---------- care and its reminders ---------- */
/* One care's own counter: from its last time on, or from the start of what it looks after, the time before the app with it.
   {id, kind, name, every, used, left, due, last} — used and left in the reminder's own measure, null with no reminder. */
function gearCareOf(c){
  const x=gearGet(c.of), last=(c.done||[]).reduce((m,d)=>d>m?d:m,''), sum=x?gearSum(gearRidesOf(x.id).filter(r=>r.when>=last),last?null:x.base):gearSum([]);
  const host=x&&x.k==='part'?gearGet((x.on||[])[0]&&x.on[0].g):null;
  const from=(last||(x&&x.k==='part'?x.on[0]&&x.on[0].from||host&&host.from:x&&x.from)||'').slice(0,10), end=x&&x.out?x.out.slice(0,10):today();
  sum.cal=from?Math.max(0,Math.round((new Date(end+'T12:00:00')-new Date(from+'T12:00:00'))/864e5)):null;
  const e=c.every, used=e?sum[e.m]:null;
  return{id:c.id,of:c.of,kind:c.kind,name:c.name,every:e,since:sum,used:used,left:e&&used!=null?Math.max(0,Math.round((e.v-used)*100)/100):null,due:!!e&&used!=null&&used>=e.v,last:last};
}
/* The care of one thing or part: what is time to check first, then the one done last; ties as they were added. */
const gearCare=id=>gearAll('care').filter(c=>c.of===id).sort(gearTie).map(gearCareOf).sort((a,b)=>(b.due?1:0)-(a.due?1:0)||(a.last<b.last?1:a.last>b.last?-1:0));
/* Every «time to check» of what is in use: a thing not retired, or a part mounted on one. The one furthest past its number first. */
function gearDue(){
  const live=x=>!!x&&!x.out&&(x.k==='thing'||(h=>!!h&&!h.out)(gearGet(gearHost(x))));
  return gearAll('care').filter(c=>live(gearGet(c.of))).sort(gearTie).map(gearCareOf).filter(c=>c.due).sort((a,b)=>b.used/b.every.v-a.used/a.every.v);
}

/* ---------- writing ---------- */
function gearWrite(sec,o){
  if(!ST.gear||typeof ST.gear!=='object'||Array.isArray(ST.gear))ST.gear={};
  const m=ST.gear[sec]=gearMap(sec);
  Object.keys(o).forEach(k=>{m[k]=Object.assign({},o[k],{at:Math.max(stampAt(),(m[k]&&m[k].at||0)+1)})});
  save();
}
/* Which thing workouts were done on. On one a connected service brought, the choice also names that workout by our own id
   (`act`): when the workout goes, so does the choice, on every device (core/gear-keep.js gearSweep). */
function gearUseWrite(o){
  const R={}; gearRides().forEach(r=>{if(r.act)r.keys.forEach(k=>{R[k]=r.act})});
  Object.keys(o).forEach(k=>{const act=R[k.replace(/^foot\|/,'')];if(act)o[k].act=act}); gearWrite('use',o);
}
const gearPut=list=>{const o={};list.forEach(x=>{o[x.id]=x});gearWrite('item',o);return list.map(x=>x.id)};
const gearNum=v=>typeof v==='number'&&isFinite(v)&&v>0?v:0;
const gearBase=b=>{const o={};GEAR_BASE.forEach(k=>{o[k]=gearNum((b||{})[k])});return o};
const gearSports=l=>(Array.isArray(l)?l:[]).filter((s,i,a)=>Object.prototype.hasOwnProperty.call(ACT,s)&&a.indexOf(s)===i);
const gearEvery=e=>e&&GEAR_MEASURES.indexOf(e.m)>=0&&gearNum(e.v)?{m:e.m,v:e.v}:null;
const gearText=s=>String(s==null?'':s).trim();
/* A new thing, by the person's own name for it, and its maker (brand, '' when not said; Ivan, 29 Dec: «бренд і назва», any number of
   each kind). from: the day it was first used, '' when not said. The id, or null. */
function gearAdd(p){
  const K=p&&Object.prototype.hasOwnProperty.call(GEAR_KINDS,p.kind)&&GEAR_KINDS[p.kind], from=p&&p.from?gearWhen(p.from):'';
  if(!K||!gearText(p.name)||from===null)return null;
  return gearPut([{id:uid(),k:'thing',off:false,made:Date.now(),kind:p.kind,brand:gearText(p.brand),name:gearText(p.name),pic:p.pic||'',note:gearText(p.note),from:from.slice(0,10),
    base:gearBase(p.base),sports:gearSports(p.sports||K.sports),size:gearSize(p.kind,p.size),out:''}])[0];
}
/* A part on a thing. from: a day or a moment, now when left out, '' for since the thing was new. */
function gearAddPart(g,p){
  const h=gearGet(g), from=p&&p.from===''?'':gearWhen(p&&p.from);
  if(!h||h.k!=='thing'||h.out||!p||GEAR_KINDS[h.kind].parts.indexOf(p.kind)<0||from===null)return null;
  const st=gearGet(p.set), set=st&&st.k==='part'&&st.kind==='groupset'&&gearHost(st)===g&&GEAR_SET_KINDS.indexOf(p.kind)>=0?st.id:'';
  /* queue: a part waiting its turn, a second chain beside the one on the bike. It has been on this bike for no time, so it
     stands in the bike's queue with nothing counted yet. */
  const w=gearNow(), on=p.queue?{g:g,from:w,to:w}:{g:g,from:from,to:''};
  return gearPut([{id:uid(),k:'part',off:false,made:Date.now(),kind:p.kind,brand:gearText(p.brand),name:gearText(p.name),on:[on],base:gearBase(p.base),out:'',was:'',set:p.queue?'':set}])[0];
}
/* The usual parts of a new bike, all at once: the kinds left ticked. since: they have been on it from the start, so what
   the bike did before the app is theirs too. Their ids. */
function gearAddSet(g,kinds,since){
  const h=gearGet(g); if(!h||h.k!=='thing'||h.out)return[];
  const list=(kinds||[]).filter((k,i,a)=>GEAR_KINDS[h.kind].parts.indexOf(k)>=0&&a.indexOf(k)===i);
  return list.length?gearPut(list.map((k,i)=>({id:uid(),k:'part',off:false,made:Date.now()+i,kind:k,name:'',on:[{g:g,from:'',to:''}],base:gearBase(since?h.base:null),out:'',was:''}))):[];
}
/* Something to be done to a thing or a part again and again; every: {m, v} or null for a counter with no reminder. */
function gearAddCare(of,p){
  const x=gearGet(of); if(!x||x.k==='care'||!p||!p.kind||(p.every&&!gearEvery(p.every)))return null;
  return gearPut([{id:uid(),k:'care',off:false,made:Date.now(),kind:p.kind,name:gearText(p.name),of:of,every:gearEvery(p.every),done:[]}])[0];
}
/* The sizes a maker prints on each kind, all optional, kept as the person typed them (Salomon prints a ski as
   «170 · 122-72-104 · R15»; a board as length and waist width; a boot by its mondo; a shoe by its EU size; a bike by frame
   and wheel). Text, never a number the app decides with. */
const GEAR_SIZES={ski:['len','waist','radius'],snowboard:['len','width'],skiboots:['mondo'],boardboots:['shoe'],snowboots:['mondo'],
  runshoes:['shoe'],hikeshoes:['shoe'],bikeshoes:['shoe'],bike:['frame','wheel'],trainer:[],other:[]};
const gearSize=(kind,p)=>{const o={};(GEAR_SIZES[kind]||[]).forEach(k=>{const v=gearText(p&&p[k]).slice(0,24);if(v)o[k]=v});return o};
/* What a form may change; anything else in the patch is left alone. */
function gearEdit(id,p){
  const x=gearGet(id); if(!x||!p)return false;
  const o=Object.assign({},x), has=k=>p[k]!==undefined;
  if(has('name')){if(x.k==='thing'&&!gearText(p.name))return false;o.name=gearText(p.name)}
  if(x.k!=='care'&&has('brand'))o.brand=gearText(p.brand);
  if(x.k!=='care'&&has('base'))o.base=gearBase(p.base);
  if(x.k==='thing'){
    if(has('from')){const w=p.from?gearWhen(p.from):'';if(w===null)return false;o.from=w.slice(0,10)}
    if(has('sports'))o.sports=gearSports(p.sports);
    if(has('note'))o.note=gearText(p.note);
    if(has('pic'))o.pic=p.pic||'';
    if(has('size'))o.size=gearSize(o.kind,p.size);
    /* the old shared snow boots become ski boots or snowboard boots, once the person says which; their sports follow */
    if(has('kind')&&p.kind!==x.kind){if(x.kind!=='snowboots'||['skiboots','boardboots'].indexOf(p.kind)<0)return false;o.kind=p.kind;o.sports=GEAR_KINDS[p.kind].sports.slice()}
  }
  if(x.k==='care'&&has('every')){if(p.every&&!gearEvery(p.every))return false;o.every=gearEvery(p.every)}
  gearPut([o]);
  /* a kind of sport taken off the thing takes its default with it */
  if(x.k==='thing')gearDefEnd(id,gearNow(),x.sports.filter(s=>o.sports.indexOf(s)<0));
  return true;
}
/* Done now, or on the day said: only this counter starts again. */
function gearCareDone(id,when){
  const c=gearGet(id), w=gearWhen(when); if(!c||c.k!=='care'||!w)return false;
  gearPut([Object.assign({},c,{done:(c.done||[]).filter(d=>d!==w).concat(w).sort()})]); return true;
}
const gearCareUndo=(id,when)=>{const c=gearGet(id);if(!c||c.k!=='care'||c.done.indexOf(when)<0)return false;gearPut([Object.assign({},c,{done:c.done.filter(d=>d!==when)})]);return true};
/* The mounts of a part with the last one ended at `w`. */
const gearUnmount=(x,w)=>(x.on||[]).map((o,i,a)=>i===a.length-1&&!o.to?Object.assign({},o,{to:w}):o);
const gearMountedFrom=x=>{const o=(x.on||[])[(x.on||[]).length-1];return o?o.to||o.from:''};
/* The old one goes to the history with its distance, the new one starts from nothing in its place, with the same reminders.
   The new part's id, or null. */
function gearReplace(id,p){
  const x=gearGet(id), w=gearWhen(p&&p.when), g=x&&x.k==='part'&&!x.out?gearHost(x):''; if(!gearGet(g)||!w||w<gearMountedFrom(x))return null;
  const nid=uid(), made=Date.now(), n=Object.assign({},x,{id:nid,made:made,name:p&&p.name!=null?gearText(p.name):x.name,on:[{g:g,from:w,to:''}],base:gearBase(p&&p.base),was:id});
  const mem=x.kind==='groupset'?gearSetOf(id).map(y=>Object.assign({},y,{set:nid})):[];
  gearPut([Object.assign({},x,{on:gearUnmount(x,w),out:w}),n].concat(mem,gearAll('care').filter(c=>c.of===id).map(c=>Object.assign({},c,{id:uid(),of:nid,done:[]}))));
  return nid;
}
/* To another thing with all it has done, or off ('') and kept. */
function gearMove(id,g,when){
  const x=gearGet(id), w=gearWhen(when), to=g?gearGet(g):null; if(!x||x.k!=='part'||x.out||!w||w<gearMountedFrom(x)||gearHost(x)===g||(g&&(!to||to.k!=='thing'||to.out)))return false;
  const mv=y=>Object.assign({},y,{on:gearUnmount(y,w).concat(g?[{g:g,from:w,to:''}]:[])});
  gearPut([mv(x)].concat(x.kind==='groupset'?gearSetOf(id).filter(y=>w>=gearMountedFrom(y)).map(mv):[])); return true;
}
/* Out of use: no longer offered and no longer a default, all it did stays. A retired part leaves its bike. */
function gearRetire(id,when){
  const x=gearGet(id), w=gearWhen(when); if(!x||x.k==='care'||x.out||!w||(x.k==='part'&&w<gearMountedFrom(x)))return false;
  gearPut([Object.assign({},x,{out:w},x.k==='part'?{on:gearUnmount(x,w)}:{})]);
  if(x.k==='thing')gearDefEnd(id,w);
  return true;
}
/* Back in use. Its defaults are not: what was done meanwhile was not done on it. */
const gearBack=id=>{const x=gearGet(id);if(!x||!x.out)return false;gearPut([Object.assign({},x,{out:''})]);return true};
/* Deleted: it is shown nowhere. The workouts stay, and a part that rode on it keeps the distance. */
function gearOff(id){
  const x=gearGet(id); if(!x)return false;
  gearPut([Object.assign({},x,{off:true})]); if(x.k==='thing')gearDefEnd(id,gearNow()); return true;
}

/* ---------- which thing a workout was done on ---------- */
const gearDefault=(type,slot)=>{const g=gearDefAt(gearDefs(),gearSlotKey(slot,type),gearNow());return g?gearGet(g):null};
/* The one new workouts of this kind take from now on; '' for none (slot 'foot': no footwear). Today's workouts that carry no time of day are held as
   they are first: the rule for them would otherwise hand them to the new default. */
function gearDefaultSet(type,g,when,slot){
  const x=g?gearGet(g):null, w=gearWhen(when); if(!w||(g&&(!x||x.k!=='thing'||x.out||x.sports.indexOf(type)<0)))return false;
  const s=x?gearSlot(x):slot||'', pin={};
  gearRides().forEach(r=>{const how=s?r.footHow:r.how;if(r.type===type&&r.date===w.slice(0,10)&&r.when.slice(11)==='23:59'&&(how==='def'||how===''))pin[gearSlotKey(s,r.key)]={g:s?r.foot:r.g}});
  if(Object.keys(pin).length)gearUseWrite(pin);
  gearWrite('def',{[gearSlotKey(s,type)+'|'+w]:{g:g||''}}); return true;
}
/* The defaults this thing holds at that moment, ended. */
function gearDefEnd(id,w,types){const D=gearDefs();Object.keys(D).forEach(k=>{const type=k.replace(/^foot\|/,''), slot=type===k?'':'foot';if((!types||types.indexOf(type)>=0)&&gearDefAt(D,k,w)===id)gearDefaultSet(type,'',w,slot)})}
/* What to offer for a workout of this kind, the main thing or the footwear: the default first, nothing retired. */
function gearFor(type,slot){const d=gearDefault(type,slot);return gearThings().filter(x=>x.sports.indexOf(type)>=0&&gearSlot(x)===(slot||'')).sort((a,b)=>(d&&b.id===d.id?1:0)-(d&&a.id===d.id?1:0))}
/* One workout or many at once. keys: of gearRides(); g: a thing, '' for none, null for back to the rules. Returns what
   gearAssignBack needs to undo it, or null. A thing knows its own place; for none or the rules, slot 'foot' is the footwear. */
function gearAssign(keys,g,slot){
  const x=g?gearGet(g):null, s=x?gearSlot(x):slot||'', R={}, o={}, was=[]; if(g&&(!x||x.k!=='thing'))return null;
  gearRides().forEach(r=>r.keys.forEach(k=>{R[k]=r}));
  (keys||[]).forEach(k=>{const r=R[k], id=r&&gearSlotKey(s,r.key);if(r&&!o[id]){was.push({key:id,g:(s?r.footHow:r.how)==='hand'?(s?r.foot:r.g):null});o[id]={g:g==null?null:g}}});
  if(was.length)gearUseWrite(o);
  return was;
}
function gearAssignBack(was){const o={};(was||[]).forEach(w=>{o[w.key]={g:w.g}});if(Object.keys(o).length)gearUseWrite(o)}
/* Taking a span of days when a thing is added (Ivan, 29 Dec: link a span of days, «все, що в мене є в аккаунті за цей
   період, повинно підв'язатися»): the workouts of its sports from `from` to `to` ('' for up to now) that no thing of its place
   carries yet and nobody has chosen for. One already on another thing, or said by hand, is never moved: it is only counted
   in busy. x: a thing, or {kind, sports} for one not saved yet. */
function gearSpan(x,from,to){
  const slot=gearSlot(Object.assign({k:'thing'},x)), sp=x&&x.sports||[], free=[]; let busy=0;
  if(!from)return{free:free,busy:0};
  gearRides().forEach(function(r){
    if(sp.indexOf(r.type)<0||r.date<from||(to&&r.date>to))return;
    if(slot?!r.foot&&r.footHow==='':!r.g&&r.how==='')free.push(r);else busy++;
  });
  return{free:free,busy:busy};
}
/* What an assignment would add to a thing, before it is made: the person's own «before the app» may already hold it. */
const gearAdds=(keys,g)=>gearSum(gearRides().filter(r=>!gearOn(r,g)&&r.keys.some(k=>(keys||[]).indexOf(k)>=0)));
/* The names in imported files nobody has matched yet: [{name, n, types, from, to}], the most used first. A workout with
   such a name takes no default: the file says it was another thing. */
function gearAsk(){
  const by={}; gearRides().forEach(function(r){
    if(r.how!=='ask')return; const k=gearNameKey(r.file), o=by[k]=by[k]||{name:r.file,n:0,types:[],from:r.date,to:r.date};
    o.n++;o.to=r.date;if(o.types.indexOf(r.type)<0)o.types.push(r.type);
  });
  return Object.keys(by).map(k=>by[k]).sort((a,b)=>b.n-a.n||(a.name<b.name?-1:1));
}
/* That name is this thing; '' for not one of mine, null to be asked again. */
function gearMatch(name,g){
  const k=gearNameKey(name), x=g?gearGet(g):null; if(!k||(g&&(!x||x.k!=='thing')))return false;
  gearWrite('name',{[k]:{g:g==null?null:g,n:gearText(name)}}); return true;
}
/* What each thing would lose if what a connected service brought went (data/links.js linkPurge), to be said before it goes:
   its workouts whole, and from a workout of another source the distance or the time it filled in. The most lost first. */
function gearLoses(p){
  const cut={}; (ST.activities||[]).forEach(function(a){
    const all=a.via===p, keys={}; (a.srcs||[]).forEach(s=>{if(s&&s.via===p)(s.keys||[]).forEach(k=>{keys[k]=1})});
    if(all||keys.dist||keys.dur)cut[a.id]={all:all,km:all||keys.dist,min:all||keys.dur};
  });
  return gearAll('thing').map(function(x){
    const l=gearRidesOf(x.id).filter(r=>!r.sess&&cut[r.id]), whole=l.filter(r=>cut[r.id].all), s=gearSum(l.map(r=>Object.assign({},r,{km:cut[r.id].km?r.km:0,min:cut[r.id].min?r.min:0})));
    return{id:x.id,km:s.km,h:s.h,n:whole.length,days:gearSum(whole).days};
  }).filter(o=>o.km||o.h||o.n).sort((a,b)=>b.km-a.km||b.h-a.h);
}
