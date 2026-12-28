/* OVERHUMAN — the ecosystem guard: every link between areas, on all of the owner's data at once
   (integration audit A5; Ivan via the coordinator, 13 Dec 21:13: "this is the guard that keeps
   the ecosystem from breaking").

   One boot of the app's own core/ and domain/ (index.html order), with every real fixture in it
   together, as one person's phone holds them — the workouts from Hevy, the weigh-ins and tape
   from Hevy, 770 activities and 938 days of sleep / HRV / pulse from Garmin, and a real food
   week. Each link of the integration map (claude/qa/algo-audit-integration.md, section a) is
   read where its consumer reads it and held against a number worked out HERE from the files,
   by the rule the code documents — never by calling the function under test.

   Dates. Hevy and Garmin were de-identified by moving every date back 210 days; the food week
   (7–11 Dec 2026) is moved back 217 days (31 whole weeks, weekdays kept) so it lands in the
   same weeks: Mon 4 – Fri 8 May 2026, the last days of the Hevy and Garmin histories. The
   clock is frozen on that Friday, as the food fixture's own test freezes it on its Friday.

     node test/ecosystem.test.js                                                               */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js'), REAL=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const TODAY='2026-05-08', NOW=Date.parse(TODAY+'T12:00:00');
class FDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
function bootApp(){
  const mem={};
  const ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
    Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
    navigator:{languages:['en-US'],onLine:true},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
    window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
  vm.createContext(ctx);
  vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__x;
}
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const near=(a,b,e)=>Math.abs(a-b)<=(e==null?1e-6:e);

/* ---------- the raw files ---------- */
const HEVY=fs.readFileSync(path.join(REAL,'hevy-ivan-full-anon.csv'),'utf8');
const MEAS=fs.readFileSync(path.join(REAL,'hevy-measures-anon.csv'),'utf8');
const GAR=JSON.parse(fs.readFileSync(path.join(REAL,'garmin-ivan-anon.json'),'utf8'));
const FOOD=JSON.parse(fs.readFileSync(path.join(MADE,'food-week.json'),'utf8'));
const DAY=864e5, num=d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/DAY, iso=n=>new Date(n*DAY).toISOString().slice(0,10);
const shift=(d,k)=>iso(num(d)+k);

/* ---------- one phone with everything on it ---------- */
const A=bootApp(), ST=()=>A.ST;
A.ST.profile.sex='m'; A.ST.profile.height=181; A.ST.profile.born=1990;
A.hevyImport(HEVY);
A.measureImport(MEAS);
A.ST.activities=GAR.acts.map((a,i)=>Object.assign({id:'g'+i},a));
A.ST.daily=JSON.parse(JSON.stringify(GAR.days));
const FOODDAYS={};
Object.keys(FOOD.days).forEach(d=>{
  const x=FOOD.days[d], nd=shift(d,-196); FOODDAYS[nd]=x;
  /* One diary line per day carrying that day's real totals (the fixture holds totals only). */
  A.ST.food.log.push({id:'f'+nd,date:nd,t:720,name:'day total',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'Lunch'});
});
A.ST.food.goals=Object.assign({},FOOD.goals);
try{A.normalizeFood()}catch(e){}

/* ---------- 1. import -> history: nothing lost or merged across sources ---------- */
t('one phone holds every source whole: 145 workouts, 43 weigh-ins, 8 tape days, 770 activities, 938 days, 5 food days',()=>{
  const S=ST();
  const got=[S.sessions.length,S.profile.bw.length,S.profile.ms.length,S.activities.length,Object.keys(S.daily).length,new Set(S.food.log.map(f=>f.date)).size];
  ok(JSON.stringify(got)===JSON.stringify([145,43,8,770,938,5]),JSON.stringify(got));
  ok(A.today()===TODAY,'ASSUMPTION BROKEN: the clock reads '+A.today());
});

/* ---------- 2. sessions -> training load (train-load.js loadDays, the gym part) ----------
   The rule (train-load.js, spec 2.2): each work set 3.0 × effort(RIR) × kind; effort by RIR
   0…≥5 = 1.30 1.15 1.00 0.85 0.70 0.50, an unrated set outside a plan = RIR 2 (1.00); kind:
   a compound for the legs 1.5, other compound 1.0, isolation 0.6, the rest 0.8. A work set is
   done, not a warm-up, not doubted, with reps, seconds or kilometres. */
