/* OVERHUMAN — the plan to a start: running and cycling (domain/start-plan.js; Ivan, 25 Dec)
   The limits are checked by arithmetic of this file alone, from the workouts done and the plan as it lies on the calendar,
   over many random histories; the examples are worked out by hand, each beside its test.
     node test/start-plan.test.js [histories, 400] */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,addDays,weekStart,wdOf,thrSet,calList,calGet,calPut,calSet,calOff,calSkip,calPause,calPauseDo,calUndo,calWeekSummary,prepGet,prepList,prepStop,prepOff,prepRebuild,normalizePrep,ageClassNow,'+
  'stpBase,stpStop,stpSizes,stpMake,stpOn,stpAsk,stpAgain,stpNow,stpSplit,stpKm,stpGoal,stpPick,stpDone,stpOver,stpHeld,stpTune,stpFastMax,stpLast,stpSwaps,stpSwap,calUndo';
const T='2026-12-14';      // a Monday
let X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
/* `weeks` weeks behind `from`: [[weekday, km], …] each, at `pace` min a km */
function past(rows,weeks,o){
  o=Object.assign({sport:'run',pace:6,from:T},o);
  for(let w=0;w<weeks;w++)rows.forEach(([d,km],i)=>{const date=day(-7*(w+1)+d,o.from);X.ST.activities.push({id:o.sport+w+'-'+i,type:o.sport,date:date,dist:km,dur:km*o.pace,source:'garmin'})});
  X.ST.activities.sort((a,b)=>a.date<b.date?1:-1);
}
const RUN40=[[1,12],[3,12],[6,16]];
const ask=o=>Object.assign({sport:'run',km:42.2,date:'2027-04-04',days:[1,3,5,6]},o);

/* ---------- the limits, counted here ---------- */
const UP={run:{easy:[.05,1.5],mid:[.07,2],hard:[.10,3]},bike:{easy:[.05,4],mid:[.07,6],hard:[.10,9]}};
const secs=st=>st.reduce((s,x)=>s+(Array.isArray(x[1])?x[0]*secs(x[1]):x[0]==='work'?x[1]:0),0);
/* After thirty days of nothing there is no longest to add to: then the shortest workout (3 km, 12 by bike) is the most.
   done: [{date, km}]; p: {sport, size, days, date, weeks, full: the week it grows from, thr} -> the list of what is broken */
function broken(done,p){
  const bad=[], log=done.slice(), U=UP[p.sport][p.size], hardDays=[], longs=[]; let full=p.full;
  p.weeks.forEach((w,i)=>{
    /* another start on the way is run too: it holds the longest up, by no more than a tenth */
    (p.races||[]).filter(r=>r.date>=w.from&&r.date<=day(6,w.from)).forEach(r=>log.push({date:r.date,km:Math.min(r.km,1.1*Math.max(0,...log.filter(a=>a.date<r.date&&gap(a.date,r.date)<=30).map(a=>a.km)))}));
    const slots=w.slots.slice().sort((a,b)=>a.d-b.d); let km=0,min=0,hard=0; const seen={};
    slots.forEach(s=>{
      const date=day(s.d,w.from), top=Math.max(0,...log.filter(a=>a.date<date&&gap(a.date,date)<=30).map(a=>a.km));
      if(s.km>Math.max(top*1.1,log.some(a=>a.date<w.from&&gap(a.date,date)<=30)?0:p.sport==='run'?3:12)+1e-6)bad.push('week '+w.w+': '+s.k+' '+s.km+' km after '+top);
      if(p.days.indexOf(s.d)<0)bad.push('week '+w.w+': a day not chosen, '+s.d);
      if(seen[s.d])bad.push('week '+w.w+': two on one day');seen[s.d]=1;
      if(!(s.km>0)||!(s.min>0))bad.push('week '+w.w+': an empty workout '+J(s));
      if(gap(date,p.date)<2)bad.push('week '+w.w+': '+date+' is the start or the day before it');
      log.push({date:date,km:s.km});km+=s.km;min+=s.min;
      if(s.k==='long')longs.push(date);
      if(s.k==='tempo'||s.k==='int'){hardDays.push(date);
        /* metres of work back into seconds by the threshold and the middle of the range */
        const q=s.st.reduce((a,x)=>a+(Array.isArray(x[1])?x[0]*x[1].reduce((b,y)=>b+(y[0]==='work'?(y[4]==='m'?y[1]/(p.thr*(y[2]+y[3])/200):y[1]):0),0):x[0]==='work'?(x[4]==='m'?x[1]/(p.thr*(x[2]+x[3])/200):x[1]):0),0);
        hard+=q;if(!(q>0))bad.push('week '+w.w+': a hard day with no hard work')}
    });
    if(hard>min*60*.2+30)bad.push('week '+w.w+': hard '+Math.round(hard/60)+' of '+min+' min');
    if(km>Math.max(full*(1+U[0]),full+U[1])+1e-6)bad.push('week '+w.w+': '+km+' km after '+full);
    if(w.light&&km>full*.75+1e-6)bad.push('light week '+w.w+': '+km+' of '+full);
    if(!w.light&&w.phase!=='taper'&&w.w%4===0)bad.push('week '+w.w+' is not light');
    /* what the next week grows from: this one, unless it was a light one, one with another start in it, or begun half-way */
    if(!w.light&&w.phase!=='taper'&&!(p.races||[]).some(r=>r.date>=w.from&&r.date<=day(6,w.from)))full=i||!p.half?km||full:Math.max(full,km+p.half);
  });
  hardDays.forEach((d,i)=>{if(i&&gap(hardDays[i-1],d)<2)bad.push('hard two days running: '+d);if(longs.indexOf(day(1,d))>=0)bad.push('hard the day before the longest: '+d)});
  longs.forEach((d,i)=>{if(i&&gap(longs[i-1],d)<7)bad.push('two longest inside a week: '+d)});
  return bad;
}
/* a small generator of its own, so that a failure can be run again */
let seed=1;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648}, R=(a,b)=>a+rnd()*(b-a), RI=(a,b)=>Math.floor(R(a,b+1)), pick=l=>l[RI(0,l.length-1)];

