/* OVERHUMAN — the plan to a start: running and cycling (Ivan, 25 Dec, of the picture out/p5-start.jpg)

   Spec: docs/team/specs/preparation-levels.md (2, 3, 7), preparation-model.md. How a plan is kept, laid on the calendar and
   synced is domain/prep.js; the start itself is a race entry of the calendar. Here the weeks are counted, and nothing else:
   from what the person did in the last twelve weeks, to the date, inside limits no size, level or button passes.
   ui/screen-start.js draws it.

     stpBase(sport, ref)     what was really done: the usual week, the longest of 30 days, the speed, the level
     stpStop(sport)          why no plan of this sport starts now: a marked place, a marked pregnancy, illness, too little history
     stpBuild(o)             the weeks of one size, {weeks, ok, why}
     stpSizes(o)             the three sizes, each open or closed with one reason and what is possible instead; one suggested
     stpMake(o)              the plan, its workouts on the calendar
     stpOn(sport)            the plan in force
     stpAsk(p)               what the last days changed: nothing, or a new count to agree to; nothing is applied by itself
     stpAgain(p, change)     the coming weeks counted again from what was done; weeks and days behind stay
     stpTune(p, change)      the sizes a plan in force can take, each with its weeks or why it is closed
     p.own                   what the person set up beyond days and size (domain/start-own.js): every field null is the plan's
                             own choice, and none of them passes a limit below
     stpNow(km)              what the person's own runs say about a distance today

   A person's own thresholds aim the workouts; without them a workout is told by feel. Layer rule: domain/ never touches the DOM. */

/* The longest workout: at most a tenth over the longest of the 30 days before it. Hard. @source S400 */
const STP_LONG={UP:1.1,DAYS:30};
/* The week over the last full one, by size: a share, or so many kilometres when that is more. @source S401 */
const STP_UP={easy:{by:.05,run:1.5,bike:4,swim:.3},mid:{by:.07,run:2,bike:6,swim:.4},hard:{by:.10,run:3,bike:9,swim:.6}};
/* Every fourth week is lighter. @source S402 */
const STP_LIGHT={EACH:4,WEEK:.75,LONG:.6};
/* The weeks before the start, the last one last: shares of the biggest week. @source S403 */
const STP_TAPER={1:[.5],2:[.6,.4],3:[.75,.55,.4]};
/* Goals: [km of the start, weeks of taper, least week, least longest, then for each size: week, longest], in km.
   The ultras, 50, 100 and 161 km (domain/ultra.js), from the catalogue plans of coaches (the row's ultra part).
   @source S404 */
const STP_RUN=[[5,1,6,3,16,7,26,10,40,12],[10,1,8,4,22,10,35,14,50,16],[21.1,2,14,7,30,16,42,19,60,21],[42.2,3,22,10,50,28,62,30,80,32],
  [50,2,30,18,55,30,70,33,90,36],[100,3,45,24,80,40,100,45,125,50],[161,3,55,28,95,45,115,50,140,55]];
/* The long rides, 300, 400 and 600 km (domain/ultra.js; the row's ultra part). @source S405 */
const STP_BIKE=[[50,1,25,15,75,40,110,45,150,55],[100,1,50,30,130,75,180,85,240,100],[160,2,90,50,180,115,240,130,320,150],[200,2,110,65,210,140,280,155,370,170],
  [300,2,120,100,220,150,280,180,350,200],[400,2,150,130,260,180,320,210,400,240],[600,3,180,160,300,200,380,240,460,280]];
/* Swimming, the same columns in km: the swims of a sprint, an Olympic, a half and a full triathlon. @source S473 */
const STP_SWIM=[[.75,1,1.5,.5,3,1,4.5,1.2,6,1.5],[1.5,1,3,1,5,1.8,7,2.2,9,2.5],[1.9,1,4,1.2,6,2.2,8,2.6,10.5,3],[3.8,2,6,2,9,3.8,12,4.2,15,4.5]];
/* The level from twelve weeks: running by km a week, cycling by hours. @source S406 */
const STP_LEVEL={run:[15,40],bike:[3,7],swim:[3,8],REG:10,DAYS:84};
/* Hard minutes of a week: never over MAX of its time; what each size aims at. @source S407 */
const STP_HARD={MAX:.2,easy:.10,mid:.13,hard:.16,HALF:.5,TEMPO:[8,40],INT:[3,8]};
/* Targets, percent of the person's own threshold. @source S408 */
const STP_AIM={pace:{easy:[74,84],long:[72,82],tempo:[94,99],int:[103,108],rest:[60,70]},
  css:{easy:[80,88],long:[80,88],tempo:[95,100],int:[100,105],rest:[60,70]},watt:{easy:[56,70],long:[56,70],tempo:[88,95],int:[106,115],rest:[45,55]},
  pulse:{easy:[76,86],long:[76,86],tempo:[94,98],int:[99,103],rest:[70,80]}};
/* What a plan can be counted from, and how far ahead. @source S409 */
const STP_NEED={N:6,MAX:30,WEEKS:12,OVER:1.25,FIT:.9};
/* Which size is suggested, and the word for the risk. @source S410 */
const STP_SAY={HELD:10,SURE:6,LOW:1.5,HIGH:2,FIRST:1.15,OWN:{easy:.8,mid:1.05,hard:1.2},LONG:{easy:.8,mid:1,hard:1},CAP:35};
/* A week done under this share of its plan makes the coming ones be counted again; days after illness with no new plan.
   @source S411 */
const STP_TURN={DONE:.7,ILL:7};
/* A result read across to another distance. @source S412 */
const STP_RIEGEL={EXP:1.06,DAYS:56,PART:.25,TOP:21.2};
/* Closed until 18: a longer start than this, and every size but the easy one. @source S413 */
const STP_MINOR={run:10,bike:50,swim:1.5};
/* An ordinary workout beside the longest, the shortest worth planning (km), when the longest comes every second week
   (hours), and the days from one longest to the next when its weekday is changed. @source S414 */
const STP_DAY={PART:.8,SHARE:.65,MIN:{run:3,bike:12,swim:.4},STEP:{run:.5,bike:1,swim:.1},SECOND:{run:2.5,bike:6,swim:1.5},APART:5};
/* A swim's fast work: pieces of 100 m with 20 seconds at the wall, four to ten of them. @source S474 */
const STP_REP={M:100,REST:20,N:[4,10]};
/* The other kinds of fast work: hills of a minute with two easy; a fartlek of 1, 2 and 3 minutes with 1, 1 and 2 easy; the
   race's own pace, while it stands between these percents of the threshold. @source S423 */
const STP_KIND={HILL:{SEC:60,REST:120,N:[4,10]},FART:{SET:[[60,60],[120,60],[180,120]],N:[1,3]},PACE:{LO:85,HI:103,W:1}};
/* The long one with a firm part, at these percents of the threshold: its last fifth, or three pieces of a tenth. @source S424 */
const STP_FIRM={FIN:.2,N:3,PART:.1,REST:.05,AIM:{pace:[85,91],watt:[75,84],pulse:[87,92]}};
/* Away: at most two short workouts a week, this much of the usual longest; after two weeks of it the plan goes on from a
   lighter one. @source S425 */
const STP_AWAY={RUNS:2,PART:.35,DAYS:14};

const STP_SPORTS=['run','bike','swim'], STP_SIZES=['easy','mid','hard'], stpGoals=sp=>(sp==='bike'?STP_BIKE:sp==='swim'?STP_SWIM:STP_RUN);
/* The threshold speed a plan led by pace is aimed at, m/s: the run's threshold pace, the swim's critical swim speed. */
const stpThr=(sp,date)=>sp==='swim'?thrAt('css','swim',date||today()):thrAt('pace','run',date||today());
const stpAims=(sp,by)=>(by==='pace'&&sp==='swim'?STP_AIM.css:STP_AIM[by])||{};
const stpDn=(v,s)=>Math.floor(v/s+1e-6)*s, stpR=v=>Math.round(v*100)/100, stpSum=l=>l.reduce((a,x)=>a+x,0);
const stpKm=w=>stpR(stpSum((w.slots||[]).map(s=>s.km||0)));

/* ---------- what was done ---------- */
/* Every workout of the sport with a distance and a time, each once; an e-bike's kilometres are not the legs'. */
const stpActs=(sp,from,to)=>calFacts(from,to).filter(f=>f.k==='act'&&f.sport===sp&&f.rec.dist>0&&f.rec.dur>0&&!loadEbike(f.rec)).map(f=>({date:f.date,km:+f.rec.dist,min:+f.rec.dur,src:f.rec.source||'own',rec:f.rec}));
const stpDone=(sp,from,to)=>stpR(stpSum(stpActs(sp,from,to).map(a=>a.km)));
function stpBase(sp,ref){
  ref=ref||today();
  const all=stpActs(sp,addDays(ref,1-STP_LEVEL.DAYS),ref), first=stpActs(sp,'2000-01-01',ref)[0], km=l=>stpSum(l.map(a=>a.km));
  const weeks=Array.from({length:STP_NEED.WEEKS},(_,i)=>all.filter(a=>Math.floor(dayGap(a.date,ref)/7)===i)), old=first?dayGap(first.date,ref)+1:0;
  const n=clamp(Math.ceil(old/7),4,STP_NEED.WEEKS), a12=km(all)/n, a4=km([].concat(...weeks.slice(0,4)))/4, last=all.filter(a=>dayGap(a.date,ref)<STP_LONG.DAYS), far=last.reduce((b,a)=>!b||a.km>b.km?a:b,null);
  const min=stpSum(all.map(a=>a.min)), v=min?km(all)/min*60:0, two=weeks.filter(w=>w.length>1).length, size=sp!=='bike'?a12:v?a12/v:0, B=STP_LEVEL[sp];
  return{week:stpR(Math.min(a4,a12*STP_NEED.OVER)),long:far?far.km:0,longDate:far?far.date:'',kmh:stpR(v),n:all.length,held:weeks.filter(w=>w.length).length,
    gap:all.length?dayGap(all[all.length-1].date,ref):null,level:old<STP_LEVEL.DAYS||size<B[0]?'new':size>B[1]&&two>=STP_LEVEL.REG?'adv':'mid',
    src:[...new Set(all.map(a=>a.src))].sort(),acts:last.map(a=>({date:a.date,km:a.km}))};
}