const EFF=[1.30,1.15,1.00,0.85,0.70,0.50], LEGS=['quads','hams','glutes','erectors'];
const kindOf=ex=>!ex||!ex.t?0.8:ex.t==='isolation'?0.6:ex.t!=='compound'?0.8:(ex.pri||[]).some(m=>LEGS.includes(m))?1.5:1.0;
const isWorkRaw=s=>!!(s&&s.done&&!s.warm&&!s.odd&&(s.reps>0||s.sec>0||s.km>0));
const rirRaw=s=>s.fail?0:(typeof s.rir==='number'&&s.rir>=0?s.rir:null);
t('training load: the gym part of every real day is the sets counted by the rule',()=>{
  const days=A.loadDays('2000-01-01',TODAY), want={}, bad=[];
  ST().sessions.forEach(s=>(s.entries||[]).forEach(en=>{
    const k=kindOf(A.exById(en.exId));
    (en.sets||[]).filter(isWorkRaw).forEach(x=>{const r=rirRaw(x);want[s.date]=(want[s.date]||0)+3.0*EFF[r==null?2:Math.min(5,Math.max(0,Math.round(r)))]*k});
  }));
  Object.keys(want).forEach(d=>{const g=days[d]&&days[d].bySport.gym||0;if(!near(g,want[d],1e-6))bad.push(d+': '+g+' want '+want[d])});
  ok(Object.keys(want).length>100,'precondition: '+Object.keys(want).length+' gym days');
  ok(!bad.length,bad.length+' days differ, e.g. '+bad.slice(0,3).join(' | '));
});
t('a watch\'s strength session on a day with a logged workout adds no second gym load',()=>{
  const days=A.loadDays('2000-01-01',TODAY), gymDays=new Set(ST().sessions.map(s=>s.date));
  const both=ST().activities.filter(a=>a.type==='strength'&&gymDays.has(a.date)).map(a=>a.date);
  ok(new Set(both).size>=2,'precondition: '+both.length+' real days with both');
  const bad=[...new Set(both)].filter(d=>{let w=0;ST().sessions.filter(s=>s.date===d).forEach(s=>(s.entries||[]).forEach(en=>{const k=kindOf(A.exById(en.exId));
    (en.sets||[]).filter(isWorkRaw).forEach(x=>{const r=rirRaw(x);w+=3.0*EFF[r==null?2:Math.min(5,Math.max(0,Math.round(r)))]*k})}));
    return !near(days[d].bySport.gym||0,w,1e-6)});
  ok(!bad.length,bad.length+' days count the watch too, e.g. '+bad.slice(0,3).join(', '));
});

t('Fitness and Fatigue on every real day: the day loads averaged over 42 and 7 days, corrected for the start',()=>{
  /* Banister/Coggan as the file documents it: k = 1 − e^(−1/τ), x += k (L − x), from the first day
     with load, divided by 1 − (1 − k)^n (an average that starts at zero). L is the day's total load. */
  const days=A.loadDays('2000-01-01',TODAY), ds=Object.keys(days).filter(d=>days[d].total>0).sort();
  const kF=1-Math.exp(-1/42), kT=1-Math.exp(-1/7); let F=0,T=0,n=0; const want={};
  for(let x=num(ds[0]);x<=num(TODAY);x++){const d=iso(x),L=days[d]?days[d].total:0;F+=(L-F)*kF;T+=(L-T)*kT;n++;
    want[d]={F:F/(1-Math.pow(1-kF,n)),T:T/(1-Math.pow(1-kT,n))}}
  const run=A.loadRun(TODAY), bad=run.rows.filter(r=>!near(r.F,want[r.date].F,1e-6)||!near(r.T,want[r.date].T,1e-6)).map(r=>r.date);
  ok(run.rows.length>900,'precondition: '+run.rows.length+' days');
  ok(!bad.length,bad.length+' days differ, e.g. '+bad.slice(0,3).join(', '));
});

/* ---------- 3. activities -> fuel (endurance minutes of a day) ---------- */
t('endurance minutes of every real day: rides, runs and swims of that day added up',()=>{
  const ENDUR={bike:1,spin:1,run:1,treadmill:1,swim:1}, want={}, bad=[];
  ST().activities.forEach(a=>{if(ENDUR[a.type]&&+a.dur>0)want[a.date]=(want[a.date]||0)+(+a.dur)});
  Object.keys(want).forEach(d=>{const g=A.fuelEndurMin(d);if(!near(g,want[d],1e-6))bad.push(d+': '+g+' want '+want[d])});
  ok(Object.keys(want).length>300,'precondition: '+Object.keys(want).length+' days');
  ok(!bad.length,bad.length+' differ, e.g. '+bad.slice(0,3).join(' | '));
});

