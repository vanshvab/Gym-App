/* OVERHUMAN — strength for runners, offered by the run plan
   Layer rule: files under domain/ never touch the DOM.

   Ivan, 29 Dec (voice): the run plan offers strength workouts, done in our gym with logged weights. It is a suggestion the
   person adds with one tap or turns down, never something that changes a programme by itself. Nothing is offered when the
   gym already trains the legs, nor to someone who runs once a week. Limits on sets and movements; built the way coaches of
   distance runners build it, for a beginner and for an experienced runner alike, from the person's own background.
   Shared rules: load-ecosystem rules D6 and C2 (the cross-sport load thread, project file load-ecosystem-2026-12-29/rules.md).

     rsNeed(p)            what the plan says about strength: null (not a run plan in force) or
                          {k:'late'|'own'|'few'|'add', legs:{quads,hams,calves}, runs}
     rsBack()             {lift, jumps}: has the person lifted legs with a load lately; the jump step their background allows
     rsWeek(p, i, o)      the strength days of week i of a plan: [{d, kind:'heavy'|'light'|'one', slots}]
     rsDays(slots, n, o)  which weekdays of a week of runs take strength, n at most
     rsSlots(kind, o)     the movements of one session: [{exId, sets, repLow, repHigh}]

   What it reads, never a copy of its own: RP's landmarks (MUS, domain/muscles.js), the plan's weeks (domain/start-plan.js),
   the active gym plan (plannedDirect, domain/meso.js) and the logged sessions (volumeOf, domain/training.js). */

/* @source S900
   SESSIONS  2 a week while the plan builds, 1 in its taper weeks, none in the last NONE days before the start.
   GAP       hours of rest strength leaves before a hard or long run, counted in whole days (2 = the 48 h of rule C2).
   LIFT_DAYS how far back a loaded leg movement counts as a lifting background.
   STEP      weeks of strength at one jump step before the next one (a step back after pain).
   MAX       movements and sets of one session, minutes of it. */
const RS={SESSIONS:2,TAPER:1,NONE:5,GAP:2,LIFT_DAYS:84,STEP:4,MAX:{ex:4,sets:12,min:45},
  RUNS:2,LATE:4,BIKE_BUILD:12};   // BIKE_BUILD: weeks of a bike plan at 2 a week before 1 a week holds it (Rønnestad 2010/2011); RUNS: runs a week that make running the focus; LATE: weeks before the start under which nothing new is offered

/* The ladders. A step is taken from the person's background and the weeks done, never from a label alone. */
const RS_SQUAT={lift:'s_back_squat',new:'s_goblet_squat'};
const RS_HINGE={lift:'s_romanian_deadlift',new:'s_dumbbell_romanian_deadlift'};
const RS_JUMP=[null,'s_jump_rope','s_jump_squat','s_box_jump'];     // 0 none, 1 low and quick, 2 a jump, 3 onto a box
/* The bike: heavy strength, no jumps (Rønnestad & Mujika 2014: in cycling the added benefit is shown for heavy strength
   training). Rønnestad 2011's four movements: half squat, one-leg leg press, one-leg hip flexion, toe raise; the hinge
   stays so the hamstrings reach the same MEV as the run plan's. The hip flexion is the hanging knee raise. */
const RS_BIKE={press:'s_leg_press',single:'s_single_leg_press',hip:'s_hanging_knee_raise'};
/* Heavy and short of failure: 4-8 reps, 2-3 in reserve; calves to 10 (rule D6). @source S900 */
const RS_REPS={squat:[4,6],squatNew:[6,8],hinge:[6,8],calf:[8,10],jump:[5,5],rope:[60,60],single:[6,8],plank:[30,30],hip:[8,10]};
/* Rest between sets, seconds: 2-3 min for heavy sets, shorter for jumps, calves and one-leg work; a set's own time about 45 s.
   Minutes of a session = the time model's base and warm-ups (domain/session-time.js) + sets × (rest + 45 s). @source S900 */
const RS_REST={heavy:150,jump:90,calf:60,single:90,plank:45,hip:60,set:45};
const RS_RIR=2;   // reserve of every working set, inside the 2-3 of rule D6  @source S900

