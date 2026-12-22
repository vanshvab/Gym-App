/* OVERHUMAN — one answer about a muscle held on purpose, everywhere (domain/meso.js holdSets)

   With priority muscles chosen (plan-prio.js) the rest of the week is taken down to maintenance. Before 22 Dec the
   coach, the weekly report, the AI and the charts did not know it and told the lifter to add sets to those muscles.
   The library's Full Body on three days with chest chosen, added up by hand from programs.js (S21): chest 14, back 6,
   side delts 6, biceps 8, triceps 4, quads 6, hamstrings 4, calves 4. RP's table (S21): back MV 6, MEV 10;
   the floor is the smaller of the two.

   The accepted starting volume (learn-obs.js) comes before the textbook: the library starts chest at 8 on its ordinary
   week and at 14 when it is the focus, 6 more. An accepted 10 is 2 over 8, so the focus is 16; back's ordinary 12 on
   four days, accepted at 10, is 2 under, so its focus 16 is 14.

     node test/prio-one-truth.test.js                                        */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const html=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
const FILES=[...html.matchAll(/src="js\/([^"]+)"/g)].map(m=>m[1])
  .filter(f=>/^(core|domain)\//.test(f)||/^data\/strings\//.test(f)||f==='data/foods.js'||f==='ui/volchart.js');
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Set,Map,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},render(){},renderBg(){},toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  const A=ctx.__api;A.normalizeFood();A.ST.profile.goal='bulk';A.ST.settings=Object.assign(A.ST.settings||{},{lang:'en'});
  A.ST.learn={on:true,dec:{}};return A;
}
let pass=0,fail=0;
const T=[];const t=(n,f)=>T.push([n,f]);
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
/* week-1 direct sets, counted here */
const cnt=(A,m,w)=>{const o={};m.days.forEach(d=>d.slots.forEach(s=>A.exById(s.exId).pri.forEach(k=>{o[k]=(o[k]||0)+s.ws[(w||1)-1]})));return o};
const start=(A,id,v)=>{const d=A.programDays(id,null),r=v.length?A.planPrio(d,v,null):{days:d};
  return A.startPlan(Object.assign({name:'P',days:r.days,tpl:id},v.length?{prio:{v,at:5,was:r.was}}:{})).meso};
/* The week logged as planned; `cut` movements of the muscle left out. */
function log(A,m,skip){
  const w=A.weeklyWindow(new Date()), from=w.from;m.start=from;
  m.days.forEach((d,di)=>A.ST.sessions.unshift({id:'s'+di,date:from,mesoId:m.id,week:1,dayIdx:di,fb:{},
    entries:d.slots.filter(s=>!(skip&&di>0&&A.exById(s.exId).pri.indexOf(skip)>=0)).map(s=>({exId:s.exId,
      sets:Array.from({length:s.ws[0]},()=>({w:50,reps:10,rir:2,done:true,warm:false}))}))}));
  return A.weeklyFacts(from);
}
const learn=(A,k,v)=>{A.ST.learn.dec['start:'+k+':gain']={choice:'accept',v,n:3,from:0,at:9}};
let W;

