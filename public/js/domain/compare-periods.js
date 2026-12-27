/* OVERHUMAN — two periods side by side: what may be said about them, and nothing more

   Ivan, 25 Dec, of the picture: «Супер», «Дуже кайфово». ui/screen-periods.js draws it; no word and no colour here.

   Both sides are always the same number of days. A period still going is held against the same first days of the other
   one, and so are two months of different length. Every figure comes from the selector its own screen uses:
     workouts, time, km   calFacts (each workout once), endurSum     the calendar, the Sport pages
     sets                 statsTotals                                Statistics
     best of a lift       exE1 / exE1Pick                            the exercise chart
     records              trdRecords                                 Progress › Trend
     weight               recapWeight (trendSeries)                  Health, the recap
     sleep, resting pulse rcvMean                                    Recovery
     food                 weeklyFood: fully logged days only         the weekly report

   A row stands only with enough behind it on both sides; what is short of that is told in `miss`, with its counts.

   A period is an id, so that a choice is one short value (core/view.js):
     w:2026-11-30   the week from that Monday      m:2026-11   a month      s:2026-09   the three months from September
     h:2026-07   the half year from July            y:2026   a year          d:2026-09-01:2026-11-30   the person's own dates
     e:m:<id>, e:p:<id>   a stage of the person's own (duoStages): a programme as it was trained, a phase of the diet
   The second one may also be 'year' or 'before': a year earlier than the first, or the period just before it, whatever
   the first is.

     duoSpan(id)          {id, k, from, to, days} or null
     duoPair(a, b)        what is compared: {a, b, n, going, cut, auto}; '' is "not chosen"
     duoData(P)           {tot, areas, charts, miss} for a pair
     duoList(k)           the ids of one kind that hold anything, newest first
     duoStages()          the stages, newest first: {id, k, name, kind, from, to}
     duoLine(P, rid)      any row as a line, a point a week (a day, when the period is under two weeks)
     duoTop(areas)        the rows that changed most, with enough behind them
   What is shown, and in which order, is the person's: domain/compare-sets.js.

   Layer rule: files under domain/ never touch the DOM. Nothing is written. */

/* The shortest period, the fewest workouts on each side, and how late into a period its log may begin.
   @source S380 */
const DUO_DAYS=7, DUO_N=3, DUO_LATE=0.1;
/* How many lifts and how many other sports are listed. @source S381 */
const DUO_LIFTS=4, DUO_SPORTS=4;
/* "Changed most": how many rows, the fewest workouts and the fewest days behind one on each side, and the least change
   worth naming, in percent. @source S384 */
const DUO_TOP=3, DUO_TOP_N=6, DUO_TOP_DAYS=7, DUO_TOP_PCT=5;
/* Under this many days the line has a point a day, not a week. @source S385 */
const DUO_DAYLINE=14;
/* An easy run: its average pulse in zone 1 or 2. @source S382 */
const DUO_EASY=2;