let N=+process.argv[2]||400;
function history(k){
  seed=k*7919+17;
  const T0=day(RI(0,6));X.fresh(T0);
  const sport=rnd()<.65?'run':'bike', pace=sport==='run'?R(4.2,8):R(1.9,3.2), scale=sport==='run'?R(3,17):R(12,75), n=RI(1,5), weeks=RI(3,14), miss=R(0,.45);
  for(let w=0;w<weeks;w++)for(let i=0;i<n;i++)if(rnd()>miss){const km=Math.round(scale*R(.6,1.25)*(i===0?R(1,2):1)*10)/10;X.ST.activities.push({id:'a'+w+'-'+i,type:sport,date:day(-1-7*w-RI(0,6),T0),dist:km,dur:Math.round(km*pace*R(.9,1.1)*10)/10,source:'garmin'})}
  let thr=null; const how=pick(['none','own','pulse']);
  if(how==='own'){thr=sport==='run'?Math.round(1000/(pace*60*.8)*100)/100:RI(140,320);X.thrSet(sport==='run'?'pace':'power',sport,thr,day(-60,T0))}
  if(how==='pulse')X.thrSet('hr','all',RI(150,180),day(-60,T0));
  const days=[0,1,2,3,4,5,6].sort(()=>rnd()-.5).slice(0,RI(2,6)).sort();
  const q={sport:sport,km:sport==='run'?pick([5,10,16,21.1,30,42.2]):pick([50,80,100,160,200]),date:day(RI(20,200),T0),days:days,pain:rnd()<.15};
  if(rnd()<.2)X.calPut({date:day(RI(15,60),T0),sport:sport,kind:'race',dist:sport==='run'?5:50});
  return{q:q,thr:thr,T0:T0};
}
const real=(sp,d)=>X.ST.activities.filter(a=>a.type===sp&&a.date<=d).map(a=>({date:a.date,km:a.dist}));
t('no random history gives a week, a workout or a share of hard work over the limits',()=>{
  let open=0, shut={};
  for(let k=1;k<=N;k++){
    const h=history(k), S=X.stpSizes(h.q); if(S.stop){shut[S.stop.code]=(shut[S.stop.code]||0)+1;continue}
    S.list.forEach(r=>{if(r.shut)shut[r.shut.code]=(shut[r.shut.code]||0)+1;if(!r.b)return;if(!r.shut)open++;
      const b=broken(real(h.q.sport,h.T0),{sport:h.q.sport,size:r.size,days:h.q.days,date:h.q.date,weeks:r.b.weeks,full:S.o.base.week,thr:h.thr,races:S.o.races});
      if(b.length)throw new Error('history '+k+' '+r.size+' '+J(h.q)+': '+b.slice(0,4).join('; '))});
  }
  ok(open>N/20,'ASSUMPTION BROKEN: only '+open+' open plans, closed by '+J(shut));
  console.log('      '+open+' open plans of '+N+' histories; closed: '+J(shut));
});
t('nor does a plan counted again after weeks done in part, not at all, or over the plan',()=>{
  let n=0;
  for(let k=1;k<=N;k++){
    const h=history(k), S=X.stpSizes(h.q), r=!S.stop&&S.list.find(x=>!x.shut); if(!r)continue;
    const p=X.stpMake(Object.assign({size:r.size},h.q)); ok(p,'no plan '+k);
    const go=RI(1,Math.max(1,p.weeks.length-3)), share=pick([0,.3,.6,1,1.3]), now=day(7*go+RI(0,6),p.from);
    if(now>=h.q.date)continue;
    p.weeks.forEach(w=>w.slots.forEach(s=>{const d=day(s.d,w.from);if(d<now&&rnd()<Math.min(1,share+.1)){const km=Math.round(s.km*Math.max(.3,share)*10)/10;X.ST.activities.push({id:'d'+d,type:h.q.sport,date:d,dist:km,dur:km*6,source:'garmin'})}}));
    X.at(now);
    const a=X.stpAgain(p); if(!a)continue; n++;
    const mon=X.weekStart(now), i=p.weeks.findIndex(w=>w.from===mon), B=X.stpBase(h.q.sport,day(-1,mon));
    is(a.patch.weeks.slice(0,i),p.weeks.slice(0,i),'weeks behind changed, history '+k);
    is(a.patch.weeks[i].slots.filter(s=>day(s.d,mon)<now),p.weeks[i].slots.filter(s=>day(s.d,mon)<now),'days behind changed, history '+k);
    const ahead=a.patch.weeks.slice(i).map((w,j)=>j?w:Object.assign({},w,{slots:w.slots.filter(s=>day(s.d,mon)>=now)}));
    /* the week it grows from, worked out here: the mean of four, or the last full week done to 70 % with at most one missed after it */
    let miss=0, held=0;
    for(let j=i-1;j>=Math.max(0,i-4);j--){const w=p.weeks[j], km=w.slots.reduce((s,x)=>s+x.km,0), d=X.stpDone(h.q.sport,w.from,day(6,w.from));
      if(d<km*.7){if(++miss>1)break}else if(km&&!w.light&&w.phase!=='taper'){held=Math.min(d,km);break}}
    /* few workouts: no lower than the longest of thirty days; nothing done: two of the shortest a week, by hand 3, 12 and 0.4 km */
    if(B.n<6||!B.week)B.week=Math.max(B.week,B.long)||2*{run:3,bike:12,swim:.4}[h.q.sport];
    B.week=held>0?Math.max(held,0):B.week;
    /* this week: what is done in it and what is ahead together */
    const done=X.stpDone(h.q.sport,mon,now), U=UP[h.q.sport][r.size], w0=ahead[0].slots.reduce((s,x)=>s+x.km,0);
    ok(!w0||w0+done<=Math.max(B.week*(1+U[0]),B.week+U[1])+1e-6,'history '+k+': this week '+w0+' and '+done+' done, from '+B.week);
    const b=broken(real(h.q.sport,now),{sport:h.q.sport,size:r.size,days:h.q.days,date:h.q.date,weeks:ahead,full:B.week,thr:h.thr,half:done||.001,races:S.o.races.filter(r=>r.date>=now)}).filter(x=>!(/not light|km after/.test(x)&&new RegExp('week '+(ahead[0].w)+'\\b').test(x)));
    if(b.length)throw new Error('history '+k+' '+r.size+' day '+now+': '+b.slice(0,4).join('; '));
  }
  ok(n>N/25,'ASSUMPTION BROKEN: only '+n+' recounts');console.log('      '+n+' plans counted again');
});

