/* OVERHUMAN — the running workout
   The session clock, the rest timer, and the comparison between what the plan
   handed out at the start and what was actually trained.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- time ----------
   Nothing here counts. Every figure is the difference between a stored
   timestamp and the moment it is asked for, so a backgrounded tab, a locked
   phone and an app that was killed and reopened all read the same clock.
   `now` is always passed in: the arithmetic can be tested without waiting.   */
function elapsedSec(started,now){
  if(!(started>0))return 0;
  return Math.max(0,Math.floor((now-started)/1000));
}
/* 0:07 · 12:40 · 1:02:05 — an hour gets its own field instead of "62:05". */
function fmtClock(sec){
  sec=Math.max(0,Math.floor(sec||0));
  const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
  return h?h+':'+pad2(m)+':'+pad2(s):m+':'+pad2(s);
}
/* The rest timer is its end time, stored in the draft beside the sets. */
function restStart(sec,now,ex){
  sec=Math.max(0,Math.round(sec||0));
  return sec?{end:now+sec*1000,total:sec,ex:ex==null?-1:ex}:null;
}
function restLeft(rest,now){
  if(!rest||!(rest.end>now))return 0;
  return Math.ceil((rest.end-now)/1000);
}
/* +15 / -15. Taking away more than is left ends the rest. */
function restBump(rest,delta,now){
  if(!restLeft(rest,now))return null;
  const end=rest.end+delta*1000;
  if(end<=now)return null;
  return{end,total:Math.max(1,(rest.total||0)+delta),ex:rest.ex};
}
/* ---------- the set timer ----------
   A timed set (a stretch, a plank, cardio by time) counts down from its own
   number (Ivan, 15 Dec, forwarded: «Ставиш ціль і він сигналить коли
   кінець»). Like the rest it is timestamps in the
   draft, so a locked phone, a background tab and a reload read the same:
     {ei, si, total, end}           running: ends at `end` (ms)
     {ei, si, total, end:0, rem}    paused: `rem` ms were left
   total is in seconds. One at a time: the draft holds one. */
function stimStart(sec,now,ei,si){
  sec=Math.max(0,Math.round(sec||0));
  return sec?{ei,si,total:sec,end:now+sec*1000,rem:0}:null;
}
/* Milliseconds left. */
function stimRem(st,now){
  if(!st)return 0;
  return Math.max(0,st.end?st.end-now:(st.rem||0));
}
/* Whole seconds left, as the clock shows them (9:58 until 9:57 is reached). */
function stimLeft(st,now){return Math.ceil(stimRem(st,now)/1000)}
function stimPause(st,now){
  if(!st||!st.end)return st;
  return{ei:st.ei,si:st.si,total:st.total,end:0,rem:stimRem(st,now)};
}
function stimResume(st,now){
  if(!st||st.end)return st;
  return{ei:st.ei,si:st.si,total:st.total,end:now+(st.rem||0),rem:0};
}
/* The seconds a set's timer starts from: the number typed, else the target. */
function stimSec(en,s){
  return s&&s.sec>0?+s.sec:(en&&en.tgt&&en.tgt.sec>0?+en.tgt.sec:0);
}
/* After the rest, the timed set's own clock (Ivan, 20 Dec: «після паузи має
   запускатись час сету»). The rest ended at `at` (its end, or the moment it
   was skipped); the next open set — the one the workout bar names
   (draftCursor) — is timed and has seconds: its timer starts at `at`, not at
   the moment the app noticed, so a locked phone, the background and a reload
   read the same. Nothing for a set with reps, a set with no seconds, or while
   a timer already exists (the draft holds one). Nor when the whole timer
   would already be over by `now`: the app was away for all of it, and a set
   nobody saw start is not ticked for them — the play key waits instead.
   No lead-in of its own: the rest's last five seconds are counted down
   aloud and on screen, and that is the moment to get into position. */
