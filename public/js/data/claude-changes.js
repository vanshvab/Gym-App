/* OVERHUMAN — what Claude asked to add, put in by the app itself (worker/mcp-write.js, docs/CLAUDE-CONNECTOR.md)

   Claude never writes the account's copy. A change waits on the server; the regular question what is new
   (data/pulse.js) says so, and this file puts it in with the functions the app's own buttons call, so the same rules
   and limits hold and the sync carries it like anything typed here.

   Two phones may take the same change at once. Every record gets its id from the change, so the merge joins the two
   into one, and a change whose record is here already, or was deleted here, is only reported as done.

   `cl` on a record is when Claude sent it: the Claude screen lists those with Undo. A weight has no id and replaces
   the day's other one, so it goes in as an import of its own, which undoImport takes back with the old value. */
const CLAUDE_SHOW_DAYS=30;   // how far back the list with Undo goes
const claudeId=c=>'cl'+c.id;
const claudeBatch=c=>'icl'+c.id;
const claudeTime=(c,o)=>{const d=new Date(c.at);return o.t!=null?o.t:iso(d)===o.date?d.getHours()*60+d.getMinutes():12*60};
const claudeStart=(o,t)=>{const d=new Date(o.date+'T00:00:00');d.setMinutes(t);return d.getTime()};

const CLAUDE_PUT={
  food(c,o){
    const e=addFood({date:o.date,t:claudeTime(c,o),name:o.name,g:o.g,per:o.per}); if(!e)return false;
    e.id=claudeId(c);e.cl=c.at;return save()!==false;
  },
  water(c,o){
    if(!waterOn())return false;
    const e=waterAdd(o.ml,o.date); if(!e)return false;
    e.id=claudeId(c);e.cl=c.at;return save()!==false;
  },
  weight(c,o){
    const was=(ST.profile.bw||[]).find(b=>b.date===o.date), b=newImportBatch('claude','Claude',{app:'Claude'});
    b.id=claudeBatch(c);b.bw=[o.date];b.cl=c.at;b.kg=o.kg;if(was)b.was.bw=[was];
    addBW(o.kg,o.date);
    ST.profile.bw.find(x=>x.date===o.date).imp=b.id;
    return save()!==false;
  },
  workout(c,o){
    if(!o.ex.every(x=>exById(x.x)))return false;
    ST.sessions.push({id:claudeId(c),date:o.date,started:claudeStart(o,claudeTime(c,o)),mesoId:null,week:0,dayIdx:0,dayName:o.name,durationMin:o.min||0,src:'claude',cl:c.at,
      entries:o.ex.map(x=>({exId:x.x,v:null,note:'',rest:ST.settings.rest,fb:null,ss:null,
        sets:x.sets.map(s=>({w:s.w,reps:s.reps,rir:s.rir==null?'':s.rir,done:true,warm:!!s.warm,fail:false}))}))});
    ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
    return save()!==false;
  },
  /* Switched off, like a program a friend sent: what is on stays on. */
  program(c,o){
    const p=o.p, first=!onboard().done;
    if(!p.days.every(d=>d.slots.every(s=>exById(s.x))))return false;
    const r=startPlan({name:p.name,run:'meso',weeks:p.weeks,startRIR:p.startRIR,endRIR:p.endRIR,kind:'custom',idle:true,orig:'own',
      days:p.days.map(d=>({name:d.name,slots:d.slots.map(s=>({exId:s.x,sets:s.sets,repLow:s.lo,repHigh:s.hi,rest:s.rest,note:s.note||''}))}))});
    if(!r.ok)return false;
    r.meso.id=claudeId(c);r.meso.cl=c.at;
    if(first)onboard().done=false;
    return save()!==false;
  },
};
const CLAUDE_KIND={food:'food',water:'water',workout:'sess',program:'meso'};
const claudeLists=()=>({food:(ST.food&&ST.food.log)||[],water:waterEnts(),workout:ST.sessions||[],program:ST.mesos||[]});
function claudeHas(c){
  if(c.kind==='weight')return(ST.imports||[]).some(b=>b.id===claudeBatch(c))||isGone('imp',claudeBatch(c));
  const id=claudeId(c);
  return(claudeLists()[c.kind]||[]).some(x=>x&&x.id===id)||isGone(CLAUDE_KIND[c.kind],id);
}
/* The changes put in → {done, no, made}: made are those new to this phone. */
function claudePut(list){
  const out={done:[],no:[],made:[]};
  (list||[]).forEach(c=>{
    if(!c||!CLAUDE_PUT[c.kind]||!c.body){if(c&&c.id)out.no.push(c.id);return}
    if(claudeHas(c)){out.done.push(c.id);return}
    let ok=false; try{ok=CLAUDE_PUT[c.kind](c,c.body)}catch(e){}
    if(ok){out.done.push(c.id);out.made.push(c)}else out.no.push(c.id);
  });
  return out;
}

/* ---------- the list with Undo ---------- */
function claudeRecent(){
  const from=Date.now()-CLAUDE_SHOW_DAYS*86400000, L=claudeLists(), out=[];
  Object.keys(L).forEach(kind=>L[kind].forEach(x=>{if(x&&x.cl>from)out.push({kind,id:x.id,at:x.cl,x})}));
  (ST.imports||[]).forEach(b=>{if(b&&b.kind==='claude'&&!b.undone&&b.cl>from)out.push({kind:'weight',id:b.id,at:b.cl,x:{date:b.bw[0],kg:b.kg}})});
  return out.sort((a,b)=>b.at-a.at);
}
/* Takes one back. False when it is not here any more, or it is the program of the workout going on now. */
function claudeUndo(kind,id){
  const x=claudeRecent().find(r=>r.kind===kind&&r.id===id); if(!x)return false;
  if(kind==='food'){undoAddFood(x.x);return true}
  if(kind==='water')return waterDrop(id);
  if(kind==='weight')return!!undoImport(id);
  if(kind==='program')return planDelete(x.x);
  ST.sessions=ST.sessions.filter(s=>s.id!==id);dropRec('sess',id);save();
  return true;
}

/* ---------- asked for by the pulse ---------- */
let CLAUDEBUSY=false;
async function claudeTake(d){
  /* A phone that has not taken the account's copy yet would add to an empty one. */
  if(CLAUDEBUSY||!signedIn()||syncFirst())return;
  CLAUDEBUSY=true;
  try{
    if(d.claude>0){
      const r=claudePut((await api('claude/changes')).changes);
      if(r.made.length)emitData('claude',{made:r.made});
      if(r.done.length||r.no.length)await api('claude/changes',{method:'POST',body:{done:r.done,no:r.no}});
    }
    if(d.advice)await api('claude/advice',{method:'POST',body:{notes:claudeAdvice()}});
  }catch(e){}   // asked again with the next pulse
  finally{CLAUDEBUSY=false}
}
/* The notes as the app shows them, words only, with the rows of their sheet: which muscle, its sets and the landmark
   they are measured against (u: MEV, MRV). */
const claudeAdvice=()=>coach().map(n=>({k:n.k,t:n.t,s:n.s||(n.items||[]).map(i=>i&&i.l).filter(Boolean).join(', '),p:n.p||'',
  u:n.unit||'',i:(n.items||[]).filter(i=>i&&i.l).map(i=>({l:String(i.l),v:typeof i.v==='number'?i.v:null,of:typeof i.of==='number'?i.of:null,t:i.t?String(i.t):''}))}));
