/* OVERHUMAN — one week of one person: gym, run, ride, swim, sleep and the diet phase read together
   (domain/one-week.js; Ivan, 28 Dec: «Чи не виникає конфліктів за планами по залу, з планами вело, з планами по бігу,
   якщо людина всім займається одночасно? … Чи все воно комунікує між собою?»)

   Many random combined people, every one from the same seed on every run. What is expected is worked out here, from the
   plans' own rows and the seeded figures, by the rule as it is written in docs/team/specs/one-week.md — never by the
   function under test. Each rule is proved by putting the defect back: the same check on the app with one line changed
   must fail.

     node test/one-week.test.js                                                                                     */
const boot=require('./start-plan-boot.js');
const NAMES='wkoPlan,blank,save,addDays,weekStart,wdOf,today,calList,calPut,calGet,calSet,stpMake,stpOn,stpSizes,stpAsk,stpAgain,stpKm,stpWeek,stpGym,prepRebuild,prepGet,startPhase,curPhase,setPlanDay,newMeso,'+
  'wkoTurns,wkoTurn,wkoFor,wkoUndo,calGymForecast,coach,planToday,wkoRaceNear,wkoDay,weekRecDay,plannedSets,activateMeso,calMove,prepStop,prepBack,prepEntries,stpSwaps,stpStop,illStart,illEnd,illNow,wkoGym,stpLeg,wkoLongAt,wkoPull,weeklyDecisions,dietSetsRule,lm,wkoAhead,wkoEatsLow,expenditure,stpBase,wkoWeek,wkoNow,wkoBusy,wkoCalm,wkoClash,wkoTotal,wkoCut,wkoAsk,wkoApply,wkoUndo,wkoLeave,wkoOut,wkoReady,wkoRows,wkoDayPlan,dayKindOf,fuelDayWhy,dayTargets,dayFloor,loadDays,recoveryRead,dayBudget,mesoWeek,staTired,staSigns,learnRead,weekTrainPlan,FUEL,WKO,STP_LIGHT';
/* Everything the owner has not looked at yet is switched off in the app (WKO_ON, domain/one-week.js). It is built and
   tested all the same: every box of this file runs with the switches on; the last block holds the off state. */
const boot0=boot, bootOn=(n,e)=>{const Y=boot0(n+',WKO_ON',e);Object.keys(Y.WKO_ON).forEach(k=>{Y.WKO_ON[k]=true});return Y};
const T='2026-12-14';                                      // a Monday
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('FAIL  '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m||'')+' got '+JSON.stringify(a)+', expected '+JSON.stringify(b));
/* the defect back: `f` must throw on the app edited by `edit` (file, source) -> source, and the edit must have changed a line */
function broken(name,file,from,to,f){
  let hit=0;
  const Y=bootOn(NAMES,(fn,src)=>{if(fn.indexOf(file)<0)return src;const out=src.split(from).join(to);if(out!==src)hit++;return out});
  if(!hit)throw new Error('the defect was not put back: `'+from+'` is not in '+file);
  let threw=false;try{f(Y)}catch(e){threw=true}
  if(!threw)throw new Error('with the defect back ('+name+') the check still passes: it proves nothing');
}
const X=bootOn(NAMES);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647, pick=l=>l[Math.floor(rnd()*l.length)], some=(l,n)=>{const a=l.slice();const o=[];while(o.length<n&&a.length)o.push(a.splice(Math.floor(rnd()*a.length),1)[0]);return o.sort((x,y)=>x-y)};

/* ---------- a person ---------- */
/* P: {run:[weekdays], bike:[weekdays], swim, gym, phase, preset, order} — fourteen weeks of history in round figures: a
   week of runs is 8 + 8 + 14 km at 6 min a km, of rides 25 + 30 + 60 km at 2.3 min a km, a swim is 45 min. */
