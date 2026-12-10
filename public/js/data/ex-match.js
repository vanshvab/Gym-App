/* OVERHUMAN — which catalogue exercise a name in an import means
   Used by every import that brings exercise names: a program read off a
   photo or a text, logged workouts, later anything else. The rule is that
   nothing is substituted silently:

     exact    the same exercise — by the person's own earlier choice (alias),
              by Hevy's table, by the catalogue name, or by one of the
              person's own exercises with the same name. Green; goes through.
     similar  the catalogue holds something close. Up to three candidates,
              best first, and NO choice made: the row waits for the person.
     none     nothing close. The person picks one, or it becomes a new
              exercise of their own (with their confirmation).

   An AI model may add candidates by catalogue id; an id the catalogue does
   not hold is dropped, and a model's candidate is never "exact".

   When the person settles a row, the pair "this name = that exercise" is
   kept as their alias (ST.exAliases), so the next import matches it exactly.
   The alias is a decision a person made, so it carries `at`.

   Layer: data/ — reads the store and Hevy's table (data/hevy.js).
*/

/* Gym shorthand, read as the words it stands for. Order matters: "ez bar"
   before a lone "ez", "smith machine" before "smith". */
const EXM_ABBR=[
  [/\bdb\b|\bdbs\b|\bгантел[а-яіїєґ]*\b/gi,'dumbbell'],[/\bbb\b/gi,'barbell'],[/\bez\s*bar\b|\bez\b/gi,'ez bar'],
  [/\bkb\b/gi,'kettlebell'],[/\bsmith(?!\s*machine)\b/gi,'smith machine'],[/\bohp\b/gi,'overhead press'],
  [/\brdl\b/gi,'romanian deadlift'],[/\bsldl\b/gi,'stiff leg deadlift'],[/\bbw\b/gi,'bodyweight'],
  [/\bcgbp\b/gi,'close grip bench press'],[/\bt[-\s]?bar\b/gi,'t bar']];
const EXM_EQUIP=['barbell','dumbbell','cable','machine','smith machine','kettlebell','band','bodyweight','ez bar','trap bar'];
const EXM_CANDS=3, EXM_MIN=0.2;

/* The key an alias is stored under: case, accents, punctuation and
   repeated spaces do not make a different name. */
function exmKey(name){
  return fold(String(name||'')).replace(/[^a-z0-9а-яіїєґ]+/gi,' ').trim();
}
/* The ways the same name may be written: as given, with its shorthand
   spelled out, and with a leading equipment word moved into Hevy's bracket
   ("Dumbbell Bench Press" → "Bench Press (Dumbbell)"). */
function exmVariants(name){
  const n=String(name||'').replace(/\s+/g,' ').trim(); if(!n)return[];
  const out=[n];
  let x=n; EXM_ABBR.forEach(([re,w])=>{x=x.replace(re,w)}); x=x.replace(/\s+/g,' ').trim();
  if(x.toLowerCase()!==n.toLowerCase())out.push(x);
  out.slice().forEach(v=>{
    const lead=EXM_EQUIP.find(e=>v.toLowerCase().startsWith(e+' '));
    if(lead)out.push(v.slice(lead.length).trim()+' ('+lead.replace(/\b\w/g,c=>c.toUpperCase())+')');
  });
  return out.filter((v,i)=>out.findIndex(w=>w.toLowerCase()===v.toLowerCase())===i);
}
/* The person's alias for a name, if the exercise still exists. A read: it
   writes nothing (CLAUDE.md, "a reading does not write"). */
function exmAlias(name){
  const a=(ST.exAliases||{})[exmKey(name)];
  const ex=a&&a.id?exById(a.id):null;
  return ex||null;
}


/* Names programs use for a catalogue movement, written the author's way.
   Each is the SAME movement as the id beside it — what the author adds (a
   tempo, a pause, a partial, a grip note) is how the slot is done, and the
   slot keeps it; the catalogue does not grow a copy per spelling. Keyed by
   exmKey(), so case and punctuation never matter. A name that is a different
   movement (another prime mover) is a catalogue entry of its own instead. */
