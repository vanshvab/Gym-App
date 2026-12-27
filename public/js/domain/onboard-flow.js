/* OVERHUMAN — the first run: which questions are asked, in what order, and
   what the answers decide (redesign T36). Moved from the prototype
   (design/redesign/prototype/onboarding/flow.js) without changing what it
   does: the conditions and tables of docs/redesign/onboarding.md are Ivan's
   decisions. Pure: no DOM, no storage, no clock (today is passed in).

   It leans on two neighbours, by name, at call time:
     weekSuggest(a, freeDays), weekBuild(cfg)   domain/week-build.js (T43)
     STATIONS, STATION_PRESET                    domain/stations.js   (T44)
   Until those land, test/onboard-flow.test.js hands it the prototype's own
   week.js and stations.js under the same names.

   An answer object `a` — every field may be missing; a skipped question
   leaves it undefined:
     sports   ['strength','run','bike','swim','other'] in the order tapped, or ['none']
     goal     'muscle' | 'lose' | 'recomp' | 'keep' (the body group) | 'strong' | 'perform' | 'health'
     level    {strength:'new'|'mid'|'adv', endur:'new'|'mid'|'adv'}
     event    null | {kind, date}
     place    'big' | 'small' | 'garage' | 'home' | 'street'
     have     station ids — starts as the place's preset, then corrected by the person
     n        sessions a week per sport {strength, run, bike, swim} — starts as weekSuggest()
     mins     minutes of one session per sport, as the lower edge of a range: 20 | 30 | 45 | 60 | 90
     free     seven booleans, Monday first     perDay  1 | 2 | 3
     focus    up to two zones, in the order chosen     mobility  up to two mobility zones
     sex 'f'|'m'|''    bday 'YYYY-MM-DD'    height cm    weight kg */
const OB_ENDUR=['run','bike','swim'];
const OB_RANGES=[[20,'до 30 хв'],[30,'30–45 хв'],[45,'45–60 хв'],[60,'60–90 хв'],[90,'понад 90 хв']];
const OB_BODY_GOALS=['muscle','lose','recomp','keep'];

const obEndur=a=>(a.sports||[]).filter(s=>OB_ENDUR.indexOf(s)>=0);
const obHasS=a=>(a.sports||[]).indexOf('strength')>=0;
const obStarter=a=>(a.sports||[]).length===1&&a.sports[0]==='none';
const obGrows=a=>a.goal==='muscle'||a.goal==='recomp';
/* Strength is in the plan when it was chosen, when nothing was, when the goal is about muscle, and when it is
   health (WHO 2020: muscle-strengthening work on 2+ days a week). */
const obStrengthIn=a=>obHasS(a)||obStarter(a)||obGrows(a)||a.goal==='strong'||a.goal==='health';

/* The goal is asked in two steps: three groups, and inside "body" the four directions a body can take. */
function obGoalGroups(a){
  const g=[{id:'body',goals:obStarter(a)?['muscle','lose','recomp']:OB_BODY_GOALS}];
  /* a result to chase: getting stronger for one who lifts, a time or a distance for one who runs, rides or swims */
  const res=(obHasS(a)?['strong']:[]).concat(obEndur(a).length?['perform']:[]);
  if(res.length)g.push({id:'perform',goals:res});
  g.push({id:'health',goals:['health']});
  return g;
}
const obGoalsFor=a=>[].concat.apply([],obGoalGroups(a).map(g=>g.goals));

/* The questions, in the order they are asked: id, where the answer is kept
   (onboarding.md 6, the table of fields), and when the question is asked at
   all. obPath() is this list filtered — the one place a screen's condition
   lives. A skipped question leaves its field unanswered; the plan reads what
   is there. */
