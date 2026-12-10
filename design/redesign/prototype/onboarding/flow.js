/* OVERHUMAN — first run: which questions are asked, in what order, and what the answers decide.
   Concept code for docs/redesign/onboarding.md. Pure: no DOM, no storage. Reads week.js (the week) and stations.js
   (what a place has). The prototype and the walkers read these three files, so the picture, the document's tables
   and the checks cannot disagree.

   An answer object `a` — every field may be missing; a skipped question leaves it undefined:
     sports   ['strength','run','bike','swim','other'] in the order tapped, or ['none']
     goal     'muscle' | 'lose' | 'recomp' | 'keep'   (the body group)   | 'perform' | 'health'
     level    {strength:'new'|'mid'|'adv', endur:'new'|'mid'|'adv'}
     event    null | {kind, date}
     place    'big' | 'small' | 'garage' | 'home' | 'street'
     have     station ids (stations.js) — starts as the place's preset, then corrected by the person
     n        sessions a week per sport {strength, run, bike, swim}      — starts as week.suggest()
     mins     minutes of one session per sport, as the lower edge of a range: 20 | 30 | 45 | 60 | 90
     free     seven booleans, Monday first     perDay  1 | 2 | 3
     sex 'f'|'m'|''    bday 'YYYY-MM-DD'    height cm    weight kg */