const EXM_SYN={
  '1 arm half kneeling lat pulldown':'s_single_arm_lat_pulldown','half kneeling 1 arm lat pulldown':'s_single_arm_lat_pulldown',
  '1 arm lat pull in':'s_single_arm_lat_pulldown',
  '45 hyperextension':'s_back_extension',
  'arm out single arm db row':'s_single_arm_dumbbell_row','elbows in 1 arm db row':'s_single_arm_dumbbell_row','kroc row':'s_single_arm_dumbbell_row',
  'bent over cable pec flye':'s_cable_fly','cable crossover ladder':'s_cable_fly',
  'bent over reverse db flye':'s_rear_delt_fly','db rear delt swing':'s_rear_delt_fly',
  'cable reverse flye':'s_cable_rear_delt_fly','reverse cable flye':'s_cable_rear_delt_fly','rear delt 45 cable flye':'s_cable_rear_delt_fly',
  'close grip barbell incline press':'s_close_grip_incline_barbell_press','close grip db incline press':'s_close_grip_incline_dumbbell_press',
  'close grip seated cable row':'s_seated_cable_row','lat focused cable row':'s_seated_cable_row',
  'concentration cable curl':'s_single_arm_cable_curl',
  'corpse crunch':'s_crunch',
  'cross body cable y raise':'s_cross_body_cable_y_raise','cross body cable y raise side delt':'s_cross_body_cable_y_raise',
  'cross body lat pull around':'s_cross_body_lat_pull_around',
  'cuffed behind the back lateral raise':'s_behind_the_back_cable_lateral_raise',
  'copenhagen hip adduction':'s_copenhagen_hip_adduction',
  'db calf jumps':'s_dumbbell_calf_jump','leg press calf jumps':'s_leg_press_calf_jump',
  'db floor skull crusher':'s_dumbbell_skull_crusher',
  'db scott curl':'s_dumbbell_preacher_curl','slow eccentric db scott curl':'s_dumbbell_preacher_curl',
  'decline plate weighted crunch':'s_decline_crunch',
  'dual cable triceps press':'s_triceps_pushdown',
  'dual handle lat pulldown':'s_lat_pulldown','omni grip lat pulldown':'s_lat_pulldown','overhand lat pulldown':'s_lat_pulldown',
  'ez bar modified bicep 21s':'s_21s_bicep_curl',
  'egyptian cable lateral raise':'s_cable_lateral_raise',
  'flat to incline db flye':'s_dumbbell_fly',
  'hammer cheat curl':'s_hammer_curl',
  'high bar box squat':'s_box_squat',
  'high incline smith machine press':'s_smith_machine_incline_press','low incline smith machine press':'s_smith_machine_incline_press',
  'low incline machine press':'s_incline_machine_press',
  'inverse db zottman curl':'s_zottman_curl','inverse zottman curl':'s_zottman_curl',
  'llpt plank':'s_plank',
  'larsen press':'s_feet_up_bench_press',
  'lean in constant tension db lateral raise':'s_leaning_lateral_raise',
  'med ball close grip pushup':'s_diamond_push_up',
  'n1 style cross body triceps extension':'s_single_arm_cable_pushdown','single arm tricep pressdown':'s_single_arm_cable_pushdown',
  'omni direction face pull':'s_face_pull',
  'omni grip machine chest supported row':'s_seated_machine_row','overhand machine row':'s_seated_machine_row',
  'omni grip pull up':'s_pull_up',
  'plate shrug':'s_dumbbell_shrug',
  'press around':'s_cable_chest_press',
  'reverse grip ez bar curl':'s_reverse_curl',
  'roman chair leg raise':'s_captains_chair_leg_raise',
  'seated db french press':'s_overhead_dumbbell_extension',
  'single arm cable tricep kickback':'s_cable_kickback',
  'standing db arnold press':'s_arnold_press','standing dumbbell arnold press':'s_arnold_press',
  'straight bar lat prayer':'s_straight_arm_pulldown',
  'super rom overhand cable row':'s_wide_grip_cable_row',
  'triceps diverging pressdown long rope or 2 ropes':'s_rope_pushdown',
  'wide grip band assisted pull up':'s_band_assisted_pull_up',
  'wide grip t bar row':'s_t_bar_row'
};
function exmSyn(name){
  const id=EXM_SYN[exmKey(String(name||'').replace(/\([^)]*\)/g,' '))]||EXM_SYN[exmKey(name)];
  return id?exById(id):null;
}

/* name → {status:'exact'|'similar'|'none', ex, how, cands:[ex…]}
   opt.aiIds: catalogue ids a model suggested for this name. */
function matchExercise(name,opt){
  opt=opt||{};
  const n=String(name||'').trim();
  if(!n)return{status:'none',ex:null,how:null,cands:[]};
  const al=exmAlias(n);
  if(al)return{status:'exact',ex:al,how:'alias',cands:[]};
  const sy=exmSyn(n);
  if(sy)return{status:'exact',ex:sy,how:'known',cands:[]};
  const vs=exmVariants(n);
  for(const v of vs){
    const hv=typeof matchHevy==='function'?matchHevy(v):null;
    if(hv&&hv.ex){const own=allEx().find(e=>e.name===hv.ex.name)||hv.ex;return{status:'exact',ex:own,how:'hevy',cands:[]}}
    const byName=findExByName(v);
    if(byName)return{status:'exact',ex:byName,how:'name',cands:[]};
  }
  /* candidates: the model's (only ids the catalogue holds), then the search */
  const cands=[];
  const add=e=>{if(e&&cands.indexOf(e)<0&&cands.length<EXM_CANDS)cands.push(e)};
  (Array.isArray(opt.aiIds)?opt.aiIds:[]).forEach(id=>add(typeof id==='string'?exById(id):null));
  const idx=e=>{const i=CAT.indexOf(e);return i<0?9999:i};
  const seen=new Set(), ranked=[];
  vs.forEach(v=>{
    let pool=searchPass(allEx(),fold(v),false);
    if(!pool.length)pool=searchPass(allEx(),fold(v.replace(/\(.*?\)/g,' ')),true);
    pool.slice(0,16).forEach(e=>{if(seen.has(e))return;seen.add(e);ranked.push({e:e,s:Math.round(piFit(v,e)*20)/20})});
  });
  ranked.sort((x,y)=>y.s-x.s||idx(x.e)-idx(y.e)).filter(r=>r.s>EXM_MIN).forEach(r=>add(r.e));
  if(cands.length)return{status:'similar',ex:null,how:null,cands:cands};
  return{status:'none',ex:null,how:null,cands:[]};
}

/* The person settled a row: remember it for every later import. */
function rememberExAlias(name,exId){
  const k=exmKey(name); if(!k||!exId||!exById(exId))return false;
  ST.exAliases=ST.exAliases||{};
  const was=ST.exAliases[k];
  if(was&&was.id===exId)return true;
  ST.exAliases[k]={id:exId,at:Date.now()};
  return save();
}
