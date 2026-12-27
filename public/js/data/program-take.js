/* OVERHUMAN — a shared program becomes the person's own copy, and their own becomes a pack to send.

   The rules of what travels are domain/program-share.js; this file joins them to the state. A copy is made switched off,
   so the plan that is on stays on, and it is made through startPlan like any other program. An exercise the sender made
   is matched by its name with one that is already here, and made only when there is none (data/new-exercise.js).
   m.got = '<share id>:<place in the pack>' says which card a copy came from: the card then reads "Added" instead of
   offering the same program twice, and offers it again once the copy is deleted. */

/* One program ('plan') or a folder's programs ('folder') as a pack, or null when there is nothing in it. */
function sharePackOf(kind,id,notes){
  const f=kind==='folder'?planFolderById(id):null;
  const list=(ST.mesos||[]).filter(m=>f?planFolderOf(m)===f.id&&!m.archived:kind!=='folder'&&m.id===id);
  const order=f?planGroups(m=>m.name).find(g=>g.folder&&g.folder.id===f.id):null;
  const ms=order?order.plans.filter(m=>list.indexOf(m)>=0):list;
  return shareClean({folder:f?{name:f.name,color:f.color,icon:f.icon,pic:f.pic}:null,
    programs:ms.map(m=>sharePlan(m,{days:weekOneDays(m),exOf:exById,look:planLook(m),notes:!!notes}))});
}
function shareHasNotes(kind,id){
  const words=p=>p?shareWords(p).length:0;
  return words(sharePackOf(kind,id,true))>words(sharePackOf(kind,id,false));
}
const shareGot=(id,i)=>(ST.mesos||[]).some(m=>m.got===id+':'+i);
const shareGotAll=(id,n)=>Array.from({length:n},(_,i)=>i).every(i=>shareGot(id,i));

function shareExercise(slot,own){
  if(slot.x&&exById(slot.x)&&!own[slot.x])return slot.x;
  const o=own[slot.x]||{name:slot.n}, twin=newExerciseTwin([o.name,o.uk,o.en]);
  if(twin)return twin.id;
  const c=checkNewExercise({uk:o.uk,en:o.en||(o.uk?'':o.name),pri:o.pri||[],sec:o.sec||[],eq:o.eq||'other',t:o.t,uni:o.uni===true});
  const prop=c.ok&&c.value.pri.length?{name:o.name,value:c.value}:proposeNewExercise(o.name);
  const ex=makeConfirmedExercise({ok:true,name:prop.name,value:prop.value});
  return ex?ex.id:'';
}
/* Add what is not here yet: one program of the pack (only = its place) or all. Returns the programs made. */
function shareTake(raw,id,only){
  const pack=shareClean(raw); if(!pack)return[];
  const made=[], first=!onboard().done;
  pack.programs.forEach((p,i)=>{
    if(only!=null&&only!==i||shareGot(id,i))return;
    const own={};p.own.forEach(e=>{own[e.id]=e});
    const days=p.days.map(d=>({name:d.name,slots:d.slots.map(s=>({exId:shareExercise(s,own),sets:s.sets,wk:s.wk,dlw:s.dlw,
      repLow:s.lo,repHigh:s.hi,rest:s.rest,ss:s.ss,tech:s.tech,note:s.note||''})).filter(s=>s.exId)}));
    const r=startPlan({name:p.name,days:days,run:p.plain?'plain':'meso',weeks:p.weeks,startRIR:p.startRIR,endRIR:p.endRIR,kind:'custom',idle:true,orig:'friend'});
    if(!r.ok)return;
    r.meso.got=id+':'+i;
    planLookSet(r.meso,{color:p.color,icon:p.icon,note:p.note});
    made.push(r.meso);
  });
  if(!made.length)return made;
  if(pack.folder&&only==null){
    const at=planFolderAdd(pack.folder.name,pack.folder);
    if(at)made.forEach(m=>planMove(m,at));
  }
  /* A program waiting in the list is not a first run finished: the questions about the person are still to be asked. */
  if(first)onboard().done=false;
  save();
  return made;
}
