/* OVERHUMAN — who may comment under a workout (Ivan, 28 Dec: «в коментарі
   звичайним людям можуть писати лише друзі»): the REAL Worker over the real
   schema (test/worker-harness.js), then the running app (test/probe.js) as an
   accepted follower and as a friend.

   WHAT THIS CHECKS
     - the server takes a comment from a friend and from the owner (an answer
       under one's own workout), and from nobody else: not an accepted follower,
       a stranger, someone who only asked to be friends, or anyone blocked;
     - the follower still reads, likes, and takes back what they wrote before
       the rule; that old comment is still there for everybody;
     - `can_comment` says the same thing the POST does, for each of them;
     - the refusal is a sentence an app from before this rule shows as it is;
     - only one line in worker/ writes a comment, so there is no way round;
     - on the post the follower sees one line and no field, as high as the field
       is, with nothing moving, and a double tap still likes; a friend sees the
       field. A friendship ended while the post was open turns into the line. */
const fs=require('fs'), path=require('path');
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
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
const FEED="TAB='me';NAV=[{screen:'crew',params:{}}];CHAT=null;CREWDATA={};CREWBUSY={};crewSet('feed')";

(async function(){
  const W=await H.boot();
  const owner=W.user('owner','Owner'), friend=W.user('friend','Friend'), fan=W.user('fan','Fan'), stranger=W.user('stranger','Stranger'),
    asked=W.user('asked','Asked'), blocked=W.user('blocked','Blocked');
  const befriend=async b=>{await W.call('POST','friends/request',{handle:'owner'},b);await W.call('POST','friends/respond',{handle:b.handle,accept:true},owner)};
  await befriend(friend);await befriend(blocked);
  await W.call('POST','friends/request',{handle:'owner'},asked);
  await W.call('POST','social/me',{vis:'all',at:1},owner);
  for(const x of [fan,asked])is((await W.call('POST','follow',{handle:'owner'},x)).data,{status:'accepted'},'precondition: ');
  await W.call('POST','workouts',{workouts:[{id:'w1',date:new Date().toISOString().slice(0,10),title:'Push day',duration_min:58,volume_kg:6150,sets:16,payload:{exercises:[{name:'Bench Press',sets:5}]}}]},owner);
  /* written before the rule, when a follower could */
  W.DB.db.prepare('INSERT INTO comments (id,workout_id,user_id,body,created_at) VALUES (?,?,?,?,?)').run('old','w1',fan.id,'Nice bench',Date.now()-9e5);
  const say=(who,body)=>W.call('POST','comments',{workout_id:'w1',body},who), read=who=>W.call('GET','comments?workout_id=w1',undefined,who);
  const n=()=>W.DB.db.prepare('SELECT COUNT(*) n FROM comments').get().n;

  await t('a friend comments and the owner answers under their own workout',async()=>{
    is((await read(friend)).data.can_comment,true,'friend');is((await say(friend,'Strong')).status,200);
    is((await read(owner)).data.can_comment,true,'owner');is((await say(owner,'Thanks')).status,200);
  });
  await t('an accepted follower, and one still asking to be friends, read but do not write',async()=>{
    for(const x of [fan,asked]){
      const was=n(), r=await read(x);
      is([r.status,r.data.can_comment],[200,false],x.handle);is(r.data.comments.map(c=>c.body),['Nice bench','Strong','Thanks'],x.handle);
      const s=await say(x,'Hello');
      is([s.status,s.data.error.code],[403,'comment.friends'],x.handle);is(n(),was,'stored');
      is((await W.call('POST','likes',{workout_id:'w1'},x)).status,200,'a like');
    }
  });
  await t('the refusal is a sentence in both languages, for an app that knows no code',async()=>{
    const m=(await say(fan,'Hello')).data.error.message;
    ok(/Only friends can comment/.test(m)&&/Коментувати можуть лише друзі/.test(m),m);
  });
  await t('a stranger and a blocked friend neither read nor write',async()=>{
    is((await W.call('POST','blocks',{handle:'blocked'},owner)).data,{status:'blocked'});
    /* a friendship row that outlived the block does not open it */
    W.DB.db.prepare("INSERT OR REPLACE INTO friends (user_id,friend_id,status,requested_by,created_at) VALUES (?,?,'accepted',?,1),(?,?,'accepted',?,1)").run(blocked.id,owner.id,blocked.id,owner.id,blocked.id,blocked.id);
    const was=n();
    for(const x of [stranger,blocked]){is((await read(x)).status,403,x.handle);is((await say(x,'Hello')).status,403,x.handle)}
    is(n(),was,'stored');
    const {canComment}=await import('../worker/social.js');
    const may={};for(const x of [owner,friend,fan,asked,stranger,blocked])may[x.handle]=await canComment(W.env,x.id,owner.id);
    is(may,{owner:true,friend:true,fan:false,asked:false,stranger:false,blocked:false});
  });
  await t('one line in the Worker writes a comment',()=>{
    const dir=path.join(__dirname,'..','worker'), all=fs.readdirSync(dir).filter(f=>f.endsWith('.js')&&f!=='schema-sql.js').map(f=>fs.readFileSync(path.join(dir,f),'utf8'));
    is(all.join('\n').match(/INSERT (OR \w+ )?INTO comments/gi).length,1);
  });

  const at=()=>`(function(){const b=document.querySelector('.pd .k-bar'),r=b.getBoundingClientRect(),l=b.querySelector('.pd-shut');
    return{field:!!document.querySelector('#pd_comm'),buttons:b.querySelectorAll('button').length,line:l?l.textContent:null,h:Math.round(r.height),
      wide:document.documentElement.scrollWidth>innerWidth+1,cut:!!l&&l.scrollWidth>l.clientWidth+1,comms:document.querySelectorAll('.pd-com').length}})()`;
  const open=async(who,lang)=>{
    const P=await boot({wire:pg=>wire(pg,W),lang,seed:'none',state:SIGNIN(who)});
    if(!P)throw new Error('playwright is not installed here');
    await P.screen(FEED,'.crewseg');
    await P.page.waitForSelector('.fcard[data-w="w1"]',{timeout:15000});
    return P;
  };
  const LINE={en:'Only friends can comment',uk:'Коментувати можуть лише друзі'};
  let fieldH=0;
  await t('a friend sees the field; once no longer friends, sending says why and the line takes its place',async()=>{
    const P=await open(friend,'en');
    await P.page.evaluate("openComments('w1')");await P.page.waitForSelector('#pd_comm',{timeout:15000});
    const a=await P.value(at());is([a.field,a.line,a.comms],[true,null,3]);fieldH=a.h;
    await P.page.fill('#pd_comm','One more');
    is((await W.call('DELETE','friends',{handle:'friend'},owner)).status,200,'precondition: ');
    is((await W.call('POST','follow',{handle:'owner'},friend)).data,{status:'accepted'},'precondition: ');
    const was=n();
    await P.page.click('.pd-in .k-btn');await P.page.waitForSelector('.pd-shut',{timeout:15000});
    is([(await P.value(at())).field,n()],[false,was]);is(P.errors,[]);
    await P.close();
  });
  for(const lang of ['en','uk'])await t(lang+': an accepted follower sees one line and no field, as high as the field, and a double tap still likes',async()=>{
    W.DB.db.prepare('DELETE FROM likes').run();
    const P=await open(fan,lang);
    /* every height the bar has, from the first drawing on: nothing jumps */
    await P.page.evaluate(()=>{window.__h=new Set();const f=()=>{const b=document.querySelector('.pd .k-bar');if(b)window.__h.add(Math.round(b.getBoundingClientRect().height)+(b.querySelector('input')?'+field':''));requestAnimationFrame(f)};f()});
    await P.page.evaluate("openComments('w1')");await P.page.waitForSelector('.pd-shut',{timeout:15000});await P.page.waitForTimeout(500);
    const a=await P.value(at());
    is(a,{field:false,buttons:0,line:LINE[lang],h:fieldH,wide:false,cut:false,comms:3});
    is(await P.value('[...window.__h]'),[String(fieldH)],'the bar on the way');
    ok(await P.value("!!document.querySelector('.pd-com button[onclick*=postDelComment]')"),'their own old comment has no delete');
    const box=await P.page.locator('.pd .fcols').boundingBox();
    for(let i=0;i<2;i++){await P.page.mouse.click(box.x+box.width/2,box.y+box.height/2);await P.page.waitForTimeout(60)}
    for(let i=0;i<60&&!W.DB.db.prepare('SELECT COUNT(*) n FROM likes').get().n;i++)await P.page.waitForTimeout(100);
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM likes').get().n,1,'the double tap');
    is(P.errors,[]);
    await P.close();
  });
  await t('a follower takes back what they wrote before the rule; with nothing written nobody is told to be the first',async()=>{
    is((await W.call('DELETE','comments',{workout_id:'w1',id:'old'},fan)).data,{deleted:1});
    W.DB.db.prepare('DELETE FROM comments').run();
    const P=await open(fan,'en');
    await P.page.evaluate("openComments('w1')");await P.page.waitForSelector('.pd-shut',{timeout:15000});
    is(await P.value("document.querySelector('#pdcomms p').textContent"),'Nothing written yet.');
    await P.close();
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