/* ---------- what stops a plan ---------- */
const stpPregnant=()=>typeof pregNow==='function'&&pregNow();   // the one test, domain/cycle.js
/* An illness that is still open stops every plan until the person says they are better, however long it lasts (Ivan's
   check of 28 Dec: after a week the run and the ride forgot it while the gym still said ill); `long` from the eighth day,
   when the page asks whether it is over. One that was ended is over. A mark from before illnesses had an end counts for
   a week, as it always did. */
function stpIll(){
  const T=today(), ev=((ST.profile||{}).events||[]).filter(x=>x&&x.kind==='ill'&&calDay(x.date)&&x.date<=T);
  const open=ev.filter(x=>x.end!==undefined&&!x.end).map(x=>x.date).sort().pop();
  if((typeof WKO_ON==='object'&&WKO_ON.ill)&&open)return{code:'ill',date:open,until:null,open:true,long:dayGap(open,T)>=STP_TURN.ILL};
  const e=ev.filter(x=>x.end===undefined&&dayGap(x.date,T)<STP_TURN.ILL).map(x=>x.date).sort().pop();
  return e?{code:'ill',date:e,until:addDays(e,STP_TURN.ILL)}:null;
}
/* What the body says, for a new plan and for one in force. */
function stpBody(sp){
  if(stpPregnant())return{code:'preg'};
  const m=sportMarked(sp); if(m)return{code:'mark',area:m};
  return stpIll();
}
function stpStop(sp){
  const b=stpBody(sp); if(b)return b;
  const B=stpBase(sp); return B.n<STP_NEED.N||!(B.long>0)||!(B.week>0)?{code:'few',n:B.n,need:STP_NEED.N,recent:B.n>=STP_NEED.N}:null;
}

/* ---------- the goal ---------- */
/* The row of a distance; one between two rows is between their numbers. null past the last one. */
function stpGoal(sp,km){
  const T=stpGoals(sp), i=T.findIndex(r=>km<=r[0]+.3); if(!(km>0)||i<0)return null;
  const b=T[i], a=T[i-1], k=!a||km>=b[0]?1:(km-a[0])/(b[0]-a[0]), r=b.map((v,j)=>a?a[j]+(v-a[j])*k:v);
  return{km:km,taper:Math.round(r[1]),week:r[2],long:r[3],easy:{week:r[4],long:r[5]},mid:{week:r[6],long:r[7]},hard:{week:r[8],long:r[9]}};
}
/* The biggest week and the longest workout of a size: the goal's, and no less than a share of what the person already does. */
function stpPeak(sp,G,size,B){
  const own=B.long*STP_SAY.LONG[size];
  return{week:Math.max(G[size].week,B.week*STP_SAY.OWN[size]),long:Math.max(G[size].long,sp==='run'?Math.min(own,STP_SAY.CAP):own)};
}

/* ---------- the days of a week ---------- */
/* Leg days of the program: the weekdays its days with leg work are likely to fall on, or stand on in the calendar. */
function stpGym(){
  const legs={}, all={}, T=today(), to=addDays(T,13);
  calItems(T,to,'gym').forEach(function(i){
    const x=i.plan; if(!x||x.skip||!x.meso)return;
    const m=(ST.mesos||[]).find(y=>y&&y.id===x.meso.id), d=m&&m.days&&m.days[x.meso.d], w=wdOf(x.date); if(!d)return;
    all[w]=1;if((d.slots||[]).some(s=>loadKindOf(exById(s.exId))===LOAD.KIND.lower))legs[w]=1;
  });
  const l=o=>Object.keys(o).map(Number).sort();
  return{days:l(all),legs:l(legs)};
}
const stpAfter=(a,b)=>(a+1)%7===b, stpLeg=(d,legs)=>legs.some(x=>x===d||stpAfter(x,d));
/* The longest goes on a weekend day when one is chosen: Sunday, then Saturday, the one not after legs first. */
/* B: the weekdays another sport's plan has its longest and its hard work on (stpBusyDays). Then never the day of that
   other longest while another chosen day is open; a weekend day before a weekday; the neighbour of it before the same day. */
function stpLongDay(days,legs,B){
  const l=[6,5].filter(d=>days.indexOf(d)>=0), old=l.length?l.find(d=>!stpLeg(d,legs))||l[0]:days[days.length-1];
  if(!B||!(B.long.length+B.hard.length))return old;
  const has=(a,d)=>a.indexOf(d)>=0, near=(a,d)=>a.some(x=>stpAfter(x,d)||stpAfter(d,x));
  const cost=d=>(has(B.long,d)?100:0)+(has(B.hard,d)?60:0)+(d===old?0:d>4?10:30)+(near(B.long,d)||near(B.hard,d)?5:0)+(stpLeg(d,legs)?3:0);
  return days.slice().sort((a,b)=>cost(a)-cost(b)||b-a)[0];
}
/* The weekdays a map of busy dates (domain/one-week.js wkoBusy) mostly holds a longest or hard work on: in at least half
   of its weeks. */
function stpBusyDays(busy){
  const n={long:{},hard:{}}, wk={};
  Object.keys(busy||{}).forEach(d=>{const k=busy[d];if(!n[k])return;n[k][wdOf(d)]=(n[k][wdOf(d)]||0)+1;wk[weekStart(d)]=1});
  const W=Object.keys(wk).length, l=k=>Object.keys(n[k]).map(Number).filter(d=>n[k][d]*2>=W).sort((a,b)=>a-b);
  return{long:l('long'),hard:l('hard')};
}
/* How many hard workouts a week may be asked for: two share the fast minutes one would have, and never without four days
   and a level for it. The limits of STP_HARD hold whatever is asked. */
const stpFastMax=(level,pain,days)=>level==='new'||pain||days.length<4?1:2;
/* {days, hard}: `n` ordinary days of `free` beside the longest on `ld`, `h` of them hard. Never hard: the day before the
   longest, two days running, the last two days before a start, `no` (the day after hard work already done). On a leg day or the day after only when no other day is
   left. */
/* o: {firm: the longest has a fast part, so the day after it is not hard; want: the weekday asked for the hard one;
   at: d => what another sport holds on that weekday of this week and on the days beside it (domain/one-week.js):
   {on, before, after} each '' | 'hard' | 'long' | 'race'}. Never hard on the day of another sport's start or the day
   before it. Beside or on another sport's long or hard work only when no other day is left, and the weekday the person
   asked for comes before that. */
function stpPick(free,n,h,ld,legs,race,no,o){
  const firm=!!(o&&o.firm), like=o&&o.want!=null?o.want:null, at=o&&o.at||null, heavy=k=>k==='hard'||k==='long';
  let best=null;
  const shut=d=>{const a=at&&at(d);return!!a&&(a.on==='race'||a.after==='race')}, /* a hard one left out costs 100: on the day of another sport's long or hard work, or beside it, it is not planned
     at all when no other day is free — that workout is an easy one instead (coordinator's call for Ivan, 28 Dec) */
    /* the day of another sport's long or hard one and the days beside it are never taken, agreed turns or not */
    other=d=>{const a=at&&at(d);return!a?0:(heavy(a.on)?120:0)+(heavy(a.before)||heavy(a.after)?105:0)+(a.before==='race'?20:0)};
  /* ban: the days around another start of this sport that may hold nothing hard (domain/season.js) */
  const ban=o&&o.ban||null;
  const ok=d=>d!==no&&(ld==null||!stpAfter(d,ld)&&!(firm&&stpAfter(ld,d)))&&!(race!=null&&race-d<3)&&!shut(d)&&!(ban&&ban(d)), cost=d=>(like!=null&&d!==like?40:0)+(stpLeg(d,legs)?20:0)+(ld!=null&&stpAfter(ld,d)?6:0)+other(d);
  for(let m=0;m<1<<free.length;m++){
    const set=free.filter((_,i)=>m>>i&1); if(set.length!==n)continue;
    const all=(ld==null?set:set.concat(ld)).sort((a,b)=>a-b), gap=all.length>1?stpSum(all.map((d,i)=>{const g=((all[(i+1)%all.length]-d+7)%7)||7;return g*g}))/7:0, can=set.filter(ok);
    const hs=h<1?[[]]:[[]].concat(can.map(d=>[d]),h>1?[].concat(...can.map(a=>can.filter(b=>b>a&&b-a>1&&a+7-b>1).map(b=>[a,b]))):[]);
    hs.forEach(q=>{const c=gap+stpSum(q.map(cost))+(h-q.length)*100;if(!best||c<best.c-1e-9)best={c:c,days:set,hard:q}});
  }
  return best||{days:[],hard:[]};
}

/* ---------- one workout ---------- */
const stpBy=(sp,date,aim)=>aim==='min'||aim==='pulse'&&thrAt('hr',sp,date)>0?aim:sp!=='bike'&&stpThr(sp,date)>0?'pace':sp==='bike'&&thrAt('power','bike',date)>0?'watt':thrAt('hr',sp,date)>0?'pulse':'min';
/* The speed an easy kilometre is counted at, km/h: by the person's threshold pace, else their usual speed. */
const stpEasy=(by,B,sp)=>{const E=stpAims(sp||'run','pace').easy;return by==='pace'?stpThr(sp||'run')*3.6*(E[0]+E[1])/200:B.kmh};
/* The easy part before and after the fast one, in the units of `left` (a minute is `per` of them, rounded to `q`): six
   tenths before, or the minutes the person set, and what is left over is an easy piece before the fast one. */
