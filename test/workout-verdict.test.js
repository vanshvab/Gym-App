/* OVERHUMAN — what the builder says about a workout (domain/workout-verdict.js)
   Ivan, 24 Dec: «алгоритми повинні говорити, що можливо, що неможливо, що забагато, що замало».

   Every expected value is worked out here by hand from the person's own numbers, never read off the code.
     node test/workout-verdict.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','domain/activities.js','domain/endur-stats.js',
  'domain/load.js','domain/thresholds.js','domain/train-load.js','domain/endur-records.js','domain/workout-build.js','domain/workout-verdict.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n'), names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
vm.runInContext(src+'\n;globalThis.sportMarked=s=>globalThis.MARK===s?"knee":"";globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.__api;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', want '+y)};
const near=(a,b,m,e)=>{if(!(Math.abs(a-b)<=(e||.01)))throw new Error((m||'')+' got '+a+', want '+b)};

const T=A.today(), ago=n=>A.addDays(T,-n);
let ID=0;
const S=(k,min,m,lo,hi)=>({id:'s'+(++ID),k,dur:{t:'time',v:min*60},tgt:m?{m,lo,hi:hi==null?lo:hi}:null});
const R=(n,...steps)=>({id:'s'+(++ID),k:'rep',n,steps});
const W=(sport,...steps)=>({id:'w',name:'x',sport,steps});
const act=o=>Object.assign({id:'a'+(++ID)},o);
/* A runner: threshold 4 m/s (4:10 /km), so 100 % is 4:10, 120 % is 3:28, 70 % is 5:57.
   Every third day for 60 days an easy 9 km in 50 min (3 m/s); twelve days ago 5 × 1000 m in 4:00 each (4.1667 m/s, 104.2 %, zone 5). */
function runner(o){
  A.ST=A.blank();A.ST.activities=[];A.ST.daily={};ctx.MARK='';
  A.thrSet('pace','run',4,ago(200));
  for(let i=1;i<=20;i++)A.ST.activities.push(act({type:'run',date:ago(i*3+30*(o&&o.old||0)),dur:50,dist:9}));
  if(!(o&&o.easy))A.ST.activities.push(act({type:'run',date:ago(12),dur:45,dist:9,laps:[1,2,3,4,5].map(()=>({s:240,km:1}))}));
}
const say=w=>A.stwVerdict(w,T);

