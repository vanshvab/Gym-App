/* OVERHUMAN — one movement, one catalogue entry (Ivan, 13 Dec: "no duplicates")

   When two catalogue entries turn out to be the same movement (same equipment,
   same body position, same prime mover), the one with the better data is kept
   and the other is folded into it. Nothing the lifter did is lost:

     - EX_MERGED below is the ONE map, old id -> kept id. A line is added by the
       catalogue audit of the old id's letter range, with the reason in its audit
       file (claude/qa/catalogue-audit-<range>.md). Real variants (incline vs
       flat, dumbbell vs barbell, seated vs standing where the stimulus differs)
       are not duplicates and never go here.
     - at load (exMergeApply) the old entry leaves CAT, and its English name, its
       Ukrainian name and its search words become search words of the kept one,
       so both names still find it, and an import still recognises the old name
       (exMergedByName: the Hevy table, findExByName).
     - exById(old id) answers with the kept movement (core/store.js), so a stray
       old id anywhere — an import, an older device — still draws the right thing.
     - the state follows the map where it ARRIVES (normalizeExMerged, called at
       boot in app.js and after a sync in data/sync.js), never on a read: every
       logged set, program, mesocycle, favourite, note, override, alias and
       import mapping that names the old id is rewritten to the kept id. A record
       keyed by the old id is moved under the kept one; when the kept one already
       has its own, the newer decision (`at`) wins, two lists are joined, and
       otherwise the kept entry's own value stays.

   Layer rule: files under domain/ never touch the DOM.
   test/exercise-merge.test.js holds the mechanism on the owner's real Hevy
   export; test/catalog-dupes.test.js fails on two entries that share a name, a
   search word or a Garmin exercise. */

/* old id -> kept id, sorted by old id. */
const EX_MERGED={
  /* The exercise catalogue audit of 14 Dec (Ivan: «Має бути все чітко і
     правильно»): each pair is one movement under two names, by the two
     entries' own descriptions — same equipment, same body position, same
     prime mover. The kept entry is the one the photos, videos, the Hevy table
     or the screens already point at. */
  s_cable_pallof_press:'s_pallof_press',                 // both the cable anti-rotation press
  s_cable_twist_down_to_up:'s_low_to_high_cable_woodchop', // the same diagonal cable rotation, low to high
  s_cable_twist_up_to_down:'s_cable_woodchop',           // "down across the body, a woodchop", its own text
  s_l_sit:'s_l_sit_hold',                                // identical descriptions; an L-sit is held, timed
  s_overhead_cable_curl:'s_high_cable_curl',             // curl between two high pulleys, arms out
  s_pinwheel_curl:'s_cross_body_hammer_curl',            // neutral-grip curl across the body
  /* Ivan, 14 Dec ("Беремо всі мої рекомендації по об'єму? — Так"), on the
     volume review (docs/science/sources.md S20): the review books one dip and
     one 45-degree hyperextension, with no split by torso lean or by technique,
     so each pair below is now the same movement with the same muscles. */
  s_glute_focused_back_extension:'s_back_extension',
  s_triceps_dip:'s_dip'
};

/* What was folded at load: [{id, name, uk, to}] — the old id, its English and
   Ukrainian names, and the id it now lives under. */
const EX_MERGED_FROM=[];

/* English names a movement went by before the audit of 14 Dec renamed it so
   that the name says which movement it is (seated or standing, the equipment,
   Romanian or not). The id did not change — the row keeps it with {id} in CAT
   and carries its old name as `was` — so nothing in a state moves. The old name
   stays a search word, and an import that still writes it (a Hevy title, a
   program text) lands where it did before: data/hevy.js catIndex reads `was`
   off the row, exMergedByName reads the list below.
   [{name, to}]: filled at load. */
const EX_RENAMED_FROM=[];
function exRenamedApply(){
  if(typeof CAT==='undefined')return 0;
  let n=0;
  CAT.forEach(e=>{
    const old=e.was, id=e.id;
    if(!old||e.name===old||EX_RENAMED_FROM.some(g=>g.to===id))return;
    EX_RENAMED_FROM.push({name:old,to:id});
    if(typeof EXN!=='undefined'&&Object.prototype.hasOwnProperty.call(EXN,id)){
      const words=EXN[id][1]?EXN[id][1].split(',').map(w=>w.trim()).filter(Boolean):[];
      if(!words.some(w=>exMergeKey(w)===exMergeKey(old)))words.push(old);
      EXN[id]=[EXN[id][0],words.join(', ')];
    }
    n++;
  });
  return n;
}

/* The id a movement lives under now. Follows a chain (a -> b -> c) and stops on
   a loop rather than spinning. */
function exMergedId(id){
  let n=0;
  while(typeof id==='string'&&Object.prototype.hasOwnProperty.call(EX_MERGED,id)&&n++<8)id=EX_MERGED[id];
  return id;
}

const exMergeKey=s=>fold(String(s||'')).replace(/[^a-z0-9а-яіїєґ]+/g,'');

/* Fold every old entry still in CAT into its kept one. Idempotent: an id that
   already left is skipped, so a test may add a line and call it again. A line
   whose kept id the catalogue does not hold is left alone — the movement stays
   rather than vanish into nothing (test/catalog-dupes.test.js reports it). */