/* ---------- 4. weigh-ins -> trend weight (nutrition.js trendSeries) ----------
   The rule: per day; a day with a weigh-in takes it, a day between two takes the straight line,
   days after the last hold it; t += 0.25 × (value − t), starting at the first weigh-in. */
t('trend weight on every day from the first weigh-in to today, by the documented rule',()=>{
  const bw={}; ST().profile.bw.forEach(b=>{bw[b.date]=+b.kg});
  const ds=Object.keys(bw).sort(); let tr=null, j=-1; const want={};
  for(let n=num(ds[0]);n<=num(TODAY);n++){
    const d=iso(n); while(j+1<ds.length&&ds[j+1]<=d)j++;
    const d0=ds[j], d1=ds[j+1], v=(d0===d||!d1)?bw[d0]:bw[d0]+(bw[d1]-bw[d0])*(n-num(d0))/(num(d1)-num(d0));
    tr=tr==null?v:tr+0.25*(v-tr); want[d]=Math.round(tr*100)/100;
  }
  const s=A.trendSeries(num(TODAY)-num(ds[0])), bad=s.filter(x=>!near(x.trend,want[x.date],0.005)).map(x=>x.date+': '+x.trend+' want '+want[x.date]);
  ok(s.length>200&&s[s.length-1].date===TODAY,'precondition: '+s.length+' days');
  ok(!bad.length,bad.length+' days differ, e.g. '+bad.slice(0,3).join(' | '));
});

/* ---------- 5. tape -> the latest check-in ---------- */
t('the latest tape check-in is the newest day of the tape file',()=>{
  const days=MEAS.split('\n').slice(1).filter(Boolean).map(l=>{const m=/^"(\d+) (\w+) (\d{4})/.exec(l);const c=l.split(',');
    return{d:shift(new Date(m[1]+' '+m[2]+' '+m[3]+' 12:00 UTC').toISOString().slice(0,10),0),tape:c.slice(5).some(x=>x.trim()!=='')}}).filter(x=>x.tape).map(x=>x.d).sort();
  const rows=A.msRows();
  ok(rows[0]&&rows[0].date===days[days.length-1],(rows[0]&&rows[0].date)+' want '+days[days.length-1]);
});

/* What a movement's rows count as sets, worked out here apart from the app (S153): each working row 1; an imported
   "dropset" row at the same or a lower weight than the row before is that set's mini-set, half a set, at most one
   more per set (test/hevy-drop-guard.test.js). */
function rowSets(sets,sess,work){
  let n=0,lastW=null,extra=0;
  (sets||[]).filter(work).forEach(x=>{const w=+x.w||0;
    if(sess&&sess.imp&&x.drop&&lastW!=null&&w<=lastW&&n>0){if(extra<1){extra+=0.5;n+=0.5}}else{n++;extra=0}
    lastW=w});
  return n;
}
/* ---------- 6. sessions -> weekly sets per muscle (training.js volumeOf) ---------- */
t('sets per muscle on every real Monday–Sunday week: direct 1, assisting 0.5, from the catalogue',()=>{
  const weeks={}, bad=[];
  ST().sessions.forEach(s=>{const ws=A.weekStart(s.date);(weeks[ws]=weeks[ws]||[]).push(s)});
  Object.keys(weeks).forEach(ws=>{
    const dir={},ind={};
    weeks[ws].forEach(s=>(s.entries||[]).forEach(en=>{const ex=A.exById(en.exId);if(!ex||!A.exCountsVolume(ex))return;
      const n=rowSets(en.sets,s,isWorkRaw);if(!n)return;
      ex.pri.forEach(k=>dir[k]=(dir[k]||0)+n);(ex.sec||[]).forEach(k=>{if(!ex.pri.includes(k))ind[k]=(ind[k]||0)+n/2})}));
    const v=A.volumeOf(weeks[ws]);
    Object.keys(A.MUS).forEach(k=>{if((v.dir[k]||0)!==(dir[k]||0)||(v.ind[k]||0)!==(ind[k]||0))bad.push(ws+' '+k+': '+(v.dir[k]||0)+'/'+(v.ind[k]||0)+' want '+(dir[k]||0)+'/'+(ind[k]||0))});
  });
  ok(Object.keys(weeks).length>40,'precondition');
  ok(!bad.length,bad.length+' differ, e.g. '+bad.slice(0,3).join(' | '));
});