(function(root){
const W=root.OBW||require('./week.js'), S=root.OBS||require('./stations.js');
const ENDUR=['run','bike','swim'];
const RANGES=[[20,'до 30 хв'],[30,'30–45 хв'],[45,'45–60 хв'],[60,'60–90 хв'],[90,'понад 90 хв']];
const BODY_GOALS=['muscle','lose','recomp','keep'];

const endur=a=>(a.sports||[]).filter(s=>ENDUR.indexOf(s)>=0);
const hasS=a=>(a.sports||[]).indexOf('strength')>=0;
const starter=a=>(a.sports||[]).length===1&&a.sports[0]==='none';
const grows=a=>a.goal==='muscle'||a.goal==='recomp';
/* Strength is in the plan when it was chosen, when nothing was, when the goal is about muscle, and when it is
   health (WHO 2020: muscle-strengthening work on 2+ days a week). */
const strengthIn=a=>hasS(a)||starter(a)||grows(a)||a.goal==='strong'||a.goal==='health';

/* The goal is asked in two steps: three groups, and inside "body" the four directions a body can take. */
function goalGroups(a){
  const g=[{id:'body',goals:starter(a)?['muscle','lose','recomp']:BODY_GOALS}];
  /* a result to chase: getting stronger for one who lifts, a time or a distance for one who runs, rides or swims */
  const res=(hasS(a)?['strong']:[]).concat(endur(a).length?['perform']:[]);
  if(res.length)g.push({id:'perform',goals:res});
  g.push({id:'health',goals:['health']});
  return g;
}
const goalsFor=a=>[].concat.apply([],goalGroups(a).map(g=>g.goals));

function path(a){
  const p=['sports','goal'];
  if(!starter(a)&&(hasS(a)||endur(a).length))p.push('level');
  if(a.goal==='perform'&&endur(a).length)p.push('event');
  if(strengthIn(a))p.push('place');
  if(strengthIn(a)||endur(a).length)p.push('week');
  p.push('body');
  return p;
}
function next(a,id){const p=path(a),i=p.indexOf(id);return i<0?p[0]:(p[i+1]||'plan')}
function prev(a,id){const p=path(a),i=id==='plan'?p.length:p.indexOf(id);return i>0?p[i-1]:null}

/* What the week screen opens with, before the person touches it. */
function weekDefaults(a){
  const s=W.suggest(a,a.free?a.free.filter(Boolean).length:7), mins={};
  ['strength'].concat(ENDUR).forEach(k=>{if(s.n[k])mins[k]=k==='swim'?30:45});
  return{n:s.n,mins:mins,free:[1,1,1,1,1,1,1],perDay:s.perDay,advisedPerDay:s.advisedPerDay};
}
function weekOf(a){
  const d=weekDefaults(a), n=Object.assign({},d.n,a.n||{});
  if(!strengthIn(a))n.strength=0;
  ENDUR.forEach(k=>{if(endur(a).indexOf(k)<0)n[k]=0});
  return{goal:a.goal,level:{strength:(a.level&&a.level.strength)||(starter(a)?'new':'mid'),endur:(a.level&&a.level.endur)||(starter(a)?'new':'mid')},
    n:n,mins:Object.assign({},d.mins,a.mins||{}),days:a.free||d.free,perDay:a.perDay||d.perDay,order:endur(a),advisedPerDay:d.advisedPerDay};
}

/* The strength programme: the library's own ids (domain/programs.js), chosen by what the place has. */
/* The zones a program can lean on, and the programs that can carry one — the app's own FOCUS and SPEC_BASE
   (domain/programs.js); walk.js --repo checks that the two lists still match them. */
const FOCUS=['necktraps','chest','back','delts','arms','legs','glutes'], FOCUS_BASE=['fb3','ul4','ppl6'];
/* Up to two zones, in the order they were chosen (the first opens the session). An emphasis works because the rest of
   the body is held at what keeps it: RP defines a prioritised muscle's volume as the one it can take "if you … reduce
   the training for other muscles substantially", and with three zones the app's own weeks stop being lighter than the
   same program with none (focus-table.js: every triple on three days, 23 of 35 on four and on five). So FOCUS_MAX is 2.
   A pair is kept only when the program logic carries it on this number of days — `fits`, read off the app by
   focus-table.js (session and per-muscle ceilings, each zone no less than alone, the week no heavier than with no
   emphasis, and no pair in which one zone tires the other before its turn) and handed in with useFits(); a pair that does not fit falls back to the zone chosen first. */
const FOCUS_MAX=2;
/* How the main lifts are loaded in each style, in one place. Reps, reps left before failure, rest in seconds.
   Accepted by Ivan on 10 Dec after docs/redesign/strength-style.md (twelve sources). Strength: loads from 80 % of the
   maximum (ACSM 2026; Currier et al. 2023), which is what the rule "reps + reserve ≤ 8" keeps — six reps with three in
   reserve is a nine-rep load, about 77 %; closeness to failure does not decide strength (Robinson et al. 2024); rest
   past two minutes for the trained, one to two for the untrained (Grgic et al. 2018); the main lift first, two to four
   sets, twice a week. A beginner starts lighter — 5–8 reps, further from failure (Rhea et al. 2003) — and that is a
   cautious choice, not a measured optimum. The rest of the session is loaded as for muscle in both styles. */
const STYLE={hypertrophy:{reps:[6,15],rir:[0,3],rest:[90,180],progress:'reps, then load'},
             strength:{load:0.8,reps:[3,6],rir:[1,3],sum:8,rest:[120,300],timer:180,sets:[2,4],first:true,perWeek:2,progress:'load first',
                       novice:{load:null,reps:[5,8],rir:[2,3],sum:null,rest:[120,120],timer:120}}};
/* the numbers for this person: a beginner's strength work is the novice row laid over the style */
function styleOf(style,level){const s=STYLE[style]||STYLE.hypertrophy, o=Object.assign({},s,style==='strength'&&level==='new'?s.novice:null);delete o.novice;return o}
/* reps in reserve allowed at `reps`: never so many that the load falls under the style's floor */
const rirAt=(reps,s)=>s.sum?[s.rir[0],Math.max(s.rir[0],Math.min(s.rir[1],s.sum-reps))]:s.rir.slice();
/* Mobility is an add-on, not a third style, and off unless chosen. Lifting with load through a full range improves
   range of motion as much as stretching does; training with body weight alone did not (Alizadeh et al. 2023, 55
   studies) — so it is suggested to those who train with nothing. The dose is counted per zone: gains stop rising past
   about 10 minutes a week and 4 minutes a session for one muscle group (Ingram et al. 2025), so a person picks one or
   two zones and each gets up to 4 minutes after every lifting session. After, not before: a long static stretch
   before heavy work costs performance (Behm et al. 2016). */
const MOBILITY={when:'after',max:2,weekMins:10,sessionMins:4,zones:['hips','ankles','shoulders','tspine','hams']};
function mobList(v){const out=[];(Array.isArray(v)?v:[]).forEach(k=>{if(MOBILITY.zones.indexOf(k)>=0&&out.indexOf(k)<0&&out.length<MOBILITY.max)out.push(k)});return out}
function mobTap(v,k){const L=mobList(v);if(!k)return[];const i=L.indexOf(k);if(i>=0){L.splice(i,1);return L}return L.length<MOBILITY.max?L.concat([k]):L}
function mobilityOf(v,per){const L=mobList(v);if(!L.length||!(per>0))return null;
  const each=Math.min(MOBILITY.sessionMins,Math.ceil(MOBILITY.weekMins/per));
  return{zones:L,when:MOBILITY.when,each:each,mins:each*L.length,week:each*per}}
/* How long a session takes — accepted by Ivan on 10 Dec (the project's note time-rule-t38; the first guess, 2.75 min
   a set, did not hold against nine of his logged sessions). Minutes = 8 to set up and warm up + sets × minutes by the
   kind of movement + 1 a warm-up set. A compound set costs 6 (3–5 min of rest and the set), a single-joint set 3, a
   superset 2, an unknown kind 4.5 — which is also a day that mixes the two evenly. After five logged sessions of
   one's own the numbers are scaled by the median of real over modelled time (learnAfter). */
const TIME={base:8,compound:6,isolation:3,unknown:4.5,superset:2,warmup:1,learnAfter:5};
const sessionMins=c=>TIME.base+(c.compound||0)*TIME.compound+(c.isolation||0)*TIME.isolation+(c.unknown||0)*TIME.unknown+(c.superset||0)*TIME.superset+(c.warmup||0)*TIME.warmup;
const setsIn=(mins,each)=>mins>TIME.base?Math.floor((mins-TIME.base)/(each||TIME.unknown)):0;
let FITS=null; const useFits=fn=>{FITS=fn};
function focusList(v,per){
  const raw=Array.isArray(v)?v:(v?[v]:[]), list=raw.filter((k,i)=>FOCUS.indexOf(k)>=0&&raw.indexOf(k)===i).slice(0,FOCUS_MAX);
  if(list.length===2&&FITS&&!FITS(list,per))return list.slice(0,1);
  return list;
}
/* What tapping zone `k` does to the list: off if it was on; on if there is room and the pair fits; otherwise nothing,
   with the reason — 'max' or 'fit' — for the screen to say. */
function focusTap(v,k,per){
  const list=focusList(v,per), i=list.indexOf(k);
  if(i>=0)return{list:list.filter(x=>x!==k),why:null};
  if(list.length>=FOCUS_MAX)return{list,why:'max'};
  if(list.length===1&&FITS&&!FITS([list[0],k],per))return{list,why:'fit'};
  return{list:list.concat([k]),why:null};
}
function program(a,days){
  if(!days)return null;
  const have=a.have||S.PRESET[a.place||'big'], has=k=>have.indexOf(k)>=0, per=Math.min(6,days);
  const machines=have.filter(k=>{const s=S.ST.find(x=>x.id===k);return s&&(s.group==='legs'||s.group==='upper'||s.group==='cable')}).length;
  let id,why;
  if((has('barbell')&&(has('rack')||has('benchpress')))||machines>=6){id=per<=3?'fb3':per<=5?'ul4':'ppl6';why=has('barbell')?'bar':'machines'}
  else if(has('dumbbell')){id='db4';why='dumbbell'}
  else if(has('pullbar')){id=per<=3?'yard3':'yard4';why='bar-only'}
  else{id='bw3';why='nothing'}
  const m=(a.mins&&a.mins.strength)||null;
  /* Work sets that fit, by the accepted time rule (TIME below) for a day that mixes compound and single-joint work.
     The middle of the range is used. */
  const mid={20:25,30:37,45:52,60:75,90:100}[m]||null, cap=mid?setsIn(mid):null;
  const lvl=(a.level&&a.level.strength)||(starter(a)?'new':null);
  /* An emphasis is offered wherever the app has it written: a gym program on two days or more. '' and anything
     unknown mean none — the answer is always a value. */
  /* What the lifting is for. Muscle grows across a wide range of loads when sets are taken near failure; maximal
     strength wants heavy loads (Schoenfeld et al. 2017, low- vs high-load meta-analysis). So the two styles share
     the program and differ in how its main lifts are loaded — STYLE below; accessory work stays as it is. */
  const style=a.goal==='strong'?'strength':'hypertrophy';
  const focusable=style==='hypertrophy'&&FOCUS_BASE.indexOf(id)>=0&&per>=2, focus=focusable?focusList(a.focus,per):[];
  return{id,per,why,cap,style,level:lvl||'mid',start:lvl==='new'?'mev':lvl==='adv'?'history':'mev-mav',hold:a.goal==='lose'||a.goal==='keep',focusable,focus,
    mobSuggest:['bw3','yard3','yard4'].indexOf(id)>=0};
}
function age(bday,today){
  if(!bday)return null;
  const b=new Date(bday+'T00:00:00Z'),t=new Date((today||new Date().toISOString().slice(0,10))+'T00:00:00Z');
  let y=t.getUTCFullYear()-b.getUTCFullYear();
  if(t.getUTCMonth()<b.getUTCMonth()||(t.getUTCMonth()===b.getUTCMonth()&&t.getUTCDate()<b.getUTCDate()))y--;
  return y;
}
function plan(a,today){
  const cfg=weekOf(a), anyPlan=cfg.n.strength+cfg.n.run+cfg.n.bike+cfg.n.swim>0, wk=anyPlan?W.build(cfg):null;
  const sdays=wk?wk.days.filter(L=>L.some(s=>s.sport==='strength')).length:0;
  const yrs=age(a.bday,today), minor=yrs!=null&&yrs<18;
  /* Age closes one thing only: a calorie deficit before 18. A minor who asks for a cut is given a recomposition
     instead — maintenance calories, protein held high, strength training — and every other goal is theirs as it is
     anyone's (Ivan, 10 Dec: fewer limits by age, and recomposition always on offer). */
  const swapped=minor&&a.goal==='lose';
  const phase=a.goal==='muscle'?'bulk':a.goal==='lose'&&!minor?'cut':'maintain';
  const need=[];if(!a.weight)need.push('weight');if(!a.height)need.push('height');if(!a.bday)need.push('bday');if(a.sex==null)need.push('sex');
  const E=endur(a), lead=a.goal==='perform'&&E.length?E[0]:(sdays?'gym':(E[0]||'other'));
  const prog=program(a,sdays); if(prog&&swapped)prog.hold=false;      // a recomposition grows its volume
  return{cfg:cfg,week:wk,program:prog,
    food:{phase,recomp:a.goal==='recomp'||swapped,swapped:swapped,targets:need.length?null:'ready',need,minor},
    health:{who:a.goal==='health'},mobility:prog?mobilityOf(a.mobility,prog.per):null,lead:lead};
}
const api={ENDUR,RANGES,BODY_GOALS,FOCUS,FOCUS_BASE,FOCUS_MAX,STYLE,MOBILITY,TIME,sessionMins,setsIn,styleOf,rirAt,mobList,mobTap,mobilityOf,useFits,focusList,focusTap,endur,hasS,starter,grows,strengthIn,goalGroups,goalsFor,path,next,prev,weekDefaults,weekOf,program,age,plan};
if(typeof module!=='undefined'&&module.exports)module.exports=api; else root.OBF=api;
})(typeof window!=='undefined'?window:globalThis);