const DUO_KINDS=['w','m','s','h','y','d'];
const duoEnd=(from,months)=>addDays(cmpColStep(from,'m',months),-1);
function duoSpan(id){
  const p=String(id||'').split(':'), k=p[0];
  let from=null, to=null;
  if(k==='e'){const e=duoStage(p[1],p[2]);if(!e)return null;from=e.from;to=e.to}
  else if(k==='w'&&calDay(p[1])&&weekStart(p[1])===p[1]){from=p[1];to=addDays(from,6)}
  else if(k==='h'&&ymOk(p[1])&&+p[1].slice(5)%6===1){from=p[1]+'-01';to=duoEnd(from,6)}
  else if(k==='m'&&ymOk(p[1])){from=p[1]+'-01';to=duoEnd(from,1)}
  else if(k==='s'&&ymOk(p[1])&&+p[1].slice(5)%3===0){from=p[1]+'-01';to=duoEnd(from,3)}
  else if(k==='y'&&/^20\d\d$/.test(p[1]||'')){from=p[1]+'-01-01';to=p[1]+'-12-31'}
  else if(k==='d'&&calDay(p[1])&&calDay(p[2])&&dayGap(p[1],p[2])+1>=DUO_DAYS){from=p[1];to=p[2]}
  return from?{id:String(id),k,from,to,days:dayGap(from,to)+1}:null;
}
/* The id of the period of kind k that holds the day d: its month, its season, its year. */
function duoOf(k,d){
  if(k==='m')return'm:'+d.slice(0,7);
  if(k==='y')return'y:'+d.slice(0,4);
  if(k==='w')return'w:'+weekStart(d);
  if(k==='h')return'h:'+d.slice(0,4)+(d.slice(5,7)<'07'?'-01':'-07');
  return's:'+cmpColStep(d.slice(0,8)+'01','m',-(+d.slice(5,7)%3)).slice(0,7);
}
/* Dates that are not a page of the calendar: typed, or a stage. */
const duoOwn=x=>x.k==='d'||x.k==='e';
/* The same period a year earlier, or the one just before it. */
function duoYearBack(x){
  if(x.k==='w')return'w:'+addDays(x.from,-364);                                            // the same weekdays
  if(!duoOwn(x))return duoOf(x.k,cmpColStep(x.from,'m',-12));
  const y=(+x.from.slice(0,4)-1)+x.from.slice(4), from=calDay(y)?y:y.slice(0,8)+'28';      // 29 February
  return'd:'+from+':'+addDays(from,x.days-1);
}
function duoBefore(x){
  return duoOwn(x)?'d:'+addDays(x.from,-x.days)+':'+addDays(x.from,-1):duoOf(x.k,addDays(x.from,-1));
}

/* ---------- what there is ---------- */
/* Every day that holds anything the screen can compare, in order. */
const duoDays=()=>stMemo('duoDays',[today()],function(){
  const on={}, see=d=>{if(calDay(d)&&d<=today())on[d]=1};
  Object.keys(calDone().day).forEach(see);
  (ST.profile.bw||[]).forEach(b=>see(b&&b.date));
  ((ST.food||{}).log||[]).forEach(e=>see(e&&e.date));
  dailyDates().forEach(see);
  return Object.keys(on).sort();
});
/* Is there any such day: duoDays().length>0, without listing them all. */
const duoSome=()=>{const ok=d=>calDay(d)&&d<=today();
  return Object.keys(calDone().day).some(ok)||(ST.profile.bw||[]).some(b=>b&&ok(b.date))||((ST.food||{}).log||[]).some(e=>e&&ok(e.date))||dailyDates().some(ok)};
const duoAny=x=>duoDays().some(d=>d>=x.from&&d<=x.to);
function duoList(k){
  const seen={};duoDays().forEach(d=>{seen[duoOf(k,d)]=1});
  return Object.keys(seen).sort().reverse();
}

/* How many days of each month hold a record: the map a period is chosen on. */
const duoMonths=()=>stMemo('duoMonths',[],function(){const m={};duoDays().forEach(d=>{const k=d.slice(0,7);m[k]=(m[k]||0)+1});return m});

/* ---------- the person's own stages ----------
   A programme, from its first workout to its last (to today while it runs), and a phase of the diet. Shorter than the
   shortest period is not offered. Read each time, so a stage still running grows by itself. */
const duoStages=()=>stMemo('duoStages',[],function(){
  const T=today(), out=[], by={}, f=ST.food||{};
  ST.sessions.forEach(s=>{if(!s.mesoId||!calDay(s.date)||s.date>T||!sessionCounted(s))return;const b=by[s.mesoId]||(by[s.mesoId]=[s.date,s.date]);if(s.date<b[0])b[0]=s.date;if(s.date>b[1])b[1]=s.date});
  (ST.mesos||[]).forEach(m=>{const b=m&&by[m.id];if(b)out.push({id:'e:m:'+m.id,k:'m',name:String(m.name||''),kind:'',from:b[0],to:m.active?T:b[1]})});
  [f.phase].concat(f.phases||[]).forEach((p,i)=>{if(!p||!p.id||!calDay(p.start))return;const to=!i||!calDay(p.end)?T:p.end;out.push({id:'e:p:'+p.id,k:'p',name:'',kind:dietKind(p.kind),from:p.start,to:to<T?to:T})});
  return out.filter(e=>dayGap(e.from,e.to)+1>=DUO_DAYS).sort((a,b)=>a.to<b.to?1:a.to>b.to?-1:a.from<b.from?1:-1);
});
const duoStage=(k,id)=>duoStages().find(e=>e.id==='e:'+k+':'+id)||null;