/* ---------- 7. sessions + weigh-ins -> personal records (records.js prs) ---------- */
t('best estimated 1RM of every lift: every entry of every session, Epley with RIR (a true single is its load), the lifter\'s weight on bodyweight lifts',()=>{
  const bw=ST().profile.bw.slice(), bad=[];
  const body=d=>{let b=null,bd=Infinity;bw.forEach(x=>{const g=Math.abs(num(x.date)-num(d));if(g<bd){bd=g;b=x}});return b?b.kg:0};
  const want={};
  ST().sessions.forEach(s=>(s.entries||[]).forEach(en=>{const f=A.exBwf(en.exId), asst=A.exAsst(en.exId);
    (en.sets||[]).filter(isWorkRaw).forEach(x=>{const p=f?f*body(s.date):0, w=x.w||0, L=!p?w:asst?Math.max(p*0.1,p-w):p+w;
      const r=x.reps+(rirRaw(x)||0), e=L>0?(r<=1?L:L*(1+r/30)):0; if(e>(want[en.exId]||0))want[en.exId]=e})}));
  Object.keys(want).forEach(id=>{const g=A.prs(id).b1;if(!near(g,want[id],1e-6))bad.push(id+': '+g.toFixed(2)+' want '+want[id].toFixed(2))});
  ok(Object.keys(want).length>40,'precondition: '+Object.keys(want).length+' lifts');
  ok(!bad.length,bad.length+' lifts differ, e.g. '+bad.slice(0,4).join(' | '));
});

/* ---------- 8. Garmin nights -> today's readiness (day-ready.js) ----------
   HRV: ln of last night against the ln of the previous 30 days that have one (at least 14,
   the one rule every screen uses since 15 Dec, audit F6); low when under their mean − 1 SD
   (sample SD). Sleep: a short night, or under 420 min AND under mean − 1 SD. */
t('readiness of every real morning with HRV: last night against the 30 days before, by the documented rule',()=>{
  const D=ST().daily, bad=[]; let n=0;
  Object.keys(D).sort().forEach(d=>{
    if(!(+D[d].hrv>0))return;
    const prev=[];for(let i=1;i<=30;i++){const x=D[iso(num(d)-i)];if(x&&+x.hrv>0)prev.push(Math.log(+x.hrv))}
    if(prev.length<14)return; n++;
    const m=prev.reduce((a,b)=>a+b,0)/prev.length, sd=Math.sqrt(prev.reduce((a,b)=>a+(b-m)*(b-m),0)/(prev.length-1));
    const low=Math.log(+D[d].hrv)<m-sd, r=A.dayReady(d);
    if(!r.hrv||r.hrv.low!==low)bad.push(d+': '+(r.hrv&&r.hrv.low)+' want '+low);
  });
  ok(n>300,'precondition: '+n+' mornings');
  ok(!bad.length,bad.length+' of '+n+' differ, e.g. '+bad.slice(0,3).join(' | '));
});

/* ---------- 9. diary -> the day's totals ---------- */
t('the food days add up to the real totals the week card was read from',()=>{
  const bad=Object.keys(FOODDAYS).filter(d=>{const g=A.dayTotals(d),w=FOODDAYS[d];return !(near(g.kcal,w.kcal,0.5)&&near(g.p,w.p,0.5)&&near(g.c,w.c,0.5)&&near(g.f,w.f,0.5))});
  ok(!bad.length,bad.join(', '));
});

/* ---------- 10. activities + workouts + weight -> exercise calories (energy.js) ----------
   The rule: per activity above rest — a ride with power: kJ of work (≈ kcal burned at ~24 %
   efficiency) minus rest; else the watch's kcal minus rest (BMR/1440 × minutes, Mifflin–
   St Jeor), else MET − 1 × kg × hours; a logged workout by MET 3.5 unless the watch logged the
   strength session itself. Weight: the trend that day. */
t('exercise calories on every real day with training since the first weigh-in: the watch above rest, the workout once',()=>{
  const bad=[], s=A.trendSeries(num(TODAY)-num(ST().profile.bw.map(b=>b.date).sort()[0]));
  const first=s.length?s[0].date:TODAY;
  const days=[...new Set(ST().activities.map(a=>a.date).concat(ST().sessions.map(x=>x.date)))].filter(d=>d>=first&&d<=TODAY).sort();
  days.forEach(d=>{
    const kg=A.eaWeight(d,s), bmr=10*kg+6.25*181-5*A.ageNow()+5, rpm=bmr/1440;
    const acts=ST().activities.filter(a=>a.date===d); let k=0, can=true;
    acts.forEach(a=>{const min=+a.dur;if((a.type==='bike'||a.type==='spin')&&+a.pw>0&&min>0)k+=Math.max(0,+a.pw*min*60/1000-rpm*min);else if(+a.kcal>0&&min>0)k+=Math.max(0,+a.kcal-rpm*min);else{const met=A.MET[a.type];if(met&&min>0)k+=(met.met-1)*kg*min/60;else can=false}});
    if(!acts.some(a=>a.type==='strength'))ST().sessions.filter(x=>x.date===d).forEach(x=>{const min=+x.durationMin>0?+x.durationMin:A.sessionModelMinutes(x);if(min>0)k+=(3.5-1)*kg*min/60;else can=false});
    const g=A.exerciseKcal(d,s);
    if(can?!(g&&g.kcal===Math.round(k)):g!==null)bad.push(d+': '+JSON.stringify(g)+' want '+(can?Math.round(k):null));
  });
  ok(days.length>50,'precondition: '+days.length+' days');
  ok(!bad.length,bad.length+' of '+days.length+' differ, e.g. '+bad.slice(0,3).join(' | '));
});

