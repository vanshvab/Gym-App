/* OVERHUMAN — a program as its author wrote it: blocks, weeks, days, rows.

   Moved from design/redesign/prototype/program-format/format.js (T50) with its
   logic unchanged: the shape, the readers for every way a cell is written,
   normalize / compat / style / weekView. Checked on Ivan's two bought programs
   (docs/redesign/program-import.md, section 2). Wrapped in one name, PROGF,
   because its helpers (reps, rest, range…) would clash with the app's globals.

   Added here, for the import:
     fromDays(days)   the days an import reads (domain/import-structure.js —
                      each with its block, week and deload when the document
                      says so) → the same program shape, so a PDF read by the
                      model and a table read by rule end up as one thing
     summary(p)       the numbers the check screen states
     blockPlan(p,bi)  one block as the app's mesocycle carries it: the days of
                      its first written week, and for every slot the sets of
                      every written week and of the deload — or why it cannot
                      (the weeks change their movements: the program leads)

   program = { blocks:[ { name, weeks:[ { n, note, deload:null|'semi'|'full', sameAs:null|n,
                 days:[ { name, restAfter:null|'optional'|'required', rows:[row] } ] } ] } ], choices:[…], unread:[…] }
   row     = { name, group:null|'A', warm:[lo,hi]|null, sets, reps:{…}, effort:{early:[lo,hi]|null, last:[lo,hi]|null},
               rest:[loSec,hiSec]|null, tech:null|{kind,scope,sec}, alts:[name…], note }
   effort is RPE as written; RIR = 10 − RPE (rirOf).
   Pure: no DOM, no storage, no catalogue (domain/ rule).                                                      */
const PROGF=(function(){
const num=s=>parseFloat(String(s).replace(',','.'));
const range=s=>{const m=String(s).match(/(\d+(?:[.,]\d+)?)\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?)/);if(m)return[num(m[1]),num(m[2])];
  const o=String(s).match(/\d+(?:[.,]\d+)?/);return o?[num(o[0]),num(o[0])]:null};
const none=s=>!s||/^\s*(n\/?a|none|-|—)\s*$/i.test(s);

/* Reps: "10-12" · "8" · "4, 6, 8" (a different count each set) · "5,4,3+" (the last one open) · "8-10 + 4-6" and
   "10+5" (two parts in one set) · "AMRAP" · "30s HOLD", "30 sec" (time). */
function reps(s){
  const t=String(s||'').trim(); if(!t)return null;
  if(/amrap|max|to failure/i.test(t)&&!/\d/.test(t))return{kind:'open',unit:'reps'};
  if(/\d\s*(s|sec|secs|seconds)\b/i.test(t)||/hold/i.test(t)){const r=range(t);return r?{kind:'time',unit:'sec',lo:r[0],hi:r[1]}:null}
  if(/\+\s*\d/.test(t)){const parts=t.split('+').map(x=>range(x));return parts.every(Boolean)?{kind:'parts',unit:'reps',parts}:null}
  if(/,/.test(t)){const open=/\+\s*$/.test(t), list=t.replace(/\+\s*$/,'').split(',').map(x=>range(x));
    return list.every(Boolean)?{kind:'list',unit:'reps',list,open}:null}
  const r=range(t); if(!r||!/^[~≈]?\s*\d+(?:\s*(?:-|–|to)\s*\d+)?\s*(reps?)?\+?$/i.test(t))return null;
  return{kind:r[0]===r[1]?'fixed':'range',unit:'reps',lo:r[0],hi:r[1],open:/\+\s*$/.test(t)};
}
/* Effort: "~8-9", "10", "7" as RPE; "RIR 2" as reps in reserve, turned into RPE; "N/A" none; "See Notes" none + flag. */
function effort(s){
  const t=String(s||'').trim(); if(none(t))return{v:null};
  if(/see note/i.test(t))return{v:null,seeNote:true};
  const r=range(t); if(!r||r[1]>10||!/^[~≈]?\s*(rpe|rir)?\s*\d/i.test(t))return null;
  return{v:/rir/i.test(t)?[10-r[1],10-r[0]]:r};
}
const rirOf=e=>e?[10-e[1],10-e[0]]:null;
/* Rest: "~1-2 min" · "~15 sec" · "0 min" (straight into the next movement) · "N/A". Seconds. */
function rest(s){
  const t=String(s||'').trim(); if(none(t))return{v:null};
  const r=range(t); if(!r)return null;
  const k=/sec|\bs\b/i.test(t)?1:/min|′|'/i.test(t)?60:null; if(!k)return null;
  return{v:[Math.round(r[0]*k),Math.round(r[1]*k)]};
}
/* A technique on the last set or on every set. Kinds are the mechanisms, not the author's brand names. */
const TECH=[['myo',/myo-?\s*reps?/i],['dropmech',/mechanical\s+drop-?\s*set/i],['drop',/drop-?\s*set/i],
  ['partial-long',/long-?\s*length(ened)?\s+partials?|lengthened\s+partials?/i],['partial-in',/integrated\s+partials?/i],
  ['stretch',/static\s+stretch|loaded\s+stretch/i],['restpause',/rest-?\s*pause/i],['cluster',/cluster/i],
  ['failure',/^\s*(to\s+)?failure\s*$/i],['iso',/iso(metric)?\s*hold/i],['tempo',/tempo|eccentric|negative/i]];
function tech(s){
  const t=String(s||'').trim(); if(none(t))return{v:null};
  const k=TECH.find(x=>x[1].test(t)); if(!k)return null;
  const sec=(t.match(/(\d+)\s*sec/i)||[])[1];
  return{v:{kind:k[0],scope:/all sets/i.test(t)?'all':'last',sec:sec?+sec:null,text:t}};
}
/* "A1: Cable Curl" / "A2. Pushdown": movements done back to back. */
function named(s){const m=String(s||'').match(/^\s*([A-F])\s*(\d)\s*[:.)]\s*(.+)$/);return m?{name:m[3].trim(),group:m[1],pos:+m[2]}:{name:String(s||'').trim(),group:null,pos:null}}

