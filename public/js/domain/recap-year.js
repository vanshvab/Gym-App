/* OVERHUMAN — the year as a story: what each of its screens says.

   Ivan, 22 Dec, of the pictures: «Річну частину дуже гарно виглядає… прям капець як подобається», then his picks:
   the numbers on one screen, records on a screen of their own, the usual hour, the radar, each sport in its colour.
   This file holds the figures, ui/screen-recap-year.js draws them. The rules are the month's (domain/recap.js):
   every figure comes from the selector its own screen uses, a part with too little behind it is null and has no
   screen, nobody under 18 is shown a weight, and the cycle is not read here.

     days, sport      ST.sessions / actsIn              Statistics, the Sport modes
     lifted, numbers  statsTotals, countedSets, weekTrained     Statistics, the profile's streak
     lift, records    trdRecords, liftBests             Progress › Trend, the exercise card
     muscles          distSets                          the distribution radar
     hour             sessions that carry a real start
     private          trendAt, rcvMean, weeklyFood      Health, Recovery, the weekly report

   A year that began part-way for this person («з червня») is counted from its first month and says so: shares and
   weekly averages are over the months there are, never over a year that was not recorded.

     recapYear(y)     the story, `screens` naming the ones to draw; y is 'YYYY'
     recapYears()     the years that have one, newest first, the one still going included (Ivan, 26 Dec: «Та й 2026 року немає»)
     recapYGoing(y)   that year is not over: its row says so, and it is held against the same days of the year before
     recapYearDue()   the year whose card is up now, or null */

/* The card for the year stands from 28 December to 14 January; a year needs two months of its own to be told
   apart from a month. @source S251 */
const RECAP_Y_OPEN='12-28', RECAP_Y_SHUT='01-14', RECAP_Y_MONTHS=2;
/* The usual hour is said from this many workouts with a real start, when they are at least half of all. @source S252 */
const RECAP_Y_STARTS=20;
/* A lift's growth is a line of months, not of two points. @source S253 */
const RECAP_Y_LIFT_MONTHS=3;
/* A month's worth of nights or of food days, before a year's average is said. @source S251 */
const RECAP_Y_MIN_DAYS=30;
/* The parts of the day by the hour a workout starts: morning, day, evening, night. @source S252 */
const RECAP_Y_PARTS=[5,12,17,22];

const recapYOk=y=>/^20\d\d$/.test(String(y||''));
/* The first day anything was trained, ever: what a year may honestly start from. */
function recapYFirst(){
  return stMemo('recapYFirst',[],()=>Object.keys(trainedDays()).sort()[0]||null);
}
function recapYRange(y){
  const first=recapYFirst(), end=y+'-12-31', to=end<today()?end:today();
  const part=!!first&&first.slice(0,4)===y&&first.slice(5,7)!=='01', from=part?first.slice(0,7)+'-01':y+'-01-01';
  const months=[];for(let ym=from.slice(0,7);ym<=to.slice(0,7);ym=ymNext(ym))months.push(ym);
  return{y,from,to,part,since:part?+first.slice(5,7):1,days:dayGap(from,to)+1,months};
}
/* The same stretch of the year before, only when that year was recorded from its January on: against half a year,
   "more than in 2025" would be about when the log was begun. The year still going is held against the same days. */
