/* OVERHUMAN — a scanned PDF (pages that are pictures, no text layer) is read
   page by page as pictures (Ivan, 12 Dec: "do it properly"). Before, the app
   said "no text, add screenshots" and stopped.

   Through the real app in Chrome and the real Worker (worker-harness.js, the
   real schema and ai_calls ledger), en and uk:
     - a 3-page scan (test/pdf-make.js; test/fixtures/scan-page*.jpg — a program
       page we drew ourselves, nothing personal on it) → three reads,
       ONE picture each, all three in ONE job in the ledger; the progress says
       "page n of 3"; the check screen has the page's three exercises per page;
     - the same scan again → no call to the model at all (the server's cache:
       the key holds the page picture, so a page is paid for once);
     - the same picture on every page is read once (the cache);
     - a 14-page scan → the person is asked first (14 pictures, the first 12
       free of asking); "the first 12" → 12 reads and pages 13–14 named as not
       read; "Cancel" → nothing sent, the screen says so;
     - the vision model down → the honest "the reader didn't answer".
   The model is stood in at the network in Anthropic's own envelope. Its answer
   is a HAND transcription of scan-page.jpg in the reader's shape — not a live
   recording (none could be made from here); replace SCAN_READING with a
   recorded reply of the same page when one is made.

     node test/pdf-scan-import.test.js                                        */
