/* Programs from Hevy, by the official API with the person's own key
   (worker/index.js hevyImport → domain/program-text.js parseHevyRoutines →
   data/program-import.js programDraft / draftToPlan → the check on
   ui/screen-progimport.js).

   Ivan, 20 Dec, of «Доробити перенесення з Hevy, щоб вага, суперсети й
   підходи на час теж переносились?»: «Да, звісно, було б чудово.» — folders
   and workouts carried over «без змін взагалі дуже якісно».

   The reply Hevy gives is built from Hevy's own published reference,
   test/fixtures/hevy-api-routines.openapi.json (developers.hevy.com/openapi.json,
   fetched 21 Dec 2026): every value is the `example` the reference gives for
   its field. Nothing here is a guess at Hevy's shape.

     node test/hevy-routines-api.test.js                                     */
const fs=require('fs'), path=require('path');
const {boot}=require('./worker-harness');
const {boot:app}=require('./probe');
const SPEC=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','hevy-api-routines.openapi.json'),'utf8'));
let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* An object made of the reference's own examples. */
function example(sch){
  if(!sch)return null;
  if(sch.$ref)return example(SPEC.schemas[sch.$ref.split('/').pop()]);
  if(sch.type==='object'&&sch.properties){
    const o={};Object.keys(sch.properties).forEach(k=>{o[k]=example(sch.properties[k])});return o;
  }
  if(sch.type==='array')return [example(sch.items)];
  return sch.example===undefined?(sch.default===undefined?null:sch.default):sch.example;
}
const ROUTINE=example(SPEC.schemas.Routine), FOLDER=example(SPEC.schemas.RoutineFolder);
const SET_FIELDS=Object.keys(SPEC.schemas.Routine.properties.exercises.items.properties.sets.items.properties).filter(k=>k!=='index');
const MAX_PAGE=SPEC.paths['/v1/routines'].get.parameters.find(p=>p.name==='pageSize').schema.maximum;

/* Hevy as the reference describes it: pages of at most pageSize, page_count. */
function hevy(routines,folders,seen){
  return async(url,init)=>{
    const u=new URL(String(url));
    if(seen)seen.push(u.pathname+u.search);
    if(u.hostname!=='api.hevyapp.com')throw new Error('unexpected host '+u.hostname);
    if(!init||!init.headers||!init.headers['api-key'])return new Response('{}',{status:401});
    const page=+u.searchParams.get('page')||1, size=+u.searchParams.get('pageSize')||10;
    if(size>MAX_PAGE)return new Response('{"error":"Invalid page size"}',{status:400});
    const list=/routine_folders/.test(u.pathname)?folders:routines;
    const body={page:page,page_count:Math.max(1,Math.ceil(list.length/size))};
    body[/routine_folders/.test(u.pathname)?'routine_folders':'routines']=list.slice((page-1)*size,page*size);
    return new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json'}});
  };
}
const KEY='0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0';

t('contract: every set field Hevy documents for a routine comes through the Worker as Hevy sent it',async()=>{
  ok(SET_FIELDS.indexOf('weight_kg')>=0&&SET_FIELDS.indexOf('duration_seconds')>=0,'the fixture lost the documented set fields');
  const W=await boot({net:hevy([ROUTINE],[FOLDER])});
  const r=await W.call('POST','import/hevy',{key:KEY});
  is(r.status,200,'status');
  const got=r.data.routines[0], doc=ROUTINE.exercises[0];
  is([got.title,got.folder_id],[ROUTINE.title,ROUTINE.folder_id],'the routine');
  is([got.exercises[0].title,got.exercises[0].rest_seconds,got.exercises[0].superset_id,got.exercises[0].notes],
    [doc.title,doc.rest_seconds,doc.superset_id,doc.notes],'the exercise');
  const set=got.exercises[0].sets[0];
  SET_FIELDS.forEach(k=>is(set[k],doc.sets[0][k],'set.'+k));
  is(r.data.folders,[{id:FOLDER.id,title:FOLDER.title,index:FOLDER.index}],'folders');
  is(r.data.next,null,'nothing left');
});

