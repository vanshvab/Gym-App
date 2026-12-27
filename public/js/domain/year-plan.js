/* OVERHUMAN — the year plan: a chain of up to six food periods (Ivan, 25 Dec, of the picture: «Дуже кайфово»)
   Layer rule: files under domain/ never touch the DOM.

   Stored is one decision, taken whole by its stamp (SYNC_DECISIONS food.year):
     ST.food.year = {at, st:'draft'|'on'|'off', from, w, list:[period]}
     period = {id, kind:'cut'|'maintain'|'recomp'|'bulk', by:'w'|'n', goal, weeks, preset,    what the person chose
               a, b, w0, w1, mid, lim, ans}                                                   what came of it when saved
       a, b     the first day, and the first day after it;  w0, w1  the weight at both
       mid      [day, kg] when it was counted in the middle of the period: from there on the weight of that day
       lim      the calorie floor made it slower than the pace chosen
       ans      '' | 'yes' | 'no': the answer to "the plan begins this period today"
   The figures of a saved plan stand still, so that the weight can be read against them; calories and protein are worked
   out on every read, by the app's own functions, as they will be set on the first day of the period.

   No calorie, protein or pace formula of its own: dietTarget, dietFloor and targetsFor do it all. The running phase is
   changed only by yearGo(), after a tap. */

/* Six periods in 52 weeks (S391). Under a body mass index of 18.5 an adult is underweight (S390): no cut ends there. */
const YR={MAX:6,WEEKS:52};       // @source S391
const YR_BMI=18.5;               // @source S390
const YR_KINDS=['cut','maintain','recomp','bulk'];
const yearMoves=k=>k==='cut'||k==='bulk';
const yearRec=()=>{const y=ST.food&&ST.food.year;return isRec(y)&&(y.st==='on'||y.st==='draft')&&Array.isArray(y.list)&&y.list.length?y:null};
const yearOn=()=>{const y=yearRec();return y&&y.st==='on'?y:null};
const yrKg=x=>Math.round(x*10)/10;
const yearNow=()=>trendAt(trendSeries(30),today());

/* ---------- the body at a weight not reached yet ---------- */
/* What the person burns now, moved with the weight by the app's own estimate of expenditure (S391). */
function yrTdee(w){
  const p=ST.food.plan, now=yearNow(), e=estimateTdee(now), base=p&&p.tdee>0?p.tdee:e;
  return base&&e?base+estimateTdee(w)-e:base;
}
/* Fat-free mass at a weight not reached yet: today's, or today's share of the weight, whichever is more. More of it is
   the higher calorie floor, so the plan errs on the side of food (S391). null without a reading of body fat. */
function yrLean(w,l){
  l=l===undefined?leanMass():l; if(!l)return null;
  const ffm=Math.min(w,Math.max(l.ffm,w*(1-l.pct/100)));
  return Object.assign({},l,{ffm:Math.round(ffm*10)/10,pct:Math.round((1-ffm/w)*1000)/10});
}
/* Day by day from weight w: until the goal, or for `days`. {days, w, lim, none}: none — the floor leaves no deficit. */
function yrRun(p,w,goal,days){
  const kind=dietKind(p.kind), sg=dietSign(kind), pct=dietPreset(kind,p.preset).pct;
  if(!sg)return{days:days,w:w,lim:false,none:false};
  const lean=leanMass(), ex=measuredExKcal(), end=goal==null?days:YR.WEEKS*7*2;
  let d=0, lim=false;
  while(d<end){
    const l=yrLean(w,lean), x=dietTarget({tdee:yrTdee(w),weight:w,kind:kind,pct:pct,ffm:l?l.ffm:null,sex:SEX(),exKcal:ex});
    if(x.stop&&x.stop.code==='noroom')return{days:d,w:w,lim:true,none:true};
    if(x.stop)lim=true;
    const wk=x.stop?-x.stop.pct/100*w:x.perWeek, n=Math.min(7,end-d);
    if(!wk)return{days:d,w:w,lim:lim,none:true};
    if(goal!=null&&Math.abs(goal-w)<=Math.abs(wk)*n/7)return{days:d+Math.ceil((goal-w)/wk*7-1e-6),w:goal,lim:lim,none:false};
    w+=wk*n/7;d+=n;
  }
  return{days:d,w:w,lim:lim,none:false,far:goal!=null};
}

