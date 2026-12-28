/* OVERHUMAN — what the supplements section used to do for medicines, and how it ends.

   Ivan, 24 Dec 2026: «ДОБАВКИ БЕЗ ЛІКІВ … Мета: розділ про добавки, а не супровід лікування», and the same day
   «Нагадування треба». So:
     - a reminder is an alarm with the person's own words, for anything they wrote. It never stops here;
     - the check of combinations, the diary of how a medicine felt and the order of injection sites are for nobody new:
       they answer only for entries that had them before, and only until the person has been told twice — once at least
       30 days ahead and once in the last week (suppOldOn). Nobody loses a check they rely on without reading that it goes;
     - nothing recorded is deleted: the diary stays as old records, to read, to download and to delete by hand.
   No name is recognised as a medicine any more, nothing is looked up, and nothing new can get a class.

   Layer rule: files under domain/ and core/ never touch the DOM. */
/* At least 30 days between the first notice and the end, and the second notice in the last 7 of them. */
const SUPP_OLD_DAYS=30;    // @source S594
const SUPP_OLD_AGAIN=7;    // @source S594
/* What the diary of an entry that already has a class asks about: codes, whose words are keys in data/strings/supp.js. */
const SUPP_OLD_CLASS={
  glp1:{red:['abdpain','vomit','hypo','gall','neck','allergy'],common:['nausea','diarr','constip','appetite']},
  insulin:{red:['hypo'],common:[]}, su:{red:['hypo'],common:[]},
  sarm:{red:['jaund','chest','allergy'],common:[]}, peptide:{red:['allergy'],common:[]}, ghs:{red:['hypo','allergy'],common:[]},
};
const suppOldClass=d=>(d&&d.info&&SUPP_OLD_CLASS[d.info.cls])||null;
/* The entries the old functions were for: marked as a medicine before this change, or an injection whose sites take turns. */
function suppOldItems(){
  return suppCustom().filter(d=>suppHas(d.id)&&(!!suppOldClass(d)||!!(d.info&&/^(rx|investigational|unapproved)$/.test(d.info.status))||!!(d.rotate&&d.form==='injection')));
}
/* The day they stop, counted from the day the first notice was answered; null until then. */
function suppOldEnd(){const s=ST.supps||{};return s.oldSeen?addDays(s.oldSeen,SUPP_OLD_DAYS):null}
/* Was the second notice read in the last week before THIS end, or later? Two devices can answer the first one on different
   days, and the later answer moves the end: a second notice read before the new last week does not count, so nobody meets
   the end without having read it. */
function suppOldAgain(){const e=suppOldEnd(), v=(ST.supps||{}).oldSeen2;return !!(e&&v&&v>=addDays(e,-SUPP_OLD_AGAIN))}
/* Do they still work? Yes until the day has come AND the second notice was answered: whoever was away reads it first. */
function suppOldOn(){
  if(!suppOldItems().length)return false;
  const end=suppOldEnd();
  return !(end&&suppOldAgain()&&today()>=end);
}
/* Which notice waits for an answer: 1, 2, or 0 for none. */
function suppOldDue(){
  if(!suppOldOn())return 0;
  const end=suppOldEnd();
  if(!end)return 1;
  return !suppOldAgain()&&today()>=addDays(end,-SUPP_OLD_AGAIN)?2:0;
}
/* «Got it»: the day it was read, a value of its own for each notice (both travel with the settings of this section). */
function suppOldRead(){
  const n=suppOldDue(); if(!n)return;
  suppEdit()[n===1?'oldSeen':'oldSeen2']=today();
}

/* The combinations, while they are still checked: what and "talk to your doctor", none says stop. */
function suppStackNotes(){
  if(!suppOldOn())return[];
  const by={};suppOldItems().forEach(d=>{const c=d.info&&d.info.cls;if(c)(by[c]=by[c]||[]).push(d)});
  const g=by.glp1||[], low=(by.insulin||[]).concat(by.su||[]), names=l=>l.map(d=>d.n), out=[];
  if(g.length>1)out.push({k:'dupGlp1',names:names(g)});
  if(low.length&&g.length+low.length>1)out.push({k:'hypoMix',names:names(g.concat(low))});
  return out;
}

/* ---------- the diary ----------
   ST.supps.fx[date][id][code] = true / false — a switch, not a list, so taking a tick off travels between devices
   (a missing key would be joined back from the other copy). Deleting a day is every code set to false. */
function suppFx(id,d){const f=(ST.supps&&ST.supps.fx)||{};return(f[d||today()]||{})[id]||{}}
function suppFxSet(id,d,code,v){
  const s=suppEdit();s.fx=s.fx&&typeof s.fx==='object'?s.fx:{};
  const k=d||today();s.fx[k]=s.fx[k]||{};s.fx[k][id]=s.fx[k][id]||{};s.fx[k][id][code]=!!v;
}
function suppFxRed(id,d){
  const c=suppOldClass(suppCustom().find(x=>x.id===id)); if(!c||!suppOldOn())return[];
  const f=suppFx(id,d);return c.red.filter(code=>f[code]===true);
}
/* Every day with something ticked, newest first: [{d,id,name,codes}]. name is null when the entry itself was deleted. */
function suppFxDays(id){
  const f=(ST.supps&&ST.supps.fx)||{}, out=[];
  Object.keys(f).sort().reverse().forEach(d=>Object.keys(f[d]||{}).forEach(i=>{
    if(id&&i!==id)return;
    const e=f[d][i]||{}, codes=Object.keys(e).filter(c=>e[c]===true); if(!codes.length)return;
    const def=suppCustom().find(x=>x.id===i);
    out.push({d,id:i,name:def?def.n:null,codes});
  }));
  return out;
}
function suppFxDrop(id,d){Object.keys(suppFx(id,d)).forEach(c=>suppFxSet(id,d,c,false))}