function stpEnds(left,per,o,q){
  const r=x=>Math.round(x/q)*q; if(o.warm==null&&o.cool==null){const w=r(left*.6);return[w,0,Math.round(left-w)]}
  let w=(o.warm==null?10:o.warm)*per, c=(o.cool==null?10:o.cool)*per; const k=left/(w+c); if(k<1){w*=k;c*=k}
  w=r(w);c=Math.min(Math.round(left-w),r(c));const more=r(left-w-c);
  /* under three minutes is not a piece of its own */
  return more<3*per?[w,0,Math.round(left-w)]:[w,more,Math.round(left-w-more)];
}
/* Hills and fartlek: by feel, whatever aims the rest of the plan. null when the fast minutes are too few for them. */
function stpFeelSlot(sp,by,s,km,min,o){
  const A=stpAims(sp,by), E=A.easy||[], K=STP_KIND, hill=o.f==='hill', set=hill?[[K.HILL.SEC,K.HILL.REST]]:K.FART.SET, lim=hill?K.HILL.N:K.FART.N;
  const work=stpSum(set.map(x=>x[0])), one=work+stpSum(set.map(x=>x[1])), easy=by==='pace'?stpThr(sp)*(E[0]+E[1])/200:km*1000/(s.min*60);
  /* o.reps: a plan of hills climbs as often as the run has room for (domain/start-more.js) */
  const n=Math.min(lim[1],Math.floor(min*60/work+1e-6),...(o.reps?[o.reps,Math.floor((km*1000/easy-600)/one)]:[])); if(n<lim[0])return null;
  const left=km*1000-one*n*easy; if(left<easy*600)return null;
  const [w,more,c]=stpEnds(left,easy*60,o,100), m=by==='pace', t=(k,x)=>m?[k,x,E[0],E[1],'m']:E.length?[k,Math.round(x/easy/60)*60,E[0],E[1]]:[k,Math.round(x/easy/60)*60];
  s.st=[t('warm',w)].concat(more?[t('work',more)]:[],[[n,[].concat(...set.map(x=>[['work',x[0]],['rest',x[1]]]))],t('cool',c)]);
  s.hard=work*n;s.f=o.f;s.min=Math.round(km*1000/easy/60);
  return s;
}
/* The long one with its firm part, or as it was when that would be under eight minutes. */
function stpFirm(sp,by,s,kind){
  const F=STP_FIRM, A=sp==='swim'&&by==='pace'?STP_AIM.css.tempo:F.AIM[by], e=s.st&&s.st[0], fin=kind==='finish', part=fin?F.FIN:F.N*F.PART; if(s.min*part<STP_HARD.TEMPO[0])return s;
  const E=e?[e[2],e[3]]:[], W=A||[], m=by==='pace', all=m?s.km*1000:s.min*60, q=m?100:60, len=x=>Math.max(q,Math.round(all*x/q)*q), t=(k,x,a)=>m?[k,x,a[0],a[1],'m']:a.length?[k,x,a[0],a[1]]:[k,x];
  const w=len(fin?F.FIN:F.PART), rest=len(F.REST), used=fin?w:F.N*w+(F.N)*rest, first=fin?all-w:Math.round((all-used)*.7/q)*q, last=all-used-first;
  const st=fin?[t('work',first,E),t('work',w,W)]:[t('work',first,E),[F.N,[t('work',w,W),t('rest',rest,E)]],t('cool',last,E)];
  const sp1=a=>m?stpThr(sp)*(a[0]+a[1])/200:1, fast=(fin?w:F.N*w)/sp1(W);
  return Object.assign(s,{st:st,f:kind,hard:Math.round(fast),min:Math.round((fast+(all-(fin?w:F.N*w))/sp1(E))/60)});
}
/* A slot of the plan's row (domain/prep.js) with `hard`, its seconds of fast work. min: how much of that is wanted. */
function stpSlot(sp,by,v,d,k,km,min,o){
  o=o||{};
  const A=stpAims(sp,by), g=x=>A[x]||[], all=Math.round(km/v*60), s={s:d,d:d,sp:sp,k:k,min:all,km:km,zone:null,st:null,hard:0};
  if(k==='easy'||k==='long'){
    if(by==='min')s.zone=2;
    else{const a=g(k), m=(a[0]+a[1])/200;if(by==='pace')s.min=Math.round(km/(stpThr(sp)*3.6*m)*60);s.st=[by==='pace'?['work',Math.round(km*1000),a[0],a[1],'m']:['work',all*60,a[0],a[1]]]}
    return s;
  }
  if(o.f==='hill'||o.f==='fart'){const x=stpFeelSlot(sp,by,s,km,min,o);if(x)return x}
  if(sp==='swim')return stpSwimSlot(by,s,km,min,o,g);
  /* the fast part: one piece or several with an easy break; never over half of the workout, breaks counted */
  const int=k==='int', n=int?Math.min(STP_HARD.INT[1],Math.floor(min/3)):min<=20?1:Math.ceil(min/15), one=int?3:Math.floor(min/n), brk=n>1?int?2:3:0;
  if(o.f==='pace'&&o.pace)s.f='pace';
  if(int&&n<STP_HARD.INT[0])return stpSlot(sp,by,v,d,'tempo',km,min,o.f?null:o);
  if(one*n<(int?0:STP_HARD.TEMPO[0]))return stpSlot(sp,by,v,d,'easy',km,0);
  const W=s.f==='pace'?[o.pace-STP_KIND.PACE.W,o.pace+STP_KIND.PACE.W]:g(k), R=g('rest'), E=g('easy');
  if(by==='pace'){
    const thr=stpThr(sp), sp1=a=>thr*(a[0]+a[1])/200, m=Math.floor(sp1(W)*one*60/100)*100, r=sp1(R)*brk*60, left=km*1000-m*n-r*n, [warm,more,cool]=stpEnds(left,sp1(E)*60,o,100);
    const work=['work',m,W[0],W[1],'m'];
    s.st=[['warm',warm,E[0],E[1],'m']].concat(more?[['work',more,E[0],E[1],'m']]:[],[n>1?[n,[work,['rest',brk*60,R[0],R[1]]]]:work,['cool',cool,E[0],E[1],'m']]);
    s.hard=Math.round(m*n/sp1(W));s.min=Math.round((s.hard+brk*60*n+left/sp1(E))/60);
  }else{
    const left=all-(one+brk)*n, [warm,more,cool]=stpEnds(left,1,o,1), t=(q,m,a)=>a.length?[q,m*60,a[0],a[1]]:[q,m*60], work=t('work',one,W);
    s.st=[t('warm',warm,E)].concat(more?[t('work',more,E)]:[],[n>1?[n,[work,t('rest',brk,R)]]:work,t('cool',cool,E)]);s.hard=one*n*60;
  }
  return s;
}

/* A swim's fast work: pieces of 100 m with a short rest at the wall, the rest of the distance easy before and after.
   Led by pace, each piece has its pace; without a threshold the pieces are swum by feel at the speed of the usual swims. */
function stpSwimSlot(by,s,km,min,o,g){
  const R=STP_REP, m=by==='pace', W=g(s.k), E=g('easy'), v=m?stpThr('swim')*(W[0]+W[1])/200:km*1000/(s.min*60)*1.08, ve=m?stpThr('swim')*(E[0]+E[1])/200:km*1000/(s.min*60);
  const n=Math.min(R.N[1],Math.floor(min*60/(R.M/v)+1e-6), Math.floor(km*1000*.6/R.M)); if(n<R.N[0])return Object.assign(s,{k:'easy',zone:m?null:2,st:m?[['work',Math.round(km*1000),E[0],E[1],'m']]:null});
  const left=Math.round(km*1000/R.M)*R.M-R.M*n, warm=Math.max(R.M,Math.round(left*.6/R.M)*R.M), cool=left-warm, t=(k,x,a)=>m?[k,x,a[0],a[1],'m']:[k,x,null,null,'m'];
  s.st=[t('warm',warm,E),[n,[t('work',R.M,W),['rest',R.REST]]]].concat(cool>0?[t('cool',cool,E)]:[]);
  s.hard=Math.round(R.M*n/v);s.min=Math.round((s.hard+R.REST*n+left/ve)/60);
  return s;
}
/* What is asked of a workout's kind, by what the calendar calls it. */
const STP_KINDS={tempo:'tempo',int:'int',hill:'int',fart:'int',pace:'tempo'};
/* The kind whose turn it is. In the first weeks, the light and the last ones a firm one where it was chosen; after pain and
   for a beginner always the tempo. */
function stpKindOf(l,calm,soft,i){
  if(soft)return'tempo';
  const c=calm?['tempo','pace','fart'].filter(k=>l.indexOf(k)>=0):l;
  return c.length?c[i%c.length]:'tempo';
}
/* How hard: the person's own answer, never over what their level, age and last year allow. */
const stpDiffShut=(o,d)=>d==='easy'?null:ageClassNow()!=='adult'?{code:'young'}:d==='hard'&&o.base.level==='new'?{code:'level'}:d==='hard'&&o.pain?{code:'pain'}:null;
function stpDiff(o){const d=(o.own||{}).diff;return!d?o.size:!stpDiffShut(o,d)?d:!stpDiffShut(o,'mid')?'mid':'easy'}
const stpFirmOk=o=>!!((o.own||{}).longKind&&o.base.level!=='new'&&!o.pain&&ageClassNow()==='adult');
/* The kilometres the days with little time cannot take go to the others, a step at a time to the shortest. */
function stpFill(kms,order,rest,top,step){
  for(let i=0;i<999&&stpSum(order.map(d=>kms[d]))<=rest-step+1e-6;i++){
    const d=order.filter(x=>kms[x]+step<=top(x)+1e-6).sort((a,b)=>kms[a]-kms[b])[0]; if(d==null)return;
    kms[d]=stpR(kms[d]+step);
  }
}
/* The short ones of days away: two at most, not on neighbouring days. */
function stpShort(off,from,Q,T,o,ref,lim,step){
  const l=off.filter(d=>{const x=addDays(from,d), a=(Q.away||[]).find(y=>x>=y.from&&x<=y.to);return a&&a.run&&x>=T&&x<addDays(o.date,-1)&&!(o.races||[]).some(r=>Math.abs(dayGap(x,r.date))<2)});
  const two=l.length>1&&l[l.length-1]-l[0]>1?[l[0],l[l.length-1]]:l.slice(0,1);
  return two.slice(0,STP_AWAY.RUNS).map(d=>[d,stpR(Math.min(stpDn(Math.max(STP_DAY.MIN[o.sport],ref*STP_AWAY.PART),step),stpDn(lim(addDays(from,d),d),.1)))]).filter(x=>x[1]>=STP_DAY.MIN[o.sport]/2);
}