/* ---------- the pair ---------- */
function duoJoin(a,b,auto){
  const T=today(), left=x=>dayGap(x.from,x.to<T?x.to:T)+1, n=Math.min(left(a),left(b)), going=a.to>T||b.to>T;
  const cut=x=>Object.assign({},x,{end:addDays(x.from,n-1)});
  return{a:cut(a),b:cut(b),n,going,cut:!going&&a.days!==b.days,auto:auto||null};
}
/* The one to compare with when nobody chose it: a year earlier, or the one before when that says nothing. */
function duoAuto(a){
  const y=duoSpan(duoYearBack(a)), p=duoSpan(duoBefore(a));
  if(duoHas(duoJoin(a,y))||a.k==='y')return duoJoin(a,y,'year');
  return duoHas(duoJoin(a,p))||!duoAny(y)?duoJoin(a,p,'before'):duoJoin(a,y,'year');
}
/* The first period when nobody chose it: the last finished season, else month, else the month now, the first that has
   something to be compared with. */
const duoStart=()=>stMemo('duoStart',[today()],function(){
  const T=today(), ids=[duoOf('s',addDays(duoSpan(duoOf('s',T)).from,-1)),duoOf('m',addDays(T.slice(0,8)+'01',-1)),duoOf('m',T)];
  return ids.find(id=>duoHas(duoAuto(duoSpan(id))))||ids.find(id=>duoAny(duoSpan(id)))||ids[0];
});
function duoPair(aId,bId){
  const T=today(), open=id=>{const x=duoSpan(id);return x&&x.from<=T?x:null};
  const a=open(aId)||duoSpan(duoStart());
  if(bId==='year')return duoJoin(a,duoSpan(duoYearBack(a)),'year');
  if(bId==='before')return duoJoin(a,duoSpan(duoBefore(a)),'before');
  let b=open(bId);
  if(b&&b.k==='d'&&duoOwn(a))b=open('d:'+b.from+':'+addDays(b.from,a.days-1));      // as long as the first, always; a stage keeps its own length
  return b&&(b.k===a.k||duoOwn(a)&&duoOwn(b))&&b.from!==a.from?duoJoin(a,b):duoAuto(a);
}

/* ---------- the figures ---------- */
const duoFacts=(x,sport)=>calFacts(x.from,x.end).filter(f=>(f.k!=='sess'||sessionCounted(f.rec))&&(!sport||f.sport===sport));
/* The day the log of a kind begins: 'gym' or 'sport', which is everything else. */
function duoFirst(k){
  return stMemo('duoFirst',[k],function(){
    const d=calDone().day;
    return Object.keys(d).filter(x=>d[x].some(f=>(f.sport==='gym')===(k==='gym'))).sort()[0]||null;
  });
}
/* A log that begins well inside a period does not describe it: "more than last autumn" would be about the day the app
   was installed. Returns the side it happened on, with the date. */
function duoLate(P,k){
  const f=duoFirst(k), late=x=>f&&dayGap(x.from,f)>Math.floor(P.n*DUO_LATE);
  return late(P.a)?{side:'a',date:f}:late(P.b)?{side:'b',date:f}:null;
}
const duoNeed=P=>Math.ceil(P.n*CMP_MEAN_COVER);
const duoFew=(x,why,a,b,need)=>a||b?[{x,why,a,b,need}]:[];
const duoRow=(k,f,a,b,o)=>Object.assign({k,f,a,b},o||{});

/* Every workout of a lift on both sides: its estimated max, read one way on both (with the reserve or without,
   exE1Pick), its heaviest set and its tonnage. Pull-ups and dips are counted above bodyweight, where a percent means
   nothing: not here (duoLiftOk). */