t('the weekly report told the lifter to add sets to muscles held on purpose: held at 6 and 4, they are as planned',()=>{
  const A=boot(),m=start(A,'fb3',['chest']);
  is(cnt(A,m),{quads:6,chest:14,back:6,hams:4,sdelt:6,biceps:8,triceps:4,calves:4},'the plan');
  const f=log(A,m), row=k=>f.volume.find(x=>x.m===k);
  const floor=k=>Math.min(A.MUS[k].mv,A.MUS[k].mev);
  is(row('chest').hold,undefined,'the chosen muscle carries no hold');
  ['back','sdelt','biceps','triceps','quads','hams','calves'].forEach(k=>is(row(k).hold,floor(k),k));
  const ups=[].concat.apply([],A.weeklyDecisions(f).filter(d=>d.kind==='setsUp').map(d=>d.items.map(x=>x.m)));
  ups.forEach(k=>ok(row(k).v<floor(k),k+' is offered more sets at '+row(k).v+' with a floor of '+floor(k)));
  const bad=A.weeklySummary(f,[]).bad.find(x=>x.k==='weekly.underMev');
  (bad?bad.mus:[]).forEach(k=>ok(row(k).v<floor(k),k+' reported as too little'));
  ok(f.volume.some(x=>x.hold!=null&&x.v<x.mev&&x.v>=x.hold),'ASSUMPTION BROKEN: no held muscle stands between its floor and MEV');
});
t('the same week with no choice still says which muscles are short, so the silence is the choice and nothing else',()=>{
  const A=boot(),m=start(A,'fb3',['chest']);m.prio=Object.assign({},m.prio,{v:[]});
  const f=log(A,m);ok(f.volume.every(x=>!('hold' in x)),'a hold with no choice');
  const short=f.volume.filter(x=>x.v<x.mev).map(x=>x.m).sort();
  ok(short.length>=3,'ASSUMPTION BROKEN: nothing is under MEV');
  is(A.weeklyDecisions(f).find(d=>d.kind==='setsUp').items.map(x=>x.m).sort(),short);
});
t('a held muscle that falls under its maintenance is spoken about again: the report and the coach',()=>{
  const A=boot(),m=start(A,'fb3',['chest']),f=log(A,m,'quads'),x=f.volume.find(x=>x.m==='quads');
  ok(x.v>0&&x.v<x.hold,'ASSUMPTION BROKEN: quads '+JSON.stringify(x));
  const it=A.weeklyDecisions(f).find(d=>d.kind==='setsUp').items.find(i=>i.m==='quads');
  is(it.n,Math.min(x.hold-x.v,2),'up to its maintenance, not to MEV');
});
t('the coach names a held muscle only when the plan is under its maintenance, and never as «not enough to grow»',()=>{
  const A=boot(),m=start(A,'fb3',['chest']);log(A,m);
  const all=()=>[].concat.apply([],A.coach().filter(x=>/^(undermev|slowmev|underhold)$/.test(x.code)).map(x=>(x.items||[]).map(i=>[x.code,i.k])));
  const held=['back','sdelt','biceps','triceps','quads','hams','calves'];
  all().forEach(([c,k])=>ok(held.indexOf(k)<0||c==='underhold',k+' in '+c));
  const B=boot(),n=start(B,'fb3',['chest']);
  n.days.forEach(d=>d.slots.forEach(s=>{if(B.exById(s.exId).pri[0]==='quads')s.ws=s.ws.map(()=>1)}));log(B,n);
  const h=B.coach().find(x=>x.code==='underhold');
  ok(h&&h.items.some(i=>i.k==='quads'&&i.of===Math.min(B.MUS.quads.mv,B.MUS.quads.mev)),'quads at one set a session is not mentioned');
  ok(B.EXPLAIN_RULES.underhold,'no explanation behind it');
});
t('the advice under the volume charts says it is held; clearing the choice brings «more sets» back',()=>{
  const A=boot(),m=start(A,'fb3',['chest']),n=Math.min(A.MUS.back.mv,A.MUS.back.mev);
  is(A.vcAdvice('back',n,0,0,m),A.t('prio.advHeld'));
  ok(A.vcAdvice('back',n-1,0,0,m)!==A.t('prio.advHeld'),'under maintenance it is not «enough»');
  m.prio.v=[];is(A.vcAdvice('back',n,0,0,m),A.vcAdvice('back',n,0,0));
});
t('the AI is told what is held and never to call it too little; without a choice its prompt is what it was',()=>{
  const A=boot(),m=start(A,'fb3',['chest']),f=log(A,m),b=JSON.parse(JSON.stringify(A.weeklyRequest(f,A.weeklyDecisions(f),'en')));
  const d=W.weeklyBody(b);ok(d,'the Worker refuses the app\'s own request');
  ok(/held at maintenance on purpose/.test(W.weeklyPrompt(d))&&/never suggest more sets for it/.test(W.weeklyPrompt(d)));
  const c=JSON.parse(JSON.stringify(b));c.facts.volume.forEach(x=>delete x.hold);
  ok(!/held at maintenance/.test(W.weeklyPrompt(W.weeklyBody(c))));
  ['8',-1,null,1e4].forEach(v=>{const x=JSON.parse(JSON.stringify(b));x.facts.volume[0].hold=v;is(W.weeklyBody(x),null,'hold '+v)});
});
t('three lifters: nothing learned 14; chest accepted at 10 instead of 8 → aims at 16; back at 10 instead of 12 → 14, not 16',()=>{
  const A=boot();is(cnt(A,start(A,'fb3',['chest'])).chest,14);
  const B=boot();learn(B,'chest',10);is(B.prioTarget('chest',3),16);
  /* the full body has three chest movements, five sets a slot at most (S211), and the one set left makes no new movement */
  is(B.programDays('fb3',null).reduce((a,d)=>a+d.slots.filter(s=>B.exById(s.exId).pri.indexOf('chest')>=0).length,0),3,'chest movements');
  is(cnt(B,start(B,'fb3',['chest'])).chest,15);
  const C0=boot();is(cnt(C0,start(C0,'ul4',['back'])).back,16);
  const C=boot();learn(C,'back',10);is(cnt(C,start(C,'ul4',['back'])).back,14);
});
t('a start accepted after the choice moves the next block of the same plan; one it already holds moves nothing',()=>{
  const A=boot(),m=start(A,'ul4',['back']),was=cnt(A,m).back;
  is(cnt(A,A.repeatMeso(m)).back,was,'nothing learned');
  learn(A,'back',10);const n=A.repeatMeso(m);is([was,cnt(A,n).back],[16,14]);
  is(cnt(A,n).chest,cnt(A,m).chest,'a muscle nothing was learned about');
});
t('a session gets longer only by what the plan\'s own minutes say',()=>{
  const A=boot(),d=A.programDays('fb3',null),x=JSON.parse(JSON.stringify(d));
  is(A.prioLonger(d,d),0);
  x[1].slots[0].sets+=4;x[0].slots[0].sets-=1;
  is(A.prioLonger(d,x),Math.round(4*A.timeSetMin(x[1].slots[0])),'four sets more on day two');
});
import('file://'+path.join(__dirname,'..','worker','ai-coach.js')).then(w=>{W=w;
  T.forEach(([n,f])=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
});