function stimAfterRest(d,at,now){
  if(!d||d.stimer||!(at>0)||!Array.isArray(d.entries))return null;
  const c=draftCursor(d); if(!c||c.si<0)return null;
  const en=d.entries[c.ei], s=en&&en.sets[c.si];
  if(!s||s.done||trackHasReps(exTrack(exById(en.exId))))return null;
  const sec=stimSec(en,s);
  if(!sec||now>=at+sec*1000)return null;
  return stimStart(sec,at,c.ei,c.si);
}
/* Seconds done so far: what a set stopped early records. */
function stimDone(st,now){
  if(!st)return 0;
  return Math.max(0,Math.round((st.total*1000-stimRem(st,now))/1000));
}
/* The interval beeps of a set of `total` seconds, one every `every`: every
   whole multiple before the end, never at the end itself — the end has its
   own signal. 600 s every 30 s: 30, 60 … 570. */
function stimBeeps(total,every){
  const out=[];
  if(!(every>0)||!(total>0))return out;
  for(let t=every;t<total;t+=every)out.push(t);
  return out;
}
/* The beep that falls between two readings of the clock (seconds done,
   `from` excluded, `to` included), or 0. One reading a second or more often
   finds each beep once; a reading after a long gap (the app was away) finds
   only one it has just passed, never a burst. */
function stimBeepDue(total,every,from,to){
  if(!(every>0)||!(to>from))return 0;
  const m=Math.floor(to/every)*every;
  return m>from&&m>0&&m<total&&to-m<2?m:0;
}
/* Minutes the session lasted: the figure typed at the finish if there is one,
   otherwise the clock. */
function sessionMinutes(d,now){
  const f=d&&d.fin;
  if(f&&typeof f.dur==='number'&&f.dur>=0)return Math.round(f.dur);
  return Math.round(elapsedSec(d&&d.started,now)/60);
}
/* Where the lifter is (the workout bar): the movement of the last ticked set
   if it has a set left, else the next open one after it, and only then a
   movement before it that was skipped (Ivan, 7 Dec: the bar named one he had
   passed over). n is the working set's number as he counts it (warm-ups
   apart), work how many working sets the movement has; a warm-up next is
   warm with n 0. */
function draftCursor(d){
  const en=(d&&d.entries)||[];
  if(!en.length)return null;
  let last=-1;
  en.forEach((e,i)=>{if((e.sets||[]).some(s=>s.done))last=i});
  const order=[];
  for(let i=Math.max(0,last);i<en.length;i++)order.push(i);
  for(let i=0;i<Math.max(0,last);i++)order.push(i);
  const at=(i,j)=>{
    const sets=en[i].sets||[], s=sets[j], work=sets.filter(x=>!x.warm).length;
    const n=s&&!s.warm?sets.slice(0,j+1).filter(x=>!x.warm).length:0;
    return{ei:i,si:j,exId:en[i].exId,of:sets.length,n,work,warm:!!(s&&s.warm)};
  };
  for(const i of order){const j=(en[i].sets||[]).findIndex(s=>!s.done);if(j>=0)return at(i,j)}
  return at(en.length-1,-1);
}

/* A draft read back from storage, made safe to draw.
   It was written by some earlier version of the app, or by a write that did
   not finish, so nothing in it is taken on trust. This is not tidiness: the
   logger is the first screen a lifter with an open workout sees, and a shape
   it cannot draw throws before the tab bar is rendered — a blank page with no
   way back to the button that would throw the workout away.
   Returns the draft, repaired in place, or null when nothing is left of it. */
/* ---------- the rest after a working set ----------
   One answer, read live: the rest chosen for this movement (in the workout,
   en.rest; in the plan, slot.rest) and otherwise the one in Settings. A rest
   is stored on an entry or a slot only when the person picked it for that
   movement; everything else holds null and follows Settings, so changing the
   setting changes the next timer — in a running workout and in every plan
   (Ivan, 15 Dec: «І я не певен що таймер в налаштуваннях працює в
   тренуванні» — it did not: the setting was copied into every slot and entry
   when they were made). 150 s is the store's own default (core/store.js). */