const duoLiftOk=id=>{const ex=exById(id);return !!ex&&!liftSigned(id)&&trackHasReps(exTrack(ex))};
const duoRuns=P=>stMemo('duoRuns',[P.a.from,P.b.from,P.n],function(){
  const by={}, put=(x,side)=>statsSessions(x.from,x.end).forEach(s=>[...new Set((s.entries||[]).map(e=>e&&e.exId))].forEach(function(id){
    if(!duoLiftOk(id))return;
    const en=exEntryOf(s,id), e=exE1(en,s.date); if(!exE1Has(e)&&!exE1HasBare(e))return;
    (by[id]=by[id]||[]).push({side,date:s.date,e1x:e,top:Math.max(0,...workSets(en).map(z=>+z.w||0)),vol:volOf(en)});
  }));
  put(P.a,'a');put(P.b,'b');
  Object.keys(by).forEach(id=>{by[id]=exE1Pick(by[id],'v').filter(r=>r.v>0)});
  return by;
});
/* The lifts shown: the person's own list in its order, or the most done of those done often enough on both sides. */
function duoLifts(P,ids){
  const by=duoRuns(P), all=(ids||Object.keys(by)).map(function(id){
    const l=by[id]||[], a=l.filter(r=>r.side==='a'), b=l.filter(r=>r.side==='b'), top=(x,k)=>Math.max(0,...x.map(r=>r[k]));
    return{id,m:Math.min(a.length,b.length),na:a.length,nb:b.length,main:(exById(id)||{}).t==='compound',a:top(a,'v'),b:top(b,'v'),
      ta:top(a,'top'),tb:top(b,'top'),va:sum(a.map(r=>r.vol)),vb:sum(b.map(r=>r.vol))};
  });
  return ids?all:all.filter(x=>x.m>=DUO_N).sort((x,y)=>y.main-x.main||y.m-x.m||(x.id<y.id?-1:1)).slice(0,DUO_LIFTS);
}
/* Why the gym is not compared, or null when it is. */
function duoGymMiss(P){
  const n=x=>duoFacts(x,'gym').length, a=n(P.a), b=n(P.b), late=duoLate(P,'gym');
  if(a&&b&&late)return[Object.assign({x:'gym',why:'late'},late)];
  return a<DUO_N||b<DUO_N?duoFew('gym','work',a,b,DUO_N):null;
}
/* Records beaten in a side, by the rule of Progress › Trend. */
function duoRecs(P){
  const rec=trdRecords(P.a.from<P.b.from?P.a.from:P.b.from);
  return(from,to)=>sum(statsSessions(from,to).map(s=>(rec[s.id]||[]).filter(r=>exById(r.exId)).length));
}
/* o: {l: the lifts by hand or null, on: the figures added to the usual ones}. A row marked w is a mean week; over the
   whole period it is that many weeks more (duoAll). m is how many workouts, or days, stand behind the thinner side. */