/* ---------- a chain put on the calendar ---------- */
const yrSame=(a,b)=>!!a&&!!b&&a.id===b.id&&a.kind===b.kind&&a.by===b.by&&a.goal===b.goal&&a.weeks===b.weeks&&a.preset===b.preset;
/* May the plan begin with the running phase? Its first day is known, not older than a year, and the kind is the same. */
function yearFromPhase(list){
  const ph=ST.food&&ST.food.phase;
  return !!(isRec(ph)&&isDay(ph.start)&&ph.start<today()&&dayGap(ph.start,today())<YR.WEEKS*7&&list.length&&dietKind(list[0].kind)===ph.kind);
}
/* spec: {from:'phase'|'today', list}. keep: the plan in force — what is behind, and the running period when it was not
   touched, stay as they were counted. {from, w, list, bad:[{i, code, …}]}; null without a weight. */
function yearBuild(spec,keep){
  const now=yearNow(), T=today(); if(!now||!spec.list.length)return null;
  const old=keep&&keep.st==='on'&&keep.from<=T?keep.list:[], ph=ST.food.phase;
  let at=T, w=now;
  if(old.length){at=keep.from;w=keep.w}
  else if(spec.from==='phase'&&yearFromPhase(spec.list)){
    at=ph.start;w=trendAt(trendSeries(dayGap(ph.start,T)+30),ph.start)||(ph.startW>0?ph.startW:now);
  }
  const out={from:at,w:yrKg(w),list:[],bad:[]}; let whole=true;
  spec.list.forEach(function(s,i){
    const o=old[i];
    if(whole&&o&&o.a<=T&&yrSame(o,s)){out.list.push(Object.assign({},o));at=o.b;w=o.w1;return}
    whole=false;
    const p={id:s.id||uid(),kind:s.kind,by:yearMoves(s.kind)&&s.by==='w'?'w':'n',goal:s.goal>0?s.goal:null,weeks:s.weeks>0?Math.round(s.weeks):null,
      preset:dietPreset(s.kind,s.preset).id,a:at,b:at,w0:yrKg(w),w1:yrKg(w),mid:null,lim:false,ans:''};
    const gone=Math.max(0,dayGap(at,T)), w0=at<T?now:w, sg=dietSign(p.kind);
    if(at<T)p.mid=[T,yrKg(now)];
    let r=null;
    if(p.by==='w'){
      if(!(p.goal>0)||(p.goal-w0)*sg<=0)out.bad.push({i:i,code:p.goal>0?(sg<0?'under':'over'):'goal',kg:yrKg(w0)});
      else r=yrRun(p,w0,p.goal);
    }else if(!(p.weeks>0))out.bad.push({i:i,code:'weeks'});
    else if(p.weeks*7<=gone)out.bad.push({i:i,code:'gone',n:Math.floor(gone/7)});
    else r=yrRun(p,w0,null,p.weeks*7-gone);
    if(r){
      if(r.none)out.bad.push({i:i,code:'noroom',kg:Math.ceil(r.w*10)/10});
      p.weeks=Math.max(1,Math.ceil((gone+r.days)/7));p.w1=yrKg(r.w);p.lim=r.lim;p.b=addDays(at,p.weeks*7);w=r.w;
    }
    if(o&&o.id===p.id&&o.kind===p.kind&&o.preset===p.preset)p.ans=o.ans||'';
    out.list.push(p);at=p.b;
  });
  yrGuards(out);
  return out;
}

/* ---------- what may not be planned ----------
   Every limit is the app's own (domain/diet.js, nutrition.js, age-policy.js); where the app only advises about a phase
   that already runs, a plan made ahead does not go past it. New here is one: the underweight line (S390). */
