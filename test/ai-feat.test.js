/* Each AI feature on or off on its own, and the shared-patterns answer, as
   decisions (data/ai-feat.js, data/research.js) — through the running app and
   the REAL Worker (every /api call handed to worker/index.js over the real schema).

   Ivan, 20 Dec: «Так само і AI, доступи до AI мають бути… все дуже зручно і
   якісно розбито»; «Вона все має вибирати самостійно.»

   Expected (worked out from the agreed behaviour, not read off the code):
     - never answered, a feature is on, as before: the swap reaches the Worker;
     - turned off on this phone, the swap sends nothing — not one
       request — and answers {off, reason:'consent'}, the Worker's own shape;
       another feature (the label) is not touched;
     - the answer is a value {on:false, at}, kept through a real reload;
     - the account holds the mirror (consents ai.swap granted 0), so the server
       refuses it too;
     - the later answer wins between two devices, off included, on every path
       (merge and a stale state arriving);
     - a phone without the answer takes the account's later one at start;
     - the shared patterns: yes and no are stamped {v, at}, the later wins,
       and the old bare `true` still reads as yes.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The provider's reply as test/worker-consent.test.js records it for a swap. */
const SWAP='{"pick":[{"id":"incline_db","why":"the same movement with another tool"},{"id":"dips","why":"works the same muscles"},{"id":"pushup","why":"a similar movement without the bench"}]}';
async function wire(page,W,calls){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    calls.push(init.method+' '+u.pathname);
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
const LOOK=from=>`api('ai/swap',{method:'POST',body:{from:${JSON.stringify(from)},lang:'en',cands:[{id:'incline_db',why:['same','eq']},{id:'dips',why:['part']},{id:'pushup',why:['family']}]}})`;

async function run(){
  const net={out:0};
  const W=await H.boot({net:async(url)=>{net.out++;
    if(/anthropic/.test(String(url)))return new Response(JSON.stringify({content:[{type:'text',text:SWAP}],usage:{input_tokens:10,output_tokens:10}}),{status:200,headers:{'content-type':'application/json'}});
    throw new Error('network unavailable in tests')},env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude'}});
  const a=W.user('anna','Anna');
  const calls=[];
  const p=await boot({wire:pg=>wire(pg,W,calls),lang:'en',seed:'lifter',state:SIGNIN(a)});
  if(!p)return null;
  const o={};
  const swaps=()=>calls.filter(c=>c==='POST /api/ai/swap').length;
  const ev=s=>p.page.evaluate(s);
  const mirror=k=>W.DB.db.prepare("SELECT granted FROM consents WHERE user_id=? AND kind=?").get(a.id,'ai.'+k)||null;

  o.default=await p.value("aiFeatOn('swap')");
  o.first=await ev(LOOK('bench')+".then(r=>!!(r&&r.pick))");
  o.firstSent=swaps(); o.firstOut=net.out;

  await ev("aiFeatSet('swap',false)");
  o.rec=await p.value("ST.settings.aiFeat.swap");
  o.mirror=mirror('swap');
  o.off=await ev(LOOK('s_leg_press'));
  o.offSent=swaps()-o.firstSent; o.offOut=net.out-o.firstOut;
  o.labelGate=await p.value("aiFeatGate('food/label')");
  o.server=(await W.call('POST','ai/swap',{from:'s_leg_press',lang:'en',cands:[{id:'incline_db',why:['same','eq']},{id:'dips',why:['part']},{id:'pushup',why:['family']}]},a)).data;
  o.serverOut=net.out-o.firstOut;

  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(400);
  o.afterReload=await p.value("({on:aiFeatOn('swap'),rec:ST.settings.aiFeat&&ST.settings.aiFeat.swap})");

  /* two devices: the later answer wins, off included, on every path */
  o.merge=await p.value(`(function(){
    const on={settings:{aiFeat:{swap:{on:true,at:1000}}}}, off={settings:{aiFeat:{swap:{on:false,at:2000}}}};
    const offOld={settings:{aiFeat:{swap:{on:false,at:1000}}}}, onLater={settings:{aiFeat:{swap:{on:true,at:2000}}}};
    return{a:syncMerge(on,off).settings.aiFeat.swap.on,b:syncMerge(off,on).settings.aiFeat.swap.on,
      c:syncMerge(offOld,onLater).settings.aiFeat.swap.on,d:syncMerge(onLater,offOld).settings.aiFeat.swap.on};})()`);
  o.keep=await p.value(`(function(){
    CL().rev=CL().rev||1;   // a device that has synced: one that never has keeps nothing (syncKeepDecisions)
    const mine=ST.settings.aiFeat.swap;
    const stale={settings:{aiFeat:{swap:{on:true,at:mine.at-60000}}}};
    const newer={settings:{aiFeat:{swap:{on:true,at:mine.at+60000}}}};
    return{kept:syncKeepDecisions(stale,{settings:{aiFeat:{swap:mine}}}).settings.aiFeat.swap.on,
      took:syncKeepDecisions(newer,{settings:{aiFeat:{swap:mine}}}).settings.aiFeat.swap.on};})()`);

  /* the account decided later (another phone with no copy): this phone takes it at start */
  await W.call('POST','consents',{kind:'ai.label',granted:false,v:'1'},a);
  await ev("aiFeatSync()");
  o.tookLabel=await p.value("ST.settings.aiFeat.label&&ST.settings.aiFeat.label.on");
  /* and a phone answer the account has not seen yet is sent */
  await ev("ST.settings.aiFeat.draft={on:false,at:Date.now()};save()");
  await ev("aiFeatSync()");
  o.sentDraft=mirror('draft');
  /* turned on again: the swap goes again */
  const before=swaps();
  await ev("aiFeatSet('swap',true)");
  await ev(LOOK('s_leg_press'));
  o.againSent=swaps()-before;
  o.mirrorOn=mirror('swap');

  /* the shared patterns (the request to the pool is not under test: it fails here, offline) */
  await p.page.route('**/research**',r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));
  o.legacy=await p.value("(ST.settings.research=true,researchOn())");
  await ev("researchAgree()");
  o.yes=await p.value("Object.assign({},ST.settings.research)");
  await ev("researchRevoke()");
  o.no=await p.value("({rec:ST.settings.research,on:researchOn()})");
  o.researchSync=await p.value(`(function(){
    const y={settings:{research:{v:'yes',at:1000}}}, n={settings:{research:{v:'no',at:2000}}};
    return[syncMerge(y,n).settings.research.v,syncMerge(n,y).settings.research.v];})()`);
  o.errors=p.errors.slice();
  await p.close();
  return o;
}

(async function(){
  const o=await run();
  if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
  t('never answered, the swap is on and reaches the Worker',function(){
    is(o.default,true);is(o.first,true);is(o.firstSent,1);ok(o.firstOut>0,'the Worker asked no provider');
  });
  t('turned off on this phone it sends nothing and answers off, the Worker\'s shape',function(){
    is(o.offSent,0,'a request left the phone');is(o.offOut,0,'a provider was asked');
    is([o.off&&o.off.off,o.off&&o.off.reason],[true,'consent']);
  });
  t('another feature is not touched',function(){is(o.labelGate,null)});
  t('the answer is a stamped value, off stored as on:false',function(){
    is(o.rec&&o.rec.on,false);ok(o.rec&&o.rec.at>0,'no time on the answer');
  });
  t('the account holds the mirror, so the server refuses it too',function(){
    is(o.mirror,{granted:0});is([o.server&&o.server.off,o.server&&o.server.reason],[true,'consent']);is(o.serverOut,0,'the server asked a provider');
  });
  t('kept through a real reload',function(){is(o.afterReload.on,false);is(o.afterReload.rec&&o.afterReload.rec.on,false)});
  t('two devices: the later answer wins, off included',function(){is(o.merge,{a:false,b:false,c:true,d:true})});
  t('a stale state arriving does not undo a newer answer; a newer one is taken',function(){is(o.keep,{kept:false,took:true})});
  t('the account\'s later answer is taken at start; a phone answer the account lacks is sent',function(){
    is(o.tookLabel,false);is(o.sentDraft,{granted:0});
  });
  t('turned on again, the swap goes again and the mirror says so',function(){is(o.againSent,1);is(o.mirrorOn,{granted:1})});
  t('shared patterns: the old bare true still reads as yes',function(){is(o.legacy,true)});
  t('shared patterns: yes and no are stamped values, and no reads as off',function(){
    is(o.yes.v,'yes');ok(o.yes.at>0,'no time on yes');
    is(o.no.rec&&o.no.rec.v,'no');ok(o.no.rec&&o.no.rec.at>0,'no time on no');is(o.no.on,false);
  });
  t('shared patterns: the later answer wins, no included',function(){is(o.researchSync,['no','no'])});
  t('no page errors',function(){is(o.errors,[])});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