t('a big account comes across whole, in turns, never more than the Worker may ask in one',async()=>{
  /* 1,234 routines in 17 folders: 124 pages of routines, 2 of folders */
  const routines=Array.from({length:1234},(_,i)=>Object.assign({},ROUTINE,{id:'r'+i,title:'Day '+i,folder_id:i%17}));
  const folders=Array.from({length:17},(_,i)=>Object.assign({},FOLDER,{id:i,index:i,title:'Folder '+i}));
  const seen=[], W=await boot({net:hevy(routines,folders,seen)});
  const got=[]; let from=1, turns=0, firstFolders=null;
  do{
    const before=seen.length;
    const r=await W.call('POST','import/hevy',from>1?{key:KEY,from:from}:{key:KEY});
    is(r.status,200,'turn '+turns);
    ok(seen.length-before<=45,'one turn asked Hevy '+(seen.length-before)+' times');
    if(from===1)firstFolders=r.data.folders;
    r.data.routines.forEach(x=>got.push(x.id));
    from=r.data.next||0; turns++;
  }while(from>1&&turns<50);
  is(got.length,1234,'routines');
  is(new Set(got).size,1234,'no routine twice');
  is(got,routines.map(x=>x.id),'in Hevy\'s order');
  is(firstFolders.length,17,'folders');
  ok(turns>1,'one turn cannot hold 124 pages, so it took '+turns);
});

/* The person's view: the app parses, drafts, shows the check and builds the plan. */
t('weights and supersets from Hevy were lost on import',async()=>{
  /* Two movements in one superset: the reference's own example exercise
     (superset_id 0, 100 kg × 10, range 8–12) — and a copy of it at index 1,
     because the reference documents a single exercise. A third, alone,
     timed: the same example with reps and range cleared and 45 s. */
  const ex=ROUTINE.exercises[0];
  const second=Object.assign({},ex,{index:1});
  const timed=Object.assign({},ex,{index:2,superset_id:null,
    sets:[Object.assign({},ex.sets[0],{reps:null,rep_range:null,weight_kg:null,custom_metric:null,duration_seconds:45}),
          Object.assign({},ex.sets[0],{index:1,reps:null,rep_range:null,weight_kg:null,custom_metric:null,duration_seconds:45})]});
  const routine=Object.assign({},ROUTINE,{exercises:[ex,second,timed]});
  const W=await boot({net:hevy([routine],[FOLDER])});
  const reply=(await W.call('POST','import/hevy',{key:KEY})).data;
  for(const lang of ['en','uk']){
    const p=await app({lang,seed:'lifter'});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
    try{
      const got=await p.page.evaluate(function(reply){
        const progs=parseHevyRoutines(reply.routines,reply.folders);
        PIMP={progs:progs};piOpen(0);
        const dr=PIMP.draft;
        /* the timed one is a block of time whatever the catalogue says of it */
        const plan=draftToPlan(dr);
        const rows=[].slice.call(document.querySelectorAll('.pirow2')).map(r=>r.innerText.replace(/\s+/g,' '));
        return{items:dr.days[0].items.map(i=>({ss:i.superset,track:i.track,minutes:i.minutes,hevy:i.hevy,ex:!!i.exId})),
          slots:plan.days.length?plan.days[0].slots.map(s=>s.ss||null):null,rows:rows,
          page:document.querySelector('#app,main,body').innerText};
      },reply);
      const L=lang+': ';
      is(got.items.map(i=>i.ss),['A','A',null],L+'superset read');
      ok(got.items[0].ex&&got.items[1].ex,L+'the example exercise did not match the catalogue: '+JSON.stringify(got.items));
      is(got.slots.slice(0,2),['gA','gA'],L+'the superset in the plan the builder opens');
      is(got.items[0].hevy[0],{type:'normal',kg:100,reps:10,lo:8,hi:12,sec:null,m:null,cm:50},L+'the set as Hevy has it');
      is([got.items[2].track,got.items[2].minutes],['dur',1.5],L+'two sets of 45 s are a block of 1.5 minutes');
      const kg=lang==='en'?'100 kg':'100 кг';
      ok(got.rows[0].indexOf(kg)>=0,L+'the weight is not on the check: '+got.rows[0]);
      ok(got.rows[0].indexOf('8–12')>=0,L+'the range is not on the check: '+got.rows[0]);
      ok(got.rows[0].indexOf(lang==='en'?'Superset A':'Суперсет A')>=0,L+'the superset is not on the check: '+got.rows[0]);
      ok(got.rows[2].indexOf(lang==='en'?'45 s':'45 с')>=0,L+'the time is not on the check: '+got.rows[2]);
      ok(got.page.indexOf(lang==='en'?'starting weights':'стане стартовою')>=0,L+'the check does not say Hevy\'s weights become starting weights');
      is(p.errors,[],L+'page errors');
    }finally{await p.close()}
  }
});

