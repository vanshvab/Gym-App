/* OVERHUMAN — advice in one place (the lamp; Ivan, 29 Dec: a small, slightly lit button that opens what to improve)

   Advice already lives in four places: the coach's notes in Analytics (domain/coach.js), the gym day card's line about
   tomorrow (domain/one-week.js wkoAhead), the questions on a plan's page and the offers of other modules. This file
   gathers them and writes none of its own: one list for the page behind the lamp, so that nothing is said twice in
   two voices. It reads; it never writes.

     adviceNow()    what bears on today: [{code, …}] — 'ahead' {kind, sport, date}: the legs are kept for a long or hard
                    workout or a start (only with a gym program running, where there is a leg day to move)
     adviceAreas()  the coach's notes by what they are about: [{id, notes, n}], n = the notes that ask for something
     adviceLit()    whether the lamp carries its mark: something for today, or a note that warns */
const ADVICE_AREAS={
  strength:['strdown','flat','failtoomuch','rirlow','rirmissing','rirmix','rirok','repdrop'],
  muscle:['undermev','underhold','overmrv','atmrv','nodirect','oncea','slowmev','dayheavy','deload','deloadweek','weeklast','weeklong','weekof','weekplain','blockdone','noplan','nodata'],
  food:['bulkdown','bulkfast','bulkok','bulkslow','bulkunder','cutfast','cutnoise','cutok','cutslow','cutunder','cutup','protlow','protok']};
function adviceNow(){
  const out=[], m=(ST.mesos||[]).find(x=>x.active), A=m&&!mesoFinished(m)&&typeof wkoAhead==='function'?wkoAhead():null;
  if(A)out.push({code:'ahead',kind:A.kind,sport:A.sport,date:A.date});
  return out;
}
function adviceAreas(){
  const notes=coach();
  return Object.keys(ADVICE_AREAS).map(id=>{const l=notes.filter(n=>ADVICE_AREAS[id].indexOf(n.code)>=0);return{id,notes:l,n:l.filter(n=>n.k!=='ok').length}});
}
function adviceLit(){return adviceNow().length>0||adviceAreas().some(a=>a.notes.some(n=>n.k==='bad'||n.k==='warn'))}
