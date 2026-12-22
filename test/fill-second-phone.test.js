/* OVERHUMAN — "Fill the rest of the day" on a second phone (ui/day-fill.js)

   A look at the block of 22 Dec merged phone A's state into an empty phone by
   hand and no block appeared. Here it goes the way it does for a person: the
   real app, the real Worker and the real schema. Phone A sets the yogurt to
   200 g and unfolds the block; phone B is another install signed in to the
   same account. B pulls, opens Add food, reloads and opens it again: the same
   foods with the same grams, unfolded. Once with nothing on B (the account's
   copy is taken whole), once with a food logged and targets of its own on B
   (the two are merged).

     node test/fill-second-phone.test.js                                       */
const H=require('./worker-harness.js');
const {boot}=require('./probe.js');
const {DFILL_SEED,GOALS}=require('./day-fill-seed.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const wire=W=>async page=>{await page.route('**/api/**',async route=>{
  const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, body=q.postData();
  if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
  const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), hdr={};
  res.headers.forEach((v,k)=>{hdr[k]=v});
  await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())})})};
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};CL().consent={sync:{granted:true,at:Date.now()}};`;
const NOW='2026-12-21T16:10:00';
/* What Add food shows: the rows with their grams, or null with no block. */
const shown=()=>{if(SHEET)closeSheet();NAV=[];TAB='food';FDAY=null;render();addAt(null);
  const c=document.getElementById('dfcard'); if(!c)return null;
  return{open:c.classList.contains('open'),rows:[...c.querySelectorAll('.dfr')].map(r=>r.querySelector('.dfnm').textContent+' '+r.querySelector('.dfg').textContent)}};

(async()=>{
  const W=await H.boot({}), u=W.user('ivan','Ivan');
  const a=await boot({lang:'en',seed:'lifter',clock:NOW,wire:wire(W),
    state:SIGNIN(u)+"ST.food.log=[];"+DFILL_SEED+";setManualTargets("+JSON.stringify(GOALS)+");save();"});
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  let want;
  try{
    want=await a.page.evaluate(f=>{const p=dfillPlan(today()),y=p.rows.find(r=>/yogurt/i.test(r.name));dfillSetGrams(y.k,200);viewSet('fill.open','1');save();return new Function('return ('+f+')()')()},shown.toString());
    await a.page.evaluate(()=>syncNow(false));
  }finally{await a.close()}
  if(!want||!want.open||!want.rows.some(r=>/yogurt.* 200\s/i.test(r)))throw new Error('ASSUMPTION BROKEN: phone A shows '+JSON.stringify(want));
  if(!W.DB.db.prepare('SELECT rev FROM user_state').all().length)throw new Error('ASSUMPTION BROKEN: phone A sent nothing');

  const CASES=[['with nothing on it yet',''],
    ['with a water glass and a target of its own, so the two are merged',"setManualTargets({kcal:1900,p:120,c:200,f:60});ST.water=Object.assign({},ST.water,{on:true,goal:2000});"]];
  for(const [name,own] of CASES)await t('a second phone '+name+' shows the same set, unfolded, after the sync and after a reload',async()=>{
    const b=await boot({lang:'en',seed:'none',clock:NOW,state:SIGNIN(u)+own+'save();',wire:wire(W)});
    try{
      await b.page.evaluate(()=>syncNow(true));
      await b.page.waitForFunction(()=>ST.food.log.length>50,null,{timeout:15000});
      is(await b.page.evaluate(shown),want,'after the sync: ');
      await b.page.reload({waitUntil:'load'});await b.page.waitForFunction(()=>typeof ST!=='undefined'&&ST.food.log.length>50);
      is(await b.page.evaluate(shown),want,'after a reload: ');
    }finally{await b.close()}
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));console.log('\n0 passed, 1 failed');process.exit(1)});