function person(Y,P,when){
  const D=when||T;Y.fresh(D);const S=Y.ST, day=n=>Y.addDays(D,n);
  S.profile.sex=P.sex||'m';S.profile.height=178;S.profile.bw=[];for(let i=60;i>=1;i--)S.profile.bw.push({date:day(-i),kg:P.kg||80});
  for(let w=1;w<=14;w++){
    if(!P.noRun)[[1,8],[3,8],[6,14]].forEach(([d,k],i)=>S.activities.push({id:'r'+w+i,type:'run',date:day(-7*w+d),dist:k,dur:k*6,hr:140,source:'manual'}));
    [[2,25],[3,30],[5,60]].forEach(([d,k],i)=>S.activities.push({id:'b'+w+i,type:'bike',date:day(-7*w+d),dist:k,dur:k*2.3,hr:140,source:'manual'}));
    if(P.swim)S.activities.push({id:'s'+w,type:'swim',date:day(-7*w+4),dist:1.5,dur:45,hr:130,source:'manual'});
  }
  S.activities.sort((a,b)=>a.date<b.date?1:-1);
  if(P.gym){
    const U=['s_bench_press','s_barbell_row','s_overhead_press'], L=['s_back_squat','s_romanian_deadlift','s_standing_calf_raise'];
    const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
    S.mesos=[Y.newMeso({name:'UL',weeks:5,start:day(-7),goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Upper',U),mk('Lower',L)]})];
    for(let w=1;w<=6;w++)[[0,'s_back_squat'],[4,'s_bench_press']].forEach(([d,ex])=>S.sessions.push({id:'g'+w+d,date:day(d-7*w),dayName:'x',durationMin:60,entries:[{exId:ex,sets:[0,1,2,3].map(()=>({done:true,w:80,reps:8,rir:2}))}]}));
  }
  if(P.phase)Y.startPhase({kind:P.phase,preset:P.preset});
  Y.save();
  if(P.phase&&Y.curPhase().kind!==P.phase)throw new Error('ASSUMPTION BROKEN: the phase was not taken');
  return day;
}
const RUN=(Y,days,o)=>Y.stpMake(Object.assign({sport:'run',km:21.1,date:Y.addDays(Y.weekStart(Y.today()),111),days:days,size:'mid',name:'x'},o));
const BIKE=(Y,days,o)=>Y.stpMake(Object.assign({sport:'bike',km:100,date:Y.addDays(Y.weekStart(Y.today()),111),days:days,size:'mid',name:'y'},o));
/* a second reading of a plan, off its own rows: {date: 'long' | 'hard'} */
const heavy=(Y,p)=>{const o={};p.weeks.forEach(w=>w.slots.forEach(s=>{if(s.k!=='easy'||s.hard>0)o[Y.addDays(w.from,s.d)]=s.k==='long'?'long':'hard'}));return o};
const both=(a,b)=>Object.keys(a).filter(d=>b[d]);
const made=(Y,P)=>{const l=P.order==='bike'?[['bike',BIKE],['run',RUN]]:[['run',RUN],['bike',BIKE]];l.forEach(([k,f])=>{if(!f(Y,P[k]))throw new Error('ASSUMPTION BROKEN: no '+k+' plan for days '+P[k])});return{run:Y.stpOn('run'),bike:Y.stpOn('bike')}};

/* sixty people: three to five days of each sport, any weekdays */
const PEOPLE=[];for(let i=0;i<60;i++)PEOPLE.push({id:i,run:some([0,1,2,3,4,5,6],3+Math.floor(rnd()*3)),bike:some([0,1,2,3,4,5,6],3+Math.floor(rnd()*3)),swim:rnd()<.5,gym:rnd()<.5,order:pick(['run','bike']),phase:pick(['cut','bulk','maintain']),preset:pick(['slow','rec','fast'])});

console.log('one reading of the week');
t('the week holds every workout once: the minutes and the heavy days of two plans, this week and one not on the calendar yet',()=>{
  let n=0;
  PEOPLE.slice(0,30).forEach(P=>{
    person(X,P);const q=made(X,P);
    [0,8].forEach(k=>{
      const ws=X.addDays(T,7*k), W=X.wkoWeek(ws), exp={run:0,bike:0}, hv={};
      ['run','bike'].forEach(sp=>q[sp].weeks[k].slots.forEach(s=>{exp[sp]+=s.min;if(s.k!=='easy'||s.hard>0)hv[X.addDays(ws,s.d)]=1}));
      ['run','bike'].forEach(sp=>eq(Math.round((W.total.by[sp]||{min:0}).min),exp[sp],'person '+P.id+' week '+k+' '+sp+' minutes'));
      eq(W.days.filter(d=>d.rows.some(r=>r.sport!=='gym'&&r.kind!=='easy')).map(d=>d.date),Object.keys(hv).sort(),'person '+P.id+' week '+k+' heavy days');
      n++;
    });
    if(P.gym){const g=[].concat(...X.wkoWeek(T).days.map(d=>d.rows)).filter(r=>r.sport==='gym');ok(g.length>0&&g.every(r=>r.kind==='gym'),'gym rows');ok(g.some(r=>r.legs&&r.mus.indexOf('quads')>=0)&&g.some(r=>!r.legs),'the leg day is told from the upper one')}
  });
  ok(n===60,'weeks read '+n);
});
t('…proved: without the rows past the calendar, a week two months ahead is empty',()=>broken('no rows past the calendar','one-week.js',"/*PAST*/","if(0)",Y=>{
  person(Y,PEOPLE[0]);const q=made(Y,PEOPLE[0]);ok(Math.round(Y.wkoWeek(Y.addDays(T,56)).total.by.run.min)===q.run.weeks[8].slots.reduce((s,x)=>s+x.min,0));
}));
t('a reading writes nothing: the state is the same to the letter after every question is asked',()=>{
  PEOPLE.slice(0,12).forEach(P=>{
    person(X,P);const q=made(X,P), was=JSON.stringify(X.ST);
    X.wkoWeek(T);X.wkoNow();X.wkoReady();X.wkoTotal();X.stpAsk(q.run);X.stpAsk(q.bike);X.wkoClash(q.bike);X.wkoCut(q.run);for(let k=0;k<7;k++){X.dayKindOf(X.addDays(T,k));X.fuelDayWhy(X.addDays(T,k))}
    X.stpSizes({sport:'run',km:10,date:X.addDays(T,90),days:[1,3,5]});
    ok(JSON.stringify(X.ST)===was,'person '+P.id+': a read changed the state');
  });
});

console.log('two plans see each other');
const sunday=Y=>{person(Y,{});const a=RUN(Y,[1,3,6]);BIKE(Y,[2,4,6]);return both(heavy(Y,a),heavy(Y,Y.stpOn('bike')))};
t('Sunday chosen in both: no week has the long run and the long ride on one day (before: all 15 weeks did)',()=>eq(sunday(X),[]));
t('…proved: a plan that does not look at the other one puts both on every Sunday',()=>broken('the other plan is not looked at','one-week.js',"const wkoFor=(sport,from,to,notId)=>({busy:wkoBusy(sport,addDays(from,-1),to),calm:wkoCalm(notId),rival:wkoRival(sport,notId)});","const wkoFor=(sport,from,to,notId)=>({});",Y=>eq(sunday(Y),[])));
const clearOf=Y=>{
  let clear=0;
  PEOPLE.forEach(P=>{
    person(Y,P);const q=made(Y,P), first=q[P.order], second=q[P.order==='run'?'bike':'run'], H=heavy(Y,first), wd=[...new Set(Object.keys(H).map(d=>Y.wdOf(d)))];
    if(second.days.filter(d=>wd.indexOf(d)<0).length>=4){clear++;eq(both(H,heavy(Y,second)),[],'person '+P.id+' ('+P.order+' first, days '+first.days+' / '+second.days+')')}
  });
  return clear;
};
t('sixty people: with four chosen days clear of the other plan no long or hard one shares a day',()=>{const n=clearOf(X);ok(n>=5,'too few people with four clear days to prove anything: '+n)});
t('…proved: without the cost of another sport\'s day, people with clear days still get a shared one',()=>broken('no cost for the other sport','start-plan.js',"+other(d);","+0;",clearOf));
t('sixty people: seeing the other plan moves days, never the size of a week — the biggest week and the longest are the plan\'s own',()=>{
  PEOPLE.forEach(P=>{
    person(X,P);const q=made(X,P), sp=P.order==='run'?'bike':'run', top=p=>[Math.max(...p.weeks.map(w=>X.stpKm(w))),Math.max(...[].concat(...p.weeks.map(w=>w.slots.map(s=>s.km))))], with2=top(q[sp]);
    person(X,P);const alone=(sp==='run'?RUN:BIKE)(X,P[sp]);
    eq(with2,top(alone),'person '+P.id+' biggest week and longest of the second plan');
  });
});
const race=Y=>{const day=person(Y,{});const x=Y.calPut({date:day(34),sport:'bike',kind:'race',dist:80,name:'r'});ok(x&&Y.wdOf(x.date)===6,'ASSUMPTION BROKEN: the ride\'s start is not on a Sunday');
  const p=RUN(Y,[1,3,5,6]), H=heavy(Y,p);ok(H[day(27)]==='long'&&H[day(41)]==='long','ASSUMPTION BROKEN: the long run is not on Sundays');eq([day(33),day(34)].filter(d=>H[d]),[],'the day before and the day of another sport\'s start')};
t('a start of another sport: nothing long or hard on its day or the day before',()=>race(X));
t('…proved: with the start not looked at, the long run stands on its day',()=>broken('another start is not looked at','start-plan.js',"hasL=!race&&!instead&&!raced&&","hasL=!race&&!instead&&",race));
const lite=Y=>{person(Y,{});const a=RUN(Y,[1,3,6]);Y.at(Y.addDays(T,14));
  /* the two weeks between were ridden as usual */
  [[2,25],[3,30],[5,60],[9,25],[10,30],[12,60]].forEach(([d,k])=>Y.ST.activities.unshift({id:'n'+d,type:'bike',date:Y.addDays(T,d),dist:k,dur:k*2.3,hr:140,source:'manual'}));Y.ST.activities.sort((x,y)=>x.date<y.date?1:-1);Y.save();
  const b=BIKE(Y,[2,4,5]);ok(b&&b.from===Y.addDays(T,14),'ASSUMPTION BROKEN: the second plan does not start two weeks later');
  const A={};a.weeks.forEach(w=>{if(w.light)A[w.from]=1});const last=a.weeks.filter(w=>w.phase!=='taper').pop().from;
  /* while the first plan still builds; in its last weeks before the start it has no lighter week to share */
  const B=b.weeks.filter(w=>w.light&&w.from<=last).map(w=>w.from);
  let run=0;b.weeks.forEach(w=>{if(w.light||w.phase==='taper')run=0;else ok(++run<=3,'four full weeks in a row from '+w.from)});ok(B.length>=2,'ASSUMPTION BROKEN: too few lighter weeks');eq(B.filter(d=>!A[d]),[],'lighter weeks of the second plan that are full weeks of the first')};
t('a plan made two weeks after another takes its lighter weeks on the same calendar weeks',()=>lite(X));
t('…proved: by its own count the lighter weeks fall two weeks apart',()=>broken('own count of lighter weeks','start-plan.js',"beat=lite?(from>=lite.from&&from<=lite.to&&!!lite.on[from])||fullRun>=each-1:w%each===0","beat=w%each===0",lite));

console.log('a plan in force is asked, never changed');
/* two plans made before they could see each other: the ride's long one put on the run's Sunday */
function old(Y){
  person(Y,{});const a=RUN(Y,[1,3,6]);let b=BIKE(Y,[2,4,6]);
  const lw=b.weeks.map(w=>w.slots.find(s=>s.k==='long')).filter(Boolean)[0].d;ok(lw!==6,'ASSUMPTION BROKEN: the ride\'s long one is on Sunday already');
  b=Y.prepRebuild(b.id,{weeks:b.weeks.map(w=>Object.assign({},w,{slots:w.slots.map(s=>s.k==='long'?Object.assign({},s,{d:6}):s.d===6?Object.assign({},s,{d:lw}):s).sort((x,y)=>x.d-y.d)}))});
  ok(both(heavy(Y,a),heavy(Y,b)).length>=10,'ASSUMPTION BROKEN: the plans do not clash');
  return{a,b};
}
t('two long ones on one day: the later plan asks, the earlier is silent, nothing moves before the tap, and undo puts it back',()=>{
  const {a,b}=old(X), was=JSON.stringify(X.ST), q=X.stpAsk(b);
  ok(q&&q.k==='clash'&&q.kind==='long'&&q.other.sport==='run'&&q.other.kind==='long'&&X.wdOf(q.date)===6,'asked: '+JSON.stringify(q&&[q.k,q.kind,q.other,q.date]));
  ok(X.wkoClash(a)===null,'the earlier plan asks too');
  ok(JSON.stringify(X.ST)===was,'asking changed the state');
  ok(q.a&&q.add==null&&!q.free,'the way out should be a plain recount');
  const u=X.wkoApply(b,q), now=X.stpOn('bike'), two=X.addDays(T,13);
  eq(both(heavy(X,a),heavy(X,now)).filter(d=>d<=two),[],'still on one day after the tap');
  ok((X.stpAsk(now)||{}).k!=='clash','asked again after the tap');
  ok(X.wkoUndo(u)&&JSON.stringify(X.stpOn('bike').weeks)===JSON.stringify(b.weeks),'undo did not bring the weeks back');
});
t('"as planned" is a decision: not asked again, and the plan stays as the person has it',()=>{
  const {b}=old(X), q=X.stpAsk(b);X.wkoLeave(q);
  const d=X.learnRead().dec[q.key];ok(d&&d.choice==='plan'&&d.at>0,'the answer is not stored with its time');
  ok((X.stpAsk(X.stpOn('bike'))||{}).k!=='clash','asked again');
  eq(X.stpOn('bike').weeks,b.weeks);
});
t('the person\'s own weekday for the longest is kept: said once, with the way out named',()=>{
  person(X,{});const a=RUN(X,[1,3,6]);let b=BIKE(X,[2,4,5,6]);
  const x=X.stpAgain(b,{longOn:6});b=X.prepRebuild(b.id,x.patch);
  ok(both(heavy(X,a),heavy(X,b)).length>=10,'ASSUMPTION BROKEN: the asked Sunday was not kept');
  const q=X.wkoClash(b);ok(q&&q.k==='clash'&&q.a&&q.free===true,'the offer does not say that the own weekday is let go: '+JSON.stringify(q&&[q.free,q.add]));
  eq(X.stpOn('bike').longOn,6,'the choice was changed by asking');
});
t('a start of another sport put on the calendar after the plan was made: the plan asks, and the recount clears its day and the day before',()=>{
  const day=person(X,{});const p=RUN(X,[1,3,5,6]);ok(X.stpAsk(p)===null,'asked before the start exists');
  const x=X.calPut({date:day(6),sport:'bike',kind:'race',dist:80,name:'r'});ok(x&&heavy(X,p)[day(6)]==='long','ASSUMPTION BROKEN: no long run on the day of the ride\'s start');
  const q=X.stpAsk(X.stpOn('run'));ok(q&&q.k==='clash'&&q.start===day(6)&&q.other.kind==='race'&&q.other.sport==='bike'&&q.a,'asked: '+JSON.stringify(q&&[q.k,q.start,q.other,!!q.a]));
  X.wkoApply(X.stpOn('run'),q);const H=heavy(X,X.stpOn('run'));eq([day(5),day(6)].filter(d=>H[d]),[]);ok((X.stpAsk(X.stpOn('run'))||{}).k!=='clash','asked again');
});
/* The same ten weeks ahead: the ride's start on the Sunday of the eleventh week (day 76), a long run stands there. Asked on
   the day the start is added, and the recount leaves nothing long or hard on that Sunday or the Saturday before. */
const raceFar=Y=>{const day=person(Y,{});const p=RUN(Y,[1,3,5,6]);ok(Y.stpAsk(p)===null,'asked before the start exists');
  const x=Y.calPut({date:day(76),sport:'bike',kind:'race',dist:80,name:'r'});ok(x&&heavy(Y,p)[day(76)]==='long','ASSUMPTION BROKEN: no long run on day 76');
  const q=Y.stpAsk(Y.stpOn('run'));ok(q&&q.k==='clash'&&q.start===day(76)&&q.other.kind==='race'&&q.a,'asked: '+JSON.stringify(q&&[q.k,q.start,q.other,!!q.a]));
  Y.wkoApply(Y.stpOn('run'),q);const H=heavy(Y,Y.stpOn('run'));eq([day(75),day(76)].filter(d=>H[d]),[]);ok((Y.stpAsk(Y.stpOn('run'))||{}).k!=='clash','asked again')};
t('a start of another sport ten weeks ahead is asked about on the day it is added, and the recount clears its day and the eve',()=>raceFar(X));
t('…proved: looking two weeks ahead only, a start ten weeks away is not asked about',()=>broken('two weeks ahead only','one-week.js',"x.date>=T&&x.date<=p.to&&cardioMuscles","x.date>=T&&x.date<=addDays(T,WKO.AHEAD)&&cardioMuscles",raceFar));
t('…proved: when nobody looks for a clash, nothing is asked',()=>broken('no clash looked for','one-week.js',"const hit=mine.find(","const hit=[].find(",Y=>{const {b}=old(Y);ok((Y.stpAsk(b)||{}).k==='clash')}));

console.log('the week\'s Load in all sports');
/* three easy rides of three hours put on this week by hand, beside both plans */
function much(Y){
  const day=person(Y,{});const a=RUN(Y,[1,3,6]), b=BIKE(Y,[2,4,6]);
  const add=[0,3,5].map(n=>Y.calPut({date:day(n),sport:'bike',kind:'easy',dur:180,name:''}));ok(add.every(Boolean),'ASSUMPTION BROKEN: the rides were not put');
  return{a,b,add,day};
}
t('over 1.3 times the four weeks before: the biggest easy ones are offered to be left out, never a long or hard one; undo',()=>{
  const {add,day}=much(X), L=X.loadDays(day(-28),day(-1)), usual=Object.keys(L).reduce((s,d)=>s+L[d].total,0)/4, rows=[].concat(...X.wkoWeek(T).days.map(d=>d.rows)), plan=rows.reduce((s,r)=>s+r.load,0);
  ok(usual>=100&&plan>1.3*usual,'ASSUMPTION BROKEN: the week is not over the line: '+plan+' / '+usual);
  const q=X.wkoTotal();ok(q&&q.k==='total','no offer');
  ok(Math.abs(q.plan-plan)<1e-6&&Math.abs(q.usual-usual)<1e-6&&Math.abs(q.max-1.3*usual)<1e-6,'the figures');
  /* by hand: easy ones by Load, biggest first, until the week is at the line */
  const easy=rows.filter(r=>r.kind==='easy'&&r.st==='plan').sort((x,y)=>y.load-x.load);let now=plan;const exp=[];for(const r of easy){if(now<=1.3*usual)break;exp.push(r.id);now-=r.load}
  eq(q.out.map(r=>r.id).sort(),exp.sort(),'what is left out');ok(Math.abs(q.after-now)<1e-6,'the Load after');
  ok(q.out.every(r=>r.kind==='easy'&&r.sport!=='gym'),'a long or hard one is offered to go');ok(add.some(x=>q.out[0].id===x.id),'the biggest easy one is a three-hour ride');
  const u=X.wkoOut(q);
  ok(q.out.every(r=>X.calGet(r.id).skip===true),'not left out');ok(X.wkoWeek(T).total.load<=q.after+1e-6,'the week did not get lighter');
  ok(X.wkoUndo(u)&&q.out.every(r=>X.calGet(r.id).skip===false),'undo');
});
t('…proved: with the line at 9 times nothing is offered',()=>broken('the line moved','one-week.js',"const WKO={UP:1.3,","const WKO={UP:9,",Y=>{much(Y);ok(Y.wkoTotal())}));
/* six easy rides of an hour and a half, each smaller than the long ride of the plan */
const many=Y=>{const day=person(Y,{});RUN(Y,[1,3,6]);BIKE(Y,[2,4,6]);[0,1,2,3,4,5].forEach(n=>Y.calPut({date:day(n),sport:'bike',kind:'easy',dur:90,name:''}));
  const q=Y.wkoTotal();ok(q&&q.out.length>0,'ASSUMPTION BROKEN: the week is not over the line');ok(q.out.every(r=>r.kind==='easy'),'a long or hard one is offered to go')};
t('the long ride stays even when it is the biggest workout of the week: only easy ones are offered to go',()=>many(X));
t('…proved: taking any workout, the long ride is offered to go',()=>broken('any workout may go','one-week.js',"r.kind==='easy'&&r.load>0","r.load>0",many));
t('a usual week is silent: sixty people with their two plans and nothing added are not asked about the total',()=>{
  PEOPLE.forEach(P=>{person(X,P);made(X,P);ok(X.wkoTotal()===null,'person '+P.id+' is asked: '+JSON.stringify(X.wkoTotal()))});
});

console.log('a hard cut');
const cut=(Y,preset,kg)=>{person(Y,{phase:'cut',preset:preset,kg:kg});return Y.stpSizes({sport:'run',km:21.1,date:Y.addDays(T,111),days:[1,3,6]})};
t('a new plan on a hard cut (faster than 0.75 % a week) suggests the size below; a slower cut with the goal near the floor does not; no size is closed by it',()=>{
  person(X,{phase:'maintain'});const M=X.stpSizes({sport:'run',km:21.1,date:X.addDays(T,111),days:[1,3,6]}), shut=R=>R.list.map(r=>r.shut?r.shut.code:'');
  ok(M.pick==='mid','ASSUMPTION BROKEN: the usual suggestion is '+M.pick);
  const seen={};
  [['fast',80],['slow',80],['slow',140],['rec',140]].forEach(([pr,kg])=>{
    const R=cut(X,pr,kg), ph=X.curPhase(), hard=Math.abs(ph.pct)>.75;seen[hard]=1;
    eq([R.pick,R.why],hard?['easy','cut']:[M.pick,M.why],pr+' at '+kg+' kg');eq(shut(R),shut(M));
  });
  /* with fourteen weeks of running and riding behind them every one of these has the goal at the floor (the floor
     counts measured training, the goal does not): that alone is no longer a hard cut */
  ok(seen[true]&&seen[false],'ASSUMPTION BROKEN: not both a hard and a calm cut among the cases');
  person(X,{phase:'bulk'});eq(X.stpSizes({sport:'run',km:21.1,date:X.addDays(T,111),days:[1,3,6]}).pick,M.pick,'muscle gain');
});
t('a plan in force on a hard cut: the size below is offered with its weeks, applied on a tap, taken back by undo; "as planned" ends it',()=>{
  person(X,{phase:'maintain'});const p=RUN(X,[1,3,6]);ok(X.stpAsk(p)===null,'asked on maintenance: '+JSON.stringify((X.stpAsk(p)||{}).k));
  X.startPhase({kind:'cut',preset:'fast'});X.save();
  const q=X.stpAsk(X.stpOn('run'));ok(q&&q.k==='cut'&&q.size==='easy'&&q.from==='mid'&&Math.abs(q.pct-.875)<1e-9,'asked: '+JSON.stringify(q&&[q.k,q.size,q.pct]));
  const top=w=>Math.max(...w.map(x=>X.stpKm(x)));ok(top(q.a.patch.weeks)<top(p.weeks),'the size below is not smaller');
  const u=X.wkoApply(X.stpOn('run'),q);eq(X.stpOn('run').size,'easy');ok(X.stpAsk(X.stpOn('run'))===null,'asked again');
  ok(X.wkoUndo(u));eq([X.stpOn('run').size,X.stpOn('run').weeks],['mid',p.weeks]);
  X.wkoLeave(X.stpAsk(X.stpOn('run')));ok(X.stpAsk(X.stpOn('run'))===null,'asked after "as planned"');
});
t('…proved: when the diet is not read, a hard cut changes nothing',()=>broken('the diet is not read','one-week.js',"return fast||low?Object.assign({},p,{fast:fast,low:low}):null","return null",Y=>eq(cut(Y,'fast').pick,'easy')));
/* A slow cut (0.5 % a week), a man of 80 kg, 178 cm, weight steady for 60 days. Eating logged for 40 days.
   The floor is read off the app for the day (dayFloor); the two people eat 300 kcal under it and 300 over it. Under: the
   size below is suggested and the card carries the two figures. Over: nothing, though the goal stands at the floor. */
function eats(Y,by){
  person(Y,{phase:'cut',preset:'slow'});const fl=Y.dayFloor();ok(fl>1200,'ASSUMPTION BROKEN: the floor is '+fl);
  ok(Y.ST.food.goals.kcal<=fl+50,'ASSUMPTION BROKEN: the goal is not at the floor, the case shows nothing');
  for(let i=1;i<=40;i++)Y.ST.food.log.push({id:'f'+i,date:Y.addDays(T,-i),g:100,name:'x',per:{kcal:fl+by,p:150,c:200,f:60}});
  Y.save();Y.stClear&&Y.stClear();
  const e=Y.expenditure();ok(e&&Math.abs(e.intake-(fl+by))<=1,'ASSUMPTION BROKEN: eating is not measured: '+JSON.stringify(e));
  return{R:Y.stpSizes({sport:'run',km:21.1,date:Y.addDays(T,111),days:[1,3,6]}),low:Y.wkoEatsLow(),fl:fl};
}
t('a slow cut: eating measured 300 kcal under the floor suggests the size below and says both figures; 300 over it changes nothing',()=>{
  const a=eats(X,-300);eq(a.R.why,'cut');eq(a.low,{intake:Math.round(a.fl-300),floor:Math.round(a.fl)});
  const b=eats(X,300);ok(b.R.why!=='cut','suggested smaller though the person eats over the floor');eq(b.low,null);
});
t('…proved: with "the goal is at the floor" counted as before, the person who eats enough is told to take less',()=>broken('the goal at the floor is a hard cut','one-week.js',"atFloor:false}).recovery==='low'","atFloor:p.atFloor}).recovery==='low'",Y=>{const b=eats(Y,300);ok(b.R.why!=='cut')}));
t('…proved: when eating is not read, the person under the floor hears nothing',()=>broken('eating is not read','one-week.js',"low=fast?null:wkoEatsLow();","low=null;",Y=>eq(eats(Y,-300).R.why,'cut')));

console.log('the food day');
function food(Y,P){
  person(Y,Object.assign({gym:true,phase:'maintain'},P));const q=made(Y,Object.assign({run:[1,3,6],bike:[2,4,5],order:'run'},P)), out=[];
  /* by the rule of brain-spec 4.1, from the plans' own minutes: 90 and over is hard, over 240 long */
  for(let k=1;k<7;k++){const d=Y.addDays(T,k);let m=0;['run','bike'].forEach(sp=>q[sp].weeks[0].slots.forEach(s=>{if(s.d===k)m+=s.min}));if(m>=90)out.push([d,m>240?'long':'hard',m])}
  return out;
}
t('a coming day with 90 minutes or more of planned running and riding is a hard day for food, over 240 a long one (before: by gym habit)',()=>{
  let n=0;PEOPLE.slice(0,30).forEach(P=>{const l=food(X,{run:P.run,bike:P.bike,order:P.order});l.forEach(([d,k,m])=>{eq(X.dayKindOf(d),k,'person '+P.id+' '+d);const w=X.fuelDayWhy(d);eq([w.src,Math.round(w.min)],['plan',m],'why');n++})});
  ok(n>=30,'too few such days: '+n);
});
t('…proved: when the plan is not read, the day of the long ride is whatever the gym habit says',()=>broken('the plan is not read','fuel.js',"if(P&&P.n){","if(0){",Y=>{const l=food(Y,{});ok(l.length>0);l.forEach(([d,k])=>eq(Y.dayKindOf(d),k))}));
t('no plan and no gym: the usual Saturday ride of 138 minutes makes Saturday a hard day by habit, and the week is shared by day',()=>{
  const day=person(X,{phase:'maintain',noRun:true});
  /* six Saturdays of 138 min (60 km at 2.3 min a km): the middle one is 138, which is 90 or more */
  eq([X.dayKindOf(day(5)),X.fuelDayWhy(day(5)).src,Math.round(X.fuelDayWhy(day(5)).min)],['hard','habit',138]);
  ok(X.dayTargets(day(5)).kind!=='flat','the week is flat without a gym workout');
  ok(X.dayTargets(day(5)).c>X.dayTargets(day(0)).c,'Saturday has no more carbohydrate than Monday');
});
t('…proved: when only gym workouts count as a schedule, a rider with no gym gets the same every day',()=>broken('only the gym is a schedule','nutrition.js',"((typeof WKO_ON==='object'&&WKO_ON.food)&&(ST.activities||[]).some(function(a){return a&&a.date>=from&&FUEL_ENDUR[actSport(a.type)]}))||","",Y=>{const day=person(Y,{phase:'maintain',noRun:true});ok(Y.dayTargets(day(5)).kind!=='flat')}));
t('on a cut no day of the week is under today\'s floor, whatever is planned',()=>{
  let n=0;
  PEOPLE.slice(0,24).forEach(P=>{
    food(X,{run:P.run,bike:P.bike,order:P.order,phase:'cut',preset:P.preset});
    const l=[0,1,2,3,4,5,6].map(k=>X.dayTargets(X.addDays(T,k))), fl=X.dayFloor();
    if(fl>0){n++;l.forEach((x,k)=>ok(x.kcal>=fl,'person '+P.id+' day '+k+': '+x.kcal+' kcal under the floor '+fl))}
  });
  ok(n>=20,'too few people with a floor: '+n);
});
t('a day the person marked as rest stays a rest day for food, whatever is planned',()=>{
  const l=food(X,{});const d=l[0][0];X.setPlanDay(d,false);X.save();
  eq([X.dayKindOf(d),X.fuelDayWhy(d).src],['rest','mark']);
});
t('a planned long one that was not done keeps its day: yesterday\'s target does not fall after the fact',()=>{
  const l=food(X,{}), d=l[0][0], was=X.dayTargets(d).c;
  X.at(X.addDays(d,1));
  eq([X.dayKindOf(d),X.fuelDayWhy(d).src],[l[0][1],'missed']);ok(X.dayTargets(d).c>=was,'carbohydrate of the day behind fell: '+X.dayTargets(d).c+' after '+was);
});
t('…proved: reading only what happened, the missed day turns into a lesser one the morning after',()=>broken('a missed day is what happened','fuel.js',"if(M.n){","if(0){",Y=>{const l=food(Y,{}), d=l[0][0];Y.at(Y.addDays(d,1));eq(Y.dayKindOf(d),l[0][1])}));
t('naming other weekdays in My day moves the training days at once, not at the next workout',()=>{
  person(X,{gym:true,phase:'maintain'});const a=JSON.stringify(X.weekTrainPlan(T));
  X.ST.profile.day={train:{days:[2,5,6]},at:1};const b=X.weekTrainPlan(T);
  ok(JSON.stringify(b)!==a&&b[X.addDays(T,2)]===true&&b[X.addDays(T,5)]===true&&b[X.addDays(T,3)]===false,'the plan of the week did not move: '+JSON.stringify(b));
});

console.log('one verdict for the morning');
/* 42 nights that alternate around the usual: sleep 440 ± 12 min, HRV 60 ± 5 %, pulse 52 ± 1.5; then this morning */
function night(Y,now,v){
  const D={};for(let i=1;i<=42;i++){const k=i%2?1:-1;D[Y.addDays(now,-i)]={sleep:{total:440+k*12},hrv:Math.round(60*(1+k*.05)),rhr:Math.round(52+k*1.5)}}
  if(v)D[now]=v;Y.ST.daily=D;Y.save();
}
const GOOD={sleep:{total:445},hrv:61,rhr:52}, PULSE={sleep:{total:440},hrv:60,rhr:60}, BAD={sleep:{total:300},hrv:43,rhr:60};
/* a runner with a plan on the morning of weekday `wd` of the first week, the days before done as planned */
function morning(Y,wd,v,o){
  const day=person(Y,Object.assign({gym:true},o)), p=RUN(Y,[1,3,5,6]), now=day(wd);Y.at(now);
  Y.stpWeek(p,p.weeks[0]).forEach(r=>{if(r.date<now)Y.ST.activities.push({id:'w'+r.date,type:'run',date:r.date,dist:r.slot.km,dur:r.slot.min,hr:140,source:'manual'})});
  night(Y,now,v);
  const x=Y.calList().find(e=>e.prep&&e.date===now);
  return{p:Y.stpOn('run'),now,x,day};
}
const lowOf=v=>(v.sleep.total<400?1:0)+(v.hrv<55?1:0)+(v.rhr>55?1:0);       // far outside the seeded scatter, or inside it
t('the card, strength and the run say the same on the same morning: none, one, or several readings worse',()=>{
  [[GOOD,'go'],[PULSE,'careful'],[BAD,'easy']].forEach(([v,word])=>{
    const {p,x}=morning(X,1,v);ok(x&&(x.kind==='tempo'||x.kind==='int'),'ASSUMPTION BROKEN: Tuesday is not the hard run: '+(x&&x.kind));
    const n=lowOf(v), R=X.wkoReady(), C=X.recoveryRead(), m=X.ST.mesos[0], B=X.dayBudget(m,0,X.mesoWeek(m)), a=X.stpAsk(p);
    eq([R.word,R.low.filter(i=>i.k!=='form').length],[word,n],'the shared verdict');eq([C.verdict,C.stale],[word,false],'the card');
    eq(B?B.pts:0,n,'strength counts');
    eq(a&&a.k==='tired'?a.signs.map(s=>s.k).sort():[],n?(n>1?['hrv','pulse','sleep']:['pulse']):[],'the run plan');
  });
});
t('…proved: without resting pulse among the signs, the hard run stays as planned while the card says careful',()=>broken('pulse is no sign','start-adapt.js',"if((typeof WKO_ON==='object'&&WKO_ON.verdict)&&rh&&rh.high)out.push","if(0)out.push",Y=>{const {p}=morning(Y,1,PULSE);ok((Y.stpAsk(p)||{}).k==='tired')}));
const illDay=Y=>{morning(Y,1,BAD);eq([Y.recoveryRead().verdict,Y.wkoDay().word],['easy','easy']);Y.illStart();Y.save();eq([Y.recoveryRead().verdict,Y.wkoDay().word,Y.wkoDay().sets],['ill','ill',null])};
t('an illness is marked: the day\'s verdict is rest on every screen, whatever the readings say',()=>illDay(X));
t('…proved: read from the night alone, the card advises a light workout to a person who is ill',()=>broken('the card does not know the illness','activities.js',"verdict:day&&day.ill?'ill':verdict","verdict:verdict",illDay));
t('several readings worse: the card names the sets strength really keeps today, counted from the program',()=>{
  morning(X,1,BAD);const m=X.ST.mesos[0], w=X.mesoWeek(m), d=X.weekRecDay(m,w).day;ok(d>=0,'ASSUMPTION BROKEN: no open day');
  /* by hand: three points, so every movement loses one set, none goes under one */
  let before=0, after=0;m.days[d].slots.forEach((sl,si)=>{const n=X.plannedSets(m,d,si,w);before+=n;after+=Math.max(1,n-1)});
  const S=X.recoveryRead().sets;ok(S&&S.before===before&&S.after<=before&&S.after>=after,'sets on the card: '+JSON.stringify(S)+', by hand '+after+' to '+before);eq(S,X.wkoDay().sets);
});
/* The card itself still reads a one-day-old reading as it always has (its words are a designed block: changing what it
   says for yesterday's reading waits for Ivan's yes, test/block-content.test.js). What must hold already: nothing ACTS on
   yesterday, and the card claims no sets for today from it. */
t('no night for today: strength and the run do not act on yesterday\'s bad reading, and the card names no sets from it',()=>{
  const {p,now}=morning(X,1,null);X.ST.daily[X.addDays(now,-1)]=BAD;X.save();
  const C=X.recoveryRead(), m=X.ST.mesos[0];
  eq([C.date,C.stale,C.sets,X.wkoReady().known],[X.addDays(now,-1),false,null,false]);ok(X.dayBudget(m,0,X.mesoWeek(m))===null&&X.stpAsk(p)===null,'strength or the run act on yesterday: '+JSON.stringify([X.dayBudget(m,0,X.mesoWeek(m)),X.stpAsk(p)]).slice(0,300));
});
t('…proved: counted old after one day, the card drops what it says for yesterday\'s reading before Ivan has said yes',()=>broken('stale after one day','activities.js',"stale:age>1","stale:age>0",Y=>{const {now}=morning(Y,1,null);Y.ST.daily[Y.addDays(now,-1)]=BAD;Y.save();ok(Y.recoveryRead().stale===false)}));
t('the long run after a very bad night: a shorter one is offered, six tenths of it; after one worse reading it stays',()=>{
  let {p,x}=morning(X,6,BAD);ok(x&&x.kind==='long','ASSUMPTION BROKEN: Sunday is not the long run');
  const a=X.stpAsk(p), step=.5, exp=Math.max(Math.floor(x.dist*X.STP_LIGHT.LONG/step+1e-6)*step,3);
  ok(a&&a.k==='tired'&&a.short===true&&a.swap===null,'no offer: '+JSON.stringify(a&&[a.k,a.short]));eq([a.easy.km,a.easy.k],[exp,'long']);
  ({p,x}=morning(X,6,PULSE));ok(X.stpAsk(p)===null,'asked after one reading');
});
t('…proved: when the long one is never asked about, a very bad night leaves it as planned',()=>broken('the long one is not asked about','start-adapt.js',"x.q.k==='long'&&bad","x.q.k==='long'&&0",Y=>{const {p}=morning(Y,6,BAD);ok((Y.stpAsk(p)||{}).k==='tired')}));
t('a hard ride last evening is a sign for today\'s hard run, and a hard run for today\'s hard ride',()=>{
  let {now}=morning(X,1,GOOD);X.ST.activities.push({id:'ry',type:'bike',date:X.addDays(now,-1),t:'18:00',dist:90,dur:200,hr:150,source:'manual'});X.save();
  let a=X.stpAsk(X.stpOn('run'));eq(a&&a.k==='tired'?a.signs.map(s=>[s.k,s.sport]):null,[['legs','bike']]);
  /* the other way round */
  const day=person(X,{});BIKE(X,[1,3,5,6]);now=day(1);X.at(now);
  const e=X.calList().find(z=>z.prep&&z.date===now);ok(e&&(e.kind==='tempo'||e.kind==='int'),'ASSUMPTION BROKEN: Tuesday is not the hard ride');
  X.ST.activities.push({id:'rr',type:'run',date:X.addDays(now,-1),t:'19:00',dist:24,dur:130,hr:165,source:'manual'});X.save();
  a=X.stpAsk(X.stpOn('bike'));eq(a&&a.k==='tired'?a.signs.map(s=>[s.k,s.sport]):null,[['legs','run']]);
});
t('…proved: without the legs among the signs, yesterday\'s ride changes nothing for the run',()=>broken('legs are no sign','start-adapt.js',"if((typeof WKO_ON==='object'&&WKO_ON.verdict)&&lc&&actSport(lc.act.type)!==p.sports[0])out.push","if(0)out.push",Y=>{
  const {now}=morning(Y,1,GOOD);Y.ST.activities.push({id:'ry',type:'bike',date:Y.addDays(now,-1),t:'18:00',dist:90,dur:200,hr:150,source:'manual'});Y.save();ok((Y.stpAsk(Y.stpOn('run'))||{}).k==='tired')}));


console.log('three plans beside the gym');
/* What the person saw (combined PR 818): with a run, a ride and a swim plan, a day of a 46 min ride and a 44 min swim with
   drills was fed as an ordinary training day. The swim's steps are told by distance, so its minutes read as none. */
const SWIMX=X=>({id:'sx',src:'stw',sport:'swim',kind:'tempo',date:X.addDays(X.today(),1),dur:44,dist:1.4,off:false,skip:false,prep:null,steps:[{id:'a',k:'warm',dur:{t:'dist',v:500},tgt:null},{id:'b',k:'rep',n:2,steps:[{id:'c',k:'work',dur:{t:'dist',v:50},tgt:null,dr:'side',half:1},{id:'d',k:'rest',dur:{t:'time',v:15},tgt:null}]},{id:'e',k:'rep',n:4,steps:[{id:'f',k:'work',dur:{t:'dist',v:100},tgt:null},{id:'g',k:'rest',dur:{t:'time',v:20},tgt:null}]},{id:'h',k:'cool',dur:{t:'dist',v:400},tgt:null}]});
t('a workout told by distance alone still has its length in the week: 44 min, from the entry itself',()=>{
  eq(X.wkoPlan(SWIMX(X),'plan').min,44);
});
t('…proved: read from the steps only, such a workout has no minutes',()=>broken('minutes from steps only','one-week.js',"const min=P.min!=null?P.min:x.dur>0?x.dur:null;","const min=P.min;",Y=>eq(Y.wkoPlan(SWIMX(Y),'plan').min,44)));
t('run, ride and swim plans at once: the week holds all three, the swim start keeps its day and the day before free in the run plan, and a long swim day is fed',()=>{
  const day=person(X,{gym:true,phase:'maintain',swim:true});
  /* two more swims a week, so that there is something to plan from */
  for(let w=1;w<=14;w++)[[0,1.2],[2,1.8]].forEach(([d,k],i)=>X.ST.activities.push({id:'q'+w+i,type:'swim',date:day(-7*w+d),dist:k,dur:k*30,hr:130,source:'manual'}));
  X.ST.activities.sort((a,b)=>a.date<b.date?1:-1);X.save();
  const Q={sport:'swim',km:1.5,date:day(104),days:[0,2,4],size:'easy',name:'s'}, sw=X.stpMake(Q);ok(sw&&X.wdOf(sw.to)===6,'ASSUMPTION BROKEN: no swim plan to a Sunday: '+JSON.stringify(X.stpSizes(Q).list.map(r=>[r.size,r.shut])));
  const r=RUN(X,[1,3,5,6]), b=BIKE(X,[1,2,4,5]);ok(r&&b,'ASSUMPTION BROKEN: no run or bike plan');
  const W=X.wkoWeek(X.addDays(T,7)), exp=p=>p.weeks[1].slots.reduce((a,z)=>a+z.min,0);
  ['run','bike'].forEach((sp,i)=>eq(Math.round((W.total.by[sp]||{min:0}).min),exp([r,b][i]),sp+' minutes of the second week'));
  /* a swim's minutes on the calendar are counted from its pieces and differ from its row in the plan (open, endurance zone): held by the count */
  eq((W.total.by.swim||{n:0}).n,sw.weeks[1].slots.length,'swims of the second week');
  const H=heavy(X,r), Hb=heavy(X,b);eq([day(103),day(104)].filter(d=>H[d]||Hb[d]),[],'long or hard run or ride on the swim start or the day before');
  /* food: every coming day of the second week by the three plans' minutes together */
  X.at(day(7));for(let k=1;k<7;k++){let m=0;[r,b,sw].forEach(p=>p.weeks[1].slots.forEach(z=>{if(z.d===k)m+=z.min}));if(m>=90)eq(X.dayKindOf(day(7+k)),m>240?'long':'hard','day '+k+' with '+m+' min')}
});

console.log('illness, a break, the gym program, a swap, a stop');
t('an illness left open is one stop on the tenth day too, for a plan in force and for a new one, until "I am better"',()=>{
  const day=person(X,{});RUN(X,[1,3,6]);X.at(day(1));X.illStart();X.save();
  [1,4,10,25].forEach(n=>{X.at(day(n));const a=X.stpAsk(X.stpOn('run'));eq([a.k,a.stop.code,!!a.stop.long,(X.stpStop('bike')||{}).code],['body','ill',n-1>=7,'ill'],'day '+n)});
  X.illEnd(X.illNow(),'plan');X.save();ok((X.stpAsk(X.stpOn('run'))||{}).k!=='body'&&(X.stpStop('bike')||{}).code!=='ill','still stopped after the answer');
});
t('…proved: forgotten after a week, the plan goes on from the eighth day of an open illness',()=>broken('illness forgotten after a week','start-plan.js',"if((typeof WKO_ON==='object'&&WKO_ON.ill)&&open)return{code:'ill'","if(open&&dayGap(open,T)<STP_TURN.ILL)return{code:'ill'",Y=>{
  const day=person(Y,{});RUN(Y,[1,3,6]);Y.at(day(1));Y.illStart();Y.save();Y.at(day(10));eq((Y.stpAsk(Y.stpOn('run'))||{}).k,'body')}));
const away=Y=>{const day=person(Y,{});RUN(Y,[1,3,6]);Y.at(day(9));Y.save();const a=Y.stpAsk(Y.stpOn('run'));
  /* the last run was on the Sunday before the plan: ten days. Nothing is moved to be caught up; the plan is counted again */
  ok(a&&a.k!=='missed','a missed workout is offered to be moved: '+JSON.stringify(a&&a.k));ok(a.k==='over'||a.k==='less'&&a.away===10,'asked: '+JSON.stringify([a.k,a.away]))};
t('ten days without a run inside the plan: no workout is offered to be caught up, only a recount',()=>away(X));
t('…proved: without the rule the missed tempo is offered another day',()=>broken('catching up after a break','start-plan.js',"(gone?null:staMissed(p))","staMissed(p)",away));
const gymLater=Y=>{
  const day=person(Y,{});const p=RUN(Y,[0,2,4,6]);ok(Y.wkoGym(p)===null,'asked with no program');
  /* the next morning: the program is newer than the plan */
  Y.at(day(1));p.weeks[0].slots.filter(z=>z.d===0).forEach(z=>Y.ST.activities.unshift({id:'m0',type:'run',date:day(0),dist:z.km,dur:z.min,hr:140,source:'manual'}));const U=['s_bench_press','s_barbell_row'], L=['s_back_squat','s_romanian_deadlift'], mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
  const m=Y.newMeso({name:'UL',weeks:5,start:day(1),goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',L),mk('Upper',U)]});Y.ST.mesos=[m];Y.activateMeso(m);Y.ST.profile.day={train:{days:[2,4]},at:1};Y.save();
  const legs=Y.stpGym().legs;ok(legs.length>0,'ASSUMPTION BROKEN: no leg day in the forecast');
  const q=Y.stpAsk(Y.stpOn('run')), to=Y.addDays(day(1),13), n=w=>w.reduce((a,x)=>a+x.slots.filter(s=>(s.k!=='easy'||s.hard>0)&&(legs.indexOf(s.d)>=0||legs.indexOf((s.d+6)%7)>=0)&&Y.addDays(x.from,s.d)>=day(1)&&Y.addDays(x.from,s.d)<=to).length,0);
  ok(n(p.weeks)>0,'ASSUMPTION BROKEN: no long or hard one on or after the leg day ('+legs+')');
  ok(q&&q.k==='gym','not asked: '+JSON.stringify(q&&q.k));eq([q.n,q.after,q.legs],[n(p.weeks),n(q.a.patch.weeks),legs]);ok(q.after<q.n);
  const was=JSON.stringify(Y.stpOn('run').weeks), u=Y.wkoApply(Y.stpOn('run'),q);ok(n(Y.stpOn('run').weeks)===q.after,'not applied');ok((Y.stpAsk(Y.stpOn('run'))||{}).k!=='gym','asked again');
  ok(Y.wkoUndo(u)&&JSON.stringify(Y.stpOn('run').weeks)===was,'undo');
};
t('a gym program started after the plan: a recount is offered when it takes long and hard ones off the leg day and the day after',()=>gymLater(X));
t('…proved: when the program is not looked at, the plan says nothing',()=>broken('the program is not looked at','start-plan.js',"wkoAsk(p,['gym','clash','total'])","wkoAsk(p,['clash','total'])",gymLater));
const meets=Y=>{
  person(Y,{});const a=RUN(Y,[1,3,6]), b=BIKE(Y,[1,2,4,6]), H=heavy(Y,a);let n=0,m=0;
  Y.prepEntries(b).filter(x=>x.date>=T&&x.date<=Y.addDays(T,27)&&x.kind!=='easy'&&x.kind!=='race').forEach(x=>Y.stpSwaps(b,x).forEach(o=>{
    /* by hand: after the swap a long or hard ride stands on a day the run plan has its long or hard one */
    const hv=z=>z.kind!=='easy', exp=(hv(x)&&H[o.x.date])||(hv(o.x)&&H[x.date])||null;
    /* …or, when it meets none on the day, on the day before or after one: said as "beside" */
    const by=d=>H[Y.addDays(d,-1)]||H[Y.addDays(d,1)]||null, nr=exp?null:(hv(x)&&by(o.x.date))||(hv(o.x)&&by(x.date))||null;
    eq(o.meets?[!!o.meets.near,!!o.meets.kind]:null,exp?[false,true]:nr?[true,true]:null,'swap of '+x.date+' and '+o.x.date);if(exp)eq(o.meets.kind,exp);if(exp)n++;if(nr)m++;
  }));
  ok(n>0&&m>0,'ASSUMPTION BROKEN: no swap meets the run plan on the day ('+n+') or beside it ('+m+')');
};
t('a swap by hand says what it meets in the other sport: the long or hard run already on that day',()=>meets(X));
t('…proved: looking at one sport only, the swap onto the long run\'s day says nothing',()=>broken('one sport only','start-plan.js',"&&busy[at(m)]?{","&&0?{",meets));
t('…proved: looking at the day itself only, a swap that lands beside the long run says nothing',()=>broken('the day beside is not looked at','start-plan.js',"meets=on||near;","meets=on;",meets));
const stop=Y=>{
  const day=person(Y,{});const p=RUN(Y,[1,3,6]), x=Y.prepEntries(p).find(e=>e.date===day(3));ok(x,'ASSUMPTION BROKEN: no Thursday run');
  ok(Y.calMove(x.id,day(4)),'ASSUMPTION BROKEN: not moved');Y.save();
  const q=Y.prepStop(p.id), left=Y.calList().filter(e=>e.prep&&e.prep.id===p.id&&!e.off&&e.date>=T&&e.kind!=='race');
  eq(left.map(e=>e.date),[],'workouts of the stopped plan still on the calendar');eq(q.hand,[x.id]);
  Y.prepBack(p.id,q.hand);ok(Y.stpOn('run')&&Y.calGet(x.id).date===day(4)&&!Y.calGet(x.id).off,'undo did not bring the moved workout back on its day');
};
t('stopping a plan takes the workout moved by hand off the calendar too, as the question says; undo brings it back on its day',()=>stop(X));
t('…proved: stopped the old way, the run moved to Friday stays on the calendar',()=>broken('hand-moved stay','prep.js',"hand.forEach(function(i){ST.cal[i]=Object.assign({},ST.cal[i],{off:true,at:at})});","",stop));

console.log('a hard workout gives way to the other plan');
/* Expected, by the rule: the second plan of every one of the sixty people has no hard workout on a day where the first
   plan holds its longest or a hard one, nor on the day before or after one. Read off the plans' own rows. */
const nextTo=(Y,d,o)=>!!(o[d]||o[Y.addDays(d,-1)]||o[Y.addDays(d,1)]);
function gives(Y){
  let seen=0;
  PEOPLE.forEach(P=>{person(Y,P);const M=made(Y,P), second=P.order==='bike'?M.run:M.bike, first=P.order==='bike'?M.bike:M.run, a=heavy(Y,first), b=heavy(Y,second);
    Object.keys(b).forEach(d=>{if(b[d]!=='hard')return;seen++;ok(!nextTo(Y,d,a),'person '+P.id+': a hard one of the second plan on '+d+', on or beside '+JSON.stringify([-1,0,1].map(n=>a[Y.addDays(d,n)]||''))+' of the first')})});
  return seen;
}
t('sixty people: the second plan has no hard workout on the day of the first plan\'s long or hard one, nor beside it',()=>{const n=gives(X);ok(n>=100,'too few hard workouts left to prove anything: '+n)});
t('…proved: with the old price of a shared day (30 and 8), a hard one stands on or beside the other\'s',()=>broken('old price of a shared day','start-plan.js',"(heavy(a.on)?120:0)+(heavy(a.before)||heavy(a.after)?105:0)","(heavy(a.on)?30:0)+(heavy(a.before)||heavy(a.after)?8:0)",gives));
/* The fast workouts of a week are one count for all sports: 1 for a beginner, 2 for the middle level, 3 for the
   experienced (WEEK_HARD_CAP), by the higher level of the person's two plans. Counted here per calendar week off both plans' rows; hard = not easy and not the longest. */
function cap(Y){
  let most=0;
  PEOPLE.forEach(P=>{person(Y,P);const M=made(Y,P), rank=['new','mid','adv'], lv=rank[Math.max(rank.indexOf(M.run.level),rank.indexOf(M.bike.level))], top={new:1,mid:2,adv:3}[lv], n={};
    ok(top>0,'ASSUMPTION BROKEN: level '+lv);
    [M.run,M.bike].forEach(p=>{const h=heavy(Y,p);Object.keys(h).forEach(d=>{if(h[d]==='hard'){const w=Y.weekStart(d);n[w]=(n[w]||0)+1}})});
    /* the first plan was made alone and may hold its own two; the second adds only what is left */
    const own={};const f=heavy(Y,P.order==='bike'?M.bike:M.run);Object.keys(f).forEach(d=>{if(f[d]==='hard'){const w=Y.weekStart(d);own[w]=(own[w]||0)+1}});
    Object.keys(n).forEach(w=>{most=Math.max(most,n[w]);ok(n[w]<=Math.max(top,own[w]||0),'person '+P.id+' ('+lv+'): '+n[w]+' fast workouts in the week of '+w+', the level takes '+top+', the first plan alone had '+(own[w]||0))})});
  return most;
}
t('sixty people: the second plan adds fast workouts only up to the level\'s count for the week, all sports together',()=>{const m=cap(X);ok(m>=2,'no week with two fast workouts: nothing was tested ('+m+')')});
/* The count by itself, with a free day for the fast run. A beginner in both: two rides a week (15 and 24 km) for fourteen
   weeks, 3 km runs twice a week for four; one fast workout a week for all sports together. The ride plan (Mon, Thu, Sun)
   has its fast ride on Thursday from its fifth week. The run plan (Tue, Fri, Sat) comes second, and Tuesday is clear of
   the ride's days. Nothing was agreed, so the ride's fast one is the week's one: no week has both. */
const fastOf=(Y,p)=>{const h=heavy(Y,p);return Object.keys(h).filter(d=>h[d]==='hard')};
function capNew(Y){
  Y.fresh(T);const S=Y.ST, day=n=>Y.addDays(T,n);S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:day(-1),kg:80}];
  for(let w=1;w<=14;w++)[[3,15],[6,24]].forEach(([d,k],i)=>S.activities.push({id:'b'+w+i,type:'bike',date:day(-7*w+d),dist:k,dur:k*2.6,hr:140,source:'manual'}));
  for(let w=1;w<=4;w++)[[1,3],[4,3]].forEach(([d,k],i)=>S.activities.push({id:'r'+w+i,type:'run',date:day(-7*w+d),dist:k,dur:k*7,hr:140,source:'manual'}));
  const b=BIKE(Y,[0,3,6],{km:60}), r=RUN(Y,[1,4,5],{km:5,size:'easy'});ok(b&&r,'ASSUMPTION BROKEN: no plans');eq([b.level,r.level],['new','new'],'ASSUMPTION BROKEN: levels');
  const fb=fastOf(Y,b), ride={};fb.forEach(d=>{ride[Y.weekStart(d)]=1});ok(fb.length>=8,'ASSUMPTION BROKEN: fewer than eight fast rides');
  fastOf(Y,r).forEach(d=>{if(ride[Y.weekStart(d)])throw new Error('a fast run on '+d+' in a week that already holds the fast ride: two for a beginner')});
}
t('two beginner plans: the fast ride is the week\'s one fast workout, no fast run is added on the free Tuesday',()=>capNew(X));
t('…proved: counted per plan, the beginner gets a fast run on Tuesday beside the fast ride',()=>broken('fast workouts counted per plan','start-plan.js',"nh0=Math.min(fastLeft,","nh0=Math.min(9,",capNew));

/* The two beginners again: the ride plan has its longest on Sundays. A run plan counted from a Monday is told about the
   Sunday before it too, so that nothing fast lands on the Monday after. T is a Monday; the plan's second week begins T+7. */
function sundayBefore(Y){
  capNew(Y);const mon=Y.addDays(T,7), sun=Y.addDays(T,6);eq(Y.wdOf(sun),6,'ASSUMPTION BROKEN: not a Sunday');
  const h=heavy(Y,Y.stpOn('bike'));eq(h[sun],'long','ASSUMPTION BROKEN: the ride\'s longest is not on '+sun);
  eq(Y.wkoFor('run',mon,Y.addDays(mon,27)).busy[sun],'long','what the run plan is told of the Sunday before its week:');
}
t('a plan counted from a Monday sees the other plan\'s Sunday before it',()=>sundayBefore(X));
t('…proved: when the look starts on the Monday, that Sunday is not seen',()=>broken('the day before the first week is not seen','one-week.js',"busy:wkoBusy(sport,addDays(from,-1),to),calm:","busy:wkoBusy(sport,from,to),calm:",sundayBefore));

console.log('two plans take turns, when the person says so');
/* The same two beginners. The run plan has no fast run in any week of the fast ride: from the week of 11 Jan that is
   more than three weeks running. By the rule nothing changes by itself: either plan asks once, with the fast workouts both
   hold now and would hold. Whose week it is, worked out here: both starts are on one day, so the ride plan ("bike" before
   "run") has the even weeks counted from Monday 5 Jan 2026 and the run plan the odd ones.
   After "Take turns", from next Monday on: a fast ride only in even weeks, a fast run only in odd weeks, no week with
   both; the run has fast runs now, the ride still has some; the size of no week changes. Undo puts both plans back as
   they were; "Keep as planned" is not asked again, on either plan. */
const weekNo=d=>Math.round((Date.parse(X.weekStart(d)+'T12:00:00Z')-Date.parse('2026-01-05T12:00:00Z'))/6048e5);
function turns(Y){
  capNew(Y);const next=Y.addDays(T,7), kms=p=>p.weeks.map(w=>Y.stpKm(w)), after=l=>l.filter(d=>d>=next);
  const b0=Y.stpOn('bike'), r0=Y.stpOn('run'), fb0=after(fastOf(Y,b0)), fr0=after(fastOf(Y,r0)), snap=JSON.stringify([b0.weeks,r0.weeks]);
  const a=Y.wkoTurns(r0);ok(a,'the run plan does not ask');eq([a.k,a.dry,a.was.run,a.was.bike],['turns','run',fr0.length,fb0.length],'what is asked:');ok(a.n>=3,'weeks without: '+a.n);
  const a2=Y.wkoTurns(b0);ok(a2&&a2.key===a.key,'the ride plan does not ask the same question');
  eq(JSON.stringify([Y.stpOn('bike').weeks,Y.stpOn('run').weeks]),snap,'asking changed a plan:');
  const u=Y.wkoApply(r0,a);ok(u,'nothing applied');
  const b1=Y.stpOn('bike'), r1=Y.stpOn('run'), fb=after(fastOf(Y,b1)), fr=after(fastOf(Y,r1));
  fb.forEach(d=>ok(weekNo(d)%2===0,'a fast ride on '+d+', a week of the run'));fr.forEach(d=>ok(weekNo(d)%2!==0,'a fast run on '+d+', a week of the ride'));
  ok(fr.length>fr0.length&&fr.length>=2,'the run plan gained no fast work: '+fr0.length+' -> '+fr.length);ok(fb.length>=2&&fb.length<fb0.length,'the ride plan: '+fb0.length+' -> '+fb.length);
  eq([a.will.run,a.will.bike],[fr.length,fb.length],'the card said what would be:');
  eq(kms(b1),kms(b0),'the size of the ride weeks:');
  eq(Y.wkoTurns(Y.stpOn('run')),null,'asked again after yes:');
  ok(Y.wkoUndo(u),'nothing undone');eq(JSON.stringify([Y.stpOn('bike').weeks,Y.stpOn('run').weeks]),snap,'after Undo:');eq([Y.stpOn('bike').turns,Y.stpOn('run').turns],[false,false],'after Undo, agreed:');
  /* the plan's page asks it after everything about health, a start and the week's size: here nothing else is open */
  const pg=Y.stpAsk(Y.stpOn('run'));ok(pg&&pg.k==='turns','the plan page does not ask: '+JSON.stringify(pg&&pg.k));
  Y.wkoLeave(Y.wkoTurns(Y.stpOn('bike')));eq([Y.wkoTurns(Y.stpOn('bike')),Y.wkoTurns(Y.stpOn('run'))],[null,null],'after "as planned":');
}
t('a plan with no fast workout for weeks beside the other: asked once with what is and what would be; yes makes them take turns by week, Undo puts both back',()=>turns(X));
/* Whose week, by the calendar. Monday 1 Feb 2027 is 56 weeks after Monday 5 Jan 2026 (even), 8 Feb is 57 (odd). A run
   to 13 Feb beside a ride to 20 Jun: the run starts sooner and has the even weeks, the ride the odd ones. The week of
   15 Feb begins after the run's start: the ride has every week again. */
function whose(Y){
  const run={sport:'run',to:'2027-02-13'}, ride={sport:'bike',to:'2027-06-20'};
  eq([Y.wkoTurn('run',run.to,ride,'2027-02-01'),Y.wkoTurn('bike',ride.to,run,'2027-02-01')],[true,false],'the week of 1 Feb:');
  eq([Y.wkoTurn('run',run.to,ride,'2027-02-08'),Y.wkoTurn('bike',ride.to,run,'2027-02-08')],[false,true],'the week of 8 Feb:');
  eq([Y.wkoTurn('bike',ride.to,run,'2027-02-15'),Y.wkoTurn('bike',ride.to,run,'2027-02-22')],[true,true],'after the run\'s start:');
  eq(Y.wkoTurn('bike',ride.to,null,'2027-02-01'),true,'with no other plan:');
}
t('whose week it is: the nearer start has the even weeks, the other the odd ones, and after the first start every week is the later plan\'s own',()=>whose(X));
t('…proved: when the other plan\'s start is not looked at, the later plan keeps giving up every second week after it',()=>broken('the weeks after the other start','one-week.js',"if(!rival||weekFrom>rival.to)return true;","if(!rival)return true;",whose));
t('…proved: when a plan that agreed keeps its fast work every week, both stand in one week',()=>broken('agreed turns are not kept','start-plan.js',"fastLeft=theirWeek?0:Math.max(0,","fastLeft=Math.max(0,",turns));
t('…proved: when the weeks without fast work are not counted, nothing is asked',()=>broken('the dry weeks are not counted','one-week.js',"n=Math.max(dp,dq); if(n<WKO.DRY)return null;","n=0; if(n<WKO.DRY)return null;",turns));
t('…proved: when the plan page leaves the question out, nobody is asked',()=>broken('the page does not ask','start-plan.js',"wkoAsk(p,['cut','pull','turns'])","wkoAsk(p,['cut','pull'])",turns));
t('…proved: when Undo forgets the other plan, it stays changed',()=>broken('Undo forgets the other plan','one-week.js',"(u.more||[]).forEach(m=>{const o=prepGet(m.p);if(o&&o.v===m.v)prepRebuild(o.id,m.was)});","",turns));

console.log('where the longest stands, said before the plan is made');
/* Ride on Tue, Thu, Sun (longest Sunday). A run asked for Mon, Wed, Sun: the longest would be Sunday; it goes to a working
   day, and Saturday (free in both, not chosen) is offered. With Saturday chosen it is Saturday and nothing more is offered.
   Asked for on Sunday in so many words, it stands on Sunday every week. */
function longSay(Y){
  person(Y,{run:[0,2,6],bike:[1,3,6]});ok(BIKE(Y,[1,3,6]),'ASSUMPTION BROKEN: no ride plan');
  const date=Y.addDays(Y.weekStart(Y.today()),111), L=Y.wkoLongAt('run',[0,2,6],date);
  ok(L,'nothing is said though Sunday is taken by the long ride');eq([L.was,L.hit,L.add],[6,'long',5],'would be Sunday, taken by a long one, Saturday offered:');ok(L.on<5&&L.on!==6,'the longest stands on '+L.on);
  const L2=Y.wkoLongAt('run',[0,2,5,6],date);eq([L2.on,L2.was,L2.add],[5,6,null],'with Saturday chosen:');
  eq(Y.wkoLongAt('run',[0,2,4],date),null,'no shared day, nothing to say:');
  const p=RUN(Y,[0,2,6],{longOn:6});ok(p,'ASSUMPTION BROKEN: no run plan');eq(p.longOn,6,'the choice is kept in the plan:');
  const h=heavy(Y,p), longs=Object.keys(h).filter(d=>h[d]==='long');ok(longs.length>=10,'ASSUMPTION BROKEN: '+longs.length+' long runs');
  longs.forEach(d=>eq(Y.wdOf(d),6,'the long run of '+d+' on weekday'));
}
t('Sunday taken by the long ride: the run\'s longest goes elsewhere, Saturday is offered, and "both on Sunday" is kept as chosen',()=>longSay(X));
t('…proved: when the choice is not carried into the plan, the long run leaves Sunday',()=>broken('the choice of the day is dropped','start-plan.js',"q.longOn!=null&&q.days.indexOf(q.longOn)>=0?{longOn:q.longOn}:{}","{}",longSay));
t('…proved: when the other plan is not looked at, nothing is said',()=>broken('the other plan is not read for the line','one-week.js',"B=stpBusyDays(wkoBusy(sport,stpFrom(),date)), was=","B=stpBusyDays({}), was=",longSay));

console.log('the gym looks ahead');
/* A person with a Lower / Upper program and nothing trained this week: by the order of the program today is Lower.
   By the rule: a long or hard run tomorrow, or a start within two days, sends Lower behind Upper and says what the legs
   are kept for; an easy run tomorrow, a long run the day after tomorrow, a start in three days and a swim change nothing. */
function ahead(Y){
  const set=put=>{Y.fresh(T);const S=Y.ST;S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:Y.addDays(T,-1),kg:80}];
    const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
    const m=Y.newMeso({name:'LU',weeks:5,start:T,goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',['s_back_squat','s_romanian_deadlift','s_standing_calf_raise']),mk('Upper',['s_bench_press','s_barbell_row','s_overhead_press'])]});
    S.mesos=[m];Y.activateMeso(m);if(put)ok(Y.calPut(put),'ASSUMPTION BROKEN: the entry was not taken');Y.save();
    const r=Y.weekRecDay(m,Y.mesoWeek(m));return[r.day,r.ahead?r.ahead.kind+(r.ahead.moved?' moved':''):'']};
  const D=n=>Y.addDays(T,n);
  eq(set(null),[0,''],'ASSUMPTION BROKEN: with nothing ahead today is not Lower:');
  eq(set({date:D(1),sport:'run',kind:'long',dur:100,name:''}),[1,'long moved'],'a long run tomorrow:');
  eq(set({date:D(2),sport:'run',kind:'race',dist:10,name:''}),[1,'race moved'],'a start in two days:');
  eq(set({date:D(0),sport:'run',kind:'long',dur:100,name:''}),[1,'long moved'],'a long run today, not run yet:');
  eq(set({date:D(1),sport:'run',kind:'easy',dur:40,name:''}),[0,''],'an easy run tomorrow:');
  eq(set({date:D(2),sport:'run',kind:'long',dur:100,name:''}),[0,''],'a long run in two days:');
  eq(set({date:D(3),sport:'run',kind:'race',dist:10,name:''}),[0,''],'a start in three days:');
  eq(set({date:D(1),sport:'swim',kind:'long',dur:60,name:''}),[0,''],'a long swim tomorrow:');
}
t('leg day goes behind when a long run stands tomorrow or a start within two days, and says why; an easy run, a swim or a start in three days change nothing',()=>ahead(X));
/* The month's view lays the gym's coming days by the day chosen today. By the rule the legs are kept for tomorrow's long
   run only: a gym day that falls AFTER that run is laid in the program's order again. Monday 14 December, the person
   trains on Wednesdays and Fridays (not today, not tomorrow), a long run stands on Tuesday: Wednesday is Lower, the
   program's first day, as with no run at all. With the long run on Wednesday itself... that is the day card's matter. */
function aheadCal(Y){
  const lay=put=>{Y.fresh(T);const S=Y.ST;S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:Y.addDays(T,-1),kg:80}];
    const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
    const m=Y.newMeso({name:'LU',weeks:5,start:T,goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',['s_back_squat','s_romanian_deadlift','s_standing_calf_raise']),mk('Upper',['s_bench_press','s_barbell_row','s_overhead_press'])]});
    S.mesos=[m];Y.activateMeso(m);S.profile.day={train:{days:[2,4]},at:1};if(put)ok(Y.calPut(put),'ASSUMPTION BROKEN: the entry was not taken');Y.save();
    return Y.calGymForecast(m,Y.addDays(T,4)).map(o=>Y.wdOf(o.date)+':'+o.d)};
  eq(lay(null),['2:0','4:1'],'ASSUMPTION BROKEN: with nothing planned Wednesday is not Lower and Friday Upper:');
  eq(lay({date:Y.addDays(T,1),sport:'run',kind:'long',dur:100,name:''}),['2:0','4:1'],'a long run on Tuesday, the gym on Wednesday:');
}
t('in the calendar a gym day that falls after tomorrow\'s long run keeps the program\'s order',()=>aheadCal(X));
t('…proved: when the calendar takes today\'s choice whatever the date, Wednesday loses its leg day to a run that is behind by then',()=>broken('the calendar ignores when the gym day falls','calendar.js',"if(f>ah0.date)r0=weekRecDay(m,w,now,{noAhead:true})","",aheadCal));
t('…proved: when the gym does not look ahead, Lower is offered on the eve of the long run',()=>broken('the gym does not look ahead','week-flow.js',"(tired.length+kept(i).filter(k=>!rec[k]).length)/all.length","tired.length/all.length",ahead));

/* The same Lower / Upper program on Thursday 17 Dec, Upper done on Monday: only Lower is open, and by the rhythm of two
   workouts a week (days 1 and 4) Thursday is a day to train. By the rule: with a run start tomorrow the gym rests today
   and tomorrow (the next workout in 2 days); with the start today, run already or not, it rests today (in 1 day); a
   start in two days leaves Lower on offer with the line about the legs. With both days open and a start tomorrow or
   today, Upper is the day. [day offered, the gym rests, the day card says rest, days to the next workout] */
function raceRest(Y){
  const set=(upperDone,put,ran)=>{Y.fresh(Y.addDays(T,3));const S=Y.ST;S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:T,kg:80}];
    const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
    const m=Y.newMeso({name:'LU',weeks:5,start:T,goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',['s_back_squat','s_romanian_deadlift','s_standing_calf_raise']),mk('Upper',['s_bench_press','s_barbell_row','s_overhead_press'])]});
    S.mesos=[m];Y.activateMeso(m);if(upperDone)S.sessions.push({id:'u1',mesoId:m.id,week:1,dayIdx:1,date:T,exercises:[]});
    if(put)ok(Y.calPut(put),'ASSUMPTION BROKEN: the entry was not taken');
    if(ran)S.activities.push({id:'rc',type:'run',date:Y.today(),dist:10,dur:50,hr:170,source:'manual'});Y.save();
    const w=Y.mesoWeek(m), r=Y.weekRecDay(m,w), P=Y.planToday(m,w);return[r.day,!!r.rest,P.rest,P.left]};
  const D=n=>Y.addDays(T,3+n), race=n=>({date:D(n),sport:'run',kind:'race',dist:10,name:''});
  eq(set(true,null),[0,false,false,0],'ASSUMPTION BROKEN: with no start, Thursday is not a day for Lower:');
  eq(set(true,race(1)),[0,true,true,2],'only Lower open, a start tomorrow:');
  eq(set(true,race(0)),[0,true,true,1],'only Lower open, a start today:');
  eq(set(true,race(0),true),[0,true,true,1],'only Lower open, the start run this morning:');
  eq(set(true,race(2)),[0,false,false,0],'only Lower open, a start in two days:');
  eq(set(false,race(1)),[1,false,false,0],'both open, a start tomorrow:');
  eq(set(false,race(0),true),[1,false,false,0],'both open, the start run this morning:');
}
/* The calendar lays the gym's open days by the same rule. Thursday 17 Dec, Upper done, Lower open. With no start Lower is
   laid on today. With a run start on Friday it is laid neither on Thursday nor on Friday; with both days open and a start
   on Friday, Thursday holds Upper. [the date of Lower, the date of Upper] */
function raceCal(Y){
  const set=(upperDone,n)=>{Y.fresh(Y.addDays(T,3));const S=Y.ST;S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:T,kg:80}];
    const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});
    const m=Y.newMeso({name:'LU',weeks:5,start:T,goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',['s_back_squat','s_romanian_deadlift','s_standing_calf_raise']),mk('Upper',['s_bench_press','s_barbell_row','s_overhead_press'])]});
    S.mesos=[m];Y.activateMeso(m);if(upperDone)S.sessions.push({id:'u1',mesoId:m.id,week:1,dayIdx:1,date:T,exercises:[]});
    /* every day of the week is a day the person may train on */
    for(let i=0;i<14;i++)Y.setPlanDay(Y.addDays(T,i),true);
    if(n!=null)ok(Y.calPut({date:Y.addDays(T,3+n),sport:'run',kind:'race',dist:10,name:''}),'ASSUMPTION BROKEN: the start was not taken');Y.save();
    const f=Y.calGymForecast(m,Y.addDays(T,13)).filter(x=>x.w===1), at=d=>(f.find(x=>x.d===d)||{}).date||null;return[at(0),at(1)]};
  const thu=Y.addDays(T,3), fri=Y.addDays(T,4), sat=Y.addDays(T,5);
  eq(set(true,null),[thu,null],'ASSUMPTION BROKEN: with no start Lower is not laid on Thursday:');
  eq(set(true,1),[sat,null],'only Lower open, a start on Friday:');
  eq(set(false,1),[sat,thu],'both open, a start on Friday:');
  eq(set(true,2),[thu,null],'only Lower open, a start on Saturday:');
}
t('the calendar lays no leg day on the day of a start or the day before: Upper takes the date, or nothing does',()=>raceCal(X));
t('…proved: laid in the program\'s order, Lower stands on the eve of the start',()=>broken('the calendar lays days in order whatever stands ahead','calendar.js',"const k=pool.findIndex(d=>!legsShut(d,at));","const k=0;",raceCal));
t('a start today or tomorrow: the gym offers no leg day — Upper where it is open, a day of rest where only Lower is left',()=>raceRest(X));
t('…proved: when leg days are not taken out, Lower is offered on the eve of the start',()=>broken('leg days stay on offer before a start','week-flow.js',"const free=rn?open.filter(i=>!kept(i).length):open,","const free=open,",raceRest));
t('…proved: when the day card is not told, it says go on the eve of the start',()=>broken('the day card is not told','week-flow.js',"rr=d===today()?weekRaceRest(m,w):null;","rr=null;",raceRest));
t('…proved: when a start already run is forgotten, Lower is back on offer that evening',()=>broken('a start already run is forgotten','one-week.js',"x.kind==='race'&&x.sport!=='gym'&&x.date>=T&&x.date<=tm)","x.kind==='race'&&x.sport!=='gym'&&x.date>T&&x.date<=tm)",raceRest));

console.log('the diet and the sets');
/* A Lower / Upper program in its first week, quads and chest at one set a week (under MEV), three workouts done.
   On maintenance the weekly report offers to add sets to both. On a fast cut (0.875 % a week, over the 0.75 line) the
   diet rule holds sets, and the report offers none. */
function setsUp(Y){
  const ups=phase=>{person(Y,{gym:true,phase:phase,preset:'fast'});const m=Y.ST.mesos[0];Y.activateMeso(m);Y.save();
    const f={volume:['quads','chest'].map(k=>({m:k,v:1,mev:Y.lm(k).mev,mrv:Y.lm(k).mrv})),sessions:{done:3},easy:[],to:'2000-01-01'};
    return[].concat(...Y.weeklyDecisions(f).filter(d=>d.kind==='setsUp').map(d=>d.items.map(i=>i.m))).sort()};
  eq(ups('maintain'),['chest','quads'],'ASSUMPTION BROKEN: on maintenance the report does not add sets:');
  ok(Y.dietSetsRule()===null,'ASSUMPTION BROKEN: a diet rule on maintenance');
  const c=ups('cut');ok((Y.dietSetsRule()||{}).hold,'ASSUMPTION BROKEN: the fast cut does not hold sets');eq(c,[],'on a fast cut:');
}
t('the weekly report never offers to add sets while the diet rule holds them; on maintenance it does',()=>setsUp(X));
t('…proved: with the diet rule not asked, the report adds sets on a fast cut',()=>broken('the diet rule is not asked','weekly.js',"(dietSetsRule()||{}).hold?[]:f.volume","f.volume",setsUp));

console.log('the longest beside a leg day');
/* By the rule: the longest of a week that stands on a leg day of the gym program, or the day after one, carries the same
   mark a hard workout there carries. Leg days are read off the plan's own record of the program (p.gym.legs); "the day
   after" is worked out here. Every person with a gym program, both plans. */
function legLong(Y){
  let on=0;
  PEOPLE.filter(P=>P.gym).forEach(P=>{person(Y,P);const M=made(Y,P);[M.run,M.bike].forEach(p=>{const legs=(p.gym||{}).legs||[], beside=d=>legs.some(x=>x===d||(x+1)%7===d);
    p.weeks.forEach(w=>w.slots.forEach(s=>{if(s.k!=='long')return;if(beside(s.d))on++;eq(!!s.leg,beside(s.d),'person '+P.id+', week '+w.w+', the longest on weekday '+s.d+', leg days '+legs+':')}))})});
  ok(on>=10,'ASSUMPTION BROKEN: too few long ones beside a leg day to prove anything: '+on);
}
t('the longest on a leg day or the day after is marked like a hard one there, and nowhere else',()=>legLong(X));
t('…proved: marked as before, the longest beside a leg day says nothing',()=>broken('the longest is not marked','start-plan.js',"if(stpLeg(end.d,legs))end.leg=true;","",legLong));

console.log('a cut and a plan that pull apart');
/* A slow cut (0.5 % a week: no hard cut, so the smaller-plan offer is silent) and a half marathon (21.1 km, over the 10 km
   line of a long start). Sixteen weeks before the start nothing is said; from eight weeks before it the plan says so
   once, with the weeks left: 111 days on 14 Dec is the 4 April; on 8 Feb it is 55 days, 8 weeks; on 1 Feb 62 days, 9 weeks.
   A 10 km plan says nothing at any time; on maintenance nothing; "as planned" ends it. */
function pull(Y){
  const mk=(km,phase)=>{person(Y,{phase:'maintain'});const p=RUN(Y,[1,3,6],{km:km});ok(p,'ASSUMPTION BROKEN: no plan for '+km);
    p.weeks.forEach(w=>w.slots.forEach(s=>Y.ST.activities.push({id:'d'+w.w+s.d,type:'run',date:Y.addDays(w.from,s.d),dist:s.km,dur:s.min,hr:140,source:'manual'})));
    if(phase!=='maintain')Y.startPhase({kind:phase,preset:'slow'});Y.save();return p};
  const at=(d,km,phase)=>{mk(km,phase);Y.at(d);const a=Y.wkoPull(Y.stpOn('run'));return a?[a.why,a.weeks]:null};
  eq(at(Y.addDays(T,1),21.1,'cut'),null,'sixteen weeks before:');
  eq(at('2027-02-01',21.1,'cut'),null,'nine weeks before:');
  eq(at('2027-02-08',21.1,'cut'),['last',8],'eight weeks before:');
  eq(at('2027-02-08',21.1,'maintain'),null,'on maintenance:');
  eq(at('2027-02-08',10,'cut'),null,'a 10 km start:');
  mk(21.1,'cut');Y.at('2027-02-08');const a=Y.wkoPull(Y.stpOn('run'));Y.wkoLeave(a);eq(Y.wkoPull(Y.stpOn('run')),null,'after "as planned":');
}
t('a cut in the last eight weeks before a half marathon is said once with the weeks left; earlier, on maintenance or before a 10 km start nothing is said',()=>pull(X));
t('…proved: with the weeks not counted, nothing is said eight weeks before the start',()=>broken('the last weeks are not counted','one-week.js',"last=long&&p.to>=T&&weeks<=WKO.LAST;","last=false;",pull));

console.log('a recount keeps the rhythm of lighter weeks');
/* By the rule: outside the taper a plan never has more than three full weeks in a row. A ride plan made on 14 Dec has
   its first lighter week from 4 Jan. On the Friday of that week (8 Jan) a run plan is made, and Recount is pressed on the
   ride plan the same day: three full weeks stand behind it, so the week it is pressed in stays the lighter one however
   the run plan's lighter weeks fall. Counted here off the weeks themselves. */
function rhythm(Y){
  person(Y,{});const a=BIKE(Y,[2,4,5]);ok(a,'ASSUMPTION BROKEN: no ride plan');
  eq(a.weeks.slice(0,4).map(w=>!!w.light),[false,false,false,true],'ASSUMPTION BROKEN: the ride plan\'s first lighter week is not its fourth:');
  const fri=Y.addDays(T,25);Y.at(fri);
  /* the weeks between were run and ridden as usual, the rides as the plan had them */
  for(let w=0;w<4;w++){[[1,8],[3,8],[6,14]].forEach(([d,k])=>{if(7*w+d<25)Y.ST.activities.push({id:'nr'+w+d,type:'run',date:Y.addDays(T,7*w+d),dist:k,dur:k*6,hr:140,source:'manual'})});
    a.weeks[w].slots.forEach(s=>{if(7*w+s.d<25)Y.ST.activities.push({id:'nb'+w+s.d,type:'bike',date:Y.addDays(T,7*w+s.d),dist:s.km,dur:s.min,hr:140,source:'manual'})})}
  Y.ST.activities.sort((x,y)=>x.date<y.date?1:-1);Y.save();
  ok(RUN(Y,[1,3,6]),'ASSUMPTION BROKEN: no run plan on 8 Jan');
  const x=Y.stpAgain(Y.stpOn('bike'),{});ok(x&&x.b,'ASSUMPTION BROKEN: no recount');
  let run=0;x.patch.weeks.forEach(w=>{if(w.light||w.phase==='taper')run=0;else if(++run>3)throw new Error(run+' full weeks in a row at '+w.from+': '+x.patch.weeks.slice(0,9).map(w=>w.light?'L':'f').join(''))});
}
t('Recount pressed in a plan\'s lighter week, with another plan made that day: never more than three full weeks in a row',()=>rhythm(X));
t('…proved: when the recount forgets the full weeks behind it, four and more stand in a row',()=>broken('the recount forgets the weeks behind','start-plan.js',"fullRun=o.fullRun||0;","fullRun=0;",rhythm));

/* Someone who began riding five weeks ago: one 40 km ride in each of the first two weeks, then three weeks of 35 + 35 + 60
   = 130 km. The usual week on 14 Dec is the mean of the last four: (40 + 130 × 3) / 4 = 107.5 km, and the plan's first week
   is 115 km. It is ridden to the letter. On Tuesday of week 2 the mean of four weeks has become (130 × 3 + 115) / 4 = 126 km,
   above the week just done. By S401 a full week of the middle size is at most 7 % or 6 km over the last full one,
   whichever is more: max(115 × 1.07, 115 + 6) = 123.05 km. Recount pressed: week 2 is over 115 and not over 123.05. */
function grows(Y){
  Y.fresh(T);const S=Y.ST, day=n=>Y.addDays(T,n);S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:day(-1),kg:80}];
  const add=(id,d,k)=>S.activities.push({id:id,type:'bike',date:day(d),dist:k,dur:k*2.4,hr:140,source:'manual'});
  [-5,-4].forEach(w=>add('a'+w,7*w+5,40));[-3,-2,-1].forEach(w=>[[1,35],[3,35],[5,60]].forEach(([d,k])=>add('b'+w+d,7*w+d,k)));
  S.activities.sort((a,b)=>a.date<b.date?1:-1);Y.save();
  const p=BIKE(Y,[1,3,5]);ok(p,'ASSUMPTION BROKEN: no plan');eq(p.base.week.v,107.5,'ASSUMPTION BROKEN: the usual week');
  const w1=p.weeks[0].slots.reduce((n,s)=>n+s.km,0);eq(w1,115,'ASSUMPTION BROKEN: the first week');
  p.weeks[0].slots.forEach(s=>add('w1'+s.d,s.d,s.km));S.activities.sort((a,b)=>a.date<b.date?1:-1);Y.save();
  Y.at(day(8));const a=Y.stpAgain(Y.stpOn('bike'),{});ok(a&&a.b,'ASSUMPTION BROKEN: no recount');
  const w2=a.patch.weeks[1].slots.reduce((n,s)=>n+s.km,0);
  ok(w2>115,'week 2 does not grow: '+w2);ok(w2<=123.05,'week 2 after the recount is '+w2+' km after a week of 115: over 123.05');
}
t('Recount pressed in the plan\'s second week: the next week is not more than the step over the week just done',()=>grows(X));
t('…proved: counted from the mean of four weeks where it is higher, week 2 jumps past the step',()=>broken('the mean of four weeks over the week held','start-plan.js',"if(begun){const held=stpHeld(p,mon);if(held>0)B.week=held}","if(begun)B.week=Math.max(B.week,stpHeld(p,mon));",grows));

