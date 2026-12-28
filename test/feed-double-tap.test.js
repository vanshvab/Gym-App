/* OVERHUMAN — double tap to like on a friend's post (Ivan, 21 Dec: «Нам теж
   потрібно лайкати подвійним тапом.»). The running app (test/probe.js, a real
   reload) talks to the REAL Worker over the real schema (test/worker-harness.js);
   the post is the lifter fixture's own session, sent by the app's own toPayload.

   WHAT THIS CHECKS
     - a double tap on the card's body likes the post: the heart button is pressed,
       the words say «1 вподобання», the server holds one like, the feed stays where
       it was (the post does not open);
     - the like's motion (Ivan, 21 Dec: «Давай лайк першим варіантом поки зробимо»,
       v2 «Pop»): the card's own heart drawing scales
       1 → 1.25 → 0.95 → 1 over 420 ms, the liked colour at once, nothing added to
       the page around it; the liked heart is filled with the liked colour (Ivan, 27 Dec: «має заливатися повністю»); a tap of the heart that likes plays
       the same; an unlike plays the short press (200 ms); with reduce-motion the
       state changes and nothing moves;
     - a second double tap does NOT unlike (the Instagram rule): still one like;
     - the like survives a real reload;
     - a single tap on the body still opens the post;
     - the heart button still unlikes, through the same call. */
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
/* the heart button as it is now: the motion on its drawing, its state, and what is on the page */
function motion(sel){
  const h=document.querySelector(sel), svg=h&&h.querySelector('svg');
  const an=svg?svg.getAnimations().map(function(a){const k=a.effect.getKeyframes();
    return{dur:a.effect.getTiming().duration,scales:k.map(function(f){return f.transform}),at:k.map(function(f){return Math.round(f.computedOffset*100)})}}):[];
  return{anims:an,on:!!h&&h.classList.contains('on'),pressed:h&&h.getAttribute('aria-pressed'),
    fill:svg?getComputedStyle(svg).fill:'',color:svg?getComputedStyle(h).color:'',kids:document.body.children.length,
    parts:h?h.querySelectorAll('*').length:0,fixed:[...document.body.querySelectorAll('*')].filter(function(e){return getComputedStyle(e).position==='fixed'&&e.getAttribute('aria-hidden')==='true'&&!e.closest('#app,nav,.appbar,#scrim')&&e.offsetWidth===0}).length};
}
const POP=['scale(1)','scale(1.25)','scale(0.95)','scale(1)'];
const FEED="TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};CREW='feed'";

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);

  const P=await boot({wire:pg=>wire(pg,W),lang:'uk',seed:'lifter',state:SIGNIN(ivan)});
  if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
  /* Masha's session: the fixture's longest one, through the app's own toPayload. */
  const pay=await P.value("(function(){const s=ST.sessions.slice().sort((a,b)=>b.entries.length-a.entries.length)[0];const p=toPayload(s);p.id='m-'+s.id;p.date=today();return p})()");
  await W.call('POST','workouts',{workouts:[pay]},masha);
  const CARD='.fcard[data-w="'+pay.id+'"]', BODY=CARD+' .fopen', HEART=CARD+' .ffoot .fact';
  const likes=()=>W.DB.db.prepare('SELECT COUNT(*) AS n FROM likes WHERE workout_id=? AND user_id=?').get(pay.id,ivan.id).n;
  const seen=()=>P.value(`(function(){const c=document.querySelector('${CARD}');return{
    feed:!!c,post:!!document.querySelector('.pd'),pressed:c?c.querySelector('.ffoot .fact').getAttribute('aria-pressed'):null,
    count:c?c.querySelector('.fcount').textContent:null}})()`);

  await P.screen(FEED,'.crewseg');
  await P.page.waitForSelector(BODY,{timeout:8000});await P.page.waitForTimeout(400);
  await P.page.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),BODY);
  const before=await seen();
  t('before: Masha\'s post is in the feed, not liked, no likes on the server',function(){
    is(before,{feed:true,post:false,pressed:'false',count:''});is(likes(),0);
  });

  /* 1. a double tap on the body */
  const still=await P.page.evaluate(motion,HEART);
  await P.page.dblclick(BODY);
  const pop=await P.page.evaluate(motion,HEART);
  await P.page.waitForTimeout(900);
  const one=await seen();
  t('a double tap on the card\'s body likes the post and the feed stays where it was',function(){
    is(one,{feed:true,post:false,pressed:'true',count:'1 вподобання'});is(likes(),1,'likes on the server');
  });
  t('the heart pops: its own drawing scales 1 → 1.25 → 0.95 → 1 over 420 ms, in the liked colour at once',function(){
    is(pop.anims.length,1,'animations on the heart');is(pop.anims[0].dur,420);is(pop.anims[0].scales,POP);is(pop.anims[0].at,[0,36,68,100]);
    is([pop.on,pop.pressed],[true,'true'],'the colour waited for the server');
  });
  t('nothing is drawn around the heart, and the liked heart is filled with its colour',function(){
    is([pop.kids,pop.parts,pop.fixed],[still.kids,still.parts,0],'something was added');
    is([still.fill,pop.fill],['none',pop.color],'the fill before and after');
  });
  const after=await P.page.evaluate(motion,HEART);
  t('once it has played the heart is still, liked and filled',function(){is(after.anims.length,0);ok(after.on);is(after.fill,after.color)});

  /* 2. a second double tap does not unlike */
  await P.page.dblclick(BODY);
  await P.page.waitForTimeout(900);
  const two=await seen();
  t('a second double tap does not unlike: still one like, the heart still pressed',function(){
    is(two,{feed:true,post:false,pressed:'true',count:'1 вподобання'});is(likes(),1,'likes on the server');
  });

  /* 3. a real reload */
  await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
  await P.screen(FEED,'.crewseg');
  await P.page.waitForSelector(BODY,{timeout:8000});await P.page.waitForTimeout(400);
  const back=await seen();
  t('the like survives a real reload',function(){is(back,{feed:true,post:false,pressed:'true',count:'1 вподобання'})});

  /* 4. the heart button still unlikes, the same call */
  await P.page.click(HEART);
  const unpop=await P.page.evaluate(motion,HEART);
  await P.page.waitForTimeout(900);
  const off=await seen();
  t('an unlike: grey at once and a short press, 1 → 0.86 → 1 over 200 ms',function(){
    is([unpop.on,unpop.pressed],[false,'false']);is(unpop.anims.length,1);is(unpop.anims[0].dur,200);is(unpop.anims[0].scales,['scale(1)','scale(0.86)','scale(1)']);
  });
  /* a tap of the heart that turns the like on plays the same Pop, then unliked again */
  await P.page.click(HEART);
  const onPop=await P.page.evaluate(motion,HEART);
  await P.page.waitForTimeout(900);
  t('a tap of the heart that likes plays the same Pop',function(){is(onPop.anims.length,1);is(onPop.anims[0].scales,POP);is(onPop.on,true)});
  await P.page.click(HEART);await P.page.waitForTimeout(900);
  t('the heart button still unlikes',function(){is([off.pressed,off.count],['false',''],'card');is(likes(),0,'likes on the server')});

  /* 5. a single tap still opens the post */
  await P.page.click(BODY);
  await P.page.waitForSelector('.pd',{timeout:4000}).catch(function(){});
  const open=await P.value("!!document.querySelector('.pd')");
  t('a single tap on the body still opens the post, and likes nothing',function(){is(open,true,'the post opened');is(likes(),0)});

  if(!P.clean())t('no page errors',function(){throw new Error(P.errors.slice(0,3).join(' | '))});
  await P.close();

  /* 6. reduce-motion: the heart fills, nothing flies */
  const R=await boot({wire:pg=>wire(pg,W),lang:'uk',seed:'none',state:SIGNIN(ivan),page:{reducedMotion:'reduce'}});
  await R.screen(FEED,'.crewseg');
  await R.page.waitForSelector(BODY,{timeout:8000});await R.page.waitForTimeout(400);
  await R.page.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),BODY);
  await R.page.dblclick(BODY);
  const calm=await R.page.evaluate(motion,HEART);
  await R.page.waitForTimeout(900);
  t('reduce-motion: the double tap still likes and the state changes, but nothing moves',function(){
    is([calm.anims.length,calm.on,calm.pressed],[0,true,'true']);is(likes(),1,'likes on the server');
  });
  if(!R.clean())t('reduce-motion: no page errors',function(){throw new Error(R.errors.slice(0,3).join(' | '))});
  await R.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
