/* OVERHUMAN — "Look it up" and the safety block, through the running app.

   Ivan, 7 Dec: "if people do it, let them do it right, so they do not harm
   themselves" — and no dose, ever, for a prescription or unapproved compound.
   Four things a person does, expected values from the rules and the labels:
   1. Signed out, types "Reta", taps Look it up → recognised from the app's own
      list: "Досліджуваний засіб, не схвалений", the form becomes Injection,
      the schedule is NOT touched (still Every day), the dose field says
      "Від лікаря" (under the heading Доза) and stays empty, the red flags, the grey-market line
      and the Lilly / Drugs.com sources are shown. Saved with its class.
   2. Signed in, types "Vitamin K2" → the real Worker asks Claude (stood in at
      the network edge, Anthropic's reply format). The request carries the
      name and nothing else — not "Ozempic", already in the list, not the
      handle. Supplement, capsule, daily: those two are filled in.
   3. Claude slips a dose into the sentence → the Worker refuses it; the
      screen shows "nothing reliable found" and fills in nothing.
   4. On Reta's screen the person ticks "severe stomach pain" → "this is a
      reason to see a doctor today" there and on the day card, still there
      after a real reload; untick → gone.
   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    const b=q.postData(); if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const EMPTY="ST.supps={stack:[],log:{},custom:[]};";
const read=p=>p.page.evaluate(()=>{const q=s=>document.querySelector(s);return{
  badge:(q('.sobadge')||{}).textContent||'',form:(q('input[name="so_form"]:checked')||{}).value,kind:(q('input[name="so_kind"]:checked')||{}).value,
  every:(q('#so_every')||{}).value,amt:q('#so_amt').value,ph:q('#so_amt').placeholder,red:!!q('.sosafe-red'),grey:!!q('.sogrey'),
  src:[...document.querySelectorAll('.sosrc a')].map(a=>new URL(a.href).host),look:(q('#so_look')||{}).textContent||''}});

(async function(){
  /* 1. signed out, a known name */
  const p=await boot({lang:'uk',seed:'lifter',state:EMPTY});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const o={};
  await p.screen("closeSheet();NAV=[];TAB='food';render();suppOwn()",'.soform');
  await p.page.fill('#so_n','Reta');
  await p.page.click('.solookrow button');
  await p.page.waitForSelector('.sobadge');
  o.known=await read(p);
  await p.page.fill('#so_t0','09:00');
  await p.page.click('[data-save]');
  o.saved=await p.value("(function(){var d=suppCustom()[0];return d&&{info:d.info,amount:d.amount,kind:d.sched.kind}})()");
  /* 4. the diary on its screen, the card, a reload */
  const id=await p.value("suppCustom()[0].id");
  await p.screen("suppOwn('"+id+"')",'#so_fx');
  await p.page.click('#so_fx .sofx.red >> nth=0');
  o.fxNow=await p.page.evaluate(()=>!!document.querySelector('#so_fx .sored'));
  o.dirty=await p.page.evaluate(()=>!document.querySelector('[data-save]').classList.contains('k-idle'));
  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
  await p.screen("closeSheet();NAV=[];TAB='food';FDAY=null",'.spcard');
  o.card=await p.page.evaluate(()=>[...document.querySelectorAll('.spwarn')].map(e=>e.textContent).join(' | '));
  await p.screen("suppOwn('"+id+"')",'#so_fx');
  await p.page.click('#so_fx .sofx.red.on');
  await p.screen("closeSheet();NAV=[];TAB='food';FDAY=null",'.spcard');
  o.cardAfter=await p.page.evaluate(()=>[...document.querySelectorAll('.spwarn')].map(e=>e.textContent).join(' | '));
  o.clean1=p.clean();o.err1=p.errors;
  await p.close();

  /* 2 and 3. signed in, the real Worker, Claude at the network edge */
  const sent=[];let claudeSays='';
  const W=await H.boot({env:{AI_IMPORT_KEY:'k',AI_IMPORT_MODEL:'claude-haiku-5-5'},net:async(url,init)=>{
    sent.push({url:String(url),body:String(init&&init.body||'')});
    return new Response(JSON.stringify({content:[{type:'text',text:claudeSays}],usage:{input_tokens:300,output_tokens:80}}),{status:200,headers:{'content-type':'application/json'}});
  }});
  const ivan=W.user('ivan','Ivan');
  const q=await boot({lang:'uk',seed:'lifter',state:EMPTY+SIGNIN(ivan)+
    "suppSaveCustom({n:'Ozempic',amount:null,unit:'mg',form:'injection',sched:{kind:'every',every:7,start:today()},times:['09:00'],info:{cls:'glp1',status:'rx'}});"});
  await wire(q.page,W);
  claudeSays=JSON.stringify({what:'Вітамін K2 (менахінон), жиророзчинний вітамін.',cls:'vitamin',status:'supplement',evidence:'moderate',form:'capsule',sched:'daily',side:[]});
  await q.screen("closeSheet();NAV=[];TAB='food';render();suppOwn()",'.soform');
  await q.page.click('label:has(#so_form_powder)');
  await q.page.fill('#so_n','Vitamin K2');
  await q.page.click('.solookrow button');
  await q.page.waitForSelector('.sobadge',{timeout:8000});
  o.ai=await read(q);
  o.req=sent.filter(s=>/anthropic/.test(s.url)).map(s=>s.body);
  /* 3. a dose slipped in */
  claudeSays=JSON.stringify({what:'Пептид, колють 2 мг на тиждень.',cls:'peptide',status:'unapproved',evidence:'weak',form:'injection',sched:'weekly',side:[]});
  await q.screen("closeSheet();NAV=[];TAB='food';render();suppOwn()",'.soform');
  await q.page.fill('#so_n','Foo-peptide');
  await q.page.click('.solookrow button');
  await q.page.waitForFunction(()=>/надійного|недоступний/.test(document.querySelector('#so_look').textContent),null,{timeout:8000});
  o.dose=await read(q);
  o.clean2=q.clean();o.err2=q.errors;
  await q.close();

  t('a known name signed out: investigational, not approved',function(){is(o.known.badge,'Досліджуваний засіб, не схвалений')});
  t('the form is set to Injection; the schedule is not touched',function(){is(o.known.form,'injection');is(o.known.kind,'daily')});
  t('the dose stays empty and says it comes from the doctor',function(){is(o.known.amt,'');is(o.known.ph,'Від лікаря')});
  t('red flags, the grey-market line and the status sources are shown',function(){
    ok(o.known.red&&o.known.grey,'red '+o.known.red+' grey '+o.known.grey);
    ok(o.known.src.includes('lilly.com')&&o.known.src.includes('www.drugs.com'),o.known.src.join(','));
  });
  t('saved with its class and status, and no dose',function(){is(o.saved,{info:{cls:'glp1',status:'investigational'},amount:null,kind:'daily'})});
  t('a red flag ticked: "a reason to see a doctor" on the screen, without touching the form',function(){ok(o.fxNow);ok(!o.dirty,'the form became dirty')});
  t('…and on the day card after a real reload; unticked, it is gone',function(){
    ok(/Reta.*привід звернутись до лікаря/.test(o.card),o.card);ok(!/привід звернутись/.test(o.cardAfter),o.cardAfter);
  });
  t('signed in: the AI answer is shown as from AI, supplement, and fills in capsule and daily',function(){
    is(o.ai.badge,'Добавка');ok(/Від AI/.test(o.ai.look),o.ai.look);is(o.ai.form,'capsule');is(o.ai.kind,'daily');ok(!o.ai.red,'no class, no red flags');
  });
  t('only the name went to Claude: not the other item in the list, not the handle',function(){
    is(o.req.length,1);ok(o.req[0].includes('Vitamin K2'),'the name');
    ok(!/Ozempic|ivan/i.test(o.req[0]),'something else rode along');
  });
  t('a dose in the AI answer: nothing shown from it, nothing filled in',function(){
    ok(!/2 мг/.test(o.dose.look),o.dose.look);is(o.dose.badge,'');is(o.dose.form,'capsule');is(o.dose.amt,'');
  });
  t('no page errors',function(){ok(o.clean1&&o.clean2,o.err1.concat(o.err2).join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
