/* OVERHUMAN — a set counts by how hard it was for this person (setWorth, planWorth)

   What Ivan saw, 22 Dec: a home plan of push-ups read as better for growth than
   a 3-4-day gym plan, because every set counted 1 however easy it was.
   docs/science/sources.md S230 (the rule) and S231 (the reserve of a bodyweight set).

   Expected values are worked out by hand or by this file's own count, which
   never calls the functions under test.
     node test/set-effort.test.js                                             */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
/* the page's own scripts in its own order: the state, the texts, the domain and the import */
const FILES=[...fs.readFileSync(path.join(ROOT,'..','index.html'),'utf8').matchAll(/<script[^>]+src="js\/([^"?]+)/g)].map(m=>m[1])
  .filter(f=>/^(core\/(dates|store|drafts|private|lang)|data\/strings\/.*|domain\/.*|data\/(foods|ai-limit|import|import-ai|hevy|ex-match))\.js$/.test(f));
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Set,Map,WeakMap,
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
  api:async()=>null,signedIn:()=>false,toast(){}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
const names=[...new Set([...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
vm.runInContext(src+'\n;globalThis.__api={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
ctx.__api.normalizeFood();   // as the app does at boot
const A=ctx.__api, T=A.today(), ago=n=>A.addDays(T,-n);

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
let N=0;
function fresh(kg){A.ST.sessions=[];A.ST.mesos=[];A.ST.profile.bw=kg?[{date:ago(1),kg}]:[];A.save()}
function log(daysAgo,rows){A.ST.sessions.unshift({id:'s'+(++N),date:ago(daysAgo),entries:rows.map(r=>({exId:r[0],sets:r[1]}))});A.save()}
const S=(n,w,reps,rir,more)=>Array.from({length:n},()=>Object.assign({w,reps,rir:rir==null?'':rir,done:true,warm:false},more));
const week=()=>A.volumeOf(A.ST.sessions.filter(s=>s.date>ago(7)));
const plan=id=>{const p=A.progById(id);return A.newMeso({name:id,days:A.programDays(id,null,p.per),weeks:4,startRIR:3,endRIR:0,kind:'library',tpl:id})};
/* A strong lifter of 80 kg, round numbers: bench 100 × 5 RIR 1 = 120, close-grip 90 × 5 RIR 1 = 108,
   row 100 × 5 RIR 1 = 120, dip +30 × 6 = 132 with the body, pull-up +10 × 5. */
const strong=()=>log(20,[['s_bench_press',S(1,100,5,1)],['s_close_grip_bench_press',S(1,90,5,1)],['s_barbell_row',S(1,100,5,1)],
  ['s_weighted_dip',S(1,30,6,0)],['s_weighted_pull_up',S(1,10,5,0)]]);
const inZone=(m,w)=>{const d=A.plannedWeeklyVol(m,w),i=A.plannedIndirect(m,w),hip=m.days.some(x=>x.slots.some(s=>A.exHipDrive(A.exById(s.exId))));
  return Object.keys(A.MUS).filter(k=>['prod','over'].indexOf(A.volZone(k,d[k],i[k],hip))>=0)};

/* ---------- one set ---------- */
t('a set with its reserve logged: hard under 5, half at "easy, five or more", whatever the load',()=>{
  fresh(80);
  [[0,1],[1,1],[2,1],[3,1],[4,1],[4.5,1],[5,0.5]].forEach(([r,want])=>is([r,A.setWorth(S(1,60,10,r)[0],'s_bench_press',T)],[r,want]));
  is(A.setWorth(S(1,60,10,'',{fail:true})[0],'s_bench_press',T),1);
});
t('warm-ups, unticked and unbelieved sets count nothing',()=>{
  is([A.setWorth(S(1,60,10,2,{warm:true})[0],'s_bench_press',T),A.setWorth(S(1,60,10,2,{done:false})[0],'s_bench_press',T),
    A.setWorth(S(1,999,10,2,{odd:['jump']})[0],'s_bench_press',T)],[0,0,0]);
});
t('a loaded set with no reserve logged counts in full, however far under the best it was',()=>{
  fresh(80); log(5,[['s_bench_press',S(1,130,1,0)]]);
  is(A.setWorth(S(1,60,10)[0],'s_bench_press',T),1);
});
t('push-ups against the person\'s own best, by hand: best − reps − 9, full to 4, 0.1 a rep, never under 0.1',()=>{
  /* [best, reps, counts]: 38−15−9 = 14 → 1−10×0.1 = 0 → 0.1; 33−15−9 = 9 → 0.5; 29−15−9 = 5 → 0.9; 28−15−9 = 4 → 1 */
  [[38,15,0.1],[37,15,0.1],[33,15,0.5],[29,15,0.9],[28,15,1],[20,12,1],[60,15,0.1],[12,12,1]].forEach(([best,reps,want])=>{
    fresh(80); log(10,[['s_push_up',S(1,'',best)]]);
    is([best,reps,A.setWorth(S(1,'',reps)[0],'s_push_up',T)],[best,reps,want]);
  });
});
t('a reserve the person logged on push-ups outranks what their bench press says',()=>{
  fresh(80); strong();
  is(A.setWorth(S(1,'',15)[0],'s_push_up',T),0.3);       // 120 kg against 55.2 kg: Epley 35.2 reps, 20.2 left, 11.2 past the error
  log(3,[['s_push_up',S(1,'',15,2)]]);                    // "two more": the most is 17
  is(A.setWorth(S(1,'',15)[0],'s_push_up',T),1);
});
t('nothing known counts in full: no history, no weigh-in, a one-arm movement, a hold, help from a machine',()=>{
  fresh(80);
  is(['s_push_up','s_single_leg_calf_raise','s_assisted_pull_up'].map(id=>A.setWorth(S(1,'',15)[0],id,T)),[1,1,1]);
  is(A.setWorth({done:true,sec:60},'s_plank',T),1);
  fresh(0); strong(); is(A.setWorth(S(1,'',15)[0],'s_push_up',T),1);
});
t('a best older than 84 days no longer says anything',()=>{
  fresh(80); log(84,[['s_push_up',S(1,'',50)]]); is(A.setWorth(S(1,'',15)[0],'s_push_up',T),0.1);
  fresh(80); log(85,[['s_push_up',S(1,'',50)]]); is(A.setWorth(S(1,'',15)[0],'s_push_up',T),1);
});
t('getting stronger does not rewrite the weeks already trained',()=>{
  fresh(80); log(30,[['s_push_up',S(3,'',15)]]);
  const old=()=>A.volumeOf(A.ST.sessions.filter(s=>s.date===ago(30))).dir.chest;
  is(old(),3); log(2,[['s_push_up',S(1,'',50)]]); is(old(),3);
});
t('myo-reps: the set under its mini-sets went to failure, so 1 and half each, one more at most',()=>{
  fresh(80); log(10,[['s_push_up',S(1,'',50)]]);
  is(A.setVolume(S(1,'',15,null,{mini:[{w:'',reps:4},{w:'',reps:4},{w:'',reps:3}]})[0],'s_push_up',T),2);
});

/* ---------- the week and the plan ---------- */
t('Ivan, 22 Dec: the home plan read as better than the gym one; now it does not, and the gym one has not moved',()=>{
  fresh(80); strong();
  const home=A.plannedWeeklyVol(plan('bw3'),1);
  /* By hand. Chest: bench 120 against 0.69 × 80 = 55.2 kg is 35.2 reps. Push-up 4 × 15: 11.2 → 0.3; deficit 4 × 20: 6.2 → 0.8;
     ring 3 × 25: 1.2 → 1. Diamond 2 × 15 on close-grip 108, 28.7 reps: 4.7 → 0.9. 1.2 + 3.2 + 3 + 1.8 = 9.2 where it said 13.
     Back: row 120. Inverted 52 kg, 39.2 reps: 4 × 15 → 0.1, 3 × 25 → 0.9; feet up 60 kg, 30 reps: 4 × 20 → 1. 0.4 + 2.7 + 4 = 7.1 where it said 11. */
  is([A.plannedDirect(plan('bw3'),1).chest,home.chest,A.plannedDirect(plan('bw3'),1).back,home.back],[13,9.2,11,7.1]);
  ['fb3','ul4'].forEach(id=>is([id,A.plannedWeeklyVol(plan(id),1)],[id,A.plannedDirect(plan(id),1)]));
  ok(inZone(plan('bw3'),1).length<inZone(plan('fb3'),1).length,'home '+inZone(plan('bw3'),1)+' / gym '+inZone(plan('fb3'),1));
  is([inZone(plan('bw3'),1).length,inZone(plan('fb3'),1).length,inZone(plan('ul4'),1).length],[5,10,10]);
});
t('a beginner\'s home plan still counts every set',()=>{
  fresh(80); is(A.plannedWeeklyVol(plan('bw3'),1),A.plannedDirect(plan('bw3'),1));
  log(3,[['s_push_up',S(3,'',12)],['s_inverted_row',S(3,'',10)]]);
  is(A.plannedWeeklyVol(plan('bw3'),1),A.plannedDirect(plan('bw3'),1));
});
t('planned and done are one unit: the same sets count the same before and after they are ticked',()=>{
  fresh(80); strong();
  const m=plan('bw3'), p=A.plannedWeeklyVol(m,1);
  m.days.forEach((d,i)=>log(5-2*i,d.slots.map(s=>[s.exId,S(s.sets||s.ws[0],A.exById(s.exId).bwf?'':20,s.repHigh)])));
  is(week().dir,p);
});
t('push-ups the person adds weight to are planned in full: the load is picked for the reps',()=>{
  fresh(80); strong(); is(A.planWorth('s_push_up',15),0.3);
  is([A.planWorth('s_push_up',15,10),A.planWorth('s_push_up',null)],[1,1]);          // a starting weight; no reps written
  log(4,[['s_push_up',S(1,20,10)]]); is(A.planWorth('s_push_up',15),1);
});
t('the coach\'s week counts the days still ahead as the plan does',()=>{
  fresh(80); strong(); const m=plan('bw3'); m.active=true; A.ST.mesos=[m]; A.save();
  const W=A.coachWeek(m); is([W.left.chest,W.all.chest],[9.2,13]);
});
t('the workout sheet: a set ahead counts as planned, and as it was done once ticked',()=>{
  fresh(80); strong();
  const sets=S(2,'',15).concat(S(2,'',15,null,{done:false}));
  const v=A.sessPlanVolume({date:T,entries:[{exId:'s_push_up',tgt:{hi:15},sets}]}).chest;
  is([v.plan,v.done],[1.2,0.6]);
});
t('no muscle with work done reads "no sets"',()=>{
  fresh(80); log(10,[['s_push_up',S(1,'',90)]]); log(1,[['s_push_up',S(13,'',15)]]);
  is([week().dir.chest,A.volZone('chest',week().dir.chest,0)],[1.3,'low']);
});
t('what the engine moves stays in sets: ceilings, the MRV and the block length do not see easy sets as room',()=>{
  fresh(80); const a=A.rampForecast(A.programDays('bw3',null,3)); strong();
  const b=A.rampForecast(A.programDays('bw3',null,3)), c=x=>x.rows.find(r=>r.k==='chest');
  is([b.weeks,b.raw,c(b).zone,c(b).mrv,c(b).sets],[a.weeks,a.raw,c(a).zone,c(a).mrv,13]); is([c(a).start,c(b).start],[13,9.2]);
});
t('the coach does not send a strong person to add more easy sets without saying so',()=>{
  fresh(80); strong(); log(8,[['s_push_up',S(9,'',15)]]); log(9,[['s_push_up',S(3,'',15)]]);
  const ws=A.addDays(A.weekStart(T),-7);
  A.ST.sessions[0].date=ws; A.ST.sessions[1].date=A.addDays(ws,1); A.save();
  const n=A.coach().find(x=>x.code==='undermev'); ok(n&&n.p.indexOf(A.t('coach.easySets'))>0,JSON.stringify(n));
});

/* ---------- real data ---------- */
t('the real imported gym history (anonymised fixture) counts exactly as before, with its RIR and with it taken away',()=>{
  const own=ss=>{const o={};ss.forEach(s=>s.entries.forEach(en=>{const ex=A.exById(en.exId);if(!ex||!A.exCountsVolume(ex))return;
    A.dropFold(en.sets.filter(A.isWork),s).forEach(x=>{const n=1+Math.min(1,(x.mini||[]).length*0.5);ex.pri.forEach(k=>{o[k]=(o[k]||0)+n})})}));return o};
  [false,true].forEach(bare=>{
    fresh(0); A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
    ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: 145 workouts');
    A.ST.profile.bw=[{date:'2026-05-01',kg:80}];
    if(bare)A.ST.sessions.forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>{x.rir='';x.fail=false})));
    A.save();
    const by={};A.ST.sessions.forEach(s=>{const w=A.weekStart(s.date);(by[w]=by[w]||[]).push(s)});
    Object.keys(by).forEach(w=>{const a=A.volumeOf(by[w]).dir,b=own(by[w]);Object.keys(b).forEach(k=>is([w,k,a[k]],[w,k,b[k]]))});
  });
});

t('one screen, one advice: a week under MEV because its sets were easy asks for harder sets, never for more of them',()=>{
  /* Best 33 push-ups, chest MEV 6. 10 × 15 count 0.5 each: 5 of 10, short of 6 — easy. 3 × 15 near the best of 20 count 1 each: too few. */
  const wk=(best,n)=>{fresh(80);const from=A.addDays(A.weekStart(T),-7);
    A.ST.sessions=[{id:'a',date:A.addDays(from,-3),entries:[{exId:'s_push_up',sets:S(1,'',best)}]},
      {id:'b',date:from,entries:[{exId:'s_push_up',sets:S(n,'',15)}]}];A.save();
    const f=A.weeklyFacts(from), k=A.weeklySummary(f,[]).focus.map(x=>[x.k,(x.mus||[]).indexOf('chest')>=0]);
    return[f.volume.find(x=>x.m==='chest').v,k.some(x=>x[0]==='weekly.focusHarder'&&x[1]),k.some(x=>x[0]==='weekly.focusUnder'&&x[1])]};
  is(A.lm('chest').mev,6,'ASSUMPTION BROKEN: chest MEV');
  is(wk(33,10),[5,true,false]); is(wk(20,3),[3,false,true]);
});
t('the statistics note says the same: four weeks of easy push-ups are asked to be harder, not to be more',()=>{
  /* best 33: 10 × 15 a week count 0.5 each, 5 of 10 against MEV 6 */
  fresh(80);const ws=A.weekStart(T);
  A.ST.sessions=[{id:'b0',date:A.addDays(ws,-30),entries:[{exId:'s_push_up',sets:S(1,'',33)}]}]
    .concat([1,2,3,4].map(i=>({id:'w'+i,date:A.addDays(ws,-7*i),entries:[{exId:'s_push_up',sets:S(10,'',15)}]})));A.save();
  const n=A.statsSeriesNote(A.statsSeries(['chest'],'m3','w',T));
  is([n.k,n.p],['stats.noteEasy',{v:5,all:10,mev:6}]);
});
t('part of a set reads right in both languages: 6.3 sets, 6,3 сета',()=>{
  const keep=A.ST.settings.lang;
  try{A.ST.settings.lang='en';is(['stats.setsN','dist.sets','vol.sets'].map(k=>A.t(k,{n:6.3})),['6.3 sets','6.3 sets','6.3 sets']);is(A.t('stats.setsN',{n:6}),'6 sets');
    A.ST.settings.lang='uk';is([6.3,5,2,1].map(n=>A.t('stats.setsN',{n})),['6,3 сета','5 сетів','2 сети','1 сет'])}
  finally{A.ST.settings.lang=keep}
});

/* ---------- properties, against a second formula ---------- */
t('2000 random push-up sets: the count equals the formula written another way, falls as the best rises, never past 1 or under 0.1',()=>{
  let x=7; const rnd=n=>(x=(x*1103515245+12345)%2147483648)%n;
  for(let i=0;i<200;i++){
    const best=5+rnd(70); fresh(80); log(1+rnd(80),[['s_push_up',S(1,'',best)]]);
    for(let j=0;j<10;j++){
      const reps=1+rnd(best), over=best-reps-13;      // 9 for the error and 4 that are still hard
      const want=over<=0?1:over>=9?0.1:(10-over)/10;
      is([best,reps,A.setWorth(S(1,'',reps)[0],'s_push_up',T)],[best,reps,want]);
      const more=A.setWorth(S(1,'',reps+1)[0],'s_push_up',T); ok(more>=want,'one rep more counted less');
    }
  }
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