/* ---------- impossible: beyond the person's own best for that long ---------- */
t('3:20 for 3 minutes, when the fastest 3 minutes ever were at 4:00: said, with both numbers, and one change that answers it',()=>{
  runner();
  /* 3:20 /km = 1000/200 = 5 m/s = 125 % of 4 m/s; the best stretch of 180 s or longer is a 240 s lap at 1000/240 m/s = 104.167 % */
  const w=W('run',S('warm',10,'pace',70),R(4,S('work',3,'pace',125),S('rest',2,'pace',60)),S('cool',10,'pace',70)), v=say(w), id=w.steps[1].steps[0].id;
  is([v.k,v.id,v.many],['hard',id,true]);near(v.v,5,'typed');near(v.best,1000/240,'best',1e-9);is(v.s,180);
  is(A.stwFind(v.fix,id).tgt,{m:'pace',lo:104.167,hi:104.167},'the best itself');is(A.stwMS(1000/(4*1.04167)),'4:00');
  is(A.stwFind(v.fix,w.steps[0].id).tgt.lo,70,'nothing else is touched');
  if((say(Object.assign({},w,{steps:v.fix}))||{}).k==='hard')throw new Error('the change does not answer it');
});
t('the very best is not faster than the best: 4:00 where 4:00 was run says nothing against it, 3:59 does',()=>{
  runner();const w=p=>W('run',R(4,S('work',3,'pace',p),S('rest',2,'pace',60)));
  /* 1000/240/4 = 104.1667 %; 3:59 is 1000/239/4 = 104.6025 % */
  is((say(w(A.stwPct(1000/240,4)))||{}).k==='hard',false);is(say(w(A.stwPct(1000/239,4))).k,'hard');
});
t('a range is judged by its fast end; the top zone, which has no fast end, by where it begins',()=>{
  runner();
  is(say(W('run',R(4,S('work',3,'pace',90,125),S('rest',2,'pace',60)))).k,'hard');
  /* zone 5 begins at 102 %: 4.08 m/s, slower than the 4.1667 already run */
  is((say(W('run',R(4,S('work',3,'pace',102,150),S('rest',2,'pace',60))))||{}).k==='hard',false);
});
t('the best for a longer step is looked for among stretches as long: a 4-minute lap is no best for 20 minutes',()=>{
  runner();
  /* the only stretches of 20 min and more are whole runs at 3 and 3.33 m/s, both under the threshold: nothing is known, so nothing is said */
  is((say(W('run',S('work',20,'pace',110)))||{}).k==='hard',false);
});
t('nobody ever ran hard: 3:20 is not called too fast, because no best is known',()=>{runner({easy:1});is((say(W('run',R(4,S('work',3,'pace',125),S('rest',2,'pace',60))))||{}).k==='hard',false)});
t('no history and no threshold: silence, whatever is typed',()=>{
  A.ST=A.blank();A.ST.activities=[];A.ST.daily={};ctx.MARK='';
  is(say(W('run',S('work',600,'pace',300))),null);is(say(W('bike',S('work',60,'power',300))),null);is(say(W('swim',S('work',60,'css',200))),null);is(say(W('other',S('work',60,'hr',95))),null);
});
t('the fastest 3 minutes ever were a tempo, just under the threshold: the threshold itself is not called too fast',()=>{
  runner({easy:1});A.ST.activities.push(act({type:'run',date:ago(12),dur:45,dist:9,laps:[{s:260,km:1}]}));      // 1000/260 = 3.846 m/s = 96.2 %, zone 4; asked for: 99 %, zone 4
  is((say(W('run',R(4,S('work',3,'pace',99),S('rest',2,'pace',60))))||{}).k==='hard',false);
});
t('a pace off a treadmill is no best',()=>{runner({easy:1});A.ST.activities.push(act({type:'treadmill',date:ago(12),dur:45,dist:9,laps:[{s:240,km:1}]}));is((say(W('run',R(4,S('work',3,'pace',125),S('rest',2,'pace',60))))||{}).k==='hard',false)});
/* A rider: threshold 250 W; best 5 min 300 W, best 20 min 260 W, three weeks ago. */
function rider(){
  A.ST=A.blank();A.ST.activities=[];A.ST.daily={};ctx.MARK='';A.thrSet('power','bike',250,ago(200));
  for(let i=1;i<=20;i++)A.ST.activities.push(act({type:'bike',date:ago(i*3),dur:60,dist:30,pw:170,np:175,best:i===7?{60:420,300:300,1200:260}:{60:240,300:200,1200:180}}));
}
t('bike: 330 W for 6 minutes, when the best 5 minutes were at 300 W',()=>{
  rider();
  /* 330/250 = 132 %. The best 6 min cannot be above the best 5: 300 W = 120 % */
  const v=say(W('bike',S('warm',10,'power',55),R(3,S('work',6,'power',120,132),S('rest',4,'power',50))));
  is([v.k,Math.round(v.v),v.best,v.s],['hard',330,300,300]);is(A.stwFlat(v.fix)[1].tgt,{m:'power',lo:108,hi:120},'the same width, 270–300 W');
  is((say(W('bike',R(3,S('work',3,'power',160),S('rest',4,'power',50))))||{}).k==='hard',false,'400 W for 3 min: the best minute was 420, the best 5 are longer, so nobody knows');
});
t('an e-bike record is no best of the legs',()=>{rider();A.ST.activities.push(act({type:'bike',gtype:'e_bike_fitness',date:ago(4),dur:60,dist:30,laps:[{s:400,km:4,pw:500}]}));is(say(W('bike',R(3,S('work',6,'power',132),S('rest',4,'power',50)))).best,300)});
t('swim: 1:20 per 100 m for 5 minutes, when the best was 1:30',()=>{
  A.ST=A.blank();A.ST.activities=[];A.ST.daily={};ctx.MARK='';A.thrSet('css','swim',1,ago(200));
  A.ST.activities.push(act({type:'swim',date:ago(9),dur:40,dist:2,laps:[{s:360,km:.4}]}));
  /* threshold 1 m/s; the lap 400/360 = 1.1111 m/s = 1:30; 1:20 is 1.25 m/s = 125 % */
  const v=say(W('swim',R(4,S('work',5,'css',125),S('rest',1,'css',60))));is([v.k,A.stwMS(100/v.v),A.stwMS(100/v.best)],['hard','1:20','1:30']);
});
t('heart rate: 195 bpm is above the highest of 188 that was typed in; the age formula proves nothing',()=>{
  A.ST=A.blank();A.ST.activities=[];A.ST.daily={};ctx.MARK='';A.thrSet('hr','all',170,ago(200));A.thrSet('rest','all',50,ago(200));
  const w=W('other',S('work',5,'hr',A.stwPct(195,170)));
  is((say(w)||{}).k==='hard',false,'no highest pulse known');
  /* 40 years old: the formula says 208 − 28 = 180, under the 195 */
  A.ST.profile.bday=A.addDays(T,-14650);A.save();if(!(A.hrOn(T,'all').max<181))throw new Error('the formula is not at work here');is((say(w)||{}).k==='hard',false,'the age formula');
  A.thrSet('max','all',188,ago(200));const v=say(w);is([v.k,Math.round(v.v),v.best],['hard',195,188]);
});
/* ---------- too much ---------- */
t('12 km, when the longest run was 9: said, and "keep 2 repeats" is as many as fit',()=>{
  runner();
  /* 10 min at 70 % (2.8 m/s) = 1680 m; one repeat 1000 m at 100 % + 2 min at 60 % (2.4 m/s) 288 m = 1288 m; cool 1680 m.
     Eight: 3360 + 10304 = 13664 m. Nine kilometres leave 5640 m: four repeats are 5152, five 6440. */
  const w=W('run',S('warm',10,'pace',70),R(8,{id:'k',k:'work',dur:{t:'dist',v:1000},tgt:{m:'pace',lo:100,hi:100}},S('rest',2,'pace',60)),S('cool',10,'pace',70)), v=say(w);
  is([v.k,v.u,Math.round(v.v),v.best,v.n],['long','m',13664,9000,4]);is(v.fix[1].n,4);is(w.steps[1].n,8,'the plan itself is not touched');
});
t('without a repeat the longest step gives up the minutes that are over',()=>{
  rider();
  /* 10 + 90 + 5 = 105 min against 60: the work may be 45 */
  const v=say(W('bike',S('warm',10,'power',55),S('work',90,'power',65),S('cool',5,'power',50)));
  is([v.k,v.u,v.v,v.best,v.to],['long','s',6300,3600,{t:'time',v:2700}]);
});
t('two runs in the whole history: a longer third one is not called too much',()=>{
  A.ST=A.blank();A.ST.activities=[act({type:'run',date:ago(3),dur:20,dist:3}),act({type:'run',date:ago(1),dur:20,dist:3})];A.ST.daily={};ctx.MARK='';A.thrSet('pace','run',4,ago(200));
  is(say(W('run',S('work',50,'pace',75))),null);
});
t('no longer than before, but a bigger load than any ride: by how much, and what brings it down',()=>{
  rider();
  /* the hardest ride: 1 h at 175 of 250 W = 0.49·100 = 49. An hour at 80 % = 64: 64/49 − 1 = 30.6 % over */
  const v=say(W('bike',S('work',60,'power',80)));is(v.k,'much');near(v.by,.3061,'',.001);
  /* minutes at 80 %: 49/64 of 60 = 45.9 → 45 */
  is(v.to,{t:'time',v:2700});
});
/* ---------- too little ---------- */
t('a recovery as fast as the work is no recovery: said, and made easy',()=>{
  runner();const w=W('run',S('warm',5,'pace',70),R(3,S('work',3,'pace',95),S('rest',2,'pace',96))), v=say(w);
  is([v.k,v.id],['rest',w.steps[1].steps[1].id]);is(A.stwFlat(v.fix)[2].tgt,{m:'pace',lo:40,hi:77},'zone 1');is((say(Object.assign({},w,{steps:v.fix}))||{}).k==='rest',false);
  is((say(W('run',R(3,S('work',3,'pace',95),S('rest',2,'hr',99))))||{}).k==='rest',false,'a pace and a pulse are not compared');
});
/* ---------- the marks, and "you can do this" ---------- */
t('a marked knee is named for the run and for nothing else',()=>{runner();ctx.MARK='run';is(say(W('run',S('work',20,'pace',70))),{k:'mark',area:'knee'});ctx.MARK='bike';is((say(W('run',S('work',20,'pace',70)))||{}).k==='mark',false)});
t('"you can do this" only when a recent workout shows it: as long, as big a load, and the hard steps as fast for as long',()=>{
  runner();
  /* easy 40 min at 70 %: 40/60·0.49·100 = 32.7; the easy 9 km are 50 min at 75 %: 46.9 → yes, and the last of them is named */
  let v=say(W('run',S('work',40,'pace',70)));is([v.k,v.act.date],['ok',ago(3)]);
  /* 3 × 4 min at 4:00: 12 min at that pace against 5 × 4 that were run → yes */
  const q=(n,m)=>W('run',R(n,S('work',m,'pace',A.stwPct(1000/240,4)),S('rest',1,'pace',50)));is(say(q(3,4)).k,'ok');
  /* 2 × 9 min: less of it in all, but no lap was that long; 6 × 4: as long, but 24 min in all against 20 */
  is((say(q(2,9))||{}).k==='ok',false);is((say(q(6,4))||{}).k==='ok',false);
});
t('the workout that shows it was two months ago: nothing is promised',()=>{runner({old:2,easy:1});is((say(W('run',S('work',40,'pace',70)))||{}).k==='ok',false)});
t('a step by feel, or one of unknown length: nothing is promised',()=>{runner();is((say(W('run',S('work',20,null)))||{}).k==='ok',false)});
t('one thing at a time, the impossible first: too fast, too long and a sore place together say only the first',()=>{runner();ctx.MARK='run';is(say(W('run',R(20,S('work',3,'pace',125),S('rest',2,'pace',60)))).k,'hard')});
t('asking changes nothing: neither the workout nor the state',()=>{runner();const w=W('run',R(20,S('work',3,'pace',125),S('rest',2,'pace',60))), a=JSON.stringify(w), b=JSON.stringify(A.ST);say(w);is([JSON.stringify(w)===a,JSON.stringify(A.ST)===b],[true,true])});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
