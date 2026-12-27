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
  neckA:   {get n(){return t('avoid.area.neckA')}, pri:['neck','neckflex'],              near:['traps','sdelt']},
  /* [GUIDE]'s own example: a pinch between the shoulder blades after shrugs
     with bad form. The catalogue has no rhomboid of its own, so this is the
     traps and the back together, and the file says so rather than implying a
     precision it does not have. */
  scap:    {get n(){return t('avoid.area.scap')}, pri:['traps','back'],                 near:['rdelt','erectors','biceps']},
  shoulder:{get n(){return t('avoid.area.shoulder')}, pri:['sdelt','fdelt','rdelt','cuff'], near:['chest','traps','triceps']},
  chestA:  {get n(){return t('avoid.area.chestA')}, pri:['chest'],                        near:['fdelt','triceps','abs']},
  elbow:   {get n(){return t('avoid.area.elbow')}, pri:['triceps','biceps'],             near:['chest','back','forearm']},
  wrist:   {get n(){return t('avoid.area.wrist')}, pri:['forearm'],                     near:['biceps','triceps','chest','back']},
  back:    {get n(){return t('avoid.area.back')}, pri:['erectors'],                     near:['back','glutes','hams','quads']},
  absA:    {get n(){return t('avoid.area.absA')}, pri:['abs','obliques','adduct'],      near:['erectors','glutes','quads']},
  hip:     {get n(){return t('avoid.area.hip')}, pri:['glutes','abduct','adduct'],     near:['hams','quads','erectors']},
  knee:    {get n(){return t('avoid.area.knee')}, pri:['quads'],                        near:['hams','glutes','calves']},
  ham:     {get n(){return t('avoid.area.ham')}, pri:['hams'],                         near:['glutes','erectors','calves']},
  calfA:   {get n(){return t('avoid.area.calfA')}, pri:['calves'],                       near:['hams','quads','tibialis']},
  ankle:   {get n(){return t('avoid.area.ankle')}, pri:['calves','tibialis'],            near:['quads','hams','glutes']}
};

/* ---------- a limb out of action ----------
   Not a region. "My arm is in a cast" and "I rolled my ankle on the street"
   are not about a muscle hurting under load — the limb is unavailable, and
   the question becomes what can still be trained with the rest of the body.
   That is a real and common situation and worth answering well: there are
   163 movements in the catalogue that use no arm muscle at all and 293 that
   use no leg muscle.

   WHERE THIS IS BLUNT, and it has to be said rather than papered over. A back
   squat uses no arm MUSCLE, so by muscles alone it survives an arm out of
   action — and you still have to hold the bar with both hands. The catalogue
   records what a movement trains, not what it requires: nothing in it says
   "needs a grip", "needs both feet", "can be done seated". So a limb out
   also rules out the equipment classes that need two working hands or two
   feet under you, which is a guess that errs toward removing too much, and
   the screen tells the reader to look at what is left rather than trust it.

   The proper fix is a per-movement record of what a movement REQUIRES, for
   all 428 — the same size of job as adding joints, and it is in BACKLOG.md. */
const LIMB_OUT={
  arm:{get n(){return t('avoid.limb.arm')}, mus:['biceps','triceps','forearm','sdelt','fdelt','rdelt','cuff','chest','back','traps','neck','neckflex'],
       eq:['barbell','dumbbell','kettlebell','cable','plate','smith','band']},
  leg:{get n(){return t('avoid.limb.leg')}, mus:['quads','hams','glutes','calves','tibialis','abduct','adduct'],
       eq:['barbell','smith','plate']}
};
const limbsOut=()=>{const p=ST.profile;if(!p.limb)p.limb=[];return p.limb};
/* There was a pattern here that matched movements obviously one-sided by
   their own name, used to prefer such a movement when a limb was out. It is
   gone, and subFor() says why: it could not reach the case it was for, and
   the catalogue does not record which side a movement trains, so a name is
   not grounds for calling one available. */

