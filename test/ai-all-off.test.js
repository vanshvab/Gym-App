/* «Усі AI-функції» off: nothing leaves the phone for any AI feature (data/ai-feat.js
   aiAllOff, over the account's `ai` consent) — through the running app and the REAL
   Worker (every /api call handed to worker/index.js over the real schema).

   Ivan, 20 Dec: «повинна бути якась загальна, виключити весь AI… кнопка, або щось
   таке. Якщо людина не хоче». The master is the account's own `ai` consent: one
   decision, kept apart from each feature's, so turning it on again brings every
   feature back exactly as it was.

   Expected (worked out from the agreed behaviour, not read off the code):
     - the AI consent withdrawn in the app, not one request leaves for the
       explanation, the swap, the label, the program import or the
       body-fat estimate; each answers the way its route refuses: {off, reason:
       'consent'}, and the body-fat estimate a 403 bodyai.consent;
     - the weekly report's schedule (ai/weekly-prefs) still goes: it reaches no model;
     - the per-feature answers are untouched while it is off;
     - given again, the swap turned off before stays off and the explanation goes.
   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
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
/* Each AI route the way its screen calls it; the answer or the error code. */
const CALL=(path,body)=>`api(${JSON.stringify(path)},{method:'POST',body:${JSON.stringify(body)}}).then(r=>({r:r}),e=>({code:e.code,status:e.status}))`;
const ROUTES=[['ai/explain',{brief:{k:'stall'},lang:'en'}],['ai/swap',{from:'bench',lang:'en',cands:[{id:'incline_db',why:['same','eq']},{id:'dips',why:['part']},{id:'pushup',why:['family']}]}],
  ['food/label',{image:'data:image/jpeg;base64,AAAA',step:1}],['import/structure',{kind:'auto',text:'Squat 3x5',images:[]}],
  ['ai/bodyfat-photo',{consent:true,now:{}}]];

async function run(){
  const W=await H.boot({net:async()=>{throw new Error('network unavailable in tests')},env:{AI_IMPORT_KEY:'sk-test',AI_PROVIDERS:'claude'}});
  const a=W.user('anna','Anna');                 // both consents given, the account every test starts from
  const calls=[];
  const p=await boot({wire:pg=>wire(pg,W,calls),lang:'en',seed:'lifter',state:SIGNIN(a)});
  if(!p)return null;
  const o={};
  const ev=s=>p.page.evaluate(s);
  const sent=path=>calls.filter(c=>c==='POST /api/'+path).length;

  /* Not read from the account yet: the phone's copy holds only the body-photo answer (as bfaiAgree leaves it
     before consentLoad). That is not a no — the request goes and the account, which said yes, answers
     (consent-withdraw.test.js went red when an unread answer counted as off). */
  await ev("CL().consent={sync:null,ai:null,bodyai:null}");
  const ex0=sent('ai/explain');
  await ev(CALL('ai/explain',{brief:{k:'stall'},lang:'en'}));
  o.unreadSent=sent('ai/explain')-ex0;
  await ev("consentLoad()");
  await ev("aiFeatSet('swap',false)");
  await ev("aiFeatSet('label',true)");
  o.before=await p.value("JSON.stringify(ST.settings.aiFeat)");

  /* «Усі AI-функції» off: the account's AI consent withdrawn, as its switch does it */
  await ev("consentSet('ai',false)");
  o.server=W.DB.db.prepare("SELECT granted FROM consents WHERE user_id=? AND kind='ai'").get(a.id);
  o.answers={};
  const total=()=>ROUTES.map(r=>sent(r[0])).reduce((x,y)=>x+y,0), off0=total();
  for(const [path,body] of ROUTES)o.answers[path]=await ev(CALL(path,body));
  o.sentOff=total()-off0;
  o.prefs=await ev(CALL('ai/weekly-prefs',{dow:0,hour:9,tz:'Europe/Oslo',at:Date.now()}));
  o.prefsSent=sent('ai/weekly-prefs');
  o.during=await p.value("JSON.stringify(ST.settings.aiFeat)");

  /* given again: each feature as it was */
  await ev("consentSet('ai',true)");
  o.after=await p.value("JSON.stringify(ST.settings.aiFeat)");
  const s0=sent('ai/swap'), e0=sent('ai/explain');
  o.swapAgain=await ev(CALL('ai/swap',{from:'bench',lang:'en',cands:[{id:'incline_db',why:['same','eq']},{id:'dips',why:['part']},{id:'pushup',why:['family']}]}));
  await ev(CALL('ai/explain',{brief:{k:'stall'},lang:'en'}));
  o.swapSent=sent('ai/swap')-s0; o.explainSent=sent('ai/explain')-e0;
  o.errors=p.errors.slice();
  await p.close();
  return o;
}

(async function(){
  const o=await run();
  if(!o){console.log('SKIP: playwright is not installed here');process.exit(0)}
  t('the switch withdraws the account\'s AI consent',function(){is(o.server,{granted:0})});
  t('off: not one request leaves for any AI feature',function(){is(o.sentOff,0,'requests left: '+JSON.stringify(o.answers))});
  t('off: each answers the way its route refuses',function(){
    for(const p of ['ai/explain','ai/swap','food/label','import/structure']){
      const r=o.answers[p]&&o.answers[p].r;is([r&&r.off,r&&r.reason],[true,'consent'],p);
    }
    is([o.answers['ai/bodyfat-photo'].code,o.answers['ai/bodyfat-photo'].status],['bodyai.consent',403],'ai/bodyfat-photo');
  });
  t('off: the weekly report\'s schedule still goes (it reaches no model)',function(){is(o.prefsSent,1)});
  t('off: each feature\'s own answer is untouched',function(){is(o.during,o.before)});
  t('on again: every feature exactly as it was',function(){is(o.after,o.before)});
  t('on again: the swap turned off before stays off, the explanation goes',function(){
    is(o.swapSent,0);is(o.swapAgain.r&&o.swapAgain.r.reason,'consent');is(o.explainSent,1);
  });
  t('an answer not read from the account yet is not a no: the request leaves',function(){is(o.unreadSent,1)});
  t('no page errors',function(){is(o.errors,[])});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
