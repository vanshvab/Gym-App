/* OVERHUMAN — what not to program, and what to put there instead
   Layer rule: files under domain/ and core/ never touch the DOM.

   Two requests with one mechanism under them. "My gym has no leg press" and
   "my shoulder hurts" differ only in the reason: both say a movement must not
   be programmed for this person, and both want something sensible in its
   place rather than a hole in the plan or a manual swap every week.

   So there is one exclusion set and one substitution, and the reason rides
   along so the screen can say why a movement was changed — which matters,
   because a plan that quietly differs from the one that was chosen is a plan
   nobody trusts.

   WHAT THE CATALOGUE CAN AND CANNOT DO. Every movement carries its primary
   muscles, its secondary muscles, its equipment class and whether it is a
   compound or an isolation. That is enough for equipment: all 58 machines
   have at least one off-machine alternative on the same primary muscles and
   the same type, and 57 of them have three or more.

   It is NOT enough for injuries, and that limit is worth stating rather than
   papering over. An injury is usually a joint — a shoulder, a knee, a lower
   back — and the catalogue knows muscles, not joints. So an injury is
   recorded against a REGION, which is a named set of muscle groups chosen
   for this purpose, and the honest consequence is that it is a blunt filter:
   it will move away from more than it strictly has to. The precise signal is
   the other one — marking a specific movement as painful from the logger,
   which needs no new data and is never wrong about itself.

   This file gives no medical advice and makes no diagnosis. It routes around
   things. The screens that use it say so.                                   */

/* ---------- regions ----------
   A region is what a person points at, mapped to the muscle groups the
   catalogue understands. `near` is what the region also loads without being
   the point of the movement: those are flagged rather than removed, because
   removing everything that touches a shoulder leaves almost no upper body. */
const INJURY_AREAS={
  shoulder:{n:'Плече',      pri:['sdelt','fdelt','rdelt','cuff'], near:['chest','traps','triceps']},
  elbow:   {n:'Лікоть',     pri:['triceps','biceps'],             near:['chest','back','forearm']},
  wrist:   {n:'Запʼясток',  pri:['forearm'],                      near:['biceps','triceps','chest']},
  back:    {n:'Поперек',    pri:['erectors'],                     near:['back','glutes','hams','quads']},
  neckA:   {n:'Шия',        pri:['neck'],                         near:['traps']},
  hip:     {n:'Таз',        pri:['glutes','abduct','adduct'],     near:['hams','quads','erectors']},
  knee:    {n:'Коліно',     pri:['quads'],                        near:['hams','glutes','calves']},
  ankle:   {n:'Гомілка',    pri:['calves','tibialis'],            near:['quads','hams']}
};

/* ---------- the two stores ----------
   Both live in ST.profile, not in the intimate store: which machines a gym
   has is not private, and an injury recorded as "my knee hurts" is a training
   constraint the engine must have to work at all. SECURITY.md draws that
   line — a parameter of a calculation stays in ST; a period date does not. */
function gymState(){
  const p=ST.profile;
  if(!p.gym)p.gym={eq:{},no:[],asked:false};
  if(!p.gym.eq)p.gym.eq={};
  if(!p.gym.no)p.gym.no=[];
  return p.gym;
}
function injuries(){
  const p=ST.profile;
  if(!p.inj)p.inj=[];
  return p.inj;
}

/* Equipment classes. Absent from the map means "I have it": a new lifter has
   answered nothing and should not find half the catalogue missing. */
const EQ_CLASSES=[
  ['barbell','Штанга'],['dumbbell','Гантелі'],['machine','Тренажери'],
  ['cable','Блоки'],['smith','Сміт'],['plate','Диски'],
  ['kettlebell','Гирі'],['band','Гуми'],['bodyweight','Своя вага']
];
const hasEq=k=>gymState().eq[k]!==false;

/* ---------- is this movement available ----------
   Returns null when it is, or {why, area} when it is not. */
function exBlocked(exId){
  const e=exById(exId); if(!e)return null;
  const g=gymState();
  if(g.no.indexOf(exId)>=0)return{why:'gone'};            // this machine is not in the gym
  if(!hasEq(e.eq))return{why:'eq',eq:e.eq};
  const inj=injuries();
  for(let i=0;i<inj.length;i++){
    const a=INJURY_AREAS[inj[i].area]; if(!a)continue;
    if(inj[i].off&&inj[i].off.indexOf(exId)>=0)return{why:'hurts',area:inj[i].area};
    if(e.pri.some(k=>a.pri.indexOf(k)>=0))return{why:'injury',area:inj[i].area};
  }
  return null;
}
/* Loads an injured region without being about it. Not removed — flagged. */
function exNearInjury(exId){
  const e=exById(exId); if(!e)return null;
  const inj=injuries();
  for(let i=0;i<inj.length;i++){
    const a=INJURY_AREAS[inj[i].area]; if(!a)continue;
    const all=(e.pri||[]).concat(e.sec||[]);
    if(all.some(k=>a.near.indexOf(k)>=0||a.pri.indexOf(k)>=0))return inj[i].area;
  }
  return null;
}