/* ---------- who is offered ---------- */
const rsMus=['quads','hams','calves'];
const rsMv=k=>(MUS[k]||{}).mv||0, rsMev=k=>(MUS[k]||{}).mev||0;
/* Direct leg sets a week the gym gives: the plan that is on, or what was logged in the last two weeks, whichever is more. */
function rsGymLegs(){
  const out={}, m=(ST.mesos||[]).find(x=>x&&x.active&&!x.done), plan=m?plannedDirect(m,mesoWeek(m)):{};
  const T=today(), from=addDays(T,-14), done=volumeOf((ST.sessions||[]).filter(s=>s&&s.date>=from&&s.date<T&&!s.rs)).dir;
  rsMus.forEach(k=>{out[k]=Math.max(plan[k]||0,(done[k]||0)/2)});
  return out;
}
/* The sport a plan strength is offered to: run or bike. */
const rsSport=p=>p&&Array.isArray(p.sports)&&(p.sports[0]==='run'||p.sports[0]==='bike')?p.sports[0]:'';
/* Runs (or rides) a week in the plan's week of today. */
const rsRuns=p=>{const w=p.weeks[stpWeekOf(p,today())], sp=rsSport(p);return w?(w.slots||[]).filter(s=>s.sp===sp&&s.k!=='race').length:0};
function rsNeed(p){
  if(!p||!prepLive(p)||!rsSport(p))return null;
  /* an offer comes at its stage: at the start of a plan, not in its last weeks (rule 0b) */
  if(dayGap(today(),p.to)<7*RS.LATE)return{k:'late',runs:rsRuns(p)};
  const legs=rsGymLegs(), runs=rsRuns(p);
  if(runs<RS.RUNS)return{k:'few',legs:legs,runs:runs};
  /* the gym already reaches maintenance for the big movers: their programme stays as it is */
  if(legs.quads>=rsMv('quads')&&legs.hams>=rsMv('hams'))return{k:'own',legs:legs,runs:runs};
  return{k:'add',legs:legs,runs:runs};
}

/* ---------- the person's background ---------- */
function rsBack(){
  const from=addDays(today(),-RS.LIFT_DAYS);
  const lift=(ST.sessions||[]).some(s=>s&&s.date>=from&&(s.entries||[]).some(en=>{const e=exById(en.exId);
    return e&&e.pri&&(e.pri.indexOf('quads')>=0||e.pri.indexOf('hams')>=0)&&(en.sets||[]).some(x=>x&&x.done&&+x.w>0)}));
  return{lift:lift};
}
/* The jump step: after pain none; then from where the background puts the person, one step up every STEP weeks done. */
function rsJump(o){
  if(o.pain||o.sport==='bike')return 0;
  /* the impact dose follows running, not the engine: a strong lifter or rider new to running starts low (rule 0b) */
  const start=o.level==='new'?1:o.level==='adv'&&o.lift?3:2;
  return Math.min(RS_JUMP.length-1,start+Math.floor((o.weeks||0)/RS.STEP));
}

/* ---------- one session ---------- */
/* kind: 'heavy' (squat, hinge, calves, a jump), 'light' (one leg at a time, up to the week's MEV with the heavy one),
   'one' (the taper's single session: maintenance, RP's MV). o: {lift, jump, heavy: the week's heavy slots}. */
function rsSlots(kind,o){
  const R=RS_REPS, rest=r=>RS_REST[r===R.calf?'calf':r===R.jump||r===R.rope?'jump':r===R.single?'single':r===R.plank?'plank':r===R.hip?'hip':'heavy'];
  const sl=(exId,sets,r)=>({exId:exId,sets:sets,repLow:r[0],repHigh:r[1],rest:rest(r)});
  const squat=o.lift?sl(RS_SQUAT.lift,3,RS_REPS.squat):sl(RS_SQUAT.new,3,RS_REPS.squatNew), hinge=sl(o.lift?RS_HINGE.lift:RS_HINGE.new,3,RS_REPS.hinge);
  if(o.sport==='bike')return rsBike(kind,o,sl,o.lift?squat:sl(RS_BIKE.press,3,RS_REPS.squatNew),hinge);
  /* the taper keeps the weight and drops sets to maintenance, RP's MV: quads 4, hams 3, calves 4 (rules B3, D6) */
  if(kind==='one')return[Object.assign(squat,{sets:2}),sl('s_bulgarian_split_squat',rsMv('quads')-2,RS_REPS.single),Object.assign(hinge,{sets:rsMv('hams')}),sl('s_standing_calf_raise',rsMv('calves'),RS_REPS.calf)];
  if(kind==='heavy'){
    /* jumps first, while fresh and quick; then the heavy lifts; calves last */
    const j=RS_JUMP[o.jump||0], out=[squat,hinge,sl('s_standing_calf_raise',3,RS_REPS.calf)];
    return j?[sl(j,3,j==='s_jump_rope'?RS_REPS.rope:RS_REPS.jump)].concat(out):out;
  }
  /* light: what the heavy session left under MEV, one leg at a time; never past it */
  const had=rsSets(o.heavy||[]), left=k=>Math.max(0,Math.min(3,rsMev(k)-(had[k]||0)));
  return[sl('s_bulgarian_split_squat',left('quads'),RS_REPS.single),sl('s_single_leg_romanian_deadlift',left('hams'),RS_REPS.single),
    sl('s_single_leg_calf_raise',left('calves'),RS_REPS.calf),sl('s_side_plank',2,RS_REPS.plank)].filter(s=>s.sets>0);
}
/* The bike's sessions: the heavy one after the hard ride (squat or leg press, hinge, calves, hip flexion), the other on
   one leg at a time (one-leg press, one-leg Romanian deadlift, one-leg calf raise, hip flexion), together up to the
   week's MEV; the single session of the weeks that hold strength (after BIKE_BUILD weeks, and the taper) at MV. */
