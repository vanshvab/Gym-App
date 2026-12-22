/* The batch programme (scripts/batch/, .github/workflows/batch.yml): the
   parts that decide money and what is sent, with no network and no key.

   What could go wrong for Ivan: the programme spends past his $90 stop
   ("Stop the whole programme at $90 spent."), a PR shows a wrong cost line,
   the pilot is not the 10 items he was told, a refused or cut-off answer is
   read as a result, a request goes to the wrong model or with a parameter
   these models refuse (the whole batch item then errors and is still paid
   for), or the key reaches more than the one step that needs it.

   Every expected value is worked out by hand below, from the batch prices
   (half of Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20, Haiku 5.5 $0.10 / $0.50
   per million tokens) and from the repository's own files.
     node test/ci-batch.test.js                                            */
const fs=require('fs'),path=require('path'),os=require('os');
const ROOT=path.join(__dirname,'..');
/* The video and photos jobs read fetched pictures from here: an empty folder of
   this run, so nothing fetched earlier on this machine is read. */
process.env.BATCH_MEDIA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'ci-batch-media-'));
const L=require('../scripts/batch/lib.js');
const R=require('../scripts/batch/run.js');
const MIX=require('../scripts/batch/mix-scan.js');
const S=require('../scripts/batch/jobs/strings.js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const near=(a,b,m)=>ok(Math.abs(a-b)<1e-9,(m||'')+' got '+a+' want '+b);

/* ---------- cost ---------- */
t('cost: Sonnet 5.5 in a batch is $1 in and $5 out per million tokens',()=>{
  /* 1,234,567 × $1/M = $1.234567; 345,678 × $5/M = $1.72839; sum $2.962957 */
  near(L.costOf('claude-sonnet-5-5',{input:1234567,output:345678,cacheRead:0,cacheWrite:0,searches:0}),2.962957);
});
t('cost: Opus 5.5 is $2 / $10, and each web search adds $0.01',()=>{
  /* 100,000 × $2/M = $0.20; 20,000 × $10/M = $0.20; 2 searches × $0.01 = $0.02 → $0.42 */
  near(L.costOf('claude-opus-5-5',{input:100000,output:20000,cacheRead:0,cacheWrite:0,searches:2}),0.42);
});
t('cost: Haiku 5.5 is $0.05 / $0.25, and cache reads on Sonnet are $0.05 per million',()=>{
  near(L.costOf('claude-haiku-5-5',{input:1e6,output:1e6,cacheRead:0,cacheWrite:0,searches:0}),0.30);
  /* 2,000,000 cache-read tokens × $0.05/M = $0.10 */
  near(L.costOf('claude-sonnet-5-5',{input:0,output:0,cacheRead:2e6,cacheWrite:0,searches:0}),0.10);
});
t('cost line: tokens × price = total, then the programme total of $90',()=>{
  const by={'claude-sonnet-5-5':L.addUsage(null,{input_tokens:1234567,output_tokens:345678})};
  is(L.costLine(by,3.38),'1,234,567 in × $1 + 345,678 out × $5 per MTok (sonnet-5-5) = $2.96; programme total $3.38 of $90');
});
t('a two-model run (stores: Sonnet, then one Opus judgement) adds both',()=>{
  /* Sonnet 500,000 in $0.50 + 40,000 out $0.20; Opus 60,000 in $0.12 + 8,000 out $0.08 → $0.90 */
  const by={'claude-sonnet-5-5':L.addUsage(null,{input_tokens:500000,output_tokens:40000}),'claude-opus-5-5':L.addUsage(null,{input_tokens:60000,output_tokens:8000})};
  near(L.costOfAll(by),0.90);
  ok(/= \$0\.90; programme total/.test(L.costLine(by,1)),L.costLine(by,1));
});

/* ---------- the $90 stop ---------- */
const ledger={cap:90,runs:[
  {batch_id:'msgbatch_a',status:'ended',cost_usd:80.00,estimate_usd:95,date:'2026-12-16T10:00:00Z'},
  {batch_id:'msgbatch_b',status:'submitted',estimate_usd:9.50,date:'2026-12-16T11:00:00Z'}]};
t('spent = real cost of ended runs + the ceiling of runs still going: $80.00 + $9.50 = $89.50',()=>{
  is(L.spentCents(ledger),8950);
});
t('the stop: $89.50 spent + a $0.60 run = $90.10 is refused; + $0.50 = $90.00 is allowed',()=>{
  const no=L.capCheck(ledger,0.60), yes=L.capCheck(ledger,0.50);
  ok(!no.ok,'a run that takes the total to $90.10 was allowed');
  ok(/90\.10/.test(no.why),no.why);
  ok(yes.ok,'a run that ends exactly at $90.00 was refused');
});
t('two copies of the ledger merge by batch id, the ended entry winning (an unmerged PR still counts)',()=>{
  const here={runs:[{batch_id:'msgbatch_b',status:'submitted',estimate_usd:9.50,date:'2026-12-16T11:00:00Z'}]};
  const branch={runs:[{batch_id:'msgbatch_b',status:'ended',cost_usd:1.25,estimate_usd:9.50,date:'2026-12-16T11:00:00Z'},
    {batch_id:'msgbatch_c',status:'ended',cost_usd:2.00,date:'2026-12-16T12:00:00Z'}]};
  const m=L.mergeLedgers(here,branch);
  is(m.runs.length,2); is(L.spentCents(m),325);   // 1.25 + 2.00
  is(L.spentCents(L.mergeLedgers(branch,here)),325,'order of the copies changed the total');
});
t('the ceiling counts every request at its whole max_tokens, priced by its own model',()=>{
  /* a request of 300 bytes ≈ 100 tokens in (bytes / 3), 8,000 out on Sonnet:
     100 × $1/M + 8,000 × $5/M = $0.0001 + $0.04 = $0.0401 */
  const req={custom_id:'x',params:{model:'claude-sonnet-5-5',max_tokens:8000,messages:[{role:'user',content:''}]}};
  const base=L.roughTokens({system:undefined,messages:req.params.messages,tools:undefined,f:undefined});
  const pad='a'.repeat(300-base*3);
  req.params.messages[0].content=pad;
  const c=L.ceilingOf({},[req]);
  is(c.outTok,8000); near(c.usd,(c.inTok*1+8000*5)/1e6);
  ok(c.inTok>=100&&c.inTok<=101,'in '+c.inTok);
});

/* ---------- the pilot ---------- */
const jobs=R.JOBS;
/* each job's items are built once (booting the domain takes seconds); no test changes them in place */
const ITEMS={}, sel=(id,mode)=>R.select(jobs[id],ITEMS[id]||(ITEMS[id]=jobs[id].items(ROOT)),mode);
t('pilot: catalogue = a fixed set covering Ivan\'s fixed points (squat, leg press, hinge, lunge, back extension, dip) and four others',()=>{
  /* Not the first 10 of CAT: those were all chest and back, and none of the
     fixed points but the dip was asked. */
  const p=sel('catalogue','pilot');
  is(p.map(e=>e.name),['Back Squat','Leg Press','Romanian Deadlift','Dumbbell Lunge','Back Extension','Dip',
    'Single Arm Dumbbell Row','Dumbbell Curl','Lateral Raise','Standing Calf Raise']);
  ok(p.find(e=>e.id==='s_single_arm_dumbbell_row').oneSideName,'the pilot\'s unilateral row is not read as one-side');
  is(p.find(e=>e.id==='s_dip').pri,['chest','triceps']);
  is(R.jobOf('muscles').id,'catalogue','the alias "muscles" does not reach the catalogue job');
});
t('pilot: strings = the first 10 keys of train.js, both languages, in one request',()=>{
  const p=sel('strings','pilot'); is(p.length,1);
  is(p[0].keys.map(k=>k.key),['train.lbMin','train.lbTime','train.lbSets','train.lbStim','train.lbFinish','train.setRemoved',
    'train.manage','train.streakLabel','train.actTitle','train.actW']);
  is([p[0].keys[0].en,p[0].keys[0].uk],['Collapse workout','Згорнути тренування']);
});
t('pilot: sources = register rows S01 to S10; every other job 10 items too',()=>{
  is(sel('sources','pilot').map(r=>r.id),['S01','S02','S03','S04','S05','S06','S07','S08','S09','S10']);
  is(sel('stores','pilot').length,10); is(sel('formulas','pilot').length,10);
  is(jobs.food.keyCount(sel('food','pilot')),10); is(jobs.texts.keyCount(sel('texts','pilot')),10);
});
t('full: every movement that names a muscle (662 of the 685 left in CAT once the 8 folds are applied), every strings key once',()=>{
  /* 616: the 617 of 15 Dec less Battle Ropes, now a block of minutes that names no muscle (audit X, stand-ins);
     608: less the 8 movements domain/exercise-merge.js folds at load (EX_MERGED), each of which names a muscle
     (Cable Pallof Press, both Cable Twists, L Sit, Overhead Cable Curl, Pinwheel Curl, Glute Focused Back
     Extension, Triceps Dip). The run of 20 Dec asked about them as if they were still separate.
     662: plus the 54 movements added for Garmin's list on 22 Dec (T-GX 2), each naming its muscles. */
  is(sel('catalogue','full').length,662);
  const ids=new Set(sel('catalogue','full').map(x=>x.id));
  is(Object.keys(jobs.catalogue.loadCatalogue(ROOT).EX_MERGED).filter(id=>ids.has(id)),[],'a folded movement is asked about');
  const g=sel('strings','full'), keys=[].concat(...g.map(x=>x.keys.map(k=>k.key)));
  is(new Set(keys).size,keys.length,'a key sent twice');
  is(keys.length,S.loadStrings(ROOT).length+S.loadTips(ROOT).length);
});

/* ---------- reading results (the shape of batches.results lines) ---------- */
const msg=(stop,text,u)=>({type:'succeeded',message:{model:'claude-sonnet-5-5',stop_reason:stop,content:[{type:'thinking',thinking:''},{type:'text',text}],
  usage:Object.assign({input_tokens:1000,output_tokens:200,cache_read_input_tokens:null,cache_creation_input_tokens:null,server_tool_use:null},u||{})}});
const LINES=[
  {custom_id:'ok-1',result:msg('end_turn','{"findings":[]}')},
  {custom_id:'refused',result:Object.assign(msg('refusal',''),{}),},
  {custom_id:'cut',result:msg('max_tokens','{"findings":[')},
  {custom_id:'paused',result:msg('pause_turn','')},
  {custom_id:'prose',result:msg('end_turn','I could not decide.')},
  {custom_id:'invalid',result:msg('end_turn','{"nope":1}')},
  {custom_id:'bad-req',result:{type:'errored',error:{type:'error',error:{type:'invalid_request_error',message:'x'}}}},
  {custom_id:'late',result:{type:'expired'}},
  {custom_id:'stopped',result:{type:'canceled'}},
  {custom_id:'fenced',result:msg('end_turn','Checked.\n```json\n{"findings":[{"k":1}]}\n```',{server_tool_use:{web_search_requests:3,web_fetch_requests:1}})},
];
LINES[1].result.message.stop_details={category:'bio'};
t('results: only clean answers are results; refusal, max_tokens, pause_turn, no JSON, invalid, errored, expired and canceled are failures',()=>{
  const r=L.parseResults(LINES,d=>Array.isArray(d.findings)?'':'findings missing',()=> 'claude-sonnet-5-5');
  is(r.ok.map(o=>o.id),['ok-1','fenced']);
  is(r.failed.map(f=>f.id+': '+f.reason.split(':')[0]),['refused: refusal (bio)','cut: max_tokens','paused: pause_turn','prose: no JSON in the answer',
    'invalid: invalid answer','bad-req: errored (invalid_request_error)','late: expired','stopped: canceled']);
  is(r.ok[1].data,{findings:[{k:1}]},'the fenced JSON after the prose');
});
t('results: every succeeded message is paid for, failed ones included — 7 × 1,000 in, 7 × 200 out, 3 searches',()=>{
  const r=L.parseResults(LINES,d=>Array.isArray(d.findings)?'':'x',()=>'claude-sonnet-5-5');
  is(r.usage['claude-sonnet-5-5'],{input:7000,output:1400,cacheRead:0,cacheWrite:0,searches:3});
});

/* ---------- the requests ---------- */
const MODEL={catalogue:'claude-sonnet-5-5',strings:'claude-sonnet-5-5',texts:'claude-sonnet-5-5',stores:'claude-sonnet-5-5',
  sources:'claude-opus-5-5',formulas:'claude-opus-5-5',food:'claude-haiku-5-5',
  technique:'claude-sonnet-5-5',video:'claude-sonnet-5-5',photos:'claude-sonnet-5-5'};
/* (the review job goes to OpenAI; its requests are checked in the second-opinion tests below) */
/* A user turn is a string, or blocks (images first, then one text). */
const userText=c=>typeof c==='string'?c:c.filter(b=>b.type==='text').map(b=>b.text).join('');
function strict(s,where){ // every object of a structured-outputs schema closes itself
  if(!s||typeof s!=='object')return;
  if(s.type==='object')ok(s.additionalProperties===false,where+': an object without additionalProperties:false');
  for(const k of ['minimum','maximum','minLength','maxLength'])ok(!(k in s),where+': '+k+' is not supported');
  Object.values(s).forEach(v=>{if(v&&typeof v==='object')strict(v,where)});
}
for(const id of Object.keys(MODEL))t('requests: '+id+' goes to '+MODEL[id]+' with an explicit effort and nothing these models refuse',()=>{
  const reqs=R.requestsOf(jobs[id],sel(id,'pilot'));
  ok(reqs.length>=1);
  for(const r of reqs){
    const p=r.params;
    is(p.model,MODEL[id],r.custom_id);
    ok(/^[A-Za-z0-9_-]{1,64}$/.test(r.custom_id),'custom_id '+r.custom_id);
    ok(p.max_tokens>0&&p.max_tokens<=16000,'max_tokens');
    ok(p.output_config&&['low','medium','high'].includes(p.output_config.effort),'no explicit effort');
    ok(!('thinking' in p),'thinking set (disabled is a 400 on Sonnet 5.5 and Opus 5.5)');
    ok(!('tool_choice' in p),'forced tool_choice is a 400 on these models');
    ok(!('stream' in p)&&!('fallbacks' in p),'a batch request cannot stream or fall back');
    ok(p.messages.length===1&&p.messages[0].role==='user'&&userText(p.messages[0].content).length>20);
    if(id==='sources'||id==='formulas')ok(!p.output_config.format,id+': JSON in the text, not structured outputs');
    else{ok(p.output_config.format&&p.output_config.format.type==='json_schema',id+': no structured outputs');strict(p.output_config.format.schema,id)}
  }
});
t('requests: sources carries web_search and web_fetch with a cap each; no other job sends a tool',()=>{
  const p=R.requestsOf(jobs.sources,sel('sources','pilot'))[0].params;
  is(p.tools.map(x=>x.name+':'+x.max_uses),['web_search:4','web_fetch:3']);
  for(const id of ['catalogue','strings','food','formulas','texts','stores','technique','video','photos'])ok(!R.requestsOf(jobs[id],sel(id,'pilot'))[0].params.tools,id+' sends a tool');
});
t('requests: stores ends with ONE Opus request over the Sonnet answers',()=>{
  const r2=jobs.stores.stage2(sel('stores','pilot'),{ok:[{data:{item:'weight',status:'pass',findings:[]}}]});
  is(r2.length,1); is(r2[0].params.model,'claude-opus-5-5'); strict(r2[0].params.output_config.format.schema,'stores final');
});
t('the catalogue schema offers exactly the catalogue\'s own muscle keys (MUS in domain/muscles.js)',()=>{
  const it=sel('catalogue','pilot')[0], p=jobs.catalogue.buildRequest(it).params;
  const keys=jobs.catalogue.loadCatalogue(ROOT).MUS;
  is(p.output_config.format.schema.properties.primary.items.enum,Object.keys(keys));
  ok(/Never propose removing/.test(p.system),'the "nothing goes" rule is not in the prompt');
});
t('every job\'s prompt carries Ivan\'s "nothing goes" rule',()=>{
  for(const id of ['catalogue','food','formulas','texts','stores','technique','video','photos'])ok(/never propose removing/i.test(R.requestsOf(jobs[id],sel(id,'pilot'))[0].params.system),id);
});
t('catalogue: old → new per muscle at 1 / 0.5 / 0, only where it moved — Ivan\'s squat example',()=>{
  /* Back Squat today: quads 1, glutes 0.5, adduct 0.5. An answer of quads 1, glutes 0.5, hams 0.5
     moves hams 0 → 0.5 and adduct 0.5 → 0, and nothing else. */
  const it={pri:['quads'],sec:['glutes','adduct']};
  is(jobs.catalogue.diff(it,{primary:['quads'],secondary:['glutes','hams']}),[{muscle:'adduct',old:0.5,new:0},{muscle:'hams',old:0,new:0.5}]);
  is(jobs.catalogue.diff(it,{primary:['quads'],secondary:['adduct','glutes']}),[]);
});
t('catalogue: Dip ↔ Weighted Dip and Pull Up ↔ Weighted Pull Up are not duplicate candidates — a load word is never set aside',()=>{
  /* QA on pilot run 50648675425: "weighted" was a stop word, so these were
     paired, though each is its own entry (Hevy titles, Garmin codes, the dip
     belt, history per id). */
  const C=jobs.catalogue.loadCatalogue(ROOT).CAT.filter(e=>e.pri.length), d=jobs.catalogue.dupCandidates(C);
  const pair=(a,b)=>(d.get(a)||[]).some(x=>x.id===b)||(d.get(b)||[]).some(x=>x.id===a);
  for(const [a,b] of [['s_dip','s_weighted_dip'],['s_pull_up','s_weighted_pull_up'],['s_chin_up','s_weighted_chin_up'],['s_push_up','s_weighted_push_up']]){
    ok(C.some(e=>e.id===a)&&C.some(e=>e.id===b),a+' or '+b+' left the catalogue');
    ok(!pair(a,b),a+' and '+b+' offered as duplicates');
  }
  for(const w of jobs.catalogue.LOAD_WORDS)ok(!jobs.catalogue.STOP.has(w),'"'+w+'" is set aside when names are matched');
  /* Pallof Press with and without "cable" is a real candidate: the pair as it stood before the fold of 14 Dec. */
  const x=(id,name)=>({id,name,eq:'cable',pri:['obliques'],sec:['abs']});
  const dp=jobs.catalogue.dupCandidates([x('s_pallof_press','Pallof Press'),x('s_cable_pallof_press','Cable Pallof Press')]);
  ok((dp.get('s_pallof_press')||[]).some(y=>y.id==='s_cable_pallof_press'),'a real candidate (Pallof Press with and without "cable") is no longer found');
});
t('catalogue: High-to-Low ↔ Low-to-High Cable Fly and twist Down-to-Up ↔ Up-to-Down are not duplicate candidates — word order counts',()=>{
  /* Same words in a different order are a different direction of pull, so a
     different movement. Pallof Press with and without "cable" (same words,
     same order) is still a candidate. */
  const C=jobs.catalogue.loadCatalogue(ROOT).CAT.filter(e=>e.pri.length), d=jobs.catalogue.dupCandidates(C);
  const pair=(a,b)=>(d.get(a)||[]).some(x=>x.id===b)||(d.get(b)||[]).some(x=>x.id===a);
  for(const [a,b] of [['s_high_to_low_cable_fly','s_low_to_high_cable_fly']]){
    ok(C.some(e=>e.id===a)&&C.some(e=>e.id===b),a+' or '+b+' left the catalogue');
    ok(!pair(a,b),a+' and '+b+' offered as duplicates');
  }
  /* The two cable twists are folded into the woodchops at load now (EX_MERGED); the rule is held on them as they stood. */
  const tw=(id,name)=>({id,name,eq:'cable',pri:['obliques'],sec:['abs']});
  const dt=jobs.catalogue.dupCandidates([tw('s_cable_twist_down_to_up','Cable Twist Down to Up'),tw('s_cable_twist_up_to_down','Cable Twist Up to Down'),
    tw('s_pallof_press','Pallof Press'),tw('s_cable_pallof_press','Cable Pallof Press')]);
  ok(!(dt.get('s_cable_twist_down_to_up')||[]).some(y=>y.id==='s_cable_twist_up_to_down'),'twist Down-to-Up and Up-to-Down offered as duplicates');
  ok((dt.get('s_pallof_press')||[]).some(y=>y.id==='s_cable_pallof_press'),'a real candidate is no longer found');
  /* The muscles-and-equipment path too: same muscles, same equipment, all words shared, order reversed. */
  const x=(id,name)=>({id,name,eq:'cable',pri:['chest'],sec:[]});
  const d2=jobs.catalogue.dupCandidates([x('a','High to Low Fly Press'),x('b','Low to High Fly Press Hold')]);
  ok(!d2.get('a'),'reversed words with the same muscles offered as duplicates');
  const sys=R.requestsOf(jobs.catalogue,sel('catalogue','pilot'))[0].params.system;
  ok(/opposite direction[^\n]*NOT duplicates/.test(sys),'the direction rule is missing from the prompt');
});
t('catalogue: the prompt says a different way of loading is a separate entry, not a duplicate',()=>{
  const sys=R.requestsOf(jobs.catalogue,sel('catalogue','pilot'))[0].params.system;
  ok(/different way of loading[^\n]*SEPARATE entry and NOT a duplicate/.test(sys),'the loading rule is missing');
  ok(/Dip and Weighted Dip/.test(sys)&&/assisted/i.test(sys));
});
t('catalogue: every answer is kept with its reason; one that agrees is "agreed: N" in the report',()=>{
  /* Dip answered exactly as the catalogue has it; Back Squat answered with hams 0.5. */
  const its=sel('catalogue','pilot'), cid=it=>jobs.catalogue.buildRequest(it).custom_id;
  const dip=its.find(e=>e.id==='s_dip'), sq=its.find(e=>e.id==='s_back_squat'), lr=its.find(e=>e.id==='s_lateral_raise');
  const base={changed:false,confidence:'high',duplicate_of:'',one_side:false,names_match:true,notes:''};
  const res={ok:[{id:cid(dip),data:{...base,primary:['chest','triceps'],secondary:['fdelt'],equipment:'bodyweight',reason:'dips: chest and triceps are the prime movers'}},
                 {id:cid(sq),data:{...base,changed:true,confidence:'low',primary:['quads'],secondary:['glutes','adduct','hams'],equipment:'barbell',reason:'test reason'}},
                 {id:cid(lr),data:{...base,primary:['sdelt'],secondary:[],equipment:'dumbbell',names_match:false,reason:'side delts abduct the arm',notes:'names differ'}}],failed:[]};
  const rep=jobs.catalogue.report(its,res);
  is(rep.answers.length,3,'answers kept');
  const a=rep.answers.find(x=>x.id==='s_dip');
  ok(a&&a.agreed===true,'the agreed answer was dropped');
  is([a.primary,a.secondary,a.reason,a.confidence],[['chest','triceps'],['fdelt'],'dips: chest and triceps are the prime movers','high']);
  is(rep.proposals.map(p=>p.id),['s_lateral_raise','s_back_squat']);
  ok(/^agreed: 1 \(`s_dip`\)/m.test(rep.markdown),'the report does not say "agreed: 1"');
  ok(rep.markdown.includes('test reason'),'the reason of a finding is not in the table');
  ok(/s_lateral_raise[^\n]*side delts abduct the arm/.test(rep.markdown),'the reason is blank where no muscle moved');
  ok(/answers:rep\.answers/.test(fs.readFileSync(path.join(ROOT,'scripts/batch/run.js'),'utf8')),'run.js does not write the answers into the JSON');
});
t('catalogue: the prompt carries the owner\'s decisions from catalog.js and S20, and the kg as the app counts it',()=>{
  /* The run of 20 Dec proposed adductors on goblet squats, glutes 1 on deadlifts and hams on the seated
     back-extension machine, all decided on 14 Dec; and it was told the app counts a one-side kg only by its name. */
  const sys=R.requestsOf(jobs.catalogue,sel('catalogue','pilot'))[0].params.system;
  ok(/WHAT A SQUAT ASSISTS/.test(sys)&&/goblet, dumbbell, band and bodyweight squats/.test(sys),'the squat decision is missing');
  ok(/THE REST OF THE VOLUME REVIEW/.test(sys)&&/back extension machine trains the erectors alone/i.test(sys),'the volume review is missing');
  ok(/what the muscle audit changed/.test(sys),'the 14 Dec audit is missing');
  ok(/Register row S20: /.test(sys),'row S20 is missing');
  ok(!/\/\*|\*\//.test(jobs.catalogue.ownerDecisions(ROOT)),'comment marks left in the decisions');
  ok(/never doubles it/.test(sys)&&!/counts the kg of a one-side movement only when/.test(sys),'the old kg premise is still in the prompt');
});
t('catalogue: a movement the catalogue marks one-side is read as one-side, by its side value',()=>{
  const it=sel('catalogue','full').find(x=>x.id==='s_concentration_curl');
  ok(it&&it.side==='arm','Concentration Curl carries no side');
  ok(/one-side: yes \(the catalogue says side: arm\)/.test(jobs.catalogue.buildRequest(it).params.messages[0].content));
  const rep=jobs.catalogue.report([it],{ok:[{id:jobs.catalogue.buildRequest(it).custom_id,data:{primary:it.pri,secondary:it.sec,one_side:true,confidence:'high',reason:'r',names_match:true,equipment:it.eq,duplicate_of:''}}],failed:[]});
  ok(rep.answers[0].agreed,'a movement the catalogue knows as one-side was reported as unknown');
});
t('catalogue: the one-side pattern is the one the kg counting reads (exSide in domain/training.js, behind wSide / wSingle)',()=>{
  const src=fs.readFileSync(path.join(ROOT,'public/js/domain/training.js'),'utf8');
  for(const w of ['single[ _-]?arm','one[ _-]?arm','single[ _-]?leg','one[ _-]?leg','unilateral'])ok(src.indexOf(w)>=0,'training.js no longer reads '+w);
  const re=jobs.catalogue.ONE_SIDE_NAME;
  ok(re.test('Single Arm Dumbbell Row')&&re.test('one-leg press')&&re.test('Unilateral Leg Press'));
  ok(!re.test('Concentration Curl')&&!re.test('Kroc Row'),'a name with no side word read as one-side');
});
t('food: the script flags Cocoa powder (USDA 228 kcal; 4P + 4(C − fibre) + 2·fibre + 9F = 359) and not Rice, white, cooked',()=>{
  /* cocoa: P 19.6, C 57.9, fibre 37, F 13.7 → 78.4 + 4×20.9 + 74 + 123.3 = 359.3; gap 131 > max(22.8, 15).
     rice: 2.7, 28.2, fibre 0.4, 0.3 → 10.8 + 111.2 + 0.8 + 2.7 = 125.5; gap 4.5 < 15. */
  const c=jobs.food.scriptChecks(jobs.food.loadFoods(ROOT));
  const cocoa=c.energy.find(e=>e.id==='cocoa'); ok(cocoa,'cocoa not flagged'); is(cocoa.atwaterFibre,359);
  ok(!c.energy.some(e=>e.id==='rice-w-c'),'cooked rice flagged');
});

/* ---------- the catalogue checks of 21 Dec: technique, video, photos ----------
   Ivan, 21 Dec: «Ти має бути переконаний, що в правах, в тренажерах там все
   правильно» — the texts, the technique videos, the photos and the mannequin. */
const V=jobs.video, P=jobs.photos, T=jobs.technique;
/* A JPEG's first bytes, by hand: SOI, then SOF0 (FFC0, length 17, precision 8,
   height, width, 3 components). jpegSize reads height and width from there. */
const jpegHead=(w,h)=>Buffer.from([0xFF,0xD8,0xFF,0xC0,0x00,0x11,0x08,h>>8,h&255,w>>8,w&255,0x03,1,0x22,0,2,0x11,1,3,0x11,1]);
t('images: a 480 × 360 thumbnail costs 480·360/750 = 230.4 → 231 tokens, not its base64 bytes; one not fetched yet the most, 4,784',()=>{
  is(L.jpegSize(jpegHead(480,360)),{h:360,w:480});
  const img={type:'image',source:{type:'base64',media_type:'image/jpeg',data:Buffer.concat([jpegHead(480,360),Buffer.alloc(30000,7)]).toString('base64')}};
  is(L.imageTokens(img),231);
  /* 3000 × 2000 is cut to 2576 × 1717 first: 2576·1717/750 = 5897 → capped at 4784 */
  is(L.imageTokens({type:'image',source:{type:'base64',data:jpegHead(3000,2000).toString('base64')}}),4784);
  const req=(content)=>({custom_id:'x',params:{model:'claude-sonnet-5-5',max_tokens:1000,messages:[{role:'user',content}]}});
  const txt={type:'text',text:'a'.repeat(300)};
  const withImg=L.ceilingOf({imagesPerRequest:1},[req([img,txt])]), without=L.ceilingOf({imagesPerRequest:1},[req([txt])]), noImg=L.ceilingOf({},[req([txt])]);
  const text=L.roughTokens({system:undefined,messages:[{role:'user',content:[{type:'image'},txt]}],tools:undefined,f:undefined});
  is(withImg.inTok,text+231,'the image is not counted by its pixels');
  is(without.inTok-noImg.inTok,4784,'an image still to be fetched is not counted at the most');
});
t('video: the pilot is 4 RP, 3 PureGym and the Jeff Nippard chapter entry, 10 in all; the full run asks about all 197 entries',()=>{
  const p=sel('video','pilot');
  is(p.length,10); is(p.map(x=>x.channel).join(''),'rprprprppgpgpgjnrprp');
  ok(p.some(x=>x.id==='s_romanian_deadlift'&&x.start>0),'the chaptered RDL is not in the pilot');
  is(sel('video','full').length,197);
});
t('video: Straight Bar Pushdown and Triceps Pushdown share one clip, and the script says so',()=>{
  const all=sel('video','full'), a=all.find(x=>x.id==='s_straight_bar_pushdown');
  ok(a&&V.scriptFindings(a).some(f=>/same clip is on s_triceps_pushdown/.test(f)),JSON.stringify(a&&V.scriptFindings(a)));
});
t('video: a removed video (oEmbed 404, thumbnail 404 — recorded for an id YouTube has not) is reported by script and never sent',()=>{
  const it=Object.assign({},sel('video','pilot').find(x=>x.id==='s_back_squat'));
  it.media={videoId:it.videoId,oembed:{status:404,title:'',author:'',author_url:''},images:[{url:'',file:'',status:404,bytes:1097,w:0,h:0}]};
  const f=V.scriptFindings(it);
  ok(f.some(x=>/oEmbed answered 404/.test(x))&&f.some(x=>/no thumbnail \(404\)/.test(x)),JSON.stringify(f));
  ok(!V.sendable(it),'a removed video is sent to the model');
  /* a channel that changed is a finding; the recorded one is not */
  const moved=Object.assign({},it,{media:{oembed:{status:200,title:it.title,author:'Someone Else'},images:[{status:200}]}});
  ok(V.scriptFindings(moved).some(x=>/channel is "Someone Else", recorded "Renaissance Periodization"/.test(x)));
  const same=Object.assign({},it,{media:{oembed:{status:200,title:it.title,author:'Renaissance Periodization'},images:[{status:200}]}});
  is(V.scriptFindings(same),[]);
});
t('video and photos: a real run without the fetched pictures is refused before anything is sent',()=>{
  ok(/no fetched title or thumbnail/.test(V.ready(sel('video','pilot'))),'video ran blind');
  ok(/no fetched photos/.test(P.ready(sel('photos','pilot'))),'photos ran blind');
  const src=fs.readFileSync(path.join(ROOT,'scripts/batch/run.js'),'utf8');
  ok(src.indexOf('job.ready')>0&&src.indexOf('job.ready')<src.indexOf('batches.create'),'run.js does not ask job.ready before it creates the batch');
});
t('video: the request carries the movement, today\'s oEmbed title and channel, and says when only a chapter plays',()=>{
  const it=sel('video','pilot').find(x=>x.id==='s_romanian_deadlift');
  const u=userText(V.buildRequest(it).params.messages[0].content);
  ok(/Exercise: Romanian Deadlift/.test(u)&&/a chapter of a longer video/.test(u)&&/Channel today \(oEmbed\)/.test(u),u);
  ok(/A variant is a mismatch/.test(V.SYSTEM),'the variant rule is missing');
});
t('media: only YouTube oEmbed, the i.ytimg.com thumbnail and the app\'s own pinned photo set are fetched; no video, no page',()=>{
  const src=fs.readFileSync(path.join(ROOT,'scripts/batch/media.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  const hosts=[...new Set([...src.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map(m=>m[1]))].sort();
  is(hosts,['i.ytimg.com','www.youtube.com']);
  ok(/oembed\?url=/.test(src)&&/hqdefault\.jpg/.test(src));
  ok(!/googlevideo|videoplayback|ytdl|youtube-dl|yt-dlp|\.mp4/i.test(src),'something fetches a video');
  ok(/it\.urls/.test(src),'photos are not fetched from the entry\'s own urls');
  ok(P.items(ROOT).every(x=>x.urls.every(u=>u.startsWith(jobs.catalogue.loadCatalogue(ROOT).EXIMG_BASE))),'a photo from outside the pinned set');
  ok(!/secrets\./.test(fs.readFileSync(path.join(ROOT,'.github/workflows/batch.yml'),'utf8').split('Fetch titles, thumbnails')[1].split('\n      - ')[0]),'the fetch step has a secret');
});
t('photos: 341 entries, the 6 folded movements reported by script and not sent; Barbell_Curl on both the 21s and the barbell curl is flagged',()=>{
  const all=sel('photos','full'); is(all.length,341); is(R.toSend(P,all).length,335);
  ok(!R.toSend(P,all).some(x=>x.id==='s_triceps_dip'),'a folded movement is sent');
  const c=all.find(x=>x.id==='s_21s_bicep_curl');
  ok(P.scriptFindings(c).some(f=>/same photos are on s_barbell_curl/.test(f)),JSON.stringify(P.scriptFindings(c)));
  is(sel('photos','pilot').map(x=>x.id),Object.keys(jobs.catalogue.loadCatalogue(ROOT).EXIMG).slice(0,10));
});
/* 685: the 631 cards plus the 54 movements added for Garmin's list on 22 Dec (T-GX 2), each with its keyed card */
t('technique: the pilot is its fixed set; the full run is every movement with a card (685); the dumbbell squat is told its steps are the goblet squat\'s',()=>{
  is(sel('technique','pilot').map(x=>x.id),T.PILOT_IDS); is(sel('technique','full').length,685);
  const it=sel('technique','pilot').find(x=>x.id==='s_dumbbell_squat');
  const u=T.buildRequest(it).params.messages[0].content;
  ok(/shared by the family "gsquat"/.test(u)&&/Goblet Squat/.test(u),u.slice(0,600));
  ok(/English card:/.test(u)&&/Ukrainian card:/.test(u)&&/Присідання з гантеллю/.test(u));
  ok(/must not be told to take a bar off the rack/.test(T.SYSTEM));
});
t('technique: a field in one language only is caught by script — 3 English steps against 2 Ukrainian',()=>{
  const it=JSON.parse(JSON.stringify(sel('technique','pilot')[0])); it.ukText.steps.pop();
  ok(new RegExp('`'+it.id+'`[^\\n]*steps '+it.en.steps.length+' en / '+(it.en.steps.length-1)+' uk').test(T.prepare([it]).markdown),T.prepare([it]).markdown);
  is(T.prepare(sel('technique','pilot').filter(x=>x.id==='s_back_squat')).markdown.split('\n')[0],'### By script (no model): fields that differ in count between the languages (0 of 1)');
});
t('technique / video / photos: findings come back worst first, and nothing that agreed is lost',()=>{
  const its=sel('video','pilot'), cid=it=>V.buildRequest(it).custom_id;
  const rep=V.report(its,{ok:[{id:cid(its[0]),data:{verdict:'match',confidence:'high',thumbnail:'frame of this movement',shows:'s',problem:''}},
    {id:cid(its[1]),data:{verdict:'mismatch',confidence:'low',thumbnail:'title card',shows:'s',problem:'p'}}],failed:[]});
  is(rep.proposals.map(p=>p.id),[its[1].id]); is(rep.answers.length,2);
  const ti=sel('technique','pilot'), tc=it=>T.buildRequest(it).custom_id;
  const f=(sev)=>({field:'steps',item:1,kind:'wrong-cue',severity:sev,problem:'p'+sev,suggestion_en:'e',suggestion_uk:'у'});
  const tr=T.report(ti,{ok:[{id:tc(ti[0]),data:{findings:[f(1)]}},{id:tc(ti[1]),data:{findings:[f(3)]}},{id:tc(ti[2]),data:{findings:[]}}],failed:[]});
  is(tr.proposals.map(r=>r.severity),[3,1]); ok(/; 1 with none\./.test(tr.markdown),tr.markdown.split('\n')[2]);
});
t('mannequin: the dips light chest but not triceps (drawn from the front); the female figure has no neck layer, so a neck curl lights nothing',()=>{
  /* By hand from domain/body-map.js: triceps layers sit on the back figure only; a dip's first target is chest, so
     the thumbnail is the front. data/body-female.js has "neck-back" only in the silhouette (s), no neck muscle. */
  const MC=require('../scripts/batch/mannequin-check.js'), r=MC.check(ROOT);
  const dip=r.figures.m.rows.find(x=>x.id==='s_dip');
  ok(dip&&dip.side==='front'&&dip.priUnlit.join()==='triceps (on the back)',JSON.stringify(dip));
  ok(r.figures.f.noLayer.includes('neck')&&r.figures.f.noLayer.includes('neckflex')&&!r.figures.m.noLayer.length);
  const nc=r.figures.f.rows.find(x=>x.id==='s_neck_curl'); ok(nc&&/no layer/.test(nc.priUnlit.join()),JSON.stringify(nc));
  ok(!r.figures.m.rows.find(x=>x.id==='s_lateral_raise'),'a lateral raise (side delt only) is reported');
  for(const s of ['m','f'])is(r.figures[s].rows.filter(x=>x.extra.length).length,0,s+': a lit muscle the entry does not name');
});

/* ---------- the second opinion: OpenAI reviews a Claude run (Ivan, 21 Dec) ----------
   «Claude proposes, OpenAI reviews, and only disagreements become proposals for review.»
   Source: a cut of the real catalogue run 50662692228 (its first 12 answers, unchanged). */
const O=require('../scripts/batch/openai.js'), RV=jobs.review;
const SRC=JSON.parse(fs.readFileSync(path.join(ROOT,'test/fixtures/batch-catalogue-run-cut.json'),'utf8'));
const RVI=RV.itemsFrom(SRC,ROOT);
t('review: every answer the run kept is reviewed (12 of 12), agreements too, each with Claude\'s own answer',()=>{
  is(RVI.map(x=>x.id).sort(),SRC.answers.map(a=>a.id).sort());   // in the catalogue's order
  is(RVI.length,12);
  const ds=RVI.find(x=>x.id==='s_dumbbell_squat'); ok(ds&&ds.claude.agreed===false&&ds.claude.reason,'the dumbbell squat finding is not carried');
});
t('review: the request is the Claude request word for word, then Claude\'s answer; Responses API, strict JSON schema, no tool',()=>{
  const it=RVI.find(x=>x.id==='s_dumbbell_squat'), r=RV.buildRequest(it), L1=JSON.parse(r.line), b=L1.body;
  const claude=jobs.catalogue.buildRequest(it.item).params;
  is([L1.method,L1.url,L1.custom_id],['POST','/v1/responses','rev-s_dumbbell_squat']);
  is(b.model,L.OPENAI_MODEL); ok(!b.tools&&!('stream' in b));
  is(b.input.map(m=>m.role),['developer','user']);
  ok(b.input[0].content[0].text.endsWith(claude.system),'the Claude instructions are not passed whole');
  is(b.input[1].content[0],{type:'input_text',text:claude.messages[0].content});
  ok(/The first reviewer's answer/.test(b.input[1].content[1].text)&&b.input[1].content[1].text.indexOf(it.claude.reason)>0,'Claude\'s answer is missing');
  is(b.text.format.type,'json_schema'); ok(b.text.format.strict===true); strict(b.text.format.schema,'review');
  ok(/Never propose removing/.test(b.input[0].content[0].text));
});
t('review: a picture goes as an input_image data URL, the text as input_text',()=>{
  const img={type:'image',source:{type:'base64',media_type:'image/jpeg',data:'QUJD'}};
  is(O.toInput('sys',[img,{type:'text',text:'t'}])[1].content,[{type:'input_image',image_url:'data:image/jpeg;base64,QUJD'},{type:'input_text',text:'t'}]);
});
t('review: only disagreements are proposals — "partly", "no", or a missed point of severity 2 or 3; a "yes" with a minor note is not',()=>{
  const d=(agree,missed)=>({agree,missed:missed||[],disputed:[]});
  is([d('yes'),d('yes',[{severity:1}]),d('yes',[{severity:2}]),d('partly'),d('no')].map(RV.disagrees),[false,false,true,true,true]);
  const cid=it=>L.safeId('rev-'+it.id), a=RVI[0], b=RVI[6];
  const rep=RV.report(RVI,{ok:[{id:cid(a),data:{agree:'yes',confidence:'high',disputed:[],missed:[],note:''}},
    {id:cid(b),data:{agree:'no',confidence:'medium',disputed:[{point:'p',why:'w'}],missed:[],note:''}}],failed:[]});
  is(rep.proposals.map(p=>p.id),[b.id]); is(rep.answers.length,2);
});
t('review: OpenAI answers are read like Claude\'s — incomplete, refusal, an error line and prose are failures, and every answer that ran is paid for',()=>{
  /* lines in the Batch API's documented shape (not a recording: the API was not reachable from here) */
  const body=(status,content,u)=>({status,output:[{type:'reasoning',summary:[]},{type:'message',content}],usage:Object.assign({input_tokens:1000,input_tokens_details:{cached_tokens:200},output_tokens:300},u||{})});
  const ok1={agree:'yes',confidence:'high',disputed:[],missed:[],note:''};
  const lines=[
    {custom_id:'a',response:{status_code:200,body:body('completed',[{type:'output_text',text:JSON.stringify(ok1)}])},error:null},
    {custom_id:'b',response:{status_code:200,body:Object.assign(body('incomplete',[]),{incomplete_details:{reason:'max_output_tokens'}})},error:null},
    {custom_id:'c',response:{status_code:200,body:body('completed',[{type:'refusal',refusal:'no'}])},error:null},
    {custom_id:'d',response:{status_code:400,body:{error:{type:'invalid_request_error'}}},error:null},
    {custom_id:'e',response:{status_code:200,body:body('completed',[{type:'output_text',text:'I agree.'}])},error:null}];
  const r=O.parseOpenAI(lines,d=>RV.validate(d),L.OPENAI_MODEL);
  is(r.ok.map(x=>x.id),['a']);
  is(r.failed.map(f=>f.id+': '+f.reason),['b: incomplete (max_output_tokens)','c: refusal','d: error (invalid_request_error)','e: no JSON in the answer']);
  /* four ran (a, b, c, e): 4 × (1000 − 200) in, 4 × 200 cached, 4 × 300 out */
  is(r.usage[L.OPENAI_MODEL],{input:3200,output:1200,cacheRead:800,cacheWrite:0,searches:0});
});
t('review: run-openai refuses an unconfirmed price before any network call',()=>{
  const p=L.PRICES[L.OPENAI_MODEL]; ok(p&&p.provider==='openai');
  let state=null; const was=p.confirmed; p.confirmed=false;
  const pr=require('../scripts/batch/run-openai.js').run({job:RV,mode:'pilot',sel:[],reqs:[],ceil:{usd:0},runId:'t',resume:'',deadline:0,done:s=>{state=s}});
  p.confirmed=was;
  ok(state&&state.status==='refused'&&/not confirmed/.test(state.why),JSON.stringify(state));
  /* the ledger: a Claude run of $2.17 and an OpenAI run of $1.10 = $3.27 against the one $90 stop */
  const lg={runs:[{batch_id:'msgbatch_x',status:'ended',cost_usd:2.17,date:'1'},{batch_id:'batch_y',provider:'openai',status:'ended',cost_usd:1.10,date:'2'}]};
  is(L.spentCents(lg),327); ok(!L.capCheck(lg,86.74).ok&&L.capCheck(lg,86.73).ok);
  /* 1,000,000 in × $1 + 200,000 out × $5 per MTok = $2.00 at the price row as written */
  near(L.costOf(L.OPENAI_MODEL,{input:1e6,output:2e5,cacheRead:0,cacheWrite:0,searches:0}),p.in+p.out*0.2);
});
t('openai.js: the key is read in one place, sent only as the Authorization header to api.openai.com, and never logged',()=>{
  const src=fs.readFileSync(path.join(ROOT,'scripts/batch/openai.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  is((src.match(/OPENAI_API_KEY/g)||[]).length,2,'the key is read in more than auth()');   // the read and its error message
  ok(!/console\./.test(src),'openai.js prints');
  is([...new Set([...src.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map(m=>m[1]))],['api.openai.com']);
  const ro=fs.readFileSync(path.join(ROOT,'scripts/batch/run-openai.js'),'utf8');
  ok(!/OPENAI_API_KEY|console\.log\([^)]*(line|body|input)/.test(ro.replace(/\/\*[\s\S]*?\*\//g,'')),'run-openai.js reads the key or logs a request');
  const wf=fs.readFileSync(path.join(ROOT,'.github/workflows/batch.yml'),'utf8');
  ok(/review_of/.test(wf)&&/options: \[[^\]]*review/.test(wf),'the workflow does not offer the review');
});

/* ---------- language mix (B1) ---------- */
t('mix: Cyrillic in English, a Latin word in Ukrainian, one side missing or empty, and a copy are each caught',()=>{
  const c=MIX.scan([{key:'a.cyr',file:'f',en:'Сет done',uk:'Сет'},{key:'a.lat',file:'f',en:'Save',uk:'Save зміни'},
    {key:'a.one',file:'f',en:'Only',uk:undefined},{key:'a.empty',file:'f',en:{one:'{n} set',other:'{n} sets'},uk:{one:'{n} сет',few:'',other:'{n} сету'}},
    {key:'a.same',file:'f',en:'Workout',uk:'Workout'},{key:'a.fine',file:'f',en:'RIR {n} · MEV',uk:'RIR {n} · MEV'}]);
  is(c.map(x=>x.kind+' '+x.key),['cyr-in-en a.cyr','latin-in-uk a.lat','one-lang a.one','empty-side a.empty.few','latin-in-uk a.same','same-as-en a.same']);
});
t('mix: on the real strings, "AI" in a Ukrainian line is a case (the app says ШІ), "Garmin" is not',()=>{
  const c=MIX.scan(S.loadStrings(ROOT));
  ok(c.some(x=>x.kind==='latin-in-uk'&&x.words.includes('AI')),'no AI in a Ukrainian line found');
  ok(!c.some(x=>(x.words||[]).includes('Garmin')),'Garmin, a name on the allowlist, was flagged');
});

/* ---------- the workflow and the key ---------- */
const WF=fs.readFileSync(path.join(ROOT,'.github/workflows/batch.yml'),'utf8');
t('workflow: the keys (Anthropic, and OpenAI for the second opinion) reach exactly one step, "Run the batch", and are never echoed',()=>{
  const uses=WF.match(/secrets\.[A-Z_]+/g)||[];
  is(uses,['secrets.ANTHROPIC_BATCH_KEY','secrets.OPENAI_API_KEY']);
  const steps=WF.split(/\n      - /); const withKey=steps.filter(s=>/secrets\./.test(s));
  is(withKey.length,1); ok(/^name: Run the batch/.test(withKey[0]),'the key is on another step');
  ok(/ANTHROPIC_API_KEY: \$\{\{ secrets\.ANTHROPIC_BATCH_KEY \}\}/.test(withKey[0]));
  ok(!/echo[^\n]*ANTHROPIC|printenv|\benv\b\s*$|set -x/m.test(WF),'something prints the environment');
  ok(!/npm (i|install|ci)/.test(withKey[0]),'something is installed in the step that holds the key');
});
t('workflow: dispatch only, every job (and the alias) on offer, pilot by default, no auto-merge anywhere',()=>{
  ok(/^on:\n  workflow_dispatch:/m.test(WF)&&!/pull_request:|push:|schedule:/.test(WF),'another trigger');
  const opts=(WF.match(/options: \[catalogue[^\]]*\]/)||[''])[0];
  for(const id of Object.keys(R.JOBS).concat(Object.keys(R.ALIAS)))ok(opts.indexOf(id)>=0,'job '+id+' not offered');
  ok(/default: pilot/.test(WF));
  const pub=fs.readFileSync(path.join(ROOT,'scripts/batch/publish.sh'),'utf8');
  ok(!/gh pr merge|enablePullRequestAutoMerge|auto_merge|merge_method|pulls\/[^ ]*\/merge|--auto\b/.test(WF+pub),'auto-merge requested');
  ok(/contents: write/.test(WF)&&/pull-requests: write/.test(WF));
});
t('runner: no child process gets the key, and the runner never reads it itself',()=>{
  const src=fs.readFileSync(path.join(ROOT,'scripts/batch/run.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  ok(/delete e\.ANTHROPIC_API_KEY/.test(src)&&/delete e\.OPENAI_API_KEY/.test(src),'childEnv does not drop a key');
  ok(!/process\.env\.ANTHROPIC/.test(src),'run.js reads the key');
  ok((src.match(/execFileSync\(/g)||[]).length===1&&/env:childEnv\(\)/.test(src),'a child process with the full environment');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
