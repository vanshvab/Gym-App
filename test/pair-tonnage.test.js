/* OVERHUMAN — two dumbbells are two weights in the tonnage

   Ivan, 23 Dec: «у тоннажі всюди рахувати обидві (10 × 2 по 30 кг = 600 кг). Подвоювати лише вправи з двома гантелями;
   тяга однією рукою, гоблет-присід тощо лишаються як є… Стару історію перерахувати так само… Рекорди й розрахунковий
   максимум не подвоювати.» Before: the finished workout said 300 and the first one ever 600 for the same set.

   Worked out by hand:
     - 10 reps with two of 30 kg: 10 × 60 = 600; a one-arm row, a goblet squat, a barbell: 300;
     - a session logged as "both together" keeps one dumbbell (30) and is the same 600; a goblet squat answered so was
       stored as half of what was typed (15 for 30), so it is 2 × 15 × 10 = 300, what was typed;
     - the owner's 10 Jun 2025 (test/assisted-tonnage.test.js): Lateral Raise 12.5×12 + 15×12 + 12.5×12 = 480 of one.
     - records of 30 × 10: heaviest 30, set 300, session 300; one rep max 30 × (1 + 10/30) = 40.
     node test/pair-tonnage.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
  Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
  navigator:{languages:['en-US'],onLine:true},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
  window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
  render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
vm.createContext(ctx);
vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
const A=ctx.__x;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
const is=(a,b,m)=>eq(a,b,m||'');
const S=(id,w,reps)=>({exId:id,sets:[{w:w==null?30:w,reps:reps||10,done:true,warm:false}]});
const PAIR=['s_dumbbell_bench_press','s_seated_dumbbell_press','s_lateral_raise','s_hammer_curl','s_alternating_dumbbell_curl','s_dumbbell_lunge',
  's_bulgarian_split_squat','s_dumbbell_romanian_deadlift','s_gorilla_row','s_kettlebell_chest_press'];
const ONE=['s_single_arm_dumbbell_row','s_kroc_row','s_goblet_squat','s_kettlebell_goblet_squat','s_overhead_dumbbell_extension','s_dumbbell_pullover',
  's_dumbbell_side_bend','s_concentration_curl','s_dumbbell_hip_thrust','s_kettlebell_swing','s_suitcase_carry','s_offset_dumbbell_lunge',
  's_bench_press','s_lat_pulldown'];
t('10 reps with two dumbbells of 30 kg are 600 kg, in the movement and in the session',()=>{
  is(PAIR.map(id=>[id,A.volOf(S(id)),A.sessionStats({entries:[S(id)]}).vol]),PAIR.map(id=>[id,600,600]));
});
t('one arm, one dumbbell in both hands, a barbell, a machine: 300 kg',()=>{
  is(ONE.map(id=>[id,A.volOf(S(id))]),ONE.map(id=>[id,300]));
});
t('every movement on the one-dumbbell list is in the catalogue, and held as a dumbbell or a kettlebell',()=>{
  is(Object.keys(A.ONE_BELL).filter(id=>{const e=A.CAT.find(x=>x.id===id);return!e||!A.BELL_EQ[e.eq]}),[]);
});
t('"both together" in the logger changes what is typed, not what was lifted',()=>{
  A.ST.settings.wmode={s_dumbbell_bench_press:'both',s_goblet_squat:'both',s_kroc_row:'both'};A.save();
  is([A.volOf(S('s_dumbbell_bench_press')),A.volOf(S('s_goblet_squat',15)),A.volOf(S('s_kroc_row'))],[600,300,300]);
  A.ST.settings.wmode={};A.save();
});
t('a movement of the lifter\'s own goes by its name',()=>{
  A.ST.customEx=['My press','Goblet hold','Single arm press','Махи гирею'].map((n,i)=>({id:'c'+i,name:n,pri:['chest'],sec:[],eq:i===3?'kettlebell':'dumbbell',t:'compound',custom:true}));A.save();
  is([0,1,2,3].map(i=>A.volOf(S('c'+i))),[600,300,300,300]);
  A.ST.customEx=[];A.save();
});
t('records and the one rep max stay the weight of one dumbbell',()=>{
  const id='s_dumbbell_bench_press', s={id:'x1',date:A.today(),started:1,mesoId:null,week:0,dayName:'',entries:[S(id)]};
  A.ST.sessions=[s];A.save();
  const P=A.prs(id), L=A.exLifetime(id), T=A.exTrend(id)[0];
  is([P.hw,P.bsv,P.bses,Math.round(P.b1),Math.round(L.e1),T.bsv],[30,300,300,40,40,300],'records');
  is([L.vol,T.vol],[600,600],'volume');
});
t('the history from before is counted the same way: Lateral Raise on 10 Jun 2025 is 960 kg, and no point jumps',()=>{
  A.ST.sessions=[];A.save();
  A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
  const s=A.ST.sessions.find(x=>x.date==='2025-06-10'), en=s.entries.find(e=>e.exId==='s_lateral_raise');
  is(A.volOf(en),960,'the session');
  is(A.ST.sessions.every(x=>x.entries.filter(e=>e.exId==='s_lateral_raise').every(e=>A.volOf(e)===2*A.workSets(e).reduce((a,y)=>a+y.w*y.reps,0))),true,'every session');
});
t('workouts already shared with friends go once more with the new figure, and only those with a pair',()=>{
  const mk=(id,ex)=>({id,date:A.today(),started:1,mesoId:null,week:0,dayName:'',entries:[S(ex)]});
  A.ST.sessions=[mk('p','s_lateral_raise'),mk('q','s_bench_press')];A.CL().synced={p:1,q:1};A.CL().bells=0;
  A.cloudBells();is(A.CL().synced,{p:0,q:1});is(A.toPayload(A.ST.sessions[0]).volume_kg,600);
  A.CL().synced.p=1;A.cloudBells();is(A.CL().synced,{p:1,q:1},'a second time');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
