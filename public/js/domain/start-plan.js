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
     stpNow(km)              what the person's own runs say about a distance today

   A person's own thresholds aim the workouts; without them a workout is told by feel. Layer rule: domain/ never touches the DOM. */

/* The longest workout: at most a tenth over the longest of the 30 days before it. Hard. @source S400 */
const STP_LONG={UP:1.1,DAYS:30};
/* The week over the last full one, by size: a share, or so many kilometres when that is more. @source S401 */
const STP_UP={easy:{by:.05,run:1.5,bike:4},mid:{by:.07,run:2,bike:6},hard:{by:.10,run:3,bike:9}};
/* Every fourth week is lighter. @source S402 */
const STP_LIGHT={EACH:4,WEEK:.75,LONG:.6};
/* The weeks before the start, the last one last: shares of the biggest week. @source S403 */
const STP_TAPER={1:[.5],2:[.6,.4],3:[.75,.55,.4]};
/* Goals: [km of the start, weeks of taper, least week, least longest, then for each size: week, longest], in km.
   @source S404 */
const STP_RUN=[[5,1,6,3,16,7,26,10,40,12],[10,1,8,4,22,10,35,14,50,16],[21.1,2,14,7,30,16,42,19,60,21],[42.2,3,22,10,50,28,62,30,80,32]];
/* @source S405 */
const STP_BIKE=[[50,1,25,15,75,40,110,45,150,55],[100,1,50,30,130,75,180,85,240,100],[160,2,90,50,180,115,240,130,320,150],[200,2,110,65,210,140,280,155,370,170]];
/* The level from twelve weeks: running by km a week, cycling by hours. @source S406 */
const STP_LEVEL={run:[15,40],bike:[3,7],REG:10,DAYS:84};
/* Hard minutes of a week: never over MAX of its time; what each size aims at. @source S407 */
const STP_HARD={MAX:.2,easy:.10,mid:.13,hard:.16,HALF:.5,TEMPO:[8,40],INT:[3,8]};
/* Targets, percent of the person's own threshold. @source S408 */
const STP_AIM={pace:{easy:[74,84],long:[72,82],tempo:[94,99],int:[103,108],rest:[60,70]},watt:{easy:[56,70],long:[56,70],tempo:[88,95],int:[106,115],rest:[45,55]},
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
const STP_MINOR={run:10,bike:50};
/* An ordinary workout beside the longest, the shortest worth planning (km), when the longest comes every second week
   (hours), and the days from one longest to the next when its weekday is changed. @source S414 */
const STP_DAY={PART:.8,SHARE:.65,MIN:{run:3,bike:12},STEP:{run:.5,bike:1},SECOND:{run:2.5,bike:6},APART:5};

const STP_SPORTS=['run','bike'], STP_SIZES=['easy','mid','hard'], stpGoals=sp=>(sp==='bike'?STP_BIKE:STP_RUN);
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
  const min=stpSum(all.map(a=>a.min)), v=min?km(all)/min*60:0, two=weeks.filter(w=>w.length>1).length, size=sp==='run'?a12:v?a12/v:0, B=STP_LEVEL[sp];
  return{week:stpR(Math.min(a4,a12*STP_NEED.OVER)),long:far?far.km:0,longDate:far?far.date:'',kmh:stpR(v),n:all.length,held:weeks.filter(w=>w.length).length,
    gap:all.length?dayGap(all[all.length-1].date,ref):null,level:old<STP_LEVEL.DAYS||size<B[0]?'new':size>B[1]&&two>=STP_LEVEL.REG?'adv':'mid',
    src:[...new Set(all.map(a=>a.src))].sort(),acts:last.map(a=>({date:a.date,km:a.km}))};
}

