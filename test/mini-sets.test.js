/* OVERHUMAN — mini-sets: myo-reps and drop sets kept on the set they finish
   (Ivan, 21 Dec: «Так і робимо» — chips under the main set, «+ міні-сет» in
   one tap, the type from the programme)

   How they count (domain/stimulus.js, @source S153) and how one is taken
   (domain/session.js, @source S154). Every expected value is worked out by
   hand from the rule written beside it, or by the independent formula in
   this file (`byHand`), never read off what the code returns:
     stimulating reps of a set   min(reps, max(0, 5 − RIR)), unrated without RIR (S08)
     of each mini-set            min(reps, max(0, 5 − the set's RIR)), RIR 0 when none was logged
     volume of a set             1 + min(1, 0.5 × mini-sets with reps)
     myo target                  round(reps / 3), kept to 2..5
     drop weight                 the weight before × 0.7, to 2.5 kg (1 kg under 20)

     node test/mini-sets.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-videos.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/session-volume.js','domain/validate.js','domain/records.js','domain/training.js','domain/week-flow.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/swap.js',
  'domain/program-format.js','data/strings/mus.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}

const A=boot();
const id=n=>{const e=A.CAT.find(e=>e.name===n);if(!e)throw new Error('no '+n+' in the catalogue');return e.id};
const BENCH=id('Bench Press'), FLY=id('Cable Fly');
const S=(w,reps,rir,mini,mk)=>Object.assign({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0},mini?{mini:mini.map(r=>Array.isArray(r)?{w:r[0],reps:r[1]}:{w,reps:r}),mk:mk||'myo'}:{});
const sess=(date,entries)=>({id:'s'+date,date,entries});

/* ---------- stimulating reps ---------- */
t('the example: 90 × 10 at RIR 0, then mini-sets of 4, 4 and 3 make 16 stimulating reps',()=>{
  /* 5 for the set (min(10, 5 − 0)) + 4 + 4 + 3 */
  is(A.stimOf([S(90,10,0,[4,4,3])]),{stim:16,rated:1,unrated:0});
});
t('a mini-set counts at most five reps, fewer when the set had reps left',()=>{
  /* RIR 2: the set gives min(12, 3) = 3; mini-sets give min(6, 3) + min(2, 3) = 3 + 2 */
  is(A.stimOf([S(60,12,2,[6,2])]).stim,8);
  /* RIR 0: min(8,5) + min(7,5) = 5 + 5 */
  is(A.stimOf([S(60,8,0,[7])]).stim,10);
});
t('a set without RIR stays unrated, its mini-sets still count every rep up to five',()=>{
  is(A.stimOf([S(80,10,null,[4,3])]),{stim:7,rated:0,unrated:1});
});
t('a mini-set with no reps yet counts nothing, and a set without mini-sets counts as before',()=>{
  is(A.stimOf([S(80,10,0,[''])]).stim,5);
  is(A.stimOf([S(80,10,1)]).stim,4);
});
t('a warm-up or an unticked set gives its mini-sets nothing',()=>{
  const w=S(40,10,0,[5]); w.warm=true;
  const o=S(40,10,0,[5]); o.done=false;
  is(A.stimOf([w,o]).stim,0);
});

/* ---------- weekly volume ---------- */
t('one set with three mini-sets counts 2 sets for its muscle, not 4',()=>{
  A.ST.sessions=[sess('2026-12-14',[{exId:BENCH,sets:[S(90,10,1),S(90,10,0,[4,4,3])]}])];
  const ex=A.exById(BENCH), v=A.volumeOf(A.ST.sessions);
  /* 1 + (1 + min(1, 1.5)) = 3 direct sets */
  ex.pri.forEach(k=>is(v.dir[k],3,k));
  /* assisting muscles: half of each, 1.5 */
  (ex.sec||[]).filter(k=>ex.pri.indexOf(k)<0).forEach(k=>is(v.ind[k],1.5,k));
});
t('one mini-set adds half a set',()=>{
  A.ST.sessions=[sess('2026-12-14',[{exId:FLY,sets:[S(20,12,0,[4])]}])];
  const v=A.volumeOf(A.ST.sessions);
  A.exById(FLY).pri.forEach(k=>is(v.dir[k],1.5,k));
});
t('the workout\'s own count of sets per muscle takes the mini-sets the same way',()=>{
  const d={entries:[{exId:FLY,sets:[S(20,12,0,[4,4]),{w:20,reps:'',rir:'',done:false,warm:false}]}]};
  const r=A.sessPlanVolume(d);
  /* planned: 2 sets + 1 (two mini-sets at 0.5) = 3; done: 1 + 1 = 2 */
  A.exById(FLY).pri.forEach(k=>{is(r[k].plan,3,k+' plan');is(r[k].done,2,k+' done')});
});

