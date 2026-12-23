/* OVERHUMAN — friend competitions: the arithmetic (domain/compete.js)

   Ivan, 20 Dec: Compare A (who leads and by how many percent), Board B (% of
   one's own week, % strength growth), every place numbered («Номер місця
   кожному») with ties sharing a place and nobody without a number ranked last.

   The expected numbers are worked out here by hand or from the published
   formula (Epley, docs/science/sources.md S15), never read off the code:

     1. the percent in Compare is the leader over the other, rounded: the
        mockup's 135 vs 130 is «попереду на 4%» (135/130 = 1.0385);
     2. Compare lists the five base lifts always, "—" where one side has none,
        then every other lift both have; the summary counts only lifts both have;
     3. places: 124, 110, 105, 103, 100, 100, 98, none → 1, 2, 3, 4, 5, 5, 7, none;
        the next place up from 98 is the 100 at place 5;
     4. the week: 41 of a 50-set plan is 82 %; without a plan, the usual week (the weeks trained)
        (40, 36, 0, 44 sets → 30) makes 36 sets 120 %; one week of training in
        four is no usual week;
     5. growth: bench 100×5 → 105×5 and squat 140×3 → 140×5 are +5.0 % and
        +6.06 %, mean 5.53 → +6 %; one more point is +2.5 kg on the bench;
     6. the real Hevy export (test/fixtures/real), imported through the real
        adapter: the heaviest working set of the barbell bench press and the
        barbell row as the CSV says them, read by a separate parse.

     node test/compete.test.js                                               */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js',
  'domain/stimulus.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js',
  'domain/endur-stats.js','domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js','domain/compete.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,parseFloat,parseInt,
    render:()=>{},openLog:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const A=boot();
const B='s_bench_press',S='s_back_squat',D='s_deadlift',O='s_overhead_press',R='s_barbell_row';

t('Compare: the mockup\'s numbers say the mockup\'s percents (135/130 → 4, 150/140 → 7, 180/175 → 3, 70/65 → 8, 30/25 → 20)',()=>{
  is(A.cpLead(130,135),{lead:1,pct:4});
  is(A.cpLead(150,140),{lead:0,pct:7});
  is(A.cpLead(180,175),{lead:0,pct:3});
  is(A.cpLead(70,65),{lead:0,pct:8});
  is(A.cpLead(25,30),{lead:1,pct:20});
  is(A.cpLead(100,100),{lead:-1,pct:0},'equal is even, nobody leads');
  is(A.cpLead(null,95).lead,null,'one side has no number: nobody leads');
});
t('Compare: base lifts always and in order, "—" where missing, then only the lifts both have',()=>{
  const V=A.cpVs({[B]:130,[S]:150,[D]:180,[O]:70,s_romanian_deadlift:120,s_leg_press:200},{[B]:135,[S]:140,[D]:175,[O]:65,[R]:95,s_romanian_deadlift:130,s_barbell_curl:50});
  is(V.base.map(r=>r.id),[B,S,D,O,R]);
  is([V.base[4].a,V.base[4].b,V.base[4].lead],[null,95,null]);
  is(V.more.map(r=>r.id),['s_romanian_deadlift'],'a lift only one side has is not "shared"');
  is(V.rest.map(r=>[r.id,r.a,r.b]),[['s_leg_press',200,null],['s_barbell_curl',null,50]],'every lift only one of them has is there to show');
  is([V.both,V.ahead,V.behind],[4,3,1],'«Ти попереду у 3 з 4 базових вправ»');
});
t('Compare: the heaviest working set; an assisted movement and a set of 0 reps are not "best"',()=>{
  const W=[{d:'2026-12-01',x:[[B,[[80,5,0],[85,3,1],[90,0,0]],0],['s_assisted_pull_up',[[30,8,0]],1]]},{d:'2026-12-03',x:[[B,[[82.5,5,0]],0]]}];
  is(A.cpBest(W),{[B]:85});
});
t('places: ties share one, the next is counted past them, no number → no place, after everyone',()=>{
  const rows=A.cpRank([124,110,105,103,100,100,98,null].map((v,i)=>({h:'p'+i,v})));
  is(rows.map(r=>r.place),[1,2,3,4,5,5,7,null]);
  is(A.cpNext(rows,rows[6]),{v:100,place:5},'from 98 the next place up is 100, place 5');
  is(A.cpNext(rows,rows[0]),null,'first has nothing above');
  is(A.cpNext(rows,rows[7]),null,'no number, no next place');
});
/* A week of sets: n sets of the bench on each of the given days. */
const sets=(days,n)=>days.map((d,i)=>({d,x:[[B,Array.from({length:Array.isArray(n)?n[i]:n},()=>[80,5,0]),0]]}));
const WS='2026-12-14';
t('the week against a shared plan: 41 of 50 sets is 82 %',()=>{
  const W=sets(['2026-12-14','2026-12-16','2026-12-18'],10).concat(sets(['2026-12-19'],11));
  const k=A.cpWeek(W,{[WS]:{s:50,n:4}},WS);
  is([k.done,k.sessions,k.goal,k.kind,k.pct],[41,4,{sets:50,sessions:4},'plan',82]);
});
t('the week against the usual week: 40, 36, (none), 44 sets before → 40; 36 sets is 90 %',()=>{
  const W=sets(['2026-12-07','2026-12-09'],20).concat(sets(['2026-11-30'],36),sets(['2026-11-16','2026-11-18'],22),sets(['2026-12-15','2026-12-17'],18));
  is(A.cpUsual(W,WS),{sets:40,sessions:2},'the three weeks that had training: (40+36+44)/3 = 40 sets; (2+1+2)/3 = 1.67 → 2 workouts');
  const k=A.cpWeek(W,{},WS);
  is([k.done,k.kind,k.pct],[36,'usual',90]);
});
/* Regression (20 Dec, the pictures): «Минулий тиждень 300 %» and «Звичний тиждень +200 %» after 51 sets.
   The weeks before were 41 and 27 sets, and two empty weeks before the person started; the empty ones
   were counted as zeros: (41+27+0+0)/4 = 17, 51/17 = 300 %. Over the weeks trained: (41+27)/2 = 34,
   51/34 = 1.5 → 150 %, which is +50 % on the usual week. */
