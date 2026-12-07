/* OVERHUMAN — body fat from photos, on the phone, against the real Worker.

   The running app (test/probe.js) with its /api/ calls handed to
   worker/index.js over the real schema (test/worker-harness.js), as in
   test/avatar-friends.test.js. Only Claude is stood in, answering in the
   Messages API's own envelope; what it says is set per case.

   WHAT THIS CHECKS
     - without a year of birth, or under 18, there is nothing to turn on;
     - off by default: the screen says what is sent and kept, and nothing
       leaves the phone until "Agree and turn on" — which survives a reload;
     - the three photos of a check-in go in ONE request with the earlier
       check-in's photos first, and the answer is the main block of the
       screen: a range with its confidence, "visual estimate … not DEXA", the
       trend in words, the tape estimate and the weight trend beside it;
     - an unreadable answer is retried, then said in plain words in a card with
       Try again, and costs nothing; the notes become tips for the next photos;
       the same photos asked again are answered from what was kept and send
       nothing; a retaken photo is a new estimate;
     - a missing angle is said, and the estimate goes on what there is;
     - a photo estimate more than 5 points from the tape says so;
     - a range under the healthy floor gives the neutral note, no target;
     - the numbers survive a reload; deleting all leaves none and tombstones;
     - past the strong allowance a warning card says it is used up and when,
       and Estimate is off; the earlier answer stays.

   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

let REPLY=null; const SENT=[];
async function net(url,init){
  SENT.push(JSON.parse(init.body));
  return new Response(JSON.stringify({id:'msg_01',type:'message',role:'assistant',model:'claude-sonnet-5-5',
    content:[{type:'text',text:REPLY}],stop_reason:'end_turn',stop_sequence:null,usage:{input_tokens:3400,output_tokens:60}}),{status:200});
}
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()};
    const b=q.postData(); if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SEED=`(async function(){for(const d of ['2026-11-01','2026-11-29'])for(const pose of d==='2026-11-29'?['front','side','back']:['front','side']){
  const c=document.createElement('canvas');c.width=600;c.height=800;const g=c.getContext('2d');
  g.fillStyle=d==='2026-11-01'?'#405060':'#806040';g.fillRect(0,0,600,800);
  for(let i=0;i<3000;i++){g.fillStyle='rgba('+(i*37%255)+','+(i*91%255)+',90,.2)';g.fillRect((i*53)%600,(i*97)%800,4,4)}
  await bpStore(d,pose,await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))}})()`;
/* A photo taken again on the day of the newest check-in: other pixels, same slot. */
const RETAKE=n=>`(async function(){const c=document.createElement('canvas');c.width=600;c.height=800;const g=c.getContext('2d');
  g.fillStyle='#206040';g.fillRect(0,0,600,800);for(let i=0;i<2500;i++){g.fillStyle='rgba('+((i*${n}*29)%255)+','+((i*53)%255)+',200,.3)';g.fillRect((i*${n*7+11})%600,(i*89)%800,5,5)}
  await bpStore('2026-11-29','front',await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))})()`;
/* 181 cm, neck 40.5, abdomen 91.5 → 18.9 % by the tape (worked by hand in test/body-fat-screen.test.js). */
const PROFILE="ST.profile.sex='m';ST.profile.height=181;ST.profile.ms=[{date:'2026-11-29',neck:40.5,abdomen:91.5}];";
const W={uk:{
  consent:'Що надсилається',visual:'візуальна оцінка, ±3–5 %, не DEXA',leaner:'Помітно сухіше, ніж ',tape:'За замірами: 18,9 %',
  apart:'розходяться на 9 пунктів',low:'нижче меж',limit:'Детальні аналізи на сьогодні використано',same:'Ті самі фото, що й раніше',errT:'Не вдалося оцінити',tips:'Щоб наступна оцінка була точнішою',dark:'Більше світла на тобі',close:'Відійди далі',retry:'Спробувати ще',partial:'Є лише 1 з 3 ракурсів',minor:'Недоступно до 18 років.',born:'вкажи рік народження'},
 en:{consent:'What is sent',visual:'visual estimate, ±3–5 %, not DEXA',leaner:'Visibly leaner than on ',tape:'From the tape: 18.9 %',
  apart:'disagree by 9 points',low:'below the range',limit:'Today’s detailed analyses are used up',same:'The same photos as before',errT:'Could not estimate',tips:'For a better estimate next time',dark:'More light on you',close:'Step back',retry:'Try again',partial:'Only 1 of 3 angles',minor:'Not available under 18.',born:'year of birth'}};