function restDefault(){return(ST.settings&&ST.settings.rest>0)?ST.settings.rest:150}
function restFor(x){return(x&&x.rest>0)?x.rest:restDefault()}
/* Before 15 Dec every slot and entry was made holding a copy of the setting,
   so a copy cannot be told from a choice. Once per plan (and per draft), where
   the state arrives: a rest equal to the setting as it stands is the copy and
   becomes null. Nothing anyone sees changes at that moment — restFor gives
   the same number — and from then on it follows Settings. A rest that differs
   is kept: that one was picked. The record is marked (restOwn) so it is done
   once: after it, a rest equal to the setting may well be a choice. Returns
   true when it changed something. */
function restOwnPlan(m){
  if(!m||typeof m!=='object'||m.restOwn)return false;
  const def=restDefault();
  (Array.isArray(m.days)?m.days:[]).forEach(d=>(d&&Array.isArray(d.slots)?d.slots:[]).forEach(sl=>{
    if(sl&&(!(sl.rest>0)||sl.rest===def))sl.rest=null}));
  m.restOwn=true;return true;
}
function normalizeRest(){
  let moved=false;
  (Array.isArray(ST.mesos)?ST.mesos:[]).forEach(m=>{if(restOwnPlan(m))moved=true});
  return moved;
}

/* ---------- mini-sets in the running workout ----------
   The rules of counting them are in stimulus.js; here is how one is taken.
   Myo-reps (Borge Fagerli): after the activation set, about 15 s of pause,
   then a few reps with the same weight, again and again until a mini-set
   falls short of its target — then it is enough. The target is a third of
   the activation set's reps, 3 to 5 for a set of 9 to 15: 12 reps -> 4.
   A drop set: no pause, the weight down by about a third, reps to failure.
   The type is the programme's (slot.tech, data/program-format.js); a plan
   that names none gets myo-reps. These are practitioner values, C.          */
const MINI_REST={myo:15,drop:0};   // @source S154
const MINI_DROP=0.3;               // @source S154
const MYO_PART=3, MYO_MIN=2, MYO_MAX=5;   // @source S154
const MINI_TECH={myo:'myo',restpause:'myo',drop:'drop',dropmech:'drop'};
/* The kind a plan slot asks for, or null when it names none of these. */
function miniKindOf(sl){const k=sl&&sl.tech&&sl.tech.kind;return MINI_TECH[k]||null}
/* The finisher the app offers for slot sl of plan m in week w: none in the light week, planned or started early on the
   deload signal (both are isDeload), and none in a muscle's recovery session (rec: half the sets on purpose), whichever way the finisher came: the first run, an imported programme. The one
   place anything reads it from; a mini-set added by hand is the person's own (Ivan, 22 Dec).   @source S214 */
function slotFinisher(m,w,sl,rec){return rec||m&&isDeload(m,w)?null:miniKindOf(sl)}
/* Myo-reps are not carried by a swap onto a multi-joint lift: the plan, or the workout, asked for them on another movement. */
const finisherFits=(kind,exId)=>MINI_TECH[kind]!=='myo'||(exById(exId)||{}).t==='isolation';
/* The slot after a swap. Written as null, never deleted: a missing field cannot travel to the other device. */
function finisherSwapped(sl){if(sl&&sl.tech&&!finisherFits(sl.tech.kind,sl.exId))sl.tech=null}
/* The kind of a set's mini-sets: the one it already has, else the movement's. */
function miniKind(en,s){return(s&&MINI_REST[s.mk]!=null?s.mk:null)||(en&&MINI_REST[en.mini]!=null?en.mini:'myo')}
/* The reps a myo mini-set aims for: 12 -> 4, 15 -> 5, 6 -> 2. */
function myoTarget(s){return clamp(Math.round((+(s&&s.reps)||0)/MYO_PART),MYO_MIN,MYO_MAX)}
/* Enough: the latest myo mini-set came up short of its target. */
function myoEnough(s){
  const l=miniDone(s).slice(-1)[0];
  return!!(l&&s.mk!=='drop'&&+l.reps<myoTarget(s));
}
/* A drop set's weight: a third off the weight before it, to the step the gym
   has (loadStep, meso.js): 90 -> 62.5, 40 -> 27.5, 15 -> 11. */
