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
  consent:'Що надсилається',visual:'візуальна оцінка, ±3–5 %, не DEXA',leaner:'Помітно сухіше, ніж ',tape:'Заміри 18,9 %',notYet:'Ще не оцінено',dexa:'Що таке DEXA',range:'За фото',guess:'Найімовірніше 15 %',
  apart:'розходяться на 9 пунктів',low:'нижче меж',limit:'Детальні аналізи на сьогодні використано',errT:'Не вдалося оцінити',tips:'Щоб наступна оцінка була точнішою',dark:'Більше світла на тобі',close:'Відійди далі',retry:'Спробувати ще',partial:'Є лише 1 з 3 ракурсів',minor:'Недоступно до 18 років.',born:'вкажи рік народження',
  e:{offline:'Немає зʼєднання',net:'Сервер недосяжний',slow:'тривала надто довго',session:'Сесія завершилась',rate:'Забагато запитів',big:'завеликі',down:'не відповідає'}},
 en:{consent:'What is sent',visual:'visual estimate, ±3–5 %, not DEXA',leaner:'Visibly leaner than on ',tape:'Tape 18.9 %',notYet:'Not estimated yet',dexa:'What DEXA is',range:'Photo range',guess:'Best guess 15 %',
  apart:'disagree by 9 points',low:'below the range',limit:'Today’s detailed analyses are used up',errT:'Could not estimate',tips:'For a better estimate next time',dark:'More light on you',close:'Step back',retry:'Try again',partial:'Only 1 of 3 angles',minor:'Not available under 18.',born:'year of birth',
  e:{offline:'You are offline',net:'could not be reached',slow:'took too long',session:'session ended',rate:'Too many requests',big:'too large',down:'did not answer'}}};