/* A source marked the last recorded period as the start of a pregnancy (domain/cycle.js reads the same mark). */
function yrPregnant(){
  if(typeof hasCycle!=='function'||!hasCycle()||typeof PRIV==='undefined'||!(PRIV.periods||[]).length)return false;
  return(PRIV.preg||{})[PRIV.periods.slice().sort().pop()]===true;
}
/* The lightest a cut may end at: {kg, code}, or {code:'height'} when nothing is known to tell it by. */
function yearLightest(){
  const h=HEIGHT(), l=leanMass(), B=dietSex(SEX()).bf;
  const bmi=h?{kg:Math.ceil(YR_BMI*h*h/1000)/10,code:'bmi'}:null, fat=l&&B?{kg:Math.ceil(l.ffm/(1-B.low/100)*10)/10,code:'lean',n:B.low}:null;
  if(!bmi)return{code:'height'};
  return fat&&fat.kg>bmi.kg?fat:bmi;
}
function yrGuards(o){
  const T=today(), L=DIET.LEN, ph=ST.food.phase, add=(i,code,x)=>{if(!o.bad.some(b=>b.i===i))o.bad.push(Object.assign({i:i,code:code},x))};
  if(o.list.length>YR.MAX)add(YR.MAX,'many',{n:YR.MAX});
  /* the weight first: a goal too low is the reason, not the weeks it would take */
  const light=yearLightest();
  o.list.forEach(function(p,i){
    if(p.kind!=='cut'||(p.b<=T&&p.b>p.a)||ageMinorNow())return;
    if(!light.kg)add(i,'height');
    else if(p.w1<light.kg)add(i,light.code,{kg:light.kg,n:light.n});
  });
  /* cuts before the plan: closed ones, and the one that runs when the plan begins today */
  const cuts=(ST.food.phases||[]).concat(isRec(ph)?[ph]:[]).filter(x=>x&&x.kind==='cut'&&isDay(x.start)&&x.start<o.from)
    .map(x=>({a:x.start,b:isDay(x.end)&&x.end<o.from?x.end:o.from})).sort((a,b)=>a.a<b.a?-1:1);
  o.list.forEach((p,i)=>{if(p.kind==='cut'&&p.b>p.a)cuts.push({a:p.a,b:p.b,i:i})});
  let run=null;
  cuts.forEach(function(c){
    const wk=dayGap(c.a,c.b)/7, gap=run?dayGap(run.b,c.a)/7:0, need=run?Math.ceil(run.wk*L.maintAfterCut):0;
    const more=run&&gap<need, sum=more?run.wk+wk:wk;
    if(c.i!=null&&c.b>T&&sum>L.cutMax)add(c.i,more&&gap>0?'soon':'long',{n:Math.ceil(sum),max:L.cutMax,need:need});
    run={b:c.b,wk:sum};
  });
  const preg=yrPregnant();
  o.list.forEach(function(p,i){
    if(p.b<=T&&p.b>p.a)return;                                  // already behind
    if(p.kind==='cut'){
      /* A cut that runs goes on while the age is not known, a new one waits for it (phaseKindFor). */
      const runs=i===0&&isRec(ph)&&ph.kind==='cut';
      if(ageMinorNow())add(i,'minor');
      else if(!(runs?phaseKindFor('cut')==='cut':ageAllowsNow('deficit')))add(i,'age');
      if(preg)add(i,'preg');
      if(p.preset==='fast'&&p.weeks>L.fastCutMax)add(i,'fast',{n:p.weeks,max:L.fastCutMax});
    }
    if(p.kind==='bulk'){
      const l=yrLean(p.w0), B=dietSex(SEX()).bf;
      if(l&&B&&l.pct>=B.hard)add(i,'fat',{n:B.hard});
    }
    if(dayGap(o.from<T?T:o.from,p.b)>YR.WEEKS*7)add(i,'year',{n:YR.WEEKS});
  });
}

/* ---------- writing ---------- */
const yrSpec=p=>({id:p.id,kind:p.kind,by:p.by,goal:p.goal,weeks:p.weeks,preset:p.preset,a:p.a,b:p.b});
/* Whether the stored plan starts with the phase: read back, not stored twice. */
const yearStart=y=>y&&isRec(ST.food.phase)&&ST.food.phase.start===y.from&&y.from<today()?'phase':'today';
/* The chain as it is edited: a stored one, or the suggestion. */
function yearSpec(){
  const y=yearRec(); if(!y){const s=yearSuggest();return s?{from:s.src,list:s.list.map(yrSpec)}:null}
  return{from:yearStart(y),list:y.list.map(yrSpec)};
}
/* Writes a chain that no guard refuses. The answer is what yearBuild said: {bad:[]} when it was written. */
function yearSave(spec,st){
  const y=yearRec(), b=yearBuild(spec,y); if(!b||b.bad.length)return b;
  ST.food.year={at:stampAt(),st:st||(y?y.st:'draft'),from:b.from,w:b.w,list:b.list};
  save();return b;
}
function yearDrop(){ST.food.year={at:stampAt(),st:'off',from:'',w:0,list:[]};return save()}
/* The rest of the plan, counted again from today's weight. */
function yearAgain(){
  const y=yearOn(), T=today(); if(!y)return null;
  const list=y.list.filter(p=>p.b>T).map(p=>Object.assign(yrSpec(p),p.a<T&&p.by==='n'?{weeks:Math.max(1,Math.ceil(dayGap(T,p.b)/7))}:{}));
  if(!list.length)return null;
  const b=yearBuild({from:'today',list:list},null); if(!b||b.bad.length)return b;
  b.list.forEach(p=>{const o=y.list.find(x=>x.id===p.id);if(o)p.ans=o.ans});
  ST.food.year={at:stampAt(),st:'on',from:b.from,w:b.w,list:b.list};save();return b;
}

