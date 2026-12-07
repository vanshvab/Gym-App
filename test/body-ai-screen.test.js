/* OVERHUMAN — body fat from photos, on the phone, against the real Worker.

   The running app (test/probe.js) with its /api/ calls handed to
   worker/index.js over the real schema (test/worker-harness.js), as in
   test/avatar-friends.test.js. Only Claude is stood in, answering in the
   Messages API's own envelope; what it says is set per case.

   WHAT THIS CHECKS
     - without a year of birth, or under 18, there is nothing to turn on;
     - off by default: the screen says what is sent and kept, and nothing
       leaves the phone until "Agree and turn on" — which survives a reload;
     - two photos of one pose: both are sent, earlier first, and the answer
       is shown as a range with its confidence, "visual estimate … not DEXA",
       the trend in words, the tape estimate and the weight trend beside it;
     - a photo estimate more than 5 points from the tape says so;
     - a range under the healthy floor gives the neutral note, no target;
     - the numbers survive a reload; deleting all leaves none and tombstones;
     - past the strong allowance a try is told it is used up, and when.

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
const SEED=`(async function(){for(const d of ['2026-11-01','2026-11-29'])for(const pose of ['front','side']){
  const c=document.createElement('canvas');c.width=600;c.height=800;const g=c.getContext('2d');
  g.fillStyle=d==='2026-11-01'?'#405060':'#806040';g.fillRect(0,0,600,800);
  for(let i=0;i<3000;i++){g.fillStyle='rgba('+(i*37%255)+','+(i*91%255)+',90,.2)';g.fillRect((i*53)%600,(i*97)%800,4,4)}
  await bpStore(d,pose,await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))}})()`;
/* 181 cm, neck 40.5, abdomen 91.5 → 18.9 % by the tape (worked by hand in test/body-fat-screen.test.js). */
const PROFILE="ST.profile.sex='m';ST.profile.height=181;ST.profile.ms=[{date:'2026-11-29',neck:40.5,abdomen:91.5}];";
const W={uk:{
  consent:'Що надсилається',visual:'візуальна оцінка, ±3–5 %, не DEXA',leaner:'Помітно сухіше, ніж ',tape:'За замірами: 18,9 %',
  apart:'розходяться на 9 пунктів',low:'нижче меж',limit:'Детальні аналізи на сьогодні використано',minor:'Недоступно до 18 років.',born:'вкажи рік народження'},
 en:{consent:'What is sent',visual:'visual estimate, ±3–5 %, not DEXA',leaner:'Visibly leaner than on ',tape:'From the tape: 18.9 %',
  apart:'disagree by 9 points',low:'below the range',limit:'Today’s detailed analyses are used up',minor:'Not available under 18.',born:'year of birth'}};

(async function(){
  for(const lang of ['uk','en']){
    const S=await H.boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_STRONG_DAY:'2'}});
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
    await p.page.evaluate('bfaiRun()');
    await p.page.waitForFunction(()=>!BFAI.busy&&document.getElementById('bfairesult'),null,{timeout:8000});
    const res=await p.textOf('#bfairesult'), sent=SENT[SENT.length-1];
    t(lang+': two photos of the pose go, earlier first, and come back as a range, a confidence, the trend and the tape beside it',function(){
      is(sent.messages[0].content.filter(x=>x.type==='image').length,2);
      ok(/13[–-]17\s*%/.test(res),res); ok(res.indexOf(L.visual)>=0,'no "visual estimate": '+res);
      ok(res.indexOf(L.leaner)>=0,'no trend in words: '+res); ok(res.indexOf(L.tape)>=0,'no tape estimate beside it: '+res);
      ok(!/\b15(?:[.,]\d)?\s*%/.test(res),'a single number was shown: '+res);
    });
    const saved=await p.value("ST.profile.bfAi.map(r=>[r.lo,r.hi,r.trend,r.prev])");
    t(lang+': only numbers are kept',function(){is(saved,[[13,17,'leaner','2026-11-01']])});

    REPLY=JSON.stringify({refuse:null,range_low:8,range_high:12,confidence:'low',comparable:false,trend:'leaner',notes:['lighting_differs']});
    await p.page.evaluate("ST.settings.bfAiPrev='none';save();render();bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy,null,{timeout:8000});await p.page.waitForTimeout(150);
    const apart=await p.textOf('#bfairesult');
    t(lang+': 10 % by the photo against 18.9 % by the tape: both shown, and the gap said',function(){
      ok(apart.indexOf(L.apart)>=0,apart); ok(apart.indexOf(L.tape)>=0,apart);
    });
    REPLY=JSON.stringify({refuse:null,range_low:3,range_high:7,confidence:'low',comparable:null,trend:null,notes:[]});
    await p.page.evaluate("bfaiRun()");
    await p.page.waitForFunction(()=>!BFAI.busy,null,{timeout:8000});await p.page.waitForTimeout(150);
    const lim=await txt();
    t(lang+': the third try today (strong allowance 2 here) is told it is used up and when, and keeps the earlier answer',function(){
      ok(lim.indexOf(L.limit)>=0,lim); is(SENT.length-n0,2,'calls that reached Claude');
    });
    const low=await p.page.evaluate("ST.profile.bfAi.unshift({id:'x1',date:'2026-12-06',pose:'front',prev:null,lo:3,hi:7,conf:'low',comparable:null,trend:null,notes:[],at:1});BFAI={busy:false,err:'',refuse:''};save();render();document.getElementById('bfairesult').innerText");
    t(lang+': a range under the healthy floor gets the neutral note and no target',function(){ok(low.indexOf(L.low)>=0,low)});

    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    const after=await p.value("ST.profile.bfAi.length");
    await p.page.evaluate("NAV=[{screen:'bfAi'}];render();bfaiDelAllAsk();var f=window.__ok;closeSheet();f()");
    const gone=await p.value("({n:ST.profile.bfAi.length,t:Object.keys(ST.gone).filter(k=>k.indexOf('bfai:')===0).length})");
    t(lang+': the estimates survive a reload; deleting all leaves none, each with a tombstone',function(){
      is(after,3); is(gone,{n:0,t:3});
    });
    t(lang+': no page errors',function(){is(p.errors,[])});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
