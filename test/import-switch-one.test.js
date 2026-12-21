/* Reading programs with AI has one switch, and the import's own question and the account agree with it.

   Since 21 Dec the Settings root has no Privacy panel (the coordinator's decision for Settings variant B+,
   Ivan: «Да, підходить тоді.»): everything that was on it lives in Settings › Access and privacy, so the
   «Read programs with AI» switch is now the Access one alone. What this file held stays held: the answer
   given at the import and the Access switch are one stamped record, and the account mirrors it.

   Before, the coordinator's decision (21 Dec), for Ivan's «доступи до AI мають бути… все дуже зручно і
   якісно розбито», kept two switches for it (Settings › Private and Access › AI › Programs and files); both
   read and write the one stamped record, ST.settings.aiImport = {v, at}, mirrored to the account as consent
   kind ai.import. The Private one is now that same Access switch (test/ui-inventory.renames.json).

   Expected (from that decision, not read off the code):
     - answered yes at the import: the Access switch shows on; switched off there and the app reopened: it
       shows off, the account's ai.import is off, and nothing goes to import/structure;
     - switched on in Access and the app reopened: it shows on, the account's ai.import is on;
     - there is one record: no ST.settings.aiFeat.import is ever written.
   Through the running app and the REAL Worker (every /api call handed to
   worker/index.js over the real schema), with a real reload. If Playwright is
   missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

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
/* Each switch the way its own screen draws it: its state as the person sees it. */
const ACCESS_SW='#view .swrow[onclick^="accFeatS"]';

async function run(){
  const W=await H.boot({net:async()=>{throw new Error('network unavailable in tests')},env:{AI_IMPORT_KEY:'sk-test',AI_PROVIDERS:'claude'}});
  const a=W.user('anna','Anna');
  const p=await boot({lang:'en',seed:'lifter',state:SIGNIN(a)});
  if(!p)return null;
  const calls=[]; await wire(p.page,W,calls);
  const ev=s=>p.page.evaluate(s);
  const srv=()=>{const r=W.DB.db.prepare("SELECT granted FROM consents WHERE user_id=? AND kind='ai.import'").get(a.id);return r?!!r.granted:null};
  const reopen=async()=>{await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);await ev('aiFeatSync()')};
  const sw=async(go,sel)=>{await ev(go);await p.page.waitForTimeout(250);return p.page.evaluate(s=>{const e=document.querySelector(s);return e?e.getAttribute('aria-checked'):'none'},sel)};
  const o={};

  await ev("consentLoad()");
  /* yes once, at the import's own question */
  await ev("piConsentYes()");
  /* off in Settings › Access and privacy › AI › Programs and files, by its switch */
  const ACC="NAV=[{screen:'settings'},{screen:'access'},{screen:'accDet',params:{k:'import'}}];render()";
  o.accessAtYes=await sw(ACC,ACCESS_SW);
  await p.page.click(ACCESS_SW);await p.page.waitForTimeout(400);
  await reopen();
  o.accessAfterSettingsOff=await sw(ACC,ACCESS_SW);
  o.serverAfterSettingsOff=srv();
  const n0=calls.filter(c=>c==='POST /api/import/structure').length;
  o.answerOff=await ev(`api('import/structure',{method:'POST',body:{kind:'auto',text:'Squat 3x5',images:[]}}).then(r=>r,e=>({code:e.code}))`);
  o.sentOff=calls.filter(c=>c==='POST /api/import/structure').length-n0;

  /* on in Access › AI › Programs and files, by its switch */
  await p.page.click(ACCESS_SW);await p.page.waitForTimeout(400);
  await reopen();
  o.settingsAfterAccessOn=await sw(ACC,ACCESS_SW);
  o.serverAfterAccessOn=srv();
  o.okAfterAccessOn=await ev("aiImportOk()");

  o.records=await ev("({imp:ST.settings.aiImport&&ST.settings.aiImport.v,feat:!!(ST.settings.aiFeat&&ST.settings.aiFeat.import)})");
  o.errors=p.errors.slice();
  await p.close();
  return o;
}

(async function(){
  const o=await run();
  if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
  t('yes at the import: the Access switch shows on',function(){is(o.accessAtYes,'true')});
  t('off in Access, the app reopened: the switch shows off',function(){is(o.accessAfterSettingsOff,'false')});
  t('off in Access: the account holds the same no',function(){is(o.serverAfterSettingsOff,false)});
  t('off: nothing goes to import/structure',function(){is([o.sentOff,o.answerOff&&o.answerOff.reason],[0,'consent'])});
  t('on in Access, the app reopened: the switch shows on and the import may read',function(){is([o.settingsAfterAccessOn,o.okAfterAccessOn],['true',true])});
  t('on in Access: the account holds the same yes',function(){is(o.serverAfterAccessOn,true)});
  t('one record: settings.aiImport, never a second one under aiFeat',function(){is(o.records,{imp:true,feat:false})});
  t('no page errors',function(){is(o.errors,[])});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