(async function(){
  for(const lang of ['uk','en']){
    const S=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_STRONG_DAY:'3'}});
    const u=S.user('ivan');
    const signin=`CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:'ivan',name:'Ivan'};`;
    const p=await boot({lang,seed:'none',clock:'2026-12-06T10:00:00',state:signin+PROFILE});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await wire(p.page,S); await p.page.evaluate(SEED);
    const L=W[lang], txt=()=>p.textOf('.k-screen');
    const n0=SENT.length;

    await p.screen("ST.profile.born=null;NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
    const noBorn=await txt();
    await p.screen("window.ageBlocked=()=>false;/* An account under 18 is stopped (adults-only.test.js); here the calmer limits under that screen are seen to hold by themselves. */ST.profile.born=2026-16;NAV=[{screen:'body'},{screen:'bfAi'}]",'.k-screen');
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
      ok(/13[–-]17\s*%/.test(res),res);
      ok(res.indexOf(L.leaner)>=0,'no trend in words: '+res); ok(res.indexOf(L.tape)>=0,'no tape estimate on the scale: '+res);
      ok(res.indexOf(L.range)>=0&&res.indexOf(L.guess)>=0,'no legend for the scale: '+res);
      ok(!/29 лист|29 Nov/.test(res),'the date of the set is repeated on the card: '+res);
    });
    const ui=await p.value("(function(){const r=document.querySelector('#bfairesult'),b=r.querySelector('.bfaiband'),pt=r.querySelector('.bfaipt'),tp=r.querySelector('.bfaitape');return{svg:!!r.querySelector('svg.bfaiscale'),chip:!!r.querySelector('.bfaiconf'),i:!!r.querySelector('.k-info'),"+
      "w:+b.getAttribute('width'),x:+b.getAttribute('x'),pt:+pt.getAttribute('x1'),tape:+tp.getAttribute('cx'),big:parseFloat(getComputedStyle(r.querySelector('.bfairange')).fontSize)>=28}})()");
    t(lang+': the result is a big range, a scale with the photo band, the point inside it and the tape ring, a confidence chip and an (i)',function(){
      ok(ui.svg&&ui.chip&&ui.i&&ui.big,JSON.stringify(ui)); ok(ui.pt>ui.x&&ui.pt<ui.x+ui.w,'the point is outside the band '+JSON.stringify(ui)); ok(ui.tape>ui.x+ui.w,'the tape (18.9) should sit right of the 13–17 band');
    });
    const info=await p.value("(document.querySelector('#bfairesult .k-info').click(),document.querySelector('#scrim').innerText)");
    t(lang+': "visual estimate, ±3–5, not DEXA" is behind the (i), not on the card',function(){
      ok(info.indexOf(L.visual)>=0,info); ok(res.indexOf(L.visual)<0,'on the card: '+res);
    });
    await p.page.evaluate("closeSheet()");
    const saved=await p.value("ST.profile.bfAi.map(r=>[r.lo,r.hi,r.trend,r.prev,r.src,r.poses.join(),r.key.length])");
    t(lang+': only numbers, the day, the angles and a fingerprint are kept',function(){is(saved,[[13,17,'leaner','2026-11-01','2026-11-29','front,side,back',32]])});
    const main=await p.value("({result:!!document.querySelector('#bfairesult'),before:(document.querySelector('.bpslots').compareDocumentPosition(document.querySelector('#bfairesult'))&Node.DOCUMENT_POSITION_FOLLOWING)>0})");
    t(lang+': the photo set is on top, the estimate under it',function(){is(main,{result:true,before:true})});
    await p.page.waitForTimeout(400);
    const bar1=await p.value("({bar:!!document.querySelector('.k-bar'),run:[...document.querySelectorAll('.k-btn')].some(b=>/Estimate|Оцінити/.test(b.innerText)),dexa:/DEXA/.test(document.querySelector('.k-body').innerText)})");
    t(lang+': an estimated set has no Estimate button, no grey paragraph about the cache and no DEXA row on the screen',function(){is(bar1,{bar:false,run:false,dexa:false})});

    await p.page.evaluate("BFAI=Object.assign({},BFAI0);render();bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy&&BFAI.chk&&BFAI.chk.hit,null,{timeout:8000});await p.page.waitForTimeout(150);
    const again=await p.value("({res:!!document.getElementById('bfairesult'),bar:!!document.querySelector('.k-bar')})");
    t(lang+': the same photos asked again: the saved estimate, no button, nothing sent',function(){
      is(SENT.length-n0,1,'a repeat reached Claude'); is(again,{res:true,bar:false});
    });
    is(await p.value("ST.profile.bfAi.length"),1);

    REPLY=JSON.stringify({refuse:null,range_low:8,range_high:12,confidence:'low',comparable:false,trend:'leaner',notes:['lighting_differs']});
    await p.page.evaluate("bfaiSetPrev('none')");await p.page.waitForTimeout(200);
    const back=await p.value("({bar:[...document.querySelectorAll('.k-bar .k-btn')].some(b=>/Estimate|Оцінити/.test(b.innerText)),empty:document.querySelector('.bfaiempty')&&document.querySelector('.bfaiempty').innerText})");
    t(lang+': changing "Compare with" is a new question: the button comes back and the card says not estimated yet',function(){ok(back.bar&&back.empty.indexOf(L.notYet)>=0,JSON.stringify(back))});
    await p.page.evaluate("bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy&&document.getElementById('bfairesult'),null,{timeout:8000});await p.page.waitForTimeout(150);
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
    await p.page.waitForFunction(()=>!BFAI.busy&&document.getElementById('bfairesult'),null,{timeout:8000});await p.page.waitForTimeout(150);
    const tipsFold=await p.value("({closed:!document.querySelector('.bfaitips').open,n:document.querySelectorAll('.bfaitips .bprule svg').length})");
    await p.page.evaluate("document.querySelector('.bfaitips').open=true");
    const low=await p.textOf('#bfairesult');
    t(lang+': a retaken photo is a new estimate; a range under the healthy floor gets the neutral note and no target',function(){
      is(SENT.length-n0,6); ok(low.indexOf(L.low)>=0,low);
      ok(low.indexOf(L.tips)>=0&&low.indexOf(L.dark)>=0&&low.indexOf(L.close)>=0,'no tips for the next photos: '+low);
      is(tipsFold,{closed:true,n:2},'the tips are a folded checklist with an icon each');
    });

    /* Each way the call can fail has its own words: the person is told what happened and what to do, never "did not answer" for all of them. */
    const bad=async(n,arm,disarm)=>{
      await p.page.evaluate(RETAKE(n)); await arm();
      await p.page.evaluate("BFAI=Object.assign({},BFAI0);render();bfaiRun()");
      try{await p.page.waitForFunction(()=>!BFAI.busy&&BFAI.err,null,{timeout:12000})}catch(e){console.log('STATE',await p.value('JSON.stringify({b:BFAI.busy,e:BFAI.err,l:!!BFAI.limit,chk:BFAI.chk,on:navigator.onLine,tok:!!CL().token})'));throw e}await p.page.waitForTimeout(100);
      const o={txt:await txt(),retry:await p.value("!!document.querySelector('.bfaierr .k-btn')")}; await disarm(); return o;
    };
    const answer=(status,body)=>async()=>{await p.page.route('**/api/ai/bodyfat-photo',r=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(body)}))};
    const unarm=async()=>{await p.page.unroute('**/api/ai/bodyfat-photo')};
    const cases=[
      ['offline',7,async()=>{await p.page.context().setOffline(true);await p.page.route('**/api/ai/bodyfat-photo',r=>r.abort('internetdisconnected'))},async()=>{await p.page.context().setOffline(false);await unarm()}],
      ['net',8,async()=>{await p.page.route('**/api/ai/bodyfat-photo',r=>r.abort('failed'))},unarm],
      ['slow',9,async()=>{await p.page.evaluate("API_TIMEOUT.slow=300");await p.page.route('**/api/ai/bodyfat-photo',async r=>{await new Promise(x=>setTimeout(x,1500));try{await r.abort()}catch(e){}})},async()=>{await p.page.evaluate("API_TIMEOUT.slow=90000");await unarm()}],
      ['rate',11,answer(429,{error:'rate'}),unarm],
      ['big',12,answer(413,{error:'too_large'}),unarm],
      ['down',13,answer(500,{error:'boom'}),unarm],
    ];
    const got={};
    for(const c of cases)got[c[0]]=await bad(c[1],c[2],c[3]);
    /* The session ended: since 22 Dec that is the sign-in screen itself, and signed in again the person is back at the photos. */
    await p.page.evaluate(RETAKE(10));await answer(401,{error:'auth.required'})();
    await p.page.evaluate("BFAI=Object.assign({},BFAI0);render();bfaiRun()");await p.page.waitForSelector('.signin #au_mail',{timeout:12000});
    const gone2=await p.page.evaluate(()=>[document.querySelector('.signin-lead').textContent,!!document.querySelector('.k-screen'),JSON.stringify(NAV)]);
    await unarm();await p.page.evaluate(signin+"save();render()");
    const again2=await p.page.evaluate(()=>[!!document.querySelector('.signin'),!!document.querySelector('.k-screen'),JSON.stringify(NAV)]);
    t(lang+': the session ended while Claude was asked: the sign-in screen says whose, and signing in returns to the same place',function(){
      ok(/@ivan/.test(gone2[0]),gone2[0]);is(gone2[1],false);is(again2,[false,true,gone2[2]]);
    });
    t(lang+': offline, server unreachable, too slow, too many requests, photos too big and a server fault each get their own sentence and a Try again',function(){
      for(const k of Object.keys(got)){
        ok(got[k].txt.indexOf(L.e[k])>=0,k+': '+got[k].txt); ok(got[k].retry,k+': no Try again');
        for(const o of Object.keys(got))if(o!==k)ok(got[k].txt.indexOf(L.e[o])<0,k+' says the words of '+o+': '+got[k].txt);
        ok(!/bodyai|\b4\d\d\b|\b5\d\d\b|net\./i.test(got[k].txt),k+' leaks a code: '+got[k].txt);
      }
    });
    t(lang+': none of those reached Claude',function(){is(SENT.length-n0,6)});
    await p.page.evaluate(RETAKE(5));
    await p.page.evaluate("render();bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy&&BFAI.limit,null,{timeout:8000});await p.page.waitForTimeout(150);
    const lim=await txt(), card=await p.value("({card:!!document.querySelector('.bfailim'),off:document.querySelector('.k-bar .k-btn').disabled,svg:!!document.querySelector('.bfailim svg')})");
    t(lang+': past the strong allowance a warning card says it is used up and when; Estimate is off; the earlier answer stays',function(){
      ok(lim.indexOf(L.limit)>=0,lim); is(SENT.length-n0,6,'calls that reached Claude'); is(card,{card:true,off:true,svg:true});
      ok(/13[–-]17|3[–-]7/.test(lim),'the earlier answers are gone: '+lim);
      ok(!/Tap Estimate|Натисни «Оцінити»/.test(lim),'tells you to tap a button that is off: '+lim);
    });
    await p.page.evaluate("bfaiRun()");
    t(lang+': a tap on the disabled button sends nothing',function(){is(SENT.length-n0,6)});
    const more=await p.value("(bfaiMore(),document.querySelector('#scrim').innerText)");
    t(lang+': What DEXA is, Delete all and Turn off are behind the ⋯ menu, not on the screen',function(){
      ok(/Delete all|Видалити всі/.test(more)&&/Turn off|Вимкнути/.test(more)&&more.indexOf(L.dexa)>=0,more);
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