const OB_Q=[
  {id:'sports', field:'profile.sports',                 when:a=>true},
  {id:'goal',   field:'profile.aim',                    when:a=>true},
  {id:'level',  field:'profile.level',                  when:a=>!obStarter(a)&&(obHasS(a)||obEndur(a).length>0)},
  {id:'event',  field:'endur.events',                   when:a=>a.goal==='perform'&&obEndur(a).length>0},
  {id:'place',  field:'profile.gym.place, profile.gym.have', when:a=>obStrengthIn(a)},
  {id:'week',   field:'profile.week',                   when:a=>obStrengthIn(a)||obEndur(a).length>0},
  {id:'body',   field:'profile.sex, profile.bday, profile.height, weight', when:a=>true}
];
function obPath(a){return OB_Q.filter(q=>q.when(a)).map(q=>q.id)}
function obNext(a,id){const p=obPath(a),i=p.indexOf(id);return i<0?p[0]:(p[i+1]||'plan')}
function obPrev(a,id){const p=obPath(a),i=id==='plan'?p.length:p.indexOf(id);return i>0?p[i-1]:null}

/* What the week screen opens with, before the person touches it. */
function obWeekDefaults(a){
  const s=weekSuggest(a,a.free?a.free.filter(Boolean).length:7), mins={};
  ['strength'].concat(OB_ENDUR).forEach(k=>{if(s.n[k])mins[k]=k==='swim'?30:45});
  return{n:s.n,mins:mins,free:[1,1,1,1,1,1,1],perDay:s.perDay,advisedPerDay:s.advisedPerDay};
}
function obWeekOf(a){
  const d=obWeekDefaults(a), n=Object.assign({},d.n,a.n||{});
  if(!obStrengthIn(a))n.strength=0;
  OB_ENDUR.forEach(k=>{if(obEndur(a).indexOf(k)<0)n[k]=0});
  return{goal:a.goal,level:{strength:(a.level&&a.level.strength)||(obStarter(a)?'new':'mid'),endur:(a.level&&a.level.endur)||(obStarter(a)?'new':'mid')},
    n:n,mins:Object.assign({},d.mins,a.mins||{}),days:a.free||d.free,perDay:a.perDay||d.perDay,order:obEndur(a),advisedPerDay:d.advisedPerDay};
}

/* The strength programme: the library's own ids (domain/programs.js), chosen by what the place has. */
/* The zones a program can lean on, and the programs that can carry one — the app's own FOCUS and SPEC_BASE
   (domain/programs.js); walk.js --repo checks that the two lists still match them. */
const OB_FOCUS=['necktraps','chest','back','delts','arms','legs','glutes'], OB_FOCUS_BASE=['fb3','ul4','ppl6'];
/* Up to two zones, in the order they were chosen (the first opens the session). An emphasis works because the rest of
   the body is held at what keeps it: RP defines a prioritised muscle's volume as the one it can take "if you … reduce
   the training for other muscles substantially", and with three zones the app's own weeks stop being lighter than the
   same program with none (focus-table.js: every triple on three days, 23 of 35 on four and on five). So FOCUS_MAX is 2.
   A pair is kept only when the program logic carries it on this number of days — `fits`, read off the app by
   focus-table.js (session and per-muscle ceilings, each zone no less than alone, the week no heavier than with no
   emphasis, and no pair in which one zone tires the other before its turn) and handed in with useFits(); a pair that does not fit falls back to the zone chosen first. */
const OB_FOCUS_MAX=2;
/* How the main lifts are loaded in each style, in one place. Reps, reps left before failure, rest in seconds.
   Accepted by Ivan on 10 Dec after docs/redesign/strength-style.md (twelve sources). Strength: loads from 80 % of the
   maximum (ACSM 2026; Currier et al. 2023), which is what the rule "reps + reserve ≤ 8" keeps — six reps with three in
   reserve is a nine-rep load, about 77 %; closeness to failure does not decide strength (Robinson et al. 2024); rest
   past two minutes for the trained, one to two for the untrained (Grgic et al. 2018); the main lift first, two to four
   sets, twice a week. A beginner starts lighter — 5–8 reps, further from failure (Rhea et al. 2003) — and that is a
   cautious choice, not a measured optimum. The rest of the session is loaded as for muscle in both styles. */
const OB_STYLE={hypertrophy:{reps:[6,15],rir:[0,3],rest:[90,180],progress:'reps, then load'},
             strength:{load:0.8,reps:[3,6],rir:[1,3],sum:8,rest:[120,300],timer:180,sets:[2,4],first:true,perWeek:2,progress:'load first',
                       novice:{load:null,reps:[5,8],rir:[2,3],sum:null,rest:[120,120],timer:120}}};
