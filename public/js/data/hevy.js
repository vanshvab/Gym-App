/* OVERHUMAN — workouts from a file, and the ledger of imports
   Reads a workout export — Hevy's, and any other the format table or a taught
   mapping describes: sessions, warm-ups, supersets, RPE. Resolves movement
   names against the catalogue. Keeps the ledger every import writes into, so
   that any one of them can be taken back.
   Which file is which, and the way in, are data/import.js and
   ui/screen-import.js; reading a table is domain/imports.js.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   Hevy › Settings › Export Data
   Columns: title, start_time, end_time, description, exercise_title,
   superset_id, exercise_notes, set_index, set_type, weight_kg, reps,
   distance_km, duration_seconds, rpe
   ============================================================ */

/* Hevy writes names like "Bench Press (Barbell)" — the catalogue does not.
   Two keys are taken from every title, because the bracket is not decoration:

     fullKey  every word, bracket included — "shrug smith machine"
     normName the bracket thrown away      — "shrug"

   Matching on normName alone is what broke the first import. Four kinds of
   shrug — Smith, cable, dumbbell, machine — all reduce to "shrug", so the
   first one imported swallowed the other three and 147 sets of Smith shrugs
   ended up in one history with cable shrugs. A weight progression read off
   that history is not wrong by a little; it is meaningless. The same went for
   the Smith calf raise landing on the machine calf raise, and the barbell
   preacher curl landing on the machine one.                                */
function normName(s){
  return String(s||'').replace(/\([^)]*\)/g,' ').replace(/[^a-zа-яїієґ0-9 ]/gi,' ')
    .replace(/\s+/g,' ').trim().toLowerCase();
}
function fullKey(s){
  return String(s||'').replace(/[^a-zа-яїієґ0-9 ]/gi,' ').replace(/\s+/g,' ').trim().toLowerCase();
}
/* What the bracket says about equipment. null means it says something else —
   "(Weighted)" and "(Assisted)" describe load, not a machine. */
const HEVY_EQ={barbell:'barbell',dumbbell:'dumbbell',machine:'machine',cable:'cable',
  smith:'smith','smith machine':'smith',bodyweight:'bodyweight',band:'band',
  kettlebell:'kettlebell',plate:'plate','machine plates':'machine'};
function hevyEquip(title){
  const m=/\(([^)]*)\)/.exec(String(title||''));
  if(!m)return null;
  const k=m[1].replace(/[^a-z ]/gi,' ').replace(/\s+/g,' ').trim().toLowerCase();
  return HEVY_EQ[k]||null;
}

/* Hevy's name for a movement, and ours. A value is either the catalogue name
   or [name, variation]. Keyed by fullKey, so the bracket matters.

   Where Hevy splits a movement by grip or handle and we treat that as a
   variation of one movement, the variation rides along: the V handle row and
   the wide bar row are one cable row with two handles, and the history stays
   in one place while still being splittable.                               */
