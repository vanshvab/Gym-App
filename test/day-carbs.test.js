/* OVERHUMAN — carbohydrate by the kind of day (brain plan P4, docs/brain-spec.md §4.2)

   The week's carbohydrate (7 × the day's goal) is shared 3:5:7:9 over rest,
   training, hard and long days; no day under 0.75 × the mean or the energy
   floor's carbohydrate, none over 1.75 × the mean; the rest is shared again
   until nothing moves; whole grams by largest remainder, the week exact.

   Worked by hand (the independent side):
   · 250 g, parts 5,5,5,5,3,3,3 (Σ29): the plain shares are 301.7 and 181.0;
     181 < 0.75×250 = 187.5, so the rest days hold at 187.5 → 188 whole; the
     four training days share 1750 − 3×187.5 = 1187.5 → 296.875 each. In whole
     grams 4×297 + 3×188 = 1752 is 2 g over the week, so two training days take
     296: 297, 297, 296, 296. (The plan reads "297 / 188"; the exact week costs
     a gram on two days.)
   · the same with a floor of 2300 kcal on a 2400 kcal target: the lowest a day
     may go is 250 − floor(100/4) = 225 g; trainings share 1750 − 675 = 1075 →
     268.75 → 269, 269, 269, 268.
   · parts 5,5,5,5,5,7,3 (Σ35): 250, 350, 150; 150 holds at 187.5 → 188; the
     other six share 1562.5 over 32 parts = 48.828 a part → 244.14 and 341.80
     → 244 × 5 + 342 = 1562, + 188 = 1750.
   · the old two-kind rule (before P4) on 250 g, 4 training + 3 rest:
     shift = round(250×0.22) = 55, add = min(round(55×3/4), round(250×0.35)) = 41,
     shift = round(41×4/3) = 55 → training 291, rest 195. The new week must stay
     within 5 % of it. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1));
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  ctx.__api.ctx=ctx;
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const sum=a=>a.reduce((s,x)=>s+x,0);

/* A lifter whose LAST week (all days gone, so no plan guessing) trained on the
   given weekdays (0 = Monday). */
function lastWeek(trainIdx,goals){
  const A=boot();
  A.ST.food.goals=Object.assign({kcal:2400,p:180,c:250,f:70,fib:30},goals||{});
  const ws=A.weekStart(A.addDays(A.today(),-7));
  trainIdx.forEach(i=>A.ST.sessions.push({id:'s'+i,date:A.addDays(ws,i),entries:[]}));
  A.ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  const week=()=>[0,1,2,3,4,5,6].map(i=>A.dayTargets(A.addDays(ws,i)));
  return {A,ws,week};
}

/* ---------- the split itself ---------- */
t('split 5,5,5,5,3,3,3 of 250 g: rest held at 0.75 of the mean, the week exact',()=>{
  const A=boot();
  is(A.carbSplit(250,[5,5,5,5,3,3,3],0),[297,297,296,296,188,188,188]);
});
t('split with a floor of 2300 kcal on 2400: no rest day under 225 g',()=>{
  const A=boot();
  is(A.carbSplit(250,[5,5,5,5,3,3,3],225),[269,269,269,268,225,225,225]);
});
t('split 5,5,5,5,5,7,3: a hard day above the training days',()=>{
  const A=boot();
  is(A.carbSplit(250,[5,5,5,5,5,7,3],0),[244,244,244,244,244,342,188]);
});
t('RF4: seven hard days — nothing to move, flat',()=>{
  const A=boot();
  is(A.carbSplit(250,[7,7,7,7,7,7,7],0),null);
});
t('no room: the floor at the mean leaves every day the same',()=>{
  const A=boot();
  is(A.carbSplit(250,[5,5,5,5,3,3,3],250),null);
  is(A.carbSplit(250,[5,5,5,5,3,3,3],260),null,'under the floor already: never cut further');
});

