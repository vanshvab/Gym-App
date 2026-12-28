/* OVERHUMAN — "two eggs, toast and coffee" said into the food search, and it is in the diary

   Ivan, 28 Dec 2026: «Окей, можна почати розробляти таку штуку. Додати в план розробки.»

   The running app, the real Worker behind it, and a recogniser that behaves as the Web Speech API is documented and as
   Safari is reported to (test/speech-mock.js). Grams by hand from data/foods.js: an egg 50 g, a slice of white bread
   25 g, a teaspoon of butter 5 g, a cup of coffee 237 g.
     node test/food-say-screen.test.js   */
const {boot}=require('./probe.js'), H=require('./worker-harness.js'), MOCK=require('./speech-mock.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;

async function open(o){
  o=o||{};
  const sent=[], net={say:'{"names":["cheesecake"]}'};
  const W=await H.boot({net:async(url,init)=>{
    if(/anthropic/.test(String(url))){sent.push(JSON.parse(init.body));
      return new Response(JSON.stringify({content:[{type:'text',text:net.say}],usage:{input_tokens:10,output_tokens:10}}),{status:200,headers:{'content-type':'application/json'}})}
    throw new Error('network unavailable in tests')},env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude'}});
  const a=W.user('anna','Anna'), bodies=[];
  const P=await boot({lang:o.lang||'uk',seed:'lifter',clockRun:'2026-12-28T08:20:00',state:SIGNIN(a)+"ST.food.log=ST.food.log.filter(function(e){return e.date!==today()});TAB='food';"+(o.state||''),
    page:Object.assign({viewport:{width:390,height:844},hasTouch:true,isMobile:true},o.page||{}),
    wire:async page=>{
      if(!o.noMic)await page.addInitScript(MOCK);else await page.addInitScript(()=>{delete window.webkitSpeechRecognition;delete window.SpeechRecognition});
      await page.route('**/api/**',async route=>{
        const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, b=q.postData();
        if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
        if(/\/ai\/say/.test(u.pathname))bodies.push([u.pathname,b]);
        const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), hdr={};res.headers.forEach((v,k)=>{hdr[k]=v});
        await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
      });
    }});
  if(!P)return null;
  const p=P.page, S={P,p,W,a,sent,net,bodies};
  S.z=ms=>p.waitForTimeout(ms);
  S.run=(f,x)=>p.evaluate(f,x);
  S.mock=m=>p.evaluate(x=>{window.__say=x},Object.assign({parts:[],step:30},m));
  S.search=async()=>{await S.run(()=>{NAV=[];render();addFoodSheet()});await p.waitForSelector('.srchtool[aria-label]')};
  S.mic=()=>p.tap('.srchtool');
  S.lines=()=>S.run(()=>[...document.querySelectorAll('.syrow')].map(r=>[r.querySelector('.syname').textContent.trim(),(r.querySelector('input')||{}).value||'?']));
  S.diary=()=>S.run(()=>ST.food.log.filter(e=>e.date===today()).map(e=>[e.name,e.g,e.mid||null]));
  S.stat=()=>S.run(()=>[(document.querySelector('.synote')||{}).textContent||'',(document.querySelector('#sy_stat')||{}).textContent||'']);
  return S;
}
const SAID=['два','два яйця тост','два яйця, тост з маслом і кава'];
const FOUND=[['Яйце, варене','2'],['Хліб білий','1'],['Масло вершкове','1'],['Кава чорна','1']];
const EATEN=[['Яйце, варене',100],['Хліб білий',25],['Масло вершкове',5],['Кава чорна',237]];

(async()=>{
  const S=await open();
  if(!S){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const {p,z,run}=S;

  await t('the first visit says who hears the voice, and asks for no microphone before that is read',async()=>{
    await S.search();await S.mic();await z(150);
    ok(await p.$('.syfirst'),'nothing about who hears it');
    is(await run(()=>window.__sayLog),[],'the microphone was asked for already');
  });
  await t('said: the foods come as the words do, and nothing is in the diary before Add',async()=>{
    await S.mock({mode:'ok',parts:SAID});await p.tap('#sy_go');await z(500);
    is((await run(()=>window.__sayLog[0])),{start:'uk-UA',interim:true});
    is(await S.lines(),FOUND);is(await S.diary(),[]);
    is(await p.inputValue('#sy_t'),SAID[2]);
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
    is((await S.lines())[1],['Хліб білий','2']);is(await p.inputValue('#sy_t'),SAID[2]);
    is(await run(()=>window.__sayLog.length),0,'it talked over the sentence that was left');
  });
  await t('Add puts all of it in the breakfast it is said at; Undo takes all of it out and gives the sentence back',async()=>{
    await p.tap('#sy_add');await z(400);
    const want=EATEN.map(x=>x[0]==='Хліб білий'?[x[0],50]:x);
    is((await S.diary()).map(x=>x.slice(0,2)),want);
    is(await run(()=>NAV.length),0,'not back on the diary');
    is(await run(()=>dayMeals(today()).filter(m=>m.items&&m.items.length).map(m=>m.id)),['b']);
    await p.tap('.iact');await z(300);
    is(await S.diary(),[]);
    is(await run(()=>formDraftOf('say').f.sy_t),SAID[2]);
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
    await run(()=>{formDraftDrop('say');SAY=null;viewSet('say.way','mic')});
    await S.search();await S.mock({mode:'ok',parts:SAID});
    await S.mic();await z(500);await p.tap('#sy_add');await z(300);   // microphone · Add
    is((await S.diary()).map(x=>x.slice(0,2)),EATEN.map(x=>x[0]==='Хліб білий'?[x[0],50]:x),'two slices, as last time');
    await run(()=>{ST.food.log=ST.food.log.filter(e=>e.date!==today());save()});
  });
  await t('the field stands still while it listens and while the foods come',async()=>{
    await S.search();await S.mock({mode:'ok',parts:SAID,step:120});
    await S.mic();
    const at=[];for(let i=0;i<8;i++){at.push(await run(()=>{const r=document.querySelector('#sy_t').getBoundingClientRect();return[r.top,r.height]}));await z(90)}
    is(new Set(at.map(String)).size,1,'the field moved: '+JSON.stringify(at));
  });
  await t('said again, it is added to what was said',async()=>{
    await S.mock({mode:'ok',parts:['банан']});await p.tap('.sym');await z(400);
    is((await S.lines()).length,5);ok(/кава, банан$/.test(await p.inputValue('#sy_t')));
  });
  await t('Safari that says the words and never the end: the words are kept, the listening ends by itself',async()=>{
    await run(()=>sayClear());await S.mock({mode:'noend',parts:['два яйця']});await run(()=>sayListen());await z(300);
    ok((await S.stat())[1],'it is not listening');await z(3000);
    is(await S.stat(),['','']);is(await S.lines(),[FOUND[0]]);
  });
  const FAIL={'not-allowed':'say.errDenied','service-not-allowed':'say.errNone','audio-capture':'say.errMic','no-speech':'say.errQuiet',network:'say.errNet','language-not-supported':'say.errLang'};
  await t('each documented refusal is said in its own words, and the keyboard way stays',async()=>{
    for(const k in FAIL){
      await run(()=>sayClear());await S.mock({mode:k});await run(()=>sayListen());await z(200);
      is(await S.stat(),[await run(x=>t(x),FAIL[k]),''],k);
      await p.fill('#sy_t','два яйця');await z(400);is(await S.lines(),[FOUND[0]],k+', typed');
    }
  });
  await t('a recogniser that never answers is given up on, and the next visit starts with the keyboard',async()=>{
    await run(()=>sayClear());await S.mock({mode:'mute'});await run(()=>sayListen());await z(8400);
    is(await S.stat(),[await run(()=>t('say.errNone')),'']);
    const n=await run(()=>window.__sayLog.length);await S.search();await S.mic();await z(150);
    is(await run(()=>window.__sayLog.length),n,'it tried the microphone that does not answer again');
    is(await run(()=>document.activeElement.id),'sy_t');
  });
  await t('leaving the screen or the app turns the microphone off',async()=>{
    for(const leave of [()=>navBack(),()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden}]){
      await run(()=>{formDraftDrop('say');SAY=null;viewSet('say.way','mic')});await S.search();await S.mock({mode:'ok',hold:1,parts:['два яйця']});await S.mic();await z(200);
      ok(await run(()=>!!SAYR));const l=await run(()=>window.__sayLog.length);await run(leave);await z(100);
      is(await run(x=>[!!SAYR,window.__sayLog.slice(x)],l),[false,[{abort:1}]]);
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
    ok(await p.$('#sy_yes'),'no question');is(S.sent.length,0);is(S.bodies,[]);
    is((await S.W.call('POST','ai/say',{text:'чізкейк'},S.a)).data.reason,'consent','the server sends without this yes');is(S.sent.length,0);
    await p.tap('#sy_yes');await z(900);
    is(S.bodies,[['/api/ai/say',JSON.stringify({text:L[1][1]})]],'what left the phone');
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
  await t('nothing broke on the page',()=>is(S.P.errors,[]));
  await S.P.close();

  const N=await open({noMic:true,lang:'en'});
  await t('a browser with no speech at all (Firefox): the field at once, and how to dictate into it',async()=>{
    await N.search();await N.mic();await N.z(150);
    is(await N.run(()=>document.activeElement.id),'sy_t');is((await N.stat())[0],'Tap the field, then the microphone on your keyboard, and say it.');
    ok(!(await N.p.$('#sy_go')),'a Speak button that cannot work');
    await N.p.fill('#sy_t','two eggs toast and coffee');await N.z(400);await N.p.tap('#sy_add');await N.z(300);
    is((await N.diary()).map(x=>x[1]),[100,25,237]);is(N.P.errors,[]);
  });
  await N.P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
