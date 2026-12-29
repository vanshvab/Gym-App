/* OVERHUMAN — strength for runners, offered by the run plan (domain/run-strength.js)
   Ivan, 29 Dec (voice): a suggestion added with one tap or turned down; nothing for someone the gym already trains or who
   runs once a week; limits on sets and movements; built as coaches of distance runners build it, for every background.
   Shared rules D6, C2 and 0b of the load-ecosystem thread. Every expected value here is worked out by hand from those rules
   and RP's landmarks as written in docs/science/sources.md (S21), never read off the function.

     node test/run-strength.test.js                                                                                 */
const boot=require('./start-plan-boot.js');
const NAMES='blank,save,addDays,weekStart,today,stpMake,stpOn,newMeso,activateMeso,MUS,exById,exCountsVolume,'+
  'rsNeed,rsBack,rsJump,rsSlots,rsSets,rsDays,rsWeek,rsMinutes,RS,RS_JUMP,rsSet,rsPlan,wkoWeek,prepList';
const T='2026-12-14';                                        // a Monday
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('  ok  '+n)}catch(e){fail++;console.log('FAIL  '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m||'')+' got '+JSON.stringify(a)+', expected '+JSON.stringify(b));
function broken(name,from,to,f){
  let hit=0;
  const Y=boot(NAMES,(fn,src)=>{if(fn.indexOf('run-strength.js')<0)return src;const out=src.split(from).join(to);if(out!==src)hit++;return out});
  if(!hit)throw new Error('the defect was not put back: `'+from+'` is not in run-strength.js');
  let threw=false;try{f(Y)}catch(e){threw=true}
  if(!threw)throw new Error('with the defect back ('+name+') the check still passes: it proves nothing');
}

/* ---------- people ----------
   P: {runs: runs a week in the history (each 8 km at 6 min a km), legs: the gym's leg days a week (squat, Romanian deadlift,
   calf raise, 3 sets each) or 0, upper: an upper-body programme on, plan: make a half-marathon plan 16 weeks ahead on these days}. */
function person(Y,P){
  Y.fresh(T);const S=Y.ST, day=n=>Y.addDays(T,n);
  S.profile.sex='m';S.profile.height=178;S.profile.bw=[{date:day(-1),kg:75}];
  const wd=[[1],[1,3],[1,3,6],[1,3,5,6],[0,1,3,5,6]][Math.max(0,(P.runs||1)-1)];
  for(let w=1;w<=14;w++)wd.forEach((d,i)=>S.activities.push({id:'r'+w+i,type:'run',date:day(-7*w+d),dist:i===wd.length-1&&wd.length>1?14:8,dur:(i===wd.length-1&&wd.length>1?14:8)*6,hr:140,source:'manual'}));
  S.activities.sort((a,b)=>a.date<b.date?1:-1);
  const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:3,repLow:6,repHigh:10}))});
  const L=['s_back_squat','s_romanian_deadlift','s_standing_calf_raise'], U=['s_bench_press','s_barbell_row','s_overhead_press'];
  if(P.legs||P.upper){
    const days=[mk('Upper',U)];for(let i=0;i<(P.legs||0);i++)days.push(mk('Lower '+(i+1),L));
    const m=Y.newMeso({name:'Own',plain:true,days:days,start:day(-7)});Y.ST.mesos=[];Y.activateMeso(m);
  }
  if(P.lifted)S.sessions.push({id:'g1',date:day(-10),dayName:'x',durationMin:50,entries:[{exId:'s_back_squat',sets:[0,1,2].map(()=>({done:true,w:60,reps:6,rir:2}))}]});
  const p=P.plan===false?null:Y.stpMake({sport:'run',km:21.1,date:day(P.weeksTo?7*P.weeksTo-1:111),days:P.days||wd,size:'mid',name:''});
  return p&&p.id?Y.stpOn('run'):null;
}
const X=boot(NAMES);

/* ---------- the shared week sees it (load-ecosystem thread, 29 Dec: the gym's look ahead reads wkoWeek) ---------- */
t('added, the week count carries each strength day as planned leg work on its own date; not added, none',()=>{
  const p=person(X,{runs:3});const ws=p.weeks[0].from;
  const gym=()=>X.wkoWeek(ws).days.filter(d=>d.rows.some(r=>r.rs)).map(d=>[d.date,d.legs]);
  eq(gym(),[],'before the answer');
  X.rsSet(p.id,true);const q=X.stpOn('run');
  eq(gym(),X.rsPlan(q,0).filter(s=>s.date>=T).map(s=>[s.date,true]));ok(gym().length>=1,'a strength day in week 1');
  X.rsSet(p.id,false);eq(gym(),[],'after No');
});