/* ---------- a first suggestion ----------
   From the running phase, by the app's own lengths: the phase to its goal weight or its weeks, then maintenance (after a
   cut two thirds of it, dietNewPhase; after a gain the longer bridge), then the other direction. What a guard refuses is
   not suggested; when that is the running phase itself, `note` says why. */
function yearSuggest(){
  const now=yearNow(), ph=ST.food&&ST.food.phase; if(!now)return null;
  const kind=isRec(ph)?ph.kind:dietKind(ST.profile.goal), gw=+ST.profile.goalW||0, sg=dietSign(kind);
  const P=(id,k,weeks,goal,preset)=>({id:'y'+id,kind:k,by:goal?'w':'n',goal:goal||null,weeks:weeks||null,preset:preset||dietPreset(k).id});
  const std=k=>dietPreset(k).weeks, rest=n=>dietNewPhase('maintain',{afterCutWeeks:n}).weeks||BRIDGE.weeks[1];
  const gone=isRec(ph)&&isDay(ph.start)&&ph.start<today()?Math.floor(dayGap(ph.start,today())/7):0;
  const len=Math.max(gone+1,isRec(ph)&&ph.weeks||std(kind)||BRIDGE.weeks[1]), firsts=[];
  if(sg&&gw>0&&(gw-now)*sg>0)firsts.push(P(1,kind,null,gw,ph&&ph.preset));
  firsts.push(P(1,kind,len,null,ph&&ph.preset));
  const heads=firsts.map(f=>[f]).concat([[P(1,'maintain',rest(gone))]]);
  let note=null;                         // why the running phase itself is not what is suggested
  for(const h of heads)for(const src of['phase','today']){
    if(src==='phase'&&!yearFromPhase(h))continue;
    const one=yearBuild({from:src,list:h}); if(!one)continue;
    if(one.bad.length){note={list:one.list,bad:one.bad};continue}
    const n=one.list[0].weeks, tail=h[0].kind==='cut'?[P(2,'maintain',rest(n)),P(3,'bulk',std('bulk'))]:
      h[0].kind==='bulk'?[P(2,'maintain',BRIDGE.weeks[1]),P(3,'cut',std('cut'))]:[P(2,'bulk',std('bulk')),P(3,'maintain',BRIDGE.weeks[1])];
    for(let k=tail.length;k>=0;k--){
      const b=yearBuild({from:src,list:h.concat(tail.slice(0,k))});
      if(b&&!b.bad.length)return Object.assign(b,{src:src,note:h[0].kind===kind?null:note});
    }
  }
  return null;
}

/* ---------- reading the plan ---------- */
const yearEnd=y=>y.list[y.list.length-1].b;
const yearIdx=(y,d)=>y.list.findIndex(p=>p.a<=d&&d<p.b);
/* The corners of the line, day by day in a straight line between them. */
function yearLine(y){
  const out=[[y.from,y.w]];
  y.list.forEach(p=>{if(p.mid&&p.mid[0]>out[out.length-1][0])out.push(p.mid);out.push([p.b,p.w1])});
  return out;
}
function yearAt(y,d){
  const l=yearLine(y); if(d<=l[0][0])return l[0][1];
  for(let i=1;i<l.length;i++)if(d<=l[i][0]){const n=dayGap(l[i-1][0],l[i][0]);return n?l[i-1][1]+(l[i][1]-l[i-1][1])*dayGap(l[i-1][0],d)/n:l[i][1]}
  return l[l.length-1][1];
}
/* The band round the line at its corners: [day, high, low]. Its edges are the paces the app itself still calls "on
   target" for each period (the band of the preset, S141; ±0.1 % a week when holding), added up from the last day the
   weight was measured, so it only ever widens (S391). */
