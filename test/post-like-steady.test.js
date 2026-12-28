/* OVERHUMAN — the heart on a friend's workout does not move the screen (Ivan's recording, 27 Dec: every tap of the heart
   put a line «Подобається Ivan Shvab» above the buttons, the workout jumped down, and the next tap threw it back up; the
   heart itself looked the same liked and not). The running app (test/probe.js) talks to the REAL Worker over the real
   schema (test/worker-harness.js); the post is the lifter fixture's own session.

   WHAT THIS CHECKS
     - liking and unliking leave the heart, the first exercise and the comments exactly where they were, with nobody
       else's like and with somebody else's;
     - my own name is not in the line; the other person's stays, before, during and after;
     - the heart turns the liked colour (--bad) at the tap, not after the server, is filled with it, and is that colour
       still after the redraw; unliked it is not;
     - two quick taps are one like; the like is there when the post is opened again after a real reload;
     - a like the server refused goes back to an unpressed heart, on the workout and on the feed's card. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

let refuse=false, hold=0;
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    if(/\/likes$/.test(u.pathname)){
      if(refuse)return route.fulfill({status:500,contentType:'application/json',body:'{"error":"down"}'});
      if(hold)await new Promise(r=>setTimeout(r,hold));
    }
    const init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};ST.settings.feedVis={v:'all',at:1};`;
function look(){
  const top=s=>{const e=document.querySelector(s);return e?Math.round(e.getBoundingClientRect().top*10)/10:null};
  const h=document.querySelector('.k-titler .fact'), line=document.querySelector('.pd-likes');
  const probe=document.createElement('i');probe.style.color='var(--bad)';h.parentNode.appendChild(probe);
  const bad=getComputedStyle(probe).color;probe.remove();
  return{at:{heart:top('.k-titler .fact'),ex:top('.pd-ex'),comms:top('#pdcomms')},line:line?line.textContent:'',
    faces:line?line.querySelectorAll('.pd-faces>*').length:0,
    pressed:h.getAttribute('aria-pressed'),red:getComputedStyle(h).color===bad,full:getComputedStyle(h.querySelector('svg')).fill===bad,empty:getComputedStyle(h.querySelector('svg')).fill==='none'};
}

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), oleh=W.user('oleh','Oleh');
  for(const [a,b,bn] of [[ivan,masha,'masha'],[oleh,masha,'masha']]){
    await W.call('POST','friends/request',{handle:bn},a);
    await W.call('POST','friends/respond',{handle:a===ivan?'ivan':'oleh',accept:true},b);
  }
  const P=await boot({wire:pg=>wire(pg,W),lang:'uk',seed:'lifter',state:SIGNIN(ivan)});
  if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
  const pay=await P.value("(function(){const s=ST.sessions.slice().sort((a,b)=>b.entries.length-a.entries.length)[0];const p=toPayload(s);p.id='m-'+s.id;p.date=today();return p})()");
  await W.call('POST','workouts',{workouts:[pay]},masha);
  const mine=()=>W.DB.db.prepare('SELECT COUNT(*) AS n FROM likes WHERE workout_id=? AND user_id=?').get(pay.id,ivan.id).n;
  const HEART='.k-titler .fact';
  const open=async()=>{
    await P.screen("TAB='me';CHAT=null;CREWDATA={};CREWBUSY={};POST=null;NAV=[{screen:'post',params:{id:'"+pay.id+"'}}]",'.pd');
    await P.page.waitForSelector(HEART,{timeout:8000});await P.page.waitForTimeout(400);
  };
  const see=()=>P.page.evaluate(look);
  const tap=async()=>{await P.page.click(HEART);const at=await see();await P.page.waitForTimeout(900);return{at:at,end:await see()}};

  for(const other of [false,true]){
    const says=other?'Подобається Oleh':'', who=other?'somebody else liked it too':'nobody else liked it';
    if(other)await W.call('POST','likes',{workout_id:pay.id},oleh);
    await open();
    const a=await see();
    hold=300;const on=await tap();hold=0;
    const held=mine(), off=await tap();
    t(who+': the like is kept, then taken back',function(){is([a.pressed,on.end.pressed,off.end.pressed],['false','true','false']);is([held,mine()],[1,0],'on the server')});
    t(who+': nothing on the screen moves when I like and unlike',function(){
      ok(a.at.ex!=null&&a.at.comms!=null,'the workout is not on the screen');
      is(on.end.at,a.at,'after the like');is(off.end.at,a.at,'after the unlike');
    });
    t(who+': the line names other people only',function(){
      is([a.line,on.end.line,off.end.line],[says,says,says]);is([a.faces,on.end.faces],[other?1:0,other?1:0]);
    });
    t(who+': the heart is red at the tap and after it, filled, and an empty outline once unliked',function(){
      is([a.red,on.at.red,on.end.red,off.at.red,off.end.red],[false,true,true,false,false]);is([a.empty,on.at.full,on.end.full,off.end.empty],[true,true,true,true]);
    });
  }

  hold=300;await P.page.click(HEART);await P.page.click(HEART);await P.page.waitForTimeout(1000);hold=0;
  const twice=await see();
  t('two quick taps are one like',function(){is([twice.pressed,mine()],['true',1])});
  await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
  await open();
  const back=await see();
  t('opened again after a reload, the like is still there',function(){is([back.pressed,back.red,back.line],['true',true,'Подобається Oleh'])});

  await tap();
  refuse=true;const no=await tap();refuse=false;
  t('a like the server refused goes back',function(){is([no.end.pressed,no.end.red,mine()],['false',false,0])});

  await P.screen("TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};CREW='feed'",'.crewseg');
  const CARD='.fcard[data-w="'+pay.id+'"] .ffoot .fact';
  await P.page.waitForSelector(CARD,{timeout:8000});await P.page.waitForTimeout(400);
  refuse=true;await P.page.click(CARD);await P.page.waitForTimeout(900);refuse=false;
  const card=await P.page.evaluate(s=>{const h=document.querySelector(s);return[h.getAttribute('aria-pressed'),h.classList.contains('warm')]},CARD);
  t('a like the server refused goes back on the feed\'s card too',function(){is(card,['false',false]);is(mine(),0)});

  /* where each action stands (Ivan, 27 Dec: «неправильна локація. Не логічно») */
  await open();
  const place=await P.page.evaluate(()=>{const q=s=>document.querySelector(s);return{
    say:!!q('.pd-who .frsay'),hearts:document.querySelectorAll('.pd [aria-label="Подобається"],.pd .fact[aria-pressed]').length,
    title:!!q('.k-titler>.k-title+.fact[aria-pressed]'),
    order:!!(q('.pd-ex').compareDocumentPosition(q('.pd-likes'))&4)&&!!(q('.pd-likes').compareDocumentPosition(q('#pdcomms'))&4)}});
  t('one heart on the screen, beside the workout\'s title; who liked it comes after the workout',function(){is([place.hearts,place.order,place.title],[1,true,true])});
  await P.page.click('.pd-who .frsay');await P.page.waitForTimeout(500);
  const chat=await P.value("CHAT&&(CHAT.handle||CHAT.h||CHAT)");
  t('«Message» beside the name opens the chat with that person',function(){is([place.say,chat],[true,'masha'])});

  const errs=P.errors.filter(e=>!/500/.test(e));
  t('no page errors',function(){is(errs.slice(0,3),[])});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