function duoGym(P,o){
  const none=duoGymMiss(P); if(none)return{miss:none};
  const on=k=>(o.on||[]).indexOf(k)>=0, n=x=>duoFacts(x,'gym').length, m=Math.min(n(P.a),n(P.b)), wk=v=>v/P.n*7, sets=x=>wk(statsTotals(x.from,x.end).sets), rows=[], miss=[];
  duoLifts(P,o.l).forEach(function(l){
    if(l.m<DUO_N){miss.push({x:'lift',id:l.id,why:'work',a:l.na,b:l.nb,need:DUO_N});return}
    rows.push(duoRow('lift','kg',l.a,l.b,{id:l.id,m:l.m}));
    if(on('ltop')&&l.ta>0&&l.tb>0)rows.push(duoRow('ltop','kg',l.ta,l.tb,{id:l.id,m:l.m}));
    if(on('lvol')&&l.va>0&&l.vb>0)rows.push(duoRow('lvol','n',wk(l.va),wk(l.vb),{id:l.id,m:l.m,w:1}));
  });
  rows.push(duoRow('sets','n',sets(P.a),sets(P.b),{m,w:1}));
  if(on('grec')){const r=duoRecs(P);rows.push(duoRow('grec','n',r(P.a.from,P.a.end),r(P.b.from,P.b.end),{m}))}
  if(on('mus')){
    const v=x=>volumeOf(statsSessions(x.from,x.end)).dir, va=v(P.a), vb=v(P.b);
    Object.keys(MUS).filter(k=>va[k]>0&&vb[k]>0).sort((x,y)=>va[y]+vb[y]-va[x]-vb[x]).forEach(k=>rows.push(duoRow('mus','d1',wk(va[k]),wk(vb[k]),{id:k,m,w:1})));
  }
  return{rows,miss};
}
/* Minutes per kilometre of a set of runs, in seconds: all their time over all their distance. */
const duoPace=l=>sum(l.map(r=>+r.dur*60))/sum(l.map(r=>+r.dist));
/* The runs a pace is of. One threshold for both sides, the later one's: a band that moved between them would be read as pace. */
function duoPaced(P,a,b){
  const thr=hrOn(P.a.end>P.b.end?P.a.end:P.b.end,'run').thr, timed=l=>l.filter(r=>+r.dur>0), easy=l=>timed(l).filter(r=>+r.hr>0&&thr>0&&zoneOf('hr',r.hr/thr)<=DUO_EASY);
  const ea=easy(a), eb=easy(b), on=ea.length>=DUO_N&&eb.length>=DUO_N, pa=on?ea:timed(a), pb=on?eb:timed(b);
  return pa.length>=DUO_N&&pb.length>=DUO_N?{on,a:pa,b:pb}:null;
}
const duoOuts=(x,sp)=>duoFacts(x,sp).map(f=>f.rec).filter(r=>+r.dist>0);
function duoMove(P,sp){
  const a=duoOuts(P.a,sp), b=duoOuts(P.b,sp), late=duoLate(P,'sport'), m=Math.min(a.length,b.length);
  if(a.length&&b.length&&late)return{miss:[Object.assign({x:sp,why:'late'},late)]};
  if(a.length<DUO_N||b.length<DUO_N)return{miss:duoFew(sp,'work',a.length,b.length,DUO_N)};
  const wk=(l,x)=>endurSum(l,sp,x.from,addDays(x.end,1)).dist/P.n*7, far=l=>Math.max(...l.map(r=>+r.dist));
  const rows=[duoRow('dist','km',wk(a,P.a),wk(b,P.b),{m,w:1})], p=sp==='run'&&duoPaced(P,a,b);
  if(p)rows.push(duoRow(p.on?'easy':'pace','pace',duoPace(p.a),duoPace(p.b),{m:Math.min(p.a.length,p.b.length)}));
  rows.push(duoRow('far','km',far(a),far(b),{m}));
  if(sp==='bike'){const w=x=>duoW20(x.from,x.end), wa=w(P.a), wb=w(P.b);if(wa&&wb)rows.push(duoRow('w20','w',wa,wb,{m}))}
  return{rows};
}
const duoW20=(from,to)=>(pwrCurve(from,to).find(o=>o.s===1200)||{}).w||null;
/* Every sport that is not the gym, a run or a ride, by the name its page has: hours a week. */
const duoSport=(x,id)=>{const o={};duoFacts(x).forEach(function(f){if(f.sport!=='swim'&&f.sport!=='other')return;
  const k=recapYKind(f.rec);if(id&&k!==id)return;const y=o[k]||(o[k]={n:0,min:0});if(+f.rec.dur>0){y.n++;y.min+=+f.rec.dur}});return o};