const HEVY_ALIAS={
  'chin up assisted':'Assisted Chin Up',
  'chin up weighted':'Weighted Chin Up',
  'pull up weighted':'Weighted Pull Up',
  'push up weighted':'Weighted Push Up',
  'crunch weighted':'Weighted Crunch',
  'deadlift trap bar':'Trap Bar Deadlift',
  'band pullaparts':'Band Pull Apart',
  'bench press smith machine':'Smith Machine Bench Press',
  'bench press wide grip barbell':'Wide Grip Bench Press',
  'bent over row dumbbell':'Bent Over Dumbbell Row',
  'bent over row band':'Band Row',
  'bicep curl machine':'Machine Biceps Curl',
  'bulgarian split squat barbell':'Barbell Bulgarian Split Squat',
  'butterfly pec deck':'Pec Deck',
  'chest dip assisted':'Assisted Dip',
  'chest dip weighted':'Weighted Dip',
  'chest fly dumbbell':'Dumbbell Fly',
  'chest fly machine':'Pec Deck',
  'clamshell':'Banded Clamshell',
  'crunch machine':'Machine Crunch',
  'deadlift dumbbell':'Dumbbell Deadlift',
  'decline bench press dumbbell':'Decline Dumbbell Press',
  'decline bench press machine':'Decline Machine Press',
  'decline bench press smith machine':'Smith Machine Decline Press',
  'dumbbell squeeze press':'Squeeze Press',
  'hex press dumbbell':'Squeeze Press',
  'fire hydrants':'Fire Hydrant',
  'floor press dumbbell':'Dumbbell Floor Press',
  'flutter kicks':'Flutter Kick',
  'glute bridge barbell':'Barbell Glute Bridge',
  'glute kickback machine':'Machine Glute Kickback',
  'rear kick machine':'Machine Glute Kickback',
  'hammer curl cable':'Rope Hammer Curl',
  'rope cable curl':'Rope Hammer Curl',
  'hip abduction cable':'Cable Hip Abduction',
  'hip adduction cable':'Cable Hip Adduction',
  'hip thrust dumbbell':'Dumbbell Hip Thrust',
  'hip thrust smith machine':'Smith Machine Hip Thrust',
  'incline chest fly dumbbell':'Incline Dumbbell Fly',
  'incline chest press machine':'Incline Machine Press',
  'kettlebell shoulder press':'Kettlebell Press',
  'lat pulldown band':'Band Pulldown',
  'lateral band walks':'Banded Lateral Walk',
  'lateral raise band':'Band Lateral Raise',
  'lateral raise machine':'Machine Lateral Raise',
  'lunge':'Bodyweight Lunge',
  'lunge dumbbell':'Dumbbell Lunge',
  'meadows rows barbell':'Meadows Row',
  'nordic hamstrings curls':'Nordic Curl',
  'pike pushup':'Pike Push Up',
  'plate press':'Svend Press',
  'plate squeeze svend press':'Svend Press',
  'preacher curl dumbbell':'Dumbbell Preacher Curl',
  'pull up band':'Band Assisted Pull Up',
  'pullover dumbbell':'Dumbbell Pullover',
  'pullover machine':'Machine Pullover',
  'rear delt reverse fly machine':'Reverse Pec Deck',
  'reverse curl cable':'Cable Reverse Curl',
  'reverse grip triceps pushdown':'Reverse Grip Pushdown',
  'reverse lunge barbell':'Barbell Reverse Lunge',
  'romanian deadlift dumbbell':'Dumbbell Romanian Deadlift',
  'romanian deadlift smith machine':'Smith Machine Romanian Deadlift',
  'deadlift smith machine':'Smith Machine Romanian Deadlift',
  'seal row dumbbell':'Chest Supported Dumbbell Row',
  'seated dip machine':'Machine Triceps Dip',
  'seated row machine':'Seated Machine Row',
  'seated overhead press dumbbell':'Seated Dumbbell Shoulder Press',
  'overhead press dumbbell':'Seated Dumbbell Shoulder Press',
  'overhead press smith machine':'Smith Machine Shoulder Press',
  'standing military press barbell':'Overhead Press',
  'shrug barbell':'Barbell Shrug',
  'side bend':'Dumbbell Side Bend',
  'side bend dumbbell':'Dumbbell Side Bend',
  'single arm curl cable':'Single Arm Cable Curl',
  'single leg extensions':'Single Leg Extension',
  'single leg standing calf raise':'Single Leg Calf Raise',
  'split squat dumbbell':'Dumbbell Split Squat',
  'squat bodyweight':'Bodyweight Squat',
  'squat dumbbell':'Dumbbell Squat',
  'squat machine':'Machine Squat',
  'standing calf raise barbell':'Barbell Calf Raise',
  'standing calf raise dumbbell':'Dumbbell Calf Raise',
  'standing leg curls':'Standing Leg Curl',
  'standing y raise cable':'Cable Y Raise',
  'chest supported y raise dumbbell':'Prone Y Raise',
  'step up':'Dumbbell Step Up',
  'straight leg deadlift':'Stiff Leg Deadlift',
  'triceps extension cable':'Overhead Cable Extension',
  'triceps extension dumbbell':'Overhead Dumbbell Extension',
  'triceps extension barbell':'Overhead EZ Bar Extension',
  'seated triceps press':'Overhead EZ Bar Extension',
  'triceps kickback dumbbell':'Dumbbell Kickback',
  'upright row barbell':'Barbell Upright Row',
  'upright row cable':'Cable Upright Row',
  'upright row dumbbell':'Dumbbell Upright Row',
  'wide pull up':'Wide Grip Pull Up',
  'push up close grip':'Diamond Push Up',
  'jackknife sit up':'V Up',
  'iso lateral high row machine':'Machine High Row',
  'iso lateral low row':'Machine Low Row',
  'squat row':'Machine Low Row',
  'lying neck curls':'Neck Curl',
  'lying neck extension':'Neck Extension',
  'rope straight arm pulldown':'Straight Arm Pulldown',
  'single arm cable crossover':'Cable Fly',
  'seated chest flys cable':'Cable Fly',
  'low cable fly crossovers':'Low-to-High Cable Fly',
  'triceps pressdown':'Triceps Pushdown',
  'frog pumps dumbbell':'Frog Pump',
  'incline push ups':'Incline Push Up',
  'kneeling push up':'Knee Push Up',
  'lateral leg raises':'Side Lying Hip Abduction',
  'assisted pistol squats':'Assisted Pistol Squat',
  'ball slams':'Ball Slam',
  'behind the back wrist curl barbell':'Behind the Back Wrist Curl',
  'bench press cable':'Cable Bench Press',
  'bent over row smith machine':'Smith Machine Bent Over Row',
  'bicep curl suspension':'Suspension Biceps Curl',
  'burpee broad jumps':'Burpee Broad Jump',
  'cable core pallof press':'Cable Pallof Press',
  'chest fly band':'Band Chest Fly',
  'chest fly suspension':'Suspension Chest Fly',
  'chest press band':'Band Chest Press',
  'clap push ups':'Clap Push Up',
  'deadlift band':'Band Deadlift',
  'decline chest fly dumbbell':'Decline Dumbbell Fly',
  'feet up bench press barbell':'Feet Up Bench Press',
  'frog jumps':'Frog Jump',
  'front raise band':'Band Front Raise',
  'front raise suspension':'Suspension Front Raise',
  'gorilla row kettlebell':'Gorilla Row',
  'hammer curl band':'Band Hammer Curl',
  'jack knife suspension':'Suspension Jack Knife',
  'kettlebell turkish get up':'Turkish Get Up',
  'kneeling pulldown band':'Kneeling Band Pulldown',
  'leg press horizontal machine':'Horizontal Leg Press',
  'lunge barbell':'Barbell Lunge',
  'low row suspension':'Suspension Low Row',
  'overhead curl cable':'Overhead Cable Curl',
  'partial glute bridge barbell':'Partial Glute Bridge',
  'pinwheel curl dumbbell':'Pinwheel Curl',
  'plank pushup':'Plank Push Up',
  'ring dips':'Ring Dip',
  'russian twist bodyweight':'Bodyweight Russian Twist',
  'scapular pull ups':'Scapular Pull Up',
  'seated cable row bar grip':'Straight Bar Cable Row',
  'seated wrist curl barbell':'Seated Barbell Wrist Curl',
  'single arm landmine press barbell':'Single Arm Landmine Press',
  'single leg hip thrust dumbbell':'Single Leg Dumbbell Hip Thrust',
  'spider curl barbell':'Barbell Spider Curl',
  'squat band':'Band Squat',
  'squat suspension':'Suspension Squat',
  'standing cable glute kickbacks':'Standing Cable Glute Kickback',
  'sternum pull up gironda':'Sternum Pull Up',
  'sumo squat barbell':'Barbell Sumo Squat',
  'sumo squat kettlebell':'Kettlebell Sumo Squat',
  'thruster kettlebell':'Kettlebell Thruster',
  'triceps extension suspension':'Suspension Triceps Extension',
  'wide elbow triceps press dumbbell':'Wide-Elbow Triceps Press',
  'bench press dumbbell':'Dumbbell Bench Press',
  'front raise barbell':'Barbell Front Raise',
  'front raise cable':'Cable Front Raise',
  'lateral raise cable':'Cable Lateral Raise',
  'reverse curl dumbbell':'Dumbbell Reverse Curl',
  'behind the back curl cable':'Bayesian Curl',
  'bench press close grip barbell':'Close Grip Bench Press',
  'bent over row barbell':'Barbell Row',
  'bicep curl barbell':'Barbell Curl',
  'bicep curl cable':'Cable Curl',
  'bicep curl dumbbell':'Dumbbell Curl',
  'cable fly crossovers':'Cable Fly',
  'calf press machine':'Leg Press Calf Raise',
  'chest dip':'Dip',
  'chest press machine':'Machine Chest Press',
  'chest supported incline row dumbbell':'Chest Supported Dumbbell Row',
  'dumbbell row':'Single Arm Dumbbell Row',
  'ez bar biceps curl':'EZ Bar Curl',
  'hip abduction machine':'Hip Abduction Machine',
  'hip adduction machine':'Hip Adduction Machine',
  'hip thrust machine':'Machine Hip Thrust',
  'incline bench press barbell':'Incline Barbell Press',
  'incline bench press dumbbell':'Incline Dumbbell Press',
  'incline bench press smith machine':'Smith Machine Incline Press',
  'lat pulldown close grip cable':'Close Grip Lat Pulldown',
  'lat pulldown machine':'Iso-Lateral Lat Pulldown',
  'lying neck curls weighted':'Neck Curl',
  'lying neck extension weighted':'Neck Extension',
  'overhead triceps extension cable':'Overhead Cable Extension',
  'preacher curl barbell':'Barbell Preacher Curl',
  'pull up assisted':'Assisted Pull Up',
  'rear delt reverse fly cable':'Cable Rear Delt Fly',
  'rear delt reverse fly dumbbell':'Rear Delt Fly',
  'reverse fly single arm cable':'Single Arm Cable Rear Delt Fly',
  'seated cable row bar wide grip':['Seated Cable Row',{handle:'wide'}],
  'seated cable row v grip cable':['Seated Cable Row',{handle:'v'}],
  'seated incline curl dumbbell':'Incline Dumbbell Curl',
  'seated palms up wrist curl':'Wrist Curl',
  'seated shoulder press machine':'Machine Shoulder Press',
  'seated wrist extension barbell':'Barbell Reverse Wrist Curl',
  'shoulder press dumbbell':'Standing Dumbbell Shoulder Press',
  'shoulder press machine plates':'Machine Shoulder Press',
  'shrug cable':'Cable Shrug',
  'shrug dumbbell':'Dumbbell Shrug',
  'shrug machine':'Machine Shrug',
  'shrug smith machine':'Smith Machine Shrug',
  'single arm lateral raise cable':'Cable Lateral Raise',
  'single arm triceps pushdown cable':'Single Arm Cable Pushdown',
  'skullcrusher barbell':'Skull Crusher',
  'skullcrusher dumbbell':'Dumbbell Skull Crusher',
  'squat barbell':'Back Squat',
  'squat smith machine':'Smith Machine Squat',
  'standing calf raise smith':'Smith Machine Calf Raise',
  'straight arm lat pulldown cable':'Straight Arm Pulldown',
  'back extension weighted hyperextension':'Weighted Back Extension',
  'decline crunch weighted':'Decline Crunch',
  'triceps kickback cable':'Cable Triceps Kickback',
  'triceps rope pushdown':['Triceps Pushdown',{handle:'rope'}],
  'torso rotation':'Rotary Torso Machine'
};