/* ---------- the weeks ---------- */
/* o: {sport, km, date, size, days, base, from: the first Monday, gym:{legs}, by, first: number of the first week, today: days
   before it are behind (a recount), done: km already in this week, races:[{date, km}] other starts on the way,
   peak: {week, long} the biggest week is worked out from, when it is not the base,
   longOn: the weekday asked for the longest, fast: how many hard workouts a week, both null for the plan's own choice,
   lastLong, lastHard: the days of the longest and of the hard one before the days counted here,
   own: {diff, longMax, easyMax, light, kinds, longKind, warm, cool, tWk, tWe, fastOn, away} (domain/start-own.js), pace: the race's in percent of the threshold,
   held: the weeks behind that were done, for a ride's ladders (domain/bike-plan.js),
   busy: {date: 'race'|'long'|'hard'} what another sport holds, calm: {from, to, on:{Monday}} the lighter weeks of the other
   plans in force (domain/one-week.js); both may be left out}
   -> {weeks, ok, why:'time'|'days'|null, top:{week, long}, peak} */
function stpBuild(o){
  const sp=o.sport, B=o.base, Q=o.own||{}, G=stpGoal(sp,o.km), P=o.hold?Object.assign({},o.hold):stpPeak(sp,G,o.size,o.peak||B), diff=stpDiff(o), each=Q.light||STP_LIGHT.EACH, U=STP_UP[o.size], step=STP_DAY.STEP[sp], v=stpEasy(o.by,B,sp), legs=(o.gym||{}).legs||[], days=o.days.slice().sort((a,b)=>a-b);
  const n=Math.round(dayGap(o.from,weekStart(o.date))/7)+1, first=o.first||1, whole=first-1+n, busy=o.busy||{}, lite=Q.light?null:o.calm||null, ld=days.indexOf(o.longOn)>=0?o.longOn:stpLongDay(days,legs,stpBusyDays(busy)), rd=wdOf(o.date), T=o.today||o.from;
  if(Q.longMax)P.long=clamp(Q.longMax,G.easy.long,Math.max(P.long,G.hard.long));
  /* the most a day has time for, in km: the long one is run a little slower than the easy pace the week is counted at */
  const room=d=>{const m=d>4?Q.tWe:Q.tWk;return m?m/60*v*.96:Infinity}, firm=stpFirmOk(o)?Q.longKind:null, away=d=>(Q.away||[]).find(a=>d>=a.from&&d<=a.to), kinds=Q.kinds&&Q.kinds.length?Q.kinds:null;
  const log=B.acts.slice(), nTap=Math.min(G.taper,n), nBase=o.hold?(B.level==='new'||o.pain?2:0):clamp(Math.floor(whole/4),1,STP_LIGHT.EACH), out=[];
  /* the other starts on the way: what each day around them allows, by how each is run (domain/season.js) */
  const main={date:o.date,km:o.km,sport:sp}, ways=(o.races||[]).filter(r=>r.date<o.date), SM=seaMarks(sp,ways,{main:main,kmh:B.kmh,level:B.level,age:ageNow()}),
    /* the days after an ultra of any sport but this plan's own start: rest, calm, back (domain/ultra.js) */
    UM=ultraMarks(sp,String(o.raceId||o.race||'')), mk=d=>SM[d]||UM[d]?Object.assign({},UM[d],SM[d]):{};
  /* an ultra: the longest by hours, back-to-back days, the night (domain/ultra.js) */
  const UL=o.ultra||null, uLong=UL?ultraLongH(UL)*v:Infinity;
  let nightN=0, nightDue=false;
  /* a ride's hard work has its own kinds and ladders (domain/bike-plan.js) */
  const BK=sp==='bike'?Object.assign(bkpNew(B.level,o.held),{mode:o.steady||''}):null, adult=ageClassNow()==='adult';let topE=0;
  /* nothing done or planned in the thirty days before: the shortest one */
  const lim=d=>STP_LONG.UP*Math.max(0,...log.filter(a=>a.date<d&&dayGap(a.date,d)<=STP_LONG.DAYS).map(a=>a.km))||STP_DAY.MIN[sp];
  /* fullRun: full weeks in a row, so that lining up with another plan never leaves more than three of them */
  /* a recount carries in how many full weeks already stand before its first one (o.fullRun, stpAgain) */
  let full=B.week, topL=0, topW=0, big=false, tight=false, gone=0, fullRun=o.fullRun||0;
  for(let k=0;k<n;k++){
    const w=first+k, from=addDays(o.from,7*k), left=n-1-k, race=left===0, tap=left<nTap, off=days.filter(d=>away(addDays(from,d))), back=gone>=STP_AWAY.DAYS&&!off.length, eased=out.length&&out[out.length-1].light,
      /* the lighter week falls where the other plans have theirs, while they reach this far */
      beat=lite?(from>=lite.from&&from<=lite.to&&!!lite.on[from])||fullRun>=each-1:w%each===0, light=!tap&&(beat&&!eased||off.length>0||back);
    /* fast work on the Sunday of the week before: none on this Monday (two fast days running across two weeks) */
    const sunFast=out.length>0&&out[out.length-1].slots.some(s=>s.d===6&&s.hard>0);
    /* the level's fast workouts a week are one count for every sport (WEEK_HARD_CAP, domain/week-build.js): what another
       plan already holds this week is taken off what this one may plan */
    const bz=n=>busy[addDays(from,n)]||'', at=d=>({on:bz(d),before:bz(d-1),after:bz(d+1)}), theirs=[0,1,2,3,4,5,6].filter(d=>bz(d)==='hard').length,
      /* two plans that agreed to take turns (o.turns, wkoTurns): fast work only in the plan's own weeks */
      theirWeek=!!(o.turns&&o.rival)&&!wkoTurn(sp,o.date,o.rival,from),
      fastLeft=theirWeek?0:Math.max(0,wkoCapOf(B.level,o.rival)-theirs), raced=bz(ld)==='race'||bz(ld+1)==='race';
    const other=(o.races||[]).filter(r=>r.date>=from&&r.date<=addDays(from,6)&&r.date<o.date)[0], od=other?wdOf(other.date):null, oth=other?seaAs(other,main).prio:'';
    /* a start as a workout stands for the week's longest only when it is long enough to; one on the way always does */
    const instead=!!other&&(oth!=='train'||other.km>=SEA_LONG*(topL||B.long));
    fullRun=light?0:fullRun+1;
    const phase=tap?'taper':w<=nBase?'base':left<nTap+2&&whole>=8?'peak':'build';
    if(back)full*=STP_LIGHT.WEEK;
    gone=off.length?gone+[0,1,2,3,4,5,6].filter(d=>away(addDays(from,d))).length:0;
    /* the days still open: not behind, not the start or the day before it, not beside another start */
    const open=days.filter(d=>{const x=addDays(from,d);return x>=T&&x<addDays(o.date,-1)&&off.indexOf(d)<0&&!mk(x).none}), hasL=!race&&!instead&&!raced&&!mk(addDays(from,ld)).noLong&&open.indexOf(ld)>=0&&!(k===0&&o.lastLong&&(o.lastLong>=from||dayGap(o.lastLong,addDays(from,ld))<STP_DAY.APART));
    const f=tap?STP_TAPER[G.taper][G.taper-1-left]:1;
    let cut=false, W=tap?(topW||full)*f:light?full*(back?1:STP_LIGHT.WEEK):Math.min(P.week,Math.max(full*(1+U.by),full+U[sp])), L=0;
    if(off.length)W*=(days.length-off.length)/days.length;
    const cap=Math.min(lim(addDays(from,ld)),room(ld),uLong), least=STP_DAY.MIN[sp]/2;
    if(hasL){
      L=tap?(topL||B.long)*Math.min(f,STP_LIGHT.LONG):light?Math.max((topL||B.long)*STP_LIGHT.LONG,W/days.length):P.long;
      if(!tap&&!light&&big&&Math.min(L,cap)/v>STP_DAY.SECOND[sp]){L=L*2/3;cut=true}
      L=Math.min(L,cap,days.length>1?W*STP_DAY.SHARE:W,Math.max(0,W-(k?0:o.done||0)));
      const q=stpDn(L,step);L=!tap&&!light&&q<=stpDn(topL||B.long,step)&&L>(topL||B.long)+.05?stpDn(L,.1):q||stpDn(L,.1);if(L<least)L=0;
    }
    /* back-to-back: the long days beside the longest, carved out of the week (domain/ultra.js ULTRA_B2B). Never for a
       beginner, never after a longest with a firm part, in the easy size every second full week; the three days once,
       three weeks before the taper, for an event of three days or more. */
    const b2b=[];
    if(UL&&L>0&&!tap&&!light&&!firm&&B.level!=='new'&&(phase==='build'||phase==='peak'||UL.multi)&&(o.size!=='easy'||w%2===0)){
      const parts=UL.n>=3&&left===nTap+3?[ULTRA_B2B.PART,ULTRA_B2B.THIRD]:[ULTRA_B2B.PART];
      let lo=ld, hi=ld, room2=Math.max(0,ULTRA_B2B.PAIR*W-L);
      parts.forEach(function(f2){
        const c=[hi+1,lo-1].find(d=>d>=0&&d<=6&&open.indexOf(d)>=0); if(c==null)return;
        const km=stpDn(Math.min(L*f2,room2,lim(addDays(from,c)),room(c),uLong),step); if(km<STP_DAY.MIN[sp]*2)return;
        b2b.push([c,km]);room2-=km;if(c>hi)hi=c;else lo=c;
      });
    }
    /* the night: two long ones of the last ten weeks before the taper end after dark */
    if(UL&&UL.night&&!tap&&left-nTap<=ULTRA_NIGHT.WEEKS&&(left-nTap)%4===2)nightDue=true;
    /* the rest over the other days; none longer than PART of the longest */
    const ref=L||topL||B.long, free=open.filter(d=>(d!==ld||!hasL)&&!b2b.some(x=>x[0]===d)), most=Math.min(ref*(race?f:STP_DAY.PART),cap,...free.map(d=>lim(addDays(from,d))),Q.easyMax||Infinity,BK&&race?bkpRaceMax(topE):Infinity);
    let rest=Math.max(0,W-L-stpSum(b2b.map(x=>x[1]))-(k?0:o.done||0)-(other?other.km:0));
    let m=most<least?0:Math.min(free.length,Math.max(Math.ceil(rest/most-1e-6),Math.floor(rest/STP_DAY.MIN[sp])),Math.floor(rest/least));
    if(o.hold&&o.hold.runs)m=Math.min(m,Math.max(1,o.hold.runs-(hasL?1:0)));
    /* days with less time than that: more of them, and no more than they hold */
    const fit=n=>free.map(d=>Math.min(most,stpDn(room(d),step))).sort((a,b)=>b-a).slice(0,n);
    if(Q.tWk||Q.tWe){while(m&&m<free.length&&stpSum(fit(m))<rest)m++;const h=stpSum(fit(m));if(rest>h+step&&!tap&&!light)tight=true;rest=Math.min(rest,h)}
    if(rest>m*most+step&&!tap&&!light&&free.length+(hasL?1:0)>=days.length)tight=true;
    rest=stpDn(Math.min(rest,m*most),step);
    /* hard work: none in the first weeks of a beginner or after pain, none in the week of another start */
    /* six weeks of hills are hills for a beginner too, after two calm ones (domain/start-more.js) */
    const soft=B.level==='new'||o.pain, fromNew=!!o.hold&&o.steady==='hills'&&!o.pain&&!tap&&!light&&phase!=='base', own=!tap&&!light&&!soft&&days.length>=4&&(diff==='hard'||diff==='mid'&&B.level==='adv'&&days.length>=5)?2:1,
      nh0=Math.min(fastLeft,other&&oth!=='train'||off.length||soft&&phase==='base'||m<1?0:o.fast==null?own:Math.min(o.fast,tap||light?1:stmFastMax(o.steady,B.level,o.pain,days))),
      /* a start run as a workout is that week's hard work: one fewer */
      nh1=other&&oth==='train'?Math.max(0,nh0-1):nh0,
      /* a week of back-to-back long days holds one fast workout at most: the long days are its key work (S967) */
      nh=b2b.length?Math.min(1,nh1):nh1;
    const pick=stpPick(free,m,nh,hasL?ld:null,legs,left<2?rd+7*left:null,k===0&&o.lastHard?dayGap(from,o.lastHard)+1:sunFast?0:null,{firm:!!firm,want:Q.fastOn,at:at,ban:d=>!!mk(addDays(from,d)).noHard}), units=Math.round(rest/step), base=m?Math.floor(units/m):0, over=m?units-base*m:0;
    const order=pick.hard.concat(pick.days.filter(d=>pick.hard.indexOf(d)<0)), kms={};
    order.forEach((d,i)=>{kms[d]=stpR(Math.min((base+(i<over?1:0))*step,stpDn(most,step)||base*step,room(d)===Infinity?1/0:stpDn(room(d),step)))});
    if(Q.tWk||Q.tWe)stpFill(kms,order,rest,d=>Math.min(stpDn(most,step),stpDn(room(d),step)),step);
    /* the last days before a start on the way: each run halved, never under the shortest */
    order.forEach(d=>{if(kms[d]>0&&mk(addDays(from,d)).half)kms[d]=Math.min(kms[d],Math.max(STP_DAY.MIN[sp],stpDn(kms[d]*SEA_TAPER.PART,step)))});
    const time=(stpSum(Object.keys(kms).map(d=>kms[d]))+L)/v*60, want=Math.min(STP_HARD.MAX,((BKF[o.steady]||{}).HARD||STP_HARD[diff])*(tap||light?.8:1))*time/Math.max(1,pick.hard.length);
    const calm=soft||tap||light||phase==='base', far=L>0?stpSlot(sp,o.by,v,ld,'long',stpR(L),0):null, end=far&&firm&&!calm?stpFirm(sp,o.by,far,firm):far, spare=want-(end&&end.hard?end.hard/60/Math.max(1,pick.hard.length):0);
    const slots=pick.days.filter(d=>kms[d]>0).map(function(d){
      const hi=pick.hard.indexOf(d);
      if(BK&&hi>=0&&!kinds){const x=bkpSlot(BK,{by:o.by,v:v,d:d,km:kms[d],want:want,all:STP_HARD.MAX*time,phase:phase,light:light,tap:tap,race:race,soft:soft,adult:adult,hi:hi,nh:pick.hard.length,w:w,left:left});if(x){if(stpLeg(d,legs))x.leg=true;return x}}
      const f=hi<0||!kinds?null:stpKindOf(kinds,calm&&!fromNew,soft&&!fromNew,(w*pick.hard.length+hi)), kind=hi<0?'easy':f?STP_KINDS[f]:calm?'tempo':pick.hard.length>1?(hi?'int':'tempo'):w%2?'tempo':'int';
      const s=stpSlot(sp,o.by,v,d,kind,kms[d],Math.min(end&&end.hard?Math.max(STP_HARD.TEMPO[0],spare):want,kms[d]/v*60*STP_HARD.HALF*(kind==='int'?.6:.85),kind==='tempo'?STP_HARD.TEMPO[1]:STP_HARD.INT[1]*3),{f:f==='tempo'||f==='int'?null:f,pace:o.pace,warm:Q.warm,cool:Q.cool,reps:o.steady==='hills'?STM_MODE.hills.REPS+w-1:0});
      if(s.k!=='easy'&&stpLeg(d,legs))s.leg=true;
      return s;
    });
    /* the longest on a leg day or the day after is said like a hard one (check 7 point 4: 23 of 66 people had it, never marked) */
    if(end){if(stpLeg(end.d,legs))end.leg=true;if(nightDue&&nightN<ULTRA_NIGHT.N&&!light){end.night=true;nightN++;nightDue=false}slots.push(end)}
    b2b.forEach(([d,km])=>slots.push(Object.assign(stpSlot(sp,o.by,v,d,'long',km,0),{b2b:true},stpLeg(d,legs)?{leg:true}:{})));
    if(off.length&&!race)stpShort(off,from,Q,T,o,ref,(x,d)=>Math.min(lim(x),room(d)),step).forEach(([d,km])=>slots.push(stpSlot(sp,o.by,v,d,'easy',km,0)));
    slots.sort((a,b)=>a.d-b.d);
    if(BK&&!firm&&!UL&&diff!=='easy')bkpLong(BK,slots,{by:o.by,phase:phase,light:light,tap:tap,soft:soft,adult:adult,w:w,next:slots.some(s=>s.hard&&s.k!=='long'&&stpAfter(ld,s.d))});
    /* the exact share of fast work, once the paces are known */
    for(;;){const mins=stpSum(slots.map(s=>s.min)), hd=slots.filter(s=>s.hard);if(!hd.length||stpSum(hd.map(s=>s.hard))<=STP_HARD.MAX*mins*60)break;const z=hd[hd.length-1];slots[slots.indexOf(z)]=stpSlot(sp,o.by,v,z.d,z.k==='long'?'long':'easy',z.km,0)}
    slots.forEach(s=>log.push({date:addDays(from,s.d),km:s.km}));
    if(other)log.push({date:other.date,km:Math.min(other.km,lim(other.date))});
    out.push(Object.assign({w:w,from:from,phase:phase,light:light,slots:slots},off.length?{away:true}:{}));
    const sum=stpSum(slots.map(s=>s.km))+(k?0:o.done||0)+(other?other.km:0);
    if(!tap&&!light&&!(k===0&&(T>from||o.lastLong)&&!hasL)){if(!other)full=sum;topW=Math.max(topW,sum);topL=Math.max(topL,L);topE=Math.max(topE,...order.map(d=>kms[d]));big=!cut&&L/v>STP_DAY.SECOND[sp]}
  }
  if(sp==='swim')swfWeeks(out,{mode:o.steady||'',goal:o.km,level:B.level,pain:o.pain,kinds:Q.kinds,by:o.by,amt:o.amt,tech:o.tech,sty:o.sty,where:o.where});   // the week's set, drills, kick and pull (domain/swim-free.js)
  const ok=topW>=P.week*STP_NEED.FIT&&topL>=P.long*STP_NEED.FIT;
  return{weeks:out,ok:ok,why:ok?null:tight&&topL>=P.long*STP_NEED.FIT?'days':'time',top:{week:stpR(topW),long:stpR(topL)},peak:P,n:n};
}

