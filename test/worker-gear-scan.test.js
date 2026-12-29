/* OVERHUMAN — POST /api/ai/gear: a photo of a part → what it is, whose, which model, through the real Worker
   Ivan, 29 Dec: a photo of a Shimano RD-U4000 or a SRAM code fills the part in. The legal check of 29 Dec (thread «Дозволити ШІ
   розпізнавати спорядження з фото»): the request holds the photo and the kind of thing, nothing else; its own consent; nothing kept.
   Claude's reply is made here in the shape its API gives (content, usage); the answers are what the 29 Dec shop photos show
   (a CUES RD-U4000-GS box; two SRAM PG-1170 boxes in one hand, 11-28T and 11-25T).
     node test/worker-gear-scan.test.js   */
const H=require('./worker-harness.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(x,m){if(!x)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const IMG='data:image/jpeg;base64,'+Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(300,7)]).toString('base64');
const CUES={kind:'derailleur',brand:'Shimano',model:'CUES RD-U4000-GS',speeds:9,size:'',sure:.9};
const PG={kind:'cassette',brand:'SRAM',model:'Force 22 PG-1170',speeds:11,size:'11-28T',sure:.85}, PG2={...PG,size:'11-25T'};
(async()=>{
  const sent=[], st={say:JSON.stringify({parts:[CUES],need:''})}, logs=[], real=console.log;
  const W=await H.boot({net:async(u,i)=>{if(!/anthropic/.test(String(u)))throw new Error('another address: '+u);sent.push(JSON.parse(i.body));
    return new Response(JSON.stringify({content:[{type:'text',text:st.say}],usage:{input_tokens:1450,output_tokens:120}}),{status:200,headers:{'content-type':'application/json'}})},
    env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude',AI_BURST_MIN:'999',AI_BURST_HOUR:'999'}});
  const yes=(u,g)=>W.call('POST','consents',{kind:'ai.gear',granted:g!==false,v:'1'},u), a=W.user('anna','Anna');
  const ask=(b,u)=>W.call('POST','ai/gear',b,u||a), photo=x=>Object.assign({image:IMG,of:'bike'},x);
  await t('a stranger is refused, and nothing is asked',async()=>{is((await W.call('POST','ai/gear',photo())).status,401);is(sent.length,0)});
  await t('without a yes to this very question the photo does not leave',async()=>{is((await ask(photo())).data,{off:true,reason:'consent'});is(sent.length,0)});
  await yes(a);
  await t('a yes: the part comes back, and Claude got the picture and the kind of thing, not the person',async()=>{
    is((await ask(photo())).data,{parts:[CUES],need:''});const s=JSON.stringify(sent[0]);ok(s.includes(IMG.split(',')[1]));ok(s.includes('a bicycle'));ok(!/Anna|anna/.test(s),'the name went along');
  });
  await t('two boxes in one hand: both come back, the ticked size with each',async()=>{st.say=JSON.stringify({parts:[PG,PG2],need:''});is((await ask(photo())).data,{parts:[PG,PG2],need:''})});
  await t('the front of a box with no model: the label is asked for, nothing guessed',async()=>{
    st.say=JSON.stringify({parts:[{kind:'chain',brand:'CeramicSpeed',model:'',speeds:null,size:'',sure:.4}],need:'label'});const r=(await ask(photo())).data;is(r.need,'label');is(r.parts[0].model,'');
  });
  await t('only the photo and the kind of thing are taken: a distance, a name or a workout beside them is refused, and nothing leaves',async()=>{
    const n=sent.length;
    for(const b of [{},{image:IMG},photo({of:'car'}),photo({km:3200}),photo({name:'Canyon Grizl'}),photo({lang:'uk'}),photo({image:'data:image/png;base64,AAAA'}),photo({image:'https://x.y/a.jpg'})])
      is((await ask(b)).status,400,JSON.stringify(b).slice(-40));
    is(sent.length,n);
  });
  await t('a price, a wear verdict, a kind not on the list, a strange model or speeds refuses the whole answer',async()=>{
    for(const p of [{...CUES,price:400},{...CUES,kind:'motor'},{...CUES,model:'<b>RD</b>'},{...CUES,speeds:14},{...CUES,speeds:'9'},{...CUES,sure:2},{...CUES,size:'x'.repeat(40)}]){
      st.say=JSON.stringify({parts:[p],need:''});is((await ask(photo())).data,{off:true,reason:'shape'},JSON.stringify(p))}
    for(const s of ['no','{"parts":[],"advice":"replace it"}','{"parts":[],"need":"guess"}',JSON.stringify({parts:[CUES,CUES,CUES,CUES,CUES],need:''})]){st.say=s;is((await ask(photo())).data.reason,'shape',s.slice(0,40))}
    st.say='{"parts":[],"need":""}';is((await ask(photo())).data,{parts:[],need:''});
  });
  await t('what it cost is in the ledger, and nothing of the photo or the answer is in the database or the log',async()=>{
    st.say=JSON.stringify({parts:[CUES],need:''});console.log=(...x)=>logs.push(x.join(' '));await ask(photo());console.log=real;
    ok(W.DB.db.prepare("SELECT count(*) n FROM ai_calls WHERE kind='gear'").get().n>0,'no ledger row');
    const all=W.DB.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().filter(x=>x.name!=='consents').map(x=>JSON.stringify(W.DB.db.prepare('SELECT * FROM "'+x.name+'"').all())).join()+logs.join();
    for(const w of ['RD-U4000',IMG.slice(30,80)])ok(!all.includes(w),w);
  });
  await t('the same photo again is asked again: no copy of the answer was kept',async()=>{const n=sent.length;await ask(photo());await ask(photo());is(sent.length,n+2)});
  await t('under 18, AI off for the account, and the yes taken back: nothing leaves',async()=>{
    const n=sent.length,k=W.user('kid','Kid',{born:new Date().getFullYear()-16});await yes(k);const r=await ask(photo(),k);ok(r.status===403||r.data.reason==='age','kid '+JSON.stringify(r.data));
    await W.call('POST','consents',{kind:'ai',granted:false,v:'1'},a);is((await ask(photo())).data.reason,'consent');await W.call('POST','consents',{kind:'ai',granted:true,v:'1'},a);
    await yes(a,false);is((await ask(photo())).data.reason,'consent');is(sent.length,n);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