/* ---------- the two stores ----------
   Both live in ST.profile, not in the intimate store: which machines a gym
   has is not private, and an injury recorded as "my knee hurts" is a training
   constraint the engine must have to work at all. SECURITY.md draws that
   line — a parameter of a calculation stays in ST; a period date does not. */
/* What the gym has and has not. Reading it does not create it: opening the
   profile used to write the empty record into the state, which the sync
   then carried as a change nobody had made. gymEdit() attaches it. */
const GYM_DEFAULTS={eq:{},no:[],asked:false};
/* `have` is the answer to "what stands in your gym", a list of station ids (domain/stations.js). null means it was
   never asked, which blocks nothing; [] is an answer too — "nothing" — and blocks everything that needs a station. */
/* One gym's equipment, the current one unless another is named. 'main' lives here, in ST.profile.gym, as it always did;
   every other gym in ST.profile.gyms (domain/gyms.js). `lack`: the things marked missing, null before anyone marked one. */
const gymRaw=id=>id==='main'?ST.profile&&ST.profile.gym:((ST.profile&&ST.profile.gyms)||{})[id];
const gymIdOf=id=>id||(typeof gymNow==='function'?gymNow():'main');
function gymState(id){
  const g=gymRaw(gymIdOf(id));
  if(!g)return{eq:{},no:[],asked:false,have:null,lack:null,own:[]};
  return{eq:g.eq||{},no:g.no||[],asked:!!g.asked,have:Array.isArray(g.have)?g.have:null,
    lack:Array.isArray(g.lack)?g.lack:null,own:Array.isArray(g.own)?g.own:[],bar:g.bar,plates:g.plates};
}
function gymEdit(id){
  const p=ST.profile, k=gymIdOf(id), other=k!=='main'&&p.gyms&&p.gyms[k];
  if(!other&&!p.gym)p.gym={eq:{},no:[],asked:false};
  const g=other||p.gym;
  if(!g.eq)g.eq={};
  if(!g.no)g.no=[];
  if(other)g.at=stampAt();               // one decision, merged whole
  return g;
}
/* Reading what hurts does not record that nothing does. Same reason as the
   gym record above: opening the profile wrote an empty list into the state
   and the sync had to carry it as news. */
function injuries(){const p=ST.profile;return (p&&p.inj)||[]}
function injuriesEdit(){
  const p=ST.profile;
  if(!Array.isArray(p.inj))p.inj=[];
  return p.inj;
}
/* The main muscles a marked place takes out, in the reader's words: what every text about a mark names (injHit). */
const injMus=area=>((INJURY_AREAS[area]||{}).pri||[]).map(k=>mnIn(k).toLowerCase()).join(', ');
/* How bad, and what each answer does. Three, because three is what changes
   the behaviour: a tweak that wants the area left alone for a week, something
   torn that wants it left alone and the neighbours treated carefully, and a
   limb that is simply not available. */
const INJURY_HOW={
  tweak:{get n(){return t('avoid.how.tweak')}, d:area=>t('avoid.how.tweakD',{m:injMus(area)})},
  tear: {get n(){return t('avoid.how.tear')}, d:area=>t('avoid.how.tearD',{m:injMus(area)})},
  out:  {get n(){return t('avoid.how.out')}, d:()=>t('avoid.how.outD')},
  dx:   {get n(){return t('avoid.how.dx')}, d:area=>t('avoid.how.dxD',{m:injMus(area)})},
  /* Single movements only (x.off): "it hurts" on one movement in the logger. The rest of the region stays. A mark made
     by the logger before 24 Dec 2026 has no `how` and shuts the whole region, as it did when it was made: it is never
     loosened silently, the person is asked once (injWide). */
  move: {get n(){return t('avoid.how.move')}, d:()=>t('avoid.how.moveD')}
};