/* A written name is a movement plus the way to do it. "Slow-Eccentric DB Curl", "Paused Barbell RDL", "Bottom-Half
   Preacher Curl" are a curl, a deadlift and a curl the catalogue already has — done slowly, with a pause, in half the
   range. The way is kept on the slot (`how`), the movement is matched without it, and nothing is added to the
   catalogue for a tempo. A name may also be a slot to fill ("Weak Point Exercise 1"), a stretch, two movements in one
   set ("… + Kelso Shrug") or a choice the author leaves open ("Squat or Machine Squat"). */
const HOW=[['tempo',/\b(slow[-\s]eccentric|eccentric[-\s]accentuated|slow)\b/i],['pause',/\b(paused?|dead[-\s]stop)\b/i],
  ['range',/\b(bottom[-\s](half|2\/3)|top[-\s]half|super[-\s]rom|lengthened|stretch[-\s]only|squeeze[-\s]only)\b/i],
  ['tension',/\bconstant[-\s]tension\b/i],['style',/\b(n1[-\s]style|modified)\b/i]];
function movement(name){
  let t=String(name||'').replace(/\s+/g,' ').replace(/(\w)- (\w)/g,'$1-$2').trim();          // "Single- Arm" is a line break in a cell
  if(/weak point exercise/i.test(t))return{kind:'choice',base:null,how:[],optional:/optional/i.test(t),text:t};
  if(/^see the .*table/i.test(t))return{kind:'ref',base:null,how:[],text:t};
  if(/static stretch/i.test(t))return{kind:'stretch',base:t.replace(/\s*\(?\d+\s*s(ec)?\)?\s*$/i,'').trim(),how:[],text:t};
  const how=[]; const par=[]; t=t.replace(/\(([^)]*)\)/g,(m,x)=>{par.push(x.trim());return' '}).replace(/\s+/g,' ').trim();
  par.forEach(x=>how.push({kind:/partial|dropset|drop set|rom/i.test(x)?'range':/reps?\b|\d\s*(up|down)/i.test(x)?'dose':'cue',text:x}));
  const parts=t.split(/\s+\+\s+/), opts=t.split(/\s+or\s+|\s*,\s+/i);
  let base=parts[0]; const strip=x=>{HOW.forEach(h=>{const m=x.match(h[1]);if(m){how.push({kind:h[0],text:m[0]});x=x.replace(h[1],' ')}});return x.replace(/\s+/g,' ').replace(/^[-\s]+|[-\s]+$/g,'').trim()};
  if(parts.length>1)return{kind:'combo',base:strip(parts[0]),with:parts.slice(1).map(strip),how,text:name};
  if(opts.length>1&&opts.every(o=>o.split(' ').length>=1&&o.length>3))return{kind:'either',base:strip(opts[0]),or:opts.slice(1).map(strip),how,text:name};
  return{kind:'movement',base:strip(base),how,text:name};
}
function row(c,unread,where){
  const bad=(f,v)=>{unread.push({field:f,text:v,where});return null};
  const n=named(c.exercise), R=reps(c.reps)||bad('reps',c.reps), W=none(c.warm)?null:(range(c.warm)||bad('warm',c.warm));
  const one=c.effort!=null&&c.effort!=='', eE=effort(one?c.effort:c.effort_early), eL=effort(one?c.effort:c.effort_last);
  if(!eE)bad('effort',one?c.effort:c.effort_early); if(!eL&&!one)bad('effort',c.effort_last);
  const Rs=rest(c.rest)||bad('rest',c.rest), T=tech(c.technique)||bad('technique',c.technique);
  const sets=/^\d+$/.test(String(c.sets||'').trim())?+c.sets:bad('sets',c.sets);
  return{name:n.name,group:n.group,pos:n.pos,warm:W,sets,reps:R,
    effort:{early:eE?eE.v:null,last:eL?eL.v:null,seeNote:!!((eE&&eE.seeNote)||(eL&&eL.seeNote))},
    rest:Rs?Rs.v:null,tech:T?T.v:null,alts:[c.alt1,c.alt2].filter(x=>!none(x)).map(x=>String(x).trim()),note:c.note||''};
}
/* Two weeks are the same when every row says the same thing — the notes aside. A repeat is kept as a pointer. */
const link=blocks=>blocks.forEach(b=>b.weeks.forEach((w,i)=>{const s=sig(w);for(let j=0;j<i;j++)if(!b.weeks[j].sameAs&&sig(b.weeks[j])===s){w.sameAs=b.weeks[j].n;break}}));
const sig=w=>JSON.stringify(w.days.map(d=>[d.name,d.restAfter,d.rows.map(r=>[r.name,r.group,r.warm,r.sets,r.reps,r.effort.early,r.effort.last,r.rest,r.tech&&[r.tech.kind,r.tech.scope,r.tech.sec],r.alts])]));