function rsBike(kind,o,sl,squat,hinge){
  const hip=sl(RS_BIKE.hip,2,RS_REPS.hip);
  if(kind==='one')return[Object.assign(squat,{sets:2}),sl(RS_BIKE.single,rsMv('quads')-2,RS_REPS.single),Object.assign(hinge,{sets:rsMv('hams')}),sl('s_standing_calf_raise',rsMv('calves'),RS_REPS.calf)];
  const half=k=>Math.ceil(rsMev(k)/2);
  if(kind==='heavy')return[squat,Object.assign(hinge,{sets:half('hams')}),sl('s_standing_calf_raise',half('calves'),RS_REPS.calf),hip];
  const had=rsSets(o.heavy||[]), left=k=>Math.max(0,Math.min(3,rsMev(k)-(had[k]||0)));
  return[sl(RS_BIKE.single,left('quads'),RS_REPS.single),sl('s_single_leg_romanian_deadlift',left('hams'),RS_REPS.single),
    sl('s_single_leg_calf_raise',left('calves'),RS_REPS.calf),hip].filter(s=>s.sets>0);
}
/* Minutes of one session (the same base and warm-ups as every gym day, with this session's own rests). */
function rsMinutes(slots){
  const day={slots:slots.map(x=>({exId:x.exId,sets:x.sets}))};
  return Math.round(TIME.base+dayWarmSets(day)*TIME.warm+slots.reduce((a,x)=>a+x.sets*((x.rest||RS_REST.heavy)+RS_REST.set)/60,0));
}
/* Direct sets per muscle of a list of slots, counted as the volume screens count them. */
function rsSets(slots){
  const out={};
  slots.forEach(s=>{const e=exById(s.exId);if(!e||!exCountsVolume(e))return;e.pri.forEach(k=>{out[k]=(out[k]||0)+s.sets})});
  return out;
}

/* ---------- the days ---------- */
/* slots: the week's runs [{d, k, hard}]; race: the weekday of the start in this week or null. The best day is the hard
   run's own (after it), then the day after a hard one when the next is easy, then a free day, then an easy run's day;
   never the long run's day, never within GAP days before a hard or long run, never in the last NONE days before the start.
   Two sessions stand at least two days apart; the best day comes first and takes the heavy one. */
