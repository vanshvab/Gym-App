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

/* name → {status:'exact'|'similar'|'none', ex, how, cands:[ex…]}
   opt.aiIds: catalogue ids a model suggested for this name. */
function matchExercise(name,opt){
  opt=opt||{};
  const n=String(name||'').trim();
  if(!n)return{status:'none',ex:null,how:null,cands:[]};
  const al=exmAlias(n);
  if(al)return{status:'exact',ex:al,how:'alias',cands:[]};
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
