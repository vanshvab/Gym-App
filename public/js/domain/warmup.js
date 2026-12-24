/* OVERHUMAN — warm-up sets before the first heavy lift of a muscle
   Layer rule: files under domain/ never touch the DOM.

   A heavy lift is a loaded compound (weight × reps, counted as volume). Before
   the first one that trains a muscle not yet worked today, two or three
   ramping sets go in front of the working sets: lighter weight, fewer reps as
   it climbs, so the first working set is not the first heavy rep of the day.
   They are marked warm-up, so they count towards nothing — not weekly volume
   against MEV/MRV, not stimulus, not the progression (stimulus.js isWork).

   The ramp follows the common evidence-based practice (e.g. Nippard; RP: as
   few and as light as gets the lifter ready):
     working weight 60 kg or more  → 40 % × 8, 60 % × 5, 80 % × 3
     under 60 kg                   → 50 % × 8, 75 % × 4
   each rounded to what the gym loads, never under an empty bar for a bar
   lift, never as heavy as the working weight, and no two the same. A barbell
   warm-up is a load this gym's bar and plates make exactly (plates.js
   plateNearest, the lifter's own gym record); anything else rounds to the
   usual step (meso.js roundLoad). Switched off with settings.autoWarm ===
   false.

   Each set the ramp makes carries `gw`, the weight the app chose. The set
   check (validate.js) does not question a number the app chose itself: a
   27.5 kg warm-up before 70 kg was flagged as "not on your 5 kg step". */

const WARM_HEAVY_KG=60;
const WARM_STEPS_HEAVY=[[0.4,8],[0.6,5],[0.8,3]];
const WARM_STEPS_LIGHT=[[0.5,8],[0.75,4]];
const WARM_BAR={barbell:20,smith:20};

/* The rest after a warm-up set. A ramp set is light, so the pause is short:
   half the working rest, rounded to 15 s, never under 60 s nor over 90 s
   (Ivan, 7 Dec: a rest after EVERY set, 60–90 s after a warm-up; the usual
   short pauses of a ramp, Nippard / RP). A rest the lifter set for this
   movement's warm-ups (en.wrest) wins. */
const WARM_REST_MIN=60, WARM_REST_MAX=90;
function warmRest(en){
  if(en&&en.wrest>0)return en.wrest;
  const r=restFor(en);
  return Math.min(WARM_REST_MAX,Math.max(WARM_REST_MIN,Math.round(r/2/15)*15));
}

const autoWarmOn=()=>!(ST.settings&&ST.settings.autoWarm===false);

/* The ramp for a working weight W on movement ex: [{w, reps}]. */
function warmupRamp(W,ex){
  if(!(W>0)||!ex)return[];
  const G=ex.eq==='barbell'?plateGym():null;
  const bar=G?G.bar:(WARM_BAR[ex.eq]||0), out=[];
  (W>=WARM_HEAVY_KG?WARM_STEPS_HEAVY:WARM_STEPS_LIGHT).forEach(([p,reps])=>{
    let w=G?plateNearest(W*p,G.bar,G.plates):roundLoad(W*p);
    if(bar&&w<bar)w=bar;
    if(!(w>0)||w>=W)return;
    if(out.length&&out[out.length-1].w===w)return;
    out.push({w,reps});
  });
  return out;
}
/* Is this movement a heavy lift that earns a warm-up? */
const warmHeavy=ex=>!!ex&&ex.t==='compound'&&exTrack(ex)==='wr'&&exCountsVolume(ex);

/* Which entries of a workout, in order, get a warm-up: a heavy lift that
   trains at least one muscle no earlier movement of the workout trained. */
function warmupTargets(entries){
  const seen={}, out=[];
  (entries||[]).forEach((en,i)=>{
    const ex=exById(en.exId); if(!ex||en.pain)return;   // an empty place warms nothing up
    const fresh=ex.pri.some(k=>!seen[k]);
    if(fresh&&warmHeavy(ex))out.push(i);
    ex.pri.forEach(k=>{seen[k]=1});
  });
  return out;
}

/* ---------- the warm-up before a day, and the cool-down after it ----------
   Ivan, 15 Dec: «Може під кожне тренування пропонувати людині робити
   заминку-розминку, якщо вона не передбачена. Якщо людина хоче, вона
   приймає, якщо не хоче, вона відкидає. Тобто питання не повторюється.»
   Then: «Розігрій ноги, можеш використовувати присідання, розігрій
   суглоби … пограйся суглобами, може трошки потягнись або не тягнись
   взагалі, тому що у тебе важка вага … якщо присід першим, прес не качаємо
   перед присідом … якась така закономірність, яка базується науково.»
   And «І це має бути під кожен план»: so everything here reads a day's
   movements and their order and nothing else — no plan kind, no source.
   A library program, a plan built by hand, an import, an AI draft and a
   rebuilt week all end as days of slots with an exId.

   The answer to "add a warm-up and cool-down?" is ST.settings.warmCool:
   true or false once answered (a value, synced per field by data/sync.js
   SYNC_FIELDS 'settings', which records when it was answered), missing only
   while it has never been asked.

   What a warm-up is worth (docs/science/sources.md S26): it improves
   performance (Fradkin 2010, 79 % of the criteria; McGowan 2015). A short
   general part, longer before a heavy lower-body day, then the ramp-up sets
   of the first heavy lift (warmupRamp above — not duplicated here).
   Stretching on the move; a static hold kept under 60 s per muscle, since
   longer holds cost strength and power (Behm 2016; Chaabene 2019). A
   cool-down does not prevent next-day soreness or speed recovery (Van Hooren
   & Peake 2018): it is offered for comfort only. */