/* ---------- who is offered: the four people of the brief ---------- */
t('gym only, no run plan: nothing is said',()=>{person(X,{runs:1,legs:2,plan:false});eq(X.rsNeed(X.stpOn('run')),null)});
t('gym with legs and one run a week: no plan to a start can be made of one day, so nothing is said',()=>{
  const p=person(X,{runs:1,legs:2,days:[3]});eq(X.rsNeed(p),null);
});
t('a runner with no gym, three runs a week, 16 weeks to a half: strength is offered',()=>{
  const p=person(X,{runs:3});ok(p,'plan made');const n=X.rsNeed(p);eq(n.k,'add');eq(n.legs,{quads:0,hams:0,calves:0});
});
t('a runner with an own programme that trains legs: their programme stays, nothing added',()=>{
  /* one lower day: squat 3 + RDL 3 = quads 3, hams 3 = RP MV (quads 2-4 → mv 4? read below) */
  const p=person(X,{runs:3,legs:2});const n=X.rsNeed(p);
  /* two lower days of 3 sets: quads 6, hams 6 — over RP's MV (quads 4, hams 3) */
  eq(n.legs.quads,6);eq(n.legs.hams,6);eq(n.k,'own');
});
t('a runner whose own programme is upper body only: offered',()=>{const p=person(X,{runs:3,upper:1});eq(X.rsNeed(p).k,'add')});
t('three weeks before the start nothing new is offered (rule 0b: the offer comes at its stage)',()=>{
  const p=person(X,{runs:3,weeksTo:3});if(!p)return;eq(X.rsNeed(p).k,'late');
});

/* ---------- the dose: RP's landmarks, never over MEV ---------- */
const MEV={quads:6,hams:4,calves:6}, MV={quads:4,hams:3,calves:4};
t("RP's landmarks the dose is read from are the ones in sources.md S21",()=>{['quads','hams','calves'].forEach(k=>{eq(X.MUS[k].mev,MEV[k],k);eq(X.MUS[k].mv,MV[k],k)})});
function week(o){const h=X.rsSlots('heavy',o), l=X.rsSlots('light',Object.assign({},o,{heavy:h}));return{h:h,l:l,s:X.rsSets(h.concat(l))}}
[[0,'no jumps'],[1,'jump rope'],[2,'jump squat'],[3,'box jump']].forEach(([j,n])=>[true,false].forEach(lift=>t('a week of two sessions ('+n+', '+(lift?'lifted before':'new to lifting')+') reaches MEV and never passes it',()=>{
  const w=week({lift:lift,jump:j});
  ['quads','hams','calves'].forEach(k=>ok((w.s[k]||0)<=MEV[k],k+' '+w.s[k]+' over MEV '+MEV[k]));
  /* reaches it: quads by squat 3 + jump or split squat to 6, hams by hinge 3 + single-leg 1, calves 3 + 3 */
  ['quads','hams','calves'].forEach(k=>eq(w.s[k],MEV[k],k));
})));
t('no session has more than 4 movements or 12 sets',()=>[0,1,2,3].forEach(j=>{const w=week({lift:true,jump:j});[w.h,w.l].forEach(s=>{
  ok(s.length<=4,s.length+' movements');ok(s.reduce((a,x)=>a+x.sets,0)<=12,'sets')})}));
t('no session is longer than 45 minutes: heavy sets rest 2.5 min, the rest less (worked out: base 8 + 2 warm-ups a muscle group)',()=>{
  [0,1,2,3].forEach(j=>[true,false].forEach(l=>{const w=week({lift:l,jump:j});[w.h,w.l,X.rsSlots('one',{lift:l})].forEach(s=>ok(X.rsMinutes(s)<=45,X.rsMinutes(s)+' min'))}));
  /* by hand, the heavy one with box jumps: squat 3 × (150+45) s = 9.75, hinge 9.75, calves 3 × 105 s = 5.25, jumps 3 × 135 s = 6.75 →
     31.5 + base 8 + warm-ups: squat (quads) 2 + hinge (hams) 2 + box jump? quads already warmed → 4 sets × 1 = 4 → 43.5 → 44 */
  eq(X.rsMinutes(X.rsSlots('heavy',{lift:true,jump:3})),44);
});
t('heavy and short of failure: 4-8 reps, calves up to 10',()=>{const w=week({lift:true,jump:0});w.h.concat(w.l).forEach(s=>{
  const e=X.exById(s.exId);if(s.exId==='s_side_plank')return;
  ok(s.repLow>=4&&s.repHigh<=(e.pri[0]==='calves'?10:8),s.exId+' '+s.repLow+'-'+s.repHigh)})});