function miniDropW(w){
  const x=(+w||0)*(1-MINI_DROP), st=loadStep(x);
  return x>0?Math.round(Math.round(x/st)*st*100)/100:'';
}
/* One more mini-set on set s of entry en: same weight for myo-reps, the
   weight down for a drop set; reps empty until they are typed. */
function miniAdd(en,s){
  const k=miniKind(en,s), list=s.mini=Array.isArray(s.mini)?s.mini:[];
  const before=list.length?list[list.length-1].w:s.w;
  s.mk=k;
  const m={w:k==='drop'?miniDropW(before):(s.w===''||s.w==null?'':+s.w),reps:''};
  list.push(m);
  return m;
}

function normalizeDraft(d){
  if(!d||typeof d!=='object')return null;
  if(!Array.isArray(d.entries))d.entries=[];
  d.entries=d.entries.filter(en=>en&&typeof en==='object'&&en.exId);
  /* A rest is a choice or nothing (restFor); a draft from before 15 Dec has
     the setting copied into every entry, taken back once (restOwnPlan). */
  const own=!!d.restOwn, def=restDefault();
  d.entries.forEach(en=>{
    en.sets=Array.isArray(en.sets)?en.sets.filter(s=>s&&typeof s==='object'):[];
    if(!(en.rest>0)||(!own&&en.rest===def))en.rest=null;
    if(typeof en.note!=='string')en.note='';
    if(en.pain&&(typeof en.pain!=='object'||!Array.isArray(en.pain.held)))en.pain=null;
  });
  if(!(d.started>0))d.started=Date.now();
  if(!d.id)d.id=uid();
  if(typeof d.dayName!=='string')d.dayName='—';
  if(typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date))d.date=today();
  if(!d.fb||typeof d.fb!=='object')d.fb={};
  if(!d.fin||typeof d.fin!=='object')d.fin={};
  if(d.plan&&!Array.isArray(d.plan))delete d.plan;
  /* A rest that ended while the app was away: the timed set after it has
     been running since its end (stimAfterRest). */
  if(!restLeft(d.rest,Date.now())){
    const st=d.rest&&d.rest.end>0?stimAfterRest(d,d.rest.end,Date.now()):null;
    if(st)d.stimer=st;
    d.rest=null;
  }
  d.restOwn=true;
  return d;
}

/* ---------- a note belongs to the movement ----------
   "Seat 4, wider grip" typed in the gym was gone the next week unless the plan
   was updated at the finish, and never reached another program (Ivan approved
   the fix 22 Dec: «тестуй, покращуй, запускай»).

   profile.exNote[exId] = {v, old, at}: `v` is the person's own note, '' once
   they cleared it (a value, so the clearing travels); `old` holds the texts `v`
   took the place of — its earlier wordings, and a program's note the person
   rewrote — so a plan still carrying one of them does not bring it back. Written
   only when a person types; stamped, so of two devices the later one stands.

   A program's or a coach's own note is never lost: the person's goes on the
   line under it. While a workout runs its entry keeps three fields, taken off
   when it is saved: `pn` the plan's note as the plan has it, `nb` the note the
   workout opened with, `nw` the record from before this workout's typing.  */