/* ---------- one by hand ---------- */
/* 40 km a week in three runs, the longest 16; a marathon in 16 weeks, medium: at most 7 % or 2 km more a week, the
   longest 16 × 1.1 = 17.6 -> 17.5, 17.5 × 1.1 = 19.25 -> 19, 20.9 -> 20.5; week 4 is 48 × 0.75 = 36 and 20.5 × 0.6 =
   12.3 -> 12. Weeks before the start: 62 × 0.75 = 46.5, × 0.55 = 34.1, × 0.4 = 24.8. */
t('a marathon from 40 km a week: 42.5, 45, 48, a light 36; the longest 17.5, 19, 20.5, 12; three weeks down at the end',()=>{
  X.fresh(T);past(RUN40,14);
  const S=X.stpSizes(ask()), b=S.list[1].b, l=w=>(w.slots.find(s=>s.k==='long')||{}).km;
  is(b.weeks.length,16);is(b.weeks.slice(0,4).map(X.stpKm),[42.5,45,48,36]);is(b.weeks.slice(0,4).map(l),[17.5,19,20.5,12]);
  is(b.weeks.map(w=>w.light?1:0).join(''),'0001000100010000');is(b.weeks.slice(-3).map(w=>w.phase),['taper','taper','taper']);
  is(b.weeks.slice(-3).map(X.stpKm).slice(0,2),[46.5,34]);ok(X.stpKm(b.weeks[15])<=24.8,'race week '+X.stpKm(b.weeks[15]));
  is(Math.max(...b.weeks.map(X.stpKm)),62);ok(Math.max(...b.weeks.map(w=>l(w)||0))<=30,'longest over the goal of the size')});
t('the base: 40 km in the last week and none before is 10 km a week, not 40; the longest is of thirty days only',()=>{
  X.fresh(T);past(RUN40,1);X.ST.activities.push({id:'first',type:'run',date:day(-82),dist:5,dur:30,source:'garmin'});
  const B=X.stpBase('run');is(B.week,Math.round(Math.min(40/4,45/12*1.25)*100)/100);is(B.long,16);
  X.ST.activities.push({id:'old',type:'run',date:day(-31),dist:28,dur:170,source:'garmin'});is(X.stpBase('run').long,16);
  X.ST.activities.push({id:'new',type:'run',date:day(-29),dist:21,dur:130,source:'garmin'});is(X.stpBase('run').long,21)});