/* Minutes of the general part: 5 before most days, 10 before a day whose
   first heavy lift is a lower-body one; the cool-down 5.
   @source S33 */
const WC_GEN_MIN=5, WC_GEN_LOWER_MIN=10, WC_COOL_MIN=5;
/* A static stretch held this long or longer per muscle lowers strength.
   @source S33 */
const WC_STATIC_MAX_S=60;

/* Which part of the body a muscle asks to warm up. Abs, neck and the rotator
   cuff ask for nothing of their own here. */
const WADV_REGION={quads:'legs',hams:'legs',glutes:'legs',calves:'legs',adduct:'legs',abduct:'legs',tibialis:'legs',
  erectors:'hinge',chest:'push',fdelt:'push',sdelt:'push',triceps:'push',
  back:'pull',rdelt:'pull',biceps:'pull',traps:'pull',forearm:'pull'};
const WADV_ORDER=['legs','hinge','push','pull'];
const WADV_KEY={legs:'wadv.legs',hinge:'wadv.hinge',push:'wadv.push',pull:'wadv.pull'};
const WADV_LOWER={quads:1,hams:1,glutes:1,calves:1,adduct:1,abduct:1,erectors:1};
const WADV_FREE={barbell:1,dumbbell:1,kettlebell:1,smith:1};
const wadvLower=ex=>!!ex&&ex.pri.some(k=>WADV_LOWER[k]);

/* The day's movements, as exIds in order, from a plan day ({slots}) or a
   running workout ({entries}) or a plain list. Unknown ids are dropped. */
function wadvMoves(day){
  const list=Array.isArray(day)?day:((day&&(day.slots||day.entries))||[]);
  return list.map(x=>typeof x==='string'?x:(x&&x.exId)).map(id=>exById(id)).filter(ex=>ex&&Array.isArray(ex.pri)&&
    !(typeof bodyBlocked==='function'&&bodyBlocked(ex.id)));   // nothing is warmed up for a movement whose place is empty
}

/* The advice for one day: a few keyed lines, each {k, p}, in the order they
   are read. p holds numbers and exIds; the screen turns the ids into names.
   An empty day, or one whose movements train no muscle, says nothing. */
function warmupAdvice(day){
  const ex=wadvMoves(day).filter(e=>exCountsVolume(e)&&e.pri.length);
  if(!ex.length)return{min:0,lines:[],regions:[]};
  const regions={};
  ex.forEach(e=>{
    const ks=e.t==='compound'?e.pri.concat(e.sec||[]):e.pri;
    ks.forEach(k=>{if(WADV_REGION[k])regions[WADV_REGION[k]]=1});
  });
  const heavy=ex.filter(warmHeavy), first=heavy[0]||null;
  const lowerDay=!!first&&wadvLower(first);
  const min=lowerDay?WC_GEN_LOWER_MIN:WC_GEN_MIN;
  const regs=WADV_ORDER.filter(r=>regions[r]);
  const lines=[{k:lowerDay?'wadv.genLower':'wadv.gen',p:{min}}];
  regs.forEach(r=>lines.push({k:WADV_KEY[r],p:{}}));
  if(first)lines.push({k:'wadv.ramp',p:{ex:first.id}});
  lines.push(heavy.length?{k:'wadv.stretchHeavy',p:{sec:WC_STATIC_MAX_S}}:{k:'wadv.stretch',p:{}});
  /* The order, from the day's own sequence. Each is said once, for the first
     pair found, and only where the day holds it. */
  const at=e=>ex.indexOf(e);
  const lift=ex.find(e=>warmHeavy(e)&&wadvLower(e)&&WADV_FREE[e.eq]);
  const core=lift&&ex.find(e=>at(e)<at(lift)&&e.pri.some(k=>k==='abs'||k==='obliques'));
  if(core)lines.push({k:'wadv.coreFirst',p:{a:core.id,b:lift.id}});
  let pre=null;
  ex.some((a,i)=>a.t==='isolation'&&ex.slice(i+1).some(b=>{
    if(b.t==='compound'&&a.pri.some(k=>k!=='abs'&&k!=='obliques'&&b.pri.indexOf(k)>=0)){pre={a:a.id,b:b.id};return true}
    return false}));
  if(pre)lines.push({k:'wadv.preEx',p:pre});
  const grip=ex.find(e=>e.pri.indexOf('forearm')>=0);
  const pull=grip&&ex.find(e=>at(e)>at(grip)&&e.t==='compound'&&e.pri.some(k=>k==='back'||k==='hams'||k==='traps'));
  if(pull)lines.push({k:'wadv.gripFirst',p:{a:grip.id,b:pull.id}});
  return{min,lines,regions:regs};
}

/* Does the day already hold a warm-up or a cool-down? A movement that is the
   warm-up or the cool-down by name in the catalogue, or a block of time or a
   cardio machine first (a warm-up) or last (a cool-down). */
const WC_WARM_ID='s_warm_up', WC_COOL_ID='s_cool_down';
const wcTimed=ex=>!!ex&&!exCountsVolume(ex);
function wcHas(day){
  const list=Array.isArray(day)?day:((day&&(day.slots||day.entries))||[]);
  const ids=list.map(x=>typeof x==='string'?x:(x&&x.exId));
  const warm=ids.indexOf(WC_WARM_ID)>=0||(ids.length>0&&wcTimed(exById(ids[0])));
  const cool=ids.indexOf(WC_COOL_ID)>=0||(ids.length>1&&wcTimed(exById(ids[ids.length-1])));
  return{warm,cool};
}
/* null: never asked; true / false: the answer. */
const wcChoice=()=>{const v=ST.settings&&ST.settings.warmCool;return v===true||v===false?v:null};
