/* OVERHUMAN — which of our movements a watch exercise is (data/)
   The pure half is domain/garmin-link.js: the code a watch exercise is
   remembered under, the pairs GX_MAP names, the muscle of a category. This
   half reads and writes the person's answers.

   An answer is kept in ST.exAliases beside the names they have settled in an
   import — the same place, the same sync, the same rules: it is a decision a
   person made, so it carries `at`, and the later one wins on every device
   (SYNC_DECISIONS, data/sync.js). A code starts with "g:", and no typed name
   can: exmKey() leaves only letters and digits.

   Nothing here is guessed. A code the table does not name and the person has
   not answered is "unknown": candidates are offered, none is chosen.

   Layer: data/ — reads the store and the catalogue. */

const GX_CANDS=3;

/* The movement the person chose for this code, if it still exists. A read:
   it writes nothing (CLAUDE.md, "a reading does not write"). */
function gxLinkOf(e){
  const k=gxCode(e), a=k&&(ST.exAliases||{})[k];
  return a&&a.id?exById(a.id):null;
}

/* {status:'exact', id, how:'memory'|'table'} · {status:'unknown'} · {status:'none'} (the watch recorded no exercise). */
function gxResolve(e){
  if(!gxCode(e))return{status:'none'};
  const mine=gxLinkOf(e);
  if(mine)return{status:'exact',id:mine.id,how:'memory'};
  const id=gxTableId(e);
  if(id&&exById(id))return{status:'exact',id:id,how:'table'};
  return{status:'unknown'};
}

/* Up to three movements to offer, ids, closest first. A movement the table
   puts in the same Garmin category gets a head start (GX_CAT_BONUS), so the
   category leads unless a movement outside it is clearly the closer name —
   the watch files "leg extensions" under crunches, and offering three
   crunches for it would help nobody. "Weighted" is how the watch says a
   load was used; a set here always has a weight field, so the name is also
   read without it, and with a plural made singular. Ties go in catalogue order. */
const GX_CAT_BONUS=0.15;
function gxCandidates(e){
  const name=gExName(e&&(e.sub||e.cat)); if(!name)return[];
  const bare=name.replace(/^weighted\s+/i,'');
  const one=bare.replace(/([a-z]{3,}[^s\s])s\b/gi,'$1');           // "leg extensions" → "leg extension"
  const inCat=new Set(gxCategoryIds(e)), pool=allEx();
  const fit=x=>Math.max(piFit(name,x),piFit(bare,x),piFit(one,x));
  /* The watch's own name, when we hold a movement of exactly that name, leads. */
  const same=findExByName(name)||findExByName(bare);
  const ranked=pool.map((x,i)=>({id:x.id,i:i,s:Math.round(fit(x)*20)/20+(inCat.has(x.id)?GX_CAT_BONUS:0),c:inCat.has(x.id)}))
    .filter(r=>r.c||r.s>EXM_MIN).sort((a,c)=>c.s-a.s||a.i-c.i).map(r=>r.id);
  /* The table's closest movement for a Garmin name none of ours quite is (GX_NEAR) comes first. */
  const lead=gxNearIds(e).filter(id=>exById(id)).concat(same?[same.id]:[]);
  return lead.filter((id,i)=>lead.indexOf(id)===i).concat(ranked.filter(id=>lead.indexOf(id)<0)).slice(0,GX_CANDS);
}

/* The person matched a watch exercise with one of ours. Kept as a decision. */
function gxLinkSet(e,exId){
  const k=gxCode(e); if(!k||!exId||!exById(exId))return false;
  ST.exAliases=ST.exAliases||{};
  const was=ST.exAliases[k];
  if(was&&was.id===exId)return true;
  ST.exAliases[k]={id:exId,at:Date.now()};
  return save();
}

/* "Add as new", proposed from what the watch said: Garmin's own name, the
   muscle from the name's words and else from the category, the equipment
   from the name's leading word. Nothing is made here — the person confirms
   the form (newExSheet), and makeConfirmedExercise() never makes a twin. */
function gxNewProposal(e){
  const name=gExName(e&&(e.sub||e.cat));
  const p=proposeNewExercise(name,null);
  const v=p.value;
  if(!v.pri.length){
    const k=gxKeys(e), cm=k&&GX_CATMUS[k.cat];
    if(cm)v.pri=cm.slice();
  }
  if(v.eq==='other'){
    for(const w of exmVariants(name)){const q=hevyEquip(w);if(q&&NEWEX_EQ.indexOf(q)>=0){v.eq=q;break}}
  }
  return{name:p.name,pri:v.pri,eq:v.eq,t:v.t,twin:p.twin,value:v};
}