/* ---------- a diagnosis someone was given ----------
   People arrive from a clinic with words already attached: a disc at L4-L5,
   rotator cuff tendinopathy, patellofemoral pain. Two rules follow, and they
   pull in opposite directions from everything else in this file.

   The app does NOT read the words. Turning "tendinopathy" into a set of
   banned movements by matching strings would be diagnosis by text search,
   dressed up as a feature. The text is stored as text and shown as text. The
   movements that are out are the ones the person — or the person's
   clinician — marks, by area or one at a time, which is the same mechanism
   as everything else here.

   And the app does not lift it. Every other entry here is something the
   lifter decided and can undo as casually; a clinician's restriction is not
   the app's to time out, to quietly expire, or to suggest returning from
   because weeks have passed. `clinic` marks that, and the only thing that
   removes it is the person removing it. */
const hasClinicalNote=()=>injuries().some(x=>x.clinic&&x.dx);

/* Equipment classes. Absent from the map means "I have it": a new lifter has
   answered nothing and should not find half the catalogue missing. */
/* [key, name]: the name is read in the reader's language when it is drawn (data/strings/avoid.js). */
const EQ_CLASSES=[
  ['barbell','avoid.eq.barbell'],['dumbbell','avoid.eq.dumbbell'],['machine','avoid.eq.machine'],
  ['cable','avoid.eq.cable'],['smith','avoid.eq.smith'],['plate','avoid.eq.plate'],
  ['kettlebell','avoid.eq.kettlebell'],['band','avoid.eq.band'],['bodyweight','avoid.eq.bodyweight']
].map(x=>Object.defineProperty([x[0]],1,{get(){return t(x[1])},enumerable:true}));
const hasEq=k=>gymState().eq[k]!==false;

/* ---------- is this movement available ----------
   Returns null when it is, or {why, area} when it is not. */
function exBlocked(exId){
  const e=exById(exId); if(!e)return null;
  const g=gymState();
  if(g.no.indexOf(exId)>=0)return{why:'gone'};            // this machine is not in the gym
  if(!hasEq(e.eq))return{why:'eq',eq:e.eq};
  /* The stations the gym has (T44): a movement is out when it needs one that is not there. `station` is the first
     missing one, so the screen can say which. */
  if(g.have||g.lack){
    const miss=gymNeedMiss(e,g);
    if(miss.length)return{why:'station',station:miss[0],stations:miss};
  }
  return bodyBlocked(exId);
}
/* The body's half of it: a limb out of action, a marked place, a forbidden movement. What a workout may never hand out by
   itself (draftGate). */