t("the taper's one session is maintenance: RP's MV for quads and hams, never more",()=>{
  [true,false].forEach(l=>{const o=X.rsSlots('one',{lift:l}), s=X.rsSets(o);eq(s.quads,MV.quads,'quads');eq(s.hams,MV.hams,'hams');eq(s.calves,MV.calves,'calves');
    ok(o.length<=4&&o.reduce((a,x)=>a+x.sets,0)<=12,'limits')});
});
t('jumps come first, while fresh; calves last',()=>{const h=X.rsSlots('heavy',{lift:true,jump:3});eq(h[0].exId,'s_box_jump');eq(h[h.length-1].exId,'s_standing_calf_raise')});
t('new to lifting: a goblet squat and a dumbbell Romanian deadlift; lifted before: the barbell',()=>{
  eq(X.rsSlots('heavy',{lift:false,jump:0}).slice(0,2).map(s=>s.exId),['s_goblet_squat','s_dumbbell_romanian_deadlift']);
  eq(X.rsSlots('heavy',{lift:true,jump:0}).slice(0,2).map(s=>s.exId),['s_back_squat','s_romanian_deadlift']);
});
t('every movement is in our catalogue (its media is the catalogue’s own)',()=>[0,1,2,3].forEach(j=>[true,false].forEach(l=>{const w=week({lift:l,jump:j});
  w.h.concat(w.l,X.rsSlots('one',{lift:l})).forEach(s=>ok(X.exById(s.exId)&&X.exById(s.exId).id===s.exId,s.exId))})));

/* ---------- jumps: a form for every level (rule 0b) ---------- */
t('after pain no jumps at all',()=>eq(X.rsJump({pain:true,level:'adv',lift:true,weeks:20}),0));
t('new to running starts with the rope even with a lifting background (the impact dose follows running)',()=>eq(X.rsJump({level:'new',lift:true,weeks:0}),1));
t('a regular runner starts with jump squats, an experienced lifter-runner with box jumps',()=>{eq(X.rsJump({level:'mid',lift:false,weeks:0}),2);eq(X.rsJump({level:'adv',lift:true,weeks:0}),3)});
t('one step up after every 4 weeks of strength, never past the box',()=>{eq(X.rsJump({level:'new',weeks:3}),1);eq(X.rsJump({level:'new',weeks:4}),2);eq(X.rsJump({level:'new',weeks:8}),3);eq(X.rsJump({level:'new',weeks:40}),3)});

/* ---------- the days (rule C2) ---------- */
/* week: Tue easy, Thu intervals, Sun long */
const W=[{d:1,k:'easy'},{d:3,k:'int'},{d:6,k:'long'}];
t('Tue easy, Thu intervals, Sun long: strength on Mon and Thu (after the intervals)',()=>{
  /* Sun: the long day. Fri, Sat: within 2 days of Sun. Tue, Wed: within 2 days of Thu. Mon: Tue easy, Wed nothing → allowed.
     Thu: the hard day itself, Fri and Sat hold nothing key → allowed, the best (cost 0). Mon (a free day, cost 2) is 3 days away. */
  eq(X.rsDays(W,2,{}),[3,0],'Thu first: the heavy one goes after the intervals');
});
const W2=[{d:0,k:'easy'},{d:2,k:'int'},{d:4,k:'easy'},{d:6,k:'long'}];
t('two sessions: the hard day, and a day 2+ days away with nothing key within 48 h after it',()=>{
  /* key: Wed (2) int, Sun (6) long. Allowed: Wed (hard day; Thu, Fri not key), Mon? Tue and Wed after Mon: Wed key → no.
     Tue (1)? Wed key next day → no. Thu (3)? Fri no, Sat no → yes. Fri (4): Sat no, Sun key → no. Mon (0): Tue, Wed key → no.
     So Wed and Thu, but they are 1 day apart: Wed only, unless the next week opens Mon/Tue. Then Thu (cost 1: after the hard day,
     next day easy) is the only partner: still 1 apart → one session. */
  eq(X.rsDays(W2,2,{}),[2]);
});
const W3=[{d:1,k:'int'},{d:3,k:'easy'},{d:6,k:'long'}];
t('a week with room: Tue intervals and Sun long take strength on Tue and Thu',()=>{
  /* allowed: Tue (hard day; Wed, Thu not key) cost 0; Wed (after hard, Thu easy) cost 1, Thu: Fri, Sat not key → yes, cost 3 (easy run);
     Mon: Tue key → no; Fri: Sun within 2 → no; Sat: Sun → no. Tue first, Wed too close, Thu */
  eq(X.rsDays(W3,2,{}),[1,3]);
});
t('the heavy session takes the hard day in a whole week',()=>{const p={weeks:[{w:1,from:'2027-01-04',phase:'build',slots:W}],to:'2027-05-01',level:'mid'};
  const s=X.rsWeek(p,0,{lift:true});eq(s.map(x=>[x.d,x.kind]),[[0,'light'],[3,'heavy']])});
