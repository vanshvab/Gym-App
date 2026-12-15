/* OVERHUMAN — profile photos on the server (worker/avatar.js), through the
   real Worker over the real schema (test/worker-harness.js).

   The pictures are real files: JPEGs and a WebP written by Chrome's own
   canvas encoder — the one the app's avaLoad() uses — at 256, 32 and 1024 px
   (test/fixtures/avatar-*), and the app's own PNG icon. Their sizes are the
   ones `file` reports for them, written down here, not read from our parser.

     node test/worker-avatar.test.js                                        */
const fs=require('fs'),path=require('path');
const {boot}=require('./worker-harness.js');
const FX=f=>fs.readFileSync(path.join(__dirname,'fixtures',f));
const b64=b=>Buffer.from(b).toString('base64');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const J256=FX('avatar-256.jpg'), J32=FX('avatar-32.jpg'), J1024=FX('avatar-1024.jpg'), WEBP=FX('avatar-256.webp');
const PNG=fs.readFileSync(path.join(__dirname,'..','public','icon-180.png'));

(async function(){
  const A=await import(path.join(__dirname,'..','worker','avatar.js'));

  await t('the frame header gives the sizes `file` reports: 256×256, 32×32, 1024×1024',async function(){
    is(A.jpegSize(new Uint8Array(J256)),{h:256,w:256});
    is(A.jpegSize(new Uint8Array(J32)),{h:32,w:32});
    is(A.jpegSize(new Uint8Array(J1024)),{h:1024,w:1024});
    is(A.jpegSize(new Uint8Array(PNG)),null,'a PNG has no JPEG frame');
  });

  /* Since 15 Dec every photo friends can see passes the 18+ check first
     (worker/moderation.js): Claude Haiku is stood in with the Messages API's
     own reply shape, answering "allow" — what it answers for a profile
     photo. With no AI at all a photo is held, never published: the test at
     the end. */
  const allow=async function(url){
    if(!/^https:\/\/api\.anthropic\.com\/v1\/messages$/.test(url))throw new Error('unexpected host '+url);
    return new Response(JSON.stringify({id:'msg_01XFDUDYJgAACzvnptvVoYEL',type:'message',role:'assistant',model:'claude-haiku-5-5',
      content:[{type:'text',text:'{"verdict":"allow","category":"none"}'}],stop_reason:'end_turn',stop_sequence:null,
      usage:{input_tokens:612,output_tokens:14}}),{status:200,headers:{'content-type':'application/json'}});
  };
  const W=await boot({net:allow,env:{AI_IMPORT_KEY:'sk-test'}});
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), olga=W.user('olga','Olga'), stranger=W.user('stranger');
  /* Friends the way the app makes them: a request, then an answer. */
  await W.call('POST','friends/request',{handle:'masha'},ivan);
  await W.call('POST','friends/respond',{handle:'ivan',accept:true},masha);
  await W.call('POST','friends/request',{handle:'ivan'},olga);              // asked, never answered
  const fr=await W.call('GET','friends',undefined,ivan);
  ok(fr.data.friends.some(f=>f.handle==='masha'&&f.status==='accepted'),'the stand is wrong: ivan and masha are not friends: '+JSON.stringify(fr.data));

  await t('no session, no photo: upload, read and delete all answer 401',async function(){
    is((await W.call('POST','avatar',{data:b64(J256)})).status,401);
    is((await W.call('GET','avatar/ivan')).status,401);
    is((await W.call('DELETE','avatar',{})).status,401);
  });

  let v1;
  await t('a 256 px JPEG from the phone is kept, and the owner reads back the same bytes',async function(){
    const r=await W.call('POST','avatar',{data:'data:image/jpeg;base64,'+b64(J256)},ivan);
    is(r.status,200); ok(r.data.v>0,'no version'); v1=r.data.v;
    const g=await W.call('GET','avatar/ivan',undefined,ivan);
    is(g.status,200); is(g.data.data,b64(J256),'not the bytes that were sent'); is(g.data.v,v1);
    ok(/application\/json/.test(g.headers.get('content-type')),'served as '+g.headers.get('content-type'));
    is(g.headers.get('cache-control'),'no-store');
  });
  await t('a friend sees it; someone who only asked, a stranger and an unknown handle get the same 404',async function(){
    const g=await W.call('GET','avatar/ivan',undefined,masha);
    is(g.status,200); is(g.data.data,b64(J256));
    for(const who of [olga,stranger]){const r=await W.call('GET','avatar/ivan',undefined,who);is([r.status,r.data.error],[404,'avatar.none'])}
    const u=await W.call('GET','avatar/nobody',undefined,masha); is([u.status,u.data.error],[404,'avatar.none']);
    const bad=await W.call('GET','avatar/%E0%A4%A',undefined,masha); is(bad.status,404,'a broken escape must not be a 500');
  });
  await t('the feed and the friends list carry the photo\'s version for a friend, nothing for a request',async function(){
    await W.call('POST','workouts',{workouts:[{id:'w1',date:'2026-12-01',title:'Push',sets:10}]},ivan);
    const f=await W.call('GET','feed',undefined,masha);
    const card=(f.data.feed||[]).find(w=>w.handle==='ivan');
    ok(card,'ivan\'s workout is not in masha\'s feed: '+JSON.stringify(f.data));
    is(card.ava,v1);
    const l=await W.call('GET','friends',undefined,olga);
    const row=l.data.friends.find(x=>x.handle==='ivan'); ok(row,'no request row'); is(row.ava,null,'a request already shows the photo');
    const m=await W.call('GET','friends',undefined,masha);
    is(m.data.friends.find(x=>x.handle==='ivan').ava,v1);
  });

  const no=async(body,code,status)=>{const r=await W.call('POST','avatar',body,masha);is([r.status,r.data&&r.data.error],[status||400,code],JSON.stringify(body).slice(0,60))};
  await t('refused from the bytes: PNG, WebP, a PNG called a JPEG, SVG with script, a cut-off JPEG, garbage',async function(){
    await no({data:'data:image/png;base64,'+b64(PNG)},'avatar.type');
    await no({data:b64(PNG)},'avatar.type');
    await no({data:'data:image/jpeg;base64,'+b64(PNG)},'avatar.type');
    await no({data:b64(WEBP)},'avatar.type');
    await no({data:'data:image/jpeg;base64,'+b64(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))},'avatar.type');
    await no({data:b64(J256.subarray(0,J256.length-200))},'avatar.type');
    await no({data:'not base64 at all!!'},'avatar.type');
  });
  await t('refused by size: 1024 px and 32 px are outside 64–512; over 64 KB is refused before decoding',async function(){
    await no({data:b64(J1024)},'avatar.dims');
    await no({data:b64(J32)},'avatar.dims');
    const big=Buffer.concat([J256.subarray(0,J256.length-2),Buffer.alloc(70*1024,7),Buffer.from([0xFF,0xD9])]);
    await no({data:b64(big)},'avatar.size');
  });
  await t('an empty or wrong-shaped body is 400, never 500',async function(){
    for(const body of [{},{data:''},{data:null},{data:12},{data:['x']},'null','[]','{"data":']){
      const r=await W.call('POST','avatar',body,masha);
      is([r.status,r.data.error],[400,'avatar.empty'],'body '+JSON.stringify(body));
    }
  });

  await t('deleting takes it away from the friend and from the feed',async function(){
    is((await W.call('DELETE','avatar',{},ivan)).status,200);
    is((await W.call('GET','avatar/ivan',undefined,masha)).status,404);
    const f=await W.call('GET','feed',undefined,masha);
    is(f.data.feed.find(w=>w.handle==='ivan').ava,null);
  });
  await t('twenty uploads a day; the twenty-first is 429 and keeps the last photo',async function(){
    const u=W.user('busy');
    // the rejected ones above count too: the cap is on calls, checked before the body
    for(let i=0;i<20;i++){const r=await W.call('POST','avatar',{data:b64(J256)},u);is(r.status,200,'upload '+(i+1))}
    const r=await W.call('POST','avatar',{data:b64(J256)},u);
    is([r.status,r.data.error],[429,'avatar.limit']);
    is((await W.call('GET','avatar/busy',undefined,u)).status,200);
  });

  await t('with no AI to check it, a new photo is held: the owner gets 202, the friend still sees nothing',async function(){
    const W2=await boot({env:{}});
    const a=W2.user('ana'), b=W2.user('bo');
    await W2.call('POST','friends/request',{handle:'bo'},a);
    await W2.call('POST','friends/respond',{handle:'ana',accept:true},b);
    const r=await W2.call('POST','avatar',{data:b64(J256)},a);
    is([r.status,r.data.mod],[202,'held']);
    is((await W2.call('GET','avatar/ana',undefined,b)).status,404,'published unchecked');
    is((await W2.call('GET','avatar',undefined,a)).data.status,'held');
  });

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