function yearBand(y){
  const l=yearLine(y), out=[]; let hi=0, lo=0, from=0;
  y.list.forEach(p=>{if(p.mid)l.forEach((c,i)=>{if(c[0]===p.mid[0])from=i})});
  out.push([l[from][0],l[from][1],l[from][1]]);
  for(let i=from+1;i<l.length;i++){
    const p=y.list.find(x=>x.a<=l[i-1][0]&&l[i-1][0]<x.b), wk=dayGap(l[i-1][0],l[i][0])/7, w=l[i-1][1]; if(!p||!wk)continue;
    const sg=dietSign(p.kind), pre=dietPreset(p.kind,p.preset);
    if(!sg){hi+=DIET.MAINT_BAND/100*w*wk;lo+=DIET.MAINT_BAND/100*w*wk}
    else{
      const r=Math.abs(l[i][1]-w)/wk/w*100, slow=Math.max(0,r-Math.min(pre.lo,r)), fast=p.lim?slow:Math.max(0,pre.hi-r);
      hi+=(sg<0?slow:fast)/100*w*wk;lo+=(sg<0?fast:slow)/100*w*wk;
    }
    out.push([l[i][0],l[i][1]+hi,l[i][1]-lo]);
  }
  return out;
}
/* Calories and protein of a period: today's targets while it runs, else what the app would set on its first day. */
function yearFood(y,i){
  const p=y.list[i], g=ST.food.goals||{};
  if(p.a<=today()&&today()<p.b&&yrMatch(p)&&g.kcal>0)return{kcal:Math.round(g.kcal),p:Math.round(g.p),now:true};
  const w=p.a<=today()&&yearNow()||p.w0;
  const m=targetsFor(yrTdee(w),dietNewPhase(dietKind(p.kind),{preset:p.preset}),w,yrLean(w)).m;
  const s=styleTargets({kcal:m.kcal,p:m.p,c:m.c,f:m.f,fib:m.fib})||m;
  return{kcal:s.kcal,p:s.p,now:false};
}
/* Kilograms a week the period asks for, from the day it was counted. */
const yearRate=p=>{const a=p.mid||[p.a,p.w0], n=dayGap(a[0],p.b)/7;return yearMoves(p.kind)&&n>0?(p.w1-a[1])/n:0};

/* ---------- the running phase and the plan ---------- */
/* What a period may start as today: no deficit under 18, whatever was planned before the age was known. */
const yrKind=p=>dietKind(p.kind)==='cut'&&ageMinorNow()?'maintain':dietKind(p.kind);
/* Does what runs answer the period? A maintenance bridge the person took on the way to it does too. */
function yrMatch(p){
  const ph=ST.food&&ST.food.phase, k=yrKind(p); if(!isRec(ph))return false;
  if(ph.kind===k)return !dietSign(k)||ph.preset===p.preset;
  const n=ph.next;return isRec(n)&&n.bridge===true&&n.kind===k;
}
/* {i, p, asked} when the plan is at a period the running phase does not answer; asked: the person has said "not now". */
function yearDue(){
  const y=yearOn(); if(!y)return null;
  const i=yearIdx(y,today()); if(i<0||yrMatch(y.list[i])||(yrKind(y.list[i])==='cut'&&(yrPregnant()||cutWait())))return null;      // too soon after a cut that ran to its limit
  return{i:i,p:y.list[i],asked:y.list[i].ans==='no'};
}
function yearAnswer(i,v){
  const y=yearOn(); if(!y||!y.list[i])return false;
  ST.food.year=Object.assign({},y,{at:stampAt(),list:y.list.map((p,k)=>k===i?Object.assign({},p,{ans:v}):p)});
  return save();
}
/* The person said yes: the phase changes as on the phase screen, the calories move step by step (rampStart). */
function yearGo(i){
  const y=yearOn(), p=y&&y.list[i]; if(!p)return null;
  const kind=phaseKindFor(yrKind(p)), cur=curPhase(), left=Math.max(1,Math.ceil(dayGap(today(),p.b)/7));
  rampStart();
  const r=startPhase(kind===cur.kind?{kind:kind,preset:p.preset}:{kind:kind,preset:p.preset,weeks:left,start:today()});
  phaseNote('yearGo: a period of the year plan began',r.phase,{note:p.kind+'/'+p.preset});
  yearAnswer(i,'yes');
  return r;
}

/* ---------- what else is in the calendar ---------- */
/* Strength cycles whose days are known: trained ones by their workouts, the running one to the end the calendar expects.
   [{id, name, a, b, on, light:[first, last]|null}] — a later cycle nobody has started is not drawn. */