t('the same run from two services is counted once; an electric bike is not the legs',()=>{
  X.fresh(T);past(RUN40,8);const w=X.stpBase('run').week;X.ST.activities.push(Object.assign({},X.ST.activities[0],{id:'copy',source:'strava'}));
  const l=X.stpBase('run');ok(l.week<=w*1.35,'counted twice '+l.week);
  X.fresh(T);past([[1,30],[5,50]],8,{sport:'bike',pace:2.4});X.ST.activities.forEach(a=>{a.ebike=true});is(X.stpBase('bike').n,0)});

/* ---------- what closes a plan ---------- */
/* one run of 8.4 km ten days ago, as on Ivan's screen */
const one1=()=>X.ST.activities.push({id:'only',type:'run',date:day(-10),dist:8.4,dur:58,source:'garmin'});
const code=q=>{const S=X.stpSizes(ask(q));return S.stop?S.stop.code:S.warn?S.warn.code:S.list.map(r=>r.shut?r.shut.code:'open').join(' ')};
t('too little training closes nothing: the plan is made, with what is short said beside it; only too far a start is closed',()=>{
  /* Ivan, 30 Dec: a half marathon from 2 km a week said "still far off" and gave no plan */
  const makes=q=>['easy','mid','hard'].map(size=>{const p=X.stpMake(Object.assign({size},ask(q)));if(p)X.prepStop(p.id);return p&&p.weeks.some(w=>w.slots.length)?1:0}).join('');
  const past1=(q,c)=>{const S=X.stpSizes(ask(q));is([S.stop,S.warn&&S.warn.code,S.pick],[null,c,null],J(q));is(makes(q),'111',J(q))};
  X.fresh(T);past1({km:21.1},'few');
  X.fresh(T);one1();past1({km:21.1},'few');past1({km:42.2},'few');
  is([code({km:5}),X.stpSizes(ask({km:5})).pick],['open open open','easy'],'one run of 8.4 km is enough for 5 km');
  /* 8.4 km was run once: the first week is that and no less, 8.4 + 1.5 = 9.9 at the most */
  {const w=X.stpKm(X.stpSizes(ask({km:21.1})).list[0].b.weeks[0]);ok(w>=8&&w<=9.9,'first week '+w)}
  X.fresh(T);past(RUN40,14);past1({date:day(20)},'near');
  /* three lighter weeks from 40 km: 30, 22 and 16 at the most; the card says the first of them, never 0 */
  {const b=X.stpSizes(ask({date:day(20)})).list[0].b, m=Math.max(...b.weeks.map(X.stpKm));ok(m>20&&m<=30,'weeks '+b.weeks.map(X.stpKm));is(b.top.week,m)}
  past1({km:60},'ultra');
  X.fresh(T);past([[1,4],[5,5]],12);past1({},'least');
  X.fresh(T);past(RUN40,14);is(code({date:day(300)}),'early');is(code({km:200}),'far');
  X.fresh(T);past([[1,4],[5,5]],12);is(X.stpSizes(ask()).nearer,10);
  X.fresh(T);past([[1,8],[3,8],[6,10]],12);const S=X.stpSizes(ask({date:day(69)}));ok(S.list.every(r=>r.warn&&!r.shut),'a marathon in ten weeks is advised');is(S.pick,null);is(S.list[0].warn.code,'time')});
t('the date a size names is the first it is advised for, and a week less does not',()=>{
  X.fresh(T);past([[1,8],[3,8],[6,10]],12);const S=X.stpSizes(ask({date:day(97)})), r=S.list[0];ok(r.warn&&r.warn.date,'ASSUMPTION BROKEN: '+J(r.warn));
  const at=d=>X.stpSizes(ask({date:d})).list[0].warn;ok(!at(r.warn.date),'still not advised');ok(at(day(-7,r.warn.date)),'advised a week before')});
t('under 18, and with no age given: only the easy plan, and nothing longer than 10 km or 50 km by bike',()=>{
  X.fresh(T);past(RUN40,14);X.ST.profile.born=2010;X.ST.profile.bday='2010-02-02';is(X.ageClassNow(),'minor');
  is(code(),'minor');is(code({km:21.1}),'minor');is(code({km:10,date:day(80)}),'open young young');
  X.ST.profile.born=null;X.ST.profile.bday=null;is(code({km:21.1}),'age')});
t('a marked knee, a marked pregnancy, an illness of three days ago: no plan',()=>{
  X.fresh(T);past(RUN40,14);X.ST.profile.events=[{kind:'ill',date:day(-3)}];is(code(),'ill');is(X.stpStop('run').until,day(4));X.ST.profile.events=[{kind:'ill',date:day(-8)}];ok(code()!=='ill','still ill');
  X.ST.profile.inj=[{area:'knee',at:1}];is(code(),'mark');ok(X.stpStop('run').area,'no place named');X.ST.profile.inj=[];
  if(X.PRIV){X.PRIV.periods=['2026-05-01'];X.PRIV.preg={'2026-05-01':true};is(code(),'preg');X.PRIV.periods=[];X.PRIV.preg={}}});