function normalize(raw){
  const unread=[], blocks=[]; let B=null,W=null,D=null;
  (raw.rows||[]).forEach(r=>{
    const bn=r.block||'', wn=r.week;
    if(!B||B.name!==bn){B={name:bn,weeks:[]};blocks.push(B);W=null}
    if(!W||W.n!==wn){const note=r.weekNote||null;W={n:wn,note,deload:note&&/deload/i.test(note)?(/full/i.test(note)?'full':'semi'):null,sameAs:null,days:[]};B.weeks.push(W);D=null}
    if(!D||D.name!==r.day){D={name:r.day,restAfter:null,rows:[]};W.days.push(D)}
    D.rows.push(row(r.cells,unread,{block:bn,week:wn,day:r.day,page:r.page}));
  });
  (raw.rests||[]).forEach(x=>{const b=blocks.find(b=>b.name===(x.block||'')), w=b&&b.weeks.find(w=>w.n===x.week), d=w&&w.days.find(d=>d.name===x.after);
    if(d)d.restAfter=/mandatory|required/i.test(x.text)?'required':'optional'; else unread.push({field:'rest day',text:x.text,where:x})});
  link(blocks);
  return{blocks,choices:(raw.choices||[]).map(c=>({zone:c.cells[0],options:c.cells.slice(1)})),unread};
}