function limbHit(x,e){
  const L=LIMB_OUT[x.limb]; if(!L)return null;
  if((e.pri||[]).concat(e.sec||[]).some(k=>L.mus.indexOf(k)>=0))return{why:'limb',limb:x.limb,side:x.side};
  return L.eq.indexOf(e.eq)>=0?{why:'limbEq',limb:x.limb,side:x.side,eq:e.eq}:null;
}
function injHit(x,e){
  const a=INJURY_AREAS[x.area]; if(!a)return null;
  if((x.off||[]).indexOf(e.id)>=0)return{why:'hurts',area:x.area};
  if(x.how==='move')return null;                          // only the movements named
  if((e.pri||[]).some(k=>a.pri.indexOf(k)>=0))return{why:'injury',area:x.area};
  /* Something torn takes the neighbours too: that is the whole difference
     between a tweak and a tear, and it is what the person chose. */
  if(x.how==='tear'&&(e.pri||[]).concat(e.sec||[]).some(k=>a.near.indexOf(k)>=0))return{why:'injury',area:x.area,near:true};
  return null;
}
function bodyBlocked(exId){
  const e=exById(exId); if(!e)return null;
  /* A limb out of action first: it rules out the most and is the least
     ambiguous thing the person said. */
  const lo=(ST.profile&&ST.profile.limb)||[], inj=injuries();
  for(let i=0;i<lo.length;i++){const h=limbHit(lo[i],e);if(h)return h}
  for(let i=0;i<inj.length;i++){const h=injHit(inj[i],e);if(h)return h}
  return null;
}
/* The marked place in words, for a line that says why. */
const bodyPlace=b=>b?((INJURY_AREAS[b.area]||LIMB_OUT[b.limb]||{}).n||''):'';
/* Is this muscle itself marked: no sets are ever added to it. */
function musMarked(k){
  return((ST.profile&&ST.profile.limb)||[]).some(x=>LIMB_OUT[x.limb]&&LIMB_OUT[x.limb].mus.indexOf(k)>=0)||
    injuries().some(x=>{const a=INJURY_AREAS[x.area];
      return a&&x.how!=='move'&&(a.pri.indexOf(k)>=0||(x.how==='tear'&&a.near.indexOf(k)>=0))});
}
/* A run or a ride with a marked leg: a line on the plan, never a cancellation (Ivan, 24 Dec). The place, or ''. */
const LEG_AREAS=['hip','knee','ham','calfA','ankle'], LEG_SPORTS=['run','bike'];
function sportMarked(sport){
  if(LEG_SPORTS.indexOf(sport)<0)return'';
  const l=((ST.profile&&ST.profile.limb)||[]).find(x=>x.limb==='leg'), x=injuries().find(y=>y.how!=='move'&&LEG_AREAS.indexOf(y.area)>=0);
  return bodyPlace(l||x||null);
}
/* Marks that shut a region because of one movement (made before `how:'move'` existed): -> their indices. Asked about
   once; either answer is a value. */
const injWide=()=>injuries().map((x,i)=>!x.how&&(x.off||[]).length&&!x.dx?i:-1).filter(i=>i>=0);
function injNarrow(i,yes){const x=injuriesEdit()[i];if(!x||x.how)return false;x.how=yes?'move':'tweak';return true}
/* "It hurts", about one movement. It is filed under a region so the screens can say where, and blocks that movement alone. */
function exHurts(exId,area){
  const inj=injuriesEdit();
  let x=inj.find(y=>y.area===area);
  if(!x){x={area:area,how:'move',since:today(),off:[]};inj.push(x)}
  if(!x.off)x.off=[];
  if(x.off.indexOf(exId)<0)x.off.push(exId);
  save();
}
/* A place marked by the person: a mark that named single movements becomes the whole place and keeps them. */
function injMark(area){
  if(!INJURY_AREAS[area])return false;
  const x=injuries().find(y=>y.area===area);
  if(x&&x.how!=='move')return false;
  if(x)x.how='tweak';
  else injuriesEdit().push({area:area,how:'tweak',since:today(),off:[]});
  return true;
}
/* The mark taken off again where it was put on. Movements it named one by one stay named: the place goes back to them
   alone, as it was before the whole place was marked. -> the record as it stood, or null when there was no mark. */