t('the hard size is not advised to a beginner nor under half of its biggest week, and is open to both',()=>{
  X.fresh(T);past([[1,4],[5,8]],14);is(X.stpSizes(ask({km:10,date:day(120)})).list[2].warn.code,'level');ok(X.stpMake(Object.assign({size:'hard'},ask({km:10,date:day(120)}))),'refused');
  X.fresh(T);past([[1,9],[5,12]],14);is(X.stpSizes(ask({km:21.1,date:day(150)})).list[2].warn.code,'half')});

/* ---------- days and hard work ---------- */
t('hard work goes off a leg day and the day after when another day is free, and is marked when none is',()=>{
  is(X.stpPick([1,3],2,1,6,[1],null).hard,[3]);
  is(X.stpPick([1,3,4],3,1,6,[1,3],null).hard.length,1);
  X.fresh(T);past(RUN40,14);const S=X.stpSizes(ask());S.o.gym.legs=[];
  const all=l=>[].concat(...l.map(w=>w.slots)).filter(s=>s.hard);ok(all(S.list[1].b.weeks).length>8,'ASSUMPTION BROKEN: no hard days');ok(!all(S.list[1].b.weeks).some(s=>s.leg),'marked with no legs')});
t('without a threshold a hard workout is minutes by feel; with one it is aimed by that and nothing else',()=>{
  X.fresh(T);past(RUN40,14);const h=S=>[].concat(...S.list[1].b.weeks.map(w=>w.slots)).find(s=>s.hard);
  is(h(X.stpSizes(ask())).st[0].length,2);
  X.thrSet('pace','run',3.6,day(-30));const s=h(X.stpSizes(ask()));is(s.st[0][4],'m');is(X.stpSizes(ask()).o.by,'pace');
  /* the metres of the steps are the kilometres of the workout: 3.6 m/s, rests of 2 or 3 min at 65 % */
  const m=l=>l.reduce((a,x)=>a+(Array.isArray(x[1])?x[0]*m(x[1]):x[4]==='m'?x[1]:x[1]*3.6*.65),0);ok(Math.abs(m(s.st)-s.km*1000)<=60,m(s.st)+' m in '+s.km+' km')});
t('two hard days never touch, over the end of a week too',()=>{
  for(let m=1;m<128;m++){const d=[0,1,2,3,4,5,6].filter(i=>m>>i&1);[0,1,2].forEach(h=>[null,5,6].forEach(ld=>{const f=d.filter(x=>x!==ld), r=X.stpPick(f,f.length,h,ld,[],null).hard;
    ok(!(r.length>1&&(r[1]-r[0]<2||r[0]+7-r[1]<2)),J([f,r]));ok(ld==null||r.indexOf((ld+6)%7)<0,J([f,ld,r]))}))}});

/* ---------- the plan on the calendar and what comes after ---------- */
function made(o){X.fresh(T);past(RUN40,14);const p=X.stpMake(ask(Object.assign({size:'mid'},o)));ok(p,'no plan');return p}
/* the first n weeks run as planned, or only what `f` keeps, each times k */
const doThe=(p,n,f,k)=>p.weeks.slice(0,n).forEach(w=>w.slots.forEach(s=>{if(!f||f(w,s))X.ST.activities.push({id:'d'+w.w+s.s,type:'run',date:day(s.d,w.from),dist:s.km*(k||1),dur:s.min,source:'garmin'})}));
t('one start, in the calendar where starts already live; one in the calendar already is used, not doubled',()=>{
  const p=made(), r=X.calList().filter(x=>x.kind==='race');is(r.length,1);is(p.race,'c:'+r[0].id);is([r[0].date,r[0].dist],['2027-04-04',42.2]);
  X.fresh(T);past(RUN40,14);const x=X.calPut({date:'2027-04-04',sport:'run',kind:'race',dist:42.2,name:'Oslo'});X.stpMake(ask({size:'mid',race:x.id}));is(X.calList().filter(y=>y.kind==='race').length,1)});
t('a second plan of a sport stops the first; a plan of the other sport stays',()=>{
  const p=made();X.ST.activities.push(...[1,2,3,4,5,6,7,8,9,10,11,12].map(w=>({id:'b'+w,type:'bike',date:day(-7*w+3),dist:60,dur:150,source:'garmin'})));
  const b=X.stpMake({sport:'bike',km:50,date:day(70),days:[2,6],size:'easy'});ok(b,'no ride plan');const q=X.stpMake(ask({size:'easy'}));is(X.prepGet(p.id).st,'stopped');is(X.stpOn('run').id,q.id);is(X.stpOn('bike').id,b.id)});
t('a week done under 70 % is asked about, one done at 70 % is not, and nothing changes until it is agreed to',()=>{
  const p=made(), w=p.weeks[0], plan=X.stpKm(w), go=k=>{X.ST.activities=X.ST.activities.filter(a=>a.id!=='z'&&a.id!=='z2');X.ST.activities.unshift({id:'z',type:'run',date:day(5),dist:plan*k,dur:plan*k*6,source:'garmin'});X.at(day(7));return X.stpAsk(p)};
  const l=go(.5);is([l.k,l.w,l.plan],['less',1,plan]);is(X.stpAsk(p)&&X.prepGet(p.id).rev,0);
  const k=go(.7001);ok(!k||k.k!=='less',J(k))});