/* What changes from one written week to the next, by field — the thing the app's own ramp would have to reproduce. */
function changes(a,b){
  const out={exercises:0,sets:0,reps:0,effort:0,tech:0,rest:0};
  b.days.forEach((d,di)=>{const p=a.days[di]; if(!p){out.exercises+=d.rows.length;return}
    d.rows.forEach((r,ri)=>{const q=p.rows[ri]; if(!q||q.name!==r.name){out.exercises++;return}
      if(q.sets!==r.sets)out.sets++; if(JSON.stringify(q.reps)!==JSON.stringify(r.reps))out.reps++;
      if(JSON.stringify(q.effort)!==JSON.stringify(r.effort))out.effort++; if(JSON.stringify(q.tech)!==JSON.stringify(r.tech))out.tech++;
      if(JSON.stringify(q.rest)!==JSON.stringify(r.rest))out.rest++})});
  return out;
}
/* Can the app's mesocycle carry this program, or does the program lead itself?
   The app's block is one week of days that the app ramps: sets go up, the reserve goes down, the movements stay.
   'meso'   one written week — the app ramps it, as it does today.
   'chain'  several blocks, each one written week — a queue of mesocycles.
   'script' the program writes its own weeks: something moves that a ramp does not produce (movements, rep windows,
            a technique, sets going down outside a deload), or a row holds what a mesocycle slot cannot (a different
            count each set, two parts in one set, time instead of reps). The program then leads; the app follows it. */
function compat(p){
  const why=[], add=(code,n)=>{if(n)why.push({code,n})};
  let weeks=0,distinct=0; const tot={exercises:0,sets:0,reps:0,effort:0,tech:0,rest:0};
  p.blocks.forEach(b=>{weeks+=b.weeks.length;distinct+=b.weeks.filter(w=>!w.sameAs).length;
    b.weeks.forEach((w,i)=>{if(i){const c=changes(b.weeks[i-1],w);Object.keys(c).forEach(k=>tot[k]+=c[k])}})});
  const rows=[].concat.apply([],p.blocks.map(b=>[].concat.apply([],b.weeks.map(w=>[].concat.apply([],w.days.map(d=>d.rows))))));
  add('weeks-differ',distinct>p.blocks.length?distinct:0); add('movements-change',tot.exercises); add('rep-window-changes',tot.reps);
  add('technique-changes',tot.tech); add('sets-change',tot.sets); add('effort-changes',tot.effort);
  add('reps-per-set',rows.filter(r=>r.reps&&(r.reps.kind==='list'||r.reps.kind==='parts')).length);
  add('timed',rows.filter(r=>r.reps&&r.reps.kind==='time').length);
  add('deload-written',p.blocks.reduce((a,b)=>a+b.weeks.filter(w=>w.deload).length,0));
  const script=why.some(w=>['weeks-differ','movements-change','rep-window-changes','technique-changes','sets-change','effort-changes','deload-written'].indexOf(w.code)>=0);
  return{mode:script?'script':p.blocks.length>1?'chain':'meso',weeks,distinct,blocks:p.blocks.length,why};
}
/* What a set trains for, from how it is written. Heavy and few with long rest builds strength; moderate reps near
   failure build muscle; a hold or a stretch is mobility or isometric work. Counted per working set. */