/* The coach's card "Fewer sets than MEV". A Lower / Upper program with one set of each movement: every muscle it trains
   is far under its MEV. By the rule: on maintenance the card advises adding sets; on a fast cut (0.875 % a week, over the
   0.75 line) the diet rule holds sets, so the same card says that sets are not added now and adds nothing. The words are
   read by their key: this box holds no strings, so a text comes back as its key. */
function coachHold(Y){
  const card=phase=>{person(Y,{gym:true,phase:phase,preset:'fast'});
    const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:1,repLow:6,repHigh:10}))});
    const m=Y.newMeso({name:'LU1',weeks:5,start:T,goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',['s_back_squat','s_romanian_deadlift','s_standing_calf_raise']),mk('Upper',['s_bench_press','s_barbell_row','s_overhead_press'])]});
    Y.ST.mesos=[m];Y.activateMeso(m);Y.save();
    const c=Y.coach().find(x=>x.code==='undermev');ok(c,'ASSUMPTION BROKEN: no card about too few sets on '+phase);return c.p};
  const calm=card('maintain');ok(/^coach\.undermevP(Run|Wk)/.test(calm),'ASSUMPTION BROKEN: on maintenance the card does not advise adding: '+calm);
  ok(Y.dietSetsRule()===null,'ASSUMPTION BROKEN: a diet rule on maintenance');
  const cut=card('cut');ok((Y.dietSetsRule()||{}).hold,'ASSUMPTION BROKEN: the fast cut does not hold sets');
  eq(cut,'coach.undermevPHold','the card on a fast cut says:');
}
t('"Fewer sets than MEV" on a fast cut: the coach does not advise adding sets, it says they are held',()=>coachHold(X));
t('…proved: when the coach does not ask the diet rule, it advises adding sets on a fast cut',()=>broken('the coach does not ask the diet rule','coach.js',"p:(typeof WKO_ON==='object'&&WKO_ON.diet)&&(dietSetsRule()||{}).hold?t('coach.undermevPHold'):t(","p:t(",coachHold));