t('the next week counts: Mon intervals next week keep Sat and Sun free of strength',()=>{
  eq(X.rsDays([{d:1,k:'easy'}],2,{next:[0]}).every(d=>d<5),true);
});
t('none in the last 5 days before the start',()=>{eq(X.rsDays([{d:1,k:'easy'},{d:3,k:'easy'},{d:6,k:'race'}],1,{race:6}),[0])});
t('never on the long run’s day',()=>ok(X.rsDays([{d:6,k:'long'}],2,{}).indexOf(6)<0));

/* ---------- a whole plan ---------- */
t('every week of a real half-marathon plan keeps every rule',()=>{
  const p=person(X,{runs:3});ok(p&&p.weeks.length>8,'plan');
  p.weeks.forEach((w,i)=>{
    const s=X.rsWeek(p,i,{lift:true,weeks:i}), race=p.to>=w.from&&p.to<=X.addDays(w.from,6);
    ok(s.length<=(w.phase==='taper'?1:2),'week '+w.w+' '+w.phase+': '+s.length+' sessions');
    const key=d=>w.slots.some(x=>x.d===d&&['tempo','int','long','race'].indexOf(x.k)>=0)||(d>6&&p.weeks[i+1]&&p.weeks[i+1].slots.some(x=>x.d===d-7&&['tempo','int','long','race'].indexOf(x.k)>=0));
    s.forEach(x=>{ok(!key(x.d+1)&&!key(x.d+2),'week '+w.w+': strength on '+x.d+' within 48 h of a key run');
      ok(!w.slots.some(y=>y.d===x.d&&y.k==='long'),'on the long day');
      if(race)ok(X.addDays(w.from,x.d)<X.addDays(p.to,-5),'in the last 5 days')});
    const sets=X.rsSets([].concat(...s.map(x=>x.slots)));['quads','hams','calves'].forEach(k=>ok((sets[k]||0)<=MEV[k],'week '+w.w+' '+k+' over MEV'));
  });
});

/* ---------- the bike (Rønnestad 2010, 2011; Rønnestad & Mujika 2014) ----------
   A rider: three rides a week for 14 weeks (40, 40 and 90 km at 25 km/h), a 100 km event 20 weeks ahead on Tue, Thu, Sun. */
