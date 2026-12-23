/* OVERHUMAN — a profile photo reaches a friend: the running app on two
   phones, talking to the REAL Worker over the real schema.

   Every /api/ call the page makes is handed to worker/index.js through
   test/worker-harness.js (node:sqlite loaded from schema.sql), so nothing
   about the server is stood in: the same checks, the same tables, the same
   answers. Ivan picks a real photo (a Chrome-encoded JPEG, test/fixtures) the
   way the profile does — avaLoad() cuts it to a 256 px square — and Masha,
   his friend, opens her feed and her friends list on another phone.

   WHAT THIS CHECKS
     - picking a photo sends it, and the server holds a 256×256 JPEG;
     - the friend's feed card and friends row show that exact picture;
     - removing it takes it away: after a reload she sees his initial;
     - a photo the server refuses is said once and not sent again in a loop.

   If Playwright is missing it says so and exits 0. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Route the page's /api/ calls into the real Worker. */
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

(async function(){
  /* Since 15 Dec a photo reaches friends only once the 18+ check allowed it
     (worker/moderation.js): Claude Haiku is stood in with the Messages API's
     own envelope, answering "allow". test/photo-check.test.js covers the
     other answers. */
  const allow=async function(url,init){
    if(!/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(url))throw new Error('unexpected host '+url);
    return new Response(JSON.stringify({id:'msg_01XFDUDYJgAACzvnptvVoYEL',type:'message',role:'assistant',model:JSON.parse(init.body).model,
      content:[{type:'text',text:'{"verdict":"allow","category":"none"}'}],stop_reason:'end_turn',stop_sequence:null,
      usage:{input_tokens:612,output_tokens:14}}),{status:200,headers:{'content-type':'application/json'}});
  };
  const W=await H.boot({net:allow,env:{AI_IMPORT_KEY:'sk-test'}});
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha');
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
  await W.call('POST','workouts',{workouts:[{id:'w1',date:'2026-12-01',title:'Push',sets:10}]},ivan);

  const lang='uk';
  const A=await boot({lang,seed:'none',state:SIGNIN(ivan)});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const ac=[]; await wire(A.page,W,ac);

  /* Ivan picks a photo from his library: the profile's own path. */
  const jpg=fs.readFileSync(path.join(__dirname,'fixtures','avatar-1024.jpg')).toString('base64');
  await A.page.evaluate(function(b){
    const bin=atob(b), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    avaLoad(new Blob([u],{type:'image/jpeg'}));
  },jpg);
  /* The phone's 18+ check runs first (data/body-photocheck.js): TensorFlow.js
     and the 2.6 MB model load and read the photo before it is sent — about 12 s
     on the test machine's software GPU, alone. */
  await A.page.waitForFunction(()=>!!ST.settings.avaSent,null,{timeout:45000});
  const sent=await A.value('({h:ST.settings.avaSent,mine:avaHash(ST.profile.avatar)})');
  const row=W.DB.db.prepare("SELECT a.data FROM avatars a JOIN users u ON u.id=a.user_id WHERE u.handle='ivan'").get();
  const kept=row?Buffer.from(row.data):null;
  const A2=await import(path.join(__dirname,'..','worker','avatar.js'));
  t('picking a photo sends it once; the server holds a 256×256 JPEG',function(){
    is(ac.filter(c=>c==='POST /api/avatar').length,1,'uploads');
    is(sent.h,sent.mine,'the fingerprint of what was confirmed');
    ok(kept&&kept[0]===0xFF&&kept[1]===0xD8,'no JPEG on the server');
    is(A2.jpegSize(new Uint8Array(kept)),{h:256,w:256});
  });

  /* Masha, on her phone. */
  const B=await boot({lang,seed:'none',state:SIGNIN(masha)});
  const bc=[]; await wire(B.page,W,bc);
  const shows=async function(){
    await B.page.waitForFunction(()=>document.querySelector('.fava'),null,{timeout:8000});
    await B.page.waitForTimeout(600);
    return B.page.evaluate(function(){return[...document.querySelectorAll('.fava')].map(e=>{const i=e.querySelector('img');return i?(i.classList.contains('avaani')?new URL(i.src).pathname+(i.complete&&i.naturalWidth?'':' not loaded'):i.src.split(',')[1]):'blank:'+(e.className.match(/\bag\d\b/)||[''])[0]+':'+(e.querySelector('svg.avasil')?'outline':'text '+e.textContent)})});
  };
  await B.screen("TAB='crew';crewSet('feed');CREWDATA={};NAV=[]",'.crewseg');
  const feed=await shows();
  await B.screen("crewSet('friends');CREWDATA={}",'.crewseg');
  const friends=await shows();
  const want=kept.toString('base64');
  t('the friend\'s feed card shows his picture, byte for byte',function(){is(feed,[want])});
  t('and so does her friends list',function(){is(friends,[want])});

  /* He removes it. */
  await A.page.evaluate("ST.profile.avatar=null;save();avaPush()");
  await A.page.waitForFunction(()=>ST.settings.avaSent==='',null,{timeout:8000});
  await B.page.reload({waitUntil:'load'});await B.page.waitForTimeout(700);
  await B.screen("TAB='crew';crewSet('friends');CREWDATA={};NAV=[]",'.crewseg');
  const gone=await shows();
  /* no photo: his animal. By hand for 'ivan': h=h*31+code per letter (i105 v118 a97 n110) = 3244570 (105*29791
     + 118*961 + 97*31 + 110); 3244570 mod 56 = 42; number 42 from zero of the 56 files of img/ava by name. */
  const files=fs.readdirSync(path.join(__dirname,'..','public','img','ava')).filter(f=>/\.jpg$/.test(f)).sort();
  is(files.length,56,'the ready animals'); const HIS='/img/ava/'+files[42];
  t('removed, and after a reload she sees his animal instead',function(){is(gone,[HIS])});
  const mine=await A.value("(function(){const d=document.createElement('div');d.innerHTML=avaHtml('meava','I');return new URL(d.querySelector('img').src).pathname})()");
  t('and he sees the same animal on his own profile',function(){is(mine,HIS)});
  const more=await B.value("(function(){const p=function(h,v){const d=document.createElement('div');d.innerHTML=avaFor(h,h,v);const i=d.querySelector('img');return i?new URL(i.src).pathname:'outline'};const s={};'anna bohdan olena petro maria taras ira oleh'.split(' ').forEach(function(h){s[p(h,0)]=1});return{kinds:Object.keys(s).length,same:p('Anna',0)===p('anna',0),coming:p('anna',5)}})()");
  t('different people get different animals, a photo on its way shows the outline first',function(){ok(more.kinds>=5,'only '+more.kinds+' animals for eight people');is(more.same,true);is(more.coming,'outline')});

  /* A picture the server will not take (a PNG): said once, not retried forever. */
  const png=fs.readFileSync(path.join(__dirname,'..','public','icon-180.png')).toString('base64');
  const n0=ac.filter(c=>c==='POST /api/avatar').length;
  await A.page.evaluate(function(b){ST.profile.avatar='data:image/png;base64,'+b;save();return avaPush()},png);
  await A.page.waitForTimeout(500);
  await A.page.evaluate('avaPush()');await A.page.waitForTimeout(400);
  const after=await A.value('({sent:ST.settings.avaSent,toast:(document.querySelector(".toast,#island")||{}).innerText||""})');
  t('a refused photo is said once and not sent again',function(){
    is(ac.filter(c=>c==='POST /api/avatar').length-n0,1,'uploads after the refusal');
    ok(after.sent!=='','the refusal is not remembered, so every start would send it again');
  });
  t('no page errors on either phone',function(){is(A.errors.concat(B.errors),[])});
  await A.close();await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
