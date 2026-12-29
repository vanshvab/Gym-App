/* OVERHUMAN — POST /api/ai/voice: a short recording → its words, through the real Worker

   env.AI stands in for Cloudflare's binding with the reply its documentation gives (text, segments) and its documented
   refusal 3036. Money by hand: $0.000513 a minute, 1 000 neurons $0.011, so a minute is 46.6 neurons.
     node test/worker-voice.test.js   */
const H=require('./worker-harness.js'),fs=require('fs'),path=require('path');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(x,m){if(!x)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function wav(sec,o){
  o=o||{};const n=Math.round(sec*16000)*2,b=Buffer.alloc(44+n);
  b.write('RIFF',0);b.writeUInt32LE(36+n,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(o.ch||1,22);
  b.writeUInt32LE(o.rate||16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(o.len==null?n:o.len,40);
  return b.toString('base64');
}
const logs=[],real=console.log;
async function stand(env,o){
  const calls=[], st={said:'Два яйця, тост і кава.'}, net=[];
  const W=await H.boot({net:async(u,i)=>{net.push([String(u),i]);if(o&&o.net)return o.net(u,i);throw new Error('network unavailable in tests')},
    env:Object.assign({VOICE_ON:'1',AI:{run:async(m,a)=>{calls.push([m,a]);if(st.fail)throw st.fail;return typeof st.said==='string'?{text:st.said}:st.said}}},env||{})});
  const yes=async u=>{await W.call('POST','consents',{kind:'ai.voice',granted:true,v:'2'},u);return u};
  const say=(u,x)=>W.call('POST','ai/voice',Object.assign({wav:wav(3),lang:'uk'},x||{}),u);
  return{W,calls,st,net,yes,say,rows:()=>W.DB.db.prepare("SELECT * FROM ai_calls WHERE kind='voice'").all()};
}
(async()=>{
  const S=await stand(), a=S.W.user('anna','Anna');
  await t('a stranger is refused, and nothing is asked',async()=>{is((await S.W.call('POST','ai/voice',{wav:wav(1),lang:'uk'})).status,401);is(S.calls.length,0)});
  await t('without a yes to this very question nothing leaves, whatever else was allowed',async()=>{is((await S.say(a)).data,{off:true,reason:'consent'});is(S.calls.length,0)});
  await t('a yes to an earlier wording is not a yes to this one',async()=>{
    await S.W.call('POST','consents',{kind:'ai.voice',granted:true,v:'1'},a);is((await S.say(a)).data,{off:true,reason:'consent'});is(S.calls.length,0)});
  await S.yes(a);
  await t('said and written down: the model, the language, and the settings against made-up words',async()=>{
    is((await S.say(a)).data,{text:'Два яйця, тост і кава.'});
    const [m,x]=S.calls[0];is(m,'@cf/openai/whisper-large-v3-turbo');
    is([x.language,x.task,x.vad_filter,x.condition_on_previous_text,x.audio===wav(3)],['uk','transcribe',true,false,true]);ok(/гречка/.test(x.initial_prompt));
    for(const l of ['en','no']){S.st.said='Hei';await S.say(a,{lang:l});is(S.calls.at(-1)[1].language,l)}
  });
  await t('the ledger holds when and how much, never the words or the sound',async()=>{
    const r=S.rows();is(r.length,3);ok(Math.abs(r[0].usd-.000513/20)<1e-9,'3 s cost '+r[0].usd);is([r[0].vendor,r[0].provider,r[0].user_id],['cloudflare','whisper',a.id]);
    const all=S.W.DB.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>JSON.stringify(S.W.DB.db.prepare('SELECT * FROM "'+x.name+'"').all())).join();
    ok(!/яйця|UklGR/.test(all),'the words or the sound are in the database');
  });
  await t('only the one kind of recording the phone makes, and not a second longer',async()=>{
    const n=S.calls.length;
    for(const w of [undefined,'',7,'x'.repeat(400),wav(.1),wav(31.1),wav(2,{rate:48000}),wav(2,{ch:2}),wav(2,{len:99}),wav(2).slice(0,-4)+'<>=='])is((await S.say(a,{wav:w})).status,400,String(w).slice(0,12));
    for(const l of ['ru','',null,'constructor',['uk']])is((await S.say(a,{lang:l})).status,400,String(l));
    is((await S.say(a,{wav:wav(40)})).status,413);is(S.calls.length,n);ok((await S.say(a,{wav:wav(30.5)})).data.text);
  });
  await t('silence: the sentences Whisper makes up, and our own hint said back, are nothing',async()=>{
    const V=await import(path.join(H.ROOT,'worker/voice.js'));
    for(const [l,x] of [['uk',''],['uk','Дякую за перегляд!'],['uk','Субтитри створені спільнотою Amara.org'],['uk','Дякую.'],['uk','Продовження слідує...'],['en','Thanks for watching!'],['en','Thank you.'],['en','you'],
      ['no','Undertekster av Ai-Media'],['no','Teksting av Nicolai Winther'],['uk','[музика]'],['uk',V.VOICE_WORDS.uk],['uk','Щоденник їжі: вівсянка'],['uk','гречка, куряче філе, сирники, кефір'],['en',V.VOICE_WORDS.en.slice(12)],['uk','так так так так так так так так']])
      is(V.voiceClean(x,l,3),'',x);
    is(V.voiceClean('два '.repeat(5)+'яйця тост кава сир хліб мед чай сік рис',"uk",1),'','14 words in a second');
    S.st.said={text:'Дякую',segments:[{text:' Дякую',no_speech_prob:.9,avg_logprob:-1.4,compression_ratio:.8}]};is((await S.say(a)).data,{text:''});
  });
  await t('what was really said stays, a made-up ending does not',async()=>{
    const {voiceClean:v}=await import(path.join(H.ROOT,'worker/voice.js'));
    is(v('Гречка, куряче філе і кефір.','uk',4),'Гречка, куряче філе і кефір.');is(v('Сирники зі сметаною.','uk',3),'Сирники зі сметаною.');
    is(v('Два яйця. Дякую за перегляд!','uk',4),'Два яйця.');is(v('1,5 dl melk og 1.5 brødskive','no',4),'1,5 dl melk og 1.5 brødskive');is(v('Two eggs.','en',1),'Two eggs.');
  });
  await t('a command in the gym or while recording is listened for with its own words, and only those three kinds exist',async()=>{
    const a=await S.yes(S.W.user('cmd','Cmd')), n0=S.calls.length;
    S.st.said='Сто на вісім.';is((await S.say(a,{kind:'gym'})).data,{text:'Сто на вісім.'});
    ok(/повторів/.test(S.calls.at(-1)[1].initial_prompt)&&!/гречка/.test(S.calls.at(-1)[1].initial_prompt),'gym hint');
    S.st.said='Пауза.';is((await S.say(a,{kind:'sport'})).data,{text:'Пауза.'});ok(/коло/.test(S.calls.at(-1)[1].initial_prompt),'sport hint');
    S.st.said='Hei';await S.say(a,{kind:'food',lang:'no'});ok(/Matdagbok/.test(S.calls.at(-1)[1].initial_prompt),'food stays food');
    for(const k of ['','chat','constructor',['gym'],7])is((await S.say(a,{kind:k})).status,400,String(k));
    is(S.calls.length,n0+3);
    const V=await import(path.join(H.ROOT,'worker/voice.js'));
    is(V.voiceClean(V.VOICE_CMD_WORDS.gym.uk,'uk',6,'gym'),'','the gym hint said back over silence is nothing');
    is(V.voiceClean('Пауза.','uk',1,'sport'),'Пауза.');
  });
  await t('twenty in a day, then the ordinary message until midnight UTC; the other person is not touched',async()=>{
    S.st.said='Банан';const b=await S.yes(S.W.user('bo','Bo'));
    S.W.env.AI_BURST_MIN='999';const all=await Promise.all(Array.from({length:26},()=>S.say(b,{wav:wav(1)})));
    is([all.filter(r=>r.data.text).length,all.filter(r=>r.data.limit==='voice').length],[20,6]);
    const r=(await S.say(b)).data, left=86400e3-Date.now()%86400e3;ok(Math.abs(r.retry-left)<5000,'back in '+r.retry);
    is(S.W.DB.db.prepare("SELECT COUNT(*) AS n FROM ai_calls WHERE user_id=? AND kind='voice'").get(b.id).n,20);
    ok((await S.say(await S.yes(S.W.user('cy','Cy')))).data.text);
  });
  await t('all of them together stop at the neurons left for speech, and Claude is still asked',async()=>{
    const T=await stand({VOICE_NEURONS_DAY:'47',VOICE_DAY:'99',AI_BURST_MIN:'99'}), us=[];for(let i=0;i<3;i++)us.push(await T.yes(T.W.user('u'+i,'U')));
    /* 47 neurons are a minute and half a second: two of 30 s fit, whoever sends them */
    const r=[];for(const u of us)r.push((await T.say(u,{wav:wav(30)})).data);
    is(r.map(x=>x.text?'ok':x.limit),['ok','ok','voiceall']);is(T.calls.length,2);
    T.W.env.AI_IMPORT_KEY='sk';T.W.env.AI_PROVIDERS='claude';await T.W.call('POST','consents',{kind:'ai.meal',granted:true,v:'2'},us[2]);
    await T.W.call('POST','ai/meal',{text:'хінкалі',items:['хінкалі'],lang:'uk'},us[2]);ok(T.net.some(x=>/anthropic/.test(x[0])),'Claude was not asked');
  });
  await t('Cloudflare\'s own allowance used up: the same message, nothing counted, the code alone in the log',async()=>{
    const T=await stand(), u=await T.yes(T.W.user('dee','Dee'));console.log=(...x)=>logs.push(x.join(' '));
    T.st.fail=new Error('3036: you have used up your daily free allocation of 10,000 neurons');const r=(await T.say(u)).data;
    T.st.fail=new Error('3040: Capacity temporarily exceeded');const q=(await T.say(u)).data;console.log=real;
    is([r.reason,r.limit],['limit','voiceall']);is(q,{off:true,reason:'down'});is(T.rows().length,0);
    ok(logs.some(l=>l==='voice whisper allowance')&&logs.some(l=>l==='voice whisper 3040'),logs.join('|'));ok(!logs.some(l=>/UklGR|яйця/.test(l)));
  });
  await t('AI turned off for the account, under 18, and taken back: refused each',async()=>{
    const T=await stand(), u=await T.yes(T.W.user('eve','Eve')), k=await T.yes(T.W.user('kid','Kid',{born:new Date().getFullYear()-17}));
    is((await T.say(k)).status,403);await T.W.call('POST','consents',{kind:'ai',granted:false,v:'1'},u);is((await T.say(u)).data.reason,'consent');
    await T.W.call('POST','consents',{kind:'ai',granted:true,v:'1'},u);ok((await T.say(u)).data.text);await T.W.call('POST','consents',{kind:'ai.voice',granted:false,v:'1'},u);is((await T.say(u)).data.reason,'consent');is(T.calls.length,1);
  });
  await t('free for everybody: with Pro sold and not bought, speech still answers',async()=>{
    const T=await stand({PRO_LAUNCH:'2020-01-01T00:00:00Z',STRIPE_SECRET_KEY:'x',STRIPE_WEBHOOK_SECRET:'x'}),u=await T.yes(T.W.user('hal','Hal'));ok((await T.say(u)).data.text);
  });
  await t('the switch off: nobody has it but the owner, and the phone is told so',async()=>{
    const T=await stand({VOICE_ON:'0'}), u=await T.yes(T.W.user('fay','Fay')), o=await T.yes(T.W.owner('ivan','Ivan'));
    is((await T.say(u)).data,{off:true,reason:'unset'});is((await T.W.call('GET','pulse',undefined,u)).data.voice,0);is((await S.W.call('GET','pulse',undefined,a)).data.voice,1);
    /* «в мене, як у власника, має бути Max… всюди»: the way in stands on his Add food before anybody else's */
    is((await T.W.call('GET','pulse',undefined,o)).data.voice,1,'the owner does not see it');
    is((await T.say(o)).data,{text:'Два яйця, тост і кава.'});is((await T.say(u,{try:true})).data.reason,'unset');
    is((await T.say(o,{try:true})).data,{text:'Два яйця, тост і кава.',raw:'Два яйця, тост і кава.',by:'Whisper',other:null});
    is((await S.say(a,{try:true})).data,{text:'Банан'},'anybody else asking for the owner\'s check gets the ordinary answer');
  });
  await t('two recognisers: the owner sees both texts of one recording, nobody else reaches the second',async()=>{
    const T=await stand({AZURE_SPEECH_KEY:'k',AZURE_SPEECH_REGION:'norwayeast'},{net:async()=>new Response(JSON.stringify({combinedPhrases:[{text:'Два яйця, тости і кава.'}]}),{status:200})});
    const o=await T.yes(T.W.owner('ivan','Ivan')), u=await T.yes(T.W.user('gus','Gus'));
    await T.say(u);is(T.net.length,0);
    const r=(await T.say(o,{try:true})).data;is(r.other,{by:'Azure',text:'Два яйця, тости і кава.',off:false});
    const [url,init]=T.net[0];ok(url.startsWith('https://norwayeast.api.cognitive.microsoft.com/speechtotext/transcriptions:transcribe?api-version='),url);is(init.headers['Ocp-Apim-Subscription-Key'],'k');
    const d=JSON.parse(init.body.get('definition'));is(d.locales,['uk-UA']);ok(d.phraseList.phrases.includes('гречка'));is(Buffer.from(await init.body.get('audio').arrayBuffer()).toString('base64'),wav(3));
    is(T.rows().map(x=>x.vendor).sort(),['azure','cloudflare','cloudflare']);
  });
  await t('the settings that ship: the switch is on in both environments (Ivan, 29 Dec: for everyone with Pro or Max), and speech has its ceilings',()=>{
    const s=fs.readFileSync(path.join(H.ROOT,'wrangler.toml'),'utf8');is(s.match(/^VOICE_ON\s*=.*$/gm),['VOICE_ON       = "1"','VOICE_ON       = "1"']);is((s.match(/^VOICE_NEURONS_DAY\s*= "8000"$/gm)||[]).length,2);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
