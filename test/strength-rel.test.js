/* OVERHUMAN — my strength for my body weight (domain/strength-rel.js): the ratio, the level, the share of competitors

   Worked by hand from the published rows (kg at 20–39 years; a straight line between two body weights and two ages).
     man, 80 kg, 30, bench: between 75 [86 94 106 119 133 148 157] and 83 [93 101 113 128 143 158 167], 5/8 of the way:
       90.375, 98.375, 110.375, 124.625, 139.25, 154.25, 163.25. So 100 kg is past 5 % and under 25 % → level 2; the
       next starts at 110.375 (11 kg on the bar). Share: 10 + 15·(100 − 98.375)/12 = 12.03 → 12.
     The other people are in PEOPLE, each with the arithmetic beside it.
     node test/strength-rel.test.js

   @reaches public/js/domain/strength-rel.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js'), IDX=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const NOW=new Date('2026-05-06T12:00:00').getTime(), RD=Date;
class FDate extends RD{constructor(...a){if(a.length===0)super(NOW);else super(...a)} static now(){return NOW}}
const mem={}, ctx={console,Math,Date:FDate,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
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
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
const near=(a,b,e,m)=>{if(!(Math.abs(a-b)<=e))throw new Error((m||'')+' got '+a+', by hand '+b)}, must=(c,m)=>{if(!c)throw new Error(m)};
const T='2026-05-06', day=k=>A.addDays(T,k);

/* [who, kg, lift, sex, body weight, age, level, next (kg), share] */
const PEOPLE=[
  ['man 80 kg, 30, bench 100',100,'bench','m',80,30,2,110.375,12],
  ['man 60 kg, 25, bench 100: half reach 99, share 50 + 25·1/14',100,'bench','m',60,25,4,126,51],
  ['man 112 kg, 25, bench 100: under the 5 % line of 105',100,'bench','m',112,25,1,105,5],
  ['man 75 kg, 28, squat 182: exactly the middle',182,'squat','m',75,28,4,223,50],
  ['man 92 kg, 35, deadlift 290: past 284, share 90 + 5·6/15',290,'deadlift','m',92,35,5,null,92],
  ['man 55 kg, 22, deadlift 110: under 117',110,'deadlift','m',55,22,1,117,5],
  ['man 130 kg, 33, squat 217: 125→145 a quarter of the way, 25 % at 219',217,'squat','m',130,33,2,219,24],
  ['man 83 kg, 19, bench 104: the middle is 128·0.92 = 117.76, 25 % at 113·0.92 = 103.96',104,'bench','m',83,19,3,117.76,25],
  ['man 83 kg, 47.5, bench 121.6: 128·0.95',121.6,'bench','m',83,47.5,4,150.1,50],
  ['man 102 kg, 67.5, deadlift 157.5: 25 % at 225·0.7',157.5,'deadlift','m',102,67.5,3,186.75,25],
  ['woman 61 kg, 29, bench 45: 10 % line',45,'bench','f',61,29,2,52,10],
  ['woman 50 kg, 24, squat 97: the middle',97,'squat','f',50,24,4,127,50],
  ['woman 75 kg, 62.5, deadlift 100: 129·0.82 = 105.78 is next, 10 % at 113·0.77 = 87.01, share 10 + 15·12.99/18.77 = 20.38',100,'deadlift','f',75,62.5,2,105.78,20],
  ['woman 120 kg, 38 to the day 37, bench 111: past 110',111,'bench','f',120,37,5,null,90],
];
PEOPLE.forEach(p=>t(p[0],()=>{const r=A.srLevel(p[1],p[2],p[3],p[4],p[5]);is(r.i,p[6],'level');if(p[7]==null)is(r.next,null);else near(r.next,p[7],.01,'next');is(r.pct,p[8],'share')}));

const GRID=f=>['m','f'].forEach(sex=>['squat','bench','deadlift'].forEach(lift=>{for(let age=18;age<80;age+=3)for(let bw=40;bw<=160;bw+=4)f(lift,sex,bw,age)}));
t('the thresholds climb, for every sex, lift, body weight and age',()=>{let bad=0,one='';GRID((l,s,b,a)=>{const r=A.srLevel(1,l,s,b,a).at;for(let i=1;i<r.length;i++)if(r[i]<=r[i-1]){bad++;one=one||[l,s,b,a,r.map(x=>x.toFixed(1))].join(' ')}});must(!bad,bad+' out of order, first: '+one)});
t('a heavier lift never lowers the level or the share',()=>GRID((l,s,b,a)=>{let p=null;for(let kg=5;kg<360;kg+=5){const r=A.srLevel(kg,l,s,b,a);must(!p||(r.i>=p.i&&r.pct>=p.pct),[l,s,b,a,kg].join(' '));p=r}}));
t('the same lift at a lower body weight never lowers the level or the share',()=>['m','f'].forEach(s=>['squat','bench','deadlift'].forEach(l=>[20,45,66].forEach(a=>[40,80,130,200].forEach(kg=>{let p=null;for(let bw=160;bw>=40;bw--){const r=A.srLevel(kg,l,s,bw,a);must(!p||(r.i>=p.i&&r.pct>=p.pct),[l,s,a,kg,bw].join(' '));p=r}})))));