const fs=require('fs'),path=require('path');
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
const {makePdf}=require('./pdf-make.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const PAGE=fs.readFileSync(path.join(__dirname,'fixtures','scan-page.jpg'));
/* The same page three times as three different pictures (scan-page-b/-c carry
   a 6-px grey mark in a corner and nothing else): three reads, not one. */
const PAGES=['scan-page.jpg','scan-page-b.jpg','scan-page-c.jpg'].map(f=>fs.readFileSync(path.join(__dirname,'fixtures',f)));
const scan=n=>makePdf(Array.from({length:n},(_,i)=>({scan:n===3?PAGES[i]:PAGE})));
/* What scan-page.jpg says, transcribed by hand: "Week 1 - Upper A", a table of
   Exercise / Sets / Reps / RPE / Rest with three rows. */
const row=(raw,name,sets,lo,hi,rpe,rest)=>({raw,name,sets,repLow:lo,repHigh:hi,rir:null,rpe,rpeLast:null,rest,
  superset:null,technique:'',minutes:null,km:null,note:'',conf:0.9});
const SCAN_READING={kind:'program',name:'',days:[{name:'Upper A',order:0,weekday:null,block:'',week:1,deload:null,restAfter:null,items:[
  row('Bench Press 3 6-8 8 180','Bench Press',3,6,8,8,180),
  row('Lat Pulldown 3 8-10 8 120','Lat Pulldown',3,8,10,8,120),
  row('Lateral Raise 3 12-15 9 60','Lateral Raise',3,12,15,9,60)]}],unknownText:[]};

let CALLS=[], DOWN=false;
function net(url,init){
  if(!/^https:\/\/api\.anthropic\.com\//.test(url))return Promise.reject(new Error('unexpected host '+url));
  const msgs=JSON.parse(init.body).messages;
  const imgs=[].concat.apply([],msgs.map(m=>Array.isArray(m.content)?m.content.filter(p=>p.type==='image'):[]));
  CALLS.push({images:imgs.length,jpeg:imgs.every(p=>p.source&&p.source.type==='base64'&&p.source.media_type==='image/jpeg'&&p.source.data.length>0)});
  if(DOWN)return Promise.resolve(new Response('{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}',{status:529,headers:{'content-type':'application/json'}}));
  const env={content:[{type:'text',text:JSON.stringify(SCAN_READING)}],usage:{input_tokens:1500,output_tokens:400}};
  return Promise.resolve(new Response(JSON.stringify(env),{status:200,headers:{'content-type':'application/json'}}));
}
const KEYS={AI_IMPORT_KEY:'sk-ant-test',AI_IMPORT_MODEL:'claude-haiku-5-5'};
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.aiImport=true;`;
const DONE=()=>NAV.length&&NAV[NAV.length-1].screen==='progReview'||!!document.querySelector('.pistate.bad');
async function put(p,pdf,pick){
  await p.page.evaluate("PIMP=null;NAV=NAV.filter(x=>x.screen!=='progReview');go('progImport')");
  await p.page.waitForSelector('#pi_file',{state:'attached',timeout:8000});
  await p.page.evaluate(()=>{window.__seen=[];new MutationObserver(()=>{const s=document.querySelector('.pistate');if(s)window.__seen.push(s.innerText)}).observe(document.body,{subtree:true,childList:true,characterData:true})});
  await p.page.setInputFiles('#pi_file',{name:'scan.pdf',mimeType:'application/pdf',buffer:pdf});
  let asked=null;
  if(pick){
    await p.page.waitForFunction(()=>typeof PIMP!=='undefined'&&PIMP&&PIMP.read&&PIMP.read.state==='ask',null,{timeout:20000});
    asked=await p.page.evaluate(()=>document.querySelector('.pistate').innerText);
    await p.page.evaluate(h=>piScanPick(h),pick);
  }
  await p.page.waitForFunction(DONE,null,{timeout:90000});
  return Object.assign({asked},await p.page.evaluate(()=>{const bad=document.querySelector('.pistate.bad'),dr=!bad&&piDraftNow();
    return{bad:bad?bad.innerText:null,days:dr?dr.days.map(d=>d.items.map(i=>i.name)):null,page:document.body.innerText,seen:window.__seen.slice()}}));
}

(async()=>{
for(const lang of ['en','uk']){
  const L=lang+': ';
  const W=await H.boot({net,env:KEYS});
  const u=W.user('ivan','Ivan');
  const p=await boot({lang,seed:'lifter',state:SIGNIN(u)});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  try{
    await wire(p.page,W);
    CALLS=[]; DOWN=false;
    const a=await put(p,scan(3));
    const firstCalls=CALLS.slice();
    const jobs=W.DB.db.prepare("SELECT COUNT(*) n, COUNT(DISTINCT job) j, MIN(job) job FROM ai_calls WHERE kind='import'").get();
    t(L+'a 3-page scan is read: three pictures, one each, one job',()=>{
      ok(!a.bad,'failed: '+a.bad);
      is(firstCalls.map(c=>[c.images,c.jpeg]),[[1,true],[1,true],[1,true]]);
      is([jobs.n,jobs.j],[3,1],'ledger rows / distinct jobs: '); ok(/^import:/.test(jobs.job||''),'no job on the calls');
    });
    t(L+'the check screen has every page\'s exercises',()=>is(a.days,[0,1,2].map(()=>['Bench Press','Lat Pulldown','Lateral Raise'])));
    t(L+'the progress says page n of 3',()=>ok(a.seen.some(s=>/(Reading page|Читаю сторінку) \d (of|з) 3/.test(s)),a.seen.slice(0,3).join(' | ')));

    CALLS=[];
    const b=await put(p,scan(3));
    t(L+'the same scan again: no call to the model (each page cached by its picture)',()=>{ok(!b.bad,b.bad);is(CALLS.length,0)});

    CALLS=[];
    const c=await put(p,scan(14),'first');
    t(L+'14 pages: asked first, with the numbers',()=>ok(/14/.test(c.asked)&&/12/.test(c.asked),'asked: '+c.asked));
    t(L+'"the first 12": 12 reads, pages 13–14 named as not read',()=>{
      ok(!c.bad,c.bad); is(c.days.length,12);
      ok(/(Pages 13–14: not read|Сторінки 13–14: не прочитано)/.test(c.page),'not named on the screen');
    });
    CALLS=[];
    const d=await put(p,scan(14),'none');
    t(L+'"Cancel": nothing sent, and the screen says no text was read',()=>{
      is(CALLS.length,0); ok(d.bad&&/(Nothing was read|Нічого не прочитано)/.test(d.bad),'said: '+d.bad);
    });
    /* a page never seen before, so the cache cannot answer for the model */
    DOWN=true; CALLS=[];
    const e=await put(p,makePdf([{scan:fs.readFileSync(path.join(__dirname,'fixtures','avatar-256.jpg'))}]));
    t(L+'the vision model down: the honest "the reader didn\'t answer"',()=>{
      ok(CALLS.length>0,'the model was not asked'); ok(e.bad&&/(didn't answer|не відповідає)/.test(e.bad),'said: '+e.bad);
    });
  }finally{await p.close()}
}
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));process.exit(1)});