/* Ivan, 21 Dec: «записуємо як стартову, і наша повинна зберігатися. Тобто,
   після того, як виконалася наша, от ми рухаємося від нашої.» A fresh
   install, so nothing of the movement is logged before the import. */
t("Hevy's weight is the starting weight: the first workout opens with it, the app's own takes over after",async()=>{
  const W=await boot({net:hevy([ROUTINE],[FOLDER])});
  const reply=(await W.call('POST','import/hevy',{key:KEY})).data;
  const p=await app({lang:'en',seed:'none'});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
  try{
    const exId=await p.page.evaluate(function(reply){
      PIMP={progs:parseHevyRoutines(reply.routines,reply.folders)};piOpen(0);
      const r=startPlan(Object.assign({},draftToPlan(PIMP.draft),{run:'meso'}));
      if(!r.ok)throw new Error('the plan did not start: '+r.why);
      save();return r.meso.days[0].slots[0].exId;
    },reply);
    ok(exId,'the example exercise did not reach the plan');
    /* a real reload: the starting weight is part of the stored plan */
    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    const work=()=>p.page.evaluate(function(){
      return ST.draft.entries[0].sets.filter(s=>!s.warm).map(s=>s.w)});
    const kept=await p.page.evaluate(function(){const m=ST.mesos.find(x=>x.active);return m&&m.days[0].slots[0].startW});
    is(kept,100,'after a reload the plan holds Hevy\'s 100 kg (weight_kg example)');
    await p.page.evaluate(function(){beginDay(ST.mesos.find(x=>x.active),0,1)});
    const first=await work();
    ok(first.length&&first.every(w=>+w===100),'the first workout opens with 100 kg: '+JSON.stringify(first));
    /* one heavier workout logged here, through the app's own commit */
    await p.page.evaluate(function(){
      ST.draft.entries.forEach(en=>en.sets.forEach(s=>{if(!s.warm)Object.assign(s,{w:110,reps:10,rir:2,done:true})}));
      const r=commitSession(ST.draft,{});if(!r)throw new Error('the workout was not saved');save();
    });
    await p.page.evaluate(function(){beginDay(ST.mesos.find(x=>x.active),0,2)});
    const next=await work();
    /* from the 110 kg logged here: the engine moves at most one step, five
       per cent of the load (meso.js suggestLoad), so 104.5–115.5 kg — never
       Hevy's 100 */
    const near=w=>Math.abs(+w-110)<=110*0.05;
    ok(next.length&&next.every(near),'the next workout goes on from the 110 kg logged here, not Hevy\'s 100: '+JSON.stringify(next));
    /* the same routine brought over again */
    await p.page.evaluate(function(reply){
      ST.draft=null;
      PIMP={progs:parseHevyRoutines(reply.routines,reply.folders)};piOpen(0);
      const r=startPlan(Object.assign({},draftToPlan(PIMP.draft),{run:'meso'}));
      if(!r.ok)throw new Error('the second import did not start: '+r.why);
      save();beginDay(r.meso,0,1);
    },reply);
    const again=await work();
    ok(again.length&&again.every(near),'a second import does not pull the lifter back to 100 kg: '+JSON.stringify(again));
    is(p.errors,[],'page errors');
  }finally{await p.close()}
});

(async()=>{
  for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
