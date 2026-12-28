/* OVERHUMAN — "two eggs, toast and coffee" said into the food search, and it is in the diary

   Ivan, 28 Dec 2026: «Окей, можна почати розробляти таку штуку. Додати в план розробки.»

   The running app with its own microphone chain over a real audio stream (test/mic-mock.js), the real Worker behind it,
   and env.AI in place of Cloudflare's Whisper: what it "writes" is net.said. Grams by hand from data/foods.js: an egg 50 g, a slice of white bread
   25 g, a teaspoon of butter 5 g, a cup of coffee 237 g.
     node test/food-say-screen.test.js   */
const {boot}=require('./probe.js'), H=require('./worker-harness.js'), MOCK=require('./mic-mock.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;

async function open(o){
  o=o||{};
  const sent=[], heard=[], net={say:'{"names":["cheesecake"]}',said:'Два яйця, тост з маслом і кава.'};
  const W=await H.boot({net:async(url,init)=>{
    if(/anthropic/.test(String(url))){sent.push(JSON.parse(init.body));
      return new Response(JSON.stringify({content:[{type:'text',text:net.say}],usage:{input_tokens:10,output_tokens:10}}),{status:200,headers:{'content-type':'application/json'}})}
    if(/cognitive\.microsoft/.test(String(url)))return new Response(JSON.stringify({combinedPhrases:[{text:'Два яйця, тост і кава'}]}),{status:200});
    throw new Error('network unavailable in tests')},env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude',AI_BURST_MIN:'99',AI_BURST_HOUR:'999',VOICE_DAY:'99',VOICE_ON:'1',AI:{run:async(m,a)=>{heard.push(a);if(net.wait)await net.wait;if(net.fail)throw net.fail;return{text:net.said}}}}});
  const a=W.user('anna','Anna'), bodies=[];
  const P=await boot({lang:o.lang||'uk',seed:'lifter',clockRun:'2026-12-28T08:20:00',state:SIGNIN(a)+"ST.food.log=ST.food.log.filter(function(e){return e.date!==today()});TAB='food';"+(o.state||''),
    page:Object.assign({viewport:{width:390,height:844},hasTouch:true,isMobile:true},o.page||{}),
    wire:async page=>{
      if(!o.noMic)await page.addInitScript(MOCK);else await page.addInitScript(()=>{delete window.AudioWorkletNode});
      await page.route('**/api/**',async route=>{
        const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, b=q.postData();
        if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
        if(/\/ai\/(say|voice)/.test(u.pathname))bodies.push([u.pathname,b]);
        const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), hdr={};res.headers.forEach((v,k)=>{hdr[k]=v});
        await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
      });
    }});
  if(!P)return null;
  const p=P.page, S={P,p,W,a,sent,heard,net,bodies};
  S.z=ms=>p.waitForTimeout(ms);
  S.run=(f,x)=>p.evaluate(f,x);
  S.sound=m=>p.evaluate(x=>{window.__mic=x},Object.assign({quiet:.2,talk:.8},m));
  S.log=()=>p.evaluate(()=>window.__micLog.map(x=>x.start?'on':'off'));
  S.on=v=>p.waitForFunction(x=>(SAY&&SAY.on)===x,v,{timeout:15000});
  await p.evaluate(()=>seenSet('voice',1));
  S.search=async()=>{await S.run(()=>{NAV=[];render();addFoodSheet()});await p.waitForSelector('.srchtool[aria-label]')};
  S.mic=()=>p.tap('.srchtool[onclick="sayOpen()"]');
  p.setDefaultTimeout(20000);
  S.lines=()=>S.run(()=>[...document.querySelectorAll('.syrow')].map(r=>[r.querySelector('.syname').textContent.trim(),(r.querySelector('input')||{}).value||'?']));
  S.diary=()=>S.run(()=>ST.food.log.filter(e=>e.date===today()).map(e=>[e.name,e.g,e.mid||null]));
  S.stat=()=>S.run(()=>[(document.querySelector('.synote')||{}).textContent||'',(document.querySelector('#sy_stat')||{}).textContent||'']);
  return S;
}
const SAID='Два яйця, тост з маслом і кава';
const FOUND=[['Яйце, варене','2'],['Хліб білий','1'],['Масло вершкове','1'],['Кава чорна','1']];
const EATEN=[['Яйце, варене',100],['Хліб білий',25],['Масло вершкове',5],['Кава чорна',237]];

(async()=>{
  const S=await open();
  if(!S){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const {p,z,run}=S;

  await t('the switch off on the server: no microphone in the search',async()=>{
    await run(()=>seenSet('voice',null));await S.search().catch(()=>{});ok(!(await p.$('.srchtool[onclick="sayOpen()"]')));await run(()=>seenSet('voice',1));
  });
  await t('the first tap asks where the voice may go, and the microphone is not touched before the yes',async()=>{
    await S.search();await S.mic();await z(200);
    is(await p.textContent('.syfirst b'),await run(()=>t('say.vAskT')));is(await S.log(),[]);is(S.heard.length,0);
    ok(!(await p.$('.sytip')),'a tip before the microphone');
  });
  await t('yes: it listens, stops by itself after a pause, and the microphone goes off before anything is sent',async()=>{
    let go;S.net.wait=new Promise(r=>{go=r});
    await S.sound({talk:1});await p.tap('#sy_vyes');await S.on('hear');
    ok(await p.$('.sytip p'),'it listens and no tip is there');
    await S.on('work');is(await S.log(),['on','off'],'still on while the words are being found');is(await S.lines(),[]);
    go();S.net.wait=null;await S.on('');
    is(await S.lines(),FOUND);is(await S.diary(),[]);is(await p.inputValue('#sy_t'),SAID);
  });
  await t('what left the phone: a 16 kHz recording of the sentence alone, and the language',async()=>{
    const b=S.bodies.filter(x=>/voice/.test(x[0]));is(b.length,1);const o=JSON.parse(b[0][1]);is([Object.keys(o).sort(),o.lang],[['lang','wav'],'uk']);
    const w=Buffer.from(o.wav,'base64'), sec=(w.length-44)/32000;is(w.readUInt32LE(24),16000);ok(sec>1.1&&sec<2.1,sec+' s of a voice that lasted 1 s');
    /* the tone the test's microphone makes, 180 Hz: its period in the samples that arrived */
    const at=44+Math.floor(sec/2*16000)*2, x=Array.from({length:3200},(_,i)=>w.readInt16LE(at-3200+i*2)).map(Number);
    let best=0,lag=0;for(let l=40;l<200;l++){let s=0;for(let i=0;i+l<x.length;i++)s+=x[i]*x[i+l];s/=x.length-l;if(s>best*1.02){best=s;lag=l}}
    ok(Math.abs(lag-16000/180)<2,'a period of '+lag+' samples, 89 expected');
  });
  await t('the sound is kept nowhere on the phone',async()=>{
    is(await run(async()=>{const c=[];for(const k of await caches.keys())for(const q of await(await caches.open(k)).keys())if(/\/api\//.test(q.url))c.push(q.url);
      return[/UklGR/.test(JSON.stringify(Object.assign({},localStorage))),/UklGR/.test(JSON.stringify(ST)),c]}),[false,false,[]]);
  });
  await t('a usual amount is marked, a said one is not, and one tap changes it',async()=>{
    const marks=()=>run(()=>[...document.querySelectorAll('.syrow')].map(r=>!!r.querySelector('.syg')));
    is(await marks(),[false,true,true,true]);
    await p.tap('#sy_r1 .bzst button:last-child');
    is((await S.lines())[1],['Хліб білий','2']);is(await marks(),[false,false,true,true]);
  });
  await t('the page is reloaded in the middle: the words and the changed amount are still here',async()=>{
    await p.reload({waitUntil:'load'});await z(700);
    const at=await run(()=>NAV.length&&NAV[NAV.length-1].screen);
    if(at!=='say'){await run(()=>{if(SHEET)closeSheet()});await S.search();await S.mic();await z(150)}
    is((await S.lines())[1],['Хліб білий','2']);is(await p.inputValue('#sy_t'),SAID);
    is(await S.log(),[],'it talked over the sentence that was left');
  });
  await t('Add puts all of it in the breakfast it is said at; Undo takes all of it out and gives the sentence back',async()=>{
    await p.tap('#sy_add');await z(400);
    const want=EATEN.map(x=>x[0]==='Хліб білий'?[x[0],50]:x);
    is((await S.diary()).map(x=>x.slice(0,2)),want);
    is(await run(()=>NAV.length),0,'not back on the diary');
    is(await run(()=>dayMeals(today()).filter(m=>m.items&&m.items.length).map(m=>m.id)),['b']);
    await p.tap('.iact');await z(300);
    is(await S.diary(),[]);
    is(await run(()=>formDraftOf('say').f.sy_t),SAID);
  });
  await t('two devices: what was added travels, what was undone does not come back',async()=>{
    const r=await run(()=>{
      const both=(l,s)=>syncSweepGone(syncMerge(l,s),l,s), old=JSON.parse(JSON.stringify(ST));                          // the other phone: before
      SAY=null;go('say');sayAdd();
      const n=ST.food.log.filter(e=>e.date===today()), one=both(old,JSON.parse(JSON.stringify(ST))).food.log.filter(e=>e.date===today()).length;
      const had=JSON.parse(JSON.stringify(ST));bzUndo(n.map(e=>e.id));
      return[n.length,one,both(had,JSON.parse(JSON.stringify(ST))).food.log.filter(e=>e.date===today()).length];
    });
    is(r,[4,4,0]);
  });
  await t('the next time: two taps from the search to the diary',async()=>{
    await run(()=>{formDraftDrop('say');SAY=null});
    await S.search();await S.sound();
    await S.mic();await S.on('');await p.tap('#sy_add');await z(300);   // microphone · Add
    is((await S.diary()).map(x=>x.slice(0,2)),EATEN.map(x=>x[0]==='Хліб білий'?[x[0],50]:x),'two slices, as last time');
    await run(()=>{ST.food.log=ST.food.log.filter(e=>e.date!==today());save()});
  });
  await t('nothing jumps: the field, the bars and the button stand still from the tap to the result',async()=>{
    await run(()=>viewSet('say.used',0));await S.search();await S.sound({quiet:4.6,talk:.6});await S.mic();
    const at=[], tips=[];
    for(let i=0;i<70;i++){const r=await run(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return 0;const r=e.getBoundingClientRect();return[Math.round(r.top),Math.round(r.height)]};
      return{on:SAY.on,at:[q('#sy_t'),q('.syhear'),q('.mcbars'),q('.sytip'),q('#sy_bar .k-btn')].join('|'),tip:(document.querySelector('.sytip p')||{}).textContent||''}});
      if(!r.on)break;at.push(r.at);if(r.tip&&!tips.includes(r.tip))tips.push(r.tip);await z(110)}
    is(new Set(at).size,1,'it moved: '+[...new Set(at)].join('  →  '));ok(tips.length>=2,'one tip and no other: '+tips);S.tips=tips;
  });
  await t('the tips are quoted examples our own reading understands, nothing to tap, and are read aloud once',async()=>{
    ok(S.tips.every(x=>/^«.+»$/.test(x)));
    await S.sound({quiet:9,talk:0});await run(()=>{sayClear();viewSet('say.used',0);sayListen()});await S.on('hear');await z(300);
    const r=await run(()=>{const b=document.querySelector('.sytip');return{live:b.querySelectorAll('[role=status]').length,said:b.querySelector('[role=status]').textContent,hid:[...b.querySelectorAll('p,.sytt')].every(e=>e.getAttribute('aria-hidden')==='true'),tap:b.querySelectorAll('button,a,[onclick],input').length}});
    is([r.live,r.hid,r.tap],[1,true,0]);ok(r.said.includes(await run(()=>SAYTIP.first)));const was=r.said;
    await z(4600);is(await run(()=>document.querySelector('.sytip [role=status]').textContent),was,'read again at the change');
    await run(()=>sayStop());await S.on('').catch(()=>{});
  });
  await t('while the person speaks the tip stands still and fades',async()=>{
    S.net.said='Банан';await S.sound({quiet:.3,talk:5});await run(()=>{sayClear();sayListen()});await S.on('hear');await z(900);
    const a=await run(()=>[document.querySelector('.sytip p').textContent,document.querySelector('.sytip').classList.contains('still')]);await z(3800);
    is(await run(()=>[document.querySelector('.sytip p').textContent,document.querySelector('.sytip').classList.contains('still')]),a);is(a[1],true);await S.on('');
  });
  await t('after three sentences in the diary the tips step aside; the (i) has them, and a tap shows the list one gives',async()=>{
    await run(()=>{viewSet('say.used',3)});await S.sound({quiet:.2,talk:.6});await run(()=>{sayClear();sayListen()});await S.on('hear');await z(200);ok(!(await p.$('.sytip p')));await S.on('');
    await run(()=>{sayClear();sayHowSheet()});is(await p.locator('#scrim .k-row').count(),5);await p.locator('#scrim .k-row').first().tap();await z(300);
    ok((await S.lines()).length>=1);is(await S.diary(),[]);await run(()=>viewSet('say.used',0));
  });
  await t('one thing to do better, about this list: an amount, or a simpler name, or nothing at all',async()=>{
    const hint=async x=>{S.net.said=x;await S.sound({talk:.6});await run(()=>{sayClear();sayListen()});await S.on('hear');await S.on('');return run(()=>[...document.querySelectorAll('.syhint')].map(e=>e.textContent.trim()))};
    is(await hint('Гречка'),[await run(()=>t('say.tipAmt'))]);is(await hint('Гречка і хінкалі'),[await run(()=>t('say.tipName'))]);is(await hint('Двісті грамів гречки'),[]);
  });
  await t('misheard: the food is found by its sound and the line shows what was heard; the sentence can be put right',async()=>{
    S.net.said='Сто грамів греш ки, кіфір';await S.sound();await run(()=>{sayClear();sayListen()});await S.on('hear');await S.on('');
    is(await run(()=>[...document.querySelectorAll('.syrow')].map(r=>[r.querySelector('.syname').textContent.trim(),(/почули «[^»]*»/.exec(r.textContent)||[''])[0]])),[['Гречка, варена','почули «греш ки»'],['Кефір 1%','почули «кіфір»']]);
    await p.fill('#sy_t','Сто грамів гречки, кефір');await z(400);ok(!/почули|написано/.test(await p.textContent('.sylist')));
  });
  await t('said again, it is added to what was said',async()=>{
    await p.fill('#sy_t',SAID);await z(400);S.net.said='Банан.';await S.sound();await p.tap('.sym');await S.on('hear');await S.on('');
    is((await S.lines()).length,5);ok(/кава, Банан$/.test(await p.inputValue('#sy_t')));
  });
  await t('silence is not sent, and what Whisper makes up out of it is not shown',async()=>{
    const n=S.heard.length;await S.sound({talk:0});await run(()=>{sayClear();sayListen()});await S.on('hear');await run(()=>{MIC.gate.t=11.9});await S.on('');
    is(S.heard.length,n);is(await S.stat(),[await run(()=>t('say.errQuiet')),'']);
    S.net.said='Дякую за перегляд!';await S.sound();await run(()=>sayListen());await S.on('hear');await S.on('');is(await S.stat(),[await run(()=>t('say.errQuiet')),'']);is(await p.inputValue('#sy_t'),'');
  });
  await t('each refusal is said in its own words, the microphone is off, and typing stays',async()=>{
    for(const [k,w] of [['NotAllowedError','say.errDenied'],['NotFoundError','say.errMic'],['NotSupportedError','say.errNone']]){
      await S.sound({deny:k});await run(()=>{sayClear();sayListen()});await S.on('');is(await S.stat(),[await run(x=>t(x),w),''],k);
      await p.fill('#sy_t','два яйця');await z(400);is(await S.lines(),[FOUND[0]],k+', typed');
    }
    S.net.fail=new Error('3040: Capacity temporarily exceeded');await S.sound();await run(()=>{sayClear();sayListen()});await S.on('hear');await S.on('');is((await S.stat())[0],await run(()=>t('say.errDown')));
    S.net.fail=new Error('3036: daily free allocation');await run(()=>sayListen());await S.on('hear');await S.on('');const x=(await S.stat())[0];S.net.fail=null;
    ok(x.startsWith(await run(()=>t('ailimit.voiceall',{when:''}).split('.')[0])),x);ok(!/[$€]|нейрон|undefined/i.test(x),x);is(await run(()=>MIC),null);
  });
  await t('leaving the screen or locking the phone turns the microphone off and drops the sound',async()=>{
    for(const leave of [()=>navBack(),()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden}]){
      const n=S.heard.length;await run(()=>{formDraftDrop('say');SAY=null;window.__micLog=[]});await S.search();await S.sound({talk:3});await S.mic();await S.on('hear');await z(300);
      await run(leave);await z(200);is(await S.log(),['on','off']);is(await run(()=>[MIC,SAYR]),[null,null]);is(S.heard.length,n);
    }
  });
  await t('a sentence thrown away on another screen does not come back when the phone is locked',async()=>{
    is(await run(()=>{
      NAV=[{screen:'say'}];SAY=null;render();sayClear();sayText('два яйця');sayEnd('');const kept=!!formDraftOf('say');
      NAV=[];TAB='train';render();formDraftDrop('say');
      Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;
      const back=!!formDraftOf('say');TAB='food';SAY=null;render();return[kept,back]}),[true,false]);
  });
  await t('an unclear word is asked about with choices and is not counted until one is tapped',async()=>{
    await run(()=>{NAV=[{screen:'say'}];SAY=null;render();sayClear()});
    await p.fill('#sy_t','сто грамів сиру');await z(400);
    ok(!(await p.$('#sy_add')),'there is an Add with nothing chosen');
    const c=await run(()=>[...document.querySelectorAll('.sych .k-chip')].map(b=>b.textContent.trim()));
    ok(c.length>=3&&c.length<=4,'choices: '+c);
    await p.tap('.sych .k-chip');
    is(await run(()=>{const l=sayRows(sayEdit())[0];return[l.state,l.o.b,sayG(l),l.guess]}),['ok','gulost',100,false],'the 100 g that were said');
  });
  await t('a food not known: found in the search, it takes the line and keeps the amount',async()=>{
    await run(()=>sayClear());await p.fill('#sy_t','200 грамів хінкалі і кава');await z(400);
    await run(()=>saySearch(0));await z(200);
    is(await p.inputValue('#sq'),'хінкалі');
    await run(()=>openPortion(baseById('varenyky')));await z(200);
    is(await run(()=>sayRows(sayEdit()).map(l=>[l.o.b,sayG(l)])),[['varenyky',200],['coffee',237]]);
    is(await run(()=>NAV.map(x=>x.screen)),['say']);
  });
  await t('AI: only after a yes to this question, only the words of that line, only names back',async()=>{
    await run(()=>sayClear());await p.fill('#sy_t','два яйця і хачапурі');await z(400);
    const L=await run(()=>sayRows(sayEdit()).map(l=>[l.state,l.said]));is(L[1][0],'none',JSON.stringify(L));
    const ask=()=>run(()=>[...document.querySelectorAll('.sych .k-chip')].pop().click());
    await ask();await z(200);
    ok(await p.$('#sy_yes'),'no question');is(S.sent.length,0);is(S.bodies.filter(x=>/say/.test(x[0])),[]);
    is((await S.W.call('POST','ai/say',{text:'чізкейк'},S.a)).data.reason,'consent','the server sends without this yes');is(S.sent.length,0);
    await p.tap('#sy_yes');await z(900);
    is(S.bodies.filter(x=>/say/.test(x[0])),[['/api/ai/say',JSON.stringify({text:L[1][1]})]],'what left the phone');
    is(S.sent.length,1);ok(!/яйц|anna/i.test(S.sent[0].messages.map(m=>JSON.stringify(m.content)).join()),'the rest of the sentence or the person went too');
    const c=await run(()=>sayRows(sayEdit())[1].alts.map(o=>o.x.en));
    ok(/cheesecake/i.test(c[0]),'choices: '+c);is(await run(()=>sayRows(sayEdit())[1].state),'ask','it was taken without a tap');
  });
  await t('AI over its limit says when it is back, with no money in it',async()=>{
    await run(()=>{window.__api=api;window.api=async()=>({off:true,reason:'limit',limit:'month',retry:9*86400,left:0})});
    await run(()=>sayClear());await p.fill('#sy_t','хінкалі');await z(400);
    await run(()=>[...document.querySelectorAll('.sych .k-chip')].pop().click());await z(200);
    const x=await run(()=>document.querySelector('.syask .sya').textContent);
    is(x,await run(()=>aiLimitText({limit:'month',retry:9*86400,left:0})));ok(!/[$€]|дол/i.test(x),x);
    await run(()=>{window.api=window.__api});
  });
  await t('AI turned off: the offer is not there',async()=>{
    await run(()=>{aiFeatWrite('say',false,Date.now());SAYAI={};sayPaint()});
    is(await run(()=>[...document.querySelectorAll('.sych .k-chip')].length),1);
  });
  await t('with the keyboard up on the smallest and the largest phone, Add stands over it',async()=>{
    for(const [w,h,k] of [[320,568,253],[390,844,336],[430,932,346]]){
      await p.setViewportSize({width:w,height:h});await run(()=>{if(SHEET)closeSheet();SAY=null;formDraftDrop('say');NAV=[{screen:'say'}];render()});
      await p.fill('#sy_t','два яйця, тост з маслом і кава');await z(350);
      await S.P.keyboard(k,'#sy_t');await z(200);
      const r=await run(()=>{const a=document.querySelector('#sy_add').getBoundingClientRect(), f=document.querySelector('#sy_t').getBoundingClientRect();return{b:a.bottom,t:a.top,f:f.top,w:document.documentElement.scrollWidth}});
      ok(r.b<=h-k+1&&r.t>r.f,w+': '+JSON.stringify(r));ok(r.w<=w,'wider than the phone');
      await S.P.keyboard(0,'#sy_t').catch(()=>{});
    }
  });
  await t('the owner\'s check: one button, both recognisers\' words, the foods in them; his marks stay on this phone without the words',async()=>{
    const o=S.W.owner('ivan','Ivan');S.W.env.VOICE_ON='0';S.W.env.AZURE_SPEECH_KEY='k';S.W.env.AZURE_SPEECH_REGION='norwayeast';
    await S.W.call('POST','consents',{kind:'ai.voice',granted:true,v:'1'},o);S.net.said='Два яйця, тост і кава з молоком.';
    await run(u=>{CL().token=u.token;CL().user={id:u.id,handle:u.handle,name:u.handle};ADM_TOK=String(u.token);ADM_OWNER={until:Date.now()+9e6};ADM_ASKED=true;aiFeatWrite('voice',true,Date.now());VT=null;NAV=[];go('adminVoice')},{token:o.token,id:o.id,handle:o.handle});
    await S.sound();await p.tap('#vt_go');await p.waitForSelector('.vtres',{timeout:15000});
    const r=await run(()=>[...document.querySelectorAll('.vtres')].map(e=>[e.querySelector('b').textContent,e.querySelector('.vtraw').textContent]));
    is(r,[['Whisper','Два яйця, тост і кава з молоком.'],['Azure','Два яйця, тост і кава']]);
    ok(/Яйце, варене/.test(await p.textContent('.vtres')));
    await p.locator('.vtres .k-chip').first().tap();await p.locator('.vtres').nth(1).locator('.k-chip').nth(1).tap();
    is(await run(()=>[seenGet('voiceten'),vtScore('Whisper'),vtScore('Azure')]),[{uk:{Whisper:{0:1},Azure:{0:0}}},{n:1,ok:1},{n:1,ok:0}]);
    ok(!(await run(()=>/кава з молоком\./.test(JSON.stringify(Object.assign({},localStorage))))),'the words were kept');
    is(S.P.errors,[]);
  });
  await t('nothing broke on the page',()=>is(S.P.errors,[]));
  await S.P.close();

  const N=await open({noMic:true,lang:'en',state:"aiFeatWrite('voice',true,1);"});
  await t('a browser with no such microphone: said once, and the sentence is typed',async()=>{
    await N.search();await N.mic();await N.z(200);
    is((await N.stat())[0],'The microphone does not work here. You can type instead.');ok(!(await N.p.$('#sy_go')),'a Speak button that cannot work');
    await N.p.fill('#sy_t','two eggs toast and coffee');await N.z(400);await N.p.tap('#sy_add');await N.z(300);
    is((await N.diary()).map(x=>x[1]),[100,25,237]);is(N.P.errors,[]);
  });
  await N.P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
