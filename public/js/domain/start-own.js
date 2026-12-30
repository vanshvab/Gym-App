/* OVERHUMAN — what a person sets in a plan to a start beyond its days and size, and how the runs felt
   (Ivan, 27 Dec: «максимальна кастомізація та професіоналізм», of the picture aktsenty.png «Роби, все виглядає ок»)
   Layer rule: files under domain/ never touch the DOM. The weeks themselves are counted by domain/start-plan.js.

     p.own = {diff, longMax, easyMax, light, kinds, longKind, aim, warm, cool, tWk, tWe, fastOn, away}
       diff      'easy'|'mid'|'hard': how much fast work, apart from how many kilometres (p.size)
       longMax, easyMax   the most km of the longest and of an ordinary one
       light     3: every third week is lighter, not every fourth
       kinds     which fast work takes turns: tempo, int, hill, fart, pace
       longKind  'finish'|'tempo': the longest with a firm part
       aim       'pace'|'pulse'|'min': what the workouts are led by
       warm, cool   minutes before and after fast work     tWk, tWe   minutes a weekday and a weekend day has
       fastOn    the weekday of the hard one               away  [{from, to, run}]: days away, run: two short ones a week
       add       [{date, km}]: starts on the way not in the calendar yet; they go there when the change is applied
     A field that is null is the plan's own choice. All of it is one decision and travels with the plan.

     stpOwn(p)          the answers, each checked: a broken one is null
     stpSpan(p, own)    from where to where the longest and the ordinary one can be set, and what the plan advises
     stpTypical(p, weeks)   the coming full week the screens show as "your week"
     stpWeekMove(...)   the week with one workout on another day, as {days, longOn, fastOn}, or why not
     stpFeelSet, stpSofter, stpReady   how a run felt, the next fast one made softer, how far the plan has come */

const STP_FEELS=['easy','ok','hard'];
/* Two answers "hard" in a row; the next fast one then has one piece less, or a quarter less in one piece. @source S426 */
const STP_SOFT={ROW:2,CUT:.25};
/* The ends of the scales on the screens: minutes a day has, minutes of warm-up. @source S427 */
const STP_SCALE={WK:[20,120,5],WE:[30,240,15],END:[5,20,1],AWAY:28};

function stpOwn(p){
  const o=(p&&p.own)||{}, num=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b?v:null, one=(v,l)=>l.indexOf(v)>=0?v:null;
  const k=Array.isArray(o.kinds)?Object.keys(STP_KINDS).filter(x=>o.kinds.indexOf(x)>=0):[];
  return{diff:one(o.diff,STP_SIZES),longMax:num(o.longMax,1,500),easyMax:num(o.easyMax,1,500),light:o.light===3?3:null,kinds:k.length?k:null,longKind:one(o.longKind,['finish','tempo']),
    aim:one(o.aim,['pace','pulse','min']),warm:num(o.warm,0,60),cool:num(o.cool,0,60),tWk:num(o.tWk,STP_SCALE.WK[0],STP_SCALE.WK[1]),tWe:num(o.tWe,STP_SCALE.WE[0],STP_SCALE.WE[1]),fastOn:num(o.fastOn,0,6),
    away:Array.isArray(o.away)?o.away.filter(a=>a&&calDay(a.from)&&calDay(a.to)&&a.from<=a.to):[],
    add:Array.isArray(o.add)?o.add.filter(a=>a&&calDay(a.date)&&a.km>0):[]};
}
const stpFarOf=weeks=>Math.max(0,...weeks.map(w=>Math.max(0,...(w.slots||[]).filter(s=>s.k==='long').map(s=>s.km))));
const stpOrdOf=weeks=>Math.max(0,...weeks.map(w=>Math.max(0,...(w.slots||[]).filter(s=>s.k!=='long').map(s=>s.km))));
/* {long:{lo, hi, adv, v}, easy:{…}}: the scale, what the plan advises with this one answer taken out, and the answer. The
   longest never goes under what the calm size of the distance takes. */
function stpSpan(p,c){
  const sp=p.sports[0], G=stpGoal(sp,stpGk(p)), step=STP_DAY.STEP[sp], T=today(), own=c.own||{}, cut=a=>a?a.patch.weeks.filter(w=>addDays(w.from,6)>=T):p.weeks;
  const a=cut(stpAgain(p,Object.assign({},c,{own:Object.assign({},own,{longMax:null})}))), b=own.easyMax==null&&own.longMax==null?a:cut(stpAgain(p,Object.assign({},c,{own:Object.assign({},own,{easyMax:null})})));
  const far=stpDn(stpFarOf(a),step), ord=stpDn(stpOrdOf(b),step), lo=Math.min(far,Math.ceil(G.easy.long/step)*step), eLo=Math.min(ord,Math.max(STP_DAY.MIN[sp],Math.ceil(ord/2/step)*step));
  return{long:{lo:lo,hi:Math.max(far,stpDn(G.hard.long,step)),adv:far,v:own.longMax||far},easy:{lo:eLo,hi:ord,adv:ord,v:Math.min(own.easyMax||ord,ord)},step:step};
}
/* The coming week that is neither light, nor one of the last, nor broken by days away or a day already behind. */
function stpTypical(p,weeks){
  const T=today(), l=weeks.filter(w=>w.from>=weekStart(T)), n=p.days.length;
  return l.find(w=>w.from>=T&&!w.light&&w.phase!=='taper'&&w.phase!=='base'&&(w.slots||[]).length>=Math.min(n,2))||l.find(w=>(w.slots||[]).length)||weeks[weeks.length-1];
}
/* w: the week shown, c: {days, longOn, fast, own}. The workout of weekday `a` on weekday `b`; when `b` has one they change
   places. {days, longOn, fastOn} or {no:'none'|'eve'}: nothing to move, or fast work the day before the longest. */