t('two weeks with nothing done: the plan counted again grows from what is left, and does not catch up',()=>{
  const p=made();X.at(day(14));is(X.stpAsk(p).k,'over');const a=X.stpAgain(p);
  /* four weeks behind: none, none, 40, 40 -> 20 km a week; twelve: 400 / 12 = 33.3 */
  ok(X.stpKm(a.b.weeks[0])<=22,'the week after: '+X.stpKm(a.b.weeks[0]));ok(X.stpKm(p.weeks[2])===48,'ASSUMPTION BROKEN');is(a.b.weeks[0].w,3);is(a.patch.weeks.length,16);
  X.prepRebuild(p.id,a.patch);is(X.stpAsk(X.prepGet(p.id)),null)});
t('a plan done to the letter and counted again stays what it was, on the way up, after a lighter week and in the taper',()=>{
  for(const u of [2,3,4,5,6,8,10,13,14]){
    const p=made();doThe(p,u);X.at(day(7*u));is(X.stpAsk(p),null,'asks in week '+(u+1));const a=X.stpAgain(p);
    is(a.b.weeks.slice(0,3).map(X.stpKm).map(Math.round),p.weeks.slice(u,u+3).map(X.stpKm).map(Math.round),'from week '+(u+1))}});
const HARD=s=>s.k==='tempo'||s.k==='int', at=(w,f)=>w.slots.filter(f).map(s=>day(s.d,w.from));
/* every plan of the choices below against this file's own limits; the week it is counted in is judged with the one behind it */
t('the day of the long run and the number of hard ones are the ones asked for, on any day of the week, and no limit moves',()=>{
  let n=0;
  for(const later of [0,2,5])for(const longOn of [1,3,5,6])for(const fast of [0,1,2]){
    const p=made({days:[1,3,5,6]}), now=day(35+later);doThe(p,6,(w,s)=>day(s.d,w.from)<now);X.at(now);
    const a=X.stpAgain(p,{longOn,fast}), W=a.patch.weeks, own=X.stpAgain(p), tag=J([later,longOn,fast]);is([a.patch.longOn,a.patch.fast],[longOn,fast]);is(W.slice(0,5),p.weeks.slice(0,5));
    const far=[].concat(...W.map(w=>at(w,s=>s.k==='long'))), hard=[].concat(...W.map(w=>at(w,HARD)));
    far.forEach((d,i)=>{if(i)ok(gap(far[i-1],d)>=5,tag+' two long ones: '+far[i-1]+' '+d);if(d>=now)is((new Date(d+'T12:00:00Z').getUTCDay()+6)%7,longOn,tag)});
    hard.forEach((d,i)=>{if(i&&d>=now)ok(gap(hard[i-1],d)>1,tag+' hard two days running '+d);ok(d<now||far.indexOf(day(1,d))<0,tag+' hard before the long one '+d)});
    W.slice(6).forEach(w=>{const h=w.slots.filter(HARD).length;ok(h<=fast,tag+' week '+w.w+' has '+h);if(w.phase==='build'&&!w.light)is(h,fast,tag+' week '+w.w)});
    /* the minutes of hard work do not grow with their number: at most 13 % of the time, and rounding */
    W.slice(6).forEach(w=>{const m=w.slots.reduce((x,s)=>x+s.min,0), h=w.slots.reduce((x,s)=>x+s.hard,0)/60;ok(h<=m*.13+1,tag+' week '+w.w+': '+h+' of '+m)});
    const mon=day(35), done=X.stpDone('run',mon,now), ahead=W.slice(5).map((w,j)=>j?w:Object.assign({},w,{slots:w.slots.filter(s=>day(s.d,mon)>=now)}));
    const b=broken(real('run',now),{sport:'run',size:'mid',days:[1,3,5,6],date:p.to,weeks:ahead,full:Math.max(...W.slice(0,5).map(X.stpKm)),half:done||.001,thr:null,races:[]}).filter(x=>!/^week 6: .* km after|not light|inside a week/.test(x)||/long/.test(x)&&/^week 6/.test(x));is(b,[],tag);
    ok(Math.abs(W.slice(6).reduce((x,w)=>x+X.stpKm(w),0)/own.patch.weeks.slice(6).reduce((x,w)=>x+X.stpKm(w),0)-1)<.12,tag+' the plan became another');n++}
  is(n,36)});
t('counted again the morning after hard work, today is not hard whatever days are chosen',()=>{
  let n=0;
  for(const u of [1,2,4,5,6]){const p=made({days:[1,3,5,6]}), d=at(p.weeks[u],HARD)[0], now=day(1,d), wd=(new Date(now+'T12:00:00Z').getUTCDay()+6)%7;
    doThe(p,u+1,(w,s)=>day(s.d,w.from)<now);X.at(now);const a=X.stpAgain(p,{days:[...new Set([wd,(wd+2)%7])].sort(),longOn:(wd+2)%7,fast:1});n++;
    ok(a.patch.weeks[u].slots.some(s=>day(s.d,p.weeks[u].from)===now),'ASSUMPTION BROKEN: no run today');ok(at(a.patch.weeks[u],HARD).indexOf(now)<0,'hard again on '+now)}
  is(n,5)});