/* ---------- what to put there instead ----------
   Ordered by how close the replacement is to what was asked for, because a
   substitution nobody would have made themselves is worse than a gap:

     1. the same primary muscles and the same type (compound or isolation) —
        a leg press is replaced by another knee-dominant compound, never by a
        leg extension
     2. the same lengthened grade, where the original had one: a movement
        chosen for loading the muscle at length is not swapped for one that
        does not (catalog.js, LEN1/LEN2)
     3. a different equipment class from the one that failed, so a gym with
        no cables is not offered another cable
     4. not already in this day, so a session does not end up with the same
        movement twice
     5. and among the rest, whatever the lifter has actually logged most —
        a movement they know beats one they would have to learn mid-plan

   Returns null when there is nothing, and the caller leaves the original in
   place with its reason showing rather than dropping the exercise: a plan
   with a visible problem is better than a plan with a silent hole. */
function exUsage(){
  if(exUsage._c&&exUsage._n===ST.sessions.length)return exUsage._c;
  const c={};
  ST.sessions.forEach(s=>(s.entries||[]).forEach(e=>{c[e.exId]=(c[e.exId]||0)+1}));
  exUsage._n=ST.sessions.length; exUsage._c=c;
  return c;
}
function subFor(exId,used){
  const e=exById(exId); if(!e)return null;
  const taken=used||[], use=exUsage();
  const pri=e.pri.join('|');
  const pool=allEx().filter(x=>
    x.id!==exId && !exBlocked(x.id) && x.t===e.t && x.pri.join('|')===pri && taken.indexOf(x.id)<0);
  if(!pool.length)return null;
  const score=x=>
    (e.len&&x.len?2:0) +                      // keeps the lengthened property
    (e.g&&x.g===e.g?2:0) +                    // the same movement family
    (x.eq!==e.eq?1:0) +                       // off the equipment that failed
    Math.min(3,(use[x.id]||0)/4);             // something already known
  return pool.slice().sort((a,b)=>score(b)-score(a)||(use[b.id]||0)-(use[a.id]||0))[0].id;
}

/* ---------- a whole day, or a whole plan ----------
   Substitutions are applied to a copy and reported, never done silently. */
/* The two reasons want opposite things, and conflating them produced the one
   real defect in the first version of this file.

   EQUIPMENT is about the machine, not the muscle: the muscle still has to be
   trained, so a blocked movement is replaced, and if nothing can replace it
   the slot stays with its problem visible. A plan with a visible problem
   beats a plan with a silent hole.

   AN INJURED REGION is about the muscle itself, and substitution cannot
   help: subFor() looks for the same primary muscles, and for a hurt shoulder
   every candidate is also shoulder work. Swapping an overhead press for a
   lateral raise is not routing around an injury, it is pretending to. So
   region-blocked work is REMOVED, and the weekly volume for that group
   genuinely falls — which is the correct answer to a hurt shoulder and the
   whole point of telling the app about it.

   A MOVEMENT MARKED PAINFUL is different again, and here substitution is
   exactly right: a barbell curl can hurt a wrist while a cable curl does
   not. That signal is about one movement, so another movement on the same
   muscles is a real answer.

   One guard: a day is never emptied. If everything in it is blocked by an
   injury, the last one is kept with its note, because a day with nothing in
   it looks like a bug rather than a decision. */
function fixDay(slots){
  const out=[], notes=[], used=slots.map(s=>s.exId);
  slots.forEach(s=>{
    const b=exBlocked(s.exId);
    if(!b){out.push(s);return}
    const alt=subFor(s.exId,used);
    if(alt){
      used.push(alt);
      out.push(Object.assign({},s,{exId:alt}));
      notes.push({from:s.exId,to:alt,why:b.why,area:b.area,eq:b.eq});
      return;
    }
    if(b.why==='injury'){
      notes.push({from:s.exId,to:null,drop:true,why:b.why,area:b.area});
      return;                                   // removed, not replaced
    }
    out.push(s);
    notes.push({from:s.exId,to:null,why:b.why,area:b.area,eq:b.eq});
  });
  if(!out.length&&slots.length){
    const keep=slots[slots.length-1];
    out.push(keep);
    notes.forEach(n=>{if(n.from===keep.exId&&n.drop){n.drop=false;n.kept=true}});
  }
  return{slots:out,notes};
}
function fixPlan(days){
  const out=[], notes=[];
  (days||[]).forEach(d=>{
    const r=fixDay(d.slots||[]);
    out.push(Object.assign({},d,{slots:r.slots}));
    r.notes.forEach(n=>notes.push(Object.assign({day:d.name},n)));
  });
  return{days:out,notes};
}
/* Does this plan need anything changed? Asked before a plan is shown, so the
   screen can say "three movements will be swapped" instead of changing them
   under the reader. */
const planNeedsFixing=days=>fixPlan(days).notes.length;