/* ---------- what stops a plan ---------- */
const stpPregnant=()=>{const P=typeof PRIV==='object'&&PRIV;return !!(P&&Array.isArray(P.periods)&&P.periods.length&&(P.preg||{})[P.periods.slice().sort().pop()]===true)};
function stpIll(){
  const e=((ST.profile||{}).events||[]).filter(x=>x&&x.kind==='ill'&&calDay(x.date)&&x.date<=today()&&dayGap(x.date,today())<STP_TURN.ILL).map(x=>x.date).sort().pop();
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
function stpLongDay(days,legs){
  const l=[6,5].filter(d=>days.indexOf(d)>=0);
  return l.length?l.find(d=>!stpLeg(d,legs))||l[0]:days[days.length-1];
}
/* How many hard workouts a week may be asked for: two share the fast minutes one would have, and never without four days
   and a level for it. The limits of STP_HARD hold whatever is asked. */
const stpFastMax=(level,pain,days)=>level==='new'||pain||days.length<4?1:2;
/* {days, hard}: `n` ordinary days of `free` beside the longest on `ld`, `h` of them hard. Never hard: the day before the
   longest, two days running, the last two days before a start, `no` (the day after hard work already done). On a leg day or the day after only when no other day is
   left. */
function stpPick(free,n,h,ld,legs,race,no){
  let best=null;
  const ok=d=>d!==no&&(ld==null||!stpAfter(d,ld))&&!(race!=null&&race-d<3), cost=d=>(stpLeg(d,legs)?20:0)+(ld!=null&&stpAfter(ld,d)?6:0);
  for(let m=0;m<1<<free.length;m++){
    const set=free.filter((_,i)=>m>>i&1); if(set.length!==n)continue;
    const all=(ld==null?set:set.concat(ld)).sort((a,b)=>a-b), gap=all.length>1?stpSum(all.map((d,i)=>{const g=((all[(i+1)%all.length]-d+7)%7)||7;return g*g}))/7:0, can=set.filter(ok);
    const hs=h<1?[[]]:[[]].concat(can.map(d=>[d]),h>1?[].concat(...can.map(a=>can.filter(b=>b>a&&b-a>1&&a+7-b>1).map(b=>[a,b]))):[]);
    hs.forEach(q=>{const c=gap+stpSum(q.map(cost))+(h-q.length)*100;if(!best||c<best.c-1e-9)best={c:c,days:set,hard:q}});
  }
  return best||{days:[],hard:[]};
}

/* ---------- one workout ---------- */
const stpBy=(sp,date)=>sp==='run'&&thrAt('pace','run',date)>0?'pace':sp==='bike'&&thrAt('power','bike',date)>0?'watt':thrAt('hr',sp,date)>0?'pulse':'min';
/* The speed an easy kilometre is counted at, km/h: by the person's threshold pace, else their usual speed. */
const stpEasy=(by,B)=>by==='pace'?thrAt('pace','run',today())*3.6*(STP_AIM.pace.easy[0]+STP_AIM.pace.easy[1])/200:B.kmh;
/* A slot of the plan's row (domain/prep.js) with `hard`, its seconds of fast work. min: how much of that is wanted. */
function stpSlot(sp,by,v,d,k,km,min){
  const A=STP_AIM[by]||{}, g=x=>A[x]||[], all=Math.round(km/v*60), s={s:d,d:d,sp:sp,k:k,min:all,km:km,zone:null,st:null,hard:0};
  if(k==='easy'||k==='long'){
    if(by==='min')s.zone=2;
    else{const a=g(k), m=(a[0]+a[1])/200;if(by==='pace')s.min=Math.round(km/(thrAt('pace','run',today())*3.6*m)*60);s.st=[by==='pace'?['work',Math.round(km*1000),a[0],a[1],'m']:['work',all*60,a[0],a[1]]]}
    return s;
  }
  /* the fast part: one piece or several with an easy break; never over half of the workout, breaks counted */
  const int=k==='int', n=int?Math.min(STP_HARD.INT[1],Math.floor(min/3)):min<=20?1:Math.ceil(min/15), one=int?3:Math.floor(min/n), brk=n>1?int?2:3:0;
  if(int&&n<STP_HARD.INT[0])return stpSlot(sp,by,v,d,'tempo',km,min);
  if(one*n<(int?0:STP_HARD.TEMPO[0]))return stpSlot(sp,by,v,d,'easy',km,0);
  const W=g(k), R=g('rest'), E=g('easy');
  if(by==='pace'){
    const thr=thrAt('pace','run',today()), sp1=a=>thr*(a[0]+a[1])/200, m=Math.floor(sp1(W)*one*60/100)*100, r=sp1(R)*brk*60, left=km*1000-m*n-r*n, warm=Math.round(left*.6/100)*100, cool=Math.round(left-warm);
    const work=['work',m,W[0],W[1],'m'];
    s.st=[['warm',warm,E[0],E[1],'m'],n>1?[n,[work,['rest',brk*60,R[0],R[1]]]]:work,['cool',cool,E[0],E[1],'m']];
    s.hard=Math.round(m*n/sp1(W));s.min=Math.round((s.hard+brk*60*n+left/sp1(E))/60);
  }else{
    const left=all-(one+brk)*n, warm=Math.round(left*.6), t=(q,m,a)=>a.length?[q,m*60,a[0],a[1]]:[q,m*60], work=t('work',one,W);
    s.st=[t('warm',warm,E),n>1?[n,[work,t('rest',brk,R)]]:work,t('cool',left-warm,E)];s.hard=one*n*60;
  }
  return s;
}

/* ---------- the weeks ---------- */
/* o: {sport, km, date, size, days, base, from: the first Monday, gym:{legs}, by, first: number of the first week, today: days
   before it are behind (a recount), done: km already in this week, races:[{date, km}] other starts on the way,
   peak: {week, long} the biggest week is worked out from, when it is not the base,
   longOn: the weekday asked for the longest, fast: how many hard workouts a week, both null for the plan's own choice,
   lastLong, lastHard: the days of the longest and of the hard one before the days counted here}
   -> {weeks, ok, why:'time'|'days'|null, top:{week, long}, peak} */
function stpBuild(o){
  const sp=o.sport, B=o.base, G=stpGoal(sp,o.km), P=stpPeak(sp,G,o.size,o.peak||B), U=STP_UP[o.size], step=STP_DAY.STEP[sp], v=stpEasy(o.by,B), legs=(o.gym||{}).legs||[], days=o.days.slice().sort((a,b)=>a-b);
  const n=Math.round(dayGap(o.from,weekStart(o.date))/7)+1, first=o.first||1, whole=first-1+n, ld=days.indexOf(o.longOn)>=0?o.longOn:stpLongDay(days,legs), rd=wdOf(o.date), T=o.today||o.from;
  const log=B.acts.slice(), nTap=Math.min(G.taper,n), nBase=clamp(Math.floor(whole/4),1,STP_LIGHT.EACH), out=[];
  /* nothing done or planned in the thirty days before: the shortest one */
  const lim=d=>STP_LONG.UP*Math.max(0,...log.filter(a=>a.date<d&&dayGap(a.date,d)<=STP_LONG.DAYS).map(a=>a.km))||STP_DAY.MIN[sp];
  let full=B.week, topL=0, topW=0, big=false, tight=false;
  for(let k=0;k<n;k++){
    const w=first+k, from=addDays(o.from,7*k), left=n-1-k, race=left===0, tap=left<nTap, light=!tap&&w%STP_LIGHT.EACH===0;
    const other=(o.races||[]).filter(r=>r.date>=from&&r.date<=addDays(from,6)&&r.date<o.date)[0], od=other?wdOf(other.date):null;
    const phase=tap?'taper':w<=nBase?'base':left<nTap+2&&whole>=8?'peak':'build';
    /* the days still open: not behind, not the start or the day before it, not beside another start */
    const open=days.filter(d=>{const x=addDays(from,d);return x>=T&&x<addDays(o.date,-1)&&!(o.races||[]).some(r=>Math.abs(dayGap(x,r.date))<2)}), hasL=!race&&!other&&open.indexOf(ld)>=0&&!(k===0&&o.lastLong&&(o.lastLong>=from||dayGap(o.lastLong,addDays(from,ld))<STP_DAY.APART));
    const f=tap?STP_TAPER[G.taper][G.taper-1-left]:1;
    let W=tap?(topW||full)*f:light?full*STP_LIGHT.WEEK:Math.min(P.week,Math.max(full*(1+U.by),full+U[sp])), L=0;
    const cap=lim(addDays(from,ld)), least=STP_DAY.MIN[sp]/2;
    if(hasL){
      L=tap?(topL||B.long)*Math.min(f,STP_LIGHT.LONG):light?Math.max((topL||B.long)*STP_LIGHT.LONG,W/days.length):P.long;
      if(!tap&&!light&&big&&Math.min(L,cap)/v>STP_DAY.SECOND[sp])L=L*2/3;
      L=Math.min(L,cap,days.length>1?W*STP_DAY.SHARE:W,Math.max(0,W-(k?0:o.done||0)));
      const q=stpDn(L,step);L=!tap&&!light&&q<=stpDn(topL||B.long,step)&&L>(topL||B.long)+.05?stpDn(L,.1):q||stpDn(L,.1);if(L<least)L=0;
    }
    /* the rest over the other days; none longer than PART of the longest */
    const ref=L||topL||B.long, free=open.filter(d=>d!==ld||!hasL), most=Math.min(ref*(race?f:STP_DAY.PART),cap,...free.map(d=>lim(addDays(from,d))));
    let rest=Math.max(0,W-L-(k?0:o.done||0)-(other?other.km:0));
    const m=most<least?0:Math.min(free.length,Math.max(Math.ceil(rest/most-1e-6),Math.floor(rest/STP_DAY.MIN[sp])),Math.floor(rest/least));
    if(rest>m*most+step&&!tap&&!light&&free.length+(hasL?1:0)>=days.length)tight=true;
    rest=stpDn(Math.min(rest,m*most),step);
    /* hard work: none in the first weeks of a beginner or after pain, none in the week of another start */
    const soft=B.level==='new'||o.pain, own=!tap&&!light&&!soft&&days.length>=4&&(o.size==='hard'||o.size==='mid'&&B.level==='adv'&&days.length>=5)?2:1,
      nh=other||soft&&phase==='base'||m<1?0:o.fast==null?own:Math.min(o.fast,tap||light?1:stpFastMax(B.level,o.pain,days));
    const pick=stpPick(free,m,nh,hasL?ld:null,legs,left<2?rd+7*left:null,k===0&&o.lastHard?dayGap(from,o.lastHard)+1:null), units=Math.round(rest/step), base=m?Math.floor(units/m):0, over=m?units-base*m:0;
    const order=pick.hard.concat(pick.days.filter(d=>pick.hard.indexOf(d)<0)), kms={};
    order.forEach((d,i)=>{kms[d]=stpR(Math.min((base+(i<over?1:0))*step,stpDn(most,step)||base*step))});
    const time=(stpSum(Object.keys(kms).map(d=>kms[d]))+L)/v*60, want=Math.min(STP_HARD.MAX,STP_HARD[o.size]*(tap||light?.8:1))*time/Math.max(1,pick.hard.length);
    const slots=pick.days.filter(d=>kms[d]>0).map(function(d){
      const hi=pick.hard.indexOf(d), kind=hi<0?'easy':soft||tap||light||phase==='base'?'tempo':pick.hard.length>1?(hi?'int':'tempo'):w%2?'tempo':'int';
      const s=stpSlot(sp,o.by,v,d,kind,kms[d],Math.min(want,kms[d]/v*60*STP_HARD.HALF*(kind==='int'?.6:.85),kind==='tempo'?STP_HARD.TEMPO[1]:STP_HARD.INT[1]*3));
      if(s.k!=='easy'&&stpLeg(d,legs))s.leg=true;
      return s;
    });
    if(L>0)slots.push(stpSlot(sp,o.by,v,ld,'long',stpR(L),0));
    slots.sort((a,b)=>a.d-b.d);
    /* the exact share of fast work, once the paces are known */
    for(;;){const mins=stpSum(slots.map(s=>s.min)), hd=slots.filter(s=>s.hard);if(!hd.length||stpSum(hd.map(s=>s.hard))<=STP_HARD.MAX*mins*60)break;const z=hd[hd.length-1];slots[slots.indexOf(z)]=stpSlot(sp,o.by,v,z.d,'easy',z.km,0)}
    slots.forEach(s=>log.push({date:addDays(from,s.d),km:s.km}));
    if(other)log.push({date:other.date,km:Math.min(other.km,lim(other.date))});
    out.push({w:w,from:from,phase:phase,light:light,slots:slots});
    const sum=stpSum(slots.map(s=>s.km))+(k?0:o.done||0)+(other?other.km:0);
    if(!tap&&!light&&!(k===0&&(T>from||o.lastLong)&&!hasL)){if(!other)full=sum;topW=Math.max(topW,sum);topL=Math.max(topL,L);big=L/v>STP_DAY.SECOND[sp]}
  }
  const ok=topW>=P.week*STP_NEED.FIT&&topL>=P.long*STP_NEED.FIT;
  return{weeks:out,ok:ok,why:ok?null:tight&&topL>=P.long*STP_NEED.FIT?'days':'time',top:{week:stpR(topW),long:stpR(topL)},peak:P,n:n};
}

/* ---------- three sizes ---------- */
const stpFrom=()=>{const T=today(), m=weekStart(T);return m===T?T:addDays(m,7)};
const stpRaces=(sp,date,not)=>calList().filter(x=>x.kind==='race'&&!x.skip&&x.sport===sp&&x.id!==not&&x.date>=today()&&x.date<date&&x.dist>0).map(x=>({date:x.date,km:x.dist}));
/* Everything a build needs, from what was asked: {sport, km, date, days, pain, race}. */
function stpAll(q){
  return Object.assign({base:stpBase(q.sport),from:stpFrom(),gym:stpGym(),by:stpBy(q.sport,today()),races:stpRaces(q.sport,q.date,q.race)},q);
}
const stpWeeksTo=(from,date)=>Math.round(dayGap(from,weekStart(date))/7)+1;
/* Why a goal is closed whatever the size, or null. */
function stpShut(o){
  if(ageClassNow()!=='adult'&&o.km>STP_MINOR[o.sport]+.3)return{code:ageClassNow()==='unknown'?'age':'minor',km:STP_MINOR[o.sport]};
  const G=stpGoal(o.sport,o.km); if(!G)return{code:'far',km:stpGoals(o.sport).slice(-1)[0][0]};
  if(o.date<=o.from||stpWeeksTo(o.from,o.date)<G.taper+2)return{code:'near',date:addDays(o.from,7*(G.taper+2)-1)};
  if(stpWeeksTo(o.from,o.date)>STP_NEED.MAX)return{code:'early',date:addDays(weekStart(o.date),-7*(STP_NEED.MAX-1))};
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
function stpSizes(q){
  const o=stpAll(q), stop=stpStop(o.sport)||stpShut(o); if(stop)return{o:o,stop:stop,nearer:['least','near','minor','far'].indexOf(stop.code)>=0?stpNearer(o):null,list:[],pick:null};
  const list=STP_SIZES.map(s=>stpSize(o,s)), by=k=>list.find(x=>x.size===k), B=o.base, E=by('easy'), M=by('mid'), H=by('hard');
  list.forEach(r=>{if(r.shut&&r.shut.code==='time')r.shut.date=stpWhen(o,r.size)});
  const calm=o.pain||B.gap>=BACK.GAP||B.held<STP_SAY.SURE, first=H.b?stpKm(H.b.weeks[0]):0;
  let pick=null, why='';
  if(calm){pick=E.shut?null:'easy';why=o.pain?'pain':B.gap>=BACK.GAP?'break':'little'}
  else if(!H.shut&&B.held>=STP_SAY.HELD&&first<=B.week*STP_SAY.FIRST&&H.ratio<=STP_SAY.LOW){pick='hard';why='ready'}
  else if(!M.shut&&M.ratio<=STP_SAY.HIGH){pick='mid';why='fits'}
  else if(!E.shut){pick='easy';why=M.shut?'only':'much'}
  return{o:o,stop:null,list:list,pick:pick,why:why,nearer:list.every(r=>r.shut)?stpNearer(o):null};
}

/* ---------- the plan ---------- */
const stpOk=p=>!!(p&&p.goal&&p.goal.km>0&&Array.isArray(p.sports)&&STP_SPORTS.indexOf(p.sports[0])>=0&&STP_SIZES.indexOf(p.size)>=0&&Array.isArray(p.days)&&p.days.length&&calDay(p.to)&&Array.isArray(p.weeks)&&p.weeks.length&&p.base&&p.base.kmh>0);
/* The plan in force of a sport; one whose start was this week or before is still shown until the next is made. */
const stpOn=sp=>prepList().filter(p=>prepLive(p)&&stpOk(p)&&p.sports[0]===sp).sort((a,b)=>b.made-a.made)[0]||null;
const stpRace=p=>calGet(String(p.race||'').slice(2));
const stpWeekOf=(p,d)=>{const i=p.weeks.findIndex(w=>d>=w.from&&d<=addDays(w.from,6));return i<0?d<p.weeks[0].from?0:p.weeks.length-1:i};
const stpKeep=B=>({week:{v:B.week,src:B.src},long:{v:B.long,src:B.src},kmh:B.kmh,held:B.held,n:B.n});
/* q: {sport, km, date, days, pain, race, size, sec, name}. race: the calendar entry of the start, or '' for a new one. */
function stpMake(q){
  const S=stpSizes(q), r=S.list.find(x=>x.size===q.size); if(!r||r.shut)return null;
  const old=stpOn(q.sport), o=S.o; let x=q.race?calGet(q.race):null;
  if(!x)x=calPut({date:q.date,sport:q.sport,kind:'race',dist:q.km,name:q.name||''}); if(!x)return null;
  if(old)prepStop(old.id);
  return prepMake({goal:{km:q.km,sec:q.sec||null,name:x.name||''},race:'c:'+x.id,sports:[q.sport],level:o.base.level,from:o.from,to:q.date,by:{[q.sport]:o.by},base:stpKeep(o.base),gym:o.gym,
    size:q.size,days:q.days.slice().sort((a,b)=>a-b),pain:!!q.pain,rules:1,weeks:r.b.weeks});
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
    else if(plan>0&&!w.light&&w.phase!=='taper')return Math.min(done,plan);
  }
  return 0;
}
/* The coming weeks counted again from what was done: the days ahead of this week, and every week after. What is behind
   stays as it was planned. change: {date, days, size, longOn, fast}. null when there is nothing to count from or no way to the date. */
function stpAgain(p,change){
  const c=Object.assign({date:p.to,days:p.days,size:p.size,longOn:p.longOn==null?null:p.longOn,fast:p.fast==null?null:p.fast},change), sp=p.sports[0], T=today(), mon=weekStart(T), begun=T>=p.from; if(c.date<=T)return null;
  const from=begun?mon:p.from, ref=begun?addDays(mon,-1):T, B=stpBase(sp,ref), G=stpGoal(sp,p.goal.km);
  /* what the plan grows from; how big it gets stays what its own start said */
  const peak={week:p.base.week.v,long:B.long};
  if(begun)B.week=Math.max(B.week,stpHeld(p,mon));
  /* this week's own workouts count for the longest too */
  B.acts=B.acts.concat(begun?stpActs(sp,mon,T).map(a=>({date:a.date,km:a.km})):[]);
  if(!G||!(B.week>0)||!B.acts.length||!(B.kmh>0))return null;
  const i=begun?stpWeekOf(p,T):0, by=stpBy(sp,T), race=String(p.race||'').slice(2), done=begun?stpDone(sp,mon,T):0;
  const day=begun?(stpActs(sp,T,T).length?addDays(T,1):T):from, last=f=>[].concat(...p.weeks.map(w=>(w.slots||[]).filter(f).map(s=>addDays(w.from,s.d)))).filter(d=>d<day).pop()||'';
  const o={sport:sp,km:p.goal.km,date:c.date,size:c.size,days:c.days,longOn:c.longOn,fast:c.fast,lastLong:last(s=>s.k==='long'),lastHard:last(s=>s.k==='tempo'||s.k==='int'),base:B,peak:peak,from:from,first:p.weeks[i].w,gym:stpGym(),by:by,pain:p.pain,today:day,done:done,races:stpRaces(sp,c.date,race)};
  const b=stpBuild(o), now=p.weeks[i], past=begun?(now.slots||[]).filter(s=>addDays(now.from,s.d)<o.today):[];
  if(past.length)b.weeks[0]=Object.assign({},b.weeks[0],{slots:past.concat(b.weeks[0].slots).sort((x,y)=>x.d-y.d)});
  return{b:b,patch:{to:c.date,days:c.days,size:c.size,longOn:c.longOn,fast:c.fast,by:{[sp]:by},gym:o.gym,weeks:p.weeks.slice(0,i).concat(b.weeks)}};
}
/* [{size, shut, a}]: every size for the plan in force with the other changes asked for, `a` as stpAgain gives it. The size
   it already has is never closed. */
function stpTune(p,change){
  const sp=p.sports[0], B=stpBase(sp);
  return STP_SIZES.map(size=>{
    const shut=size===p.size?null:stpSizeShut({sport:sp,km:p.goal.km,base:B},size), a=shut?null:stpAgain(p,Object.assign({},change,{size:size}));
    return{size:size,shut:shut||(a?null:{code:'few'}),a:a};
  });
}
/* The last day a start can stand on for a plan counted from this week. */
const stpLast=()=>addDays(weekStart(today()),7*STP_NEED.MAX-1);
/* The nearest longest workout ahead is over the limit for what was really done: {km, max} or null. */
function stpOver(p){
  const T=today(), sp=p.sports[0], all=[].concat(...p.weeks.map(w=>(w.slots||[]).map(s=>({date:addDays(w.from,s.d),km:s.km,k:s.k})))).filter(s=>s.date>=T), x=all.find(s=>s.k==='long'); if(!x)return null;
  if(stpActs(sp,x.date,x.date).length)return null;
  const max=STP_LONG.UP*Math.max(0,...stpActs(sp,addDays(x.date,-STP_LONG.DAYS),T).map(a=>a.km),...all.filter(s=>s.date<x.date).map(s=>s.km));
  return x.km>max+.05?{km:x.km,max:stpDn(max,.1),date:x.date}:null;
}
/* {k, …} — what is to be said about a plan in force, the first that holds:
     body   a marked place, pregnancy or illness: the plan waits
     gone   the start is not on the calendar any more     moved  it stands on another day {date}
     over   the next longest one is over the limit for what was done {km, max}
     less   the last finished week was under STP_TURN.DONE of its plan {w, done, plan} */
function stpAsk(p){
  const T=today(), sp=p.sports[0]; if(p.to<T)return null;
  const b=stpBody(sp); if(b)return{k:'body',stop:b};
  const x=stpRace(p); if(!x||x.skip||x.kind!=='race')return{k:'gone'};
  if(x.date!==p.to)return{k:'moved',date:x.date};
  if(T<p.from)return null;
  const over=stpOver(p); if(over)return Object.assign({k:'over'},over);
  const i=stpWeekOf(p,T)-1, w=p.weeks[i], decided=iso(new Date(p.v));
  if(!w||addDays(w.from,6)<decided)return null;
  const plan=stpKm(w), done=stpDone(sp,w.from,addDays(w.from,6));
  return plan>0&&done<plan*STP_TURN.DONE?{k:'less',w:w.w,done:done,plan:plan}:null;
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
  return all.filter(y=>y.prep.w===x.prep.w&&y.id!==x.id&&y.date!==x.date).sort(calOrder).map(y=>{
    const at=z=>z.id===x.id?y.date:z.id===y.id?x.date:z.date;
    return{x:y,clash:[x,y].some(m=>all.some(z=>z.id!==m.id&&(hard(m)&&(hard(z)||z.kind==='long')&&dayGap(at(m),at(z))===1||hard(z)&&(hard(m)||m.kind==='long')&&dayGap(at(z),at(m))===1)))};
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