/* ---------- three sizes ---------- */
const stpFrom=()=>{const T=today(), m=weekStart(T);return m===T?T:addDays(m,7)};
/* prio: how each is run (domain/season.js); another start marked main inside the plan is run as one on the way */
const stpRaces=(sp,date,not)=>calList().filter(x=>x.kind==='race'&&!x.skip&&x.sport===sp&&x.id!==not&&x.date>=today()&&x.date<date&&x.dist>0).map(x=>({date:x.date,km:x.dist,prio:x.prio==='train'?'train':'second'}));
/* Everything a build needs, from what was asked: {sport, km, date, days, pain, race}. */
function stpAll(q){
  const from=stpFrom(), x=q.race?calGet(q.race):null, u=q.ultra!==undefined?q.ultra:ultraOf(x&&x.kind==='race'?x:{sport:q.sport,km:q.km,date:q.date,hours:q.hours,stages:q.stages||stpStagesQ(q)});
  /* a start of several days is counted towards one longest stage and the days after it (domain/ultra.js) */
  return Object.assign({base:stpBase(q.sport),from:from,gym:stpGym(),by:stpBy(q.sport,today()),races:stpRaces(q.sport,q.date,q.race)},wkoFor(q.sport,from,stpLast(),(stpOn(q.sport)||{}).id),q,{ultra:u},u&&u.multi?{km:ultraGoalKm(u),total:q.km}:{});
}
/* The ultra a plan in force is counted towards, or null (domain/ultra.js). */
const stpUltra=p=>{const x=stpRace(p);return ultraOf(x||{sport:p.sports[0],km:p.goal.km,date:p.to})};
const stpWeeksTo=(from,date)=>Math.round(dayGap(from,weekStart(date))/7)+1;
/* Why a goal is closed whatever the size, or null. */
function stpShut(o){
  if(ageClassNow()!=='adult'&&o.km>STP_MINOR[o.sport]+.3)return{code:ageClassNow()==='unknown'?'age':'minor',km:STP_MINOR[o.sport]};
  const G=stpGoal(o.sport,o.km); if(!G)return{code:'far',km:stpGoals(o.sport).slice(-1)[0][0]};
  if(o.date<=o.from||stpWeeksTo(o.from,o.date)<G.taper+2)return{code:'near',date:addDays(o.from,7*(G.taper+2)-1)};
  if(stpWeeksTo(o.from,o.date)>STP_NEED.MAX)return{code:'early',date:addDays(weekStart(o.date),-7*(STP_NEED.MAX-1))};
  /* an ultra: the weeks it takes, and what the person has already done (domain/ultra.js) */
  const u=o.ultra||null;
  if(u&&stpWeeksTo(o.from,o.date)<ultraWeeks(u))return{code:'near',date:addDays(o.from,7*ultraWeeks(u)-1),ultra:true};
  const ug=u&&ultraGate(o.sport,u,o.base); if(ug)return ug;
  if(o.base.week<G.week||o.base.long<G.long)return{code:'least',week:G.week,long:G.long,hasW:o.base.week,hasL:o.base.long};
  return null;
}
/* A size closed before any week is counted: by age, by level, by a week far under it. */
function stpSizeShut(o,size){
  const B=o.base, G=stpGoal(o.sport,o.km);
  if(size!=='easy'&&ageClassNow()!=='adult')return{code:'young'};
  if(size==='hard'&&B.level==='new')return{code:'level'};
  if(size==='hard'&&B.week<G.hard.week/2)return{code:'half',week:G.hard.week/2,hasW:B.week};
  return null;
}
function stpSize(o,size){
  const B=o.base, r={size:size}, no=stpSizeShut(o,size); if(no)return Object.assign(r,{shut:no});
  const b=stpBuild(Object.assign({},o,{size:size})), ratio=stpR(b.top.week/B.week);
  Object.assign(r,{b:b,ratio:ratio});
  if(!b.ok)r.shut=b.why==='days'?{code:'days',n:o.days.length}:{code:'time',date:null};
  const up=o.pain||B.gap>=BACK.GAP||B.held<STP_SAY.SURE?1:0;
  r.risk=Math.min(2,(ratio<=STP_SAY.LOW?0:ratio<=STP_SAY.HIGH?1:2)+up);
  return r;
}
/* The first date from which a size fits, on the same weekday; null inside the longest plan the app makes. */
function stpWhen(o,size){
  for(let d=addDays(o.date,7);stpWeeksTo(o.from,d)<=STP_NEED.MAX;d=addDays(d,7)){const q=Object.assign({},o,{date:d});if(!stpShut(q)&&!stpSize(q,size).shut)return d}
  return null;
}
/* A shorter start that fits by the same date, the longest of them. */
function stpNearer(o){
  const l=stpGoals(o.sport).map(r=>r[0]).filter(km=>km<o.km-.3).reverse();
  return l.find(km=>{const q=Object.assign({},o,{km:km});return !stpShut(q)&&!stpSize(q,'easy').shut})||null;
}
/* What a new trail plan is run by (domain/start-more.js). */
const stpTrailQ=q=>({sport:q.sport,km:q.km,up:q.up,ground:stmGround(q.ground),up0:stmGround(q.ground)?stmUsualUp(q.sport):null,date:q.date,taper:(stpGoal(q.sport,stfEff(q.km,q.up,q.sport))||{}).taper||1,legs:stpGym().legs,pain:!!q.pain});
function stpSizes(q){
  if(q.up>0&&!q.eff){const S=stpSizes(Object.assign({},q,{km:stfEff(q.km,q.up,q.sport),eff:q.km,steady:bkfSteady(q),own:q.sport==='bike'?q.own:stfTrailOwn(q.own)}));S.list.forEach(r=>{if(r.b)r.b.top=stfTrailTop(r.b,stpTrailQ(q))});return S}
  const o=stpAll(q), stop=stpStop(o.sport)||stpShut(o); if(stop)return{o:o,stop:stop,nearer:stop.code==='ultra'?stop.stone:['least','near','minor','far'].indexOf(stop.code)>=0?stpNearer(o):null,list:[],pick:null};
  const list=STP_SIZES.map(s=>stpSize(o,s)), by=k=>list.find(x=>x.size===k), B=o.base, E=by('easy'), M=by('mid'), H=by('hard');
  list.forEach(r=>{if(r.shut&&r.shut.code==='time')r.shut.date=stpWhen(o,r.size)});
  const calm=o.pain||B.gap>=BACK.GAP||B.held<STP_SAY.SURE, first=H.b?stpKm(H.b.weeks[0]):0;
  let pick=null, why='';
  if(calm){pick=E.shut?null:'easy';why=o.pain?'pain':B.gap>=BACK.GAP?'break':'little'}
  else if(!H.shut&&B.held>=STP_SAY.HELD&&first<=B.week*STP_SAY.FIRST&&H.ratio<=STP_SAY.LOW){pick='hard';why='ready'}
  else if(!M.shut&&M.ratio<=STP_SAY.HIGH){pick='mid';why='fits'}
  else if(!E.shut){pick='easy';why=M.shut?'only':'much'}
  /* a hard cut leaves little to recover with (domain/one-week.js): the size below is the one suggested; none is closed by it */
  const cut=wkoHardCut(), lower=pick&&cut?STP_SIZES.slice(0,STP_SIZES.indexOf(pick)).reverse().find(k=>!by(k).shut):null;
  if(lower){pick=lower;why='cut'}
  return{o:o,stop:null,list:list,pick:pick,why:why,nearer:list.every(r=>r.shut)?stpNearer(o):null};
}