/* "Warm Up" is a row Hevy writes for a block that is not a movement. It is
   kept — the sets are real — but it is not an exercise missing a muscle, and
   the import must not nag about it. */
const HEVY_NOT_A_MOVEMENT={'warm up':1,'cardio':1,'stretching':1,'cool down':1};
/* Cardio Hevy logs under the machine or the sport, and the activity type it
   is here (domain/activities.js). These become activities, not movements
   (audit H5, 15 Dec): as movements they were custom exercises with no muscle,
   and the import asked which muscle "Cycling" trains. The titles are Hevy's
   cardio library as the app lists it; none is in Ivan's export, so a title
   not here still goes the old way, as a movement. */
const HEVY_CARDIO={'cycling':'bike','outdoor cycling':'bike','walking':'walk','running':'run','hiking':'hike',
  'treadmill':'treadmill','spinning':'spin','air bike':'spin','stationary bike':'spin','swimming':'swim',
  'elliptical trainer':'other','elliptical':'other','stair machine':'other','stair machine floors':'other',
  'stair machine steps':'other','rowing machine':'other','jump rope':'other','skiing':'ski','snowboarding':'snowboard'};
const hevyCardio=title=>{const k=fullKey(title).replace(/[()]/g,' ').replace(/\s+/g,' ').trim();return HEVY_CARDIO[k]||null};
/* A workout whose start was moved in Hevy, found by its title on the same
   day: an hour either way is still the same workout. Two workouts of one
   title an hour apart on one day are not how anyone trains. */
const HEVY_SAME_START_MS=60*60000;
const MILE_KM=1.609344;                // the international mile, exactly
/* A workout updated from the file keeps what the person answered here about
   it: a set they said is real loses its question mark for good, and what an
   entry or a set carries that the file does not write (a note on the swap, a
   rating) stays — matched by place, the same movement and the same numbers. */
function hevyCarry(was,now){
  now.forEach((e,i)=>{
    const o=was[i]; if(!o||o.exId!==e.exId)return;
    Object.keys(o).forEach(k=>{if(k!=='sets'&&!(k in e))e[k]=o[k]});
    e.sets.forEach((x,j)=>{
      const y=(o.sets||[])[j]; if(!y||+y.w!==+x.w||+y.reps!==+x.reps)return;
      if(x.odd&&!y.odd)delete x.odd;
      Object.keys(y).forEach(k=>{if(k!=='odd'&&!(k in x))x[k]=y[k]});
    });
  });
}
/* What decides whether a workout changed: its movements and sets, as values. */
const sessShape=entries=>(entries||[]).map(e=>[e.exId,e.v||null,e.ss||null,e.note||'',
  (e.sets||[]).map(x=>[+x.w||0,+x.reps||0,x.rir===''||x.rir==null?'':+x.rir,!!x.warm,!!x.fail,!!x.drop,+x.km||0,+x.sec||0])]);

/* Built once: the catalogue by name, and by name without the bracket. */
let _byName=null,_byBare=null;
function catIndex(){
  if(_byName)return;
  _byName=new Map(); _byBare=new Map();
  CAT.forEach(e=>{
    _byName.set(fullKey(e.name),e);
    const b=normName(e.name);
    if(!_byBare.has(b))_byBare.set(b,[]);
    _byBare.get(b).push(e);
  });
  /* A movement renamed by the catalogue audit of 14 Dec keeps its id and carries its old name as
     `was` (domain/catalog.js): that name, whole and bare, still finds it, so a title that matched
     before matches the same. */
  CAT.forEach(e=>{
    if(!e.was)return;
    const k=fullKey(e.was), b=normName(e.was);
    if(!_byName.has(k))_byName.set(k,e);
    if(!_byBare.has(b))_byBare.set(b,[]);
    if(_byBare.get(b).indexOf(e)<0)_byBare.get(b).push(e);
  });
  /* A movement folded into another (domain/exercise-merge.js): its old name still means the kept one. */
  if(typeof EX_MERGED_FROM!=='undefined')EX_MERGED_FROM.forEach(g=>{
    const k=fullKey(g.name),to=exById(g.to);
    if(to&&!_byName.has(k))_byName.set(k,to);
    /* and by its bare name, so "Triceps Dip (Weighted)" still lands where "Triceps Dip" went */
    const b=normName(g.name);
    if(to&&!_byBare.has(b))_byBare.set(b,[to]);
  });
}
/* Returns {ex, v} for a Hevy title, or null when the catalogue has no match
   we are willing to claim. Order matters: the explicit table first, then the
   whole name, then the bare name — and the bare name only when equipment does
   not contradict it, because that is the step that used to merge movements. */
function matchHevy(title){
  catIndex();
  const fk=fullKey(title), eq=hevyEquip(title);
  const al=HEVY_ALIAS[fk];
  if(al){
    const nm=Array.isArray(al)?al[0]:al, v=Array.isArray(al)?al[1]:null;
    const ex=_byName.get(fullKey(nm));
    if(ex)return{ex,v};
  }
  const whole=_byName.get(fk);
  if(whole)return{ex:whole,v:null};
  const bare=_byBare.get(normName(title));
  if(bare&&bare.length){
    if(eq){
      const same=bare.find(e=>e.eq===eq);
      if(same)return{ex:same,v:null};
      return null;                 // equipment given and nothing matches it
    }
    if(bare.length===1)return{ex:bare[0],v:null};
    return null;                   // ambiguous without equipment: do not guess
  }
  return null;
}
/* What a movement of the lifter's own trains, when its title is not one of
   ours. The catalogue answers first: "Hammer Curl (Kettlebell)" is the hammer
   curl with a kettlebell, so it gets exactly the muscles the catalogue gives
   the hammer curl, target and assisting both — one truth about a movement's
   muscles, never a second guess at the anatomy (Ivan, 21 Dec: «якщо тебе
   працюють hamstrings, а ти виконуєш back extension, чи якщо ти виконуєш
   bench press, а тебе працює glutes… це дуже дивно»). The family is found by
   the name without its bracket, then without the words that only say what it
   is done with or how it is loaded. */
