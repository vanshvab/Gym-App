/* OVERHUMAN — a roll, a wok, a menu and a pack: what the food list does not have, through the running app

   Ivan, 30 Dec 2026: «Треба щоб він шукав страви і продукти яких немає», «З текстових запитів це має працювати ідентично»,
   «Давай спершу пробувати дешевшу модель … а для складного сонет», «Можна уточнювати питаннями», «Має розуміти все і меню і
   продукти». The real Worker behind the page; Claude's reply is made here in the shape its API gives.
     node test/food-any-screen.test.js   */
const {boot}=require('./probe.js'), H=require('./worker-harness.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const per=(kcal,p,f,c)=>({kcal,p,f,c}), part=(name,en,g,x,own)=>({name,names:[en],g,own:own||0,per:x});
const OIL={q:'На чому смажили?',at:'',on:0,opts:[{t:'Без олії',g:0},{t:'На олії',g:10,name:'олія',names:['olive oil'],per:per(884,0,100,0)}]};
const WOK={i:null,name:'Біф вок із рисом',names:['Beef wok with rice'],g:400,sure:.8,per:per(140,9,5,15),ask:[OIL],
  parts:[part('яловичина','beef sirloin, cooked',100,per(200,27,9,0),1),part('рис','rice, white, cooked',200,per(130,2.7,.3,28),1),part('вок-соус','zzwoksauce',100,per(60,1,1,12),1)]};
const HAIKU='claude-haiku-5-5', SONNET='claude-sonnet-5-5';

(async()=>{
  const sent=[], net={say:()=>'{"foods":[]}'};
  const W=await H.boot({net:async(url,init)=>{
    if(!/anthropic/.test(String(url)))throw new Error('network unavailable in tests');
    const b=JSON.parse(init.body);sent.push(b);const r=net.say(b.model===SONNET,b);
    if(r===null)return new Response('{"error":{"type":"overloaded_error","message":"x"}}',{status:529});
    return new Response(JSON.stringify({content:[{type:'text',text:typeof r==='string'?r:JSON.stringify(r)}],usage:{input_tokens:10,output_tokens:10}}),{status:200,headers:{'content-type':'application/json'}})},
    env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:HAIKU,AI_PROVIDERS:'claude',AI_BURST_MIN:'99',AI_BURST_HOUR:'999',AI_STRONG_DAY:'99',VOICE_DAY:'99',VOICE_ON:'1',AI:{run:async()=>({text:''})}}});
  const a=W.user('anna','Anna');await W.call('POST','consents',{kind:'ai.meal',granted:true,v:'2'},a);
  const P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-28T13:20:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true},
    state:`CL().token=${JSON.stringify(a.token)};CL().user={id:${JSON.stringify(a.id)},handle:'anna',name:'anna'};ST.food.log=ST.food.log.filter(function(e){return e.date!==today()});TAB='food';`,
    wire:page=>page.route('**/api/**',async route=>{
      const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, b=q.postData();
      if(b!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=b;
      const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init)), h={};res.headers.forEach((v,k)=>{h[k]=v});
      await route.fulfill({status:res.status,headers:h,body:Buffer.from(await res.arrayBuffer())})})});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=P.page, z=ms=>p.waitForTimeout(ms), run=(f,x)=>p.evaluate(f,x), on=v=>p.waitForFunction(x=>(SAY&&SAY.on)===x,v,{timeout:15000});
  p.setDefaultTimeout(8000);
  await run(()=>{seenSet('voice',1);aiFeatWrite('meal',true,Date.now())});
  const JPG=Buffer.from((await run(()=>{const c=document.createElement('canvas');c.width=900;c.height=700;c.getContext('2d').fillRect(0,0,900,700);return c.toDataURL('image/jpeg')})).split(',')[1],'base64');
  const shoot=async note=>{sent.length=0;await run(()=>{if(SHEET)closeSheet();NAV=[{screen:'say'}];SAY=null;formDraftDrop('say');render();sayCam()});await z(100);
    await p.setInputFiles('.syci input',{name:'a.jpg',mimeType:'image/jpeg',buffer:JPG});await on('note');if(note)await p.fill('#sy_n',note);await p.tap('#sy_look')};
  const lines=()=>run(()=>sayRows(sayEdit()).map(l=>[l.state,l.state==='ok'?bzName(l.o):l.said,l.state==='ok'?sayG(l):0])), kcal=()=>run(()=>{const l=sayRows(sayEdit())[0];return l.o.x.per.kcal*sayG(l)/100});
  const models=()=>sent.map(x=>x.model);

  /* Ivan, 30 Dec, on his phone: «якщо я натискаю на камеру, мені потрібна камера» */
  const OLD=[{w:null,names:['Mixed vegetables'],g:100,sure:.6},{w:null,names:['Carrots, raw'],g:50,sure:.8}], NEW=OLD.map(x=>Object.assign({name:'Овочі'},x));
  const leave=async f=>{await run(f=>{if(SHEET)closeSheet();NAV=[];SAY=null;formDraftPut('say',f);addFoodSheet()},f);await z(400)};
  const list=ph=>({sy_t:'',sy_e:JSON.stringify({ed:{},ph})});
  const now=()=>run(()=>({on:SAY.on,rows:document.querySelectorAll('.syrow').length,draft:!!formDraftOf('say'),t:document.querySelector('#sy_t').value}));
  await t('a list of a photo was left: the camera button opens the camera, the microphone button listens, the old list is gone',async()=>{
    await leave(list(NEW));await p.tap('.fsayb:nth-of-type(3)');await z(300);let w=await now();is([w.on,w.rows,w.draft],['cam',0,false]);
    await run(()=>{aiFeatWrite('voice',true,Date.now());const m=micStart;window.__heard=0;micStart=function(){window.__heard++;micStart=m}});
    await leave(list(NEW));await p.tap('.fsayb:nth-of-type(2)');await z(300);w=await now();is([await run(()=>window.__heard),w.rows,w.draft],[1,0,false]);
  });
  await t('a sentence was left: the camera opens over it, and with no photo taken the sentence is still there from the card',async()=>{
    await leave({sy_t:'два яйця',sy_e:''});await p.tap('.fsayb:nth-of-type(3)');await z(300);let w=await now();is([w.on,w.rows,w.t,w.draft],['cam',0,'',true]);
    await run(()=>{sayHush();sayKeep();NAV=[];SAY=null;addFoodSheet()});await z(400);await p.tap('.fsayt');await z(300);w=await now();is([w.rows,w.t],[1,'два яйця']);
  });
  await t('under the photo a note is typed or said and can be corrected, also over the list: then the one button counts again with it',async()=>{
    net.say=()=>({foods:[WOK]});await shoot('половина');await on('');const n=sent.length;
    is(await p.inputValue('#sy_n'),'половина');ok(await p.$('#sy_add')&&!(await p.$('#sy_look')),'Add is not offered');
    /* a clarification by voice joins the note and waits to be read over, nothing is sent by itself */
    await run(()=>{window.__mic0=micStart;window.__vs=voiceSend;micStart=o=>{o.live();setTimeout(()=>o.done({}),200)};voiceSend=async()=>({text:'Без олії.'})});
    await p.tap('.synf .iconbtn');await z(100);is(await run(()=>SAY.on),'hear');await z(600);
    is(await p.inputValue('#sy_n'),'половина, Без олії');is(sent.length,n);is((await lines()).length,1,'the list was lost');ok(!(await p.$('#sy_add'))&&await p.$('#sy_look'),'nothing to count again with');
    await p.fill('#sy_n','половина, без олії і рису');net.say=()=>({foods:[Object.assign({},WOK,{g:200})]});await p.tap('#sy_look');await z(100);await on('');
    ok(/без олії і рису/.test(JSON.stringify(sent[sent.length-1])),'the corrected words were not sent');ok(await p.$('#sy_add'),'no Add after counting');
    /* it fails: the list there was stays */
    await p.fill('#sy_n','щось');net.say=()=>({foods:[]});await p.tap('#sy_look');await z(100);await on('');is((await lines()).length,1);
    /* and can be added as it stands; one more try is under the note, and goes when the note is what was counted */
    ok(await p.$('#sy_add'),'counting again failed and the list cannot be added');ok(await p.isVisible('#sy_retry'),'no second try');
    net.say=()=>({foods:[Object.assign({},WOK,{g:300})]});await p.tap('#sy_retry');await z(100);await on('');is((await lines())[0][2],300);ok(!(await p.$('#sy_retry')));
    await p.context().setOffline(true);await p.fill('#sy_n','інше');ok(!(await p.$('#sy_add')),'a new note is not counted by Add');await p.tap('#sy_look');await z(200);ok(await p.$('#sy_add'),'no signal: the list cannot be added');
    await p.fill('#sy_n','ще інше');ok(!(await p.$('#sy_add')));await p.context().setOffline(false);
    await run(()=>{micStart=window.__mic0;voiceSend=window.__vs;SAY=null;formDraftDrop('say')});
  });
  await t('a list read before foods had names is not brought back: no "Not found" rows of an old photo',async()=>{
    await leave(list(OLD));await p.tap('.fsayt');await z(300);const w=await now();is([w.rows,w.on],[0,'']);
    await run(()=>{NAV=[];SAY=null;formDraftDrop('say');render()});
  });

  await t('a wok photographed: one dish with its ingredients, read by the stronger model, and it goes into the diary',async()=>{
    net.say=()=>({foods:[WOK]});await shoot();await on('');is(await lines(),[['ok','Біф вок із рисом',400]]);is(models(),[HAIKU,SONNET]);
    ok(await p.$('.syparts'),'the only dish of the list does not show what is in it');await p.tap('.syinb');await z(80);is((await p.textContent('.syinb')).replace(/[\u2060-\u2064\u200b]/g,''),'яловичина, рис, вок-соус');ok(/AI/.test(await p.textContent('#sy_r0 .sysub')),'not marked as an estimate');
  });
  await t('the question under it: a tap adds the oil and its 88 kcal at once, nothing is asked of AI, and it is still answered after a reload of the screen',async()=>{
    const k=await kcal(), n=sent.length;is(await p.$$eval('.syopt button',l=>l.map(x=>x.getAttribute('aria-pressed'))),['true','false']);
    await p.tap('.syopt button:nth-child(2)');await z(100);const k2=await kcal();ok(Math.abs(k2-k-88.4)<4,k+' → '+k2);is((await lines())[0][2],410);is(sent.length,n);
    await run(()=>{sayKeep();SAY=null;render()});await z(100);is((await lines())[0][2],410,'the answer was lost');is(await p.$$eval('.syopt button',l=>l.map(x=>x.getAttribute('aria-pressed'))),['false','true']);
  });
  await t('its ingredients in its card: less of one ingredient changes that one alone, and the answered question stays answered',async()=>{
    if(!(await p.$('.syparts')))await p.tap('.syinb');await z(80);const g=()=>run(()=>sayRows(sayEdit())[0].parts.map(x=>x.g));const was=await g();is(was.length,4);
    await p.tap('.syparts li:nth-child(2) button:first-of-type');await z(150);const now=await g();is(now,[was[0],was[1]-10,was[2],was[3]]);
    await p.tap('.syopt button:nth-child(1)');await z(100);is(await g(),now.slice(0,3),'the oil is out, the rice as it was set');
    await p.tap('#sy_add');await z(400);is(await run(()=>ST.food.log.filter(e=>e.date===today()).map(e=>[e.name,e.g])),[['Біф вок із рисом',390]]);
  });
  await t('half of it eaten, then a quarter: counted from the whole, and «all» brings the whole back',async()=>{
    net.say=()=>({foods:[WOK]});await shoot();await on('');await p.tap('#sy_r0 .syn');await z(300);const g=()=>run(()=>sayG(sayRows(sayEdit())[0])), tap=n=>p.tap('.syeat .k-chip:nth-child('+n+')').then(()=>z(120));
    const G=[];for(const n of [3,4,2,1]){await tap(n);G.push(await g())}is(G,[200,100,300,400]);
    await tap(3);await run(()=>sayStepIn(0,1));is(await g(),250);await tap(3);is(await g(),125,'half of the new amount');await run(()=>closeSheet());await z(200);
  });
  await t('a banana stays with the cheaper model',async()=>{
    net.say=()=>({foods:[{i:null,name:'Банан',names:['banana'],g:118,sure:.95,per:per(89,1.1,.3,23),parts:[]}]});await shoot();await on('');is(models(),[HAIKU]);is((await lines())[0][2],118);
  });
  await t('the stronger model does not answer: what the first one found is shown',async()=>{
    net.say=s=>s?null:{foods:[WOK]};await shoot();await on('');is((await lines())[0],['ok','Біф вок із рисом',400]);
    ok(await p.$('#sy_strong'),'no way to ask for more precision');net.say=()=>({foods:[{...WOK,g:500,parts:WOK.parts.map(x=>({...x,g:x.g*1.25}))}]});
    await p.tap('#sy_strong');await on('scan').catch(()=>{});await on('');is((await lines())[0][2],500);ok(!(await p.$('#sy_strong')),'offered again after it answered');
  });
  /* Ivan, 30 Dec, with two photos of a restaurant's menu: «Чи може воно розбирати і такі фото і страви з інгредієнтами?» */
  await t('a menu photographed: its dishes are shown, a tap on one works it out from what the menu says is in it',async()=>{
    net.say=(s,b)=>/base64/.test(JSON.stringify(b))?{foods:[],menu:[{no:'5)',name:'Kylling med ris',what:'курка, рис'},{no:'6)',name:'Biff wokk med ris',what:'яловичина, вок-соус, рис'}]}:{foods:[{...WOK,i:undefined,w:'Biff wokk med ris: яловичина, вок-соус, рис',said:false}]};
    await shoot();await on('menu');is(models(),[HAIKU],'a menu needs no second reading');is((await p.$$('#sy_list .k-row')).length,2);
    await p.tap('#sy_list .k-row:nth-child(2)');await on('');is(await lines(),[['ok','Біф вок із рисом',400]]);ok(JSON.stringify(sent[1]).includes('Biff wokk med ris: яловичина, вок-соус, рис'));
    is(await p.inputValue('#sy_t'),'Biff wokk med ris: яловичина, вок-соус, рис');
  });
  await t('a pack: the figures printed on it, not those of a food with that name in the list',async()=>{
    net.say=()=>({foods:[{i:null,name:'Скир Zz ваніль',names:['yogurt'],g:160,sure:.95,label:true,per:per(75,9.5,.2,8.6),parts:[]}]});await shoot();await on('');is((await lines())[0],['ok','Скир Zz ваніль',160]);is(Math.round(await kcal()),120);is(models(),[HAIKU]);
  });
  await t('a note is enough to ask the stronger model at once',async()=>{
    net.say=()=>({foods:[WOK]});await shoot('половина');await on('');is(models(),[SONNET]);is((await lines())[0][2],400);
  });
  await t('a hard one: the cheaper model says only that, and the full answer comes from the stronger',async()=>{
    net.say=s=>s?{foods:[WOK]}:'{"hard":true}';await shoot();await on('');is(models(),[HAIKU,SONNET]);is((await lines())[0][2],400);
  });
  await t('the day of the stronger model used up: a dish is still found, by the cheaper one in full',async()=>{
    W.env.AI_STRONG_DAY='1';net.say=(s,b)=>/hard/.test(JSON.stringify(b))?'{"hard":true}':{foods:[WOK]};await shoot();await on('');is(models(),[HAIKU,HAIKU]);is((await lines())[0][2],400);W.env.AI_STRONG_DAY='99';
  });
  await t('a brand is looked up in the shops: the pack\'s own figures, and only its brand and name are asked for',async()=>{
    const asked=[];await p.route('**search.openfoodfacts.org/**',r=>{asked.push(new URL(r.request().url()).searchParams.get('q'));return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({hits:[{code:'7000000000001',product_name:'Yoghurt vanilje',brands:['xx:zzmeier'],nutriments:{'energy-kcal_100g':92,proteins_100g:3.6,carbohydrates_100g:13,fat_100g:2.9}}]})})});
    net.say=()=>({foods:[{i:null,name:'Zzmeier yoghurt vanilje',brand:'Zzmeier',names:['zzyog'],g:150,sure:.9,per:per(80,4,2,12),parts:[]}]});await shoot();await on('');
    is(await run(()=>{const l=sayRows(sayEdit())[0];return[l.o.x.code,l.o.x.per.kcal,sayG(l)]}),['7000000000001',92,150]);is(asked,['Zzmeier yoghurt vanilje']);
  });
  await t('eaten before with other grams: offered under the estimate, and one tap takes it',async()=>{
    net.say=()=>({foods:[WOK]});await shoot();await on('');is((await lines())[0][2],400);await p.tap('.syusual');await z(100);is((await lines())[0],['ok','Біф вок із рисом',390]);ok(!(await p.$('.syusual')));
  });
  await t('typed in the ordinary search and not found there: one tap, and it is worked out the same way',async()=>{
    net.say=()=>({foods:[{...WOK,i:undefined,w:'біф вок zz',said:false}]});sent.length=0;
    await run(()=>{NAV=[];SAY=null;formDraftDrop('say');render();openSearch('food')});await p.fill('#sq','біф вок zz');await z(900);
    await p.tap('.syaskrow .k-row');await on('');is((await lines())[0],['ok','Біф вок із рисом',400]);is(models(),[HAIKU,SONNET]);
  });
  await t('while typing, a hard sentence is read by the cheaper model only: not every pause costs the stronger one',async()=>{
    sent.length=0;net.say=()=>({foods:[{...WOK,i:undefined,w:'рагу qq',said:false}]});await run(()=>{NAV=[{screen:'say'}];SAY=null;formDraftDrop('say');render()});
    await p.fill('#sy_t','рагу qq');await z(2600);is(models(),[HAIKU]);is((await lines())[0][1],'Біф вок із рисом');
  });
  await t('a food being looked for as it is typed: "looking" stands over the list, not «0 kcal», and the list does not move when the sum comes',async()=>{
    let go;const held=new Promise(r=>go=r);net.say=()=>held;await run(()=>{NAV=[{screen:'say'}];SAY=null;formDraftDrop('say');render()});
    const top=()=>run(()=>document.querySelector('.sylist').getBoundingClientRect().top);
    await p.fill('#sy_t','qqzz wwxx');await z(700);ok(await p.$('#sy_tot .k-waitin'),'nothing says it is looking');ok(!(await p.$('#sy_tot .sykc')),'0 kcal is shown');const y=await top();
    go({foods:[{...WOK,i:undefined,w:'qqzz wwxx',said:false}]});await p.waitForSelector('#sy_tot .sykc');await z(700);ok(Math.abs(await top()-y)<1,'the list jumped');
    net.say=()=>null;await p.fill('#sy_t','qqzz wwxx yy');await z(700);await p.waitForSelector('#sy_tot .sykc');
  });
  await t('a long sentence over its list shows whole lines, none cut through',async()=>{
    net.say=()=>({foods:[{...WOK,i:undefined,w:'біф вок',said:false}]});
    await run(()=>{NAV=[{screen:'say'}];SAY=null;formDraftDrop('say');render();SAY=sayNow();sayText('Сьогодні на обід тарілка біф вок із рисом, овочами та грибами, а потім ще половина яблука');sayAiNow()});await z(200);await on('');await z(600);
    const h=await run(()=>{const f=document.querySelector('#sy_t'),c=getComputedStyle(f),b=document.querySelector('#sy_top').getBoundingClientRect(),l=parseFloat(c.lineHeight);return(b.height-2*parseFloat(c.paddingTop))/l});
    ok(Math.abs(h-2)<.1,'lines shown: '+h);
    /* come back to, it has that size before the first frame, so the list does not jump */
    is(await run(async()=>{const b=()=>document.querySelector('#sy_top').offsetHeight, was=b();render();await Promise.resolve();return b()===was}),true,'drawn again, the list starts higher and jumps');
    /* and one that grows past its line while it is typed on: the list stays where it is, also when the field is left */
    await run(()=>{sayText('біф вок із рисом');sayAiNow()});await z(200);await on('');await z(600);const top=()=>run(()=>document.querySelector('.sylist').getBoundingClientRect().top), y=await top();
    await p.tap('#sy_t');await p.type('#sy_t',' та ще трохи овочів і грибів зверху',{delay:0});await z(500);await run(()=>{document.activeElement.blur();sayPaint()});await z(200);is(Math.round(await top()-y),0,'the list moved');
  });
  await t('the yes to AI did not reach the account: it is sent again, and the next try works',async()=>{
    await W.call('POST','consents',{kind:'ai.meal',granted:false,v:'2'},a);net.say=()=>({foods:[WOK]});
    await shoot();await on('note');await z(500);await p.tap('#sy_look');await z(100);await on('');is((await lines()).length,1);
  });
  await t('nothing broke on the page',async()=>is(P.errors||[],[]));
  console.log('\n'+pass+' passed, '+fail+' failed');await P.close();process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e));process.exit(1)});