/* seven bench sessions every ten days, today the last; sets of one rep at `w`: Epley's 1 rep is w·(1 + 1/30) */
const ID='s_bench_press', curls=[...Array(30).keys()].map(i=>({id:'c'+i,date:day(-2-4*i),dur:1800,entries:[{exId:'s_barbell_curl',sets:[{w:30,reps:8,rir:'',done:true}]}]}));
const seed=(o)=>{o=o||{};const w=(o.kg||100)/1.1;
  A.ST.sessions=[0,1,2,3,4,5,6].map(i=>({id:'s'+i,date:day(i*10-60-(o.ago||0)),dur:3600,entries:[{exId:o.id||ID,sets:[0,1].map(()=>({w:o.w!=null?o.w:w+(o.up||0)*i,reps:o.reps||3,rir:'',done:true}))}]})).concat(curls).sort((a,b)=>a.date<b.date?-1:1);
  A.ST.mesos=[];A.injuriesEdit().length=0;A.ST.profile.injBack={};A.ST.profile.limb=[];
  A.ST.profile.sex=o.sex===undefined?'m':o.sex;A.ST.profile.born=o.born===undefined?1996:o.born;A.ST.profile.bday=null;
  A.ST.profile.bw=o.bw||[{date:T,kg:80},{date:day(-60),kg:80}];A.save();return A.sfLift(o.id||ID,T)};
t('80 kg and a bench of 100: 1.25 times the weight, the same 100 the head of the screen shows',()=>{const r=seed(), s=A.srOf(r,T);near(r.now,100,1e-6);is(s.kg,r.now);near(s.x,1.25,1e-9);is([s.i,s.pct,s.why||'',s.push],[2,12,'',true])});
t('a cut: the bar stands, the body goes from 88 to 80 kg, and it is said so',()=>{const r=seed({bw:[{date:T,kg:80},{date:day(-30),kg:84},{date:day(-60),kg:88}]}), s=A.srOf(r,T), m=A.srMoved(r,s);is(r.state,'flat');is(m.kind,'lighter');near(m.a.x,100/88,1e-6);near(m.b.x,1.25,1e-9);is(A.srPts(r).length,7)});
t('a gain: the bar rose with the body, the ratio did not',()=>{const r=seed({kg:100,up:1.2,bw:[{date:T,kg:88},{date:day(-60),kg:80}]}), s=A.srOf(r,T), m=A.srMoved(r,s);is(r.state,'up');is(m.kind,'heavier')});
t('no weigh-in, no sex, no birth date, under 18: the reason instead of a level',()=>{
  is(A.srOf(seed({bw:[]}),T).why,'bw');
  const a=A.srOf(seed({sex:''}),T);is([a.why,a.i],['sex',undefined]);near(a.x,1.25,1e-9);
  is(A.srOf(seed({born:null}),T).why,'age');const m=A.srOf(seed({born:2009}),T);is([m.why,m.pct],['minor',undefined]);near(m.x,1.25,1e-9)});
t('an overhead press has no fair table: the ratio, no level',()=>{const s=A.srOf(seed({id:'s_overhead_press',kg:60}),T);is([s.why,s.i],['none',undefined]);near(s.x,.75,1e-9)});
t('a weighted pull-up counts the body too: 20 kg on the belt at 80 kg',()=>{const s=A.srOf(seed({id:'s_weighted_pull_up',w:20}),T);near(s.load,110,1e-6);near(s.x,1.375,1e-9);is(s.why,'none')});
t('a machine: no ratio and no level, own progress only',()=>{const r=seed({id:'s_leg_press',kg:200}), s=A.srOf(r,T);is([s.why,s.x,A.srPts(r).length],['machine',undefined,0])});
t('an assisted pull-up has no ratio',()=>is(A.srOf(seed({id:'s_assisted_pull_up',w:20}),T),null));
t('a lift from three months ago keeps its date and gets no level',()=>{const s=A.srOf(seed({ago:90}),T);is([s.why,s.old,s.on],['late',true,day(-90)])});
t('a weigh-in of two months ago is said to be old, and the ratio is not held against it over time',()=>{const r=seed({bw:[{date:day(-60),kg:80}]}), s=A.srOf(r,T);is([s.bwStale,s.bwOn],[true,day(-60)]);is(A.srMoved(r,s),null)});
t('a marked chest: no next level is named',()=>{seed();A.injuriesEdit().push({area:'chestA',how:'tear',since:T});A.save();const r=A.sfLift(ID,T), s=A.srOf(r,T);is(r.state,'hurt');is([s.i,s.push],[2,false]);A.injuriesEdit().length=0;A.save();is(A.srOf(A.sfLift(ID,T),T).push,true)});
t('reading writes nothing',()=>{const r=seed(), b=JSON.stringify(A.ST);A.srOf(r,T);A.srPts(r);A.srMoved(r,A.srOf(r,T));is(JSON.stringify(A.ST)===b,true)});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
