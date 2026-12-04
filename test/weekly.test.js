/* The week in review.

   The facts are counted on the real lifter fixture (three weeks of a real
   block, read by the engine the way logged sessions are), and each figure is
   counted again here straight from the sessions — not read off what
   weeklyFacts returns. The Worker half runs as the module that ships, on a
   stand-in D1 that keeps the two things the feature rests on: a primary key
   that refuses a second row, and INSERT OR IGNORE reporting how many rows it
   wrote. The end-to-end half goes through test/probe.js with a real reload.

     node test/weekly.test.js                                                */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/nutrition.js',
  'domain/activities.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/weekly.js','domain/recovery.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,render:()=>{},openLog:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},LOC:()=>'uk-UA'};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;\n'+fs.readFileSync(path.join(__dirname,'fixture-lifter.js'),'utf8');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;const T=[];
function t(n,f){T.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

(async()=>{
const W=await import(path.join(__dirname,'..','worker','ai-coach.js'));
const A=boot();
A.seedDemo();

/* ---------- which week ---------- */
t('the week under review, for every hour of six weeks, against a brute-force walk back to Monday',()=>{
  const start=new Date(2026,10,2,0,0);   // a Monday
  for(let h=0;h<6*7*24;h++){
    const now=new Date(start.getTime()+h*3600e3);
    /* Independently: walk back to the last Monday; if it is not yet Sunday
       18:00 of that week, go back one more week. */
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    while(d.getDay()!==1)d.setDate(d.getDate()-1);
    const sun18=new Date(d.getFullYear(),d.getMonth(),d.getDate()+6,18);
    if(now<sun18)d.setDate(d.getDate()-7);
    is(A.weeklyWeek(now),iso(d),now.toString());
  }
});

/* ---------- the facts, counted again by hand ---------- */
const ws=A.weekStart(A.addDays(A.today(),-7));
const F=A.weeklyFacts(ws);
const inWeek=A.ST.sessions.filter(s=>s.date>=ws&&s.date<=A.addDays(ws,6));
t('the fixture gives this week something to say',()=>ok(inWeek.length>=1,'no sessions in the week under test — the fixture moved'));
t('sessions done and planned',()=>{
  is(F.sessions.done,inWeek.length,'done');
  is(F.sessions.plan,3,'the fixture plan has three days a week');
});
t('direct sets per muscle against MEV and MRV, counted from the sets themselves',()=>{
  const dir={};
  inWeek.forEach(s=>s.entries.forEach(en=>{
    const ex=A.CAT.find(e=>e.id===en.exId); if(!ex)return;
    const n=en.sets.filter(x=>x.done!==false&&!x.warm).length;
    ex.pri.forEach(k=>dir[k]=(dir[k]||0)+n);
  }));
  const under=[],over=[];let inR=0;
  Object.keys(dir).forEach(k=>{const L=A.lm(k);if(!L||L.opt||!(L.mev>0)||!dir[k])return;
    if(dir[k]>L.mrv)over.push(k);else if(dir[k]<L.mev)under.push(k);else inR++;});
  is(F.under.map(x=>x.m).sort(),under.sort(),'under MEV');
  is(F.over.map(x=>x.m).sort(),over.sort(),'over MRV');
  is(F.inRange,inR,'in range');
  F.under.forEach(x=>is(x.v,dir[x.m],x.m+' sets'));
});
t('lifts compare this week with the four before, catalogue movements only',()=>{
  ok(F.lifts.length>0,'no lift compared on a fixture that trains the same lifts every week');
  F.lifts.forEach(x=>{ok(A.CAT.some(e=>e.id===x.ex),x.ex+' is not a catalogue id');ok(x.prev>0&&x.now>0)});
});
t('the fixture\'s weigh-ins: the mean of this week against the mean of last week',()=>{
  const mean=(a,b)=>{const v=A.ST.profile.bw.filter(x=>x.date>=a&&x.date<=b).map(x=>+x.kg);return v.length>=2?Math.round(v.reduce((s,x)=>s+x,0)/v.length*10)/10:null};
  const now=mean(ws,A.addDays(ws,6)), prev=mean(A.addDays(ws,-7),A.addDays(ws,-1));
  is(F.bw,now!=null&&prev!=null?{now,prev}:null);
});
t('too little data is silence: with no weigh-ins, tape, watch or food each part is null',()=>{
  const bw=A.ST.profile.bw, keep=bw.slice(); bw.length=0;
  const f=A.weeklyFacts(ws);
  bw.push.apply(bw,keep);
  is([f.bw,f.waist,f.sleep,f.food],[null,null,null,null]);
});
t('one weigh-in a week is not enough for a weekly mean',()=>{
  const bw=A.ST.profile.bw, keep=bw.slice(); bw.length=0;
  bw.push({date:ws,kg:80},{date:A.addDays(ws,-7),kg:81},{date:A.addDays(ws,-5),kg:81.4});
  const f=A.weeklyFacts(ws);
  bw.length=0; bw.push.apply(bw,keep);
  is(f.bw,null);
});

/* ---------- the template ---------- */
t('a week without workouts says exactly that, and asks for one',()=>{
  const r=A.weeklyTemplate({week:ws,sessions:{done:0,plan:3},under:[],over:[],inRange:0,lifts:[],bw:null,waist:null,sleep:null,food:null});
  is(r.good.length,0); is(r.bad[0].t,'Цього тижня тренувань не записано'); is(r.focus.length,1);
});
t('the template follows the facts: missed days, groups over MRV first in the focus, at most three focus items',()=>{
  const r=A.weeklyTemplate({week:ws,sessions:{done:2,plan:4},under:[{m:'biceps',v:4,mev:8}],over:[{m:'quads',v:24,mrv:20}],inRange:5,
    lifts:[{ex:'s_bench_press',prev:100,now:104},{ex:'s_back_squat',prev:140,now:130}],bw:null,waist:null,sleep:{now:6.1,norm:7.4},food:{days:5,kcal:2500,p:110,pkg:1.4,goalKcal:2600}});
  ok(r.bad.some(x=>x.t==='Пропущено тренувань'&&x.v==='2 / 4'),'missed');
  ok(r.good.some(x=>x.t==='Сила зросла'&&x.items[0].ex==='s_bench_press'&&x.items[0].v==='100 → 104'),'up');
  ok(r.bad.some(x=>x.t==='Сила впала'&&x.items[0].v==='140 → 130'),'down');
  is(r.focus[0].t,'Прибери кілька сетів у групах понад MRV');
  ok(r.focus.length<=3,'more than three things to focus on');
});
t('the facts the phone builds pass the Worker\'s check as they are',()=>{
  ok(W.weeklyBody(A.weeklyRequest(F,'uk')),'the Worker refuses what the app sends');
});

/* ---------- the Worker ---------- */
const good=()=>JSON.parse(JSON.stringify(A.weeklyRequest(F,'uk')));
t('anything that is not the facts is refused',()=>{
  const g=good, m=(fn)=>{const x=g();fn(x);return x};
  const bad=[null,{},m(x=>x.week='last week'),m(x=>x.facts.week='2020-01-06'),m(x=>x.lang='ru'),
    m(x=>x.facts.note='болить коліно'),m(x=>x.facts.sessions.done='3'),m(x=>x.facts.under=[{m:'Груди',v:1,mev:8}]),
    m(x=>x.facts.lifts=[{ex:'Мій жим',prev:1,now:2}]),m(x=>x.facts.food={days:5,kcal:2000,p:100,pkg:1.5,goalKcal:null,items:['борщ']}),
    m(x=>x.facts.bw={now:80}),m(x=>x.facts.sleep={now:30,norm:7}),m(x=>x.facts.inRange=-1)];
  bad.forEach((b,i)=>ok(W.weeklyBody(b)===null,'case '+i+' slipped through'));
});
const D=W.weeklyBody(good());
const someN=String(F.sessions.done);
t('a reply in shape passes; a figure the rules did not count is refused',()=>{
  ok(W.weeklyParse(JSON.stringify({good:['Зроблено '+someN+' тренування.'],bad:[],focus:['Додай сет біцепсу.']}),D),'a clean reply refused');
  ok(!W.weeklyParse(JSON.stringify({good:['Ти зробив 97 сетів.'],bad:[],focus:['Ок.']}),D),'97 was never counted');
  ok(!W.weeklyParse(JSON.stringify({good:[],bad:[],focus:[]}),D),'no focus');
  ok(!W.weeklyParse(JSON.stringify({good:[],bad:[],focus:['a','b','c','d']}),D),'four focus items');
  ok(!W.weeklyParse(JSON.stringify({good:['слово '.repeat(170)],bad:[],focus:['x']}),D),'too long');
  ok(!W.weeklyParse('Гарний тиждень!',D),'not JSON');
});

/* A stand-in D1 for the four tables this touches. */
function makeDB(){
  const weekly=new Map(), pushed=new Map();
  const users=[{id:'u1',last_seen:Date.now()},{id:'u2',last_seen:Date.now()-30*864e5}];
  const subs=[{user_id:'u1'},{user_id:'u2'}], settings={u1:'Europe/Oslo',u2:'Europe/Oslo'};
  return{weekly,pushed,
    batch:async()=>{},
    prepare(sql){
      const st={args:[],bind(...a){st.args=a;return st}};
      st.first=async()=>{if(/FROM ai_weekly/.test(sql)){const r=weekly.get(st.args[0]+'|'+st.args[1]);return r?{body:r.body}:null}return null};
      st.run=async()=>{
        const a=st.args;
        if(/INSERT OR IGNORE INTO ai_weekly/.test(sql)){const k=a[0]+'|'+a[1];if(weekly.has(k))return{meta:{changes:0}};weekly.set(k,{body:a[3]});return{meta:{changes:1}}}
        if(/INSERT OR IGNORE INTO weekly_push/.test(sql)){const k=a[0]+'|'+a[1];if(pushed.has(k))return{meta:{changes:0}};pushed.set(k,a[2]);return{meta:{changes:1}}}
        return{meta:{changes:0}};
      };
      st.all=async()=>{
        /* Like D1: the filter is in the SQL, so it is read from the SQL. */
        if(/FROM push_subs/.test(sql)){const since=/u\.last_seen > \?1/.test(sql)?st.args[0]:-Infinity;
          return{results:subs.filter(s=>users.find(u=>u.id===s.user_id).last_seen>since).map(s=>({user_id:s.user_id,tz:settings[s.user_id]||'UTC'}))}}
        return{results:[]};
      };
      return st;
    }};
}
function dep(reply){
  const calls=[];
  return{calls,aiProviders:env=>env.on===false?[]:['claude'],aiHash:async s=>'h',
    json:(o,s)=>({status:s||200,body:o}),bad:(m,s)=>({status:s||400,body:{error:m}}),
    aiAsk:async(env,me,kind,prompt,opt)=>{calls.push({kind,prompt});return typeof reply==='function'?reply():reply}};
}
const goodReply={text:JSON.stringify({good:['Зроблено '+someN+' тренування.'],bad:[],focus:['Додай сет біцепсу.']})};
t('one generation a week: the second ask is answered from D1 without a call',async()=>{
  const env={DB:makeDB()}, Dp=dep(goodReply);
  const a=await W.weeklyRoute(env,{id:'u1'},good(),Dp);
  ok(a.body.focus&&!a.body.stored,'first answer');
  const b=await W.weeklyRoute(env,{id:'u1'},good(),Dp);
  is(b.body.stored,true,'the second ask was not served from storage');
  is(Dp.calls.length,1,'the model was asked twice in one week');
  is(b.body.focus,a.body.focus);
  ok(/"under"/.test(Dp.calls[0].prompt)&&!/борщ|коліно/.test(Dp.calls[0].prompt),'the prompt carries the facts and nothing else');
});
t('a refused reply is not stored, so the week can still be written later',async()=>{
  const env={DB:makeDB()};
  const r=await W.weeklyRoute(env,{id:'u1'},good(),dep({text:'{"good":["97 сетів"],"bad":[],"focus":["x"]}'}));
  is(r.body,{off:true,reason:'shape'}); is(env.DB.weekly.size,0,'a refused reply was kept as the week\'s answer');
  const r2=await W.weeklyRoute(env,{id:'u1'},good(),dep(goodReply));
  ok(r2.body.focus,'the next ask could not write the week');
});
t('no key: {off}, nothing stored; a bad body: 400 and no call',async()=>{
  const env={DB:makeDB(),on:false}, Dp=dep(goodReply);
  is((await W.weeklyRoute(env,{id:'u1'},good(),Dp)).body,{off:true,reason:'unset'});
  is((await W.weeklyRoute(env,{id:'u1'},{week:'x'},Dp)).status,400); is(Dp.calls.length,0);
});

/* ---------- the Sunday push ---------- */
/* 2026-12-06 is a Sunday. Oslo is UTC+1 in December, so 17:30Z is 18:30 there. */
t('the local clock: Sunday evening in Oslo, the week starting Monday 30 November',()=>{
  is(W.weeklyLocal('Europe/Oslo',Date.parse('2026-12-06T17:30:00Z')),{sunday:true,hour:18,week:'2026-11-30'});
  is(W.weeklyLocal('Europe/Oslo',Date.parse('2026-12-05T17:30:00Z')).sunday,false);
});
t('one push on Sunday evening to whoever used the app this week, and never twice',async()=>{
  const env={DB:makeDB()}, sent=[];
  const pdep={notify:async(e,u,msg)=>sent.push({u,msg}),L:(uk,en)=>({uk,en})};
  const real=Date.now;
  try{
    Date.now=()=>Date.parse('2026-12-06T16:30:00Z');      // 17:30 in Oslo — not yet
    await W.runWeekly(env,'https://x',pdep); is(sent.length,0,'pushed before 18:00');
    Date.now=()=>Date.parse('2026-12-06T17:30:00Z');
    await W.runWeekly(env,'https://x',pdep);
    await W.runWeekly(env,'https://x',pdep);              // the cron runs again 15 minutes later
    is(sent.map(x=>x.u),['u1'],'u2 has not opened the app for a month; u1 hears once');
    is(sent[0].msg.title.uk,'Підсумок тижня готовий'); is(sent[0].msg.url,'/?open=weekly');
  }finally{Date.now=real}
});

for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* ---------- end to end ---------- */
let P=null;
try{P=await require('./probe.js').boot({lang:'uk',seed:'lifter'})}catch(e){console.log('FAIL boot: '+e.message);fail++}
if(!P)console.log('SKIP end-to-end: playwright is not installed here');
else{
  const e2e=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
  await P.screen("TAB='prog';NAV=[]",'.wkopen');
  await e2e('the progress tab opens the review as a screen of its own',async()=>{
    await P.page.click('.wkopen'); await P.page.waitForTimeout(150);
    is(await P.value("NAV[NAV.length-1].screen"),'weekly');
    ok(await P.page.$('.wkcard li'),'no lines drawn');
    ok(await P.says('#wksrc','правилами','rules'),'signed out it does not say the rules wrote it');
  });
  await e2e('with the AI answering, its text replaces the template, is kept, and survives a reload without asking again',async()=>{
    await P.page.evaluate(()=>{CL().token='t';CL().user={id:'u'};WEEKLY_UI.week='';window.__asked=0;
      window.api=async(p,o)=>{window.__asked++;return{good:['Тиждень зроблено повністю.'],bad:['Біцепсу бракує сетів.'],focus:['Додай сет біцепсу.']}};render()});
    await P.page.waitForTimeout(300);
    ok(await P.says('#wksrc','AI','AI'),'the source line still says rules');
    is(await P.value('window.__asked'),1);
    const wk=await P.value('weeklyWeek(new Date())');
    ok(await P.value("!!(ST.weekly&&ST.weekly['"+wk+"']&&ST.weekly['"+wk+"'].ai)"),'not kept in the state');
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(700);
    await P.page.evaluate(()=>{window.__asked=0;window.api=async()=>{window.__asked++;return{}};TAB='prog';NAV=[{screen:'weekly',params:{}}];render()});
    await P.page.waitForTimeout(200);
    ok(await P.says('#wkbody','Додай сет біцепсу','Додай сет біцепсу'),'the kept review was not shown after a reload');
    is(await P.value('window.__asked'),0,'the Worker was asked again for a week already written');
  });
  await e2e('the push link opens the review',async()=>{
    await P.page.evaluate(()=>{TAB='train';NAV=[];render();openTarget('weekly')});
    is(await P.value("NAV[NAV.length-1]&&NAV[NAV.length-1].screen"),'weekly');
  });
  await e2e('the screen draws without errors',async()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
}
console.log('');console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