/* the numbers for this person: a beginner's strength work is the novice row laid over the style */
function obStyleOf(style,level){const s=OB_STYLE[style]||OB_STYLE.hypertrophy, o=Object.assign({},s,style==='strength'&&level==='new'?s.novice:null);delete o.novice;return o}
/* reps in reserve allowed at `reps`: never so many that the load falls under the style's floor */
const obRirAt=(reps,s)=>s.sum?[s.rir[0],Math.max(s.rir[0],Math.min(s.rir[1],s.sum-reps))]:s.rir.slice();
/* Mobility is an add-on, not a third style, and off unless chosen. Lifting with load through a full range improves
   range of motion as much as stretching does; training with body weight alone did not (Alizadeh et al. 2023, 55
   studies) — so it is suggested to those who train with nothing. The dose is counted per zone: gains stop rising past
   about 10 minutes a week and 4 minutes a session for one muscle group (Ingram et al. 2025), so a person picks one or
   two zones and each gets up to 4 minutes after every lifting session. After, not before: a long static stretch
   before heavy work costs performance (Behm et al. 2016). */
const OB_MOBILITY={when:'after',max:2,weekMins:10,sessionMins:4,zones:['hips','ankles','shoulders','tspine','hams']};
function obMobList(v){const out=[];(Array.isArray(v)?v:[]).forEach(k=>{if(OB_MOBILITY.zones.indexOf(k)>=0&&out.indexOf(k)<0&&out.length<OB_MOBILITY.max)out.push(k)});return out}
function obMobTap(v,k){const L=obMobList(v);if(!k)return[];const i=L.indexOf(k);if(i>=0){L.splice(i,1);return L}return L.length<OB_MOBILITY.max?L.concat([k]):L}
function obMobilityOf(v,per){const L=obMobList(v);if(!L.length||!(per>0))return null;
  const each=Math.min(OB_MOBILITY.sessionMins,Math.ceil(OB_MOBILITY.weekMins/per));
  return{zones:L,when:OB_MOBILITY.when,each:each,mins:each*L.length,week:each*per}}
let OB_FITS=null; const obUseFits=fn=>{OB_FITS=fn};
function obFocusList(v,per){
  const raw=Array.isArray(v)?v:(v?[v]:[]), list=raw.filter((k,i)=>OB_FOCUS.indexOf(k)>=0&&raw.indexOf(k)===i).slice(0,OB_FOCUS_MAX);
  while(list.length&&OB_FITS&&!OB_FITS(list,per))list.pop();
  return list;
}
/* What tapping zone `k` does to the list: off if it was on; on if there is room and the pair fits; otherwise nothing,
   with the reason — 'max' or 'fit' — for the screen to say. */
