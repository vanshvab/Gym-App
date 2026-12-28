/* OVERHUMAN — a pregnancy and the cycle's consent, through the running app and the REAL Worker (28 Dec)

   The cycle's yes of wording 1 named periods, logged days, symptoms, tests, temperature and how she feels. It did not
   name a pregnancy, so before one is kept in the account she is asked again (GDPR Art. 9(2)(a): explicit and specific):
     she agreed under 1 and taps the switch «Pregnancy»  → the question, in its sheet, before anything is written
       «Keep with my account»  → the consent is stored as version 2, her word is in the account's cycle
       «On this phone only»    → the consent is withdrawn, the account holds no cycle and no word of it, the phone holds both
     she agreed under 2                                   → nothing is asked; the switch writes at once
     she agreed under 1 and a file's mark is already there → asked at the start
     node test/pregnancy-consent.test.js */
const {boot,must}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
async function world(name,v,seed){
  const W=await H.boot(), a=W.user(name,name);
  W.DB.db.prepare('INSERT INTO consents (user_id,kind,granted,at,v) VALUES (?,?,1,1,?)').run(a.id,'cycle',v);
  const p=await boot({wire:pg=>wire(pg,W),lang:'en',seed:'lifter',state:SIGNIN(a)+"ST.profile.sex='f';save();"});
  if(!p)return null;
  await p.page.reload({waitUntil:'load'});
  await p.page.waitForFunction(()=>CL().consent&&CL().consent.cycle&&CL().consent.cycle.granted===true,null,{timeout:10000});
  await p.page.evaluate("setCycle(true);addPeriod('2026-11-14');"+(seed||''));
  await p.page.evaluate("syncNow(true)");await p.page.waitForTimeout(900);
  const stored=()=>{const r=W.DB.db.prepare('SELECT enc FROM user_state WHERE user_id=?').get(a.id);if(!r)return'';
    const d=W.DB.db.prepare('SELECT data FROM user_state_parts WHERE user_id=? ORDER BY part').all(a.id).map(x=>x.data).join('');
    return r.enc==='gzip64'?require('zlib').gunzipSync(Buffer.from(d,'base64')).toString():d};
  const row=()=>W.DB.db.prepare("SELECT granted,v FROM consents WHERE user_id=? AND kind='cycle'").get(a.id)||null;
  const sw=async()=>{await p.screen("if(SHEET)closeSheet();NAV=[{screen:'settings'},{screen:'setHealth'}]",'#view [data-cycle="pg"]');await p.page.click('#view [data-cycle="pg"]');await p.page.waitForTimeout(300)};
  const sheet=()=>p.page.evaluate(()=>{const s=document.querySelector('#scrim .cnsheet');const d=s&&s.querySelector('details');return s?{kind:s.getAttribute('data-consent'),again:s.hasAttribute('data-again'),text:s.innerText,more:!!(d&&d.open)}:null});
  must(/2026-11-14/.test(stored()),'ASSUMPTION BROKEN: her cycle is not in the account to begin with');
  return{W,a,p,stored,row,sw,sheet,end:async()=>{await p.browser.close();p.srv.close()}};
}
(async()=>{
  let X=await world('anna','1');
  if(!X){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  await t('a yes under wording 1: the switch asks first, and nothing is written while the question stands',async()=>{
    await X.sw();
    const s=await X.sheet();
    is([s&&s.kind,s&&s.again],['cycle',true]);
    must(/pregnancy/i.test(s.text)&&/Friends do not see it/.test(s.text)&&/whole cycle leaves the account/.test(s.text)&&!s.more,'the question does not name what is new: '+s.text);
    is(await X.p.page.evaluate("[PRIV.pg,pregNow()]"),[null,false]);
    must(!/"pg"/.test(X.stored()),'her word is in the account before her answer');
  });
  await t('«Keep with my account»: version 2 is stored, the switch is on and her word is in the account\'s cycle',async()=>{
    await X.p.page.click('#scrim .cnsheet [data-yes]');
    await X.p.page.waitForFunction(()=>PRIV.pg&&PRIV.pg.on===true,null,{timeout:8000});
    is(X.row(),{granted:1,v:'2'});
    await X.p.page.evaluate("syncNow(true)");await X.p.page.waitForTimeout(900);
    const st=JSON.parse(X.stored());
    is([st.cycle&&st.cycle.pg&&st.cycle.pg.on,/"pg"|preg/i.test(JSON.stringify(Object.assign({},st,{cycle:null})))],[true,false],'in the cycle and nowhere else');
    /* and now nothing is asked: off writes at once */
    await X.sw();is([await X.sheet(),await X.p.page.evaluate("PRIV.pg.on")],[null,false]);
  });
  await X.end();

  X=await world('nina','1');
  await t('«On this phone only»: the consent is withdrawn, the account has no cycle and no word of it, the phone keeps both',async()=>{
    await X.sw();must(await X.sheet(),'ASSUMPTION BROKEN: not asked');
    await X.p.page.click('#scrim .cnsheet [data-no]');
    await X.p.page.waitForFunction(()=>PRIV.pg&&PRIV.pg.on===true,null,{timeout:8000});
    is(X.row().granted,0);
    await X.p.page.evaluate("ST.profile.name='Nina';save();syncNow(true)");await X.p.page.waitForTimeout(900);
    const j=X.stored();
    must(/Nina/.test(j),'ASSUMPTION BROKEN: nothing was pushed after the answer, so this proves nothing');
    must(!/2026-11-14/.test(j)&&!/"pg"|preg/i.test(j),'the account still holds the cycle or her word');
    is(await X.p.page.evaluate("[PRIV.periods,PRIV.pg.on,pregNow(),privLocal()]"),[['2026-11-14'],true,true,true]);
  });
  await X.end();

  X=await world('olha','1',"PRIV.preg['2026-11-14']=true;psave();");
  await t('a yes under wording 1 with a file\'s mark already in the records: asked at the start',async()=>{
    await X.p.page.reload({waitUntil:'load'});
    await X.p.page.waitForSelector('#scrim .cnsheet[data-consent="cycle"][data-again]',{timeout:10000});
    /* meanwhile the server kept the new mark out of the account, and the phone still has it */
    must(!/"preg":true/.test(X.stored()),'a new mark reached the account under wording 1');
    is(await X.p.page.evaluate("PRIV.preg"),{'2026-11-14':true},'the phone lost its mark');
    await X.p.page.click('#scrim .cnsheet [data-yes]');
    await X.p.page.waitForFunction(()=>CL().consent.cycle.v==='2',null,{timeout:8000});
    is(X.row(),{granted:1,v:'2'});
    await X.p.page.reload({waitUntil:'load'});await X.p.page.waitForTimeout(1500);
    is(await X.sheet(),null,'asked again after the answer');
  });
  await X.end();

  X=await world('ira','2');
  await t('a yes under wording 2: nothing is asked',async()=>{
    await X.sw();is([await X.sheet(),await X.p.page.evaluate("PRIV.pg&&PRIV.pg.on")],[null,true]);
  });
  await X.end();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