function setStyle(r){
  if(!r.reps)return'unknown';
  if(r.reps.kind==='time')return'hold';
  const hi=r.reps.kind==='list'?Math.max.apply(null,r.reps.list.map(x=>x[1])):r.reps.kind==='parts'?r.reps.parts[0][1]:r.reps.hi;
  if(hi==null)return'hypertrophy';
  return hi<=5?'strength':hi<=6&&r.rest&&r.rest[1]>=180?'strength':'hypertrophy';
}
function style(p){
  const n={strength:0,hypertrophy:0,hold:0,unknown:0};
  p.blocks.forEach(b=>b.weeks.forEach(w=>w.days.forEach(d=>d.rows.forEach(r=>n[setStyle(r)]+=(r.sets||0)))));
  const all=n.strength+n.hypertrophy+n.hold||1, s=n.strength/all, h=n.hold/all;
  return{sets:n,share:{strength:+s.toFixed(3),hypertrophy:+(n.hypertrophy/all).toFixed(3),hold:+h.toFixed(3)},
    kind:h>=0.5?'mobility':s>=0.6?'strength':s>=0.2?'mixed':'hypertrophy'};
}
/* One week, in the shape every algorithm of the app already reads: days of slots. A mesocycle and a script give the
   same shape, so volume, progression, advice and the weekly report need no second code path. */
function weekView(p,bi,wi){
  const b=p.blocks[bi], w0=b.weeks[wi], w=w0.sameAs!=null?b.weeks.find(x=>x.n===w0.sameAs):w0;
  return{block:b.name,n:w0.n,deload:w0.deload,days:w.days.map(d=>({name:d.name,restAfter:d.restAfter,slots:d.rows.map(r=>({
    name:r.name,group:r.group,sets:r.sets,warm:r.warm,
    repLow:r.reps&&r.reps.lo!=null?r.reps.lo:null,repHigh:r.reps&&r.reps.hi!=null?r.reps.hi:null,reps:r.reps,
    rirEarly:rirOf(r.effort.early),rirLast:rirOf(r.effort.last),rest:r.rest,tech:r.tech,alts:r.alts,note:r.note}))}))};
}

/* ---------- the import's days → the program shape ----------
   A day the reader returned: {name, block, week, deload, restAfter,
   items:[{name, sets, repLow, repHigh, rir, rpe, rpeLast, rest, superset,
   technique, note, track, minutes}]}. A day with no week belongs to week 1,
   so a one-week paste stays one week. Numbers the reader did not give stay
   null and are named in `unread`, never guessed. */
