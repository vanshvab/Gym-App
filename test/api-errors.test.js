/* Every way a request to the server can fail is said in a sentence the person
   can act on, in their language — through the running app (test/probe.js) and
   its real fetch, with the network answered by Playwright.

   What it was written for (design audit, server and network states): with no
   connection fetch() throws "TypeError: Failed to fetch", and the screens that
   show `e.message` put that English line in front of a Ukrainian lifter; a
   server that hung kept a spinner forever; a 500 read "Внутрішня помилка" even
   in English; a 5xx and a person's own mistake looked the same. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};
function ok(c,m){if(!c)throw new Error(m||'not true')}
const CYR=/[А-Яа-яЇїІіЄєҐґ]/;

(async()=>{
  for(const lang of ['uk','en']){
    let P;
    /* No service worker: Playwright's route() cannot see a request the worker
       answers itself, and these are the network's answers, not the cache's. */
    try{P=await boot({lang,seed:'lifter',page:{serviceWorkers:'block'}})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ctx=pg.context();
    /* One route per case; the app asks /api/friends, as the friends tab does. */
    let reply=null;
    await pg.route('**/api/friends*',r=>reply(r));
    /* The test's own limit: a request that never settles must fail the test, not hang it. */
    const call=(opts)=>pg.evaluate(async o=>{
      const guard=new Promise(r=>setTimeout(()=>r({code:'NEVER SETTLED',msg:'still waiting after 6 s'}),6000));
      return Promise.race([guard,(async()=>{try{await api('friends',o||undefined);return{ok:true}}
        catch(e){return{name:e.name,code:e.code,status:e.status,msg:e.message}}})()]);},opts||null);
    const lang_ok=m=>lang==='en'?!CYR.test(m):CYR.test(m);

    await t(lang+': connection dropped → "cannot reach the server", in '+lang,async()=>{
      reply=r=>r.abort('internetdisconnected');
      const e=await call();
      ok(e.code==='unreachable',JSON.stringify(e)); ok(!/failed to fetch|typeerror/i.test(e.msg),e.msg); ok(lang_ok(e.msg),e.msg);
    });
    await t(lang+': the phone is offline → "you are offline, training is saved"',async()=>{
      await ctx.setOffline(true);
      try{const e=await call();ok(e.code==='offline',JSON.stringify(e));ok(lang_ok(e.msg),e.msg)}
      finally{await ctx.setOffline(false)}
    });
    await t(lang+': the server never answers → told so after the time limit, no endless spinner',async()=>{
      reply=()=>{};                                     // never fulfilled
      const t0=Date.now(), e=await call({timeout:400});
      ok(e.code==='timeout',JSON.stringify(e)); ok(Date.now()-t0<5000,'took '+(Date.now()-t0)+' ms'); ok(lang_ok(e.msg),e.msg);
    });
    await t(lang+': 503 with nothing said → "the server had a problem, not your doing"',async()=>{
      reply=r=>r.fulfill({status:503,body:''});
      const e=await call(); ok(e.code==='server'&&e.status===503,JSON.stringify(e)); ok(lang_ok(e.msg),e.msg);
    });
    await t(lang+': 500 "Внутрішня помилка" is not shown raw',async()=>{
      reply=r=>r.fulfill({status:500,contentType:'application/json',body:JSON.stringify({error:'Внутрішня помилка'})});
      const e=await call(); ok(e.code==='server',JSON.stringify(e)); ok(e.msg!=='Внутрішня помилка'&&lang_ok(e.msg),e.msg);
    });
    await t(lang+': a per-person limit (429 social.many) is a sentence in '+lang+', and the code stays',async()=>{
      reply=r=>r.fulfill({status:429,contentType:'application/json',body:JSON.stringify({error:'social.many'})});
      const e=await call(); ok(e.code==='social.many'&&e.status===429,JSON.stringify(e));
      ok(e.msg!=='social.many'&&lang_ok(e.msg)&&/later|пізніше/.test(e.msg),e.msg);
    });
    await t(lang+': a 502 the server explains keeps the server\'s explanation',async()=>{
      const said='Лист не вдалось надіслати. Це не твоя помилка — пошта застосунку не відповідає. Спробуй за кілька хвилин.';
      reply=r=>r.fulfill({status:502,contentType:'application/json',body:JSON.stringify({error:said})});
      const e=await call(); ok(e.status===502&&e.msg===said,JSON.stringify(e));
    });
    await t(lang+': a refusal keeps the server\'s words, in both shapes, with its code',async()=>{
      reply=r=>r.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'На цей запит вже відповіли'})});
      let e=await call(); ok(e.status===409&&e.msg==='На цей запит вже відповіли'&&e.code==='refused',JSON.stringify(e));
      reply=r=>r.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:{code:'bad_handle',message:'Handle taken'}})});
      e=await call(); ok(e.code==='bad_handle'&&e.msg==='Handle taken',JSON.stringify(e));
      /* A code sent as the whole error string is the code (screens branch on it: body-ai's 'bodyai.limit'). */
      reply=r=>r.fulfill({status:429,contentType:'application/json',body:JSON.stringify({error:'bodyai.limit'})});
      e=await call(); ok(e.code==='bodyai.limit'&&e.status===429,JSON.stringify(e));
    });
    await t(lang+': a request the screen cancels itself is left to the screen',async()=>{
      reply=()=>{};
      const e=await pg.evaluate(async()=>{const ac=new AbortController();const p=api('friends',{signal:ac.signal});ac.abort();
        try{await p;return{ok:true}}catch(e){return{name:e.name,code:e.code}}});
      ok(e.name==='AbortError'&&typeof e.code!=='string','the cancel itself, not one of api\'s codes: '+JSON.stringify(e));
    });
    await t(lang+': a good answer still comes back as data',async()=>{
      reply=r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({friends:[]})});
      ok((await call()).ok);
    });
    if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,2).join(' | '));fail++}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