/* ---------- the plan ---------- */
const stpOk=p=>!!(p&&p.goal&&p.goal.km>0&&Array.isArray(p.sports)&&STP_SPORTS.indexOf(p.sports[0])>=0&&STP_SIZES.indexOf(p.size)>=0&&Array.isArray(p.days)&&p.days.length&&calDay(p.to)&&Array.isArray(p.weeks)&&p.weeks.length&&p.base&&(p.base.kmh>0||p.free==='c25k'));
/* The plan in force of a sport; one whose start was this week or before is still shown until the next is made. */
const stpOn=sp=>prepList().filter(p=>prepLive(p)&&stpOk(p)&&p.sports[0]===sp).sort((a,b)=>b.made-a.made)[0]||null;
const stpRace=p=>calGet(String(p.race||'').slice(2));
/* The kilometres a plan is counted towards: a trail start's flat distance of the same effort (domain/start-free.js). */
/* A start of several days: the km of one longest stage and the days after it (goal.tk, domain/ultra.js). */
const stpGk=p=>p.goal.tk>0?p.goal.tk:p.goal.up>0?stfEff(p.goal.km,p.goal.up,p.sports[0]):p.goal.km;
/* The days of a start of several days asked for (q.n), km shared evenly; null for one day. */
const stpStagesQ=q=>q.n>1?Array.from({length:Math.min(7,Math.round(q.n))},(_,i)=>({date:addDays(q.date,i),t:null,dur:q.hours>0?Math.round(q.hours*60/q.n):null,dist:Math.round(q.km/q.n*10)/10})):null;
const stpWeekOf=(p,d)=>{const i=p.weeks.findIndex(w=>d>=w.from&&d<=addDays(w.from,6));return i<0?d<p.weeks[0].from?0:p.weeks.length-1:i};
const stpKeep=B=>({week:{v:B.week,src:B.src},long:{v:B.long,src:B.src},kmh:B.kmh,held:B.held,n:B.n});
/* q: {sport, km, date, days, pain, race, size, sec, name}. race: the calendar entry of the start, or '' for a new one. */
/* q.up: the metres a trail start climbs; q.solo: a start the person runs alone (domain/start-free.js). */
function stpMake(q){
  const up=q.up>0&&q.sport!=='swim'?Math.round(q.up):0, S=stpSizes(Object.assign({},q,{up:up})), r=S.list.find(x=>x.size===q.size); if(!r||r.shut)return null;
  const old=stpOn(q.sport), o=S.o, tq=up?stpTrailQ(Object.assign({},q,{up:up})):null; let x=q.race?calGet(q.race):null;
  if(!x)x=calPut(Object.assign({date:q.date,sport:q.sport,kind:'race',dist:q.km,name:q.name||''},q.hours>0?{dur:Math.round(q.hours*60)}:{},q.n>1?{stages:stpStagesQ(q)}:{})); if(!x)return null;
  if(old)prepStop(old.id);
  return prepMake(Object.assign({goal:Object.assign({km:q.km,sec:q.sec||null,name:x.name||''},up?{up:up}:{},o.total?{tk:o.km}:{}),race:'c:'+x.id,sports:[q.sport],level:o.base.level,from:o.from,to:q.date,by:{[q.sport]:o.by},base:stpKeep(o.base),gym:o.gym,
    size:q.size,days:q.days.slice().sort((a,b)=>a-b),pain:!!q.pain,rules:1,weeks:up?stmTrailOf(r.b.weeks,tq):r.b.weeks},up&&q.sport==='run'?{own:stfTrailOwn(null)}:{},tq&&tq.ground?{ground:tq.ground,up0:tq.up0}:{},q.solo?{free:'solo'}:{},q.longOn!=null&&q.days.indexOf(q.longOn)>=0?{longOn:q.longOn}:{},q.fast!=null?{fast:q.fast}:{}));
}