function duoOther(P){
  const a=duoSport(P.a), b=duoSport(P.b), ks=Object.keys(a).filter(k=>b[k]&&a[k].n>=DUO_N&&b[k].n>=DUO_N);
  if(!ks.length)return{};
  const late=duoLate(P,'sport'); if(late)return{miss:[Object.assign({x:'other',why:'late'},late)]};
  const wk=y=>y.min/60/P.n*7;
  return{rows:ks.sort(otherLast((x,y)=>a[y].min+b[y].min-a[x].min-b[x].min||(x<y?-1:1))).slice(0,DUO_SPORTS).map(k=>duoRow('sport','h',wk(a[k]),wk(b[k]),{id:k,m:Math.min(a[k].n,b[k].n),w:1}))};
}
/* How a daily reading is written. */
const DUO_READ={sleep:'min',rhr:'bpm',hrv:'ms',steps:'n'};
/* The weight's trend through a side, a value a day; null with too few weigh-ins, and never under 18 (recapWeight). */
const duoWeight=(P,x)=>recapWeight({from:x.from,to:x.end,days:P.n});
function duoBody(P,o){
  const rows=[], miss=[], need=duoNeed(P), a=duoWeight(P,P.a), b=duoWeight(P,P.b), mean=w=>avg(w.days.filter(k=>k!=null)), has=w=>w.days.filter(k=>k!=null).length;
  if(a&&b)rows.push(duoRow('weight','bw',mean(a),mean(b),{m:Math.min(has(a),has(b))}));
  else if(!ageMinorNow()&&P.n>=RC_W_MIN_SPAN){
    const n=x=>(ST.profile.bw||[]).filter(w=>w&&w.date>=x.from&&w.date<=x.end&&+w.kg>0).length;
    miss.push(...duoFew('weight','weigh',n(P.a),n(P.b),RC_W_MIN_N));
  }
  ['sleep','rhr'].concat(['hrv','steps'].filter(k=>(o.on||[]).indexOf(k)>=0)).forEach(function(k){
    const v=x=>rcvMean(k,x.from,x.end,need), va=v(P.a), vb=v(P.b), n=x=>rcvVals(k,x.from,x.end).length;
    if(va!=null&&vb!=null)rows.push(duoRow(k,DUO_READ[k],va,vb,{m:Math.min(n(P.a),n(P.b))}));
    else miss.push(...duoFew(k,k==='sleep'?'night':'day',n(P.a),n(P.b),need));
  });
  return{rows,miss};
}
/* Food by the days the app already counts as whole (weeklyFood, dayCounted), on half of the days at least. */
function duoFood(P){
  const a=weeklyFood(P.a.from,P.a.end), b=weeklyFood(P.b.from,P.b.end), need=Math.max(4,duoNeed(P));
  if(a&&b&&a.days>=need&&b.days>=need){const m=Math.min(a.days,b.days);return{rows:[duoRow('kcal','n',a.kcal,b.kcal,{m}),duoRow('prot','n',a.p,b.p,{m})]}}
  const n=x=>weeklyFoodLog(x.from,x.end).counted;
  return{miss:duoFew('food','food',n(P.a),n(P.b),need)};
}
/* The workouts of both sides, or null where they cannot be compared: also the tile's figure (ui/progress-strip.js).
   `areas`: the kinds of training to count, all of them when not given. */
const duoArea=s=>s==='gym'||s==='run'||s==='bike'?s:'other';
const duoTrained=(x,areas)=>duoFacts(x).filter(f=>!areas||areas.indexOf(duoArea(f.sport))>=0);
function duoWork(P,areas){
  const a=duoTrained(P.a,areas), b=duoTrained(P.b,areas); if(P.n<DUO_DAYS||!a.length||!b.length)return null;
  /* a kind whose log begins inside a side would be counted as a change of all of them */
  if(['gym','sport'].some(k=>duoLate(P,k)&&a.concat(b).some(f=>(f.sport==='gym')===(k==='gym'))))return null;
  return duoRow('work','n',a.length,b.length);
}
/* Workouts, hours, and records (or, with no gym on both sides, kilometres). Each stands on its own. A screen of runs
   does not count the gym (`areas`); none of them looked at, no totals. */
