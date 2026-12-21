/* OVERHUMAN — "a second phone signed in to the same account got no plan"
   (program-weeks-import, CI 15, 20 and 21 Dec: the second device held no
   mesocycle, its log said "The request did not go through (404)" twice, and
   the account was at rev 2).

   The cause was the test's wiring, not the sync: the route that carries the
   page's /api requests to the Worker (test/worker-harness.js) was set after
   boot(). The app's service worker takes control of a fresh page a second or
   two after its first load (sw.js, clients.claim). When that happened just
   before page.route, Chromium sent every later fetch of the page past the
   interception — Playwright saw no request at all — to the probe's static
   server, which answers 404. Reproduced by wiring at the moment the worker
   takes control: about one run in three lost every request; on CI's runner
   1 in 200 with a random wait. Wired before the page opens (probe.js o.wire),
   0 in 400 (local and CI, 21 Dec).

   Here, through the real app, the real Worker and the real schema: phone A
   (the shared lifter fixture) sends its state; then phone B, a fresh install
   signed in to the same account, is opened several times, each time waiting
   until the service worker has taken the page over, and syncs. Every time it
   must hold A's plans, by name, and every request must have reached the Worker.

     node test/second-phone-sync.test.js                                       */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

function wire(W,seen){return async function(page){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    if(u.pathname==='/api/state')seen.push(init.method+' '+res.status);
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};CL().consent={sync:{granted:true,at:Date.now()}};`;
const TIMES=8;

(async()=>{
  const W=await H.boot({});
  const u=W.user('ivan','Ivan');
  const a=await boot({lang:'en',seed:'lifter',state:SIGNIN(u),wire:wire(W,[])});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  let plans;
  try{
    await a.page.evaluate(()=>syncNow(false));
    plans=await a.page.evaluate(()=>ST.mesos.map(m=>m.name).sort());
  }finally{await a.close()}
  const rev=W.DB.db.prepare('SELECT rev FROM user_state').all().map(r=>r.rev);
  if(!plans.length||!rev.length)throw new Error('ASSUMPTION BROKEN: phone A sent nothing ('+JSON.stringify({plans,rev})+')');

  const got=[];
  for(let i=0;i<TIMES;i++){
    const seen=[], said=[];
    const b=await boot({lang:i%2?'uk':'en',seed:'none',state:SIGNIN(u),wire:wire(W,seen)});
    try{
      b.page.on('console',m=>{if(/^sync /.test(m.text()))said.push(m.text().slice(0,120))});
      /* the moment the service worker has the page: the one that lost the requests */
      await b.page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000,polling:5});
      await b.page.evaluate(()=>syncNow(true));
      await b.page.waitForFunction(n=>(ST.mesos||[]).length>=n,plans.length,{timeout:15000}).catch(()=>{});
      got.push({plans:await b.page.evaluate(()=>(ST.mesos||[]).map(m=>m.name).sort()),
        reached:seen.length>0,said});
    }finally{await b.close()}
  }

  t('a second phone signed in to the same account gets the plans, every time ('+TIMES+' phones)',()=>{
    got.forEach((g,i)=>is(g.plans,plans,'phone '+(i+1)+' ('+JSON.stringify(g.said)+'): '));
  });
  t('its sync reaches the Worker every time, also when the service worker has just taken the page',()=>{
    is(got.map(g=>g.reached),Array(TIMES).fill(true));
  });
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));console.log('0 passed, 1 failed');process.exit(1)});