function recapYPrev(r,fn){
  const p=String(+r.y-1), first=recapYFirst();
  if(r.nested||!first||first>p+'-01-31'||r.part)return null;
  const q=recapYRange(p), to=p+r.to.slice(4), x=Object.assign({},q,{to:isDay(to)?to:q.to,nested:true});
  return Object.keys(trainedDays()).some(d=>d>=x.from&&d<=x.to)?fn(x):null;
}
/* Every day of the year with what was done on it: {gym, kinds:{bike,run,…}}. */
/* a sport is the one the Sport menu files the activity under (domain/sport-modes.js) */
const recapYKind=a=>{const s=actSport(a.type);return s==='other'?smoNamed(a)||'other':s};
function recapYDays(r){
  const on={}, at=d=>on[d]||(on[d]={gym:0,kinds:{},min:0});
  statsSessions(r.from,r.to).forEach(s=>{if(sessionCounted(s)){const x=at(s.date);x.gym++;x.min+=+s.durationMin>0?+s.durationMin:0}});
  recapActs(r.from,r.to).forEach(a=>{const x=at(a.date),k=recapYKind(a);x.kinds[k]=(x.kinds[k]||0)+1;x.min+=+a.dur>0?+a.dur:0});
  const ks=Object.keys(on);
  if(!ks.length)return null;
  return{n:ks.length,on,mixed:ks.filter(d=>(on[d].gym?1:0)+Object.keys(on[d].kinds).length>1).length,prev:recapYPrev(r,p=>recapYDays(p).n)};
}
function recapYLifted(r){
  const kg=r.months.map(ym=>{const m=monthRange(ym);return statsTotals(m.from,m.to<r.to?m.to:r.to).volume}), all=statsTotals(r.from,r.to).volume;
  if(!(all>=1000)||kg.filter(v=>v>0).length<RECAP_Y_MONTHS)return null;
  const best=kg.indexOf(Math.max.apply(null,kg));
  return{kg,all,best:r.months[best],prev:recapYPrev(r,p=>statsTotals(p.from,p.to).volume)};
}
/* The best weight each month did for one movement, by the records' own reading of a set (real weight, working). */
function recapYTops(exId,r){
  const up=!exAsst(exId), by={};
  statsSessions(r.from,r.to).forEach(s=>(s.entries||[]).forEach(en=>{if(en.exId!==exId)return;workSets(en).forEach(x=>{
    const w=+x.w||0, ym=ymOf(s.date);if(!(w>0&&+x.reps>0))return;if(by[ym]==null||(up?w>by[ym]:w<by[ym]))by[ym]=w})}));
  return r.months.map(ym=>by[ym]==null?null:by[ym]);
}
/* The exercise of the year: the one whose best weight grew most from its first month to its best one. Free weights
   first: a plate on a machine is not a plate on a bar, and a leg press would win every year. */
function recapYLift(r){
  const ids={};statsSessions(r.from,r.to).forEach(s=>(s.entries||[]).forEach(en=>{ids[en.exId]=1}));
  const rows=Object.keys(ids).map(id=>{const ex=exById(id);if(!ex||exAsst(id)||!exCountsVolume(ex))return null;
    const v=recapYTops(id,r), has=v.filter(x=>x!=null);if(has.length<RECAP_Y_LIFT_MONTHS)return null;
    const was=has[0], now=Math.max.apply(null,has), gain=Math.round((now-was)*100)/100;
    return gain>0?{id,v,was,now,gain,free:ex.t==='compound'&&(ex.eq==='barbell'||ex.eq==='dumbbell')}:null}).filter(Boolean)
    .sort((a,b)=>b.gain-a.gain||b.now-a.now||(a.id<b.id?-1:1));
  return rows.find(x=>x.free)||rows[0]||null;
}
/* Records by the records page's rule, one for each time an exercise set one in a workout; the first time a movement
   is logged is not a record (there was nothing to beat), so a year of new movements is not a year of records. */
function recapYRecords(r){
  const rec=trdRecords(r.from), days=recapRecordDays(r.from,r.to,rec), ids=Object.keys(days);
  if(!ids.length)return null;
  const n=sum(statsSessions(r.from,r.to).map(s=>(rec[s.id]||[]).filter(x=>exById(x.exId)).length));
  const rows=ids.map(id=>recapJump(id,{from:r.from,to:r.to},days[id])).filter(Boolean)
    .sort((a,b)=>b.gain/b.was-a.gain/a.was||b.gain-a.gain||(a.id<b.id?-1:1));
  return{n,ex:ids.length,rows};
}
function recapYMuscles(r){
  const ss=statsSessions(r.from,r.to), sets=countSets(ss), D=distSets(ss,r.days/7), v=volumeOf(ss).dir;
  const all=Object.keys(MUS).filter(k=>v[k]>0).map(k=>({m:k,n:v[k]})).sort((a,b)=>b.n-a.n||(a.m<b.m?-1:1));
  if(!sets||all.length<3)return null;
  const p=(+r.y-1)+'', b=recapYFirst()<p+'-02-01'?statsSessions(p+'-01-01',p+'-12-31'):[];
  return{sets,all,dist:D,before:b.length?distSets(b,dayGap(p+'-01-01',p+'-12-31')/7).dir:null};
}
/* The start of a workout as minutes of the day, or null where the record has none: a file without a clock is stored
   at noon or midnight sharp, and a start on another day than the workout's own is a clock in the wrong zone. */
