/* Every push, in each language, carries no word of the other one.
   What Ivan saw: "Time to take" over "Креатин, Вітамін D3", and "Not ticked
   yet" over "Ашваганда" — titles in English, supplement names in Ukrainian,
   because the names were sent as the Ukrainian strings of the moment.
   Now the app sends every catalogue name in both languages and the server
   picks one when the push goes out. This test builds each kind of push the
   server sends from the REAL catalogue (domain/supplements.js SUPPS, the
   dictionary in data/i18n.js, the exercise names in domain/exercise-names.js)
   through the same functions the app and the worker use. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:(fail++,console.log('FAIL',m))};
const CYR=/[А-Яа-яІіЇїЄєҐґ]/;
/* Latin words allowed in Ukrainian text: brand and chemical names written
   the same way in both (ZMA, D3, B12, TUDCA, HMB, …), and units. */
const latinOk=w=>/^[A-Z0-9][A-Z0-9-]*$/.test(w)||/^(kg|mg|ml|g|mcg|IU)$/i.test(w);

(async()=>{
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,ST:{settings:{lang:'uk'}},
    localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}},document:undefined,window:undefined};
  vm.createContext(ctx);
  const files=['core/dates.js','core/store.js','core/drafts.js','core/lang.js',...fs.readdirSync(path.join(ROOT,'data/strings')).map(f=>'data/strings/'+f),'domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js','domain/supplements.js','data/i18n.js'];
  const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__x={SUPPS,bothLangs,EXN,exById,exNames,setL:l=>{ST.settings.lang=l}};',ctx);
  const X=ctx.__x;
  const P=await import('../worker/push.js'), T=P._test;

  /* The catalogue names as the app now sends them (screen-supps suppPushName). */
  const names=X.SUPPS.map(s=>X.bothLangs(s.n,'supp.name.'+s.id));
  names.forEach((nm,i)=>ok(!CYR.test(nm.en),'catalogue supplement has an English name: '+X.SUPPS[i].id+' → '+nm.en));

  const due=(list,again)=>list.map((n,i)=>({x:{id:'s'+i,name:n,show:true,time:'08:30'},again}));
  const own='Мій пептид';                   // a person's own supplement: kept as typed, in both
  const msgs=[
    ['supp, first', T.suppMsg(due(names.slice(0,3),false),'2026-12-06')],
    ['supp, again', T.suppMsg(due(names.slice(3,6),true),'2026-12-06')],
    ['supp, no names asked for', T.suppMsg(due(names.slice(0,3),false).map(d=>({...d,x:{...d.x,show:undefined}})),'2026-12-06')],
    ['measure', T.measureMsg(0)],['measure, again', T.measureMsg(2)],
    ['training day', T.planMsg('train',{date:'d',p:{day:'',week:3}})],
    ['deload starts', T.planMsg('train',{date:'d',p:{deload:true,first:true}})],
    ['deload', T.planMsg('train',{date:'d',p:{deload:true}})],
    ['water', T.planMsg('water',{date:'d'})],
    ['record test tomorrow', T.planMsg('train',{date:'d',p:{peak:{en:'Bench Press',uk:'Жим штанги лежачи'}}})],
    ['meal', T.planMsg('meal',{date:'d',p:{n:2,of:4}})],
    /* The exercise name as the logger now sends it: exNames() (🌐), for every
       catalogue movement that has a Ukrainian name — the first one is checked here,
       the whole catalogue in the loop below. */
    ['rest, catalogue exercise', T.restMsg(T.restPlan({end:Date.now()+60e3,ex:X.exNames(Object.keys(X.EXN).find(id=>X.exById(id))),next:{set:3,w:82.5,reps:8}},Date.now()))],
    ['rest, all done', T.restMsg(T.restPlan({end:Date.now()+60e3,ex:'',next:{all:true}},Date.now()))],
    ['rest, nothing known', T.restMsg(T.restPlan({end:Date.now()+60e3},Date.now()))],
    ['invite soon, host of many', T.inviteSoonMsgs({id:'i',host_id:'h',name:'Ivan'},[{user_id:'a',name:'A'},{user_id:'b',name:'B'}])[0].msg],
  ];
  for(const [name,m] of msgs){
    const en=T.localize(m,'en'), uk=T.localize(m,'uk');
    const enText=(en.title||'')+' '+(en.body||''), ukText=(uk.title||'')+' '+(uk.body||'');
    ok(!CYR.test(enText),name+' — English has no Cyrillic: '+enText);
    const bad=(ukText.match(/[A-Za-z][A-Za-z0-9-]*/g)||[]).filter(w=>!latinOk(w));
    ok(!bad.length,name+' — Ukrainian has no English words: '+ukText+' ['+bad.join(',')+']');
    ok(enText.trim()!==ukText.trim(),name+' — the two languages actually differ');
  }
  /* Every catalogue movement with a Ukrainian name reaches the rest push in
     the reader's language: no Cyrillic in English. */
  const exIds=Object.keys(X.EXN).filter(id=>X.exById(id));
  const badEx=exIds.filter(id=>CYR.test(T.localize(T.restMsg(T.restPlan({end:Date.now()+60e3,ex:X.exNames(id),next:{set:1}},Date.now())),'en').body));
  ok(exIds.length>100&&!badEx.length,'every catalogue exercise is English in an English rest push ('+exIds.length+' checked, bad: '+badEx.slice(0,5).join(',')+')');
  /* The person's own name stays as typed in both languages. */
  const mo=T.suppMsg(due([own],false),'d');
  ok(T.localize(mo,'en').body===own&&T.localize(mo,'uk').body===own,'an own supplement is shown as typed in both');
  /* A plan saved before the language changed: the server stored both names,
     so the language is picked when it goes out, not when it was saved. */
  const stored=T.nameIn({uk:'Креатин',en:'Creatine'},40);
  ok(T.localize(T.suppMsg(due([stored],false),'d'),'en').body==='Creatine','a name stored earlier is sent in the language of the moment');
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
