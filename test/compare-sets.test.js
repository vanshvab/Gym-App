/* OVERHUMAN — what the comparison of two periods shows: the person's sets (domain/compare-sets.js), and that one set is
   one answer when two devices meet.

   The world is small: gym, runs, pulse and food on enough days of two autumns. What must stand on the screen is worked
   out from the switches by hand.

     node test/compare-sets.test.js                                                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js');
const FILES=[...fs.readFileSync(path.join(JS,'..','index.html'),'utf8').matchAll(/<script src="js\/((?:core|domain|data\/strings)\/[^"]+|data\/(?:i18n|ex-images|foods[\w-]*|sync)\.js)"/g)].map(m=>m[1]);
const NOW='2026-12-07T12:00:00Z';
class D extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return new Date(NOW).getTime()}}
function boot(){
  const mem={}, ctx={console,Math,Date:D,JSON,Object,Array,String,Number,Set,Map,WeakMap,WeakSet,Promise,RegExp,Intl,isNaN,isFinite,Error,parseFloat,parseInt,setTimeout:()=>0,clearTimeout(){},TextEncoder,TextDecoder,URL,
    render(){},renderBg(){},toast(){},navigator:{languages:['en-GB']},localStorage:{getItem:k=>k in mem?mem[k]:null,setItem(k,v){mem[k]=String(v)},removeItem(k){delete mem[k]}},document:{addEventListener(){},querySelector:()=>null,visibilityState:'visible'}};
  ctx.window=ctx;ctx.addEventListener=()=>{};vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
  const names=[...new Set([...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
  vm.runInContext(src+'\n;globalThis.__api={'+names.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const add=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
function world(){
  const A=boot(), ST=A.ST;ST.sessions=[];ST.activities=[];ST.daily={};ST.food.log=[];ST.profile.bw=[];
  for(const y of [2025,2026])for(let i=0;i<91;i++){
    const d=add(y+'-09-01',i);
    if(i%14===1)ST.sessions.push({id:'s'+d,date:d,durationMin:60,entries:['s_bench_press','s_back_squat'].map(exId=>({exId,sets:[1,2,3].map(()=>({w:y===2026?100:90,reps:5,done:true}))}))});
    if(i%14===3)ST.activities.push({id:'r'+d,type:'run',date:d,dist:10,dur:60});
    ST.daily[d]={rhr:y===2026?50:60};
    ST.food.log.push({id:'f'+d,date:d,t:720,name:'x',g:100,per:{kcal:2000,p:150,c:200,f:60},nut:{},meal:'x'});
  }
  A.save();return A;
}
const W=world(), P=W.duoPair('s:2026-09','s:2025-09');
const shown=(A,s)=>A.duoShown(P,s).areas.map(x=>x.k+': '+x.rows.map(r=>r.k).join(' '));

t('three sets stand there from the start, and reading them writes nothing',()=>{
  const was=JSON.stringify(W.ST);is(W.duoSets().map(s=>s.id),['all','gym','end']);W.duoShown(P,W.duoSetNow());is(JSON.stringify(W.ST),was);
});
t('Everything, Strength and Endurance show their own areas',()=>{
  is(shown(W,W.duoSet('all')),['gym: lift lift sets','run: dist pace far','body: rhr','food: kcal prot']);
  is(shown(W,W.duoSet('gym')),['gym: lift lift sets','body: rhr']);is(shown(W,W.duoSet('end')),['run: dist pace far','body: rhr']);
});
t('the totals are of the training the set shows: 7 + 7 workouts, 7 in Strength, none where only the body is shown',()=>{
  const n=s=>(W.duoShown(P,s).tot.find(r=>r.k==='work')||{}).a;is([n(W.duoSet('all')),n(W.duoSet('gym')),n(W.duoSet('end'))],[14,7,7]);
  let s=W.duoSet('gym');s=W.duoFlip(s,'gym',false);is(W.duoShown(P,s).tot,[]);
});
t('a figure off, one beside the usual on, another order, two lifts by hand with one off',()=>{
  let s=W.duoSet('all');s=W.duoFlip(s,'run.far',false);s=W.duoFlip(s,'ltop',true);s=W.duoFlip(s,'food',false);
  s=W.duoFlip(Object.assign({},s,{o:['body','run','gym','bike','other','food'],l:['s_back_squat','s_bench_press']}),'lift:s_bench_press',false);
  is(shown(W,s),['body: rhr','run: dist pace','gym: lift ltop sets']);is(W.duoShown(P,s).areas[2].rows[0].id,'s_back_squat');
  is(shown(W,W.duoFlip(s,'food',true)).length,4,'on again');
});
t('a lift chosen by hand and not done often enough is told with its counts, and only it',()=>{
  const s=Object.assign(W.duoSet('all'),{l:['s_bench_press','s_deadlift']});is(W.duoShown(P,s).miss.filter(m=>m.x==='lift'),[{x:'lift',id:'s_deadlift',why:'work',a:0,b:0,need:3}]);is(shown(W,s)[0],'gym: lift sets');
});
t('a set is kept, named, renamed and deleted; a ready-made one comes back as it was; no more than eight lifts',()=>{
  const A=world(), id=A.duoSetAdd('Mine',A.duoSet('gym'));is(A.duoSets().map(s=>s.n||s.id),['all','gym','end','Mine']);is(shown(A,A.duoSet(id)),shown(A,A.duoSet('gym')));
  A.duoSetPut(id,Object.assign(A.duoSet(id),{n:'Other',l:Array.from({length:12},(_,i)=>'x'+i)}));is([A.duoSet(id).n,A.duoSet(id).l.length],['Other',8]);
  A.duoSetDrop(id);is([A.duoSet(id),A.ST.settings.duo[id]],[null,false]);is(A.duoSets().length,3);
  A.duoSetPut('all',A.duoFlip(A.duoSet('all'),'gym',false));is(A.duoSetTouched('all'),true);A.duoSetDrop('all');is([A.duoSetTouched('all'),A.duoSet('all').x],[false,[]]);
});
t('nonsense in the state is read as a set as it came, and an area added later stands at the end',()=>{
  const A=world();A.ST.settings.duo={all:'{broken',gym:'{"o":["body","zebra","body"],"x":7}',u1:'null',u2:5};
  is(A.duoSets().map(s=>s.id),['all','gym','end']);is(A.duoSet('gym').o,['body','gym','run','bike','other','food']);is(A.duoSet('all').x,[]);
});
t('two devices: the set changed later is taken whole, and a set deleted there does not come back from here',()=>{
  const A=world(), S=JSON.parse(JSON.stringify(A.syncFlat({settings:{duo:{all:'x',u1:false}}})));
  is([S['settings.duo.all'],S['settings.duo.u1']],['x',false],'the sync does not carry the sets');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