function recapYStart(s){
  if(typeof s.started!=='number'||!isFinite(s.started)||s.src==='photo')return null;
  const d=new Date(s.started), m=d.getHours()*60+d.getMinutes();
  if(iso(d)!==s.date||((m===0||m===720)&&!d.getSeconds()))return null;
  return m;
}
function recapYHour(r){
  const ss=statsSessions(r.from,r.to).filter(sessionCounted), at=ss.map(s=>({m:recapYStart(s),wd:(new Date(s.date+'T12:00:00').getDay()+6)%7})).filter(x=>x.m!=null);
  if(at.length<RECAP_Y_STARTS||at.length*2<ss.length)return null;
  /* the night belongs to the evening before it, so 00:30 stands after 23:00 and not before 6:00 */
  const day0=RECAP_Y_PARTS[0]*60, late=m=>m<day0?m+1440:m, part=m=>{let p=0;RECAP_Y_PARTS.forEach((x,i)=>{if(late(m)/60>=x)p=i});return p};
  const grid=RECAP_Y_PARTS.map(()=>[0,0,0,0,0,0,0]);at.forEach(x=>{grid[part(x.m)][x.wd]++});
  const top=recapYOften(grid);
  /* the hour is that of the part of the day it is most often in: someone who trains at 7 and at 19 never starts at 13 */
  const v=at.filter(x=>!top||part(x.m)===top.part).map(x=>late(x.m)).sort((a,b)=>a-b), mid=v[Math.floor((v.length-1)/2)];
  return{n:at.length,usual:Math.round(mid/15)*15%1440,grid,top};
}
/* When it is most often: the one fullest cell {part, wd, n}. When several are as full, only the part of the day they
   make the most of, with all its workouts and wd null; when that is a draw too, null. */