function duoTotals(P,gym,areas){
  const work=duoWork(P,areas), out=[]; if(!work)return out;
  const a=duoTrained(P.a,areas), b=duoTrained(P.b,areas); out.push(work);
  /* an hour nobody recorded is not made up, so hours are said only where most workouts have a time */
  const mins=l=>l.map(f=>calFactSize(f).min||0), timed=l=>mins(l).filter(m=>m>0).length>=l.length*CMP_MEAN_COVER;
  if(timed(a)&&timed(b))out.push(duoRow('hours','h0',sum(mins(a))/60,sum(mins(b))/60));
  if(gym){
    const n=duoRecs(P);
    out.push(duoRow('rec','n',n(P.a.from,P.a.end),n(P.b.from,P.b.end)));
  }else{
    const km=l=>sum(l.map(f=>calFactSize(f).dist||0)), ka=km(a), kb=km(b);
    if(ka>0&&kb>0)out.push(duoRow('km','n',ka,kb));
  }
  return out;
}

/* ---------- the lines ----------
   Any row as a line: a point a whole week, counted from the first day of each side, or a point a day in a period under
   two weeks. An amount (sum) with nothing in a week is a zero; a level, a best or a mean with too little is a gap. Days
   left over after the last whole week are in the rows, not in the line.
   A row's id: the five lines the screen has always had keep their short names, any other is its area and its key. */
const DUO_SHORT={'gym.sets':'gym','run.dist':'run','bike.dist':'bike','body.weight':'weight','body.sleep':'sleep'};
const duoRid=(area,r)=>{const k=area+'.'+r.k+(r.id?':'+r.id:'');return DUO_SHORT[k]||k};
const DUO_SUMS=['sets','mus','lvol','grec','dist','sport'];
function duoLine(P,rid){
  return stMemo('duoLine',[P.a.from,P.b.from,P.n,rid],function(){
    const step=P.n<DUO_DAYLINE?1:7, N=Math.floor(P.n/step), long=Object.keys(DUO_SHORT).find(k=>DUO_SHORT[k]===rid)||rid;
    const dot=long.indexOf('.'), area=long.slice(0,dot), tail=long.slice(dot+1), cut=tail.indexOf(':'), k=cut<0?tail:tail.slice(0,cut), id=cut<0?'':tail.slice(cut+1);
    const cols=(x,f)=>Array.from({length:N},(_,i)=>{const from=addDays(x.from,step*i);return f({from,end:addDays(from,step-1)},i)});
    const best=(l,f)=>l.length?Math.max(...l.map(f)):null, inn=w=>r=>r.date>=w.from&&r.date<=w.end;
    let f=null;
    if(area==='gym'){
      const lift=(key,all)=>(x,side)=>{const l=(duoRuns(P)[id]||[]).filter(r=>r.side===side);return cols(x,w=>{const v=l.filter(inn(w));return all?sum(v.map(r=>r[key])):best(v,r=>r[key])})};
      if(k==='sets')f=x=>cols(x,w=>statsTotals(w.from,w.end).sets);
      else if(k==='mus')f=x=>cols(x,w=>volumeOf(statsSessions(w.from,w.end)).dir[id]||0);
      else if(k==='grec'){const r=duoRecs(P);f=x=>cols(x,w=>r(w.from,w.end))}
      else if(k==='lift')f=lift('v');else if(k==='ltop')f=lift('top');else if(k==='lvol')f=lift('vol',true);
    }else if(area==='run'||area==='bike'){
      if(k==='dist')f=x=>cols(x,w=>endurSum(duoFacts(w,area).map(r=>r.rec),area,w.from,addDays(w.end,1)).dist);
      else if(k==='far')f=x=>{const l=duoOuts(x,area);return cols(x,w=>best(l.filter(inn(w)),r=>+r.dist))};
      else if(k==='w20')f=x=>cols(x,w=>duoW20(w.from,w.end));
      else if(k==='easy'||k==='pace'){const p=duoPaced(P,duoOuts(P.a,area),duoOuts(P.b,area));if(p)f=(x,side)=>cols(x,w=>{const l=p[side].filter(inn(w));return l.length?duoPace(l):null})}
    }else if(area==='other')f=x=>cols(x,w=>(duoSport(w,id)[id]||{min:0}).min/60);
    else if(area==='food')f=x=>cols(x,function(w){
      if(step>1){const v=weeklyFood(w.from,w.end);return v?k==='kcal'?v.kcal:v.p:null}
      const v=dayTotals(w.from);return w.from<today()&&v.kcal>0&&dayCounted(w.from,v.kcal)?k==='kcal'?v.kcal:v.p||0:null});
    else if(k==='weight')f=x=>{const w=duoWeight(P,x);return w?cols(x,(_,i)=>{const v=w.days[step*i+step-1];return v==null?null:v}):[]};
    else if(DUO_READ[k])f=x=>{const v=rcvVals(k,x.from,x.end);return cols(x,w=>step>1?cmpAgg(v,w.from,w.end,'mean'):(v.find(r=>r.date===w.from)||{v:null}).v)};
    if(!f)return null;
    const a=f(P.a,'a'), b=f(P.b,'b'), two=l=>l.filter(v=>v!=null).length>=2;
    return two(a)&&two(b)?{k:rid,a,b,step,sum:DUO_SUMS.indexOf(k)>=0}:null;
  });
}
/* The same line added up from the first day on: only of an amount. */
const duoGrow=l=>{let s=0;return l.map(v=>s+=v||0)};
/* A mean week over the whole period: as many weeks more. */
const duoAll=(P,r)=>r.w?Object.assign({},r,{a:r.a*P.n/7,b:r.b*P.n/7}):r;