t('51 sets after weeks of 41 and 27 and two empty ones is 150 % of the usual week, not 300 %',()=>{
  const W=sets(['2026-11-30','2026-12-02','2026-12-04'],[14,14,13]).concat(sets(['2026-11-23','2026-11-25'],[14,13]),
    sets(['2026-12-07','2026-12-09','2026-12-11'],17));
  const LW='2026-12-07';
  is(A.cpUsual(W,LW),{sets:34,sessions:3},'(41+27)/2 = 34 sets; (3+2)/2 = 2.5 → 3 workouts');
  const k=A.cpWeek(W,{},LW);
  is([k.done,k.kind,k.pct],[51,'usual',150]);
});
t('one week of training in four is no usual week: no percent, no place',()=>{
  const W=sets(['2026-12-07'],20).concat(sets(['2026-12-15'],10));
  is(A.cpUsual(W,WS),null);
  is(A.cpWeek(W,{},WS).pct,null);
});
t('what the next place takes: from 41 of 50 to 90 % is 4 sets, one workout of ~13',()=>{
  is(A.cpWeekNeed({done:41,goal:{sets:50,sessions:4}},90),{sets:4,sessions:1});
  is(A.cpWeekNeed({done:20,goal:{sets:50,sessions:4}},100),{sets:30,sessions:3},'30 sets at 13 a workout is 3 workouts');
});
t('streak: weeks in a row before this one at 100 % or more',()=>{
  const plan={'2026-12-07':{s:20,n:2},'2026-11-30':{s:20,n:2},'2026-11-23':{s:20,n:2}};
  const W=sets(['2026-12-08','2026-12-10'],10).concat(sets(['2026-12-01','2026-12-03'],10),sets(['2026-11-24'],10));
  is(A.cpStreak(W,plan,WS,'2026-11-01'),2,'20/20 and 20/20, then 10/20 stops it');
});
t('growth from the Epley formula: +5.0 % and +6.06 % → +6 %; one more point is +2.5 kg on the bench',()=>{
  const day='2026-12-18';
  const W=[{d:'2026-11-05',x:[[B,[[100,5,0]],0],[S,[[140,3,0]],0]]},{d:'2026-12-10',x:[[B,[[105,5,0]],0],[S,[[140,5,0]],0]]},
    {d:'2026-12-12',x:[['s_leg_press',[[300,10,0]],0]]}];
  /* by hand: e1RM = w·(1 + reps/30). bench 116.667 → 122.5 = 1.0500; squat 154 → 163.333 = 1.0606; mean 1.0553 */
  const g=A.cpGrowth(W,day);
  is(g.pct,6);
  is(g.lifts.map(l=>l.id),[B,S],'a lift that is not a base lift does not count');
  /* +1 point over 2 lifts = +2 points on the bench: 116.667·1.07 = 124.833; 124.833 − 122.5 = 2.333 e1RM = 2.0 kg at 5 reps → 2.5 */
  is(A.cpGrowNeed(g,1),{id:B,kg:2.5});
  is(A.cpGrowth([{d:'2026-12-10',x:[[B,[[105,5,0]],0]]}],day),null,'only the recent window: no growth to speak of');
});
t('records: the week\'s lifts with a record mark, the heaviest such set',()=>{
  const W=[{d:'2026-12-15',x:[[S,[[100,5,1],[95,5,0]],0],[B,[[80,5,0]],0]]},{d:'2026-12-08',x:[[B,[[90,1,1]],0]]}];
  is(A.cpRecords(W,'2026-12-14','2026-12-20'),[{id:S,w:100}]);
});

/* 6. the real Hevy export */
const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
ok(A.importCommit([A.importInspect('workouts.csv',csv)],{}),'the real Hevy adapter refused the real file');
/* a separate reading of the file: the heaviest normal or failure set with reps, per Hevy title */
function csvRows(s){const out=[];let row=[],f='',q=false;for(let i=0;i<s.length;i++){const c=s[i];
  if(q){if(c==='"'&&s[i+1]==='"'){f+='"';i++}else if(c==='"')q=false;else f+=c}
  else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f);out.push(row);row=[];f=''}else if(c!=='\r')f+=c}
  if(f||row.length){row.push(f);out.push(row)}return out}
const rows=csvRows(csv), H=rows[0];
const col=n=>H.indexOf(n);
const heaviest=title=>Math.max(...rows.slice(1).filter(r=>r[col('exercise_title')]===title&&r[col('set_type')]!=='warmup'&&+r[col('reps')]>0&&+r[col('weight_kg')]>0).map(r=>+r[col('weight_kg')]));
t('the real export: the heaviest working set of the barbell bench press and row, as the file says',()=>{
  const W=A.ST.sessions.map(s=>({d:s.date,x:s.entries.map(e=>[e.exId,(e.sets||[]).filter(x=>!x.warm&&x.done!==false).map(x=>[+x.w||0,+x.reps||0,0]),0])}));
  const best=A.cpBest(W);
  const bench=heaviest('Bench Press (Barbell)'), row=heaviest('Bent Over Row (Barbell)');
  ok(bench>0&&row>0,'the file has no working bench or row set');
  is(best[B],bench,'bench press');
  is(best[R],row,'barbell row');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