(async function(){
  for(const lang of ['uk','en']){
    const S=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_STRONG_DAY:'3'}});
    const u=S.user('ivan');
    const signin=`CL().token=${JSON.stringify(u.token)};CL().user={handle:'ivan',name:'Ivan'};`;
    const p=await boot({lang,seed:'none',clock:'2026-12-06T10:00:00',state:signin+PROFILE});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(p.page,S); await p.page.evaluate(SEED);
    const L=W[lang], txt=()=>p.textOf('.k-screen');
    const n0=SENT.length;

    await p.screen("ST.profile.born=null;NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
    const noBorn=await txt();
    await p.screen("ST.profile.born=2026-16;NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
    const kid=await txt(), kidBtn=await p.value("!!document.querySelector('.k-bar')");
    t(lang+': without a year of birth, or under 18, there is nothing to turn on',function(){
      ok(noBorn.indexOf(L.born)>=0,noBorn); ok(kid.indexOf(L.minor)>=0,kid); ok(!kidBtn,'a button under 18');
    });

    await p.screen("ST.profile.born=1995;save();NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
    const off=await txt();
    t(lang+': off by default — it says what is sent and kept, and nothing has left the phone',function(){
      ok(off.indexOf(L.consent)>=0,off); is(SENT.length,n0);
    });
    await p.page.evaluate("bfaiAgree()");
    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    await p.page.evaluate(signin+"save()");
    const kept=await p.value('ST.settings.bfAiOn===true&&ST.settings.bfAiAt>0');
    t(lang+': the consent survives a reload',function(){ok(kept)});

    REPLY=JSON.stringify({refuse:null,range_low:13,range_high:17,confidence:'medium',comparable:true,trend:'leaner',notes:[]});
    await p.screen("NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-bar');
    const thumbs=await p.value("({has:document.querySelectorAll('.bfaithumb.has').length,all:document.querySelectorAll('.bfaithumb').length,imgs:document.querySelectorAll('.bfaithumb img').length})");
    t(lang+': the three photos of the set are shown as thumbnails, Front / Side / Back',function(){is(thumbs,{has:3,all:3,imgs:3})});
    await p.page.evaluate('bfaiRun()');
    await p.page.waitForFunction(()=>!BFAI.busy&&document.getElementById('bfairesult'),null,{timeout:8000});
    const res=await p.textOf('#bfairesult'), sent=SENT[SENT.length-1];
    t(lang+': the set goes in ONE request, earlier photos first, and comes back as a range, a confidence, the trend and the tape beside it',function(){
      is(SENT.length-n0,1,'requests'); is(sent.messages[0].content.filter(x=>x.type==='image').length,5,'2 earlier + 3 now');
      const txt=sent.messages[0].content.find(x=>x.type==='text').text;
      ok(txt.indexOf('Image 1: EARLIER, front view.')>=0&&txt.indexOf('Image 5: NOW, back view.')>=0,txt.slice(0,300));
      ok(/13[–-]17\s*%/.test(res),res); ok(res.indexOf(L.visual)>=0,'no "visual estimate": '+res);
      ok(res.indexOf(L.leaner)>=0,'no trend in words: '+res); ok(res.indexOf(L.tape)>=0,'no tape estimate beside it: '+res);
      ok(!/\b15(?:[.,]\d)?\s*%/.test(res),'a single number was shown: '+res);
    });
    const saved=await p.value("ST.profile.bfAi.map(r=>[r.lo,r.hi,r.trend,r.prev,r.src,r.poses.join(),r.key.length])");
    t(lang+': only numbers, the day, the angles and a fingerprint are kept',function(){is(saved,[[13,17,'leaner','2026-11-01','2026-11-29','front,side,back',32]])});
    const main=await p.value("({result:!!document.querySelector('#bfairesult'),before:(document.querySelector('#bfairesult').compareDocumentPosition(document.querySelector('.bpslots'))&Node.DOCUMENT_POSITION_FOLLOWING)>0})");
    t(lang+': the estimate is the main block, above the photos',function(){is(main,{result:true,before:true})});

    await p.page.evaluate("BFAI=Object.assign({},BFAI0);render();bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy&&BFAI.cached,null,{timeout:8000});await p.page.waitForTimeout(150);
    const again=await txt();
    t(lang+': the same photos again: the saved estimate, said so, nothing sent',function(){
      is(SENT.length-n0,1,'a repeat reached Claude'); ok(again.indexOf(L.same)>=0,again);
    });
    is(await p.value("ST.profile.bfAi.length"),1);

    REPLY=JSON.stringify({refuse:null,range_low:8,range_high:12,confidence:'low',comparable:false,trend:'leaner',notes:['lighting_differs']});
    await p.page.evaluate("ST.settings.bfAiPrev='none';save();render();bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy&&!BFAI.cached&&document.getElementById('bfairesult'),null,{timeout:8000});await p.page.waitForTimeout(150);
    const apart=await p.textOf('#bfairesult');
    t(lang+': no earlier set is another question, so a new estimate; 10 % by the photo against 18.9 % by the tape: both shown, and the gap said',function(){
      is(SENT.length-n0,2); is(SENT[SENT.length-1].messages[0].content.filter(x=>x.type==='image').length,3);
      ok(apart.indexOf(L.apart)>=0,apart); ok(apart.indexOf(L.tape)>=0,apart);
    });
    REPLY='I am not able to tell from these.';                      // never JSON, from every attempt
    await p.page.evaluate(RETAKE(3));
    await p.page.evaluate("render();bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy&&BFAI.err,null,{timeout:12000});await p.page.waitForTimeout(150);
    const errTxt=await txt(), errUi=await p.value("({icon:!!document.querySelector('.bfaierr svg'),retry:document.querySelector('.bfaierr .k-btn')&&document.querySelector('.bfaierr .k-btn').innerText.trim(),kept:ST.profile.bfAi.length})");
    t(lang+': an answer that cannot be read: three attempts, then a card in plain words with Try again; nothing kept, nothing used up',function(){
      is(SENT.length-n0,5,'2 good estimates + 3 attempts'); ok(errTxt.indexOf(L.errT)>=0,errTxt);
      ok(!/bodyai|shape|cannot be shown|не вдалося показати/i.test(errTxt),'a code or the old sentence reached the person: '+errTxt);
      is(errUi,{icon:true,retry:L.retry,kept:2});
    });
    REPLY=JSON.stringify({refuse:null,range_low:3,range_high:7,confidence:'low',comparable:null,trend:null,notes:['too_dark','too_close']});
    await p.page.evaluate("document.querySelector('.bfaierr .k-btn').click()");
    await p.page.waitForFunction(()=>!BFAI.busy&&!BFAI.cached&&document.getElementById('bfairesult'),null,{timeout:8000});await p.page.waitForTimeout(150);
    const low=await p.textOf('#bfairesult');
    t(lang+': a retaken photo is a new estimate; a range under the healthy floor gets the neutral note and no target',function(){
      is(SENT.length-n0,6); ok(low.indexOf(L.low)>=0,low);
      ok(low.indexOf(L.tips)>=0&&low.indexOf(L.dark)>=0&&low.indexOf(L.close)>=0,'no tips for the next photos: '+low);
    });
    await p.page.evaluate(RETAKE(5));
    await p.page.evaluate("render();bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy&&BFAI.limit,null,{timeout:8000});await p.page.waitForTimeout(150);
    const lim=await txt(), card=await p.value("({card:!!document.querySelector('.bfailim'),off:document.querySelector('.k-bar .k-btn').disabled,svg:!!document.querySelector('.bfailim svg')})");
    t(lang+': past the strong allowance a warning card says it is used up and when; Estimate is off; the earlier answer stays',function(){
      ok(lim.indexOf(L.limit)>=0,lim); is(SENT.length-n0,6,'calls that reached Claude'); is(card,{card:true,off:true,svg:true});
      ok(/13|3[–-]7/.test(lim),'the earlier answer is gone: '+lim);
    });
    await p.page.evaluate("bfaiRun()");
    t(lang+': a tap on the disabled button sends nothing',function(){is(SENT.length-n0,6)});
    const more=await p.value("(bfaiMore(),document.querySelector('#scrim').innerText)");
    t(lang+': Delete all and Turn off are behind the ⋯ menu, not on the screen',function(){
      ok(/Delete all|Видалити всі/.test(more)&&/Turn off|Вимкнути/.test(more),more);
    });
    const onScreen=await p.value("(closeSheet(),document.querySelector('.k-screen').innerText)");
    t(lang+': and not on the screen itself',function(){ok(!/Delete all estimates|Видалити всі оцінки|Turn off|Вимкнути/.test(onScreen),onScreen)});

    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    const after=await p.value("ST.profile.bfAi.length");
    await p.page.evaluate("NAV=[{screen:'bfAi'}];render();bfaiDelAllAsk();var f=window.__ok;closeSheet();f()");
    const gone=await p.value("({n:ST.profile.bfAi.length,t:Object.keys(ST.gone).filter(k=>k.indexOf('bfai:')===0).length})");
    t(lang+': the estimates survive a reload; deleting all leaves none, each with a tombstone',function(){
      is(after,3); is(gone,{n:0,t:3});
    });
    await p.page.evaluate(`(async function(){const c=document.createElement('canvas');c.width=300;c.height=400;c.getContext('2d').fillRect(0,0,300,400);
      await bpStore('2026-12-05','side',await new Promise(r=>c.toBlob(r,'image/jpeg',.8)))})()`);
    await p.screen("NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
    const part=await txt();
    t(lang+': a check-in with one angle says so',function(){ok(part.indexOf(L.partial)>=0,part)});
    t(lang+': no page errors',function(){is(p.errors,[])});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