console.log('food and an illness');
/* A runner and rider with both plans, Monday. Tuesday holds a planned run: fed as a workout day. With an illness marked
   on Monday, Monday and every coming day of the week are rest days for food, said as 'ill'; "better" brings Tuesday back. */
function illFood(Y){
  person(Y,{phase:'maintain'});ok(RUN(Y,[1,3,6]),'ASSUMPTION BROKEN: no plan');const tue=Y.addDays(T,1), was=Y.fuelDayWhy(tue);
  ok(was.kind!=='rest'&&was.src==='plan','ASSUMPTION BROKEN: Tuesday is not a planned workout day for food: '+JSON.stringify(was));
  Y.illStart();Y.save();
  for(let i=0;i<7;i++){const w=Y.fuelDayWhy(Y.addDays(T,i));eq([w.kind,w.src],['rest','ill'],'ill, day '+i+':')}
  Y.illEnd(Y.illNow());Y.save();eq(Y.fuelDayWhy(tue).kind,was.kind,'after "better":');
}
t('while an illness lasts no coming day is fed as a workout day; after "better" the planned run is one again',()=>illFood(X));
t('…proved: with the illness not read, Tuesday\'s planned run is fed as a workout while ill',()=>broken('food does not read the illness','fuel.js',"if(ill){want='rest';src='ill';min=0;load=0}","",illFood));

