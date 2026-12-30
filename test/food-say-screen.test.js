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
  const sent=[], heard=[], net={say:'{"foods":[]}',said:'Два яйця, тост з маслом і кава.'};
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
        if(/\/ai\/(meal|voice)/.test(u.pathname))bodies.push([u.pathname,b]);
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
  S.mic=()=>p.tap('.fsayb[onclick*="mic"]');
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
    await run(()=>seenSet('voice',null));await S.search().catch(()=>{});ok(!(await p.$('.fsay')));await run(()=>seenSet('voice',1));
  });
  await t('the first tap asks where the voice may go, and the microphone is not touched before the yes',async()=>{
    await S.search();await S.mic();await z(200);
    is(await p.textContent('.syas h3'),await run(()=>t('say.vAskT')));is(await S.log(),[]);is(S.heard.length,0);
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
    const marks=()=>run(()=>[...document.querySelectorAll('.syrow')].map(r=>!!r.querySelector('.syamt.est')));
    is(await marks(),[false,true,true,true]);
    await p.tap('#sy_r1 .syn');await z(400);await p.tap('.systep button:last-child');ok(/2/.test(await p.textContent('.systep output')));await run(()=>closeSheet());await z(300);
    is((await S.lines())[1],['Хліб білий','2']);is(await marks(),[false,false,true,true]);
  });
  await t('the page is reloaded in the middle: the words and the changed amount are still here',async()=>{
    await p.reload({waitUntil:'load'});await z(700);
    const at=await run(()=>NAV.length&&NAV[NAV.length-1].screen);
    if(at!=='say'){await run(()=>{if(SHEET)closeSheet()});await S.search();await p.tap('.fsayt');await z(150)}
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
      return{on:SAY.on,at:[q('.k-title,.k-htitle'),q('.syhear'),q('.wv'),q('.syunder'),q('#sy_bar .k-btn')].join('|'),tip:(document.querySelector('.sytip p')||{}).textContent||''}});
      if(!/^(wait|hear)$/.test(r.on))break;at.push(r.at);if(r.tip&&!tips.includes(r.tip))tips.push(r.tip);await z(110)}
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
  await t('«Мікрофон тут не працює» on an iPhone, after any sound of the app: the microphone comes on, a signal meanwhile does not end it, and signals are ambient again after',async()=>{
    const type=()=>run(()=>navigator.audioSession.type);
    await run(()=>Object.defineProperty(navigator,'audioSession',{value:{type:'auto'},configurable:true}));
    await run(()=>{sndCtx()});is(await type(),'ambient','the app made a sound:');
    await S.sound({talk:2});await run(()=>{sayClear();sayListen()});await S.on('hear');is(await type(),'play-and-record');
    await run(()=>{sndCtx()});is(await type(),'play-and-record','a signal while listening:');
    await run(()=>{sayHush()});is([await type(),await run(()=>MIC)],['ambient',null],'after it:');
    await S.sound({deny:'NotAllowedError'});await run(()=>{sayClear();sayListen()});await S.on('');is(await type(),'ambient','refused:');
    await run(()=>{delete navigator.audioSession});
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
    const c=await run(()=>[...document.querySelectorAll('.sych .sypick')].map(b=>b.textContent.trim()));
    ok(c.length>=3&&c.length<=4,'choices: '+c);
    await p.tap('.sych .sypick');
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
  await t('a word this phone does not know: Claude after a yes to this question, names and grams only, two foods are a choice',async()=>{
    const say=x=>{S.net.say=JSON.stringify({foods:x})};
    await run(()=>sayClear());await p.fill('#sy_t','два яйця і хачапурі');await z(400);
    const L=await run(()=>sayRows(sayEdit()).map(l=>[l.state,l.said]));is(L[1][0],'none',JSON.stringify(L));
    say([{w:'два яйця',names:['egg, hard-boiled'],g:100,said:true,sure:.95},{w:'хачапурі',names:['cheesecake','borscht'],g:150,said:false,sure:.4}]);
    const ask=()=>run(()=>document.querySelector('.sypick[onclick="sayAiNow()"]').click());
    await ask();await z(400);
    ok(await p.$('#sy_vyes'),'no question');is(S.sent.length,0);is(S.bodies.filter(x=>/meal/.test(x[0])),[]);
    await p.tap('#sy_vyes');await S.on('');await z(300);
    is(S.bodies.filter(x=>/meal/.test(x[0])),[{quick:true,text:'два яйця і хачапурі',lang:'uk'},{strong:true,text:'два яйця і хачапурі',lang:'uk'}].map(b=>['/api/ai/meal',JSON.stringify(b)]),'what left the phone: the sentence, whole, and once more for the stronger model, as the first was not sure');
    is(S.sent.map(x=>x.model),['claude-haiku-5-5','claude-sonnet-5-5']);ok(!/anna/i.test(JSON.stringify(S.sent[0])),'the person went too');
    is(await run(()=>{const l=sayRows(sayEdit())[1];return[l.state,l.alts.map(o=>o.x.en)]}),['ask',['Cheesecake','Borscht']],'taken without a tap');
    await p.tap('.sych .sypick');await z(200);
    is(await run(()=>{const l=sayRows(sayEdit())[1];return[l.state,sayG(l),l.guess]}),['ok',150,true]);ok(/AI/.test(await p.textContent('#sy_r1 .sysub')),'its grams are not marked');
  });
  await t('said with the yes given: what the phone cannot settle is asked, what was said is not changed, and the list arrives once',async()=>{
    S.net.say=JSON.stringify({foods:[{w:'Два яйця',names:['egg, hard-boiled'],g:100,said:true,sure:.95},{w:'хачапурі',names:['bread, white'],g:60,said:false,sure:.9}]});S.net.said='Два яйця, хачапурі.';await S.sound();const n=S.sent.length;
    await run(()=>{sayClear();window.__n=0;const f=sayRowHtml;window.sayRowHtml=function(l,i){if(!i)window.__n++;return f(l,i)};sayListen()});await S.on('hear');await S.on('');
    is(S.sent.length,n+1);is(await run(()=>[window.__n,sayRows(SAY).map(l=>[sayG(l),!!l.guess])]),[1,[[100,false],[60,true]]]);
  });
  /* Ivan, 29 Dec: «якщо людина скаже там велике речення і дуже багато слів, які не зв'язні, не відповідають їжі, воно
     повинно із того всього наговореного виділити тільки їжу». Before: «мами» was a choice of poppy seeds and maki, «вона
     зробила» a food not found. Grams by hand: compote 250 g as Claude counted it. */
  await t('a long sentence with talk around the food: only the foods are on the list, nothing of the talk',async()=>{
    S.net.said='Ну короче на обід я був у мами, вона зробила вареники з картоплею, штук десять мабуть, і ще компот';
    S.net.say=JSON.stringify({foods:[{w:'вареники з картоплею, штук десять',names:['Varenyky with potato'],g:400,said:true,sure:.9},{w:'компот',names:['Fruit compote'],g:250,said:false,sure:.8}]});
    await S.sound({talk:3.5});await run(()=>{sayClear();sayListen()});await S.on('hear');await S.on('');await z(300);
    const L=await run(()=>sayRows(SAY).map(l=>[l.state,l.said]));
    is(L.map(x=>x[1]),['вареники з картоплею, штук десять','компот'],'the lines');ok(L.every(x=>x[0]==='ok'),JSON.stringify(L));
    is(await run(()=>[...document.querySelectorAll('.syask')].length),0,'a question about the talk');
    is(await run(()=>sayG(sayRows(SAY)[1])),250);
    const b=JSON.parse(S.bodies.filter(x=>/meal/.test(x[0])).at(-1)[1]);is(Object.keys(b).sort(),['lang','quick','text'],'the sentence went whole, as one');
  });
  /* «описати страву. AI буде сам робити це все» — typed, and a moment after the typing stops the foods are there; the
     field keeps the finger and the words. */
  await t('a dish described by typing: a moment after the last key the AI list is there, and the field still has the focus and the text',async()=>{
    S.net.say=JSON.stringify({foods:[{w:'салат з огірків і помідорів',names:['Cucumber and tomato salad'],g:200,said:false,sure:.8},{w:'ложка сметани',names:['Sour cream'],g:15,said:true,sure:.9}]});
    await run(()=>sayClear());const n=S.bodies.length, T='зробив салат з огірків і помідорів, заправив ложка сметани, з\'їв усе';
    await p.focus('#sy_t');await p.keyboard.type(T,{delay:5});await z(600);is(S.bodies.length,n,'asked while still typing');
    await z(1600);is(S.bodies.length,n+1,'asked once');
    is(await run(()=>sayRows(SAY).length),2);
    is(await run(()=>[document.activeElement&&document.activeElement.id,document.querySelector('#sy_t').value]),['sy_t',T]);
  });
  await t('AI over its limit says when it is back, with no money in it',async()=>{
    await run(()=>{window.__api=api;window.api=async()=>({off:true,reason:'limit',limit:'month',retry:9*86400,left:0});sayClear()});
    await p.fill('#sy_t','хінкалі');await z(400);await run(()=>sayAiNow());await z(300);
    const x=(await S.stat())[0];is(x,await run(()=>aiLimitText({limit:'month',retry:9*86400,left:0})));ok(!/[$€]|дол/i.test(x),x);
    await run(()=>{window.api=window.__api});
  });
  await t('a photo: nothing leaves before the yes, it goes small with no place in it, and is kept nowhere',async()=>{
    /* a real JPEG of 2000 x 1500 with an EXIF block that says GPS */
    const jpg=Buffer.from((await run(()=>{const c=document.createElement('canvas');c.width=2000;c.height=1500;const x=c.getContext('2d');x.fillStyle='#a52';x.fillRect(0,0,2000,1500);return c.toDataURL('image/jpeg',.8)})).split(',')[1],'base64');
    const ex=Buffer.from('Exif\0\0GPSLatitude 50.45'), h=Buffer.from([0xff,0xe1,0,ex.length+2]), file=Buffer.concat([jpg.subarray(0,2),h,ex,jpg.subarray(2)]);
    await S.W.call('POST','consents',{kind:'ai.meal',granted:false,v:'1'},S.a);
    await run(()=>{sayClear();aiFeatWrite('meal',false,Date.now());sayCam()});await z(300);const n=S.sent.length, b0=S.bodies.length;
    await p.setInputFiles('.syci input',{name:'a.jpg',mimeType:'image/jpeg',buffer:file});await S.on('note');
    await p.fill('#sy_n','смажене на олії');await p.tap('#sy_look');await z(400);ok(await p.$('.syas'));is(S.sent.length,n);is(S.bodies.length,b0);
    S.net.say=JSON.stringify({foods:[{i:null,names:['Rice, brown, cooked'],g:180,sure:.9},{i:null,names:['chicken breast, grilled'],g:130,sure:.9},{i:null,names:['olive oil'],g:10,sure:.8}]});
    await p.tap('#sy_vyes');await S.on('');await z(700);
    const b=JSON.parse(S.bodies.at(-1)[1]), raw=Buffer.from(b.image.split(',')[1],'base64');is([Object.keys(b).sort(),b.note],[['image','lang','note','strong'],'смажене на олії']);
    ok(!/Exif|GPS/.test(raw.toString('latin1')),'the photo went with its EXIF');is(await run(async u=>{const i=new Image();i.src=u;await i.decode();return[i.width,i.height]},b.image),[1024,768]);
    is(await run(()=>sayRows(SAY).map(l=>[l.o.b,sayG(l),l.guess])),[['rice-b-c',180,true],['chk-cook',130,true],['olive-oil',10,true]]);is(await S.diary(),[]);
    is(await run(()=>{sayKeep();return/data:image/.test(JSON.stringify(Object.assign({},localStorage))+JSON.stringify(Object.assign({},sessionStorage))+JSON.stringify(ST))}),false,'the photo was kept');
    /* 180 g of brown rice by its own row: the calories are the app's */
    ok((await p.textContent('#sy_r0 .sysub')).includes(String(await run(()=>Math.round(baseById('rice-b-c').per.kcal*1.8)))));
    await p.tap('#sy_add');await z(400);is((await S.diary()).map(x=>x[1]),[180,130,10]);await p.tap('.iact');await z(300);is(await S.diary(),[]);
    ok(!(await run(()=>SAY&&SAY.img)),'the photo outlived the list');
  });
  await t('the camera is refused: said so, and the gallery is there; leaving the viewfinder turns the camera off',async()=>{
    await S.sound({deny:'NotAllowedError'});await run(()=>{NAV=[{screen:'say'}];SAY=null;formDraftDrop('say');render();sayCam()});await z(300);ok(await p.$('.sycam.none'));ok(await p.$('.syci input'));
    await S.sound();await run(()=>sayCam());await z(300);is(await run(()=>CAM.owner),'meal');await run(()=>navBack());await z(300);is(await run(()=>CAM.owner),null);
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
    await S.W.call('POST','consents',{kind:'ai.voice',granted:true,v:'2'},o);S.net.said='Два яйця, тост і кава з молоком.';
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
  await t('VOICE_ON off, Pro on sale: the owner goes the whole way from Admin, voice, photo and note, through his own two questions',async()=>{
    const o=S.W.owner('ivan2','Ivan'), DB=S.W.DB.db;S.W.env.VOICE_ON='0';S.W.env.PRO_LAUNCH='2020-01-01T00:00:00Z';S.W.env.STRIPE_SECRET_KEY='x';S.W.env.STRIPE_WEBHOOK_SECRET='x';
    S.net.said='Два яйця, хачапурі.';S.net.say=JSON.stringify({foods:[{w:'Два яйця',names:['egg, hard-boiled'],g:100,said:true,sure:.95},{w:'хачапурі',names:['bread, white'],g:60,said:false,sure:.9}]});
    await run(u=>{CL().token=u.token;CL().user={id:u.id,handle:u.handle,name:u.handle};ADM_TOK=String(u.token);ADM_OWNER={until:Date.now()+9e6};ADM_ASKED=true;ST.settings.aiFeat={};
      ST.food.log=ST.food.log.filter(e=>e.date!==today());formDraftDrop('say');SAY=null;VT=null;seenSet('voice',null);TAB='more';NAV=[];go('adminVoice')},{token:o.token,id:o.id,handle:o.handle});
    const h0=S.heard.length,s0=S.sent.length;await z(300);await p.tap('[onclick="sayOpen()"]');await z(300);
    /* voice: his question, then the list */
    await S.sound();await p.tap('.sytwo button[onclick="sayListen()"]');await z(400);is(await S.log().then(l=>l.slice(-1)),['off'],'the microphone before the yes');is(S.heard.length,h0);
    is(await p.textContent('.syas h3'),await run(()=>t('say.vAskT')));await p.tap('#sy_vyes');await S.on('hear');await S.on('');
    is(S.heard.length,h0+1);is(S.sent.length,s0,'Claude was asked before his second yes');is((await S.lines())[0],['Яйце, варене','2']);
    /* the word the phone does not know: the second question */
    await run(()=>document.querySelector('.sypick[onclick="sayAiNow()"]').click());await z(400);is(await p.textContent('.syas h3'),await run(()=>t('say.mAskT')));await p.tap('#sy_vyes');await S.on('');await z(300);
    is(S.sent.length,s0+1);is(await run(()=>sayRows(SAY).map(l=>[sayG(l),l.state])),[[100,'ok'],[60,'ok']]);
    is(DB.prepare("SELECT kind,granted,v FROM consents WHERE user_id=? AND kind LIKE 'ai.%' ORDER BY kind").all(o.id).map(r=>[r.kind,r.granted,r.v]),[['ai.meal',1,'2'],['ai.voice',1,'2']]);
    await p.tap('#sy_add');await z(500);is((await S.diary()).map(x=>x[1]),[100,60]);
    /* the photo with a note */
    await run(()=>{if(SHEET)closeSheet();TAB='more';NAV=[];go('adminVoice')});await z(300);await p.tap('[onclick="sayOpen()"]');await z(300);await p.tap('.sytwo button[onclick="sayCam()"]');await z(300);
    const jpg=Buffer.from((await run(()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;c.getContext('2d').fillRect(0,0,900,1200);return c.toDataURL('image/jpeg')})).split(',')[1],'base64');
    await p.setInputFiles('.syci input',{name:'a.jpg',mimeType:'image/jpeg',buffer:jpg});await S.on('note');await p.fill('#sy_n','половина порції');
    S.net.say=JSON.stringify({foods:[{i:null,names:['Rice, brown, cooked'],g:90,sure:.9}]});await p.tap('#sy_look');await S.on('scan').catch(()=>{});await S.on('');await z(700);
    is(S.sent.length,s0+2,'a photo with a note goes to the stronger model at once');ok(JSON.stringify(S.sent.at(-1)).includes('половина порції'));is(await run(()=>sayRows(SAY).map(l=>sayG(l))),[90]);await p.tap('#sy_add');await z(400);is((await S.diary()).map(x=>x[1]),[100,60,90]);
  });
  await t('at that same moment another account has no way in, and the server refuses both, whatever it said yes to',async()=>{
    const u=S.W.user('gala','Gala'), h0=S.heard.length, s0=S.sent.length;for(const k of ['ai.voice','ai.meal'])await S.W.call('POST','consents',{kind:k,granted:true,v:'2'},u);
    const wav=JSON.parse(S.bodies.filter(x=>/voice/.test(x[0])).at(-1)[1]).wav, img=JSON.parse(S.bodies.filter(x=>/data:image/.test(x[1])).at(-1)[1]).image;
    is((await S.W.call('POST','ai/voice',{wav,lang:'uk'},u)).data,{off:true,reason:'unset'});is((await S.W.call('POST','ai/voice',{wav,lang:'uk',try:true},u)).data,{off:true,reason:'unset'});
    is((await S.W.call('POST','ai/meal',{image:img,note:'x',lang:'uk'},u)).data,{off:true,reason:'unset'});is((await S.W.call('POST','ai/meal',{text:'хачапурі',items:['хачапурі'],lang:'uk'},u)).data,{off:true,reason:'unset'});
    is([S.heard.length,S.sent.length],[h0,s0]);is((await S.W.call('GET','pulse',undefined,u)).data.voice,0);
    await run(x=>{CL().token=x.token;CL().user={id:x.id,handle:x.handle,name:x.handle};ADM_TOK=null;ADM_OWNER=null;ADM_ASKED=false;ST.settings.aiFeat={};seenSet('voice',null);NAV=[];TAB='food';render();addFoodSheet()},{token:u.token,id:u.id,handle:u.handle});
    await z(500);ok(!(await p.$('.fsay')),'the card is there');ok(await p.$('.fways'));is(await run(()=>accFeats().filter(k=>AI_ASKED.includes(k))),[]);
    await run(()=>{NAV=[];TAB='more';render();go('adminVoice')});await z(300);ok(!(await p.$('[onclick="sayOpen()"]')),'Admin opened for another account');
  });
  await t('switched on, an account without Pro sees the card with its label; a tap opens the window with Pro and Max, and nothing is heard or sent',async()=>{
    const u=S.W.user('hanna','Hanna'), h0=S.heard.length, s0=S.sent.length, m0=(await S.log()).length;S.W.env.VOICE_ON='1';S.W.env.PRO_SPLIT='1';   // as wrangler.toml has them
    S.W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.now()-100*864e5,u.id);
    for(let i=0;i<31;i++){const x=S.W.user('early'+i,'E');S.W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.now()-(300-i)*864e5,x.id)}   // the testers' places are taken
    for(const k of ['ai.voice','ai.meal'])await S.W.call('POST','consents',{kind:k,granted:true,v:'2'},u);
    is((await S.W.call('GET','pulse',undefined,u)).data.voice,1);
    const wav=JSON.parse(S.bodies.filter(x=>/voice/.test(x[0])).at(-1)[1]).wav;is((await S.W.call('POST','ai/voice',{wav,lang:'uk'},u)).data.reason,'plan');
    is((await S.W.call('POST','ai/meal',{text:'хачапурі',items:['хачапурі'],lang:'uk'},u)).data.reason,'plan');
    await run(async x=>{CL().token=x.token;CL().user={id:x.id,handle:x.handle,name:x.handle};PRO={tok:null};await proLoad(true);seenSet('voice',1);SAY=null;NAV=[];TAB='food';render();addFoodSheet()},{token:u.token,id:u.id,handle:u.handle});
    await z(500);ok(await p.$('.fsay .k-pro'),'no label');
    for(const [k,w] of [['mic','pro.whyVoice'],['cam','pro.whyMeal']]){
      await p.tap('.fsayb[onclick*="'+k+'"]');await p.waitForSelector('.pro-pop');await z(400);
      is(await run(()=>[document.querySelector('.pro-pop h3').textContent,document.querySelector('.pro-pop .now').textContent]),await run(w=>[t('pro.popT'),t(w)],w));
      await p.tap('.pro-pop .k-btn:not(.primary)');await z(500);ok(!(await p.$('.pro-pop')),'still open');ok(await p.$('.fsay'),'not back at Add food')}
    is([S.heard.length,S.sent.length,(await S.log()).length],[h0,s0,m0]);
    await p.tap('.fsayb[onclick*="mic"]');await p.waitForSelector('#pro_popgo');await z(400);await p.tap('#pro_popgo');await z(400);is(await run(()=>NAV[NAV.length-1].screen),'pro');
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
  await t('"tomorrow for lunch" is written down on tomorrow, and the words after Add say so; several meals go each to its own',async()=>{
    const put=async x=>{await N.run(()=>{SAY=null;formDraftDrop('say');ST.food.log=ST.food.log.filter(e=>e.date<today());NAV=[{screen:'say'}];render()});await N.p.fill('#sy_t',x);await N.z(400)};
    const kept=()=>N.run(()=>ST.food.log.filter(e=>e.date>=today()).map(e=>[e.date===today()?0:e.date===addDays(today(),1)?1:e.date,e.mid]));
    await put('tomorrow for lunch rice');
    is(await N.p.textContent('.sywhen'),'Lunchtomorrow');
    await N.p.tap('#sy_add');await N.z(400);
    is(await kept(),[[1,'l']]);
    ok(await N.run(()=>document.body.textContent.includes('Added: Lunch, tomorrow')),'it does not say where the food went');
    await N.p.tap('.iact');await N.z(300);is(await kept(),[],'Undo left it on tomorrow');
    await put('tomorrow for breakfast porridge, for lunch rice, for dinner salmon');
    is(await N.run(()=>[...document.querySelectorAll('.sygrp')].map(x=>x.textContent)),['Breakfasttomorrow','Lunchtomorrow','Dinnertomorrow']);
    await N.p.tap('#sy_add');await N.z(400);
    is(await kept(),[[1,'b'],[1,'l'],[1,'d']]);
    await put('in three weeks for lunch rice');
    ok((await N.p.textContent('.syhint')).includes('a week ahead'),'a day out of reach is not said');is(N.P.errors,[]);
  });
  await N.P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