function fromDays(days){
  const unread=[], blocks=[]; let B=null,W=null;
  (days||[]).forEach(d=>{
    const bn=String(d.block||''), wn=d.week>0?Math.round(d.week):(W&&B&&B.name===bn?W.n:1);
    if(!B||B.name!==bn){B=blocks.find(b=>b.name===bn)||null;if(!B){B={name:bn,weeks:[]};blocks.push(B)}W=null}
    if(!W||W.n!==wn){W=B.weeks.find(w=>w.n===wn)||null;if(!W){W={n:wn,note:null,deload:null,sameAs:null,days:[]};B.weeks.push(W)}}
    if(d.deload==='semi'||d.deload==='full')W.deload=d.deload;
    const D={name:String(d.name||''),restAfter:d.restAfter==='optional'||d.restAfter==='required'?d.restAfter:null,rows:[]};
    W.days.push(D);
    (d.items||[]).forEach(it=>{
      const where={block:bn,week:wn,day:D.name};
      const timed=it.track==='dur'||it.track==='dist';
      const lo=it.repLow!=null?it.repLow:it.repHigh, hi=it.repHigh!=null?it.repHigh:it.repLow;
      const R=timed?(it.minutes>0?{kind:'time',unit:'sec',lo:it.minutes*60,hi:it.minutes*60}:null)
        :lo!=null?{kind:lo===hi?'fixed':'range',unit:'reps',lo,hi,open:false}:null;
      if(!R&&!timed)unread.push({field:'reps',text:it.raw||'',where});
      const e=it.rpe!=null?[it.rpe,it.rpe]:it.rir!=null?[10-it.rir,10-it.rir]:null;
      const T=it.technique?tech(it.technique):{v:null};
      if(!T)unread.push({field:'technique',text:it.technique,where});
      D.rows.push({name:String(it.name||''),group:it.superset||null,pos:null,warm:null,
        sets:timed?1:(it.sets>0?it.sets:null),reps:R,
        effort:{early:e,last:it.rpeLast!=null?[it.rpeLast,it.rpeLast]:e,seeNote:false},
        rest:it.rest>0?[it.rest,it.rest]:null,tech:T?T.v:null,alts:[],note:it.note||''});
      if(!timed&&!(it.sets>0))unread.push({field:'sets',text:it.raw||'',where});
    });
  });
  blocks.forEach(b=>b.weeks.sort((x,y)=>x.n-y.n));
  link(blocks);
  return{blocks,choices:[],unread};
}
/* What the check screen says: how much there is, and who leads it. */
function summary(p){
  const c=compat(p);
  let days=0,rows=0,deloads=0,rests=0;
  p.blocks.forEach(b=>b.weeks.forEach(w=>{if(w.deload)deloads++;
    w.days.forEach(d=>{days++;rows+=d.rows.length;if(d.restAfter)rests++})}));
  return{blocks:p.blocks.length,weeks:c.weeks,distinct:c.distinct,trainings:days,rows,unread:p.unread.length,
    deloads,rests,mode:c.mode,why:c.why,style:style(p).kind};
}
/* One block as a mesocycle of the app: the days of its first working week,
   and per slot the sets the author wrote for each working week (wk) and for
   the deload (dlw). The app's mesocycle keeps the movements of week 1 and
   changes only sets and reserve, so this holds only while every working week
   has the same days and the same movements in the same places; otherwise
   `fits` is false with the first place it breaks. The reserve per week is
   what the author wrote for the early sets — the most common value across
   the week's rows — from the first working week to the last. */
function blockPlan(p,bi){
  const b=p.blocks[bi]; if(!b)return null;
  const views=b.weeks.map((w,wi)=>weekView(p,bi,wi));
  const work=views.filter(v=>!v.deload), load=views.find(v=>v.deload)||null;
  if(!work.length)return{fits:false,why:'no-working-week',weeks:0,days:[]};
  const base=work[0];
  const same=(v,strict)=>v.days.length===base.days.length&&v.days.every((d,di)=>d.slots.length===base.days[di].slots.length&&
    d.slots.every((s,si)=>s.name===base.days[di].slots[si].name));
  const off=work.findIndex(v=>!same(v));
  const fits=off<0&&(!load||same(load));
  const rirOfWeek=v=>{const n={};v.days.forEach(d=>d.slots.forEach(s=>{if(s.rirEarly){const k=s.rirEarly[0];n[k]=(n[k]||0)+1}}));
    const ks=Object.keys(n);return ks.length?+ks.sort((a,b)=>n[b]-n[a]||a-b)[0]:null};
  const days=base.days.map((d,di)=>({name:d.name,restAfter:d.restAfter,slots:d.slots.map((s,si)=>Object.assign({},s,
    fits?{wk:work.map(v=>v.days[di].slots[si].sets),dlw:load?load.days[di].slots[si].sets:null}:{}))}));
  return{fits,why:fits?null:{week:off>=0?work[off].n:load.n},weeks:work.length,deload:!!load,
    startRIR:rirOfWeek(base),endRIR:rirOfWeek(work[work.length-1]),days};
}
return{reps,effort,rest,tech,named,movement,HOW,normalize,changes,compat,style,setStyle,weekView,rirOf,TECH,
  fromDays,summary,blockPlan,link};
})();
if(typeof module!=='undefined')module.exports=PROGF;