/* ---------- property: random sets against the formula written here ---------- */
function byHand(sets){
  let stim=0,vol=0;
  sets.forEach(s=>{
    if(!(s.done&&!s.warm&&s.reps>0))return;
    const r=s.fail?0:(typeof s.rir==='number'?s.rir:null);
    if(r!=null)stim+=Math.max(0,Math.min(s.reps,5-r));
    const ms=(s.mini||[]).filter(m=>m.reps>0);
    ms.forEach(m=>{stim+=Math.max(0,Math.min(m.reps,5-(r==null?0:r)))});
    vol+=1+Math.min(1,ms.length*0.5);
  });
  return{stim,vol};
}
t('300 random sessions: stimulating reps and volume agree with the formula worked out by hand',()=>{
  let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n};
  for(let i=0;i<300;i++){
    const sets=[];const k=1+rnd(5);
    for(let j=0;j<k;j++){
      const rir=rnd(6)===0?null:rnd(5), mini=[];const m=rnd(5);
      for(let q=0;q<m;q++)mini.push(rnd(4)===0?'':1+rnd(8));
      const s=S(20+rnd(100),1+rnd(15),rir,m?mini:null); if(rnd(10)===0)s.warm=true; if(rnd(12)===0)s.done=false;
      sets.push(s);
    }
    const want=byHand(sets);
    is(A.stimOf(sets).stim,want.stim,'stim #'+i);
    A.ST.sessions=[sess('2026-12-14',[{exId:BENCH,sets}])];
    const got=A.volumeOf(A.ST.sessions).dir[A.exById(BENCH).pri[0]]||0;
    is(got,want.vol,'volume #'+i);
  }
});

/* ---------- kept out of comparisons ---------- */
t('a mini-set never becomes a top set or a pairing row: topSet and the set list are the same with or without',()=>{
  const a={exId:BENCH,sets:[S(90,10,0)]}, b={exId:BENCH,sets:[S(90,10,0,[[90,12],[90,11]])]};
  const pick=x=>x&&[x.w,x.reps,x.e1rm];
  is(pick(A.topSet(b,'2026-12-14')),pick(A.topSet(a,'2026-12-14')));
  is(pick(A.topSet(b,'2026-12-14')),[90,10,120],'90 × (1 + 10/30) = 120 — the 12-rep mini-set would read 126');
  is(A.workSets(b).length,1);
});

/* ---------- how one is taken (S154) ---------- */
t('myo target: a third of the activation set\'s reps, 2 to 5',()=>{
  is([12,15,9,6,3,30].map(r=>A.myoTarget({reps:r})),[4,5,3,2,2,5]);
});
t('enough: the latest myo mini-set came up short of the target — 3 after a 12-rep set',()=>{
  is(A.myoEnough(S(90,12,0,[5,4,4])),false);
  is(A.myoEnough(S(90,12,0,[5,4,4,3])),true);
  is(A.myoEnough(S(90,12,0,[5,4,4,3],'drop')),false,'a drop set has no target');
});
t('a drop set takes 30 % off the weight before it, to the step the gym has',()=>{
  /* 90 × 0.7 = 63 -> 62.5; 40 × 0.7 = 28 -> 27.5; 15 × 0.7 = 10.5 -> 11 (1 kg under 20) */
  is([90,40,15].map(A.miniDropW),[62.5,27.5,11]);
});
t('+ mini-set: myo-reps keep the weight, a drop set steps down from the last drop',()=>{
  const en={exId:BENCH,sets:[S(90,12,0)]}, s=en.sets[0];
  A.miniAdd(en,s); is(s.mini,[{w:90,reps:''}]); is(s.mk,'myo');
  const dn={exId:BENCH,mini:'drop',sets:[S(90,12,0)]}, d=dn.sets[0];
  A.miniAdd(dn,d); A.miniAdd(dn,d);
  /* 90 -> 62.5 -> 62.5 × 0.7 = 43.75 -> 45 (2.5 kg steps) */
  is(d.mini.map(m=>m.w),[62.5,45]); is(d.mk,'drop');
});
t('the type comes from the programme: a written "drop set" reaches the slot, the slot the logger',()=>{
  /* the written programme's column, as the parser reads it (domain/program-format.js) */
  const T=A.PROGF.tech('Mechanical drop set').v;
  is([T.kind,T.scope],['dropmech','last']);
  const sl=A.newMeso({name:'x',weeks:4,days:[{name:'D1',slots:[{exId:BENCH,sets:3,tech:T},{exId:FLY,sets:3}]}]}).days[0].slots;
  is(sl[0].tech,{kind:'dropmech',scope:'last'});
  is(A.miniKindOf(sl[0]),'drop');
  is(A.miniKindOf(sl[1]),null);
  is(A.miniKindOf({tech:{kind:'restpause'}}),'myo');
  is(A.miniKind({mini:'drop'},{}),'drop');
  is(A.miniKind({},{}),'myo','a plan that names none gets myo-reps');
  is(A.miniKind({mini:'drop'},{mk:'myo'}),'myo','a set keeps the type it was taken with');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
