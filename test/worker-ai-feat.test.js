/* One AI feature turned off on its own (worker/consent.js ai.<kind>; Ivan, 20 Dec:
   «Так само і AI, доступи до AI мають бути… все дуже зручно і якісно розбито»)
   — against the real Worker and the real schema.

   Expected, from the agreed behaviour (not read off the code):
     - with `ai` given and nothing else on record, every feature works, as before;
     - a feature turned off (ai.swap granted false) sends nothing to an AI provider —
       not one request leaves — and answers {off, reason:'consent'};
     - turning off one feature leaves the others alone (ai.explain off, swap still goes);
     - turned on again, it goes again (the later answer wins, off included);
     - a new account's GET is unchanged ({sync, ai, bodyai}); a feature's record is
       listed once there is one; an unknown feature is refused like an unknown kind.

     node test/worker-ai-feat.test.js                                         */
const {boot}=require('./worker-harness');

let pass=0,fail=0;const T=[];
const t=(n,f)=>T.push([n,f]);
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The provider's reply, the shape test/worker-consent.test.js records for a swap. */
const SWAP='{"pick":[{"id":"incline_db","why":"the same movement with another tool"},{"id":"dips","why":"works the same muscles"},{"id":"pushup","why":"a similar movement without the bench"}]}';
async function world(){
  const n={out:0};
  const net=async(url)=>{n.out++;
    if(/anthropic/.test(String(url)))return new Response(JSON.stringify({content:[{type:'text',text:SWAP}],usage:{input_tokens:10,output_tokens:10}}),{status:200,headers:{'content-type':'application/json'}});
    throw new Error('network unavailable in tests')};
  const W=await boot({net,env:{AI_IMPORT_KEY:'sk-test',AI_IMPORT_MODEL:'claude-haiku-5-5',AI_PROVIDERS:'claude'}});
  const a=W.user('anna','Anna',{consent:false});
  await W.call('POST','consents',{kind:'ai',granted:true,v:'1'},a);
  return {W,a,n};
}
const look=(W,a,from)=>W.call('POST','ai/swap',{from:from,lang:'en',cands:[{id:'incline_db',why:['same','eq']},{id:'dips',why:['part']},{id:'pushup',why:['family']}]},a);

t('with ai given and no feature on record, the swap goes as before',async()=>{
  const {W,a,n}=await world();
  const r=await look(W,a,'bench');
  ok(n.out>0,'nothing was asked');
  ok(!(r.data&&r.data.off),'answered off: '+JSON.stringify(r.data));
});

t('the swap turned off sends nothing and says why',async()=>{
  const {W,a,n}=await world();
  const g=await W.call('POST','consents',{kind:'ai.swap',granted:false,v:'1'},a);
  is([g.status,g.data.kind,g.data.granted],[200,'ai.swap',false]);
  const r=await look(W,a,'bench');
  is(n.out,0,'a request left for an AI provider for a feature turned off');
  ok(r.data&&r.data.off&&r.data.reason==='consent','not told why: '+JSON.stringify(r.data));
});

t('turning off the explanation leaves the swap alone',async()=>{
  const {W,a,n}=await world();
  await W.call('POST','consents',{kind:'ai.explain',granted:false,v:'1'},a);
  await look(W,a,'bench');
  ok(n.out>0,'another feature\'s off stopped this one');
});

t('turned on again, it goes again',async()=>{
  const {W,a,n}=await world();
  await W.call('POST','consents',{kind:'ai.swap',granted:false,v:'1'},a);
  await look(W,a,'bench');
  is(n.out,0);
  await W.call('POST','consents',{kind:'ai.swap',granted:true,v:'1'},a);
  await look(W,a,'s_leg_press');
  ok(n.out>0,'still off after it was turned on');
});

t('a new account reads as before; a feature is listed once on record; an unknown one is refused',async()=>{
  const {W,a}=await world();
  const b=W.user('bjorn','Bjorn',{consent:false});
  is((await W.call('GET','consents',undefined,b)).data,{sync:null,ai:null,bodyai:null,plan:null,cycle:null,gear:null,safety:null,live:null});
  await W.call('POST','consents',{kind:'ai.label',granted:false,v:'1'},a);
  const c=(await W.call('GET','consents',undefined,a)).data;
  is([c['ai.label']&&c['ai.label'].granted,'ai.swap' in c],[false,false]);
  ok(c['ai.label'].at>0,'no time on the answer');
  is((await W.call('POST','consents',{kind:'ai.horoscope',granted:false},a)).data.error,'consent.kind');
  is((await W.call('GET','consents',undefined,b)).data,{sync:null,ai:null,bodyai:null,plan:null,cycle:null,gear:null,safety:null,live:null},'one person\'s answer reached another');
});

(async()=>{
  for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail?1:0);
})();