function recapYOften(grid){
  const max=Math.max.apply(null,grid.map(g=>Math.max.apply(null,g))), c=[];
  grid.forEach((g,part)=>g.forEach((n,wd)=>{if(n===max)c.push({part,wd,n})}));
  if(c.length===1)return c[0];
  const p=grid.map((g,part)=>({part,wd:null,n:sum(g)})).filter(x=>c.some(y=>y.part===x.part)).sort((a,b)=>b.n-a.n);
  return p.length>1&&p[0].n===p[1].n?null:p[0];
}
/* The other sports: times, kilometres, hours. A watch entry with no distance still counts as a time. */
function recapYSport(r){
  const by={};
  recapActs(r.from,r.to).forEach(a=>{const k=recapYKind(a),x=by[k]||(by[k]={k,n:0,km:0,min:0,max:0});
    x.n++;const km=+a.dist>0?+a.dist:0;x.km+=km;x.max=Math.max(x.max,km);x.min+=+a.dur>0?+a.dur:0});
  const rows=Object.keys(by).map(k=>by[k]);if(!rows.length)return null;
  const km=sum(rows.map(x=>x.km)), min=sum(rows.map(x=>x.min)), far=rows.slice().sort((a,b)=>b.max-a.max)[0];
  const unit=km>=1?'km':'min';
  rows.sort((a,b)=>otherLast(()=>b[unit]-a[unit]||b.n-a.n)(a.k,b.k));
  return{rows,km,min,n:sum(rows.map(x=>x.n)),unit,far:far.max>0?far:null};
}
/* The longest run of trained weeks inside the year; the week still going cannot have been missed. */
function recapYRun(r){
  let run=0,best=0;
  for(let ws=weekStart(r.from);ws<=r.to;ws=addDays(ws,7)){
    const on=weekTrained(ws,addDays(ws,6)<r.to?addDays(ws,6):r.to);
    if(!on&&addDays(ws,6)>=today())break;
    run=on?run+1:0;if(run>best)best=run;
  }
  return best;
}
function recapYNumbers(r,rec){
  const T=statsTotals(r.from,r.to);if(!T.workouts)return null;
  let reps=0;statsSessions(r.from,r.to).forEach(s=>(s.entries||[]).forEach(en=>workSets(en).forEach(x=>{reps+=+x.reps||0})));
  return{workouts:T.workouts,min:T.minutes,sets:T.sets,reps,kg:T.volume,rec:rec?rec.n:0,run:recapYRun(r)};
}
/* Weight, sleep and food together, on the one screen that is only the person's own. */
function recapYPrivate(r){
  const out={wt:null,sleep:null,food:null};
  if(!ageMinorNow()){
    const raw=(ST.profile.bw||[]).filter(b=>b&&b.date>=r.from&&b.date<=r.to&&+b.kg>0).map(b=>b.date).sort();
    if(raw.length>=RC_W_MIN_N&&dayGap(raw[0],raw[raw.length-1])>=30*RECAP_Y_MONTHS){
      const s=trendSeries(dayGap(r.from,today())+60), a=raw[0], n=Math.min(52,Math.floor(dayGap(a,r.to)/7)), pts=[];
      for(let i=0;i<=n;i++){const d=addDays(a,Math.round(i*dayGap(a,r.to)/n)),k=trendAt(s,d);if(k!=null)pts.push({d,k})}
      if(pts.length>1){const w=weeklyR(pts[0].k), e=weeklyR(pts[pts.length-1].k);out.wt={from:a,start:w,end:e,d:weeklyR(e-w),pts}}
    }
  }
  /* half of the nights since the first one the year holds: a watch bought in June is judged from June */
  const nights=rcvVals('sleep',r.from,r.to);
  if(nights.length){const f=nights.map(x=>x.date).sort()[0], need=Math.max(RECAP_Y_MIN_DAYS,Math.ceil((dayGap(f,r.to)+1)*CMP_MEAN_COVER)), v=rcvMean('sleep',r.from,r.to,need);
    if(v!=null)out.sleep={avg:Math.round(v),n:nights.length}}
  const f=weeklyFood(r.from,r.to);if(f&&f.days>=RECAP_Y_MIN_DAYS)out.food=f;
  return out.wt||out.sleep||out.food?out:null;
}

/* ---------- the photos of the year ----------
   Ivan, 22 Dec, variant B: one photo a month, and only the ones the person chose. The choice is the ids, kept in the
   year's record ({'2026-08': 'bp-2026-08-20-front'}, '' = taken off); the pictures stay on the phone (data/photos.js).
   Closed to anyone not known to be 18. A photo deleted since is no longer listed, so it is gone from here too. */
function recapYShots(r){
  if(ageClassNow()!=='adult')return[];
  const out=[], own=d=>typeof d==='string'&&d>=r.from&&d<=r.to;
  (ST.profile.bp||[]).forEach(b=>{if(b&&own(b.date))(b.poses||[]).forEach(p=>out.push({ym:ymOf(b.date),date:b.date,pose:p,id:'bp-'+b.date+'-'+p}))});   // bpId, ui/screen-body.js
  ST.sessions.forEach(s=>{if(s&&s.photo&&own(s.date))out.push({ym:ymOf(s.date),date:s.date,pose:null,id:String(s.photo)})});
  return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}
const recapYChosen=y=>{const c=recapRec(y).ph;return c&&typeof c==='object'?c:{}};
function recapYPicks(r){
  const c=recapYChosen(r.from.slice(0,4)), S=recapYShots(r);
  return r.months.map(ym=>c[ym]&&S.find(s=>s.ym===ym&&s.id===c[ym])).filter(Boolean);
}
/* One a month: another of the same month takes its place, the same one again takes it off. */
function recapYPick(y,ym,id){const c=recapYChosen(y);recapEdit(y,{ph:Object.assign({},c,{[ym]:c[ym]===id?'':id})})}