/* ---------- on the way ---------- */
/* The last full week of the plan that was held, in km; 0 for none. The mean of the last four weeks is lower than what a
   growing plan has reached, and the lighter week pulls it down further: counted from it, a plan done to the letter came
   out smaller (Ivan's yes, 27 Dec). A lighter week and one of the taper are looked past, and so is one week left out, which
   puts the plan a step back; after a second one the mean stands. Kilometres over the plan add nothing. */
function stpHeld(p,mon){
  let miss=0;
  const l=p.weeks.filter(w=>addDays(w.from,6)<mon).slice(-(STP_TAPER[3].length+1)).reverse();
  for(const w of l){
    const plan=stpKm(w), done=stpDone(p.sports[0],w.from,addDays(w.from,6));
    if(done<plan*STP_TURN.DONE){if(++miss>1)return 0}
    else if(plan>0&&!w.light&&w.phase!=='taper')return stmGround(p.ground)?stpR(Math.min(done,plan)*stmEffWk(w)/plan):Math.min(done,plan);
  }
  return 0;
}
/* The coming weeks counted again from what was done: the days ahead of this week, and every week after. What is behind
   stays as it was planned. change: {date, days, size, longOn, fast}. null when there is nothing to count from or no way to the date. */
/* What another sport holds, as it would be once another plan is counted again: its long and hard days as they stand
   (`was`) taken out and those of its new weeks (`will`) put in. The look ahead of an offer for two plans (wkoTurns). */
function stpBusySwap(busy,x){
  if(!x||!x.was)return busy;
  const o=Object.assign({},busy), rank={hard:1,long:2,race:3};
  x.was.forEach(y=>{if(o[y.date]===y.k)delete o[y.date]});
  x.will.forEach(y=>{if(rank[y.k]>(rank[o[y.date]]||0))o[y.date]=y.k});
  return o;
}
/* Full weeks in a row right before week i of the plan: not lighter, not of the taper. A recount in the plan's lighter
   week, lined up with another plan's lighter weeks, made six full weeks in a row (check 1 on the "yes" path, 28 Dec). */
function stpFullRun(p,i){let n=0;for(let k=i-1;k>=0;k--){const w=p.weeks[k];if(!w||w.light||w.phase==='taper')break;n++}return n}
function stpAgain(p,change,x){
  if(stfIs(p,'c25k'))return null;
  const c=Object.assign({date:p.to,days:p.days,size:p.size,longOn:p.longOn==null?null:p.longOn,fast:p.fast==null?null:p.fast,turns:p.turns===true,amt:p.amt,ground:p.ground,tech:p.tech,sty:p.sty,where:p.where},change,{own:Object.assign({},p.own,(change||{}).own)}), sp=p.sports[0], T=today(), mon=weekStart(T), begun=T>=p.from; if(c.date<=T)return null;
  /* running regularly is counted towards its far date and keeps its own last day */
  const base=stfIs(p,'base'); if(base)c.date=p.far&&p.far>T?p.far:addDays(stpFrom(),7*STF_BASE.FAR-1);
  const from=begun?mon:p.from, ref=begun?addDays(mon,-1):T, B=stpBase(sp,ref), G=stpGoal(sp,stpGk(p));
  /* what the plan grows from; how big it gets stays what its own start said */
  const peak={week:p.base.week.v,long:B.long};
  /* the plan's last full week that was held is what the next one grows from (S401: over the last full one). The mean
     of four weeks stands only where no week of the plan was held: it can be above that week too, where the weeks before
     the plan were bigger than the plan's own, and the next week then came out 13-18 % over the one just done (check 1
     with Recount pressed, 28 Dec). */
  if(begun){const held=stpHeld(p,mon);if(held>0)B.week=held}
  /* a trail is counted in flat kilometres of the same effort, so what was run on it is read the same way */
  if(stmGround(p.ground))B.acts=stpActs(sp,addDays(ref,1-STP_LONG.DAYS),ref).map(a=>({date:a.date,km:stmFlat(p,a)}));
  /* this week's own workouts count for the longest too */
  B.acts=B.acts.concat(begun?stpActs(sp,mon,T).map(a=>({date:a.date,km:stmFlat(p,a)})):[]);
  if(!G||!(B.week>0)||!B.acts.length||!(B.kmh>0))return null;
  const i=begun?stpWeekOf(p,T):0, by=stpBy(sp,T,c.own.aim), race=String(p.race||'').slice(2), done=begun?stpR(stpSum(stpActs(sp,mon,T).map(a=>stmFlat(p,a)))):0;
  const day=begun?(stpActs(sp,T,T).length?addDays(T,1):T):from, last=f=>[].concat(...p.weeks.map(w=>(w.slots||[]).filter(f).map(s=>addDays(w.from,s.d)))).filter(d=>d<day).pop()||'';
  const o={sport:sp,km:stpGk(p),ultra:stpUltra(p),raceId:String(p.race||'').slice(2),date:c.date,size:c.size,days:c.days,longOn:c.longOn,fast:c.fast,lastLong:last(s=>s.k==='long'),lastHard:last(s=>s.k==='tempo'||s.k==='int'||s.hard>0),own:c.own,pace:stpPacePc(sp,by,(change||{}).goal||p.goal),base:B,peak:peak,held:p.weeks.slice(0,i).filter(w=>stpDone(sp,w.from,addDays(w.from,6))>=stpKm(w)*STP_TURN.DONE),from:from,first:p.weeks[i].w,fullRun:stpFullRun(p,i),gym:stpGym(),busy:stpBusySwap(wkoBusy(sp,addDays(from,-1),c.date),x),calm:wkoCalm(p.id),rival:wkoRival(sp,p.id),turns:c.turns,by:by,pain:p.pain,today:day,done:done,races:stpRaces(sp,c.date,race).concat((c.own.add||[]).filter(x=>x.date>=T&&x.date<c.date)).sort((x,y)=>x.date<y.date?-1:1)};
  const mode=stmMode(p); if(mode){o.hold=stmHold(p.hold,mode,c.amt,c.days.length,sp);o.steady=mode;if(swfIs(mode))Object.assign(o,{amt:c.amt,tech:c.tech,sty:c.sty,where:c.where})}
  else if(sp==='bike'&&p.goal.up>0)o.steady=bkfSteady({sport:sp,up:p.goal.up,ground:c.ground});
  const b=stpBuild(o), now=p.weeks[i], past=begun?(now.slots||[]).filter(s=>addDays(now.from,s.d)<o.today):[];
  if(p.goal.up>0)b.weeks=stmTrailOf(b.weeks,stmTrailQ(p,c.date,c.ground));
  /* a leg of a triathlon keeps its run off the bike (domain/multi-prep.js) */
  if(p.multi)b.weeks=mspAgain(p,b.weeks);
  if(base){b.weeks=b.weeks.slice(0,Math.max(1,p.weeks.length-i));b.ok=true;c.date=p.to}
  /* a day behind keeps its number: where days were changed about, a coming one may have the same */
  const nums=past.map(s=>s.s);b.weeks[0].slots.forEach(s=>{while(nums.indexOf(s.s)>=0)s.s+=7});
  if(past.length)b.weeks[0]=Object.assign({},b.weeks[0],{slots:past.concat(b.weeks[0].slots).sort((x,y)=>x.d-y.d)});
  return{b:b,patch:Object.assign({to:c.date,days:c.days,size:c.size,longOn:c.longOn,fast:c.fast,turns:c.turns,own:c.own},stmHasAmt(mode)?{amt:stmAmtOf(mode,c.amt)}:{},swfKeep(Object.assign({},c,{mode:mode})),stmGround(c.ground)?{ground:c.ground,up0:p.up0==null?stmUsualUp(sp):p.up0}:{},{by:{[sp]:by},gym:o.gym,weeks:p.weeks.slice(0,i).concat(b.weeks)})};
}
/* The race's pace in percent of the threshold, or null: no goal time, no threshold pace, or a pace that is no fast work. */
function stpPacePc(sp,by,goal){
  if(sp!=='run'||by!=='pace'||!(goal&&goal.sec>0))return null;
  const c=Math.round(goal.km*1000/goal.sec/thrAt('pace','run',today())*100);
  return c>=STP_KIND.PACE.LO&&c<=STP_KIND.PACE.HI?c:null;
}
/* [{size, shut, a}]: every size for the plan in force with the other changes asked for, `a` as stpAgain gives it. The size
   it already has is never closed. */