function yearCycles(y){
  const T=today(), end=yearEnd(y), out=[];
  (ST.mesos||[]).forEach(function(m){
    if(!m||m.plain||!Array.isArray(m.days))return;
    const done=ST.sessions.filter(s=>s.mesoId===m.id).map(s=>({date:s.date,w:s.week})), ahead=m.active?calGymForecast(m,addDays(end,60)):[];
    const all=done.concat(ahead).filter(x=>isDay(x.date)).sort((a,b)=>a.date<b.date?-1:1); if(!all.length)return;
    const a=all[0].date, b=addDays(all[all.length-1].date,1), li=all.filter(x=>isDeload(m,x.w));
    if(b<=y.from||a>=end)return;
    out.push({id:m.id,name:m.name||'',a:a<y.from?y.from:a,b:b>end?end:b,on:!!m.active&&ahead.length>0,light:li.length?[li[0].date,li[li.length-1].date]:null});
  });
  return out.sort((a,b)=>a.a<b.a?-1:1);
}
const yearStarts=y=>calList().filter(x=>x.kind==='race'&&!x.skip&&x.date>=today()&&x.date<yearEnd(y));
/* The Monday of the week with the most kilometres of running planned, when at least two weeks have any and one leads. */
function yearRunWeek(y){
  const km={}, T=weekStart(today()), end=yearEnd(y), add=(d,v)=>{const k=weekStart(d);if(v>0&&k>=T&&k<end)km[k]=(km[k]||0)+v};
  prepList().filter(prepLive).forEach(p=>(p.weeks||[]).forEach(w=>(w.slots||[]).forEach(s=>{if(s.sp==='run')add(w.from,s.km)})));
  calList().forEach(x=>{if(x.sport==='run'&&!x.prep&&!x.skip&&x.date>=today())add(x.date,calPlan(x).dist)});
  const l=Object.keys(km).sort((a,b)=>km[b]-km[a]);
  return l.length>1&&km[l[0]]>km[l[1]]?l[0]:null;
}
/* Rows that are true for this person: {k:'after'|'in'|'run'|'light', …}. */
function yearFit(y){
  const out=[], S=yearStarts(y), T=today(), C=yearCycles(y);
  S.forEach(function(x){const i=yearIdx(y,x.date);if(i>=0&&y.list[i].kind==='cut')out.push({k:'in',x:x,p:y.list[i]})});
  y.list.forEach(function(p){
    if(p.kind!=='cut'||p.b<=T)return;
    const x=S.find(r=>r.date>=p.b); if(x&&!y.list.some(q=>q.kind==='cut'&&q.a>=p.b&&q.a<=x.date))out.push({k:'after',x:x,days:dayGap(p.b,x.date)});
  });
  const r=yearRunWeek(y), i=r?yearIdx(y,r<T?T:r):-1;
  if(i>=0)out.push({k:'run',p:y.list[i],date:r});
  S.forEach(function(x){
    const wk=addDays(x.date,-7), c=C.find(m=>m.light&&m.light[0]<x.date&&m.light[1]>=wk);
    if(c)out.push({k:'light',x:x,a:c.light[0],b:c.light[1]});
  });
  return out;
}

/* ---------- where the state arrives ---------- */
/* An import or an older copy may hold anything here: a plan that cannot be read whole is no plan. */
function normalizeYear(f){
  const y=f.year; if(y===undefined||y===null)return;
  const kg=v=>typeof v==='number'&&v>0&&isFinite(v), okP=p=>isRec(p)&&YR_KINDS.indexOf(p.kind)>=0&&isDay(p.a)&&isDay(p.b)&&p.b>p.a&&kg(p.w0)&&kg(p.w1)&&typeof p.id==='string'&&/^\w+$/.test(p.id);
  if(isRec(y)&&y.st==='off'&&Array.isArray(y.list))return;
  if(!isRec(y)||['on','draft'].indexOf(y.st)<0||!isDay(y.from)||!kg(y.w)||!Array.isArray(y.list)||!y.list.length||y.list.length>YR.MAX||!y.list.every(okP)||
    y.list.some((p,i)=>p.a!==(i?y.list[i-1].b:y.from))){f.year=null;return}
  y.list.forEach(function(p){
    p.preset=dietPreset(p.kind,p.preset).id;p.by=p.by==='w'&&yearMoves(p.kind)&&kg(p.goal)?'w':'n';p.goal=kg(p.goal)?p.goal:null;
    p.weeks=Math.round(dayGap(p.a,p.b)/7);p.lim=p.lim===true;p.ans=p.ans==='yes'||p.ans==='no'?p.ans:'';
    if(!(Array.isArray(p.mid)&&isDay(p.mid[0])&&kg(p.mid[1])&&p.mid[0]>=p.a&&p.mid[0]<p.b))p.mid=null;
  });
}