const EXNOTE_OLD=8;   // @source S275
function exNoteBase(exId){
  const r=ST.profile&&ST.profile.exNote&&ST.profile.exNote[exId];
  return{v:r&&typeof r.v==='string'?r.v:'',old:r&&Array.isArray(r.old)?r.old.slice():[]};
}
/* The plan's note without the person's part: -> {root, own: whether it had one}. */
function exNoteSplit(note,base){
  const n=note||'', mine=[base.v].concat(base.old).filter(x=>x);
  if(mine.indexOf(n)>=0)return{root:'',own:true};
  const m=mine.find(x=>n.endsWith('\n'+x));
  return m?{root:n.slice(0,-m.length-1),own:true}:{root:n,own:false};
}
/* What the workout shows for this movement, given the plan's note. */
function exNoteFor(exId,planNote){
  const b=exNoteBase(exId), root=exNoteSplit(planNote,b).root;
  return root&&b.v&&root.indexOf(b.v)<0?root+'\n'+b.v:root||b.v;
}
/* The note fields of a new entry of the running workout. */
function exNoteStart(exId,planNote){
  const n=exNoteFor(exId,planNote);
  return{note:n,pn:planNote||'',nb:n};
}
function exNotePut(exId,v,old){
  const p=ST.profile; if(!p.exNote)p.exNote={};
  p.exNote[exId]={v:v,old:old.filter((x,i)=>x&&x!==v&&old.indexOf(x)===i).slice(-EXNOTE_OLD),at:stampAt()};
}
/* Typed in the workout. Worked out from `nw` every time, so the half-typed
   words on the way there are not remembered as earlier wordings. */
function exNoteTyped(d,ei,text){
  const en=d&&d.entries&&d.entries[ei]; if(!en)return;
  const t=String(text||'');
  if(!en.nw&&t===(en.note||''))return;                       // opened and closed: nothing was decided
  if(!en.nw)en.nw=exNoteBase(en.exId);
  if(typeof en.pn!=='string')en.pn=((d.plan&&d.plan[en.src])||{}).note||'';   // begun before notes were kept
  en.note=t;
  if(t===en.nb){exNotePut(en.exId,en.nw.v,en.nw.old);return}
  const root=exNoteSplit(en.pn,en.nw).root, was=en.nw.old.concat([en.nw.v]);
  if(root&&t===root)exNotePut(en.exId,'',was.filter(x=>x!==root));
  else if(root&&t.startsWith(root+'\n'))exNotePut(en.exId,t.slice(root.length+1),was.filter(x=>x!==root));
  else exNotePut(en.exId,t,was.concat([root]));
}
/* The entry becomes another movement: its note is that movement's. Typed under
   a movement logged by mistake, the words were meant for the right one: they
   move with the sets, and the mistaken one gets back what it had. Called before
   en.exId changes. */
function exNoteSwap(en,to,wrong){
  if(typeof en.nb!=='string'||(!en.nw&&en.note!==en.nb))return;
  /* The person's own words about the old movement, once written into the plan, are not the new one's. */
  const root=exNoteSplit(en.pn,exNoteBase(en.exId)).root;
  if(wrong&&en.nw){
    const typed=en.note, from=en.nw;
    exNotePut(en.exId,from.v,from.old);
    Object.assign(en,exNoteStart(to,root),{nw:null});
    exNoteTyped({entries:[Object.assign(en,{exId:to})]},0,typed);
    return;
  }
  Object.assign(en,exNoteStart(to,root),{nw:null});
}
/* The same words edited in the plan. `base` and `was` are the record and the
   plan's note when the field was opened. A plan's note that never held the
   person's own is the plan's alone and changes nothing here. */
function exNotePlanTyped(exId,base,was,text){
  const s=exNoteSplit(was,base); if(!s.own)return;
  const t=String(text||''), old=base.old.concat([base.v]);
  const v=!s.root?t:t.startsWith(s.root+'\n')?t.slice(s.root.length+1):base.v&&t.endsWith('\n'+base.v)?base.v:'';
  exNotePut(exId,v,old.filter(x=>x!==t));
}

/* ---------- what the plan handed out, and what was done with it ----------
   When a day starts, the plan's side of it is copied into the draft: one row
   per slot. Every entry remembers the slot it came from (`src`); an exercise
   added in the gym has none. At the finish the two are compared, so the
   question "update the program?" is asked only when something really moved,
   and names exactly what.

   Load is not in this list on purpose. The plan stores no weights: the next
   target is worked out from the sets just logged (suggestLoad), so a heavier
   bar today carries forward by itself whichever answer is given.            */