function obFocusTap(v,k,per){
  const list=obFocusList(v,per), i=list.indexOf(k);
  if(i>=0)return{list:list.filter(x=>x!==k),why:null};
  if(list.length>=OB_FOCUS_MAX)return{list,why:'max'};
  if(OB_FITS&&!OB_FITS(list.concat([k]),per))return{list,why:'fit'};
  return{list:list.concat([k]),why:null};
}
function obProgram(a,days){
  if(!days)return null;
  const have=a.have||STATION_PRESET[a.place||'big'], has=k=>have.indexOf(k)>=0, per=Math.min(6,days);
  const machines=have.filter(k=>{const s=STATIONS.find(x=>x.id===k);return s&&(s.group==='legs'||s.group==='upper'||s.group==='cable')}).length;
  let id,why;
  if((has('barbell')&&(has('rack')||has('benchpress')))||machines>=6){id=per<=3?'fb3':per<=5?'ul4':'ppl6';why=has('barbell')?'bar':'machines'}
  else if(has('dumbbell')){id='db4';why='dumbbell'}
  else if(has('pullbar')){id=per<=3?'yard3':'yard4';why='bar-only'}
  else{id='bw3';why='nothing'}
  const m=(a.mins&&a.mins.strength)||null;
  /* Work sets that fit, by the app's one time model (session-time.js, T38/T59): the middle of the range less the
     start, over the minutes a set of a mixed day takes — 3 · 6 · 9 · 14 · 20 for the five ranges. It was 2 min 45 s
     a set, which promised 6 · 11 · 16 · 24 · 33 against what the model then kept (algorithm audit A1, P1-8).
     `mins` hands the same middle of the range on, so the program that starts is fitted to the minutes the card counted. */
  const mid={20:25,30:37,45:52,60:75,90:100}[m]||null, cap=mid?Math.max(0,Math.floor((mid-TIME.base)/TIME.perSet.unknown)):null;
  const lvl=(a.level&&a.level.strength)||(obStarter(a)?'new':null);
  /* An emphasis is offered wherever the app has it written: a gym program on two days or more. '' and anything
     unknown mean none — the answer is always a value. */
  /* What the lifting is for. Muscle grows across a wide range of loads when sets are taken near failure; maximal
     strength wants heavy loads (Schoenfeld et al. 2017, low- vs high-load meta-analysis). So the two styles share
     the program and differ in how its main lifts are loaded — STYLE below; accessory work stays as it is. */
  const style=a.goal==='strong'?'strength':'hypertrophy';
  const focusable=style==='hypertrophy'&&OB_FOCUS_BASE.indexOf(id)>=0&&per>=2, focus=focusable?obFocusList(a.focus,per):[];
  return{id,per,why,cap,mins:mid,style,level:lvl||'mid',start:lvl==='new'?'mev':lvl==='adv'?'history':'mev-mav',hold:a.goal==='lose'||a.goal==='keep',focusable,focus,
    mobSuggest:['bw3','yard3','yard4'].indexOf(id)>=0};
}
function obAge(bday,today){
  if(!bday)return null;
  const b=new Date(bday+'T00:00:00Z'),t=new Date((today||new Date().toISOString().slice(0,10))+'T00:00:00Z');
  let y=t.getUTCFullYear()-b.getUTCFullYear();
  if(t.getUTCMonth()<b.getUTCMonth()||(t.getUTCMonth()===b.getUTCMonth()&&t.getUTCDate()<b.getUTCDate()))y--;
  return y;
}
function obPlan(a,today){
  const cfg=obWeekOf(a), anyPlan=cfg.n.strength+cfg.n.run+cfg.n.bike+cfg.n.swim>0, wk=anyPlan?weekBuild(cfg):null;
  const sdays=wk?wk.days.filter(L=>L.some(s=>s.sport==='strength')).length:0;
  const yrs=obAge(a.bday,today), minor=yrs!=null&&yrs<18, adult=yrs!=null&&!minor;
  /* Age closes one thing only: a calorie deficit before 18, unless the weight is over the normal range for the height
     and age (age-policy.js teenOver; Ivan, 27 Dec). Any other minor who asks for a cut is given a recomposition
     instead — maintenance calories, protein held high, strength training — and every other goal is theirs as it is
     anyone's (Ivan, 10 Dec: fewer limits by age, and recomposition always on offer). */
  const over=minor&&yrs>=16&&typeof teenOver==='function'&&teenOver({kg:+a.weight,cm:+a.height,sex:a.sex,years:teenYears(a.bday,yrs,today||new Date().toISOString().slice(0,10))});
  const swapped=minor&&a.goal==='lose'&&!over;
  const phase=a.goal==='muscle'?'bulk':a.goal==='lose'&&(adult||over)?'cut':'maintain';
  const need=[];if(!a.weight)need.push('weight');if(!a.height)need.push('height');if(!a.bday)need.push('bday');if(a.sex==null)need.push('sex');
  const E=obEndur(a), lead=a.goal==='perform'&&E.length?E[0]:(sdays?'gym':(E[0]||'other'));
  const prog=obProgram(a,sdays); if(prog&&swapped)prog.hold=false;      // a recomposition grows its volume
  return{cfg:cfg,week:wk,program:prog,
    food:{phase,recomp:a.goal==='recomp'||swapped,swapped:swapped,why:swapped&&!(+a.weight>0&&+a.height>0)?'unknown':'',targets:need.length?null:'ready',need,minor},
    health:{who:a.goal==='health'},mobility:prog?obMobilityOf(a.mobility,prog.per):null,lead:lead};
}