/* ---------- what changed most ----------
   A share of a small number is large by itself, so a row is named only with DUO_TOP_N workouts (or DUO_TOP_DAYS days)
   behind it on both sides, and from a change of DUO_TOP_PCT percent. The longest run or ride is one outing, and records are
   rare by nature: neither is named. One row an area, or five lifts would say one thing five times. */
const DUO_BYDAY=['weight','sleep','rhr','hrv','steps','kcal','prot'];
function duoTop(areas){
  const far=r=>Math.abs(Math.log(r.a/r.b));
  return areas.map(function(A){
    const l=A.rows.filter(r=>r.k!=='far'&&r.k!=='grec'&&r.a>0&&r.b>0&&r.m>=(DUO_BYDAY.indexOf(r.k)>=0?DUO_TOP_DAYS:DUO_TOP_N)&&Math.abs(r.a/r.b-1)*100>=DUO_TOP_PCT);
    return l.length?{k:A.k,row:l.sort((x,y)=>far(y)-far(x))[0]}:null;
  }).filter(Boolean).sort((x,y)=>far(y.row)-far(x.row)).slice(0,DUO_TOP);
}

const DUO_AREAS=[['gym',duoGym],['run',p=>duoMove(p,'run')],['bike',p=>duoMove(p,'bike')],['other',duoOther],['body',duoBody],['food',duoFood]];
/* Is there any area to compare: duoData(P).areas.length>0, asked without working all of them out. The strip in
   Statistics asks on every draw (test/perf-budget.test.js: it drew in 3.2 copies of the state, over the budget of 3). */
const duoHas=P=>stMemo('duoHas',[P.a.from,P.b.from,P.n],()=>P.n>=DUO_DAYS&&(!duoGymMiss(P)||DUO_AREAS.slice(1).some(x=>((x[1](P,{})||{}).rows||[]).length>0)));
/* o: {l, on} for the rows (duoGym, duoBody), areas: the kinds of training the totals are of. */
function duoData(P,o){
  o=o||{};
  return stMemo('duoData',[P.a.from,P.b.from,P.n,o.l||null,o.on||[],o.areas||null],function(){
    const out={tot:[],areas:[],miss:[]}; if(P.n<DUO_DAYS)return out;
    DUO_AREAS.forEach(function(x){
      const r=x[1](P,o); if(r.rows&&r.rows.length)out.areas.push({k:x[0],rows:r.rows});
      out.miss.push(...(r.miss||[]));
    });
    const gym=out.areas.some(A=>A.k==='gym')&&(!o.areas||o.areas.indexOf('gym')>=0);
    out.tot=duoTotals(P,gym,o.areas||null);
    return out;
  });
}
