/* OVERHUMAN — what travels when a program, or a folder of them, is sent.

   Ivan, 23 Dec 2026: «також люди та тренери повинні мати змогу шерити свої
   програми з друзями та клієнтами», «потрібна змога просто переглянути та
   окремо кнопка додати», «також можливість скидати вск папками».

   A shared program is a COPY, never a live link to the sender's plan: the days,
   the exercises, sets, repetitions, rest, supersets, the finisher and the
   weeks. What never travels: a weight (the sender's starting weights
   included), the history, anything about health or the body, which weeks were
   done, and the volume the app learned for the sender — a week-by-week number
   of sets goes only when the program's author wrote one (slot.wk).
   Notes go only when the sender says so.

   The phone and the Worker read a pack through the same shareClean, a list of
   what is allowed: a field it does not know is dropped, not passed on.

     pack    {v:1, folder:null|{name,color,icon,pic?}, programs:[program]}
     program {name, note, color, icon, plain, weeks, startRIR, endRIR, orig,
              days:[{name, slots:[slot]}], own:[exercise]}
     slot    {x: exercise id, n: its name, sets, wk?, dlw?, lo, hi, rest?, ss?, tech?, note?}
     own     the sender's own exercises the days use, so they can be made there

   Where a program came from (m.orig, kept since 23 Dec): 'own' made here,
   'file' read from a document, a photo or pasted text, 'hevy', 'friend' sent
   by someone. '' is a program from before that. Ivan's rule of 23 Dec for
   programs somebody else may own: to a friend after the question "Is this your
   program?", never behind a link (shareAsk, shareLinkable).

   Pure: no DOM, no storage, no app globals — the Worker imports it too. */
const SHARE_MAX={programs:30,days:14,slots:40,own:120,wk:12,chars:200000};   // @source S280 — our own limits
const SHARE_ORIG=['own','file','hevy','friend','lib'];
const shareStr=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const shareInt=(v,lo,hi)=>typeof v==='number'&&isFinite(v)?Math.min(hi,Math.max(lo,Math.round(v))):null;
const shareWord=v=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9]{0,19}$/.test(v)?v:'';
const shareHue=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/.test(v)?v:shareWord(v);   // a programme's colour: blue, or #db4f95
const sharePic=v=>typeof v==='string'&&/^[a-z][a-z-]{0,19}$/.test(v)?v:'';       // a folder's picture: f-ghost
const shareId=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,64}$/.test(v)?v:'';
const shareList=(v,n)=>Array.isArray(v)?v.slice(0,n):[];

