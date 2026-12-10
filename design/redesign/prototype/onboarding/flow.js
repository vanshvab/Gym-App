/* OVERHUMAN — first run: which questions are asked, in what order, and what the answers decide.
   Concept code for docs/redesign/onboarding.md. Pure: no DOM, no storage. The prototype (index.html) and the
   walker (walk.js) both read this file, so the picture and the check cannot disagree.

   An answer object `a`:
     sports  ['strength','run','bike','swim','other'] in the order tapped, or ['none']
     goal    'muscle' (bulk) | 'lose' (cut) | 'recomp' | 'keep' (maintenance) | 'perform' | 'health'
     level   {strength:'new'|'mid'|'adv', endur:'new'|'mid'|'adv'}
     event   null | {kind, date}
     place   'gym' | 'home' | 'both'
     no      equipment the gym does NOT have: subset of GYM_EQ keys
     has     equipment there IS at home:      subset of HOME_EQ keys
     days    2..6      minutes 30 | 45 | 60 | 90
     sex 'f'|'m'|''    bday 'YYYY-MM-DD'   height cm   weight kg
   Every field may be missing: a skipped question leaves it undefined and the plan says what it could not decide. */
(function(root){
const ENDUR=['run','bike','swim'];
const GYM_EQ=['machine','cable','smith','barbell','dumbbell','kettlebell','band'];
const HOME_EQ=['dumbbell','pullbar','barbell','bench','kettlebell','band','machine'];

const endur=a=>(a.sports||[]).filter(s=>ENDUR.indexOf(s)>=0);
const hasS=a=>(a.sports||[]).indexOf('strength')>=0;
const starter=a=>(a.sports||[]).length===1&&a.sports[0]==='none';
/* A goal that is about muscle: a bulk, or a recomposition — more muscle and less fat at the same weight, which
   only strength training with enough protein produces. */
const grows=a=>a.goal==='muscle'||a.goal==='recomp';
/* Strength is in the plan when it was chosen, when nothing was (the advised start includes it), when the goal is
   about muscle, and when the goal is health: WHO 2020 asks adults for muscle-strengthening work on 2+ days a week. */
const strengthIn=a=>hasS(a)||starter(a)||grows(a)||a.goal==='health';

/* The goals offered. "Get faster" means nothing without an endurance sport; "keep my shape" nothing to a person
   who has not started. */
function goalsFor(a){
  const g=['muscle','lose','recomp'];
  if(!starter(a))g.push('keep');
  if(endur(a).length)g.push('perform');
  g.push('health');
  return g;
}
/* The screens, in order, for these answers. */
function path(a){
  const p=['sports','goal'];
  if(!starter(a)&&(hasS(a)||endur(a).length))p.push('level');
  if(a.goal==='perform'&&endur(a).length)p.push('event');
  if(strengthIn(a))p.push('place');
  if(strengthIn(a)||endur(a).length)p.push('sched');
  p.push('body');
  return p;
}
function next(a,id){const p=path(a),i=p.indexOf(id);return i<0?p[0]:(p[i+1]||'plan')}
function prev(a,id){const p=path(a),i=id==='plan'?p.length:p.indexOf(id);return i>0?p[i-1]:null}

/* How the week's days are shared between strength, the endurance sports and easy walking. */
function split(a){
  const D=Math.max(1,Math.min(6,a.days||3)), E=endur(a), S=strengthIn(a), out={strength:0,walk:0};
  E.forEach(s=>out[s]=0);
  if(!E.length){
    if(!S)return out;
    /* A person who is starting is not given strength on every day asked for: three days when the goal is
       about muscle, otherwise two (three from five days up) and easy walks on the rest. */
    out.strength=!starter(a)?D:grows(a)?Math.min(D,3):Math.min(D,D>=5?3:2);
    out.walk=D-out.strength;
    return out;
  }
  let s=0;
  if(S){
    const few=Math.min(E.length,D>=5?2:1);
    if(grows(a))s=Math.max(Math.min(D,2),D-few);
    else if(a.goal==='health')s=Math.min(2,D-1);
    else if(a.goal==='perform')s=D>=5?2:(D>=3?1:0);          // the sport leads; on two days it takes both
    /* lose, keep: whichever was tapped first leads, and the other still gets a day */
    else s=a.sports[0]==='strength'?Math.max(1,D-few):(D>=5?2:1);
  }
  out.strength=s;
  let left=D-s, i=0;
  /* Round robin in the order the sports were tapped, so the first one named gets the odd day. */
  while(left>0&&E.length){out[E[i%E.length]]++;i++;left--}
  return out;
}

/* The strength programme for the place, the equipment and the number of strength days. Ids are the library's own
   (domain/programs.js): fb3, ul4, ppl6, db4, yard3, yard4, bw3. `per` is the days asked for; 2 and 5 are rebuilt
   from the nearest written week by domain/rebuild.js, as the library already does. */
function program(a,days){
  if(!days)return null;
  const per=Math.min(6,days), home=a.place==='home', has=a.has||[], no=a.no||[];
  let id, why;
  if(home){
    const bb=has.indexOf('barbell')>=0&&has.indexOf('bench')>=0;
    if(bb){id=per<=3?'fb3':per<=5?'ul4':'ppl6';why='home-barbell'}
    else if(has.indexOf('dumbbell')>=0){id='db4';why='home-dumbbell'}
    else if(has.indexOf('pullbar')>=0){id=per<=3?'yard3':'yard4';why='home-bar'}
    else{id='bw3';why='home-none'}
  }else{
    id=per<=3?'fb3':per<=5?'ul4':'ppl6';why='gym';
  }
  /* What the plan has to swap out: at home everything not ticked, in a gym everything ticked as missing. The
     swapping itself is the app's own fixPlan() (domain/avoid.js). */
  const swap=home?(id==='bw3'||id==='yard3'||id==='yard4'||id==='db4'?[]:['machine','cable','smith'].filter(k=>has.indexOf(k)<0)):no.slice();
  /* Work sets that fit: about 8 minutes of warm-up, then 2 min 45 s a set (a set and its rest). A requirement to
     be checked against the durations of real logged sessions before it is code. */
  const cap=a.minutes?Math.round((a.minutes-8)/2.75):null;
  const lvl=(a.level&&a.level.strength)||(starter(a)?'new':null);
  return{id,per,why,swap,cap,start:lvl==='new'?'mev':lvl==='adv'?'history':'mev-mav',hold:a.goal==='lose'};
}

function age(bday,today){
  if(!bday)return null;
  const b=new Date(bday+'T00:00:00Z'),t=new Date((today||new Date().toISOString().slice(0,10))+'T00:00:00Z');
  let y=t.getUTCFullYear()-b.getUTCFullYear();
  if(t.getUTCMonth()<b.getUTCMonth()||(t.getUTCMonth()===b.getUTCMonth()&&t.getUTCDate()<b.getUTCDate()))y--;
  return y;
}

/* Everything the plan screen shows. */
function plan(a,today){
  const sp=split(a), E=endur(a), yrs=age(a.bday,today), minor=yrs!=null&&yrs<18;
  const prog=program(a,sp.strength);
  /* The app's diet phases are bulk, cut and maintain. A recomposition eats at maintenance with protein held high. */
  const phase=minor?'maintain':a.goal==='muscle'?'bulk':a.goal==='lose'?'cut':'maintain';
  const need=[];
  if(!a.weight)need.push('weight'); if(!a.height)need.push('height'); if(!a.bday)need.push('bday'); if(a.sex==null)need.push('sex');
  const first=a.goal==='perform'&&E.length?E[0]:(sp.strength?'gym':(E[0]||'other'));
  return{
    split:sp, program:prog,
    endur:E.map(s=>({sport:s,days:sp[s],level:(a.level&&a.level.endur)||null,event:a.goal==='perform'?(a.event||null):null})),
    food:{phase,recomp:a.goal==='recomp',targets:need.length?null:'ready',need,minor},
    /* WHO 2020: 150–300 min of moderate activity a week and strength on 2+ days — shown as the weekly aim when
       the goal is health. */
    health:{who:a.goal==='health',focus:a.goal==='health'?['sleep','hrv','rhr','steps','minutes']:['sleep','weight']},
    scope:first, lead:first
  };
}
const api={ENDUR,GYM_EQ,HOME_EQ,endur,hasS,starter,grows,strengthIn,goalsFor,path,next,prev,split,program,age,plan};
if(typeof module!=='undefined'&&module.exports)module.exports=api; else root.OBF=api;
})(typeof window!=='undefined'?window:globalThis);