function stpTune(p,change){
  const sp=p.sports[0], B=stpBase(sp);
  return STP_SIZES.map(size=>{
    const shut=size===p.size?null:stpSizeShut({sport:sp,km:stpGk(p),base:B},size), a=shut?null:stpAgain(p,Object.assign({},change,{size:size}));
    return{size:size,shut:shut||(a?null:{code:'few'}),a:a};
  });
}
/* The last day a start can stand on for a plan counted from this week. */
const stpLast=()=>addDays(weekStart(today()),7*STP_NEED.MAX-1);
/* The nearest longest workout ahead is over the limit for what was really done: {km, max} or null. */
function stpOver(p){
  const T=today(), sp=p.sports[0], all=[].concat(...p.weeks.map(w=>stpWeek(p,w).filter(r=>!r.x||!r.x.skip).map(r=>({date:r.date,km:r.slot.km,k:r.slot.k})))).filter(s=>s.date>=T).sort((a,b)=>a.date<b.date?-1:1), x=all.find(s=>s.k==='long'); if(!x)return null;
  if(stpActs(sp,x.date,x.date).length)return null;
  const max=STP_LONG.UP*Math.max(0,...stpActs(sp,addDays(x.date,-STP_LONG.DAYS),T).map(a=>a.km),...all.filter(s=>s.date<x.date).map(s=>s.km));
  return x.km>max+.05?{km:x.km,max:stpDn(max,.1),date:x.date}:null;
}
/* {k, …} — what is to be said about a plan in force, the first that holds:
     body   a marked place, pregnancy or illness: the plan waits
     tired  today is hard and the body says otherwise     missed  a workout of this week was not done
            (both domain/start-adapt.js; the first comes before a marked place, as a way to act on it)
     gone   the start is not on the calendar any more     moved  it stands on another day {date}
     over   the next longest one is over the limit for what was done {km, max}
     less   the last finished week was under STP_TURN.DONE of its plan {w, done, plan}
     more   a week was done well over its plan (domain/start-adapt.js)
     clash  a long or hard one stands on the day of another sport's     total  the week's Load in all sports is far over the usual
     cut    a hard cut and a plan bigger than the calm one (all three domain/one-week.js) */
/* When the weeks were last decided on; moving one day of them is not that. */
const stpDecided=p=>p.since||p.v;
/* {k:'less', w, done, plan, away: days} after a break of STP_TURN.ILL days or more inside a plan in force, or null. */
function stpAway(p){
  const T=today(), sp=p.sports[0], n=STP_TURN.ILL; if(addDays(p.from,n)>T||stfIs(p,'c25k'))return null;
  if(stpActs(sp,addDays(T,-n),T).length||iso(new Date(stpDecided(p)))>=addDays(T,-n+1))return null;
  const last=stpActs(sp,addDays(T,-90),T).map(a=>a.date).sort().pop(), i=stpWeekOf(p,addDays(T,-7)), w=p.weeks[i]; if(!w)return null;
  return{k:'less',w:w.w,done:stpDone(sp,w.from,addDays(w.from,6)),plan:stpKm(w),away:last?dayGap(last,T):null};
}
/* {k:'race', id, date, km, prio}: the first start of the sport inside the plan's weeks, not the plan's own, written after the
   weeks were last decided on; null when there is none. Asked until the weeks are counted again or left as they are. */
function stpNewRace(p){
  const T=today(), sp=p.sports[0], own=String(p.race||'').slice(2), dec=stpDecided(p);
  const x=calList().filter(x=>x.kind==='race'&&x.sport===sp&&x.id!==own&&x.date>T&&x.date<p.to&&x.dist>0&&x.at>dec).sort((a,b)=>a.date<b.date?-1:1)[0];
  return x?{k:'race',id:x.id,date:x.date,km:x.dist,prio:x.skip?'gone':x.prio==='train'?'train':'second'}:null;
}
function stpAsk(p){
  const T=today(), sp=p.sports[0]; if(p.to<T)return null;
  const b=stpBody(sp); if(b)return b.code==='mark'&&!stfIs(p,'c25k')&&staTired(p)||{k:'body',stop:b};
  if(stpLed(p))return null;
  /* from nothing the plan asks for minutes, and a plan with no start has no start to lose */
  if(stfIs(p,'c25k'))return null;
  const x=stpRace(p);
  if(stfRaced(p)){
    if(!x||x.skip||x.kind!=='race')return{k:'gone'};
    if(x.date!==p.to)return{k:'moved',date:x.date};
  }
  /* a start of the sport put inside the weeks, or changed, after they were counted (domain/season.js) */
  const nr=stpNewRace(p); if(nr)return nr;
  if(T<p.from)return null;
  /* seven or more days without a workout of this sport: nothing is caught up, the plan is only counted again from
     what is left (preparation-levels.md 5). Asked once per break. */
  const gone=stpAway(p);
  const day=staTired(p)||(gone?null:staMissed(p)); if(day)return day;
  const over=stpOver(p); if(over)return Object.assign({k:'over'},over);
  if(gone)return gone;
  /* the week as a whole (domain/one-week.js): another sport's long or hard one on the same day, the Load of all sports */
  const wk=wkoAsk(p,['gym','clash','total']); if(wk)return wk;
  const i=stpWeekOf(p,T)-1, w=p.weeks[i], decided=iso(new Date(stpDecided(p))), plan=w?stpKm(w):0, done=w?stpDone(sp,w.from,addDays(w.from,6)):0;
  if(w&&addDays(w.from,6)>=decided&&plan>0&&done<plan*STP_TURN.DONE)return{k:'less',w:w.w,done:done,plan:plan};
  return wkoAsk(p,['cut','pull','turns'])||staMore(p);
}

/* "As it is": last week's difference is not asked about again. */
const stpLeave=p=>prepRebuild(p.id,{});
/* The start back in the calendar on the plan's date, after it was taken off. */
function stpBack(p){
  const x=calPut({date:p.to,sport:p.sports[0],kind:'race',dist:p.goal.km,name:p.goal.name||''});
  return x?prepRebuild(p.id,{race:'c:'+x.id}):null;
}

/* ---------- what is shown ---------- */
/* The workouts of a week: the entries of the calendar where they are written, with what the person moved or left out, and
   the plan's own rows further on. [{date, slot, x}], by date. */
function stpWeek(p,w){
  const own=prepEntries(p).filter(x=>x.prep.w===w.w), by={}; own.forEach(x=>{by[x.prep.s]=x});
  return(w.slots||[]).map(s=>{const x=by[s.s], live=x&&!x.off;return x&&!live?null:{date:live?x.date:addDays(w.from,s.d),slot:s,x:live?x:null}}).filter(Boolean).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}
/* The runs of the same week an entry can change days with: [{x, clash}], none of them done, behind or the start itself.
   clash: hard work would then stand the day before other hard work or the longest one, which no plan is made with. */
function stpSwaps(p,x){
  const T=today(), ahead=y=>y.date>=T&&!y.off&&!y.skip&&['today','planned'].indexOf(calStatus(y))>=0, all=prepEntries(p).filter(ahead), hard=y=>y.kind==='tempo'||y.kind==='int'; if(!x.prep||!ahead(x))return[];
  const ws=weekStart(x.date), busy=wkoBusy(p.sports[0],ws,addDays(ws,6));
  return all.filter(y=>y.prep.w===x.prep.w&&y.id!==x.id&&y.date!==x.date).sort(calOrder).map(y=>{
    const at=z=>z.id===x.id?y.date:z.id===y.id?x.date:z.date;
    /* what the swap meets in another sport: its long or hard one, or its start, on the new day of a long or hard one */
    /* …or the day beside one (near): the same rule the plan is laid by */
    const key=m=>hard(m)||m.kind==='long', on=[x,y].map(m=>key(m)&&busy[at(m)]?{date:at(m),kind:busy[at(m)],x:m}:null).filter(Boolean)[0]||null;
    const near=on?null:[x,y].map(m=>{if(!key(m))return null;const d=[addDays(at(m),-1),addDays(at(m),1)].find(d=>busy[d]==='hard'||busy[d]==='long');return d?{date:d,kind:busy[d],x:m,near:true}:null}).filter(Boolean)[0]||null, meets=on||near;
    return{x:y,meets:meets,clash:[x,y].some(m=>all.some(z=>z.id!==m.id&&(hard(m)&&(hard(z)||z.kind==='long')&&dayGap(at(m),at(z))===1||hard(z)&&(hard(m)||m.kind==='long')&&dayGap(at(z),at(m))===1)))};
  });
}
/* Two entries on each other's days, in one write. Returns what calUndo needs. */
function stpSwap(a,b){
  const x=calGet(a), y=calGet(b); if(!x||!y||x.date===y.date||x.date<today()||y.date<today())return[];
  const w=calWrite([Object.assign({},x,{date:y.date}),Object.assign({},y,{date:x.date})]);
  return[x,y].map((o,i)=>({date:o.date,skip:o.skip,id:o.id,at:w[i].at}));
}
/* Seconds of easy, tempo and fast work in a list of weeks. */
function stpSplit(weeks){
  const r={easy:0,tempo:0,int:0};
  weeks.forEach(w=>(w.slots||[]).forEach(s=>{const h=s.hard||0;r.easy+=s.min*60-h;if(h)r[s.k==='int'?'int':'tempo']+=h}));
  return r;
}
/* Seconds over a distance, by Riegel, from the best of the person's own runs of the last weeks; null past a half marathon,
   where the formula is known to be too fast, and with no run of at least a quarter of it. */
function stpNow(km){
  if(!(km>0)||km>STP_RIEGEL.TOP)return null;
  const T=today(), l=stpActs('run',addDays(T,1-STP_RIEGEL.DAYS),T).filter(a=>a.km>=km*STP_RIEGEL.PART&&a.rec.type!=='treadmill'&&flatRun(a.rec)).map(a=>({sec:a.min*60*Math.pow(km/a.km,STP_RIEGEL.EXP),km:a.km,date:a.date}));
  return l.length?l.reduce((a,b)=>b.sec<a.sec?b:a):null;
}