/* ---------- through dayTargets ---------- */
t('dayTargets: 4 training + 3 rest at 2400 kcal / 250 g — carbohydrate only moves, kcal follow',()=>{
  const {week}=lastWeek([0,1,3,4]);
  const w=week();
  is(w.map(x=>x.kind),['train','train','rest','train','train','rest','rest']);
  is(w.map(x=>x.c),[297,297,188,296,296,188,188]);
  is(sum(w.map(x=>x.c)),1750,'the week exact');
  ok(w.every(x=>x.kcal===2400+(x.c-250)*4),'kcal = target + 4 × the carbohydrate moved');
  ok(w.every(x=>x.p===180&&x.f===70&&x.fib===30),'protein, fat, fibre the same every day');
});
t('dayTargets on a cut with a floor of 2300: rest days at 225 g = 2300 kcal',()=>{
  const {A,week}=lastWeek([0,1,3,4]);
  A.ST.profile.goal='cut';A.ST.food.plan={tdee:2900,floor:2300};
  const w=week();
  is(w.map(x=>x.c),[269,269,225,269,268,225,225]);
  ok(w.every(x=>x.kcal>=2300),'no day under the floor: '+w.map(x=>x.kcal));
});
t('the old two-kind week moves less than 5 % from the rule before P4 (291 / 195)',()=>{
  const {week}=lastWeek([0,1,3,4]);
  const w=week();
  w.forEach(x=>{const old=x.kind==='train'?291:195;ok(Math.abs(x.c-old)/old<=0.05,x.kind+' '+x.c+' vs '+old)});
});
t('switched off → flat; no schedule → flat',()=>{
  const {A,week}=lastWeek([0,1,3,4]);
  A.ST.settings.cycleCarbs=false;
  ok(week().every(x=>x.kind==='flat'&&x.c===250&&x.kcal===2400),'cycleCarbs false');
  const B=lastWeek([]);
  ok(B.week().every(x=>x.kind==='flat'&&x.c===250),'nothing trained, nothing marked');
});
t('a deload week keeps ×0.92 on each day',()=>{
  const {A,week}=lastWeek([0,1,3,4]);
  const m={id:'m1',active:true,weeks:1,days:[{name:'A',slots:[]}],closed:{1:1}};
  A.ST.mesos.push(m);
  ok(A.isDeload(m,A.mesoWeek(m)),'precondition: the block is in its deload week');
  /* A past week is a deload by what its own sessions were logged as, not by
     the block's week today (audit N1): unmarked, it is an ordinary week… */
  ok(week().every(x=>x.kind!=='deload'),'a past week whose sessions were not the deload');
  /* …and logged as the block's deload week (week 2 of a one-week block), it is one. */
  A.ST.sessions.forEach(s=>{s.mesoId='m1';s.week=2});
  const w=week();
  ok(w.every(x=>x.kind==='deload'),'kind deload');
  is(w.map(x=>x.c),[297,297,188,296,296,188,188].map(c=>Math.round(c*0.92)));
});
t('every day trained → flat (a week of one kind has nothing to move)',()=>{
  const {week}=lastWeek([0,1,2,3,4,5,6]);
  ok(week().every(x=>x.kind==='flat'),'all train');
});

/* ---------- kinds from load and endurance ---------- */
/* loadDays is the load model's (domain/train-load.js, task P1): {[date]:{total,bySport}}.
   Stood in here by its published signature, for the dates asked. */