const HEVY_KIT_WORDS=/\b(barbell|dumbbells?|cables?|bands?|banded|kettlebells?|machine|smith|plates?|weighted|bodyweight|ez bar|trap bar|landmine|resistance|single arm|single leg|one arm|one leg|alternating|assisted)\b/g;
const hevyCore=s=>normName(s).replace(HEVY_KIT_WORDS,' ').replace(/\s+/g,' ').trim();
let _byCore=null;
function hevyFamily(title){
  catIndex();
  const bare=_byBare.get(normName(title));
  if(bare&&bare.length)return bare[0];
  if(!_byCore){
    _byCore=new Map();
    CAT.forEach(e=>[e.name,e.was].forEach(n=>{const k=n&&hevyCore(n);if(k&&!_byCore.has(k))_byCore.set(k,e)}));
  }
  const k=hevyCore(title);
  return (k&&_byCore.get(k))||null;
}
/* When the catalogue has no family for the title, its words. Read top to
   bottom, first hit wins, so the specific patterns come first: "hip
   adduction" before "hip", "calf" before "leg press" (a calf raise on the
   leg press is calf work), "rear delt" and "reverse fly" before "fly", "upright
   row" before "row", "chest supported row" is a row, "bench dip" and "close
   grip bench" are triceps, and "hammer" is not "ham". */
const MUSCLE_HINTS=[
  [/hip adduction|adductor|inner thigh|copenhagen|cossack/,'adduct'],
  [/hip abduction|abductor|clamshell|lateral walk|monster walk|fire hydrant|lateral leg raise|side lying leg/,'abduct'],
  [/external rotation|internal rotation|rotator|cuff|cuban/,'cuff'],
  [/\bcalf\b|\bcalves\b/,'calves'],
  [/tibialis|dorsiflex|shin/,'tibialis'],
  [/oblique|torso rotation|woodchop|russian twist|side bend|pallof|side plank|suitcase/,'obliques'],
  [/reverse hyper/,'glutes'],
  [/back extension|hyperextension|erector|good morning|superman|bird ?dog/,'erectors'],
  [/rear delt|face pull|reverse (pec|fly|flye)/,'rdelt'],
  [/upright row|lateral raise|\blat raise|side raise|side delt/,'sdelt'],
  [/shrug|\btraps\b|\by raise/,'traps'],
  [/wrist|forearm|reverse curl/,'forearm'],
  [/leg curl|nordic|glute ham|\bhamstrings?\b|\bham curl|deadlift|\brdl\b|romanian/,'hams'],
  [/\brows?\b|pulldown|pull ?up|chin ?up|\blat\b|\blats\b|pullover/,'back'],
  [/close grip bench|bench dip|tricep|pushdown|pressdown|skull|french press/,'triceps'],
  [/bench|chest|\bpec\b|\bfly\b|\bflye|\bflys\b|\bdips?\b|push ?up/,'chest'],
  [/squat|leg press|leg extension|lunge|\bhack\b|\bquads?\b|step ?up/,'quads'],
  [/hip thrust|glute|kickback|donkey/,'glutes'],
  [/neck (curl|flexion)|head lift|chin tuck/,'neckflex'],
  [/neck/,'neck'],
  [/overhead press|shoulder press|military|front raise|arnold/,'fdelt'],
  [/curl/,'biceps'],
  [/crunch|plank|\bab\b|\babs\b|leg raise|knee raise|hanging|sit ?up/,'abs'],
];
function guessMuscle(name){
  const n=normName(name);
  for(const [re,m] of MUSCLE_HINTS) if(re.test(n)) return m;
  return null;
}
/* {pri, sec, t, from}: the catalogue family's muscles and kind when there is
   one (`from` its id), else the word guess as the one target muscle. */
function guessMuscles(name){
  const f=hevyFamily(name);
  if(f&&f.pri&&f.pri.length)return{pri:f.pri.slice(),sec:(f.sec||[]).filter(k=>f.pri.indexOf(k)<0),t:f.t==='compound'?'compound':'isolation',from:f.id};
  const m=guessMuscle(name);
  return{pri:m?[m]:[],sec:[],t:'isolation',from:null};
}
/* Returns {exId, v}. A movement the catalogue holds is linked to it, with its
   technique, its stretch grading and its muscle; only what the catalogue does
   not have becomes a new exercise of the lifter's own.

   The lifter's own exercises are matched on the WHOLE name, bracket included.
   Matching them the old way — bracket stripped — is how four shrugs became
   one. */
function resolveExercise(title,made){
  /* A name the person has already settled once — in a program import, a
     workout read from a photo — means what they said (ST.exAliases,
     data/ex-match.js), here too (audit H4). */
  const al=typeof exmAlias==='function'?exmAlias(title):null;
  if(al)return{exId:al.id,v:null};
  const hit=matchHevy(title);
  if(hit)return{exId:hit.ex.id,v:hit.v};
  const fk=fullKey(title);
  const own=ST.customEx.find(e=>fullKey(e.name)===fk);
  if(own)return{exId:own.id,v:null};
  const g=guessMuscles(title);
  const ex={id:'u_'+uid(),name:String(title).trim(),pri:g.pri,sec:g.sec,
            eq:hevyEquip(title)||'other',t:g.t,custom:true,imported:true,
            nomus:HEVY_NOT_A_MOVEMENT[fk]?1:0};
  if(made.app)ex.src=made.app;
  ST.customEx.push(ex); made.push(ex);
  return{exId:ex.id,v:null};
}

/* Repair, for history imported before the matching above existed.
   Walks the lifter's own exercises; any that the catalogue can now claim is
   rewritten into every session that used it and then dropped. Returns what it
   did, because silently rewriting someone's training history and saying
   nothing is not acceptable even when the rewrite is right. */
function relinkImported(){
  const moved=[],merged=[];
  const map={};
  ST.customEx.slice().forEach(e=>{
    if(!e.imported)return;
    const hit=matchHevy(e.name);
    if(hit){map[e.id]={id:hit.ex.id,v:hit.v};moved.push([e.name,hit.ex.name]);return}
    /* a duplicate of another of the lifter's own, created by the old matcher */
    const twin=ST.customEx.find(o=>o!==e&&fullKey(o.name)===fullKey(e.name));
    if(twin&&twin.id<e.id){map[e.id]={id:twin.id,v:null};merged.push(e.name)}
  });
  if(!Object.keys(map).length)return{moved:[],merged:[]};
  ST.sessions.forEach(s=>s.entries.forEach(en=>{
    const to=map[en.exId];
    if(to){en.exId=to.id; if(to.v&&!en.v)en.v=to.v}
  }));
  (ST.mesos||[]).forEach(m=>(m.days||[]).forEach(d=>(d.ex||[]).forEach(en=>{
    const to=map[en.exId]; if(to)en.exId=to.id;
  })));
  /* The duplicates are folded into one, so the ones that go have to be
     written down: otherwise the other device hands them back and the list
     has duplicates again. */
  Object.keys(map).forEach(id=>dropRec('ex',id));
  ST.customEx=ST.customEx.filter(e=>!map[e.id]);
  save();
  return{moved,merged};
}
function hevyDate(s){
  s=String(s||'').trim();
  const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);   // ours; older Safari does not read it itself
  if(m)return new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]||0);
  let d=new Date(s);
  if(isNaN(d)){                                  // "1 Dec 2026, 18:30"
    d=new Date(s.replace(',',''));
  }
  return isNaN(d)?null:d;
}