console.log('as shipped: what the owner has not seen is off');
/* The app as it ships, switches untouched. By the rule: only the gym's look ahead and its reason are on (Ivan's yes of 29 Dec); the plans still see each other when they
   are made (the picture the owner said yes to: no week with both longest on one day) and the gym offers no leg day on
   the day of a start and the day before; none
   of the week's questions is asked and no line about the longest day is given; a coming day is fed as before, by what
   was trained and by habit, never by the plan, and an illness changes no food day. */
function shipped(Z){
  eq(Object.keys(Z.WKO_ON).filter(k=>Z.WKO_ON[k]!==false),['why','ahead','verdict'],'switches on:');
  eq(sunday(Z),[],'both longest on a Sunday:');raceRest(Z);
  const {b}=old(Z);eq([Z.wkoAsk(b,['clash','total','cut','gym','pull','turns']),(Z.stpAsk(b)||{}).k==='clash',Z.wkoLongAt('run',[1,3,6],b.to)],[null,false,null],'asked:');
  person(Z,{phase:'maintain'});ok(RUN(Z,[1,3,6]),'ASSUMPTION BROKEN: no plan');const tue=Z.addDays(T,1);
  ok(Z.fuelDayWhy(tue).src!=='plan','Tuesday is fed by the plan: '+JSON.stringify(Z.fuelDayWhy(tue)));
  Z.illStart();Z.save();ok(Z.fuelDayWhy(tue).src!=='ill','an illness changed the food day');
}
t('with the switches as shipped: plans still keep apart, nothing new is asked, said or fed',()=>shipped(boot0(NAMES+',WKO_ON')));
[['ask','ask:false'],['food','food:false'],['ill','ill:false']].forEach(([k,from])=>t('…proved: with "'+k+'" switched on in the app, the shipped state is not what it should be',()=>{
  let hit=0;const Z=boot0(NAMES+',WKO_ON',(fn,src)=>{if(fn.indexOf('one-week.js')<0)return src;const out=src.split(from).join(k+':true');if(out!==src)hit++;return out});
  ok(hit===1,'the defect was not put back');let threw=false;try{shipped(Z)}catch(e){threw=true}ok(threw,'the check still passes: it proves nothing')}));

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
