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
  const r=(en&&en.rest>0)?en.rest:((ST.settings&&ST.settings.rest)||150);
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
    const ex=exById(en.exId); if(!ex)return;
    const fresh=ex.pri.some(k=>!seen[k]);
    if(fresh&&warmHeavy(ex))out.push(i);
    ex.pri.forEach(k=>{seen[k]=1});
  });
  return out;
}