function withLoad(A,byDate){
  A.ctx.loadDays=function(from,to){const o={};Object.keys(byDate).forEach(d=>{if(d>=from&&d<=to)o[d]={total:byDate[d],bySport:{}}});return o};
  vm.runInContext('var loadDays=globalThis.loadDays',A.ctx);
}
t('kinds from the day load: 19 rest, 20 train, 90 train, 91 hard',()=>{
  const {A,ws}=lastWeek([0,1,2,3]);
  withLoad(A,{[A.addDays(ws,0)]:19,[A.addDays(ws,1)]:20,[A.addDays(ws,2)]:90,[A.addDays(ws,3)]:91});
  is([0,1,2,3,4].map(i=>A.dayKindOf(A.addDays(ws,i))),['rest','train','train','hard','rest']);
});
t('kinds from endurance minutes: 89 rest, 90 hard, 240 hard, 241 long (no load model needed)',()=>{
  const {A,ws}=lastWeek([]);
  A.ST.activities=[{id:'a',type:'run',date:A.addDays(ws,0),dur:89},{id:'b',type:'bike',date:A.addDays(ws,1),dur:90},
    {id:'c',type:'swim',date:A.addDays(ws,2),dur:240},{id:'d',type:'bike',date:A.addDays(ws,3),dur:150},{id:'e',type:'run',date:A.addDays(ws,3),dur:91},
    {id:'f',type:'walk',date:A.addDays(ws,4),dur:300}];
  is([0,1,2,3,4].map(i=>A.dayKindOf(A.addDays(ws,i))),['rest','hard','hard','long','rest'],'walking is not endurance work');
});
t('a long day takes part 9: hard above training, long above hard',()=>{
  const {A,ws,week}=lastWeek([0,2,4]);
  A.ST.activities=[{id:'x',type:'bike',date:A.addDays(ws,5),dur:300},{id:'y',type:'run',date:A.addDays(ws,6),dur:100}];
  const w=week();
  is(w.map(x=>x.kind),['train','rest','train','rest','train','hard','hard']);
  ok(w[5].c>w[6].c&&w[6].c>w[0].c&&w[0].c>w[1].c,'long > hard > train > rest: '+w.map(x=>x.c));
  is(sum(w.map(x=>x.c)),1750);
});
t('a day to come: the plan says whether, the weekday median of six weeks says how hard',()=>{
  const A=boot();
  A.ST.food.goals={kcal:2400,p:180,c:250,f:70,fib:30};
  const ws=A.addDays(A.weekStart(A.today()),7), L={};
  for(let w=1;w<=6;w++){L[A.addDays(ws,2-7*w)]=120;L[A.addDays(ws,0-7*w)]=40;
    A.ST.sessions.push({id:'w'+w,date:A.addDays(ws,2-7*w),entries:[]},{id:'m'+w,date:A.addDays(ws,-7*w),entries:[]})}
  L[A.addDays(ws,4-7)]=200;   // one heavy Friday is not the median
  A.ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  for(let i=0;i<7;i++)A.setPlanDay(A.addDays(ws,i),i===0||i===2||i===4);
  withLoad(A,L);
  is([0,1,2,3,4,5,6].map(i=>A.dayKindOf(A.addDays(ws,i))),['train','rest','hard','rest','train','rest','rest']);
  A.setPlanDay(A.addDays(ws,2),false); A.save();   // as the app does it (planSet, ui/screen-strategy.js): every edit is saved, and a kept answer is dropped on save (stMemo)
  is(A.dayKindOf(A.addDays(ws,2)),'rest','a day marked rest stays rest, whatever its weekday usually holds');
});

/* ---------- property ---------- */
t('property: 2000 random weeks — exact sum, no day under the floor or 0.75 × mean, none over 1.75 × mean, proportional between bounds',()=>{
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const A=boot(), P=[3,5,7,9];
  let done=0,flat=0;
  for(let k=0;k<2000;k++){
    const mean=100+Math.floor(rnd()*400), parts=[0,1,2,3,4,5,6].map(()=>P[Math.floor(rnd()*4)]);
    const minC=rnd()<0.5?0:Math.floor(mean*(0.6+rnd()*0.45));
    const g=A.carbSplit(mean,parts,minC);
    const lo=Math.ceil(Math.max(0.75*mean,minC)-1e-9), hi=Math.floor(1.75*mean+1e-9);
    if(!g){ok(parts.every(p=>p===parts[0])||lo*7>=7*mean,'flat only with nothing to move or no room: '+JSON.stringify([mean,parts,minC]));flat++;continue}
    is(sum(g),7*mean,'sum '+JSON.stringify([mean,parts,minC]));
    g.forEach(c=>{ok(c>=lo,'under '+lo+': '+c+' '+JSON.stringify([mean,parts,minC]));ok(c<=hi,'over '+hi+': '+c)});
    /* between bounds the grams follow the parts: c/part equal within rounding */
    const free=g.map((c,i)=>i).filter(i=>g[i]>lo+1&&g[i]<hi-1);   // a day a gram off a bound may be a held one
    for(let a=0;a<free.length;a++)for(let b=0;b<free.length;b++){
      const i=free[a],j=free[b];ok(Math.abs(g[i]/parts[i]-g[j]/parts[j])<=1/parts[i]+1/parts[j]+1e-9,'not proportional: '+JSON.stringify([mean,parts,minC,g]))}
    /* a more demanding day never gets less */
    for(let i=0;i<7;i++)for(let j=0;j<7;j++)if(parts[i]>parts[j])ok(g[i]>=g[j]-1,'part '+parts[i]+' got less than part '+parts[j]+': '+JSON.stringify(g));
    done++;
  }
  ok(done>1500,'checked '+done+' (flat '+flat+')');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
