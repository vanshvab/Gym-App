/* OVERHUMAN — "«Йду» is tapped and nothing happens" (7 Dec, seen live):
   Marko invited Daryna to a joint workout (Друзі → Разом); on Daryna's phone the
   card was there, but «Йду» changed nothing and said nothing, and Marko's card kept
   saying «Поки ніхто не підтвердив · запрошено 1».

   The running app on two phones, talking to the REAL Worker over the real
   schema (every /api/ call goes to worker/index.js through
   test/worker-harness.js). The guest taps the buttons the way a person does.

   WHAT THIS CHECKS
     - «Йду» on the guest's card is stored, the card says so, and the host's
       card names the guest among those going;
     - «Не зможу» changes it back to declined, for both;
     - when the server refuses, the guest sees a toast with the reason — never
       silence.

   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W,calls,override){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    calls.push(init.method+' '+u.pathname);
    if(override&&override.fn){const o=override.fn(init.method,u.pathname);if(o)return route.fulfill(o)}
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
const CARDS="TAB='crew';crewSet('invites');CREWDATA={};NAV=[]";
const statusOf=(W,who)=>(W.DB.db.prepare("SELECT g.status FROM invite_guests g JOIN users u ON u.id=g.user_id WHERE u.handle=?").get(who)||{}).status;

(async function(){
  const W=await H.boot();
  const host=W.user('marko','Marko'), guest=W.user('daryna','Daryna');
  await W.call('POST','friends/request',{handle:'daryna'},host);
  await W.call('POST','friends/respond',{handle:'marko',accept:true},guest);
  const made=await W.call('POST','invites',{starts_at:Date.now()+20*3600*1000,place:'Skyfitness',guests:['daryna']},host);
  ok(made.status===200,'the invitation was made: '+made.status+' '+JSON.stringify(made.data));

  const lang=process.env.LANG_T||'uk';
  const bc=[], refuse={};
  const B=await boot({wire:pg=>wire(pg,W,bc,refuse),lang,seed:'none',state:SIGNIN(guest),page:{hasTouch:true,isMobile:true}});
  if(!B){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const cdp=await B.page.context().newCDPSession(B.page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  /* As a person does it: the finger scrolls the list to the card, lifts, and
     taps the button straight away (well inside 300 ms). */
  const tap=async function(st){
    const sel='button[onclick*="respondInvite"][onclick*="\''+st+'\'"]';
    await B.page.waitForSelector(sel,{timeout:8000});
    await B.page.waitForTimeout(400);
    await touch('touchStart',200,600);await touch('touchMove',200,560);await touch('touchMove',200,520);await touch('touchEnd');
    await B.page.waitForTimeout(80);
    await B.page.tap(sel);
  };

  await B.screen(CARDS,'.crewseg');
  await tap('going');
  await B.page.waitForFunction(()=>document.querySelector('.pill.ok'),null,{timeout:8000}).catch(()=>{});
  const going=statusOf(W,'daryna'), pillGoing=await B.value("!!document.querySelector('.pill.ok')");
  t('«Йду» right after a scroll is stored and the guest card says so',function(){
    ok(bc.includes('POST /api/invites/respond'),'the tap sent nothing: '+bc.join(', '));
    is(going,'going','stored status');
    ok(pillGoing,'the card still waits');
  });

  const ac=[];
  const A=await boot({wire:pg=>wire(pg,W,ac),lang,seed:'none',state:SIGNIN(host)});
  await A.screen(CARDS,'.crewseg');
  await A.page.waitForFunction(()=>/Daryna/.test((document.querySelector('#app')||document.body).textContent),null,{timeout:8000}).catch(()=>{});
  const hostSees=await A.value("document.body.textContent");
  t('the host sees the guest among those going',function(){
    ok(/Йдуть: Daryna|Going: Daryna/.test(hostSees),'the host card does not name the guest');
  });

  await tap('declined');
  await B.page.waitForFunction(()=>document.querySelector('.pill.bad'),null,{timeout:8000}).catch(()=>{});
  const declined=statusOf(W,'daryna'), pillNo=await B.value("!!document.querySelector('.pill.bad')");
  t('«Не зможу» turns it into declined',function(){
    is(declined,'declined','stored status');
    ok(pillNo,'the card does not say declined');
  });

  refuse.fn=(m,p)=>m==='POST'&&p==='/api/invites/respond'?{status:404,headers:{'content-type':'application/json'},body:JSON.stringify({error:'Запрошення не знайдено'})}:null;
  await tap('going');
  const said=await B.page.waitForFunction(()=>{const e=document.querySelector('#island');return e&&/не знайдено|not found/i.test(e.textContent)?e.textContent.trim():''},null,{timeout:5000}).then(h=>h.jsonValue()).catch(()=>'');
  t('a refusal is said to the guest, not swallowed',function(){
    ok(/не знайдено|not found/i.test(said),'toast: '+JSON.stringify(said));
  });

  await A.close();await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
