/* OVERHUMAN — one preparation for a triathlon, duathlon or aquathlon (domain/multi-prep.js; Ivan, 29 Dec: «всі можливі
   сценарії… одна екосистема, і ніщо ні з чим не повинно конфліктувати»)
   The person: twelve weeks of swims 1.5 + 2 km (Tue, Thu), runs 8 + 8 + 14 km (Wed, Fri, Sun) and rides 30 + 25 + 60 km
   (Tue, Thu, Sat), each at an even speed. Worked out by hand beside each test:
     a duathlon's runs are one run plan of both: 5 + 2.5 = 7.5 km (sprint), 10 + 5 = 15 km (standard);
     the Olympic distance at the middle size is a mid ride and an easy run (S1101); its swim would be a mid only on four
     swims of 0.9-1.2 km (stpSizes shuts it on three: 'days'), and a triathlete swims at most three times (MSP_FREE.SWIMS),
     so the swim is a step smaller: easy;
     a brick of the standard distance is 15 minutes in a week that builds, 20 in the peak, cut down to whole half kilometres
     of the run's own easy speed, so never more than that and never under 0.5 km less.
     node test/multi-prep.test.js */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,stpSizes,addDays,calAll,calList,prepGet,prepList,prepLive,stpOn,stpAgain,stpMake,mspLegs,mspDays,mspSizes,mspMake,mspOn,mspStop,mspWeekHours,mspBricks,multiOf,MSP_BRICK,MSP_HOURS';
