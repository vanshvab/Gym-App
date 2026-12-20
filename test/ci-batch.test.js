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
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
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
const sel=(id,mode)=>R.select(jobs[id],jobs[id].items(ROOT),mode);
t('pilot: catalogue = the first 10 movements of CAT, in its order (catalog.js, from Bench Press)',()=>{
  is(sel('catalogue','pilot').map(e=>e.name),['Bench Press','Incline Barbell Press','Incline Dumbbell Press','Dumbbell Bench Press',
    'Close Grip Bench Press','Machine Chest Press','Cable Fly','Pec Deck','Dip','Pull Up']);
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
t('full: every movement that names a muscle (616 of 639 in CAT), every strings key once',()=>{
  /* 616: the 617 of 15 Dec less Battle Ropes, now a block of minutes that names no muscle (audit X, stand-ins) */
  is(sel('catalogue','full').length,616);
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
  sources:'claude-opus-5-5',formulas:'claude-opus-5-5',food:'claude-haiku-5-5'};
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
    ok(p.messages.length===1&&p.messages[0].role==='user'&&p.messages[0].content.length>20);
    if(id==='sources'||id==='formulas')ok(!p.output_config.format,id+': JSON in the text, not structured outputs');
    else{ok(p.output_config.format&&p.output_config.format.type==='json_schema',id+': no structured outputs');strict(p.output_config.format.schema,id)}
  }
});
t('requests: sources carries web_search and web_fetch with a cap each; no other job sends a tool',()=>{
  const p=R.requestsOf(jobs.sources,sel('sources','pilot'))[0].params;
  is(p.tools.map(x=>x.name+':'+x.max_uses),['web_search:4','web_fetch:3']);
  for(const id of ['catalogue','strings','food','formulas','texts','stores'])ok(!R.requestsOf(jobs[id],sel(id,'pilot'))[0].params.tools,id+' sends a tool');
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
  for(const id of ['catalogue','food','formulas','texts','stores'])ok(/never propose removing/i.test(R.requestsOf(jobs[id],sel(id,'pilot'))[0].params.system),id);
});
t('catalogue: old → new per muscle at 1 / 0.5 / 0, only where it moved — Ivan\'s squat example',()=>{
  /* Back Squat today: quads 1, glutes 0.5, adduct 0.5. An answer of quads 1, glutes 0.5, hams 0.5
     moves hams 0 → 0.5 and adduct 0.5 → 0, and nothing else. */
  const it={pri:['quads'],sec:['glutes','adduct']};
  is(jobs.catalogue.diff(it,{primary:['quads'],secondary:['glutes','hams']}),[{muscle:'adduct',old:0.5,new:0},{muscle:'hams',old:0,new:0.5}]);
  is(jobs.catalogue.diff(it,{primary:['quads'],secondary:['adduct','glutes']}),[]);
});
t('catalogue: the one-side pattern is the one the kg counting reads (wSide / wSingle in ui/screen-train.js)',()=>{
  const src=fs.readFileSync(path.join(ROOT,'public/js/ui/screen-train.js'),'utf8');
  for(const w of ['single[ _-]?arm','one[ _-]?arm','single[ _-]?leg','one[ _-]?leg','unilateral'])ok(src.indexOf(w)>=0,'screen-train.js no longer reads '+w);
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
t('workflow: the key reaches exactly one step, "Run the batch", and is never echoed',()=>{
  const uses=WF.match(/secrets\.[A-Z_]+/g)||[];
  is(uses,['secrets.ANTHROPIC_BATCH_KEY']);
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
  ok(/delete e\.ANTHROPIC_API_KEY/.test(src),'childEnv does not drop the key');
  ok(!/process\.env\.ANTHROPIC/.test(src),'run.js reads the key');
  ok((src.match(/execFileSync\(/g)||[]).length===1&&/env:childEnv\(\)/.test(src),'a child process with the full environment');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