const liveSets=en=>((en&&en.sets)||[]).filter(s=>!s.warm).length;
function planSnapshot(entries){
  return entries.map(en=>{const g=en.tgt||{}, v=x=>x==null?null:x;
    return{exId:en.exId,sets:liveSets(en),rest:en.rest,note:en.note||'',ss:en.ss||null,rec:!!en.rec,
      lo:v(g.lo),hi:v(g.hi),rir:v(g.rir),sec:v(g.sec)}});
}
/* What the finished workout keeps of it (`rx`, docs/team/specs/coach-accounts.md
   5.2): the whole planned list, skipped movements included, so "planned 4, did
   3" can be read later. An entry's own `rx` is its row in this list; a movement
   added in the gym has none. A draft begun before these fields existed keeps
   null for them, and a session without `rx` is one whose plan is not known. */
function planKept(plan){
  const v=x=>x==null?null:x;
  return plan.map(p=>({exId:p.exId,sets:p.sets,lo:v(p.lo),hi:v(p.hi),rir:v(p.rir),sec:v(p.sec),rec:!!p.rec}));
}
/* Superset grouping as a pattern: 0 for a movement on its own, otherwise the
   order in which its group first appears. Group ids differ between the plan
   and the session, the pattern does not. */
function ssPattern(keys){
  const n={};keys.forEach(k=>{if(k)n[k]=(n[k]||0)+1});
  const seen=[];
  return keys.map(k=>{if(!k||n[k]<2)return 0;if(seen.indexOf(k)<0)seen.push(k);return seen.indexOf(k)+1});
}
const noteOpened=(en,p)=>typeof en.nb==='string'?en.nb:(p&&p.note)||'';
/* One row per difference:
     add · remove · swap · sets · rest · note · order · ss                    */
function routineChanges(d){
  const plan=d&&d.plan, out=[]; if(!plan||!d.entries)return out;
  const used={};
  d.entries.forEach((en,i)=>{
    /* A warm-up or cool-down block the app added (ui wcApply) is not the
       plan's and is never offered to it. */
    if(en.wc)return;
    const p=en.src!=null?plan[en.src]:null;
    if(!p){out.push({t:'add',exId:en.exId,sets:Math.max(1,liveSets(en)),at:i});return}
    used[en.src]=1;
    const n=liveSets(en);
    /* Left empty or stopped because of a marked place (avoid.js draftGate): today's, never the plan's. */
    if(en.pain)return;
    if(en.exId!==p.exId)out.push({t:'swap',from:p.exId,to:en.exId,src:en.src});
    /* A recovery session is halved by the engine for one day only; its set
       count is not the plan's and is never written back. */
    if(!p.rec&&n>0&&n!==p.sets)out.push({t:'sets',exId:en.exId,src:en.src,from:p.sets,to:n});
    /* Compared as the timer would run them: a movement left on the Settings
       rest has nothing to write back, whatever that rest is today. */
    if(restFor(en)!==restFor(p))out.push({t:'rest',exId:en.exId,src:en.src,from:restFor(p),to:restFor(en)});
    /* Against the note the entry opened with: a swap brings the new movement's own, and nobody changed anything. */
    const n0=noteOpened(en,p);
    if((en.note||'')!==n0)out.push({t:'note',exId:en.exId,src:en.src,from:n0,to:en.note||''});
  });
  plan.forEach((p,i)=>{if(!used[i])out.push({t:'remove',exId:p.exId,src:i})});
  const kept=d.entries.filter(en=>en.src!=null&&plan[en.src]).map(en=>en.src);
  if(kept.some((s,i)=>i&&s<kept[i-1]))out.push({t:'order'});
  const was=ssPattern(d.entries.map(en=>(en.src!=null&&plan[en.src])?plan[en.src].ss:null));
  const now=ssPattern(d.entries.map(en=>en.ss));
  if(was.join()!==now.join())out.push({t:'ss'});
  return out;
}
/* The same row in words. The UI passes it through tr(). */
function changeText(c){
  const nm=id=>exNameIn(id);
  if(c.t==='add')return'Додано вправу: '+nm(c.exId)+' — сетів: '+c.sets;
  if(c.t==='remove')return'Прибрано вправу: '+nm(c.exId);
  if(c.t==='swap')return'Замінено вправу: '+nm(c.from)+' → '+nm(c.to);
  if(c.t==='sets')return nm(c.exId)+' — сетів: '+c.from+' → '+c.to;
  if(c.t==='rest')return nm(c.exId)+' — відпочинок: '+fmtDur(c.from)+' → '+fmtDur(c.to);
  if(c.t==='note')return nm(c.exId)+' — '+(c.to?'нотатку змінено':'нотатку прибрано');
  if(c.t==='order')return'Змінено порядок вправ';
  if(c.t==='ss')return'Змінено суперсети';
  return'';
}
/* The rep range a movement of the running workout is worked in, for the logic
   that needs one: the plan's (en.tgt.lo / hi) where a plan set it, else the
   catalogue's default for the movement (repRange). A movement added by hand
   to a workout with no plan behind it stores none, and says so (tgt.free) —
   the logger draws no target nobody set (Ivan, 15 Dec: «Звідки взялась ціль? Чому її не можна
   змінити? Це empty workout») — and reads the same range from here, so no
   calculation moves. Anything else reads exactly what it stores, absent
   included. -> [lo, hi] */