function rsDays(slots,n,o){
  const q=o||{}, key=s=>s.k==='long'||s.k==='race'||s.k==='tempo'||s.k==='int'||s.hard>0, at=d=>slots.filter(s=>s.d===d);
  const next=q.next||[];                                                 // key runs of the week after: [weekday]
  const keyOn=d=>d<7?at(d).some(key):next.indexOf(d-7)>=0;
  const ok=d=>!at(d).some(s=>s.k==='long'||s.k==='race')&&![1,2].slice(0,RS.GAP).some(g=>keyOn(d+g))&&!(q.race!=null&&d>q.race-RS.NONE-1);
  const cost=d=>at(d).some(s=>s.k==='tempo'||s.k==='int'||s.hard>0)?0:d>0&&at(d-1).some(key)&&!keyOn(d+1)?1:at(d).length?3:2;
  const free=[0,1,2,3,4,5,6].filter(ok).sort((a,b)=>cost(a)-cost(b)||a-b), out=[];
  free.forEach(d=>{if(out.length<n&&out.every(x=>Math.abs(x-d)>=2))out.push(d)});
  return out;                                                            // best first: the heavy session takes it
}
/* Week i of plan p: the strength days and their movements. o: {lift, weeks: strength weeks done before it, pain, level}. */
function rsWeek(p,i,o){
  const w=p.weeks[i]; if(!w)return[];
  const q=Object.assign({lift:false,weeks:0,pain:!!p.pain,level:p.level||(p.base||{}).level||'mid',sport:rsSport(p)},o||{});
  const race=p.to>=w.from&&p.to<=addDays(w.from,6)?dayGap(w.from,p.to):null, nx=p.weeks[i+1];
  const next=nx?(nx.slots||[]).filter(s=>s.k==='long'||s.k==='tempo'||s.k==='int'||s.k==='race'||s.hard>0).map(s=>s.d):[];
  /* the bike builds strength 2 a week for its first BIKE_BUILD weeks, then holds it with 1 (Rønnestad 2010) */
  const hold=w.phase==='taper'||q.sport==='bike'&&(i>=RS.BIKE_BUILD||w.phase==='peak');
  const n=hold?RS.TAPER:RS.SESSIONS, days=rsDays(w.slots||[],n,{race:race,next:next});
  if(!days.length)return[];
  if(days.length===1)return[{d:days[0],kind:'one',slots:rsSlots('one',q)}];
  const heavy=rsSlots('heavy',Object.assign({},q,{jump:rsJump(q)}));
  return[{d:days[0],kind:'heavy',slots:heavy},{d:days[1],kind:'light',slots:rsSlots('light',Object.assign({},q,{heavy:heavy}))}].sort((a,b)=>a.d-b.d);
}

/* ---------- the person's answer ----------
   p.str = {on, at}: added (true) or turned down (false), stamped; the plan record is a decision taken whole by its `at`
   (data/sync.js SYNC_DECISIONS prep.*). No answer is no field: the offer stands. A No is not asked again for this plan. */
const rsAnswer=p=>p&&p.str&&typeof p.str==='object'?p.str:null;
const rsOn=p=>!!(rsAnswer(p)&&rsAnswer(p).on&&prepLive(p));
function rsOffer(p){const a=rsAnswer(p), n=rsNeed(p);return!a&&!!n&&n.k==='add'?n:null}
function rsSet(id,on){
  const p=prepGet(id); if(!p)return null;
  const at=Math.max(stampAt(),(p.at||0)+1);
  ST.prep[id]=Object.assign({},p,{str:{on:!!on,at:at},at:at});
  save();
  return ST.prep[id];
}
/* Strength workouts of this plan already done, newest first; they never count as the gym's own legs (rsGymLegs). */
const rsDone=p=>(ST.sessions||[]).filter(s=>s&&s.rs&&s.rs.p===p.id);
/* The strength days of week i while it is on: rsWeek with the person's background and the weeks of strength behind them. */
function rsPlan(p,i){
  if(!rsOn(p)||!p.weeks[i])return[];
  const from=p.weeks[i].from, wks=new Set(rsDone(p).filter(s=>s.date<from).map(s=>weekStart(s.date))).size;
  return rsWeek(p,i,{lift:rsBack().lift,weeks:wks}).map(s=>Object.assign(s,{date:addDays(from,s.d),w:p.weeks[i].w,
    done:rsDone(p).find(x=>x.date===addDays(from,s.d))||null}));
}
/* The plan of one session as a day the logger can start off plan (ui/screen-train.js beginDay): never stored, never a
   programme of its own, so the person's own programme stays on. */
const rsMeso=(name,slots)=>newMeso({name:name,plain:true,startRIR:RS_RIR,days:[{name:name,slots:slots.map(s=>Object.assign({},s))}]});
/* The strength sessions still ahead, as rows of the week's count (domain/one-week.js wkoRows): planned leg work, so the
   gym's look ahead and every other reader of the week see them. One done is a session already, counted by the calendar. */
function rsWkoRows(from,to){
  const T=today(), out=[];
  prepList().filter(p=>prepLive(p)&&rsOn(p)&&Array.isArray(p.weeks)).forEach(p=>p.weeks.forEach(function(w,i){
    if(!w||!w.from||addDays(w.from,6)<from||w.from>to)return;
    rsPlan(p,i).forEach(function(s){
      if(s.done||s.date<T||s.date<from||s.date>to)return;
      out.push({date:s.date,sport:'gym',st:'plan',kind:'gym',min:rsMinutes(s.slots),km:null,
        load:s.slots.reduce((a,x)=>a+x.sets*loadSet(RS_RIR,loadKindOf(exById(x.exId))),0),est:false,
        legs:staLegs(s.slots),mus:wkoGymMus(s.slots),plan:p.id,id:'rs:'+p.id+':'+s.date,rs:s.kind});
    });
  }));
  return out;
}
