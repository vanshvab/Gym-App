/* OVERHUMAN — two periods side by side: the figures (domain/compare-periods.js)

   Two autumns made by hand, 1 Sep – 30 Nov, 91 days = 13 weeks, read on Mon 7 Dec 2026. What each row must say is
   worked out here on paper:
     Gym      2026: 6 workouts of 13 sets = 78 sets, 6 a week; bench 100 kg × 5 → 100 × (1 + 5/30) = 116.67 (Epley).
              2025: 3 workouts of 13 sets = 39 sets, 3 a week; bench  90 kg × 5 →  90 × (1 + 5/30) = 105.
              A session on 20 Aug 2025 at 80 kg stands before both, so each autumn opened with one record.
     Running  2026: 3 easy runs of 10 km in 60 min and a hard one, 19 km in 95: 49 km, 3.769 a week, the longest 19;
              easy pace 180 min / 30 km = 360 s. 2025: 3 × 10 km in 70 min and 5 km in 20: 35 km, 2.692 a week, 10; 420 s.
              Easy: 120 beats against a threshold of 50 + 0.85 × (190 − 50) = 169 is 71 %; the hard ones are at 175.
     Totals   6 + 4 = 10 workouts and 3 + 4 = 7. Hours: 6 + 275/60 = 10.583, and 3 + 230/60 = 6.833.
     Weight   80 and 84 every day. Sleep 420 min on 46 nights (half of 91 is 45.5) and 400 on all. Pulse 50 and 60.
     Food     46 days of 2000 kcal and 150 g; 50 days of 2200 and 120.

     node test/compare-periods.test.js                                                                    */
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js');
const FILES=[...fs.readFileSync(path.join(JS,'..','index.html'),'utf8').matchAll(/<script src="js\/((?:core|domain|data\/strings)\/[^"]+|data\/(?:i18n|ex-images|foods[\w-]*)\.js)"/g)].map(m=>m[1]);
let NOW='2026-12-07T12:00:00Z';
class D extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return new Date(NOW).getTime()}}
function boot(){
  const mem={}, ctx={console,Math,Date:D,JSON,Object,Array,String,Number,Set,Map,WeakMap,WeakSet,Promise,RegExp,Intl,isNaN,isFinite,Error,parseFloat,parseInt,setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,
    render(){},toast(){},navigator:{languages:['en-GB']},localStorage:{getItem:k=>k in mem?mem[k]:null,setItem(k,v){mem[k]=String(v)},removeItem(k){delete mem[k]}}};
  ctx.window=ctx;ctx.addEventListener=()=>{};vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
  const names=[...new Set([...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
  vm.runInContext(src+'\n;globalThis.__api={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,m,e){if(!(Math.abs(a-b)<=(e||1e-6)))throw new Error((m?m+': ':'')+'got '+a+' want '+b)}
const add=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};

function world(){
  NOW='2026-12-07T12:00:00Z';
  const A=boot(), ST=A.ST;
  const gym=(d,w)=>({id:'s'+d,date:d,durationMin:60,entries:[{exId:'s_bench_press',sets:Array.from({length:13},()=>({w,reps:5,done:true,warm:false,fail:false}))}]});
  ST.sessions=['2026-09-02','2026-09-16','2026-09-30','2026-10-14','2026-10-28','2026-11-11'].map(d=>gym(d,100))
    .concat(['2025-09-03','2025-10-01','2025-11-05'].map(d=>gym(d,90)),[gym('2025-08-20',80)]);
  const run=(d,dist,dur,hr)=>({id:'r'+d,type:'run',date:d,dist,dur,hr});
  ST.activities=[run('2026-09-05',10,60,120),run('2026-10-05',10,60,120),run('2026-11-05',10,60,120),run('2026-11-12',19,95,175),
    run('2025-09-05',10,70,120),run('2025-10-05',10,70,120),run('2025-11-06',10,70,120),run('2025-11-12',5,20,175),run('2025-08-21',5,30,120)];
  ST.profile.born=1990;ST.profile.events=[];ST.profile.limb=[];   // as the app has them (avoid.js fills both on first use)
  ST.profile.bw=[];ST.daily={};ST.food.log=[];ST.food.days={};
  ST.thr={m:{id:'m',kind:'max',sport:'all',v:190,from:'2020-01-01',at:1,src:'typed',off:false}};
  for(const [y,kg,rhr] of [[2025,84,60],[2026,80,50]]){
    for(let i=0;i<153;i++)ST.profile.bw.push({date:add(y+'-07-01',i),kg});
    for(let i=0;i<91;i++)ST.daily[add(y+'-09-01',i)]={rhr,sleep:y===2025?{total:400}:i<46?{total:420}:undefined};
    for(let i=0;i<(y===2026?46:50);i++)ST.food.log.push({id:'f'+y+i,date:add(y+'-09-01',i),t:720,name:'x',g:100,per:y===2026?{kcal:2000,p:150,c:200,f:60}:{kcal:2200,p:120,c:260,f:70},nut:{},meal:'x'});
  }
  A.save();return A;
}
const W=world(), P=W.duoPair('',''), X=W.duoData(P);
const row=(D,a,k)=>{const A=D.areas.find(x=>x.k===a);return A&&A.rows.find(r=>r.k===k)||null};
const missing=(D,x)=>D.miss.find(m=>m.x===x)||null;
const pair=(k,a,b,area,e)=>{const r=row(X,area,k);if(!r)throw new Error('no row '+area+' '+k);near(r.a,a,k+' now',e);near(r.b,b,k+' then',e)};

t('with nothing chosen it is the last whole season against the same one a year earlier',()=>{
  is([P.a.id,P.b.id,P.auto,P.n,P.going,P.cut],['s:2026-09','s:2025-09','year',91,false,false]);
  is([P.a.from,P.a.end,P.b.from,P.b.end],['2026-09-01','2026-11-30','2025-09-01','2025-11-30']);
});
t('strength: the best estimated max (the app keeps a tenth of a kilo) and the sets a week',()=>{pair('lift',100*(1+5/30),105,'gym',.05);pair('sets',6,3,'gym')});
t('running: kilometres a week, the longest, and the pace of easy runs alone',()=>{
  pair('dist',49/13,35/13,'run');pair('far',19,10,'run');pair('easy',360,420,'run');is(row(X,'run','pace'),null)});
t('body and sleep: the weight trend, the nights and the pulse',()=>{pair('weight',80,84,'body',.01);pair('sleep',420,400,'body');pair('rhr',50,60,'body')});
t('food: the means of the fully logged days',()=>{pair('kcal',2000,2200,'food');pair('prot',150,120,'food')});
t('the totals: workouts of every kind once, their hours, the records',()=>{
  is(X.tot.map(r=>r.k),['work','hours','rec']);
  const v=k=>X.tot.find(r=>r.k===k);is([v('work').a,v('work').b],[10,7]);near(v('hours').a,6+275/60);near(v('hours').b,3+230/60);is([v('rec').a,v('rec').b],[1,1]);
});
t('nobody is told of an area they never logged',()=>{is(X.areas.map(a=>a.k),['gym','run','body','food']);is(X.miss,[])});
const drawn=(A,P,D)=>[].concat(...D.areas.map(x=>x.rows.map(r=>A.duoRid(x.k,r)))).filter(id=>A.duoLine(P,id));
t('the chart: thirteen whole weeks a side, a week without a run is a zero',()=>{
  is(drawn(W,P,X).filter(id=>id.indexOf('.')<0),['gym','run','weight','sleep']);
  const r=W.duoLine(P,'run');is([r.a.length,r.b.length,r.sum],[13,13,true]);
  is(r.a,[10,0,0,0,10,0,0,0,0,10,19,0,0]);      // 5 Sep is day 5; 5 Oct day 35; 5 Nov day 66; 12 Nov day 73
  is(W.duoGrow(r.a),[10,10,10,10,20,20,20,20,20,30,49,49,49]);
});
t('any row has its line: the best run of a week, a gap in a week without one; a lift; the food of a week',()=>{
  const f=W.duoLine(P,'run.far');is(f.a,[10,null,null,null,10,null,null,null,null,10,19,null,null]);is(f.sum,false);
  /* 2, 16, 30 Sep, 14, 28 Oct, 11 Nov: days 2, 16, 30, 44, 58, 72 → weeks 1, 3, 5, 7, 9, 11 */
  is(W.duoLine(P,'gym.lift:s_bench_press').a,[116.7,null,116.7,null,116.7,null,116.7,null,116.7,null,116.7,null,null]);
  is(W.duoLine(P,'food.kcal').a.slice(0,8),[2000,2000,2000,2000,2000,2000,2000 ,null]);   // 46 days = six weeks and four days, then nothing
  is(W.duoLine(P,'nonsense.x'),null);
});
t('a period under two weeks is drawn by day',()=>{
  const p=W.duoPair('w:2026-11-02','before'), l=W.duoLine(p,'body.rhr');is([p.n,l.step,l.a.length,l.a[0]],[7,1,7,50]);
});
t('what changed most: at least six workouts or seven days on both sides, one row an area, the largest first',()=>{
  /* gym: three workouts in 2025; running: four. Both are out, however large the change. Pulse 50/60 = -17 %, protein 150/120 = +25 % */
  is(W.duoTop(X.areas).map(x=>[x.k,x.row.k]),[['food','prot'],['body','rhr']]);
  const A=world();['2025-09-10','2025-09-17','2025-10-08'].forEach((d,i)=>A.ST.sessions.push(Object.assign(JSON.parse(JSON.stringify(A.ST.sessions.find(s=>s.date==='2025-09-03'))),{id:'m'+i,date:d})));A.save();
  const D=A.duoData(A.duoPair('',''));is(A.duoTop(D.areas).map(x=>[x.k,x.row.k]),[['food','prot'],['body','rhr'],['gym','lift']]);   // 116.7/105 = +11 %; sets are even, six and six
});
t('a year ago and the one before it follow the first period, whatever it becomes',()=>{
  is(['m:2026-10','s:2026-09','y:2026','h:2026-07','w:2026-11-02'].map(a=>[W.duoPair(a,'year').b.id,W.duoPair(a,'before').b.id]),
    [['m:2025-10','m:2026-09'],['s:2025-09','s:2026-06'],['y:2025','y:2025'],['h:2025-07','h:2026-01'],['w:2025-11-03','w:2026-10-26']]);
});
t('weeks begin on Monday and halves on 1 January and 1 July; anything else is no period',()=>{
  is([W.duoSpan('w:2026-11-02').to,W.duoSpan('h:2026-07').to,W.duoSpan('h:2026-01').to],['2026-11-08','2026-12-31','2026-06-30']);
  is(['w:2026-11-03','h:2026-02','e:m:gone','e:'].map(W.duoSpan),[null,null,null,null]);
});
t('a stage of one\'s own: a programme from its first workout to its last, and a stage shorter than the first cuts both',()=>{
  const A=world();A.ST.mesos=[{id:'mm',name:'Block',active:false}];A.ST.sessions.filter(s=>s.date>='2026-09-16'&&s.date<='2026-10-14').forEach(s=>{s.mesoId='mm'});
  A.ST.food.phase={id:'p2',kind:'bulk',start:'2026-11-01',end:null};A.ST.food.phases=[{id:'p1',kind:'cut',start:'2026-09-01',end:'2026-10-31'},{id:'p0',kind:'cut',start:'2026-08-01',end:'2026-08-03'}];A.save();
  is(A.duoStages().map(e=>[e.id,e.from,e.to]),[['e:p:p2','2026-11-01','2026-12-07'],['e:p:p1','2026-09-01','2026-10-31'],['e:m:mm','2026-09-16','2026-10-14']]);
  const p=A.duoPair('e:p:p1','e:m:mm');is([p.n,p.cut,p.a.end,p.b.end],[29,true,'2026-09-29','2026-10-14']);
});
t('over the whole period: a mean week times its weeks; a level stays',()=>{
  const r=k=>W.duoAll(P,row(X,'run',k));near(r('dist').a,49);near(r('dist').b,35);near(r('far').a,19);
});
t('nights on 45 days of 91 are too few, on 46 they are enough',()=>{
  const A=world();delete A.ST.daily['2026-09-01'].sleep;A.save();
  const D=A.duoData(A.duoPair('',''));is(row(D,'body','sleep'),null);is(missing(D,'sleep'),{x:'sleep',why:'night',a:45,b:91,need:46});
});
t('two runs on one side are too few for any row about running, and the counts are told',()=>{
  const A=world();A.ST.activities=A.ST.activities.filter(a=>a.id!=='r2025-09-05'&&a.id!=='r2025-10-05');A.save();
  const D=A.duoData(A.duoPair('',''));is(D.areas.map(a=>a.k),['gym','body','food']);is(missing(D,'run'),{x:'run',why:'work',a:4,b:2,need:3});
});
t('one easy run fewer than three: the pace is of all runs and says so by its row',()=>{
  const A=world();A.ST.activities.find(a=>a.id==='r2025-09-05').hr=175;A.save();
  const r=row(A.duoData(A.duoPair('','')),'run','pace');near(r.a,275*60/49);near(r.b,230*60/35);
});
t('a period still running is held against the same first days, never against the whole of the other',()=>{
  const A=world(), p=A.duoPair('m:2026-12','m:2026-11');
  is([p.n,p.going,p.a.from,p.a.end,p.b.from,p.b.end],[7,true,'2026-12-01','2026-12-07','2026-11-01','2026-11-07']);
});
t('two months of different length are compared over the shorter one',()=>{
  const p=W.duoPair('m:2026-10','m:2026-09');is([p.n,p.going,p.cut,p.a.end,p.b.end],[30,false,true,'2026-10-30','2026-09-30']);
});
t('fewer than seven days in: nothing is said',()=>{
  const A=world();NOW='2026-12-06T12:00:00Z';const p=A.duoPair('m:2026-12','m:2026-11');is(p.n,6);is(A.duoData(p),{tot:[],areas:[],miss:[]});NOW='2026-12-07T12:00:00Z';
});
t('a log that begins inside a period is not a change: no strength row, no totals, and the date is told',()=>{
  const A=world();A.ST.sessions=A.ST.sessions.filter(s=>s.date>='2025-10-01');
  A.ST.sessions.push(Object.assign(JSON.parse(JSON.stringify(A.ST.sessions[0])),{id:'z1',date:'2025-10-08'}),Object.assign(JSON.parse(JSON.stringify(A.ST.sessions[0])),{id:'z2',date:'2025-10-15'}));A.save();
  const D=A.duoData(A.duoPair('',''));is(row(D,'gym','sets'),null);is(D.tot,[]);is(missing(D,'gym'),{x:'gym',why:'late',side:'b',date:'2025-10-01'});
});
t('nothing a year back: the period just before is taken',()=>{
  const A=world(), old=d=>d<'2026-01-01';
  ['sessions','activities'].forEach(k=>{A.ST[k]=A.ST[k].filter(x=>!old(x.date))});A.ST.profile.bw=A.ST.profile.bw.filter(x=>!old(x.date));A.ST.food.log=A.ST.food.log.filter(x=>!old(x.date));Object.keys(A.ST.daily).filter(old).forEach(d=>delete A.ST.daily[d]);
  A.save();const p=A.duoPair('s:2026-09','');is([p.b.id,p.auto],['s:2026-06','before']);
});
t('no weight for anyone under 18, in the table, the chart or the list of what is missing',()=>{
  const A=world();A.ST.profile.born=2011;A.save();const D=A.duoData(A.duoPair('',''));
  is([row(D,'body','weight'),missing(D,'weight'),A.duoLine(A.duoPair('',''),'weight')!==null],[null,null,false]);
});
t('the ids: a season over the new year, own dates, a leap day a year back, and nonsense',()=>{
  is([W.duoSpan('s:2026-12').to,W.duoOf('s','2027-02-10'),W.duoOf('s','2026-12-01')],['2027-02-28','s:2026-12','s:2026-12']);
  is(W.duoSpan('d:2026-09-01:2026-09-07').days,7);
  is(['d:2026-09-01:2026-09-06','d:2026-09-31:2026-10-30','m:2026-13','s:2026-10','','x'].map(W.duoSpan),[null,null,null,null,null,null]);
  is(W.duoYearBack(W.duoSpan('d:2024-02-29:2024-03-13')),'d:2023-02-28:2023-03-13');
  is(W.duoPair('d:2026-10-01:2026-10-14','d:2026-09-01:2026-11-30').b.id,'d:2026-09-01:2026-09-14','own dates are as long as the first period');
});
t('only periods that hold a record can be chosen, the newest first',()=>{
  is(W.duoList('y'),['y:2026','y:2025']);is(W.duoList('m').slice(0,2),['m:2026-11','m:2026-10']);
});
t('reading changes nothing in the state',()=>{const was=JSON.stringify(W.ST);W.duoData(W.duoPair('y:2026',''));W.duoStart();W.duoList('m');const now=JSON.stringify(W.ST);if(now!==was){let i=0;while(now[i]===was[i])i++;throw new Error('moved at '+was.slice(i-60,i+60)+' → '+now.slice(i-60,i+60))}});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