const T='2026-12-14';      // a Monday
let X=boot(NAMES);
let pass=0,fail=0;
const L=[],t=(n,f)=>L.push([n,f]);
const J=x=>JSON.stringify(x);
const is=(a,b,m)=>{if(J(a)!==J(b))throw new Error((m||'')+' got '+J(a)+' want '+J(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not so')};
const day=(n,from)=>{const x=new Date((from||T)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
function history(no){
  let i=0;
  for(let w=0;w<12;w++)[[1,'swim',1.5,33],[3,'swim',2,44],[2,'run',8,48],[4,'run',8,48],[6,'run',14,84],[1,'bike',30,70],[5,'bike',60,140],[3,'bike',25,60]]
    .filter(r=>r[1]!==no).forEach(([d,type,km,dur])=>X.ST.activities.push({id:'a'+(i++),type,date:day(-7*(w+1)+d),dist:km,dur,source:'garmin'}));
  X.ST.activities.sort((a,b)=>a.date<b.date?1:-1);
}
const RACE=day(7*20+6), DAYS=[1,2,3,5,6];
const oly=()=>X.mspMake({kind:'tri',dist:'oly',date:RACE,days:DAYS,size:'mid',pain:false,name:''});

t('a duathlon\'s two runs are one run plan of both distances; a triathlon has its three legs in race order',()=>{
  X.fresh(T);is(X.mspLegs('du','sprint'),[{sport:'run',km:7.5},{sport:'bike',km:20}]);is(X.mspLegs('du','oly').map(l=>l.km),[15,40]);
  is(X.mspLegs('tri','full'),[{sport:'swim',km:3.8},{sport:'bike',km:180},{sport:'run',km:42.2}]);is(X.mspLegs('tri','nope'),[]);
});
t('each sport gets its days: the long ride on Sunday, the long run on Saturday, three of each at the middle size',()=>{
  X.fresh(T);const d=X.mspDays(X.mspLegs('tri','oly'),'oly','mid',DAYS);
  is([d.swim.length,d.bike.length,d.run.length],[3,3,3]);ok(d.bike.indexOf(6)>=0,'bike '+d.bike);ok(d.run.indexOf(5)>=0,'run '+d.run);
  Object.keys(d).forEach(sp=>d[sp].forEach(x=>ok(DAYS.indexOf(x)>=0,sp+' on a day not chosen: '+x)));
  /* the easy size of a short race: two swims, two rides, three runs */
  const e=X.mspDays(X.mspLegs('tri','sprint'),'sprint','easy',DAYS);is([e.swim.length,e.bike.length,e.run.length],[2,2,3]);
});
t('the Olympic distance, middle size: three plans of one preparation, one race day, a mid ride, an easy run and, on three swims, an easy swim',()=>{
  X.fresh(T);history();const l=oly();ok(l&&l.length===3,'plans '+(l&&l.length));
  is(l.map(p=>p.sports[0]+':'+p.size).sort(),['bike:mid','run:easy','swim:easy']);ok(l.find(p=>p.sports[0]==='swim').days.length<=3,'at most three swims');
  is([...new Set(l.map(p=>p.multi.id))].length,1,'one group');is([...new Set(l.map(p=>p.to))],[RACE]);
  /* each leg's start is its own calendar entry with the leg's distance */
  is(X.calList().filter(x=>x.kind==='race').map(x=>x.sport+':'+x.dist).sort(),['bike:40','run:10','swim:1.5']);
  const M=X.mspOn();is([M.kind,M.dist,M.plans.length],['tri','oly',3]);
});
t('at the half distance every sport is a step smaller: middle size is a mid swim, an easy ride and an easy run',()=>{
  X.fresh(T);history();X.ST.activities.forEach(a=>{if(a.type==='swim'){a.dist*=1.6;a.dur*=1.6}});
  const S=X.mspSizes({kind:'tri',dist:'half',date:RACE,days:DAYS,pain:false}), r=S.list.find(x=>x.size==='mid');
  is(r.legs.map(x=>x.sport+':'+x.size),['swim:mid','bike:easy','run:easy']);
  is(S.list.find(x=>x.size==='hard').legs.map(x=>x.size),['mid','mid','easy'],'running is never above easy at the long distances');
});
t('one brick a week in the weeks that build and peak, on the long ride\'s day, of the distance\'s minutes; none in the others',()=>{
  X.fresh(T);history();const l=oly(), run=l.find(p=>p.sports[0]==='run'), bike=l.find(p=>p.sports[0]==='bike'), M=X.MSP_BRICK.oly;
  let n=0;
  run.weeks.forEach(function(w){
    const b=(w.slots||[]).filter(s=>s.brick);
    if(w.light||w.phase==='base'||w.phase==='taper'){is(b.length,0,'week '+w.w+' '+w.phase);return}
    const lw=bike.weeks.find(x=>x.from===w.from), ls=lw.slots.find(s=>s.k==='long'); if(!ls||b.length===0)return;
    is(b.length,1,'week '+w.w);is(b[0].d,ls.d,'on the long ride');is(b[0].k,'easy');is(b[0].brick,'bike');
    const want=w.phase==='peak'?M[1]:M[0], v=b[0].km/(b[0].min/60);
    ok(b[0].min<=want+1&&b[0].min>=want-.5/v*60-1,'week '+w.w+': '+b[0].min+' min, want about '+want);n++;
  });
  ok(n>=6,'bricks '+n);
});
t('a recount of the run plan keeps its bricks',()=>{
  X.fresh(T);history();const run=oly().find(p=>p.sports[0]==='run'), a=X.stpAgain(run,{});
  ok(a,'no recount');ok(a.patch.weeks.filter(w=>(w.slots||[]).some(s=>s.brick)).length>=6,'bricks lost on a recount');
});
t('with no swims the preparation stops on the swim, and says how many there are and how many it needs',()=>{
  X.fresh(T);history('swim');const S=X.mspSizes({kind:'tri',dist:'sprint',date:RACE,days:DAYS,pain:false});
  is(S.stop.map(x=>x.sport+':'+x.stop.code),['swim:few']);is(S.stop[0].stop.n,0);ok(!X.mspMake({kind:'tri',dist:'sprint',date:RACE,days:DAYS,size:'easy',pain:false,name:''}),'made anyway');
  is(X.prepList().length,0,'nothing left behind');
});
t('the hours of a week are the minutes of every leg\'s week added up',()=>{
  X.fresh(T);history();const l=oly(), min=l.reduce((a,p)=>a+p.weeks[3].slots.reduce((b,s)=>b+s.min,0),0);
  is(X.mspWeekHours(l,3),Math.round(min/6)/10);ok(min>0);
});

const live=()=>X.prepList().filter(p=>X.prepLive(p)), starts=()=>X.calList().filter(x=>x.kind==='race'&&!x.off);
t('every start of the preparation says which one it is: the same group on all three, and multiOf reads it back',()=>{
  X.fresh(T);history();const l=oly(), s=starts();is(s.length,3);
  is([...new Set(s.map(x=>J(X.multiOf(x))))],[J({id:l[0].multi.id,kind:'tri',dist:'oly'})]);
  is(X.multiOf({kind:'race',sport:'run'}),null,'a start of one sport is no preparation');
});
t('a duathlon makes a run plan of both runs and a ride; an aquathlon a run of both runs and a swim, with its brick after the swim',()=>{
  X.fresh(T);history();let l=X.mspMake({kind:'du',dist:'oly',date:RACE,days:DAYS,size:'easy',pain:false,name:''});
  ok(l,'no duathlon');is(l.map(p=>p.sports[0]).sort(),['bike','run']);is(starts().map(x=>x.sport+':'+x.dist).sort(),['bike:40','run:15']);
  X.fresh(T);history();l=X.mspMake({kind:'aqua',dist:'oly',date:RACE,days:DAYS,size:'easy',pain:false,name:''});
  ok(l,'no aquathlon');is(starts().map(x=>x.sport+':'+x.dist).sort(),['run:5','swim:1']);
  const b=l.find(p=>p.sports[0]==='run').weeks.flatMap(w=>w.slots||[]).filter(s=>s.brick);ok(b.length>0,'no brick');ok(b.every(s=>s.brick==='swim'),'brick after '+b[0].brick);
});
t('making it again leaves one preparation: the old one\'s plans stopped and its starts off the calendar',()=>{
  X.fresh(T);history();oly();const l=oly();
  is(live().length,3,'live plans');ok(live().every(p=>p.multi.id===l[0].multi.id),'an old leg still runs');is(starts().length,3,'starts');
  /* a duathlon made after a triathlon leaves no swim plan of the triathlon behind */
  X.mspMake({kind:'du',dist:'oly',date:RACE,days:DAYS,size:'easy',pain:false,name:''});is(live().map(p=>p.sports[0]).sort(),['bike','run']);is(starts().length,2);
});
t('stopping it stops all three plans and takes its three starts off the calendar',()=>{
  X.fresh(T);history();const l=oly();is(X.mspStop(l[0].multi.id),3);is(live().length,0);is(starts().length,0);ok(!X.mspOn(),'still on');
});
t('a preparation that cannot be made leaves the plan in force as it was, and no start behind',()=>{
  X.fresh(T);history();const run=X.stpMake({sport:'run',km:10,date:RACE,days:[2,4,6],size:'easy',pain:false});ok(run,'no run plan');
  /* a full distance by a date this near does not fit: nothing may change */
  const near=day(40), n0=starts().length;ok(!X.mspMake({kind:'tri',dist:'full',date:near,days:DAYS,size:'hard',pain:false,name:''}),'made');
  is(live().map(p=>p.id),[run.id],'the run plan in force was stopped');is(starts().length,n0,'a start left behind');
});
t('a recount on the way never writes a brick into a day gone by, nor moves a run already behind',()=>{
  X.fresh(T);history();const l=oly(), run=l.find(p=>p.sports[0]==='run'), bike=l.find(p=>p.sports[0]==='bike');
  const w=run.weeks.find(w=>(w.slots||[]).some(s=>s.brick)), b=w.slots.find(s=>s.brick);
  /* the day after the brick: that week holds its brick already, and every slot before today stays as it was */
  X.at(X.addDays(w.from,b.d+1));const p=Object.assign({},run,{weeks:run.weeks.map(x=>x.from===w.from?Object.assign({},x,{slots:x.slots.map(s=>s.brick?Object.assign({},s,{brick:undefined}):s)}):x)});
  const out=X.mspBricks(p,p.weeks,bike).find(x=>x.from===w.from);
  is(out.slots.filter(s=>s.brick).length,0,'a brick written into the past');is(J(out.slots),J(p.weeks.find(x=>x.from===w.from).slots),'the week changed');
  const kept=X.mspBricks(run,run.weeks,bike).find(x=>x.from===w.from);is(kept.slots.filter(s=>s.brick).length,1,'a second brick');
});
t('the brick takes no running away: the week keeps its kilometres, less than one shortest run at most',()=>{
  X.fresh(T);history();const l=oly(), run=l.find(p=>p.sports[0]==='run'), bike=l.find(p=>p.sports[0]==='bike');
  const S=X.stpSizes({sport:'run',km:10,date:RACE,days:run.days,pain:false}), plain=S.list.find(x=>x.size==='easy').b.weeks, km=a=>Math.round((a.slots||[]).reduce((s,x)=>s+x.km,0)*10)/10;
  let n=0;X.mspBricks(run,plain,bike).forEach(function(w,i){if(!(w.slots||[]).some(s=>s.brick))return;n++;
    ok(km(plain[i])-km(w)>=0&&km(plain[i])-km(w)<3,'week '+w.w+': '+km(w)+' km with the brick, '+km(plain[i])+' without');});
  ok(n>=6,'bricks '+n);
});
t('seven days chosen: one is left for rest, Monday, and the week of the Olympic distance stays inside its hours',()=>{
  X.fresh(T);history();const d=X.mspDays(X.mspLegs('tri','oly'),'oly','mid',[0,1,2,3,4,5,6]), used=new Set([].concat(d.swim,d.bike,d.run));
  ok(!used.has(0),'Monday used: '+[...used]);ok(d.swim.length<=3,'swims '+d.swim.length);
  const l=X.mspMake({kind:'tri',dist:'oly',date:RACE,days:[0,1,2,3,4,5,6],size:'mid',pain:false,name:''}), H=X.MSP_HOURS.oly;
  const top=Math.max(...l[0].weeks.map((_,i)=>X.mspWeekHours(l,i)));ok(top>=H[0]-2&&top<=H[1],'peak week '+top+' h, finishers train '+H);
});

t('the size suggested is never a bigger step from your weeks than the smallest size open',()=>{
  X.fresh(T);history();const S=X.mspSizes({kind:'tri',dist:'oly',date:RACE,days:DAYS,pain:false}), open=S.list.filter(r=>!r.shut), r=open.find(x=>x.size===S.pick);
  ok(r,'no pick');is(r.risk||0,Math.min(...open.map(x=>x.risk||0)));
});

(async()=>{for(const[n,f]of L){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)})();
