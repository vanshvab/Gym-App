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
     m:2026-11   a month      s:2026-09   the three months from September      y:2026   a year
     d:2026-09-01:2026-11-30   the person's own dates

     duoSpan(id)          {id, k, from, to, days} or null
     duoPair(a, b)        what is compared: {a, b, n, going, cut, auto}; '' is "not chosen"
     duoData(P)           {tot, areas, charts, miss} for a pair
     duoList(k)           the ids of one kind that hold anything, newest first

   Layer rule: files under domain/ never touch the DOM. Nothing is written. */

/* The shortest period, the fewest workouts on each side, and how late into a period its log may begin.
   @source S380 */
const DUO_DAYS=7, DUO_N=3, DUO_LATE=0.1;
/* How many lifts and how many other sports are listed. @source S381 */
const DUO_LIFTS=4, DUO_SPORTS=4;
/* An easy run: its average pulse in zone 1 or 2. @source S382 */
const DUO_EASY=2;

const DUO_KINDS=['m','s','y','d'];
const duoEnd=(from,months)=>addDays(cmpColStep(from,'m',months),-1);
function duoSpan(id){
  const p=String(id||'').split(':'), k=p[0];
  let from=null, to=null;
  if(k==='m'&&ymOk(p[1])){from=p[1]+'-01';to=duoEnd(from,1)}
  else if(k==='s'&&ymOk(p[1])&&+p[1].slice(5)%3===0){from=p[1]+'-01';to=duoEnd(from,3)}
  else if(k==='y'&&/^20\d\d$/.test(p[1]||'')){from=p[1]+'-01-01';to=p[1]+'-12-31'}
  else if(k==='d'&&calDay(p[1])&&calDay(p[2])&&dayGap(p[1],p[2])+1>=DUO_DAYS){from=p[1];to=p[2]}
  return from?{id:String(id),k,from,to,days:dayGap(from,to)+1}:null;
}
/* The id of the period of kind k that holds the day d: its month, its season, its year. */
function duoOf(k,d){
  if(k==='m')return'm:'+d.slice(0,7);
  if(k==='y')return'y:'+d.slice(0,4);
  return's:'+cmpColStep(d.slice(0,8)+'01','m',-(+d.slice(5,7)%3)).slice(0,7);
}
/* The same period a year earlier, or the one just before it. */
function duoYearBack(x){
  if(x.k!=='d')return duoOf(x.k,cmpColStep(x.from,'m',-12));
  const y=(+x.from.slice(0,4)-1)+x.from.slice(4), from=calDay(y)?y:y.slice(0,8)+'28';      // 29 February
  return'd:'+from+':'+addDays(from,x.days-1);
}
function duoBefore(x){
  return x.k==='d'?'d:'+addDays(x.from,-x.days)+':'+addDays(x.from,-1):duoOf(x.k,addDays(x.from,-1));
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
  let b=open(bId);
  if(b&&b.k==='d'&&a.k==='d')b=open('d:'+b.from+':'+addDays(b.from,a.days-1));      // as long as the first, always
  return b&&b.k===a.k&&b.from!==a.from?duoJoin(a,b):duoAuto(a);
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

/* The best estimated max of each lift done often enough on both sides, read one way on both (with the reserve or
   without, exE1Pick). Pull-ups and dips are counted above bodyweight, where a percent means nothing: not here. */
function duoLifts(P){
  const by={}, put=(x,side)=>statsSessions(x.from,x.end).forEach(s=>[...new Set((s.entries||[]).map(e=>e&&e.exId))].forEach(function(id){
    const ex=exById(id); if(!ex||liftSigned(id)||!trackHasReps(exTrack(ex)))return;
    const e=exE1(exEntryOf(s,id),s.date); if(exE1Has(e)||exE1HasBare(e))(by[id]=by[id]||[]).push({side,e1x:e});
  }));
  put(P.a,'a');put(P.b,'b');
  return Object.keys(by).map(function(id){
    const rows=exE1Pick(by[id],'v').filter(r=>r.v>0), v=s=>rows.filter(r=>r.side===s).map(r=>r.v), a=v('a'), b=v('b');
    return{id,n:Math.min(a.length,b.length),main:exById(id).t==='compound',a:Math.max(0,...a),b:Math.max(0,...b)};
  }).filter(x=>x.n>=DUO_N).sort((x,y)=>y.main-x.main||y.n-x.n||(x.id<y.id?-1:1)).slice(0,DUO_LIFTS);
}
/* Why the gym is not compared, or null when it is. */
function duoGymMiss(P){
  const n=x=>duoFacts(x,'gym').length, a=n(P.a), b=n(P.b), late=duoLate(P,'gym');
  if(a&&b&&late)return[Object.assign({x:'gym',why:'late'},late)];
  return a<DUO_N||b<DUO_N?duoFew('gym','work',a,b,DUO_N):null;
}
function duoGym(P){
  const miss=duoGymMiss(P); if(miss)return{miss};
  const sets=x=>statsTotals(x.from,x.end).sets/P.n*7;
  return{rows:duoLifts(P).map(l=>duoRow('lift','kg',l.a,l.b,{id:l.id})).concat(duoRow('sets','n',sets(P.a),sets(P.b)))};
}
/* Minutes per kilometre of a set of runs, in seconds: all their time over all their distance. */
const duoPace=l=>sum(l.map(r=>+r.dur*60))/sum(l.map(r=>+r.dist));
function duoMove(P,sp){
  const at=x=>duoFacts(x,sp).map(f=>f.rec).filter(r=>+r.dist>0), a=at(P.a), b=at(P.b), late=duoLate(P,'sport');
  if(a.length&&b.length&&late)return{miss:[Object.assign({x:sp,why:'late'},late)]};
  if(a.length<DUO_N||b.length<DUO_N)return{miss:duoFew(sp,'work',a.length,b.length,DUO_N)};
  const wk=(l,x)=>endurSum(l,sp,x.from,addDays(x.end,1)).dist/P.n*7, far=l=>Math.max(...l.map(r=>+r.dist));
  const rows=[duoRow('dist','km',wk(a,P.a),wk(b,P.b))];
  if(sp==='run'){
    /* one threshold for both sides, the later one's: a band that moved between them would be read as pace */
    const thr=hrOn(P.a.end>P.b.end?P.a.end:P.b.end,'run').thr, timed=l=>l.filter(r=>+r.dur>0), easy=l=>timed(l).filter(r=>+r.hr>0&&thr>0&&zoneOf('hr',r.hr/thr)<=DUO_EASY);
    const ea=easy(a), eb=easy(b), on=ea.length>=DUO_N&&eb.length>=DUO_N, pa=on?ea:timed(a), pb=on?eb:timed(b);
    if(pa.length>=DUO_N&&pb.length>=DUO_N)rows.push(duoRow(on?'easy':'pace','pace',duoPace(pa),duoPace(pb)));
  }
  rows.push(duoRow('far','km',far(a),far(b)));
  if(sp==='bike'){
    const w=x=>(pwrCurve(x.from,x.end).find(o=>o.s===1200)||{}).w, wa=w(P.a), wb=w(P.b);
    if(wa&&wb)rows.push(duoRow('w20','w',wa,wb));
  }
  return{rows};
}
/* Every sport that is not the gym, a run or a ride, by the name its page has: hours a week. */
function duoOther(P){
  const at=x=>{const o={};duoFacts(x).forEach(function(f){if(f.sport!=='swim'&&f.sport!=='other')return;
    const k=recapYKind(f.rec),y=o[k]||(o[k]={n:0,min:0});if(+f.rec.dur>0){y.n++;y.min+=+f.rec.dur}});return o};
  const a=at(P.a), b=at(P.b), ks=Object.keys(a).filter(k=>b[k]&&a[k].n>=DUO_N&&b[k].n>=DUO_N);
  if(!ks.length)return{};
  const late=duoLate(P,'sport'); if(late)return{miss:[Object.assign({x:'other',why:'late'},late)]};
  const wk=y=>y.min/60/P.n*7;
  return{rows:ks.sort(otherLast((x,y)=>a[y].min+b[y].min-a[x].min-b[x].min||(x<y?-1:1))).slice(0,DUO_SPORTS).map(k=>duoRow('sport','h',wk(a[k]),wk(b[k]),{id:k}))};
}
/* The weight's trend through a side, a value a day; null with too few weigh-ins, and never under 18 (recapWeight). */
const duoWeight=(P,x)=>recapWeight({from:x.from,to:x.end,days:P.n});
function duoBody(P){
  const rows=[], miss=[], need=duoNeed(P), a=duoWeight(P,P.a), b=duoWeight(P,P.b), mean=w=>avg(w.days.filter(k=>k!=null));
  if(a&&b)rows.push(duoRow('weight','bw',mean(a),mean(b)));
  else if(!ageMinorNow()&&P.n>=RC_W_MIN_SPAN){
    const n=x=>(ST.profile.bw||[]).filter(w=>w&&w.date>=x.from&&w.date<=x.end&&+w.kg>0).length;
    miss.push(...duoFew('weight','weigh',n(P.a),n(P.b),RC_W_MIN_N));
  }
  ['sleep','rhr'].forEach(function(k){
    const v=x=>rcvMean(k,x.from,x.end,need), va=v(P.a), vb=v(P.b), n=x=>rcvVals(k,x.from,x.end).length;
    if(va!=null&&vb!=null)rows.push(duoRow(k,k==='sleep'?'min':'bpm',va,vb));
    else miss.push(...duoFew(k,k==='sleep'?'night':'day',n(P.a),n(P.b),need));
  });
  return{rows,miss};
}
/* Food by the days the app already counts as whole (weeklyFood, dayCounted), on half of the days at least. */
function duoFood(P){
  const a=weeklyFood(P.a.from,P.a.end), b=weeklyFood(P.b.from,P.b.end), need=Math.max(4,duoNeed(P));
  if(a&&b&&a.days>=need&&b.days>=need)return{rows:[duoRow('kcal','n',a.kcal,b.kcal),duoRow('prot','n',a.p,b.p)]};
  const n=x=>weeklyFoodLog(x.from,x.end).counted;
  return{miss:duoFew('food','food',n(P.a),n(P.b),need)};
}
/* The workouts of both sides, or null where they cannot be compared: also the tile's figure (ui/progress-strip.js). */
function duoWork(P){
  const a=duoFacts(P.a), b=duoFacts(P.b); if(P.n<DUO_DAYS||!a.length||!b.length)return null;
  /* a kind whose log begins inside a side would be counted as a change of all of them */
  if(['gym','sport'].some(k=>duoLate(P,k)&&a.concat(b).some(f=>(f.sport==='gym')===(k==='gym'))))return null;
  return duoRow('work','n',a.length,b.length);
}
/* Workouts, hours, and records (or, with no gym on both sides, kilometres). Each stands on its own. */
function duoTotals(P,gym){
  const work=duoWork(P), out=[]; if(!work)return out;
  const a=duoFacts(P.a), b=duoFacts(P.b); out.push(work);
  /* an hour nobody recorded is not made up, so hours are said only where most workouts have a time */
  const mins=l=>l.map(f=>calFactSize(f).min||0), timed=l=>mins(l).filter(m=>m>0).length>=l.length*CMP_MEAN_COVER;
  if(timed(a)&&timed(b))out.push(duoRow('hours','h0',sum(mins(a))/60,sum(mins(b))/60));
  if(gym){
    const rec=trdRecords(P.a.from<P.b.from?P.a.from:P.b.from), n=x=>sum(statsSessions(x.from,x.end).map(s=>(rec[s.id]||[]).filter(r=>exById(r.exId)).length));
    out.push(duoRow('rec','n',n(P.a),n(P.b)));
  }else{
    const km=l=>sum(l.map(f=>calFactSize(f).dist||0)), ka=km(a), kb=km(b);
    if(ka>0&&kb>0)out.push(duoRow('km','n',ka,kb));
  }
  return out;
}

/* ---------- the lines ----------
   A point a whole week, counted from the first day of each side. A week with no training is a zero, a week with too few
   nights is a gap. Days left over after the last whole week are in the rows, not in the line. */
function duoLine(P,k){
  const N=Math.floor(P.n/7), wks=x=>Array.from({length:N},(_,i)=>[addDays(x.from,7*i),addDays(x.from,7*i+6)]);
  const at={
    gym:x=>wks(x).map(w=>statsTotals(w[0],w[1]).sets),
    run:x=>wks(x).map(w=>endurSum(duoFacts({from:w[0],end:w[1]},'run').map(f=>f.rec),'run',w[0],addDays(w[1],1)).dist),
    bike:x=>wks(x).map(w=>endurSum(duoFacts({from:w[0],end:w[1]},'bike').map(f=>f.rec),'bike',w[0],addDays(w[1],1)).dist),
    weight:x=>{const d=duoWeight(P,x).days;return wks(x).map((w,i)=>d[7*i+6])},
    sleep:x=>{const v=rcvVals('sleep',x.from,x.end);return wks(x).map(w=>cmpAgg(v,w[0],w[1],'mean'))}
  }[k];
  const a=at(P.a), b=at(P.b), two=l=>l.filter(v=>v!=null).length>=2;
  return two(a)&&two(b)?{k,a,b}:null;
}

const DUO_AREAS=[['gym',duoGym],['run',p=>duoMove(p,'run')],['bike',p=>duoMove(p,'bike')],['other',duoOther],['body',duoBody],['food',duoFood]];
/* Is there any area to compare: duoData(P).areas.length>0, asked without working all of them out. The strip in
   Statistics asks on every draw (test/perf-budget.test.js: it drew in 3.2 copies of the state, over the budget of 3). */
const duoHas=P=>stMemo('duoHas',[P.a.from,P.b.from,P.n],()=>P.n>=DUO_DAYS&&(!duoGymMiss(P)||DUO_AREAS.slice(1).some(x=>((x[1](P)||{}).rows||[]).length>0)));
function duoData(P){
  return stMemo('duoData',[P.a.from,P.b.from,P.n],function(){
    const out={tot:[],areas:[],charts:[],miss:[]}; if(P.n<DUO_DAYS)return out;
    const has={};
    DUO_AREAS.forEach(function(x){
      const r=x[1](P); if(r.rows&&r.rows.length){out.areas.push({k:x[0],rows:r.rows});r.rows.forEach(o=>{has[x[0]+' '+o.k]=1})}
      out.miss.push(...(r.miss||[]));
    });
    out.tot=duoTotals(P,!!has['gym sets']);
    out.charts=[['gym','gym sets'],['run','run dist'],['bike','bike dist'],['weight','body weight'],['sleep','body sleep']]
      .filter(x=>has[x[1]]).map(x=>duoLine(P,x[0])).filter(Boolean);
    return out;
  });
}