function recapYear(y){
  if(!recapYOk(y)||y>today().slice(0,4))return null;
  return stMemo('recapYear',[y,today()],()=>{
    const r=recapYRange(y), days=recapYDays(r), lifted=recapYLifted(r), rec=recapYRecords(r);
    const out={ym:y,year:true,range:r,days,lifted,lift:recapYLift(r),rec,mus:recapYMuscles(r),hour:recapYHour(r),sport:recapYSport(r),num:recapYNumbers(r,rec),me:recapYPrivate(r),ph:recapYPicks(r),shots:recapYShots(r).length,screens:[]};
    if(days)out.screens.push('ydays');
    out.fact=lifted?recapFactOf(lifted.all,y):null;out.fars=recapFarsOf(recapActs(r.from,r.to),y,(p=>({list:recapActs(p.from,p.to),id:String(+y-1)}))(recapYRange(String(+y-1))));out.far=out.fars[0]||null;
    if(lifted)out.screens.push('yvol');
    if(out.fact)out.screens.push('fact');
    if(out.lift)out.screens.push('ylift');
    if(rec)out.screens.push('yrec');
    if(out.mus)out.screens.push('ymus');
    if(out.hour)out.screens.push('yhour');
    if(out.sport)out.screens.push('ysport');
    out.screens.push(...recapFarKeys(out));
    if(out.num&&out.num.workouts>1)out.screens.push('ynum');
    if(out.me)out.screens.push('yme');
    if(out.ph.length)out.screens.push('yph');
    if(out.screens.length)out.screens.push('yend');
    return out;
  });
}
/* Has the year any screen at all: recapYear(y).screens.length>0, asked part by part and only until one is there. The card
   in Statistics asks on every draw from 28 December, and telling the whole year for a yes took the page over its budget
   (test/perf-budget.test.js, 28 Dec: 4 copies of the state, 3 allowed). */
function recapYAny(y){
  const r=recapYRange(y), num=()=>{const n=recapYNumbers(r,recapYRecords(r));return n&&n.workouts>1};
  if(statsSessions(r.from,r.to).some(sessionCounted)||recapActs(r.from,r.to).length)return true;      // recapYDays has a day
  return !!(recapYLifted(r)||recapYHour(r)||recapYSport(r)||recapYPrivate(r)||recapYPicks(r).length||recapYMuscles(r)||recapYLift(r)||recapYRecords(r)||num());
}
/* A year is told when it holds two months with something in them. */
function recapYHas(y){
  return stMemo('recapYHas',[y,today()],()=>{
    const on={};Object.keys(trainedDays()).forEach(d=>{if(d.slice(0,4)===y&&d<=today())on[d.slice(0,7)]=1});
    (ST.food.log||[]).forEach(e=>{if(e&&e.date&&e.date.slice(0,4)===y&&e.date<=today())on[e.date.slice(0,7)]=1});
    return Object.keys(on).length>=RECAP_Y_MONTHS&&recapYAny(y);
  });
}
/* Which year's card is up: this one from 28 December, the last one until 14 January. */
function recapYearNow(){const d=today(), md=d.slice(5), y=+d.slice(0,4);return md>=RECAP_Y_OPEN?String(y):md<=RECAP_Y_SHUT?String(y-1):null}
function recapYearDue(){const y=recapYearNow();return y&&!recapRec(y).closed&&recapYHas(y)?y:null}
/* A year not over yet. */
const recapYGoing=y=>y===today().slice(0,4);
/* Every year with a story, the one still going too: only its card in Statistics waits for 28 December. */
function recapYears(){
  const first=[recapYFirst()].concat((ST.food.log||[]).map(e=>e&&e.date)).filter(Boolean).sort()[0], out=[];if(!first)return out;
  for(let y=+today().slice(0,4);y>=+first.slice(0,4)&&y>=2000;y--)if(recapYHas(String(y)))out.push(String(y));
  return out;
}
