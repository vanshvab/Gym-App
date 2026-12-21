/* OVERHUMAN — "a 12-week guide came in as 60 separate days" (⌚ after
   e3e714c; T50). A guide written week by week must arrive as what it is:
   one mesocycle of its working weeks, with the author's sets for every week
   and the deload as written — not every written day as a day of its own.

   Through the real app in Chrome and the real Worker (test/worker-harness.js,
   real schema), en and uk:
     - a hand-built 12-week PDF (pdf-make.js): 4 days, the same movements every
       week, sets 3,3,4,4,4,5,5,5,5,6,6 on the first two movements of a day,
       RPE 7 → 8 → 9, week 12 a deload at 2 sets — names taken from the real
       catalogue, so every row is settled;
     - Claude stood in at the network, transcribing what it was sent;
     - the check screen states 12 weeks, 48 trainings, 144 exercises, every row
       read, 1 mesocycle; the plan made from it has 4 days and 11 weeks; the
       mesocycle that starts carries the written sets week by week (ws), the
       deload's 2 (dl) and the reserve 3 → 1;
     - it survives a reload, and a second device signed in to the same account
       gets the same mesocycle from the server (the plan's sync).
   Expected numbers are counted from the document written below.

     node test/program-weeks-import.test.js                                   */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
const {makePdf}=require('./pdf-make.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const SETS=[3,3,4,4,4,5,5,5,5,6,6], RPE=w=>w<=3?7:w<=7?8:9;
function guide(names){
  const pages=[['How to use this guide','Train four days a week and rest between them.']];
  for(let w=1;w<=12;w++){
    const l=['Week '+w+(w===12?' - Deload':'')];
    for(let d=0;d<4;d++){
      l.push('Day '+(d+1));
      names.slice(d*3,d*3+3).forEach((n,i)=>l.push(n+' '+(w===12?2:i<2?SETS[w-1]:3)+' x 8-10 RPE '+(w===12?6:RPE(w))+' rest 120'));
    }
    pages.push(l);
  }
  return pages;
}
/* Claude, stood in: it transcribes the text it was sent into the prompt's shape. */
function transcribe(doc){
  const days=[]; let week=null, deload=null, day=null;
  doc.split('\n').forEach(line=>{
    line=line.trim(); let m;
    if((m=/^Week (\d+)( - Deload)?$/.exec(line))){week=+m[1];deload=m[2]?'semi':null;return}
    if((m=/^Day (\d)$/.exec(line))){day={name:line,order:days.length,weekday:null,block:'',week,deload,restAfter:null,items:[]};days.push(day);return}
    if(day&&(m=/^(.+?) (\d+) x (\d+)-(\d+) RPE (\d+) rest (\d+)$/.exec(line)))
      day.items.push({raw:line,name:m[1],sets:+m[2],repLow:+m[3],repHigh:+m[4],rir:null,rpe:+m[5],rpeLast:null,rest:+m[6],
        superset:null,technique:'',minutes:null,km:null,note:'',conf:0.95});
  });
  return{kind:'program',name:days.length?'Twelve weeks':'',days,unknownText:[]};
}
function net(url,init){
  if(!/^https:\/\/api\.anthropic\.com\//.test(url))return Promise.reject(new Error('unexpected host '+url));
  const prompt=JSON.parse(init.body).messages.map(m=>typeof m.content==='string'?m.content:'').join('\n');
  const m=/"""\n([\s\S]*)\n"""/.exec(prompt);
  const env={content:[{type:'text',text:JSON.stringify(transcribe(m?m[1]:''))}],usage:{input_tokens:1000,output_tokens:800}};
  return Promise.resolve(new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}}));
}
const KEYS={AI_IMPORT_KEY:'sk-ant-test',AI_IMPORT_MODEL:'claude-haiku-5-5'};
async function wire(page,W,said){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    if(said)said.push('ROUTED '+init.method+' '+u.pathname+' '+res.status);
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
/* signed in, with the sync consent given (data/sync.js, syncAllowed) */
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};CL().consent={sync:{granted:true,at:Date.now()}};ST.settings.aiImport=true;`;
/* twelve strength movements the catalogue knows by exactly this name */
const NAMES=()=>CAT.filter(e=>exTrack(e)==='wr'&&/^[A-Za-z][A-Za-z -]+$/.test(e.name)&&e.name.length<26&&matchExercise(e.name,{}).status==='exact')
  .map(e=>e.name).filter((n,i,a)=>a.indexOf(n)===i).slice(0,12);
const mesoOf=()=>{const m=ST.mesos.filter(x=>/Twelve weeks/.test(x.name)).pop();
  return m&&{weeks:m.weeks,days:m.days.length,ws:m.days[0].slots.map(s=>s.ws),dl:m.days[0].slots.map(s=>s.dl),rirs:m.rirs,active:m.active}};

(async()=>{
for(const lang of (process.env.LANGS||'en,uk').split(',')){
  const W=await H.boot({net,env:KEYS});
  const u=W.user('ivan','Ivan');
  const p=await boot({lang,seed:'lifter',state:SIGNIN(u)});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  let r=null;
  try{
    await wire(p.page,W);
    const names=await p.page.evaluate(NAMES);
    if(names.length<12)throw new Error('ASSUMPTION BROKEN: the catalogue gave '+names.length+' exact names');
    await p.page.evaluate("go('progImport')");
    await p.page.waitForSelector('#pi_file',{state:'attached',timeout:8000});
    await p.page.setInputFiles('#pi_file',{name:'guide.pdf',mimeType:'application/pdf',buffer:makePdf(guide(names))});
    await p.page.waitForFunction(()=>NAV.length&&NAV[NAV.length-1].screen==='progReview'||!!document.querySelector('.pistate.bad'),null,{timeout:90000});
    const review=await p.page.evaluate(()=>{const dr=piDraftNow();return{draft:dr&&JSON.parse(JSON.stringify(dr)),bad:(document.querySelector('.pistate.bad')||{}).innerText||null,
      shape:dr&&draftShape(dr),text:document.body.innerText,plan:dr&&(x=>({days:x.days.length,weeks:x.weeks,queue:(x.queue||[]).length,
        wk:x.days[0].slots.map(s=>s.wk),dlw:x.days[0].slots.map(s=>s.dlw),startRIR:x.startRIR,endRIR:x.endRIR}))(draftToPlan(dr))}});
    /* The wait above also ends on the error card. Building from there has no
       draft to build from, and on a loaded CI (PR #223, 20 Dec, uk) the red
       said only "Cannot read properties of undefined (reading 'days') at
       piMakeMissing" — the reason the read failed was lost. Stop here and
       say it: the card's words and the reason the screen holds. */
    if(!review.draft)throw new Error('the read did not reach the check screen: '+JSON.stringify({card:review.bad,
      read:await p.page.evaluate(()=>PIMP&&PIMP.read||null),nav:await p.page.evaluate(()=>NAV.map(x=>x.screen))}));
    /* create → the builder → start */
    await p.page.evaluate(()=>piBuild());
    await p.page.waitForFunction(()=>typeof MB!=='undefined'&&MB&&MB.days&&MB.days.length,null,{timeout:8000});
    const builder=await p.page.evaluate(()=>({weeks:planWeeks(MB),days:MB.days.length,startRIR:MB.startRIR,endRIR:MB.endRIR}));
    await p.page.evaluate(()=>{RUN=MB;runStartNow()});
    const started=await p.page.evaluate(mesoOf);
    await p.page.evaluate(()=>syncNow(false));
    await p.page.waitForTimeout(1500);
    await p.page.reload(); await p.page.waitForFunction(()=>typeof ST!=='undefined'&&ST.mesos,null,{timeout:15000});
    const reloaded=await p.page.evaluate(mesoOf);
    /* a second device, the same account */
    const q=await boot({lang,seed:'none',state:SIGNIN(u)});
    let other=null;
    if(q){const said=[];const T0=Date.now();q.page.on('console',m=>{said.push((Date.now()-T0)+' C '+m.text().slice(0,160))});q.page.on('request',rq=>{if(/\/api\//.test(rq.url()))said.push((Date.now()-T0)+' REQ '+rq.method()+' '+rq.url())});q.page.on('response',rs=>{if(/\/api\//.test(rs.url()))said.push((Date.now()-T0)+' RES '+rs.status()+' '+rs.url()+' sw='+rs.fromServiceWorker())});if(process.env.WAITSW)await q.page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});q.page.on('requestfailed',rq=>{if(/\/api\//.test(rq.url()))said.push((Date.now()-T0)+' FAILED '+rq.url())});said.push('pre-wire sw '+JSON.stringify(await q.page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>({ctl:!!navigator.serviceWorker.controller,act:r&&r.active&&r.active.state,inst:r&&r.installing&&r.installing.state,syncing:!!SYNCING,t:SYNCT!=null,rev:CL().rev})))));
      try{await wire(q.page,W,said);said.push((Date.now()-T0)+' wired');setTimeout(async()=>{try{said.push('t+3s sw '+JSON.stringify(await q.page.evaluate(()=>({ctl:!!navigator.serviceWorker.controller,syncing:!!SYNCING}))))}catch(e){}},3000);await q.page.evaluate(()=>syncNow&&syncNow(true));
      await q.page.waitForFunction(()=>ST.mesos&&ST.mesos.some(m=>/Twelve weeks/.test(m.name)),null,{timeout:15000}).catch(()=>{});
      other=await q.page.evaluate(mesoOf);
      /* Red twice on a loaded CI (15 Dec, 20 Dec, en only), never alone or
         locally in 40 runs, and the cause is not known. Should it be missing
         again, the red says why: what the second device was told (a failed
         sync logs "sync …"; every answer that was not 2xx) and what it held. */
      if(!other||process.env.ALWAYS)console.log('second device:',JSON.stringify(await q.page.evaluate(()=>({mesos:(ST.mesos||[]).map(m=>m.name),rev:CL().rev,
        signedIn:signedIn(),sync:syncAllowed(),syncing:!!SYNCING}))),'said:',JSON.stringify(said),
        'server rev:',JSON.stringify(W.DB.db.prepare('SELECT rev FROM user_state').all()));
}finally{await q.close()}}
    /* Two blocks: the same draft written as "Build" weeks 1–12 and "Novelty"
       weeks 1–12. The first becomes the mesocycle that starts, the second a
       plan of its own, switched off, in the same folder. */
    const two=review.draft;
    let blocks=null;
    if(two){
      blocks=await p.page.evaluate(dr0=>{
        const a=JSON.parse(JSON.stringify(dr0)), b=JSON.parse(JSON.stringify(dr0));
        a.days.forEach(d=>d.block='Build'); b.days.forEach(d=>d.block='Novelty');
        PIMP={progs:[],draft:{name:'Two blocks',from:'',days:a.days.concat(b.days)}};
        const before=ST.mesos.length; piBuild(); RUN=MB; runStartNow();
        const made=ST.mesos.slice(before);
        return{n:made.length,names:made.map(m=>m.name),active:made.map(m=>!!m.active),weeks:made.map(m=>m.weeks),
          folder:made.map(m=>planFolderOf(m)),folderName:(planFolderById(planFolderOf(made[0]))||{}).name||null};
      },two);
    }
    r={review,builder,started,reloaded,other,blocks};
  }finally{await p.close()}
  const L=lang+': ';
  const WS=[SETS,SETS,Array(11).fill(3)];
  t(L+'the check screen: 12 weeks, 48 trainings, 144 exercises, all read, 1 mesocycle',()=>{
    ok(!r.review.bad,'failed: '+r.review.bad);
    const s=r.review.shape; is([s.weeks,s.trainings,s.rows,s.unread,s.deloads],[12,48,144,0,1]);
    ok(/1 (mesocycle|мезоцикл)/.test(r.review.text),'"1 mesocycle" not on the screen');
  });
  t(L+'the plan is 4 days over 11 working weeks, not 48 days',()=>{
    is([r.review.plan.days,r.review.plan.weeks,r.review.plan.queue],[4,11,0]);
    is(r.review.plan.wk,WS); is(r.review.plan.dlw,[2,2,2]);
    /* RPE 7 → 3 in reserve in week 1; RPE 9 → 1 in week 11 */
    is([r.review.plan.startRIR,r.review.plan.endRIR],[3,1]);
    is([r.builder.weeks,r.builder.days,r.builder.startRIR,r.builder.endRIR],[11,4,3,1],'the builder: ');
  });
  t(L+'the mesocycle carries the author\'s sets week by week and the deload',()=>{
    ok(r.started&&r.started.active,'no active mesocycle');
    is([r.started.weeks,r.started.days],[11,4]); is(r.started.ws,WS); is(r.started.dl,[2,2,2]);
    is([r.started.rirs[0],r.started.rirs[10]],[3,1],'reserve first and last week: ');
  });
  t(L+'two blocks: the first starts, the second waits as its own plan in the same folder',()=>{
    ok(r.blocks,'no draft left to rebuild');
    is([r.blocks.n,r.blocks.active,r.blocks.weeks],[2,[true,false],[11,11]]);
    is(r.blocks.names,['Two blocks · Build','Two blocks · Novelty']);
    ok(r.blocks.folder[0]&&r.blocks.folder[0]===r.blocks.folder[1],'not filed together: '+JSON.stringify(r.blocks.folder));
    is(r.blocks.folderName,'Two blocks');
  });
  t(L+'it survives a reload',()=>is(r.reloaded,r.started));
  t(L+'a second device gets the same mesocycle from the server',()=>{ok(r.other,'not synced');is([r.other.weeks,r.other.ws,r.other.dl],[r.started.weeks,r.started.ws,r.started.dl])});
}
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));process.exit(1)});