function rider(Y,P){
  Y.fresh(T);const S=Y.ST, day=n=>Y.addDays(T,n);
  S.profile.sex='f';S.profile.height=168;S.profile.bw=[{date:day(-1),kg:62}];
  for(let w=1;w<=14;w++)[[1,40],[3,40],[6,90]].forEach(([d,km],i)=>S.activities.push({id:'b'+w+i,type:'bike',date:day(-7*w+d),dist:km,dur:km*2.4,hr:135,source:'manual'}));
  S.activities.sort((a,b)=>a.date<b.date?1:-1);
  if(P&&P.lifted)S.sessions.push({id:'g1',date:day(-10),dayName:'x',durationMin:50,entries:[{exId:'s_back_squat',sets:[0,1,2].map(()=>({done:true,w:60,reps:6,rir:2}))}]});
  Y.stpMake({sport:'bike',km:100,date:day(139),days:[1,3,6],size:'mid',name:''});
  return Y.stpOn('bike');
}
t('a rider with no gym, three rides a week: strength is offered',()=>{const p=rider(X);ok(p,'plan');const n=X.rsNeed(p);eq(n.k,'add');eq(n.runs,3)});
t('the bike has no jumps at any level; its two sessions reach MEV exactly (heavy 3 + 3 quads, 2 + 2 hams, 3 + 3 calves)',()=>{
  [true,false].forEach(lift=>{const o={sport:'bike',lift:lift,level:'adv',weeks:40},h=X.rsSlots('heavy',o),l=X.rsSlots('light',Object.assign({},o,{heavy:h})),all=h.concat(l);
    ok(!all.some(x=>X.RS_JUMP.indexOf(x.exId)>0),'a jump');eq(X.rsJump(o),0);
    const st=X.rsSets(all);['quads','hams','calves'].forEach(k=>eq(st[k],MEV[k],k+(lift?' lifted':' new')));
    [h,l].forEach(x=>{ok(x.length<=4,'movements');ok(x.reduce((a,y)=>a+y.sets,0)<=12,'sets');ok(X.rsMinutes(x)<=45,X.rsMinutes(x)+' min');x.forEach(y=>ok(X.exById(y.exId),y.exId))})});
});
t('Rønnestad 2011 movements: squat (leg press when new to lifting), one-leg leg press, hip flexion, calf raise',()=>{
  const ids=o=>{const h=X.rsSlots('heavy',o);return h.concat(X.rsSlots('light',Object.assign({},o,{heavy:h}))).map(x=>x.exId)};
  const a=ids({sport:'bike',lift:true}),b=ids({sport:'bike',lift:false});
  ['s_back_squat','s_single_leg_press','s_hanging_knee_raise','s_standing_calf_raise'].forEach(x=>ok(a.indexOf(x)>=0,x));
  ok(b.indexOf('s_leg_press')>=0&&b.indexOf('s_back_squat')<0,'new to lifting: '+b);
});
t('the bike builds for 12 weeks at 2 a week, then holds with 1 at MV; none in the last 5 days',()=>{
  const p=rider(X);ok(p.weeks.length>14,'weeks '+p.weeks.length);
  p.weeks.forEach((w,i)=>{const s=X.rsWeek(p,i,{lift:true,weeks:i}), race=p.to>=w.from&&p.to<=X.addDays(w.from,6);
    const want=i<12&&w.phase!=='peak'&&w.phase!=='taper'?2:1;
    ok(s.length<=want,'week '+w.w+' '+w.phase+': '+s.length);
    if(i<12&&w.phase==='base')eq(s.length,2,'week '+w.w);
    if(want===1&&s.length){eq(s[0].kind,'one');const st=X.rsSets(s[0].slots);['quads','hams','calves'].forEach(k=>eq(st[k],MV[k],'week '+w.w+' '+k))}
    if(race)s.forEach(x=>ok(X.addDays(w.from,x.d)<X.addDays(p.to,-5),'in the last 5 days'));
  });
});
t('defect: the bike never moving to holding strength is caught',()=>broken('no hold',"q.sport==='bike'&&(i>=RS.BIKE_BUILD","false&&(i>=RS.BIKE_BUILD",Y=>{const p=rider(Y);eq(Y.rsWeek(p,13,{lift:true}).length,1)}));

/* ---------- each rule proved by putting the defect back ---------- */
t('defect: the 48 h gap shortened to one day is caught',()=>broken('gap 1',"[1,2].slice(0,RS.GAP)","[1,2].slice(0,1)",Y=>eq(Y.rsDays(W3,2,{}),[1,3])||(()=>{eq(Y.rsDays(W2,2,{}),[2])})()));
t('defect: the light session not capped at MEV is caught',()=>broken('no cap',"Math.min(3,rsMev(k)-(had[k]||0))","3",Y=>{const h=Y.rsSlots('heavy',{lift:true,jump:3}),s=Y.rsSets(h.concat(Y.rsSlots('light',{lift:true,heavy:h})));ok(s.quads<=6,'quads '+s.quads)}));
t('defect: legs already trained ignored is caught',()=>broken('own ignored',"return{k:'own'","return{k:'add'",Y=>{const p=person(Y,{runs:3,legs:2});eq(Y.rsNeed(p).k,'own')}));
t('defect: jumps after pain is caught',()=>broken('pain',"if(o.pain||o.sport==='bike')return 0;","if(o.sport==='bike')return 0;",Y=>eq(Y.rsJump({pain:true,level:'adv',lift:true}),0)));
t('defect: a lifter new to running started high is caught',()=>broken('engine',"o.level==='new'?1:","",Y=>eq(Y.rsJump({level:'new',lift:true,weeks:0}),1)));

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