function stpWeekMove(w,days,a,b){
  const k={}; (w.slots||[]).forEach(s=>{k[s.d]=s.k});days.forEach(d=>{if(!k[d])k[d]='easy'});
  if(!k[a]||a===b)return{no:'none'};
  const x=k[a], y=k[b]; delete k[a]; k[b]=x; if(y)k[a]=y;
  return stpWeekOfKinds(k);
}
/* {day: kind} -> the answers that make the plan stand so. */
function stpWeekOfKinds(k){
  const days=Object.keys(k).map(Number).sort((m,n)=>m-n), hard=d=>k[d]==='tempo'||k[d]==='int', ld=days.find(d=>k[d]==='long'), fs=days.filter(hard);
  if(ld!=null&&fs.some(d=>stpAfter(d,ld)))return{no:'eve'};
  return{days:days,longOn:ld==null?null:ld,fastOn:fs.length?fs[0]:null};
}

/* ---------- how it felt ---------- */
/* The answer is the person's word about one workout and stays on its entry of the calendar. */
const stpFeelSet=(id,v)=>calSet(id,{feel:STP_FEELS.indexOf(v)>=0?v:''});
/* The plan's workouts behind that are done, the last first. */
const stpDid=p=>prepEntries(p).filter(x=>!x.off&&!x.skip&&x.date<=today()&&['done','more','partial'].indexOf(calStatus(x))>=0).sort(calOrder).reverse();
/* One fast workout with less fast work in the same kilometres or minutes: what goes out is run easy at the end. */
function stpSofterSlot(s,by){
  if(!s.st||!s.hard||s.soft||s.k==='long')return null;
  const r=JSON.parse(JSON.stringify(s)), i=r.st.indexOf(stpMain(r)), w=r.st[i], end=r.st[r.st.length-1]; if(i<1||i>r.st.length-2||s.f==='test')return null;
  const m=w[4]==='m'||Array.isArray(w[1])&&end[4]==='m', part=x=>Array.isArray(x[1])?x[0]*stpSum(x[1].map(part)):x[4]==='m'?x[1]:s.sp==='swim'?0:m?stpM(x[1],end):x[1];      // a rest at the wall is no metres
  let share;
  if(Array.isArray(w[1])){
    if(w[0]<2)return null;
    end[1]+=Math.round(stpSum(w[1].map(part)));share=1/w[0];w[0]--;
    if(w[0]===1&&w[1].length===2){end[1]+=Math.round(part(w[1][1]));r.st[i]=w[1][0]}      // one piece needs no break after it
  }else{const q=m?100:60, cut=Math.round(w[1]*STP_SOFT.CUT/q)*q;if(!(cut>0))return null;w[1]-=cut;end[1]+=cut;share=cut/(w[1]+cut)}
  r.hard=Math.round(r.hard*(1-share));r.soft=true;
  return r;
}
/* Seconds as metres of the easy pace the workout ends with. */
const stpM=(sec,end)=>sec*thrAt('pace','run',today())*(end[2]+end[3])/200;
/* After two hard ones in a row: {w, s, was, now} of the next fast workout, or null. Never beside another question of the plan. */
function stpSofter(p){
  const ask=p&&stpAsk(p); if(!p||ask&&['tired','missed','more'].indexOf(ask.k)<0)return null;
  const l=stpDid(p).filter(x=>x.feel).slice(0,STP_SOFT.ROW), last=stpDid(p)[0]; if(l.length<STP_SOFT.ROW||l.some(x=>x.feel!=='hard')||!last||last.id!==l[0].id)return null;
  const T=today(), by=(p.by||{})[p.sports[0]];
  const next=prepEntries(p).filter(x=>!x.off&&!x.skip&&!prepByHand(x,p)&&(x.kind==='tempo'||x.kind==='int')&&x.date>=T&&['today','planned'].indexOf(calStatus(x))>=0).sort(calOrder)[0]; if(!next)return null;
  const w=p.weeks.find(y=>y.w===next.prep.w), s=w&&w.slots.find(y=>y.s===next.prep.s), now=s&&stpSofterSlot(s,by);
  return now?{date:next.date,w:w.w,was:s,now:now}:null;
}
function stpSofterDo(p){
  const r=stpSofter(p); if(!r)return null;
  return prepRebuild(p.id,{since:stpDecided(p),weeks:p.weeks.map(w=>w.w===r.w?Object.assign({},w,{slots:w.slots.map(s=>s.s===r.was.s?r.now:s)}):w)});
}
/* How far it has come: the longest and the biggest week done against the plan's, and how much of the plan up to today. */
function stpReady(p){
  const sp=p.sports[0], T=today(), l=stpActs(sp,p.from,T), upTo=p.weeks.map(w=>({w:w,done:stpDone(sp,w.from,addDays(w.from,6))}));
  const plan=stpSum(p.weeks.map(w=>stpSum((w.slots||[]).filter(s=>addDays(w.from,s.d)<=T).map(s=>s.km)))), did=stpSum(p.weeks.map(w=>Math.min(stpSum((w.slots||[]).filter(s=>addDays(w.from,s.d)<=T).map(s=>s.km)),w.from<=T?stpDone(sp,w.from,addDays(w.from,6)):0)));
  return{long:[Math.max(0,...l.map(a=>a.km)),Math.max(...p.weeks.map(w=>Math.max(0,...(w.slots||[]).map(s=>s.km))))],week:[Math.max(0,...upTo.filter(x=>x.w.from<=T).map(x=>x.done)),Math.max(...p.weeks.map(stpKm))],plan:plan>0?Math.round(did/plan*100):null};
}
