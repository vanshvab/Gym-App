/* OVERHUMAN — an empty workout shows no target nobody set

   What Ivan saw (15 Dec, screenshot): an empty workout, no plan behind it.
   «Віджимання від підлоги» carried a gold bar «Ціль: 5–10 повт.» while he
   logged 15 reps, and «Підтягування в гравітроні» the same. He wrote: «Звідки
   взялась ціль? Чому її не можна змінити? Це empty workout».

   The cause: addEntry gave every movement added by hand the catalogue's
   default range (repRange: a bodyweight compound is 5–10) as its target, and
   the logger drew it as if somebody had set it.

   Expected, by hand:
     · in an empty workout, a push-up and an assisted pull-up added by hand
       draw no target bar (.extarget) — in Ukrainian and in English;
     · a movement added by hand to a PLAN's day keeps the bar it had
       (Ціль: 5–10 повт. for a push-up: repRange of a bodyweight compound);
     · nothing that decides moves. For the same inputs, the old stored target
       {lo:5,hi:10} and the new one ({lo:null,hi:null,free:true}) give the
       same verdict on every set below, the same load suggested on a swap,
       and the same range to the swap list (entryRange = [5,10] for a push-up,
       [8,12] for a machine compound, [10,20] for an isolation).

     node test/empty-workout-target.test.js                               */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot,must}=require('./probe.js');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/draft.js','domain/recovery.js','domain/stations.js','domain/swap.js','data/strings/train.js'];

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

function vmBoot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:['uk-UA']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}

/* ---------- nothing that decides moves ---------- */
(function(){
  const A=vmBoot();
  const PUSH='s_push_up', GRAV='s_assisted_pull_up', MROW='s_seated_machine_row', CURL='s_cable_curl';
  is([PUSH,GRAV,MROW,CURL].map(id=>!!A.exById(id)),[true,true,true,true],'the movements of the cases are in the catalogue');
  const S=(w,reps)=>({w,reps,rir:'',done:true,warm:false,fail:false});
  const OLD=id=>{const r=A.repRange(A.exById(id));return{w:null,reps:null,rir:null,lo:r[0],hi:r[1]}};
  const NEW=()=>({w:null,reps:null,rir:null,lo:null,hi:null,free:true});
  is([PUSH,MROW,CURL].map(id=>A.entryRange({exId:id,tgt:NEW()})),[[5,10],[8,12],[10,20]],'entryRange reads the catalogue range for a movement nobody set a target for');
  is(A.entryRange({exId:PUSH,tgt:{lo:6,hi:8}}),[6,8],'and the plan\'s own range where there is one');
  /* thin history (nothing logged): the reps check reads the range. 15, 21, 25 and 60 reps of push-ups. */
  const cases=[[PUSH,[S(0,15),S(0,21),S(0,25),S(0,60)]],[GRAV,[S(27.3,15),S(27.3,26),S(12,27)]],[CURL,[S(20,12),S(20,45)]]];
  cases.forEach(function(c){
    const verdicts=tg=>{
      const d={id:'e1',date:'2026-12-15',started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:{},rest:null,fin:{},
        entries:[{exId:c[0],src:null,note:'',rest:120,ss:null,rec:false,tgt:tg,sets:c[1].map(s=>Object.assign({},s))}]};
      A.ST.draft=d;
      return c[1].map((s,i)=>{const v=A.draftVerdict(d,0,i);return v?v.flags.map(f=>f.code+':'+f.msg):null});
    };
    is(verdicts(NEW()),verdicts(OLD(c[0])),c[0]+': the same verdict on every set, before and after');
  });
  /* a swap: the load suggested for the new movement, from the same range */
  /* the new movement's own history, so there is something to suggest: weighted pull-ups, 3 sessions */
  A.ST.sessions=['2026-11-20','2026-11-27','2026-12-04'].map((dt,i)=>({id:'h'+i,date:dt,entries:[{exId:'s_weighted_pull_up',sets:[S(10+2.5*i,8),S(10+2.5*i,7)]}]}));
  const swapOf=tg=>{
    const d={id:'e2',date:'2026-12-15',started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:{},rest:null,fin:{},
      entries:[{exId:GRAV,src:null,note:'',rest:120,ss:null,rec:false,tgt:tg,sets:[S('',''),S('','')].map(s=>Object.assign(s,{done:false}))}]};
    A.ST.draft=d; A.draftSwap(d,0,'s_weighted_pull_up');
    const t=d.entries[0].tgt; return{w:t.w,reps:t.reps,rir:t.rir,hint:d.entries[0].hint};
  };
  is(swapOf(NEW()),swapOf(OLD(GRAV)),'a swap suggests the same load, reps and reserve');
})();

/* ---------- what he saw ---------- */
(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter'});
    if(!a){console.log('SKIP: playwright is not installed here');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)}
    await a.screen("NAV=[];ST.draft=null;beginEmpty();addEntry('s_push_up');addEntry('s_assisted_pull_up');NAV=[{screen:'log',params:{}}];render()",'#sw_1_0');
    must(await a.value("ST.draft.mesoId===null&&ST.draft.entries.length===2"),'the empty workout with two movements was not built');
    is(await a.value("document.querySelectorAll('.extarget').length"),0,lang+': an empty workout shows no target nobody set');
    await a.screen("NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));addEntry('s_push_up');NAV=[{screen:'log',params:{}}];render()",'.exhead');
    const k=await a.value("ST.draft.entries.length-1");
    is(await a.value("(function(){const h=document.querySelector('.exhead[data-ei=\""+k+"\"]');const s=h&&h.closest('section');const x=s&&s.querySelector('.extarget');return x?x.textContent.trim():null})()"),
      lang==='uk'?'Ціль: 5–10 повт.':'Target: 5–10 reps',lang+': a movement added to a plan\'s day keeps the bar it had');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