function exMergeApply(){
  if(typeof CAT==='undefined')return 0;
  let moved=0;
  Object.keys(EX_MERGED).forEach(old=>{
    const to=exMergedId(old);
    if(to===old)return;
    const i=CAT.findIndex(e=>e.id===old), keep=CAT.find(e=>e.id===to);
    if(i<0||!keep)return;
    const gone=CAT[i];
    const names=typeof EXN!=='undefined'?EXN:null;
    const oldUk=names&&Object.prototype.hasOwnProperty.call(names,old)?names[old]:null;
    if(names){
      const words=[gone.name].concat(oldUk?[oldUk[0]]:[]).concat(oldUk&&oldUk[1]?oldUk[1].split(','):[])
        .map(w=>String(w).trim()).filter(Boolean);
      const cur=Object.prototype.hasOwnProperty.call(names,to)?names[to]:null;
      /* The kept movement had no Ukrainian name: the old one's names the same movement. */
      const ukName=cur?cur[0]:(oldUk?oldUk[0]:keep.name);
      const have=new Set([keep.name,ukName].concat(cur&&cur[1]?cur[1].split(','):[]).map(exMergeKey));
      const add=[];
      words.forEach(w=>{const k=exMergeKey(w);if(k&&!have.has(k)){have.add(k);add.push(w)}});
      const list=(cur&&cur[1]?cur[1].split(',').map(w=>w.trim()).filter(Boolean):[]).concat(add);
      names[to]=[ukName,list.join(',')];
    }
    EX_MERGED_FROM.push({id:old,name:gone.name,uk:oldUk?oldUk[0]:'',to:to});
    CAT.splice(i,1);
    moved++;
  });
  if(moved){
    /* Indexes built before the fold would still hand out the old entry. */
    if(typeof _CATIDX!=='undefined')_CATIDX.clear();
    if(typeof _SIDX!=='undefined')_SIDX.clear();
  }
  return moved;
}

/* The kept movement a folded name stands for (English or Ukrainian), or null. */
function exMergedByName(name){
  const k=exMergeKey(name); if(!k)return null;
  const hit=EX_MERGED_FROM.find(g=>exMergeKey(g.name)===k||(g.uk&&exMergeKey(g.uk)===k))||
    EX_RENAMED_FROM.find(g=>exMergeKey(g.name)===k);
  return hit&&typeof exById==='function'?exById(hit.to):null;
}

/* Two values for the same movement, one under the kept id and one under the old:
   the newer decision when both were decided, both lists joined, otherwise the
   kept entry's own. */
function exMergeValue(kept,old){
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  if(obj(kept)&&obj(old)&&typeof kept.at==='number'&&typeof old.at==='number')return old.at>kept.at?old:kept;
  if(Array.isArray(kept)&&Array.isArray(old)){
    const key=x=>x&&typeof x==='object'&&x.id!=null?'id:'+x.id:JSON.stringify(x);
    const seen=new Set(kept.map(key));
    return kept.concat(old.filter(x=>!seen.has(key(x))));
  }
  if(obj(kept)&&obj(old)){
    const out=Object.assign({},kept);
    Object.keys(old).forEach(k=>{if(!(k in out))out[k]=old[k]});
    return out;
  }
  return kept;
}

/* Rewrite every old id in a state to its kept id, in place. Returns how many
   values and keys changed (0 = nothing to do, so nothing to save). */
function exMergeState(s){
  if(!s||typeof s!=='object'||!Object.keys(EX_MERGED).length)return 0;
  let n=0;
  const walk=v=>{
    if(Array.isArray(v)){
      for(let i=0;i<v.length;i++){
        const x=v[i];
        if(typeof x==='string'){const k=exMergedId(x);if(k!==x){v[i]=k;n++}}
        else if(x&&typeof x==='object')walk(x);
      }
      return;
    }
    Object.keys(v).forEach(key=>{
      let x=v[key];
      if(typeof x==='string'){const k=exMergedId(x);if(k!==x){v[key]=x=k;n++}}
      else if(x&&typeof x==='object')walk(x);
      const to=exMergedId(key);
      if(to!==key){
        v[to]=Object.prototype.hasOwnProperty.call(v,to)?exMergeValue(v[to],x):x;
        delete v[key];
        n++;
      }
    });
  };
  walk(s);
  /* The lifter's answers to the logger's strange-set questions (domain/validate.js)
     are keyed "<exId>|<flag code>": the movement is the part before the bar. The
     newer answer wins when both movements had one. */
  const ok=s.oddOk;
  if(ok&&typeof ok==='object'&&!Array.isArray(ok))Object.keys(ok).forEach(key=>{
    const i=key.indexOf('|'); if(i<0)return;
    const id=key.slice(0,i), to=exMergedId(id); if(to===id)return;
    const nk=to+key.slice(i);
    ok[nk]=Object.prototype.hasOwnProperty.call(ok,nk)?exMergeValue(ok[nk],ok[key]):ok[key];
    delete ok[key];
    n++;
  });
  return n;
}

/* Where the state arrives (boot, sync): true when something was rewritten. */
function normalizeExMerged(){
  return typeof ST!=='undefined'&&exMergeState(ST)>0;
}

exMergeApply();
exRenamedApply();
