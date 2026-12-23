/* OVERHUMAN — food search says when the shop database could not be asked
   (design audit V5)

   What Ivan saw: with no network, or when Open Food Facts errored, the search
   said "nothing in the shop database — try writing it differently", as if the
   product did not exist. The person rewrote the query instead of learning that
   there was no connection.

   Open Food Facts is reached cross-origin, so page.route answers for it here:
   a refused connection, a 503, a request that never answers, a real empty
   answer, and the recorded real products (test/fixtures/real). The query is
   Cyrillic, so USDA (English queries only) is not involved.

     node test/food-search-net.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P, asked=0, answer=r=>r.abort();      // answer: what the shop database says now, set by serve()
  try{P=await boot({lang:'en',seed:'lifter',wire:pg=>pg.route(/openfoodfacts/,r=>{asked++;answer(r)})})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, v=e=>P.value(e);
  const S={};   // strings as the app has them, read once, compared below
  Object.assign(S,await pg.evaluate(()=>({off:t('food.searchOffline'),down:t('food.searchDown')})));
  async function serve(fn){asked=0;answer=fn}
  /* Type a query the way a person does and wait for the status line. */
  async function search(q,ms){
    await pg.evaluate(()=>{NAV=[];setTab('food');openSearch('food')});await pg.waitForTimeout(200);
    await pg.fill('#sq','');await pg.type('#sq',q);
    await pg.waitForTimeout(ms||1500);
    return{stat:await v("($('#sstat')||{}).textContent||''"),rows:await v("document.querySelectorAll('#slive .frow, #slive [data-pick], #slive button').length")};
  }
  const Q='сирок';

  await t('connection refused: says the database is not answering, not "nothing"',async()=>{
    await serve(r=>r.abort('connectionrefused'));
    const r=await search(Q);
    eq(r.stat.trim(),S.down); if(asked<2)throw new Error('both endpoints should be tried, asked '+asked);
  });
  await t('a 503 from both endpoints: the same',async()=>{
    await serve(r=>r.fulfill({status:503,body:'busy'}));
    eq((await search(Q)).stat.trim(),S.down);
  });
  await t('an answer that never comes: the same, after the wait runs out',async()=>{
    await pg.evaluate(()=>{FOOD_NET_MS=400});
    await serve(()=>{});
    eq((await search(Q,2200)).stat.trim(),S.down);
    await pg.evaluate(()=>{FOOD_NET_MS=10000});
  });
  await t('the phone offline: says so and asks nobody',async()=>{
    await serve(r=>r.abort('internetdisconnected'));
    await pg.context().setOffline(true);
    const r=await search(Q);
    await pg.context().setOffline(false);
    eq(r.stat.trim(),S.off); eq(asked,0,'requests');
  });
  await t('a real empty answer still says nothing was found',async()=>{
    await serve(r=>r.fulfill({status:200,contentType:'application/json',
      body:JSON.stringify(/search\.openfoodfacts/.test(r.request().url())?{hits:[],count:0,page:1}:{products:[],count:0})}));
    const s=(await search(Q)).stat.trim();
    if(!s||s===S.down||s===S.off)throw new Error('expected the nothing-found line, got '+JSON.stringify(s));
  });
  await t('recorded real products are listed, with no warning',async()=>{
    const hits=Object.values(OFF).slice(0,5);
    await serve(r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({hits,count:hits.length,page:1})}));
    const r=await search(Q);
    eq(r.stat.trim(),''); if(r.rows<5)throw new Error('only '+r.rows+' rows listed');
  });
  await t('the new endpoint down, the old one answering: products, no warning',async()=>{
    const products=Object.values(OFF).slice(0,3);
    await serve(r=>/search\.openfoodfacts/.test(r.request().url())?r.fulfill({status:502,body:''})
      :r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({products,count:3})}));
    const r=await search(Q);
    eq(r.stat.trim(),''); if(r.rows<3)throw new Error('only '+r.rows+' rows listed');
  });
  await t('both lines read the same in Ukrainian and English, each in its own language',async()=>{
    const both=await pg.evaluate(()=>{const o={};for(const l of ['en','uk']){ST.settings.lang=l;o[l]=[t('food.searchOffline'),t('food.searchDown')]}ST.settings.lang='en';return o});
    if(both.en.some(x=>/[а-яіїєґ]/i.test(x)))throw new Error('Cyrillic in English: '+both.en);
    if(both.uk.some(x=>!/[а-яіїєґ]/i.test(x)))throw new Error('Ukrainian line not in Ukrainian: '+both.uk);
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
