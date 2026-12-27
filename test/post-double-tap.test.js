/* OVERHUMAN — double tap on a friend's open workout likes all of it, and the workout is shown short (Ivan, 27 Dec: «по
   даблтапу повинно лайкатись весь воркаут, щоб не тягнутися до лайку зверху… їх треба показувати коротшими»). The running
   app (test/probe.js, a touch phone) talks to the REAL Worker over the real schema (test/worker-harness.js).

   WHAT THIS CHECKS
     - a double tap on the figures, on a movement's row and on an open movement's sets likes the workout, and the row does
       not open or close from it; a second double tap does not unlike;
     - a double tap on the heart, «N more», a comment or the comment field is never this like;
     - one tap on a row opens its sets, another closes them, and likes nothing; «N more» shows every movement;
     - a heart shows under the finger and is gone after; with the page scrolled down too. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.feedVis={v:'all',at:1};`;

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
  const P=await boot({wire:pg=>wire(pg,W),lang:'uk',seed:'lifter',state:SIGNIN(ivan),page:{hasTouch:true}});
  if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
  const pay=await P.value("(function(){const s=ST.sessions.slice().sort((a,b)=>b.entries.length-a.entries.length)[0];const p=toPayload(s);p.id='m-'+s.id;p.date=today();return p})()");
  await W.call('POST','workouts',{workouts:[pay]},masha);
  await W.call('POST','comments',{workout_id:pay.id,body:'Good one'},masha);
  const mine=()=>W.DB.db.prepare('SELECT COUNT(*) AS n FROM likes WHERE workout_id=? AND user_id=?').get(pay.id,ivan.id).n;
  const wipe=()=>W.DB.db.prepare('DELETE FROM likes WHERE workout_id=?').run(pay.id);
  const open=async()=>{
    await P.screen("TAB='me';CHAT=null;CREWDATA={};CREWBUSY={};POST=null;NAV=[{screen:'post',params:{id:'"+pay.id+"'}}]",'.pd');
    await P.page.waitForSelector('.pd-exh',{timeout:8000});await P.page.waitForTimeout(400);
  };
  const see=()=>P.value("({on:document.querySelector('.k-titler .fact').getAttribute('aria-pressed'),ex:document.querySelectorAll('.pd-ex').length,open:[...document.querySelectorAll('.pd-exh')].map(e=>e.getAttribute('aria-expanded')).join(),pops:document.querySelectorAll('.pd-pop').length})");
  const twice=async(sel,wait)=>{
    await P.page.locator(sel).first().evaluate(e=>e.scrollIntoView({block:'center'}));await P.page.waitForTimeout(150);
    const b=await P.page.locator(sel).first().boundingBox(), x=b.x+b.width/2, y=b.y+b.height/2;
    await P.page.touchscreen.tap(x,y);await P.page.touchscreen.tap(x,y);
    const at=await see();await P.page.waitForTimeout(wait||1000);return{at:at,end:await see(),n:mine()};
  };
  const n=pay.payload.exercises.length;

  await open();
  const first=await see();
  t('the workout opens short: three movements of '+n+', every one closed',function(){ok(n>3);is([first.ex,first.open],[3,'false,false,false'])});
  const fig=await twice('.pd .fcols');
  t('a double tap on the figures likes the workout; a heart shows under the finger and goes',function(){
    is([fig.end.on,fig.n],['true',1]);is([fig.at.pops,fig.end.pops],[1,0]);
  });
  const again=await twice('.pd .fcols');
  t('a second double tap does not unlike',function(){is([again.end.on,again.n],['true',1])});

  wipe();await open();
  const row=await twice('.pd-exh');
  t('a double tap on a movement likes the workout and does not open the movement',function(){is([row.end.on,row.n,row.end.open],['true',1,'false,false,false'])});

  wipe();await open();
  await P.page.locator('.pd-exh').first().tap();await P.page.waitForTimeout(500);
  const one=await see(), sets=await P.value("document.querySelectorAll('.pd .hsr').length");
  t('one tap on a movement opens its sets and likes nothing',function(){is([one.open,one.on,mine()],['true,false,false','false',0]);is(sets,pay.payload.exercises[0].rows.length)});
  const inside=await twice('.pd .hsr');
  t('a double tap on the open sets likes the workout and leaves them open',function(){is([inside.end.on,inside.n,inside.end.open],['true',1,'true,false,false'])});
  await P.page.locator('.pd-exh').first().tap();await P.page.waitForTimeout(500);
  const shut=await see();
  t('one more tap closes them',function(){is(shut.open,'false,false,false')});

  wipe();await open();
  await P.page.locator('.pd-more').tap();await P.page.waitForTimeout(300);
  const all=await see();
  t('«N more» shows every movement and likes nothing',function(){is([all.ex,mine()],[n,0])});
  const deep=await twice('.pd-ex:last-child .pd-exh');
  t('scrolled down, with the heart out of sight, a double tap still likes and shows a heart',function(){is([deep.end.on,deep.n,deep.at.pops],['true',1,1])});

  wipe();await open();
  const com=await twice('.pd-com p'), field=await twice('#pd_comm');
  t('a double tap on a comment or in the comment field likes nothing',function(){is([com.n,field.n,field.end.on],[0,0,'false'])});

  /* a drag that ends on the workout is no tap */
  await open();
  await P.page.evaluate(()=>{const e=document.querySelector('.pd .fcols'),b=e.getBoundingClientRect();
    const f=(k,y)=>e.dispatchEvent(new PointerEvent(k,{bubbles:true,isPrimary:true,clientX:b.x+20,clientY:b.y+y}));
    f('pointerdown',5);f('pointerup',60);f('pointerdown',5);f('pointerup',60)});
  await P.page.waitForTimeout(500);
  const drag=await see();
  t('two quick drags are not a double tap',function(){is([drag.on,mine()],['false',0])});

  t('no page errors',function(){is(P.errors.slice(0,3),[])});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