/* ---------- 11. diet -> the day's target never under its own floor ---------- */
t('on every real food day the calorie target stands at or above the floor the same day gives',()=>{
  const bad=Object.keys(FOODDAYS).filter(d=>{const tg=A.dayTargets(d), fl=A.dayFloor(d);
    const f=fl&&typeof fl==='object'?(fl.kcal||fl.floor):fl; return tg&&f>0&&tg.kcal<f-0.5});
  ok(!bad.length,bad.join(', '));
});

/* ---------- 12. sessions + activities -> the week streak ---------- */
t('the week streak today: weeks back from this one with a workout or another activity',()=>{
  const on=new Set(ST().sessions.map(s=>s.date).concat(ST().activities.map(a=>a.date)));
  const mon=num(TODAY)-((new Date(NOW).getDay()+6)%7); let n=0;
  for(let w=0;w<520;w++){let any=false;for(let i=0;i<7;i++){const d=iso(mon-7*w+i);if(d<=TODAY&&on.has(d)){any=true;break}}if(any)n++;else if(w>0)break}
  ok(A.weekStreak()===n,A.weekStreak()+' want '+n);
});

/* ---------- 13. gym + runs + rides + the calendar -> one week, read by food ---------- */
/* Ivan, 28 Dec: «Чи все воно комунікує між собою?» The week of all sports is one reading (domain/one-week.js); a ride put on
   the calendar for tomorrow makes tomorrow a hard day for food before it is ridden. Last: it adds a calendar entry. */
t('the week of every sport is one reading, and a three-hour ride planned for tomorrow is a hard food day already',()=>{
  /* food by the plan waits for the owner's yes (WKO_ON.food, domain/one-week.js): on for this case only */
  A.WKO_ON.food=true;try{
  const END={run:1,bike:1,swim:1}, min={}, tom=iso(num(TODAY)+1), now=iso(num(TODAY)-((new Date(NOW).getDay()+6)%7));
  /* the last real week with a run, ride or swim in it; by hand, from the files: their minutes day by day */
  const lastAct=ST().activities.filter(a=>END[A.actSport(a.type)]&&+a.dur>0).map(a=>a.date).sort().pop(), mon=iso(num(lastAct)-((new Date(Date.parse(lastAct+'T12:00:00')).getDay()+6)%7)), sun=iso(num(mon)+6);
  ST().activities.filter(a=>a.date>=mon&&a.date<=sun&&+a.dur>0).forEach(a=>{const sp=A.actSport(a.type);if(END[sp])min[a.date]=(min[a.date]||0)+ +a.dur});
  const W=A.wkoWeek(mon), bad=W.days.filter(d=>Math.abs(d.rows.filter(r=>r.st==='done'&&END[r.sport]).reduce((s,r)=>s+r.min,0)-(min[d.date]||0))>.01).map(d=>d.date);
  ok(Object.keys(min).length>0,'precondition: no endurance work in the last real week');ok(!bad.length,'minutes differ on '+bad.join(', '));
  const was=JSON.stringify(ST());A.wkoWeek(mon);A.wkoNow();A.fuelDayWhy(tom);ok(JSON.stringify(ST())===was,'a read changed the state');
  const x=A.calPut({date:tom,sport:'bike',kind:'long',dur:180,name:''});ok(x,'precondition: the ride was not put on the calendar');
  /* 180 minutes: 90 and over is a hard day, over 240 a long one (docs/brain-spec.md 4.1) */
  const k=A.fuelDayWhy(tom);ok(k.kind==='hard'&&k.src==='plan'&&Math.round(k.min)===180,JSON.stringify(k));
  ok(A.wkoWeek(now).days.find(d=>d.date===tom).rows.some(r=>r.st==='plan'&&r.sport==='bike'&&r.min===180),'the planned ride is not in the week');
}finally{A.WKO_ON.food=false}});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