function entryRange(en){
  const t=en&&en.tgt;
  if(t&&t.free===true)return repRange(exById(en.exId));
  return[t?t.lo:undefined,t?t.hi:undefined];
}
/* Write the session's shape into the plan's day, from this week on. Weeks
   already trained keep what they had; a movement new to the plan counts zero
   sets in them, because it was not there. Returns the number of differences
   written. The caller saves. */
function applyRoutineChanges(m,d){
  const day=m&&m.days&&m.days[d.dayIdx], plan=d&&d.plan;
  if(!day||!plan)return 0;
  const ch=routineChanges(d); if(!ch.length)return 0;
  const w=d.week, old=day.slots, deload=isDeload(m,w);
  const own=d.entries.filter(en=>!en.wc);
  const pat=ssPattern(own.map(en=>en.ss));
  day.slots=own.map((en,i)=>{
    const p=en.src!=null?plan[en.src]:null;
    let sl=(p&&old[en.src]&&old[en.src].exId===p.exId)?old[en.src]:null;
    const n=clamp(liveSets(en)||1,1,SLOT_MAX);
    if(!sl){
      const rr=repRange(exById(en.exId)), t=en.tgt||{};
      sl={exId:en.exId,repLow:t.lo||rr[0],repHigh:t.hi||rr[1],note:'',rest:en.rest,
        ws:Array.from({length:m.weeks},(_,j)=>j+1>=w?n:0),dl:deload?n:Math.max(1,Math.round(n/2))};
    } else {
      if(en.pain)return sl;
      if(sl.exId!==en.exId&&sl.startW)sl.startW=0;   /* the old movement's starting weight */
      if(sl.exId!==en.exId){sl.exId=en.exId;finisherSwapped(sl)}
      if(!p.rec&&liveSets(en)>0&&n!==p.sets){
        if(deload){if(sl.dl!==undefined)sl.dl=n;else sl.ws[sl.ws.length-1]=n}
        else for(let j=w;j<=m.weeks&&j<=sl.ws.length;j++)sl.ws[j-1]=n;
      }
    }
    sl.rest=en.rest;
    /* A note nobody touched stays as the plan has it: the person's own line is kept with the movement (exNoteFor). */
    if((en.note||'')!==noteOpened(en,p))sl.note=en.note||'';
    if(pat[i])sl.ss='g'+pat[i];else delete sl.ss;
    return sl;
  });
  return ch.length;
}
/* Superset groups a day carries, ready for a new draft: a group needs two. */
function slotGroups(slots){
  const pat=ssPattern(slots.map(s=>s.ss||null));
  return pat.map(g=>g?'g'+g:null);
}