/* ============================================================ the first run's programs (Ivan, 22 Dec, A2)
   What the first screen shows and starts: a library program laid over the days the person has (programDays), kept to
   what their place holds (fixPlan) and to their minutes (programFit). Nothing here is a second engine. */
const OB_RUN={gym:['fb3','ul4','bro5','ppl6'],home:['db4','bw3'],yard:['yard3','yard4']};
const OB_RUN_DAYS=[2,6], OB_RUN_MINS=[45,60,75,90], OB_RUN_MIN=75;   // @source S215
/* which weekdays, counted from today: today is day 1 */
const OB_RUN_WD={2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5]};   // @source S215
const obRunPer=n=>Math.max(OB_RUN_DAYS[0],Math.min(OB_RUN_DAYS[1],Math.round(+n)||OB_RUN_DAYS[0]));
function obRun(id,per,min){
  per=obRunPer(per);
  const f=programFit(fixPlan(programDays(id,null,per)).days,min);
  return{id,per,min,days:f.days.map((d,i)=>({name:d.name,slots:d.slots,min:f.minutes[i],sets:sum(d.slots.map(s=>+s.sets||0))})),
    weeks:rampForecast(f.days).weeks,low:obRunLow(f.days),split:obRunSplit(id,per)};
}
/* the weekdays (0 = Monday) of a week that starts today */
const obRunWeek=(per,now)=>OB_RUN_WD[per].map(x=>(x+now)%7);
/* Muscles this week leaves under maintenance (S21), an assisting muscle counted a half (S20). */
function obRunLow(days){
  const F=weekFrac(days);
  return Object.keys(MUS).filter(k=>!MUS[k].opt&&(F[k]||0)<lm(k).mv);
}
/* The smallest step out of a week that leaves a muscle behind: up to two more days, or a longer session — never both —
   that leaves the fewest muscles under maintenance, and of those the least time a week. run(id,per,min) is obRun, or
   the screen's kept copy of it. */
function obRunBetter(id,per,min,run){
  run=run||obRun; const low=run(id,per,min).low.length; let best=null;
  if(!low)return null;
  const see=(n,m)=>{const c={n,m,low:run(id,n,m).low.length,cost:n*m};
    if(c.low<low&&(!best||c.low<best.low||(c.low===best.low&&c.cost<best.cost)))best=c};
  for(let n=per+1;n<=Math.min(OB_RUN_DAYS[1],per+2);n++)see(n,min);
  OB_RUN_MINS.filter(m=>m>min).forEach(m=>see(per,m));
  return best&&{n:best.n,m:best.m};
}
/* What the week really is once a program is laid over another number of days (splitFor, rebuild.js): '' when it is what
   its name says, else 3 (the whole body each time), 4 (upper / lower), 5 or 6 (push / pull / legs), read off the days. */
function obRunSplit(id,per){
  const P=progById(id); if(!P||per===P.per)return'';
  /* the week as written: the minutes may cut a day's only leg movement, and full body is still full body */
  const whole=programDays(id,null,per).every(d=>{const r={};d.slots.forEach(s=>((exById(s.exId)||{}).pri||[]).forEach(k=>{r[REGION[musZone(k)]]=1}));return r.push&&r.pull&&r.legs});
  if(whole)return /^(fb3|bw3|yard3)$/.test(id)?'':'3';
  const own={ul4:4,db4:4,ppl6:6}[id];
  return per<=3||own===per?'':String(per);
}
/* Myo-reps switched on for a whole program: only one-joint movements written for 8 reps or more, never a squat, a press,
   a row or a deadlift; the last set only (domain/session.js, scope 'last'). */
const OB_MYO_LOW=8;   // @source S214
const obMyoSlot=s=>{const e=exById(s.exId);return!!(e&&e.t==='isolation'&&s.repLow>=OB_MYO_LOW)};
/* The days startPlan gets, the mini-sets written into the slots that take them. */
const obRunDays=(R,myo)=>R.days.map(d=>({name:d.name,slots:d.slots.map(s=>Object.assign({},s,myo&&!s.tech&&obMyoSlot(s)?{tech:{kind:'myo',scope:'last'}}:null))}));