t('two hard ones are not given on three days, after pain or to a beginner; a day no longer chosen is not the long one',()=>{
  is([X.stpFastMax('mid',false,[1,3,5,6]),X.stpFastMax('mid',false,[1,3,6]),X.stpFastMax('mid',true,[1,3,5,6]),X.stpFastMax('new',false,[1,3,5,6])],[2,1,1,1]);
  const p=made({days:[1,3,5,6]}), a=X.stpAgain(p,{days:[1,3,6],longOn:5,fast:2});ok(a.patch.weeks.every(w=>w.slots.filter(HARD).length<=1),'two on three days');
  ok(a.patch.weeks.every(w=>w.slots.every(s=>s.k!=='long'||s.d===6)),'the long one left the days')});
t('the choices outlive the next count, and a plan made before them is counted as it was',()=>{
  const p=made({days:[1,3,5,6]}), old=J(X.stpAgain(p).patch.weeks);is(old,J(p.weeks));X.prepRebuild(p.id,X.stpAgain(p,{longOn:5,fast:0}).patch);
  const q=X.stpOn('run');is([q.longOn,q.fast],[5,0]);X.at(day(7));const b=X.stpAgain(q);is([b.patch.longOn,b.patch.fast],[5,0]);ok(b.b.weeks.every(w=>!w.slots.some(HARD)),'hard work came back')});
t('a size of the plan in force: open with its weeks, none closed to a grown-up',()=>{
  /* 40 km a week: the demanding marathon takes half of 80, so it is open; on 23 it is not */
  const p=made();is(X.stpTune(p,{}).map(r=>r.shut&&r.shut.code),[null,null,null]);const top=X.stpTune(p,{}).map(r=>r.a.b.top.week);ok(top[0]<top[1]&&top[1]<top[2],J(top));
  X.fresh(T);past([[1,6],[3,7],[6,10]],14);const q=X.stpMake(ask({km:21.1,size:'mid'}));ok(!X.stpTune(q,{})[2].shut&&X.stpTune(q,{})[2].a,'closed')});
t('one long run missed in week 5 puts the plan a step back, not under the week done before it; two empty weeks do not jump back up',()=>{
  /* weeks 1 to 5 are 42.5, 45, 48, 36 light, then 48 × 1.07 = 51: with the long one missed under 70 % is done, so week 6 grows from the 48 of week 3 */
  const p=made();doThe(p,5,(w,s)=>!(w.w===5&&s.k==='long'));X.at(day(35));ok(X.stpAsk(p),'nothing asked');is(X.stpHeld(p,day(35)),48);
  const n=X.stpKm(X.stpAgain(p).b.weeks[0]);ok(n>=48&&n<=48*1.07+.5,'week 6 is '+n);
  const q=made();doThe(q,3);X.at(day(35));is(X.stpHeld(q,day(35)),0);/* four weeks behind: 45, 48, 0, 0 = 23.25 a week */
  const m=X.stpKm(X.stpAgain(q).b.weeks[0]);ok(m<=23.25*1.09+.5,'after two empty weeks '+m)});
t('kilometres over the plan do not make it grow faster',()=>{const p=made();doThe(p,3,null,1.3);X.at(day(21));is(X.stpHeld(p,day(21)),48)});
t('the next longest one is asked about when what was done no longer holds it up',()=>{
  const p=made();X.at(day(28));/* last run 13 December, the longest 16 */const o=X.stpOver(p);ok(o&&o.max<=17.6+1e-6&&o.km>o.max,J(o))});
t('a pause for illness leaves the days out and piles nothing onto the weeks after',()=>{
  const p=made(), before=X.calList().filter(x=>x.prep).map(x=>x.date), u=X.calPause(T,5,'shift');is(u.move,[]);is(u.drop.length,before.filter(d=>d<=day(4)).length);
  X.calPauseDo(u);is(X.calList().filter(x=>x.prep).map(x=>x.date),before);const n={};X.calList().filter(x=>x.prep).forEach(x=>{n[x.date]=(n[x.date]||0)+1});ok(Object.keys(n).every(d=>n[d]===1),'two on one day')});
