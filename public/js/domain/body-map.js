/* OVERHUMAN — the body map, the part that has no pixels in it.
   Which drawn layer belongs to which of our muscle groups, and how hard a
   layer should be lit given the sets logged against that group this week.

   Nothing here touches the DOM, and nothing here knows what SVG is: the
   whole file is a dictionary and two pure functions, so the same logic can
   be written out again in Swift or Kotlin without being rewritten.
   Rendering lives in ui/body.js.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- layer names to our groups ----------

   The designer's layers are named anatomically; our groups are the ones the
   volume engine plans with (MEV/MAV/MRV per group in muscles.js). Where the
   two disagree, our groups win — a picture that lights a muscle we do not
   count would be lighting nothing the app can measure.

   What that meant in practice, every deviation from the dictionary as handed
   over, so none of it is silent:

     infraspinatus_*, teres-minor_*  ->  cuff, not back.
       Both are rotator cuff. We plan the cuff apart from the back, with its
       own low ceiling, precisely because it is trained for shoulder health
       and not for size. teres-MAJOR is not a cuff muscle and stays on back.

     tibialis_*  ->  tibialis, not calves.
       We track the front of the shin separately; folding it into calves
       would make a calf raise light the muscle it does not train.

     neck_*  ->  neck, not neutral.
       The dictionary said the neck is never lit. We do count neck sets and
       the group has its own landmarks, so a neck day now shows up. Say the
       word and it goes back to permanently neutral.

     delt-front_*, delt-rear_*  ->  fdelt, rdelt AND sdelt.
       The frames carry two deltoid shapes. We plan three groups, and the
       side delts are the largest of the three (MAV 24, MRV 30) — leaving
       them unmapped would mean a shoulder that stays dark through every
       lateral raise he does. Until the file has a delt-side_* vector, side
       delt volume lights the two shapes there are. Worth asking the designer
       for the third shape; then this line gets shorter.

     glutes_*  ->  glutes AND abduct.
       Same problem: no separate gluteus medius/minimus shape exists. The
       abduction work lights the glute shape.

     rhomboids_*  ->  traps, as handed over.

     soleus  ->  removed from calves.
       A name nothing is drawn under. The female frame names the shin
       muscles soleus-inner_R/_L and soleus-outer_R/_L, the male one
       calf-inner, calf-outer and gastrocnemius-inner, -outer; a bare
       "soleus" layer exists in neither, so the entry lit nothing and only
       hid the fact that it lit nothing. The two real names stay on calves.

   Layers in no group at all: only the silhouette, which is never lit. The
   verification in test/body.test.js prints anything else that falls through.

   One layer may serve several groups (the two cases above), so the dictionary
   runs group -> layers and the renderer takes, for each layer, the strongest
   of the groups that claim it. */
const BODY_LAYERS={
  chest:   ['chest'],
  traps:   ['traps','rhomboids'],
  back:    ['lats','lats-upper','lats-mid','lats-lower','teres-major'],
  erectors:['erector-spinae'],
  cuff:    ['infraspinatus','teres-minor'],
  fdelt:   ['delt-front'],
  rdelt:   ['delt-rear'],
  sdelt:   ['delt-front','delt-rear'],
  biceps:  ['biceps','brachialis'],
  triceps: ['triceps','triceps-lateral','triceps-long','elbow'],
  forearm: ['forearm-inner','forearm-outer'],
  abs:     ['abs','abs-lower'],
  obliques:['obliques','serratus'],
  glutes:  ['glutes'],
  abduct:  ['glutes'],
  quads:   ['vastus-lateralis','vastus-medialis','rectus-femoris'],
  adduct:  ['adductors','adductor-magnus'],
  hams:    ['biceps-femoris','semitendinosus','semitendinosus-lower',
            'semimembranosus','hamstrings-lower'],
  calves:  ['calf-inner','calf-outer','gastrocnemius','gastrocnemius-inner',
            'gastrocnemius-outer','soleus-inner','soleus-outer'],
  tibialis:['tibialis'],
  neck:    ['neck'],
  neckflex:['neck']
};

/* A layer name without the things that do not change which muscle it is:
   the anatomical side (_R, _L, the one _R2 in the female silhouette, and
   _center for the piece that sits on neither side) and the numbering of a
   muscle drawn as several pieces (abs-1..4, erector-spinae-1..3,
   lats-mid-1..3). What is left is the muscle's own name, so
   "semitendinosus-lower_R" stays distinct from "semitendinosus_R" and
   "biceps-femoris_L" never collides with "biceps_L". */
function bodyBase(id){
  return String(id).replace(/_(?:R|L|center)\d*$/,'').replace(/-\d+$/,'');
}

/* The reverse index, built once: base name -> the groups that claim it. */
const BODY_OF=(function(){
  const m={};
  Object.keys(BODY_LAYERS).forEach(function(g){
    BODY_LAYERS[g].forEach(function(b){(m[b]=m[b]||[]).push(g)});
  });
  return m;
})();

/* The groups a drawn layer belongs to; empty for anything unmapped. */
function bodyGroups(id){ return BODY_OF[bodyBase(id)]||[] }

/* ---------- how hard to light it ----------

   Four bands against the landmarks, because the question the picture answers
   is not "how many sets" (the chart says that) but "is this group being
   trained enough": under MEV is maintenance at best, MEV to MAV is the
   productive middle, MAV to MRV is the top of the useful range, and over MRV
   is past what he recovers from. The last one is not a darker shade of the
   same thing — it is the only band that means stop, so it gets a state of
   its own and the renderer outlines it instead of just filling it harder. */
const BODY_BANDS=[
  {k:'low',  o:0.55},   /* something, but under MEV */
  {k:'mev',  o:0.72},   /* MEV .. MAV */
  {k:'mav',  o:0.88},   /* MAV .. MRV */
  {k:'over', o:1,  over:1} /* above MRV */
];

/* DIRECT sets -> band for one group, with the same edges as the volume bars
   (training.js volStatus: under MEV · MEV to MAV · past MAV to MRV · past MRV),
   so the picture and the bars beside it never read one week two ways. A
   landmark of 0 is a landmark (RP: glutes grow on indirect work, MEV 0), not
   a missing one — `L.mev||4` drew two glute sets "under MEV" (algorithm audit
   A1, P1-1). Returns null when the group was not trained at all. */
function bodyBand(k,sets){
  const n=+sets||0; if(!(n>0))return null;
  const L=(typeof lm==='function'&&lm(k))||null;
  if(!L)return BODY_BANDS[1];
  if(n>L.mrv)  return BODY_BANDS[3];
  if(n>L.mav)  return BODY_BANDS[2];
  if(n>=L.mev) return BODY_BANDS[1];
  return BODY_BANDS[0];
}

/* Every group that has a drawn layer, for the tests and for a legend. */
function bodyDrawn(){ return Object.keys(BODY_LAYERS) }

/* Any layer in a figure that no group claims. The verification calls this
   with the data modules; it should only ever return the silhouette. */
function bodyUnmapped(fig){
  const out=[];
  ['f','b'].forEach(function(part){
    Object.keys((fig&&fig[part])||{}).forEach(function(id){
      if(!bodyGroups(id).length)out.push(id);
    });
  });
  return out;
}
