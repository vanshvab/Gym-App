/* OVERHUMAN — a deload brought from another app is not lost strength

   Ivan, 23 Dec: «Розвантажувальні тижні з імпорту: не враховувати у висновках про втрату сили й застій. В історії й на
   графіках вони лишаються.» A block here knows its deload; a Hevy history does not, and its light week read as a loss.

   The files are Hevy's own export columns, three movements on Monday, Wednesday and Friday, 3 sets of 8, from 2 March
   2026 (a Monday). Worked out by hand: 100, 140 and 80 kg in a normal week, 80 % of that in the light one. Epley's
   one rep max moves with the weight, so the light week is 20 % lower. Six sessions are compared, three against three:
     - two normal weeks and the light one: −20 %, "down", if the light week counts; three normal weeks and the light one
       left out: "flat";
     - a normal week, the light one, a normal one: +25 % (100/80), "up", if it counts; left out: "flat";
     - light and never back is a loss: two normal weeks, then two at 80 %: "down", −20 %, on the first of them.
     - one lift lighter while the other two hold is that lift's own: "down".

     node test/import-deload.test.js                                                            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const NOW=new Date('2026-03-31T12:00:00').getTime(), RD=Date;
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
function ok(c,m){if(!c)throw new Error(m||'not true')}
const IDS=['Bench Press (Barbell)','Squat (Barbell)','Bent Over Row (Barbell)'], KG=[100,140,80], MON=['Jan','Feb','Mar','Apr'];
/* weeks: [{k: share of the normal load, or one per movement; name}] from 2 March 2026 */
function csv(weeks){
  const out=['"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"'];
  weeks.forEach((w,wi)=>[0,2,4].forEach(d=>{
    const dt=new Date(2026,2,2+wi*7+d), day=dt.getDate()+' '+MON[dt.getMonth()]+' 2026';
    IDS.forEach((n,i)=>{for(let s=0;s<3;s++)out.push(['"'+(w.name||'Full Body')+'"','"'+day+', 18:00"','"'+day+', 19:00"','""','"'+n+'"','','""',s,'"normal"',KG[i]*(Array.isArray(w.k)?w.k[i]:w.k),8,'','',''].join(','))});
  }));
  return out.join('\n')+'\n';
}
let BENCH='';
function load(weeks){A.ST.sessions.length=0;A.ST.gone={};A.hevyImport(csv(weeks));
  ok(A.ST.sessions.length===weeks.length*3,'imported '+A.ST.sessions.length);BENCH=A.ST.sessions[0].entries[0].exId}
const verdict=asOf=>{const r=A.liftTrend(BENCH,asOf);return r?r.state+' '+Math.round(r.d):null};
const is=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b));
const N={k:1}, L={k:0.8};

t('a light week called a deload is not "strength is dropping"',()=>{
  ['Deload Week - Full Body','W3 / DE-LOAD','Розвантаження'].forEach(name=>{load([N,N,{k:0.8,name}]);is(verdict('2026-03-22'),'flat 0',name)});
});
t('the same week with no word about it waits until the weights are seen again, then is known by its numbers',()=>{
  load([N,N,L]);is(verdict('2026-03-22'),'flat 0','while it is the last week');
  load([N,L,N]);is(verdict('2026-03-22'),'flat 0','with the normal week after it: not a gain either');
});
t('light and never back is a loss',()=>{load([N,N,L,L]);is(verdict('2026-03-22'),'down -20');
  const o=A.impDeloads();is(A.ST.sessions.filter(s=>o[s.id]).length,0,'neither week is taken for a deload')});
t('one lift lighter while the others hold is that lift\'s own drop',()=>{load([N,N,{k:[0.8,1,1]}]);is(verdict('2026-03-22'),'down -20')});
t('"After deload" is an ordinary workout',()=>{load([N,N,{k:[0.8,1,1],name:'After deload'}]);is(verdict('2026-03-22'),'down -20')});
t('the deload signal does not count it, and stays silent for the days after it',()=>{
  load([N,N,{k:0.8,name:'Deload'}]);
  const by=A.dlsExposures('2026-03-22');Object.keys(by).forEach(k=>by[k].list.forEach(x=>ok(x.s.date<'2026-03-16','read '+x.s.date)));
  is([A.dlsQuiet('2026-03-22'),A.dlsQuiet('2026-04-04')],[true,false],'14 days after 20 March');
});
t('history and charts keep it: nine workouts, their weights, their volume',()=>{
  load([N,N,{k:0.8,name:'Deload'}]);
  is(A.ST.sessions.length,9);is(A.exTrend(BENCH).map(x=>x.w),[100,100,100,100,100,100,80,80,80],'chart');
  is(A.exLifetime(BENCH).vol,(6*100+3*80)*24,'volume');
});
t('the owner\'s real history, which has no deload week in it, reads as before',()=>{
  A.ST.sessions.length=0;A.ST.gone={};A.hevyImport(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8'));
  const o=A.impDeloads();is(A.ST.sessions.filter(s=>o[s.id]).map(s=>s.date),[]);
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