t('two runs of a week change days in one step and back; a swap that puts hard work before the long one is told apart',()=>{
  const p=made({days:[1,3,4,6]}), l=X.calList().filter(x=>x.prep&&x.prep.w===3), hard=l.find(x=>x.kind==='int'||x.kind==='tempo'), long=l.find(x=>x.kind==='long');X.at(p.weeks[2].from);
  ok(hard&&long&&l.length>=3,'ASSUMPTION BROKEN: '+J(l.map(x=>[x.kind,x.date])));
  const s=X.stpSwaps(p,hard);is(s.map(r=>r.x.id).sort(),l.filter(x=>x!==hard).map(x=>x.id).sort());
  /* worked out here from the dates alone */
  s.forEach(r=>{const at=l.map(x=>[x.kind,x===hard?r.x.date:x.id===r.x.id?hard.date:x.date]), h=k=>k==='int'||k==='tempo';
    is(r.clash,at.some(a=>h(a[0])&&at.some(b=>(h(b[0])||b[0]==='long')&&b[1]===day(1,a[1]))),r.x.kind+' '+r.x.date)});
  const d=[hard.date,long.date], u=X.stpSwap(hard.id,long.id);is([X.calGet(hard.id).date,X.calGet(long.id).date],[d[1],d[0]]);X.calUndo(u);is([X.calGet(hard.id).date,X.calGet(long.id).date],d);
  X.calSet(long.id,{skip:true});ok(!X.stpSwaps(p,hard).some(r=>r.x.id===long.id),'a run left out is offered');X.at(day(1,hard.date));is(X.stpSwaps(p,hard),[]);is(X.stpSwap(hard.id,long.id),[])});
t('the start moved, taken off, or the plan broken on the way here: said, and nothing falls over',()=>{
  const p=made();X.calSet(p.race.slice(2),{date:'2027-04-11'});is(X.stpAsk(p),{k:'moved',date:'2027-04-11'});const a=X.stpAgain(p,{date:'2027-04-11'});is(a.patch.weeks.length,17);
  X.calOff(p.race.slice(2));is(X.stpAsk(p),{k:'gone'});
  X.ST.prep[p.id]=Object.assign({},p,{weeks:null,days:'x',goal:null});is(X.stpOn('run'),null);X.normalizePrep()});

/* ---------- what is shown ---------- */
t('the result now: Riegel by hand, 10 km in 50:00 is 1:50:19 over a half; none over a marathon, none from an old or a short run',()=>{
  /* 3000 × (21.1/10)^1.06 = 3000 × 2.2067 = 6620 s */
  X.fresh(T);X.ST.activities=[{id:'x',type:'run',date:day(-10),dist:10,dur:50,source:'garmin'}];const r=X.stpNow(21.1);ok(Math.abs(r.sec-3000*Math.exp(1.06*Math.log(2.11)))<1,J(r));
  is(X.stpNow(42.2),null);X.ST.activities=[{id:'w',type:'run',date:day(-56),dist:10,dur:50,source:'garmin'}];is(X.stpNow(21.1),null);X.ST.activities=[{id:'y',type:'run',date:day(-1),dist:5,dur:22,source:'garmin'}];is(X.stpNow(21.1),null)});
t('easy, tempo and fast add up to the minutes of the plan',()=>{const p=made(), s=X.stpSplit(p.weeks), m=p.weeks.reduce((a,w)=>a+w.slots.reduce((b,x)=>b+x.min,0),0);is(s.easy+s.tempo+s.int,m*60);ok(s.easy/(m*60)>=.8,'hard over a fifth')});

/* ---------- the defects put back ---------- */
const without=(name,from,to,f)=>t('put back: '+name+' is caught',()=>{
  const keep=X, was=N;let hit=0;N=Math.min(N,150);X=boot(NAMES,(file,src)=>{if(src.indexOf(from)<0)return src;hit++;return src.replace(from,to)});
  try{ok(hit===1,'ASSUMPTION BROKEN: the line is in '+hit+' files');let red=null;try{const f0=L.find(l=>l[0].indexOf(f)===0);const log=console.log;console.log=()=>{};try{f0[1]()}finally{console.log=log}}catch(e){red=e}ok(red&&!/ASSUMPTION/.test(red.message),'it still passes: '+(red&&red.message))}
  finally{X=keep;N=was}});
without('a longest workout with no limit','UP:1.1,DAYS:30','UP:1.35,DAYS:30','no random history');
without('a week that grows by a third','{by:.10,run:3,bike:9,swim:.6}','{by:.30,run:9,bike:20,swim:1.8}','no random history');
without('hard work with no cap',"STP_HARD={MAX:.2,easy:.10,mid:.13,hard:.16,HALF:.5","STP_HARD={MAX:.6,easy:.10,mid:.13,hard:.45,HALF:.9",'no random history');
without('no light weeks','{EACH:4,WEEK:.75','{EACH:99,WEEK:.75','a marathon from 40');
without('a longest of the whole past','DAYS:30};','DAYS:84};','the base');
without('a pause that moves the plan',"filter(x=>!x.prep&&(","filter(x=>(",'a pause for illness');
without('a long run two days after the last one','<STP_DAY.APART));','<0));','the day of the long run');
without('hard work the day after hard work','const ok=d=>d!==no&&','const ok=d=>','counted again the morning');
without('two hard ones whatever the days',"level==='new'||pain||days.length<4?1:2",'2','two hard ones are not');
without('a recount that keeps the old weeks','held:weeks.filter','week:40,held:weeks.filter','two weeks with nothing');

console.log('plan to a start');
L.forEach(([n,f])=>{try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n      '+(e.stack||e).split('\n').slice(0,3).join('\n      '))}});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exitCode=fail?1:0;