function injUnmark(area){
  const x=injuries().find(y=>y.area===area&&y.how!=='move'); if(!x)return null;
  const was=JSON.parse(JSON.stringify(x));
  backNote(x);
  if((x.off||[]).length&&!x.dx)x.how='move';else injuriesEdit().splice(injuries().indexOf(x),1);
  return was;
}
/* Loads an injured region without being about it. Not removed — flagged. */
function exNearInjury(exId){
  const e=exById(exId); if(!e)return null;
  const inj=injuries();
  for(let i=0;i<inj.length;i++){
    const a=INJURY_AREAS[inj[i].area]; if(!a||inj[i].how==='move')continue;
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

   Returns null when there is nothing. For missing equipment the caller then
   leaves the original with its reason showing; for a body reason the place
   stays empty, and says so (fixDay, draftGate). */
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
  /* reps for reps, a hold for a hold (audit 2 X2: Leg Extension 3 × 10-15 became Wall Sit 3 × 10-15) */
  const kind=typeof swapKind==='function'?swapKind:()=>'';
  const pool=allEx().filter(x=>
    x.id!==exId && !exBlocked(x.id) && x.t===e.t && x.pri.join('|')===pri && taken.indexOf(x.id)<0 && kind(x)===kind(e));
  if(!pool.length)return null;
  /* There is deliberately no bonus here for a one-sided movement when a limb
     is out, though an earlier version of this function carried one, weighted
     above every other term. It could never do what it was written to do: a
     limb out of action blocks every movement that touches that limb's
     muscles (exBlocked, above), so by the time the pool is built nothing in
     it loads the injured side at all — measured, not assumed: with an arm
     out, 0 of the 80 movements still available touch an arm. What the bonus
     actually did was push a one-sided LEG movement ahead of a better
     substitute for someone with an arm in a cast, outweighing both the
     lengthened property and the movement family.

     Unblocking a one-sided movement instead would be worse. The test was a
     name match, and the catalogue does not record which side a movement
     trains; deciding from the name that a left arm in a cast makes a
     single-arm row available is the app claiming a precision it does not
     have. Training the
     working side is a real thing to do — it goes in as the lifter's own
     logged movement, not as a substitution the app made for them. */
  /* The movement pattern first (audit 2 X1): with no history the first back compound in the catalogue,
     Pull Up, took every row's place, and a garage plan had no row in the week. Then the helpers it shares
     (2 × Jaccard, as swapCandidates), so a row keeps its rear delts and traps. swap.js holds both rules. */
  const pat=typeof exPat==='function'?exPat:()=>null, pos=typeof exPos==='function'?exPos:()=>null, es=e.sec||[];
  const shared=x=>{const xs=x.sec||[], u=es.concat(xs.filter(k=>es.indexOf(k)<0));return u.length?xs.filter(k=>es.indexOf(k)>=0).length/u.length:1};
  const score=x=>
    (pat(x)===pat(e)?10:0) +                  // the same pattern: a row for a row
    2*shared(x) +                             // the same helpers
    (pos(e)&&pos(x)===pos(e)?3:0) +           // overhead for overhead, seated for seated (X6)
    (x.weak&&!e.weak?-5:0) +                  // a light drill is a last resort (X17)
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

   Where nothing fits, the place stays empty and the note says so — even when
   that empties the whole day (Ivan, 24 Dec: «чесно сказати й лишити місце
   порожнім, а не ставити схожу вправу»). Until then the last blocked movement
   of a day was kept, and a painful one with no stand-in was too. */
function fixDay(slots){
  const out=[], notes=[], used=slots.map(s=>s.exId);
  slots.forEach(s=>{
    /* A swap the lifter made permanent (swap.js): their stand-in is where the
       original was, unless it is already in the day. */
    const perm=typeof swapPermanent==='function'?swapPermanent(s.exId):null;
    if(perm&&used.indexOf(perm)<0){used.push(perm);s=Object.assign({},s,{exId:perm})}
    const b=exBlocked(s.exId);
    if(!b){out.push(s);return}
    const alt=subFor(s.exId,used);
    if(alt){
      used.push(alt);
      out.push(Object.assign({},s,{exId:alt}));
      notes.push({from:s.exId,to:alt,why:b.why,area:b.area,limb:b.limb,eq:b.eq,station:b.station});
      return;
    }
    if(b.why==='injury'||b.why==='hurts'||b.why==='limb'||b.why==='limbEq'){
      notes.push({from:s.exId,to:null,drop:true,why:b.why,area:b.area,limb:b.limb});
      return;                                   // the place stays empty
    }
    out.push(s);
    notes.push({from:s.exId,to:null,why:b.why,area:b.area,eq:b.eq,station:b.station});
  });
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

/* ---------- the one gate every workout goes through ----------
   A workout starts from the running plan, a repeated block, a friend's or a trainer's programme, an imported one, a
   record block or an old workout done again; none of them was made for the body as it is today. So the check is where
   they all end: in the workout's entries (ui beginDay, freeAgain), and again the moment something is marked. The plan is
   not touched, so everything is back when the mark comes off.

   A movement the body blocks is never taken out silently and never swapped by itself: its place stays, marked, with no
   sets, and offers a swap (Ivan, 24 Dec: «вправу мовчки не видаляти, а позначити й запропонувати заміну»).
   en.pain = {why, area, limb, side, held:[the sets it had], stop, skip}. Sets already done stay. `en.own` is the person's
   own choice by hand and is left alone. */
function painPut(en,b,o){
  en.pain=Object.assign({why:b.why,area:b.area||null,limb:b.limb||null,side:b.side||null,held:en.sets.filter(s=>!s.done)},o||{});
  en.sets=en.sets.filter(s=>s.done);
}
function painLift(en){en.sets=en.sets.concat(Array.isArray(en.pain.held)?en.pain.held:[]);en.pain=null}
function draftGate(d){
  let n=0;
  ((d&&d.entries)||[]).forEach(en=>{
    if(en.wc||en.own)return;
    const b=bodyBlocked(en.exId);
    if(en.pain){if(!b){painLift(en);n++}return}
    if(!b||!en.sets.some(s=>!s.done))return;
    painPut(en,b);
    n++;
  });
  return n;
}
/* "Stop" in the logger: the sets done stay, the rest go. */
function painStop(d,ei){
  const en=d&&d.entries[ei]; if(!en||en.pain)return false;
  painPut(en,{why:'hurts',area:swapArea(en.exId)},{stop:1});return true;
}
/* A movement chosen by hand for an empty place, the same one included: the person's own choice. -> its entry's index. */
function painPick(d,ei,id){
  const en=d&&d.entries[ei]; if(!en||!en.pain||!exById(id))return -1;
  if(en.exId!==id)return draftSwap(d,ei,id,en.sets.some(s=>s.done)?'keep':'all');
  painLift(en);en.own=1;return ei;
}

/* ---------- the first weight after a mark is taken off ----------
   When and how to come back is the person's or their clinician's to say (Ivan, 24 Dec: «людина сама вписує першу вагу»).
   So the app suggests nothing for the first workout with such a movement: the field is empty, and what was lifted before
   the break stands beside it. From the weight typed the usual rules go on, but for BACK_WEEKS from that workout they
   never suggest more than has been lifted since, and no maximum is tried.
   profile.injBack[key] = {area, limb, side, how, off, from, at}: a mark taken off, a decision that syncs. */
// @source S320
const BACK_WEEKS=4;
/* Kept only for a mark that stood for at least a day: one tapped by mistake asks for nothing. */
function backNote(x){
  if(!x||(x.since&&x.since>=today()))return;
  const p=ST.profile, k=x.limb?'l:'+x.limb+':'+(x.side||''):(x.how==='move'?'m:':'a:')+x.area;
  if(!p.injBack)p.injBack={};
  p.injBack[k]={area:x.area||null,limb:x.limb||null,side:x.side||null,how:x.how||null,off:(x.off||[]).slice(),from:today(),at:stampAt()};
}
/* Where a movement is after a mark came off -> null · {first, was:{w,reps,date}} · {max} the most lifted since. */
function backAt(exId,day){
  const all=ST.profile&&ST.profile.injBack, e=exById(exId); if(!all||!e||!trackHasReps(exTrack(e)))return null;
  const d=day||today(), from=Object.keys(all).map(k=>all[k]).filter(r=>r&&r.from<=d&&(r.limb?limbHit(r,e):injHit(r,e))).map(r=>r.from).sort().pop();
  if(!from)return null;
  const had=ST.sessions.filter(s=>s.date<=d&&(s.entries||[]).some(x=>x.exId===exId&&!x.rec&&workSets(x).length));
  const top=s=>s.entries.filter(x=>x.exId===exId&&!x.rec&&workSets(x).length).map(x=>topSet(x,s.date)).filter(Boolean);
  const since=had.filter(s=>s.date>=from), old=had.filter(s=>s.date<from).sort((a,b)=>a.date<b.date?1:-1)[0];
  if(!old)return null;                                       // never lifted before the mark: an ordinary new movement
  if(!since.length){const w=top(old)[0];return w?{first:true,was:{w:w.w,reps:w.reps,date:old.date}}:null}
  if(dayGap(since.map(s=>s.date).sort()[0],d)>=BACK_WEEKS*7)return null;
  const ws=[].concat(...since.map(top)).map(x=>+x.w||0);
  return{max:exAsst(exId)?Math.min(...ws):Math.max(...ws)};  // help taken off a machine is the load there
}
/* What the weight engine suggests (meso.js suggestLoad), held by the body. A movement that loads a marked place and was
   chosen by hand keeps last time's weight: no climbing into pain. */
function bodyLoad(exId,sg){
  if(!sg)return sg;
  const b=bodyBlocked(exId);
  if(b){
    /* On an assisted machine the number is help: less of it is heavier. */
    const lp=lastPerf(exId), top=lp&&lp.top, heavier=top&&(exAsst(exId)?sg.w<top.w:sg.w>top.w);
    return Object.assign({},sg,{w:top&&top.w>0&&(!(sg.w>0)||heavier)?top.w:sg.w,why:t('pain.hold',{area:tr(bodyPlace(b))})});
  }
  const a=backAt(exId); if(!a)return sg;
  if(a.first)return Object.assign({},sg,{w:'',reps:null,why:null});
  const over=exAsst(exId)?sg.w<a.max:sg.w>a.max;
  return over?Object.assign({},sg,{w:a.max,why:t('avoid.backHold',{n:BACK_WEEKS})}):sg;
}

/* ---------- something changed ----------
   A broken leg is one scenario, and [GUIDE] said so: it is one of many. A
   holiday, an illness, a job that became a desk, a bike that stopped being
   ridden to work — each is a step change in how much a person moves, and
   each breaks the one assumption the expenditure measurement rests on, which
   is that the last few weeks describe the next few.

   The engine must not guess the new number. It measures expenditure from
   intake against the weight trend, and that is still the right way to find
   it. What it must not do is average across the step: a window that spans
   the day a cast went on reports something that was never true on either
   side of it.

   So an event is a date, and the measurement does not reach past it. The
   consequence is honest and uncomfortable in the right way: for a fortnight
   after, the app has no number and says so, instead of carrying an old one
   that is now wrong. NUTRITION.md calls this out.

   A limb going out of action files one of these by itself, because the
   person already told us the date. Everything else is theirs to add. */
const EVENT_KINDS={
  get move(){return t('avoid.ev.move')},
  get trip(){return t('avoid.ev.trip')},
  get ill(){return t('avoid.ev.ill')},
  get work(){return t('avoid.ev.work')},
  get other(){return t('avoid.ev.other')}
};
function lifeEvents(){const p=ST.profile;if(!p.events)p.events=[];return p.events}
function addEvent(kind,date,note){
  /* An illness lasts until the person says it is over (domain/ill.js): one at a time. */
  const ill=kind==='ill'; if(ill&&illNow())return;
  lifeEvents().unshift({kind:EVENT_KINDS[kind]?kind:'other',date:date||today(),note:(note||'').slice(0,160),...(ill?{end:null}:{})});
  lifeEvents().splice(12);
  save();
}
function dropEvent(i){lifeEvents().splice(i,1);save()}
/* The most recent day the log stopped describing now, or null. */
function measureFrom(){
  let d=null;
  lifeEvents().forEach(e=>{if(e.date&&(!d||e.date>d))d=e.date});
  limbsOut().forEach(x=>{if(x.since&&(!d||x.since>d))d=x.since});
  return d;
}
