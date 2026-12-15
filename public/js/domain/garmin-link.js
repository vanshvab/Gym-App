/* OVERHUMAN — a movement from the watch, and which of ours it is
   A strength session read off a Garmin names each movement by two words of
   Garmin's own: a category (BENCH_PRESS) and, mostly, an exercise name
   (INCLINE_BARBELL_BENCH_PRESS). GX_MAP (domain/garmin-ex.js) says which
   catalogue movement a pair is for the pairs it names. For the rest nothing
   is guessed: the person is asked once, and the answer is kept by the code
   (data/garmin-link.js).

   Pure: no DOM, no state. Layer rule: files under domain/ never touch the DOM.

   GX_CATMUS: the muscle a Garmin category trains, for proposing a new
   movement when none of ours fits. Only categories whose muscle is the same
   for every exercise in them are listed; hips, core work and carries are
   not (a "hip stability" move is an abductor or an adductor, and the
   category alone cannot say which). */
const GX_CATMUS={
  benchPress:['chest'],pushUp:['chest'],
  pullUp:['back'],row:['back'],
  shoulderPress:['fdelt'],lateralRaise:['sdelt'],shrug:['traps'],
  curl:['biceps'],tricepsExtension:['triceps'],
  squat:['quads'],lunge:['quads'],legCurl:['hams'],
  calfRaise:['calves'],hipRaise:['glutes'],
  crunch:['abs'],sitUp:['abs'],legRaise:['abs'],plank:['abs'],
  hyperextension:['erectors']
};

/* 'PULL_UP' → 'pullUp'; '3_WAY_CALF_RAISE' → '3WayCalfRaise' (the spelling GX_CAT and GX_NAME use). */
const gxCamel=s=>String(s||'').toLowerCase().replace(/_([a-z0-9])/g,(m,c)=>c.toUpperCase());

/* The key one watch exercise is remembered under, or null when the watch
   recorded no exercise at all. The ':' keeps it apart from every typed
   name: exmKey() leaves only letters and digits. */
function gxCode(e){
  const c=e&&e.cat?String(e.cat):'';
  if(!c||c==='UNKNOWN')return null;
  return'g:'+c.toLowerCase()+':'+(e.sub?String(e.sub).toLowerCase():'');
}

/* category key and exercise-name key in the profile's own words, or null where the profile has no such word. */
function gxKeys(e){
  const c=gxCamel(e&&e.cat), s=e&&e.sub?gxCamel(e.sub):'';
  if(!Object.prototype.hasOwnProperty.call(GX_CAT,c))return null;
  return{cat:c,name:s&&Object.prototype.hasOwnProperty.call(GX_NAME[c]||{},s)?s:''};
}

/* catalogue id for a (category, name) pair the table names, built once.
   A pair two movements share would be a guess, so it names none. */
let GX_REV=null;
function gxTable(){
  if(GX_REV)return GX_REV;
  const byCode={}, rev={};
  Object.keys(GX_CAT).forEach(c=>{byCode[GX_CAT[c]]={key:c,names:{}};Object.keys(GX_NAME[c]||{}).forEach(n=>{byCode[GX_CAT[c]].names[GX_NAME[c][n]]=n})});
  Object.keys(GX_MAP).forEach(id=>{
    const v=GX_MAP[id], c=byCode[v[0]]; if(!c||v.length<2)return;
    const k=c.key+'|'+c.names[v[1]];
    rev[k]=k in rev?null:id;
  });
  /* more of Garmin's names for a movement the map already names (generated, checked there not to collide) */
  Object.keys(typeof GX_ALSO!=='undefined'?GX_ALSO:{}).forEach(k=>{rev[k]=k in rev?null:GX_ALSO[k]});
  return GX_REV=rev;
}
/* the catalogue id the table names for this watch exercise, or null */
function gxTableId(e){
  const k=gxKeys(e); if(!k||!k.name)return null;
  return gxTable()[k.cat+'|'+k.name]||null;
}
/* every catalogue id the table puts in this watch exercise's category */
function gxCategoryIds(e){
  const k=gxKeys(e); if(!k)return[];
  return Object.keys(GX_MAP).filter(id=>GX_MAP[id][0]===GX_CAT[k.cat]);
}
/* the movements the table says to offer first for this watch exercise (GX_NEAR), never chosen by themselves */
function gxNearIds(e){
  const k=gxKeys(e); if(!k||!k.name||typeof GX_NEAR==='undefined')return[];
  return(GX_NEAR[k.cat+'|'+k.name]||[]).slice();
}
