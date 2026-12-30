/* OVERHUMAN — POST /api/ai/meal: a photo or a sentence → names of foods and grams, through the real Worker

   Claude's reply is made here in the shape its API gives (content, usage). Money by hand from AI_PRICE for
   claude-haiku-5-5, $0.10 in and $0.50 out for a million tokens: 1 450 in and 200 out are $0.000245.
     node test/worker-meal.test.js   */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(x,m){if(!x)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const IMG='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(300,7)]).toString('base64');
const RICE={i:null,names:['Rice, brown, cooked'],g:180,sure:.9}, NOTE='смажене на олії', SAID='тост з сиром';
(async()=>{
  const sent=[], st={say:JSON.stringify({foods:[RICE]})}, logs=[], real=console.log;
  const W=await H.boot({net:async(u,i)=>{if(!/anthropic/.test(String(u)))throw new Error('another address: '+u);sent.push(JSON.parse(i.body));
    return new Response(JSON.stringify({content:[{type:'text',text:st.say}],usage:{input_tokens:1450,output_tokens:200}}),{status:200,headers:{'content-type':'application/json'}})},
    env:{VOICE_ON:'1',AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude',AI_BURST_MIN:'999',AI_BURST_HOUR:'999'}});
  const yes=(u,g)=>W.call('POST','consents',{kind:'ai.meal',granted:g!==false,v:'2'},u), a=W.user('anna','Anna');
  const ask=(b,u)=>W.call('POST','ai/meal',b,u||a), photo=x=>Object.assign({image:IMG,lang:'uk'},x), line=x=>Object.assign({text:SAID,items:['сиром'],lang:'uk'},x);
  await t('a stranger is refused, and nothing is asked',async()=>{is((await W.call('POST','ai/meal',photo())).status,401);is(sent.length,0)});
  await t('without a yes to this very question neither the photo nor the words leave',async()=>{for(const b of [photo(),line()])is((await ask(b)).data,{off:true,reason:'consent'});is(sent.length,0)});
  await t('a yes to an earlier wording is not a yes to this one',async()=>{
    await W.call('POST','consents',{kind:'ai.meal',granted:true,v:'1'},a);is((await ask(photo())).data,{off:true,reason:'consent'});is(sent.length,0);
  });
  await yes(a);
  await t('a photo with its note: names and grams come back, and Claude got exactly the picture and the note',async()=>{
    is((await ask(photo({note:NOTE}))).data,{foods:[RICE]});const s=JSON.stringify(sent[0]);ok(s.includes(IMG.split(',')[1])&&s.includes(NOTE));ok(!/Anna|anna/.test(s),'the name went along');
  });
  await t('what it cost is in the ledger, and nothing of the photo or the words is anywhere in the database or the log',async()=>{
    st.say=JSON.stringify({foods:[{i:0,names:['cottage cheese','cheddar cheese'],g:25,sure:.5}]});console.log=(...x)=>logs.push(x.join(' '));
    const r=(await ask(line())).data;console.log=real;is(r.foods[0].names.length,2);
    const rows=W.DB.db.prepare("SELECT usd FROM ai_calls WHERE kind='meal'").all();is(rows.length,2);rows.forEach(x=>ok(Math.abs(x.usd-.000245)<1e-9,'$'+x.usd));
    const all=W.DB.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>JSON.stringify(W.DB.db.prepare('SELECT * FROM "'+x.name+'"').all())).join()+logs.join();
    for(const w of [NOTE,SAID,'cottage cheese','brown, cooked',IMG.slice(30,80)])ok(!all.includes(w),w);
  });
  await t('the same photo again is asked again: no copy of the answer was kept',async()=>{const n=sent.length;st.say=JSON.stringify({foods:[RICE]});await ask(photo());await ask(photo());is(sent.length,n+2)});
  /* Ivan, 30 Dec: «коли я фоткаю якісь роли чи булочку чи biff wok та інше. Воно не знаходить нічого»: one odd entry used to
     refuse the whole plate. */
  await t('an entry with no name or a strange weight is left out, and the rest of the plate stays',async()=>{
    for(const f of [{...RICE,names:['<b>rice</b>']},{...RICE,names:[]},{...RICE,g:0},{...RICE,g:9000},{...RICE,g:'100'},null,7]){
      st.say=JSON.stringify({foods:[RICE,f]});is((await ask(photo())).data,{foods:[RICE]},JSON.stringify(f))}
    st.say=JSON.stringify({foods:[RICE,{...RICE,names:['7 Up'],sure:2}]});is((await ask(photo())).data.foods[1],{i:null,names:['7 Up'],g:180,sure:.5});
    st.say='no';is((await ask(photo())).data.reason,'shape');
    st.say=JSON.stringify({foods:[{...RICE,g:0}]});is((await ask(photo())).data.reason,'shape','nothing of it can be used');
    for(const i of [1,-1,null,.5]){st.say=JSON.stringify({foods:[{...RICE,i}]});is((await ask(line())).data.reason,'shape','i '+i)}
    st.say='{"foods":[],"advice":"eat less"}';is((await ask(photo())).data,{foods:[]});
  });
  const P=(kcal,p,f,c)=>({kcal,p,f,c}), BEEF={name:'яловичина',names:['Beef, fried'],g:100,own:2,per:P(250,26,16,0)}, NOOD={name:'локшина',names:['Noodles, cooked'],g:200,own:0,per:P(138,4.5,2.1,25)};
  const OIL={q:'На чому смажили?',at:'',on:0,opts:[{t:'Без олії',g:0},{t:'На олії',g:10,name:'олія',names:['Oil, sunflower'],per:P(884,0,100,0)}]};
  const WOK={i:null,names:['Beef wok with noodles'],g:300,sure:.8,name:'Біф вок',per:P(180,11,7,17),parts:[BEEF,NOOD],ask:[OIL]};
  await t('a dish comes with its figures, its ingredients and a question',async()=>{st.say=JSON.stringify({foods:[WOK]});is((await ask(photo())).data,{foods:[WOK]})});
  await t('impossible figures, a broken ingredient or a question that cannot be answered are dropped, the dish is not',async()=>{
    const one=async f=>{st.say=JSON.stringify({foods:[{...WOK,...f}]});return(await ask(photo())).data.foods[0]};
    for(const per of [P(950,0,100,0),P(300,60,30,30),{kcal:100},P(-1,0,0,0)])ok(!('per' in await one({per})),JSON.stringify(per));
    ok(!('parts' in await one({parts:[BEEF,{...NOOD,g:-5}]})),'a dish short of an ingredient would be counted short');
    for(const q of [{...OIL,on:5},{...OIL,on:1},{...OIL,opts:OIL.opts.slice(0,1)},{...OIL,q:'<b>'},{...OIL,opts:[OIL.opts[0],{t:'На олії',g:10}]}])ok(!('ask' in await one({ask:[q]})),JSON.stringify(q));
    is((await one({ask:[OIL,OIL,OIL]})).ask.length,2);
    is((await one({ask:[{...OIL,at:'яловичина',on:1}]})).ask[0].at,'яловичина');
  });
  await t('a pack: figures read off it are marked as read, on a photo only',async()=>{
    const Y={i:null,names:['Yogurt'],g:150,sure:.9,name:'Йогурт',per:P(60,10,.2,4),label:true};st.say=JSON.stringify({foods:[Y]});is((await ask(photo())).data.foods[0].label,true);
    st.say=JSON.stringify({foods:[{...Y,i:0}]});ok(!('label' in (await ask(line())).data.foods[0]));
  });
  /* Ivan, 30 Dec, with two photos of a restaurant's menu: «Чи може воно розбирати і такі фото і страви з інгредієнтами?» */
  await t('a photo of a menu: its dishes to pick from; markup, nameless lines and more than forty are not passed on',async()=>{
    st.say=JSON.stringify({foods:[],menu:[{no:'6)',name:'Biff med ris',what:'яловичина, овочі, рис'},{no:'',name:'<i>x</i>',what:''},{name:'Suppe'},null]});
    is((await ask(photo())).data,{foods:[],menu:[{no:'6)',name:'Biff med ris',what:'яловичина, овочі, рис'},{no:'',name:'Suppe',what:''}]});
    st.say=JSON.stringify({foods:[],menu:Array(60).fill({no:'1',name:'Suppe',what:''})});is((await ask(photo())).data.menu.length,40);
    st.say=JSON.stringify({foods:[RICE],menu:[{no:'1',name:'Suppe',what:''}]});is((await ask(photo())).data,{foods:[RICE]});
  });
  await t('the cheaper model by default, the stronger one only when asked for, for a photo and for words',async()=>{
    st.say=JSON.stringify({foods:[RICE]});
    for(const [b,m] of [[photo(),'claude-haiku-5-5'],[photo({strong:true}),'claude-sonnet-5-5'],[{text:SAID,lang:'uk',strong:true},'claude-sonnet-5-5'],[{text:SAID,lang:'uk'},'claude-haiku-5-5']]){await ask(b);is(sent[sent.length-1].model,m)}
    st.say='{"hard":true}';is((await ask(photo({quick:true}))).data,{foods:[],hard:true});ok(/"hard":true/.test(JSON.stringify(sent.at(-1)).replace(/\\\\/g,'').replace(/\\"/g,'"')));
    is((await ask(photo())).data.reason,'shape','the short answer only where it was asked for');
    st.say=JSON.stringify({foods:[{...RICE,per:[130,2.7,.3,28]}]});is((await ask(photo())).data.foods[0].per,P(130,2.7,.3,28));
    for(const x of [{quick:1},{quick:true,strong:true}])is((await ask(photo(x))).status,400);
    is((await ask(photo({strong:'claude-opus-5-6'}))).status,400,'the phone does not choose a model');
  });
  await t('only the two shapes the phone makes are taken',async()=>{
    const n=sent.length;
    for(const b of [{},photo({image:'data:image/png;base64,AAAA'}),photo({image:'https://x.y/a.jpg'}),photo({note:'x'.repeat(401)}),photo({note:7}),photo({lang:'ru'}),photo({text:'x'}),line({items:[]}),line({items:Array(13).fill('x')}),line({text:'x'.repeat(401)}),line({items:['a\nb']}),line({kcal:1})])
      is((await ask(b)).status,400,JSON.stringify(b).slice(0,60));
    is(sent.length,n);
  });
  /* Ivan, 29 Dec: «якщо людина скаже там велике речення … воно повинно із того всього наговореного виділити тільки їжу»,
     «описати страву. AI буде сам робити це все». The sentence goes whole; each food comes back with the words it was read from. */
  const LONG='ну короче на обід я був у мами, вона зробила вареники з картоплею, штук десять мабуть, і ще компот';
  const VAR={w:'вареники з картоплею, штук десять',names:['Varenyky with potato'],g:400,said:true,sure:.9}, KOM={w:'компот',names:['Fruit compote'],g:250,said:false,sure:.8};
  await t('a long sentence goes whole: only the foods come back, each with its own words, and the talk around them is not asked about',async()=>{
    st.say=JSON.stringify({foods:[VAR,KOM]});const n=sent.length;
    is((await ask({text:LONG,lang:'uk'})).data,{foods:[VAR,KOM]});is(sent.length,n+1);
    const q=JSON.stringify(sent[n]);ok(q.includes(LONG.slice(0,40)),'the sentence went whole');ok(/Leave out all other talk/.test(q)&&/misheard/.test(q),'the model is told to drop the talk and read misheard words by sense');
  });
  await t('whole: an entry without its words is left out, the others stay; nothing eaten, nothing listed',async()=>{
    for(const f of [{...VAR,w:undefined},{...VAR,w:''},{...VAR,w:7}]){st.say=JSON.stringify({foods:[KOM,f]});is((await ask({text:LONG,lang:'uk'})).data,{foods:[KOM]},JSON.stringify(f))}
    st.say=JSON.stringify({foods:[{...VAR,said:undefined}]});is((await ask({text:LONG,lang:'uk'})).data.foods[0].said,false);
    st.say='{"foods":[]}';is((await ask({text:'я був у мами',lang:'uk'})).data,{foods:[]});
  });
  await t('under 18, AI off for the account, and the yes taken back: refused each',async()=>{
    const n=sent.length,k=W.user('kid','Kid',{born:new Date().getFullYear()-16});await yes(k);is((await ask(photo(),k)).status,403);
    await W.call('POST','consents',{kind:'ai',granted:false,v:'1'},a);is((await ask(photo())).data.reason,'consent');await W.call('POST','consents',{kind:'ai',granted:true,v:'1'},a);
    await yes(a,false);is((await ask(line())).data.reason,'consent');is(sent.length,n);
  });
  await t('the switch off: nobody but the owner, and nothing is asked',async()=>{
    await yes(a);const n=sent.length;W.env.VOICE_ON='0';is((await ask(photo())).data,{off:true,reason:'unset'});is(sent.length,n);
    st.say=JSON.stringify({foods:[RICE]});const o=W.owner('ivan','Ivan');await yes(o);is((await ask(photo(),o)).data,{foods:[RICE]});W.env.VOICE_ON='1';
  });
  await t('the month\'s dollar spent: no photo goes out',async()=>{
    await yes(a);const n=sent.length;W.DB.db.prepare('UPDATE ai_calls SET usd=1 WHERE user_id=?').run(a.id);
    const r=(await ask(photo())).data;is(r.reason,'limit');is(sent.length,n);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