/* ---------- the ledger: taking an import back ----------
   Every imported file writes one entry here with what it created, so undoing
   it removes exactly that and nothing a later session touched. Without this
   the wrong file was permanent: the only way back was wiping everything.

   Since several files from several apps can cover the same days, an entry
   also holds what its file DISPLACED (`was`): the weigh-in, the tape field or
   the day of food that lost to it. Undoing the file puts those back, so
   taking one source out leaves the other as it stood before the two met.

   Every record an import writes carries `src` (the app) and `imp` (the id of
   its entry here). `src` stays for good — it is how the coverage view knows
   who covers what; `imp` is what undo goes by, so a weigh-in corrected by
   hand or taken over by a later file is no longer this import's to remove.

   Files chosen together share `group`.

   An entry taken back stays on the list, marked `undone` (audit G1, 15 Dec):
   the mark is what tells every other device that whatever still carries its
   `imp` is to go (syncSweepUndone in data/sync.js) — weigh-ins, tape and the
   watch's days have no id a tombstone could name — and the same undo can be
   run again on anything that comes back. Every import still standing is
   kept, however many files later: the cap of thirty used to drop the oldest
   one's entry and with it the only way to take that file back (audit L1).
   Of the ones taken back, the newest thirty are kept. */
const IMPORT_UNDONE_KEEP=30;
function newImportBatch(kind,name,o){
  o=o||{};
  if(!ST.imports)ST.imports=[];
  const now=Date.now();
  const b={id:'i'+uid(),v:2,kind:kind,name:String(name||''),at:now,when:now,
           app:o.app||'',group:o.group||null,
           sessions:[],ex:[],bw:[],ms:[],msf:[],food:[],acts:[],daily:[],
           was:{bw:[],ms:[],food:[],daily:[]}};
  ST.imports.unshift(b);
  let undone=0;
  ST.imports=ST.imports.filter(x=>{
    if(!x||!x.undone||++undone<=IMPORT_UNDONE_KEEP)return true;
    dropRec('imp',x.id); return false;
  });
  return b;
}
/* When the file was imported: `at` moves when the entry is taken back, so
   the newer decision wins a merge whole (data/sync.js). */
const importWhen=b=>(b&&(b.when||b.at))||0;
/* How much of what an import wrote is still here. */
function importLeft(b){
  if(!b)return 0;
  const id=b.id, mine=x=>x&&x.imp===id;
  let n=ST.sessions.filter(mine).length+(ST.food.log||[]).filter(mine).length+
        (ST.activities||[]).filter(mine).length+(ST.profile.bw||[]).filter(mine).length+(ST.stw||[]).filter(w=>mine(w)&&!w.off).length;
  (ST.profile.ms||[]).forEach(r=>{if(r&&r.imp&&typeof r.imp==='object')for(const k in r.imp)if(r.imp[k]===id)n++});
  const daily=ST.daily||{}; for(const d in daily)if(mine(daily[d]))n++;
  return n;
}
/* The entries the person can still act on: every import standing, and one
   taken back of which something has come back since. */
/* A weight Claude added is undone on the Claude screen (data/claude-changes.js): it is no file. */
const importLive=b=>!!b&&b.kind!=='claude'&&(!b.undone||importLeft(b)>0);
const importsLive=()=>(ST.imports||[]).filter(importLive);
function undoImport(id){
  const b=(ST.imports||[]).find(x=>x.id===id);
  if(!b)return null;
  const v2=b.v>=2, was=b.was||{}, TAPE=MEASURE_KEYS.concat(['fat']);
  const S={},E={},W={},M={},F={};
  b.sessions.forEach(x=>S[x]=1); b.ex.forEach(x=>E[x]=1);
  b.bw.forEach(x=>W[x]=1); b.ms.forEach(x=>M[x]=1); (b.food||[]).forEach(x=>F[x]=1);
  const out={sessions:0,ex:0,bw:0,ms:0,food:0,foodDays:0,back:0,acts:0,days:0,plans:0};
  if(typeof garminUndo==='function')garminUndo(b,out);
  if(typeof planUndo==='function')planUndo(b,out);
  /* a workout this file updated (it had been edited in Hevy) goes back to how it was */
  (was.sess||[]).forEach(o=>{
    const x=ST.sessions.find(s=>s.id===o.id); if(!x)return;
    x.entries=o.entries; x.started=o.started; x.durationMin=o.durationMin; x.date=o.date;
    if(o.hevy)x.hevy=o.hevy; if(o.ext)x.ext=o.ext;
    out.back++;
  });
  /* Taking an import back is a deletion like any other and has to travel,
     or the next merge brings the whole file back from the other device. */
  ST.sessions=ST.sessions.filter(x=>{if(S[x.id]){dropRec('sess',x.id);out.sessions++;return false}return true});
  ST.customEx=ST.customEx.filter(x=>{if(E[x.id]){dropRec('ex',x.id);out.ex++;return false}return true});
  /* weight: an entry written before records carried `imp` goes by date, as
     it always did */
  ST.profile.bw=(ST.profile.bw||[]).filter(x=>{
    if(W[x.date]&&(!v2||x.imp===b.id)){out.bw++;return false}return true});
  (was.bw||[]).forEach(o=>{
    if(!ST.profile.bw.some(x=>x.date===o.date)){ST.profile.bw.push(o);out.back++}});
  ST.profile.bw.sort((x,y)=>x.date<y.date?1:-1);
  /* tape: field by field — a day can hold a waist from one file and a neck
     from another */
  let ms=ST.profile.ms||[];
  const msRows0=ms.length;
  if(v2){
    const hit={};
    (b.msf||[]).forEach(x=>{
      const row=ms.find(r=>r.date===x[0]);
      if(row&&row.imp&&row.imp[x[1]]===b.id){delete row[x[1]];delete row.imp[x[1]];if(row.src)delete row.src[x[1]];hit[x[0]]=1}
    });
    out.ms=Object.keys(hit).length;
    (was.ms||[]).forEach(o=>{
      let row=ms.find(r=>r.date===o.date); if(!row){row={date:o.date};ms.push(row)}
      if(row[o.k]!=null)return;
      row[o.k]=o.v;
      if(o.src){row.src=row.src||{};row.src[o.k]=o.src}
      if(o.imp){row.imp=row.imp||{};row.imp[o.k]=o.imp}
      out.back++;
    });
    ms=ms.filter(r=>TAPE.some(k=>r[k]!=null));
  }else{
    out.ms=ms.filter(x=>M[x.date]).length;
    ms=ms.filter(x=>!M[x.date]);
  }
  ST.profile.ms=ms.sort((x,y)=>x.date<y.date?1:-1);
  const msRowsGone=Math.max(0,msRows0-ms.length);
  /* food: this file's entries go; a day it displaced comes back whole, unless
     another import has since put its own food on that day */
  const gone={};
  ST.food.log=ST.food.log.filter(x=>{if(F[x.id]){dropRec('food',x.id);out.food++;gone[x.date]=1;return false}return true});
  out.foodDays=Object.keys(gone).length;
  const taken={}, back={};
  ST.food.log.forEach(x=>{if(x.imp)taken[x.date]=1});
  /* the tombstone stays; `back`, later than it, lets the entry stand in a merge (SYNC_GONE, as planRestore) */
  (was.food||[]).forEach(o=>{if(!taken[o.date]){
    ST.food.log.push(Object.assign({},o,{back:Math.max(Date.now(),(+goneAll()['food:'+o.id]||0)+1)}));back[o.date]=1}});
  out.back+=Object.keys(back).length;

  /* Kept, marked: see newImportBatch. `at` is when the person decided, so the
     taken-back entry wins over the standing one when two copies merge. */
  const N=b.undoneN||{bw:0,ms:0};
  N.bw+=out.bw; N.ms+=msRowsGone;
  if(!b.when)b.when=b.at;
  b.undone=Date.now(); b.at=b.undone; b.undoneN=N;
  /* what other files hold of this one's — records it lost to them — went
     with it, and must not come back when they are undone in their turn */
  ST.imports.forEach(o=>{if(o.was)['bw','ms','food','daily'].forEach(k=>{o.was[k]=(o.was[k]||[]).filter(r=>r.imp!==id)})});
  recentImported(ST.food);
  judgeFoodDays();
  save();
  return out;
}
/* Everything chosen together, newest first. */
function undoImportGroup(group){
  const ids=importsLive().filter(b=>b.group===group).map(b=>b.id);
  const tot={sessions:0,ex:0,bw:0,ms:0,food:0,foodDays:0,back:0,acts:0,days:0,plans:0};
  ids.forEach(id=>{const r=undoImport(id);if(r)Object.keys(tot).forEach(k=>tot[k]+=r[k]||0)});
  return ids.length?tot:null;
}
/* The undone import is described rather than counted, because "скасовано"
   with no numbers under it asks the lifter to trust that the right thing
   went away. */