function shareSlot(s){
  if(!s||typeof s!=='object')return null;
  const x=shareId(s.x), n=shareStr(s.n,120); if(!x&&!n)return null;
  const o={x:x,n:n,sets:shareInt(s.sets,1,10)||3};
  const lo=shareInt(s.lo,1,100), hi=shareInt(s.hi,1,100);
  if(lo){o.lo=lo;o.hi=Math.max(lo,hi||lo)}
  const wk=shareList(s.wk,SHARE_MAX.wk).map(k=>shareInt(k,1,10));
  if(wk.length&&wk.every(Boolean)&&wk[0]===o.sets){o.wk=wk;const d=shareInt(s.dlw,1,10);if(d)o.dlw=d}
  const rest=shareInt(s.rest,1,1800); if(rest)o.rest=rest;
  const ss=shareId(s.ss); if(ss)o.ss=ss;
  if(s.tech&&shareWord(s.tech.kind))o.tech={kind:shareWord(s.tech.kind),scope:s.tech.scope==='all'?'all':'last'};
  const note=shareStr(s.note,200); if(note)o.note=note;
  return o;
}
function shareOwn(e){
  if(!e||typeof e!=='object')return null;
  const id=shareId(e.id), uk=shareStr(e.uk,120), en=shareStr(e.en,120), name=shareStr(e.name,120)||en||uk;
  if(!id||!name)return null;
  const mus=v=>shareList(v,8).map(shareWord).filter(Boolean);
  return{id:id,name:name,uk:uk,en:en,pri:mus(e.pri),sec:mus(e.sec),eq:shareWord(e.eq),t:shareWord(e.t),uni:e.uni===true};
}
function shareProgram(p){
  if(!p||typeof p!=='object')return null;
  const days=shareList(p.days,SHARE_MAX.days).map(d=>({name:shareStr(d&&d.name,60),
    slots:shareList(d&&d.slots,SHARE_MAX.slots).map(shareSlot).filter(Boolean)})).filter(d=>d.slots.length);
  const name=shareStr(p.name,60);
  if(!days.length||!name)return null;
  const rir=v=>shareInt(v,0,5);
  return{name:name,note:shareStr(p.note,160),color:shareHue(p.color),icon:shareWord(p.icon),plain:p.plain===true,
    weeks:shareInt(p.weeks,1,12)||4,startRIR:rir(p.startRIR),endRIR:rir(p.endRIR),
    orig:SHARE_ORIG.indexOf(p.orig)>=0?p.orig:'',days:days,own:shareList(p.own,SHARE_MAX.own).map(shareOwn).filter(Boolean)};
}
/* Anything → a pack that holds only what is allowed, or null when there is no program in it. */
function shareClean(raw){
  if(!raw||typeof raw!=='object')return null;
  const programs=shareList(raw.programs,SHARE_MAX.programs).map(shareProgram).filter(Boolean);
  if(!programs.length)return null;
  const f=raw.folder&&typeof raw.folder==='object'?raw.folder:null, fname=f?shareStr(f.name,40):'';
  const pic=f?sharePic(f.pic):'';
  return{v:1,folder:fname?Object.assign({name:fname,color:shareWord(f.color),icon:shareWord(f.icon)},pic?{pic:pic}:{}):null,
    programs:fname?programs:programs.slice(0,1)};
}
/* The card's line: what it is, without opening it. */
function shareMeta(pack){
  const p=pack.programs, one=p[0], f=pack.folder;
  return{folder:!!f,name:f?f.name:one.name,color:f?f.color:one.color,icon:f?f.icon:one.icon,n:p.length,
    days:one.days.length,ex:one.days.reduce((a,d)=>a+d.slots.length,0)};
}
/* Every word a person typed into it — for the check of words others read, and for a report. */
function shareWords(pack){
  const out=pack.folder?[pack.folder.name]:[];
  pack.programs.forEach(p=>{
    out.push(p.name,p.note);
    p.days.forEach(d=>{out.push(d.name);d.slots.forEach(s=>out.push(s.n,s.note))});
    p.own.forEach(e=>out.push(e.name,e.uk,e.en));
  });
  return out.filter((x,i,a)=>x&&a.indexOf(x)===i);
}
/* May be somebody else's work: asked before it goes to a friend. */
const shareAsk=pack=>pack.programs.filter(p=>['own','lib'].indexOf(p.orig)<0);
/* A link is for anybody, so what was read from a file or came from a friend stays out of it. */
const shareLinkable=pack=>pack.programs.filter(p=>['file','friend'].indexOf(p.orig)<0);

/* A program of the sender's → its place in a pack.
     o.days   week-one days (weekOneDays)      o.exOf(id)  the exercise
     o.look   {color, icon, note}              o.notes     true: notes go too */
function sharePlan(m,o){
  const own={}, look=o.look||{};
  const days=o.days.map((d,di)=>({name:d.name,slots:d.slots.map((s,si)=>{
    const e=o.exOf(s.exId), sl=((m.days[di]||{}).slots||[])[si]||{};
    if(e&&e.custom)own[e.id]=e;
    return{x:s.exId,n:e?(e.en||e.name||e.uk):'',sets:s.sets,wk:sl.wk,dlw:sl.dlw,lo:s.repLow,hi:s.repHigh,
      rest:s.rest||null,ss:s.ss,tech:s.tech,note:o.notes?s.note:''};
  })}));
  return shareProgram({name:m.name,note:o.notes?look.note:'',color:look.color,icon:look.icon,plain:!!m.plain,weeks:m.weeks,
    startRIR:m.startRIR,endRIR:m.endRIR,orig:m.orig||(m.tpl?'lib':''),days:days,own:Object.keys(own).map(k=>own[k])});
}

if(typeof module!=='undefined'&&module.exports)
  module.exports={SHARE_MAX,shareClean,shareMeta,shareWords,shareAsk,shareLinkable,sharePlan};