function undoBits(r){
  const bits=[];
  if(r.sessions)bits.push('тренувань: '+r.sessions);
  if(r.ex)bits.push('своїх вправ: '+r.ex);
  if(r.bw)bits.push('днів ваги: '+r.bw);
  if(r.ms)bits.push('днів з обхватами: '+r.ms);
  if(r.food)bits.push('записів їжі: '+r.food+' за '+r.foodDays+' дн.');
  if(r.plans)bits.push(t('imp.plansUndo',{n:r.plans}));
  if(r.acts)bits.push('активностей: '+r.acts);
  if(r.days)bits.push('днів сну й відновлення: '+r.days);
  return bits;
}
function undoImportSheet(id,group){
  const r=group?undoImportGroup(id):undoImport(id);
  if(!r){sheet('<h3>Нема чого скасовувати</h3>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Добре</button>');return}
  const bits=undoBits(r);
  sheet('<h3>Імпорт скасовано</h3>'+
    '<p class="muted sm" style="margin-top:8px">Прибрано '+(bits.length?esc(bits.join(', ')):'нічого — записи вже змінені або видалені')+
    '. Решта даних на місці.</p>'+
    (r.back?'<p class="muted sm" style="margin-top:8px">Повернуто записів, які цей файл був замінив своїми: '+r.back+'.</p>':'')+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>');
}
function lastImport(kind){
  return (ST.imports||[]).find(b=>!b.undone&&(!kind||b.kind===kind))||null;
}

/* ---------- workouts: the writing ----------
   run() of every workout adapter. `a.map.cols` says which column is which, so
   the same code reads Hevy and any other app whose export the format table or
   a taught mapping describes. Returns what it did, as plain values. */
function workoutsRun(text,batch,a){
  const tbl=parseTable(text), rows=tbl.rows, map=a.map, c=map.cols||{}, app=a.app;
  if(!rows.length)throw new Error('файл порожній');
  const col=k=>c[k]?tbl.head.indexOf(c[k]):-1;
  const iTitle=col('title'), iStart=col('date'), iEnd=col('end'),
        iEx=col('ex'), iSS=col('ss'), iNote=col('note'),
        iType=col('type'), iW=col('w'), iR=col('reps'), iRpe=col('rpe'),
        iKm=col('km'), iSec=col('sec'),
        iSid=col('sid'), iExid=col('exid'), iEn=col('en'), iV=col('v'), iMini=col('mini'), iDesc=col('desc');   // a file of ours
  if(iStart<0||iEx<0)throw new Error('це не схоже на експорт '+app);
  /* A weight column the mapping names and the file does not have: every set
     would go in as 0 kg, and a second import could not mend it, because the
     workouts would then be here already (audit H1). Refused, and said. */
  if(c.w&&iW<0)throw new Error(t('imp.noWeightCol',{col:c.w}));
  const lb=map.wUnit==='lb'||(!map.wUnit&&/lb/i.test(c.w||''));
  const mi=map.dUnit==='mi'||/mile/i.test(c.km||'');

  const made=[], byStart={}; made.app=app;
  for(let i=0;i<rows.length;i++){
    const r=rows[i]; if(!r[iStart]||!r[iEx])continue;
    const g=(iSid>=0&&r[iSid])?r[iSid]:r[iStart];
    (byStart[g]=byStart[g]||[]).push(r);
  }
  /* What is here already, by the app's own key for a workout — and, for one
     whose start was moved in the other app afterwards, by its title near
     that time (below). */
  const have={}, byTitle={};
  ST.sessions.forEach(s=>{
    if(s.hevy)have[workoutKey('Hevy',s.hevy)]=s; if(s.ext)have[s.ext]=s;
    if((s.src||(s.hevy?'Hevy':''))===app&&s.started)(byTitle[s.date+'|'+(s.dayName||'')]=byTitle[s.date+'|'+(s.dayName||'')]||[]).push(s);
  });
  const seen=new Set(), gone=new Set(ST.extGone||[]);
  const haveAct={}; (ST.activities||[]).forEach(x=>{if(x&&x.ext)haveAct[x.ext]=1});
  let added=0, skipped=0, updated=0; const frag=[], odd=[];
  batch.was.sess=batch.was.sess||[];

  const hereId={}; if(iSid>=0)ST.sessions.forEach(s=>{hereId[s.id]=1;if(s.oid)hereId[s.oid]=1});
  Object.keys(byStart).forEach(grp=>{
    const rs=byStart[grp], start=rs[0][iStart], sid0=iSid>=0?String(rs[0][iSid]||''):'';
    /* The workout this row came from is still here: nothing to write. */
    if(sid0&&hereId[sid0]){skipped++;return}
    const key=workoutKey(app,start), day=parseDay(start,map.order);
    if(!day)return;
    let d=hevyDate(start);
    if(!d||iso(d)!==day)d=new Date(day+'T00:00:00');   // a date the engine reads another way: the day stands
    const end=iEnd>=0?hevyDate(rs[0][iEnd]):null;
    const title=(iTitle>=0?rs[0][iTitle]:'')||app;
    /* The workout as it stands here: by its key, else the same title on the
       same day started within the hour — a start moved in Hevy is the same
       workout, not a second one (audit H2, 15 Dec: two copies of 6 May,
       its volume counted twice). */
    let old=have[key]||null;
    if(!old)old=(byTitle[iso(d)+'|'+title]||[]).find(s=>!seen.has(s.id)&&Math.abs(+s.started-d.getTime())<=HEVY_SAME_START_MS)||null;
    if(old&&seen.has(old.id)){skipped++;return}
    const entries=[], mine=[], cardio={};   // mine: this session's unbelievable sets
    let last=null, en=null;
    rs.forEach(r=>{
      const name=r[iEx];
      const type=String(iType>=0?r[iType]:'').toLowerCase();
      let w=(iW>=0?parseNum(r[iW]):0)||0; const reps=Math.round((iR>=0?parseNum(r[iR]):0)||0);
      if(lb)w=Math.round(w*LB*100)/100;
      /* Cardio and holds come as distance and seconds with no reps. They used
         to be dropped here, so a treadmill session arrived empty. */
      let km=iKm>=0?(parseNum(r[iKm])||0):0; if(mi)km*=MILE_KM; km=Math.round(km*100)/100;
      const sec=iSec>=0?Math.round(parseNum(r[iSec])||0):0;
      /* Cardio Hevy names by the machine or the sport is an activity, not a
         movement with no muscle to ask about (audit H5) — one per kind in
         the workout, its minutes and distance added up. */
      const ck=iSid>=0?null:hevyCardio(name);
      if(ck){
        const c=cardio[name]||(cardio[name]={type:ck,name:String(name).trim().slice(0,60),sec:0,km:0});
        c.sec+=sec; c.km+=km; return;
      }
      /* Each run of rows of one movement is one entry, in the file's order. The
         same movement again after another one is a second entry with its own
         superset and note (audit H8), not folded into the first. */
      const run=iEn>=0?r[iEn]+'|'+name:name;
      if(run!==last){
        last=run;
        const own=iExid>=0&&r[iExid]?exById(r[iExid]):null;
        const res=own?{exId:own.id,v:iV>=0?extVarRead(r[iV]):null}:resolveExercise(name,made);
        en={exId:res.exId,v:res.v||null,sets:[],
          note:(iNote>=0?r[iNote]:'')||'',rest:ST.settings.rest,fb:null,
          ss:(iSS>=0&&r[iSS])?('hv'+r[iSS]):null};
        entries.push(en);
      }
      if(!reps&&!w&&!km&&!sec)return;
      const rp=iRpe>=0?parseNum(r[iRpe]):null, rpe=rp==null?NaN:rp;   // "8,5" is eight and a half
      /* A hand-typed row gets questioned; this one used to be swallowed
         whole. The same coarse limits are asked here, and what fails them
         is kept and MARKED rather than dropped: the file is the person's
         own history and the app does not get to decide a row of it never
         happened. The mark is the one the logger already uses for a flag
         nobody has answered, so these sets arrive visibly unresolved. */
      const sx=exById(en.exId), bad=(km||sec)&&!reps?null:oddValue(w,reps,sx?sx.eq:'other');
      if(sx&&sx.custom&&!sx.track&&!reps&&(km||sec))sx.track=km?'dist':'time';
      /* RPE 8.5 is 1.5 in reserve, not 2 (audit H6). RPE 10 is no rep left in
         reserve, which is not the same as a rep failed: `fail` is Hevy's own
         "failure" set type only. A drop set keeps its type (it counts as it
         always did: some "dropset" rows are not drops). */
      const st={w,reps,
        rir:isNaN(rpe)?'':clamp(Math.round((10-rpe)*2)/2,0,5),   /* RPE 8.5 is 1.5 in reserve, not 2 (audit T15) */
        done:true, warm:type.indexOf('warm')>=0,
        fail:type.indexOf('fail')>=0};
      if(type.indexOf('drop')>=0)st.drop=true;
      if(km)st.km=km; if(sec)st.sec=sec;
      if(iMini>=0&&r[iMini]){const ms=String(r[iMini]).split('+').map(parseNum).filter(v=>v>0);if(ms.length)st.mini=ms.map(v=>({w:w,reps:Math.round(v)}))}
      if(bad){st.odd=bad;mine.push({ex:sx?sx.name:name,w:w,reps:reps,why:bad,set:st})}
      en.sets.push(st);
    });
    Object.keys(cardio).forEach(n=>{
      const c=cardio[n], ext='hevy:'+key+'|'+n;
      if(haveAct[ext]||gone.has(ext)||(!c.sec&&!c.km))return;
      const id=uid(), o={id:id,type:c.type,date:iso(d),t:pad2(d.getHours())+':'+pad2(d.getMinutes()),
        ext:ext,name:c.name,source:'hevy',src:app,imp:batch.id};
      if(c.sec)o.dur=Math.round(c.sec/6)/10;
      if(c.km)o.dist=Math.round(c.km*100)/100;
      acts().push(o); (batch.acts=batch.acts||[]).push(id); haveAct[ext]=1;
    });
    const clean=entries.filter(e=>e.sets.length);
    if(!clean.length){if(old)skipped++;return}
    if(old){
      seen.add(old.id);
      /* The same workout. Edited in Hevy since — a set corrected, a movement
         added — the file is the later word (domain/imports.js, "the same app
         twice"): its entries replace these, and the ones replaced are kept in
         this import's ledger so undo puts them back. */
      const same=JSON.stringify(sessShape(old.entries))===JSON.stringify(sessShape(clean))&&old.hevy===(app==='Hevy'?start:old.hevy);
      if(same){skipped++;return}
      batch.was.sess.push({id:old.id,entries:old.entries,hevy:old.hevy||null,ext:old.ext||null,
        started:old.started,durationMin:old.durationMin,date:old.date});
      hevyCarry(old.entries,clean);
      old.entries=clean; old.started=d.getTime(); old.date=iso(d);
      if(end)old.durationMin=Math.max(0,Math.round((end-d)/60000));
      if(app==='Hevy')old.hevy=start; else old.ext=key;
      have[key]=old; updated++;
      mine.forEach(function(o){odd.push({id:old.id,date:old.date,name:title,ex:o.ex,w:o.w,reps:o.reps,why:o.why})});
      return;
    }
    const sid=uid(); batch.sessions.push(sid);
    /* Now the session has an id, the marked sets can be pointed at. */
    mine.forEach(function(o){
      odd.push({id:sid,date:iso(d),name:title,
        ex:o.ex,w:o.w,reps:o.reps,why:o.why});
    });
    const sess={id:sid,date:iso(d),started:d.getTime(),
      mesoId:null,week:0,dayIdx:0,
      dayName:title,
      durationMin:end?Math.max(0,Math.round((end-d)/60000)):0,
      entries:clean,src:app,imp:batch.id};
    if(app==='Hevy')sess.hevy=start; else sess.ext=key;
    /* The id it had where the file was written. Its own id is new: undoing this import
       writes a tombstone, which must not reach the original on another device. */
    if(sid0)sess.oid=sid0.slice(0,40);
    if(iDesc>=0&&rs[0][iDesc])sess.note=String(rs[0][iDesc]);
    /* A session of one or two working sets is more likely the start of a
       session than a session (FRAG_SETS, domain/training.js). Judged, kept,
       left out of the counts of training days — and shown, so the lifter can
       say otherwise or delete it. */
    const work=sum(clean.map(e=>e.sets.filter(x=>!x.warm).length));
    if(work<FRAG_SETS){sess.frag={ok:false,why:'sets',n:work,by:'rule'};frag.push({id:sid,date:sess.date,name:sess.dayName,n:work})}
    ST.sessions.push(sess);
    seen.add(sid); have[key]=sess; added++;
  });

  /* a copy of a workout already here under an older key folds into it */
  normalizeSessions();
  ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  save();
  batch.ex=made.filter(e=>ST.customEx.some(c=>c.id===e.id)).map(e=>e.id);
  const fixed=relinkImported();
  batch.ex=batch.ex.filter(id=>ST.customEx.some(c=>c.id===id));  // relinked ones are gone
  save();
  /* Still worth asking about only if it is a real movement, has no muscle,
     and the relink above did not just fold it into the catalogue. */
  const noMuscle=made.filter(e=>!e.pri.length&&!e.nomus&&ST.customEx.some(c=>c.id===e.id));
  return{added:added,skipped:skipped,updated:updated,made:made.length,fixed:fixed,
         noMuscle:noMuscle.map(e=>({id:e.id,name:e.name})),frag:frag,odd:odd};
}
/* The result of a workout import, as the sheet shows it. */
function workoutsResultHtml(res){
  const big=(l,n)=>'<div><div class="tiny dim">'+l+'</div><b class="num" style="font-family:var(--font-display);font-size:calc(24px + 17px*(var(--ts,1) - 1))">'+n+'</b></div>';
  let h='<div class="card" style="margin-top:12px"><div class="row" style="gap:20px">'+
    big('Додано',res.added)+big('Вже було',res.skipped)+big('Нових вправ',res.made)+'</div></div>';
  if(res.updated)h+='<p class="muted sm" style="margin-top:14px">'+esc(t('imp.wkUpdated',{n:res.updated}))+'</p>';
  const fixed=res.fixed||{moved:[],merged:[]};
  if(fixed.moved.length||fixed.merged.length){
    h+='<p class="muted sm" style="margin-top:14px">Підвʼязано до бази: '+fixed.moved.length+
       (fixed.merged.length?', злито дублів: '+fixed.merged.length:'')+
       '. Ці вправи були імпортовані раніше як власні й тепер мають опис, техніку та спільну історію.</p>'+
       (fixed.moved.length?'<div class="card tiny" style="margin-top:8px">'+
         fixed.moved.slice(0,14).map(m=>'<div class="lrow"><span class="grow">'+esc(m[0])+'</span><span class="dim">→ '+esc(m[1])+'</span></div>').join('')+
         (fixed.moved.length>14?'<div class="dim" style="margin-top:6px">…і ще '+(fixed.moved.length-14)+'</div>':'')+
       '</div>':'');
  }
  if(res.noMuscle.length){
    h+='<p class="muted sm" style="margin-top:14px">Вправ без визначеного мʼяза: '+res.noMuscle.length+'. '+
      'Поки він не вказаний, вони не рахуються в обʼємі проти MEV/MAV/MRV — історія ваг і повторів ціла.</p>'+
      '<div class="card" style="margin-top:10px">'+res.noMuscle.slice(0,12).map(e=>
      '<div class="lrow"><span class="grow sm">'+esc(e.name)+'</span>'+
      '<select onchange="setExMuscle(\''+e.id+'\',this.value)" style="width:auto">'+
      '<option value="">—</option>'+Object.keys(MUS).map(k=>'<option value="'+k+'">'+mn(k)+'</option>').join('')+
      '</select></div>').join('')+'</div>';
  }
  return h;
}
/* One Hevy workout file, straight in: the path the tests and any caller with
   the text already in hand use. The way in for a person is importFilesSheet(). */
function hevyImport(text){
  const tbl=parseTable(text);
  if(!tbl.rows.length)throw new Error('файл порожній');
  /* kg or pounds: the export names its weight column by the unit (audit H1) */
  const a=['hevy-workouts','hevy-workouts-lb'].map(importAdapter).find(x=>x&&x.sniff(tbl.head,tbl.rows)!=null);
  if(!a)throw new Error('це не схоже на експорт Hevy');
  const batch=newImportBatch('workouts','тренування',{app:'Hevy'});
  const res=bulkWrite(()=>a.run(text,batch));
  sheet('<h3>Імпорт завершено</h3>'+workoutsResultHtml(res)+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="undoImportAsk(\''+batch.id+'\',0,\'closeSheet();render()\')">Скасувати цей імпорт</button>');
  return res;
}
/* ============================================================
   Measurements — a second, separate export from Hevy
   Columns: date, weight_kg, fat_percent, neck_cm, shoulder_cm, chest_cm,
   left_bicep_cm, right_bicep_cm, left_forearm_cm, right_forearm_cm,
   abdomen_cm, waist_cm, hips_cm, left_thigh_cm, right_thigh_cm,
   left_calf_cm, right_calf_cm

   Most rows carry only a weight; a handful carry the tape. Both shapes are
   normal and neither overwrites the other. Which column is which lives in
   the format table now (domain/import-formats.js, 'hevy-measures').
   ============================================================ */
/* Numbers worth a second look after weights or tape came in. Nothing is
   changed — they may be true. But silence about them is not allowed. */
function bodyOddHtml(){
  const odd=bwOddities().map(o=>[o.date,Math.round(o.kg*10)/10+' кг — '+o.why])
         .concat(measureOddities().map(o=>[o.date,o.why]));
  if(!odd.length)return'';
  return'<p class="muted sm" style="margin-top:14px">Числа, які варто перевірити: '+odd.length+'. '+
       'Нічого не змінено — можливо, вони правдиві. Але мовчати про них не можна.</p>'+
       '<div class="card tiny" style="margin-top:8px">'+odd.slice(0,10).map(o=>
       '<div class="lrow"><span class="dim" style="min-width:86px">'+esc(o[0])+'</span><span class="grow">'+esc(o[1])+'</span></div>').join('')+
       (odd.length>10?'<div class="dim" style="margin-top:6px">…і ще '+(odd.length-10)+'</div>':'')+'</div>';
}
function measureImport(text){
  const a=importAdapter('hevy-measures'), tbl=parseTable(text);
  if(!tbl.rows.length)throw new Error('файл порожній');
  if(tbl.head.indexOf('date')<0)throw new Error('це не схоже на експорт замірів Hevy');
  if(a.sniff(tbl.head,tbl.rows)==null)throw new Error('у файлі немає ні ваги, ні обхватів');
  a.read(tbl);                                   // refuses here, before the ledger is touched
  const batch=newImportBatch('measures','заміри',{app:'Hevy'});
  const res=a.run(text,batch), n=res.n;
  const big=(l,v)=>'<div><div class="tiny dim">'+l+'</div><b class="num" style="font-family:var(--font-display);font-size:calc(24px + 17px*(var(--ts,1) - 1))">'+v+'</b></div>';
  let h='<h3>Заміри імпортовано</h3>'+
    '<div class="card" style="margin-top:12px"><div class="row" style="gap:20px">'+
    big('Днів ваги',n.bw+n.bwRep)+big('Вже було',n.bwSame+n.bwLost)+big('Днів з обхватами',n.ms)+'</div></div>';
  if(res.bad)h+='<p class="muted sm" style="margin-top:12px">Рядків з нечитабельною датою: '+res.bad+'. Їх пропущено.</p>';
  h+=bodyOddHtml();
  h+='<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>';
  h+='<button class="btn block ghost sm" style="margin-top:8px" onclick="undoImportAsk(\''+batch.id+'\',0,\'closeSheet();render()\')">Скасувати цей імпорт</button>';
  sheet(h);
  return res;
}

function setExMuscle(id,m){
  const e=ST.customEx.find(x=>x.id===id); if(!e)return;
  e.pri=m?[m]:[]; save();
}
