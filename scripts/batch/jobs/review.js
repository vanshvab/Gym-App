/* Job "review": OpenAI reads what Claude answered in a finished run of a
   catalogue job, with the same evidence, and says where it disagrees.

   Ivan, 21 Dec (typed): «OpenAI as a second opinion on the catalogue batch
   checks (technique texts, muscles, video and photo matches) ... Claude
   proposes, OpenAI reviews, and only disagreements become proposals for
   review.» Still proposals only: nothing writes to the catalogue.

   Source: the JSON a run wrote (docs/batch/<job>/<mode>-<run>.json on its
   branch batch/<job>-<mode>-<run>), fetched with no key into the file
   BATCH_REVIEW_FILE. Reviewed: every item Claude answered (a failure is not),
   finding or not, since "nothing wrong here" is also a claim. Each request is
   the Claude request itself (same instructions, same text, same pictures)
   followed by Claude's answer; the reviewer returns agree yes / partly / no,
   the points it disputes and what it thinks was missed.

   Report: DISAGREEMENTS (not "yes", or a missed point of severity 2–3) are the
   proposals, for Ivan to decide; the findings both agree on are listed as
   confirmed. Model: OPENAI_MODEL below, run only when its batch price is
   confirmed in lib.js PRICES (the $90 stop covers both providers). */
'use strict';
const fs=require('fs');
const L=require('../lib.js');
const O=require('../openai.js');

/* The reviewer. The price row in lib.js must say confirmed:true before a run. */
const OPENAI_MODEL=L.OPENAI_MODEL;
const REVIEWABLE=['catalogue','technique','video','photos'];
const SYSTEM=[
'You are the second reviewer of a check on a strength-training app\'s exercise catalogue. A first reviewer (another AI model) was given the task below and answered it. You get exactly what it got — the same instructions, the same catalogue data, the same pictures — and then its answer.',
'Do the task yourself first, then compare. Say "yes" when you would give substantially the same answer, "partly" when you agree with some of it, "no" when you disagree with its main conclusion. List each point you dispute with a one-line reason, and each important point it missed (a wrong muscle, a wrong cue, a mismatched video or photo, a text in one language that says something else) with a severity: 3 = can hurt someone or teaches another movement, 2 = wrong, 1 = minor. Do not dispute wording or style.',
'The owner\'s fixed decisions in the task bind you as they bound the first reviewer. Never propose removing an exercise, a feature or a visual (the owner\'s rule: nothing goes).',
'Answer with the JSON object only.'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['agree','confidence','disputed','missed','note'],properties:{
  agree:{type:'string',enum:['yes','partly','no']},confidence:{type:'string',enum:['high','medium','low']},
  disputed:{type:'array',items:{type:'object',additionalProperties:false,required:['point','why'],properties:{point:{type:'string'},why:{type:'string'}}}},
  missed:{type:'array',items:{type:'object',additionalProperties:false,required:['point','why','severity'],properties:{point:{type:'string'},why:{type:'string'},severity:{type:'integer',enum:[1,2,3]}}}},
  note:{type:'string'}}};

function readSource(){
  const f=process.env.BATCH_REVIEW_FILE; if(!f)return null;
  try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){return null}
}
/* What Claude said about one item, as the run's JSON keeps it. */
/* The technique job keeps only its findings, so an item with none said
   "nothing wrong". The others keep every answer; a run written before they
   did (the catalogue run of 20 Dec) keeps its proposals only, and an item
   with no answer kept is not reviewed (null). */
function claudeSaid(src,id){
  const a=(src.answers||[]).find(x=>x.id===id); if(a)return a;
  if(src.job==='technique')return {findings:(src.proposals||[]).filter(p=>p.id===id)};
  return (src.proposals||[]).find(p=>p.id===id)||null;
}
/* A disagreement: anything but full agreement, or a missed point that matters. */
const disagrees=d=>d.agree!=='yes'||(d.missed||[]).some(m=>m.severity>=2);

const job={
  id:'review', provider:'openai', model:OPENAI_MODEL, effort:'medium', maxTokens:6000,
  order:'the reviewed run\'s own order; the pilot is its first 10 answered items',
  /* The items of a source run: each one Claude answered, with that answer. */
  itemsFrom(src,root){
    if(!src||!REVIEWABLE.includes(src.job))throw new Error('review: the source is not a run of '+REVIEWABLE.join(', '));
    const R=require('../run.js'), J=R.jobOf(src.job);
    const failed=new Set((src.failures||[]).map(f=>f.id));
    const sent=R.toSend(J,R.select(J,J.items(root),src.mode));
    return sent.filter(it=>!failed.has(J.buildRequest(it).custom_id)).map(it=>({id:it.id,job:src.job,source:src.job+'/'+src.mode+'-'+src.run_id,item:it,claude:claudeSaid(src,it.id)})).filter(x=>x.claude);
  },
  items(root){ const s=readSource(); return s?this.itemsFrom(s,root):[] },
  keyCount:sel=>sel.length,
  ready(sel){
    if(!sel.length)return 'no source run to review: BATCH_REVIEW_FILE is missing or empty';
    const J=require('../run.js').jobOf(sel[0].job);   /* the video and photos reviews need the same pictures */
    return J.ready?J.ready(sel.map(x=>x.item)):'';
  },
  /* The Claude request, the same in every word, then Claude's answer. */
  buildRequest(it){
    const J=require('../run.js').jobOf(it.job), base=J.buildRequest(it.item).params;
    this.imagesPerRequest=J.imagesPerRequest||0;
    /* reasoning counts inside max_output_tokens: a technique review lists points in two languages */
    const maxOut=it.job==='technique'?6000:4000;
    const answer='\n\n--- The first reviewer\'s answer ---\n'+JSON.stringify(it.claude,null,1);
    const content=(typeof base.messages[0].content==='string'?[{type:'text',text:base.messages[0].content}]:base.messages[0].content).concat([{type:'text',text:answer}]);
    const system=SYSTEM+'\n\n--- The task the first reviewer was given ---\n'+base.system;
    const custom_id=L.safeId('rev-'+it.id);
    return {custom_id,
      /* the shape the ceiling reads; images are left out of it and counted at the most each (lib.ceilingOf) */
      params:{model:this.model,max_tokens:maxOut,system,messages:[{role:'user',content:content.filter(b=>b.type!=='image')}]},
      line:O.line(custom_id,{model:this.model,input:O.toInput(system,content),max_output_tokens:maxOut,reasoning:{effort:this.effort},
        text:{format:{type:'json_schema',name:'review',strict:true,schema:SCHEMA}}})};
  },
  validate(d){ return d&&['yes','partly','no'].includes(d.agree)&&Array.isArray(d.disputed)&&Array.isArray(d.missed)?'':'agree/disputed/missed missing' },
  report(items,res){
    const byCid=new Map(items.map(it=>[L.safeId('rev-'+it.id),it]));
    const rows=res.ok.map(r=>{const it=byCid.get(r.id);return it&&Object.assign({id:it.id,claude:it.claude},r.data)}).filter(Boolean);
    const dis=rows.filter(disagrees), agreed=rows.filter(r=>!disagrees(r));
    const claudeFound=c=>c.findings?c.findings.length>0:c.agreed===false||c.verdict==='mismatch'||c.verdict==='unsure';
    const confirmed=agreed.filter(r=>claudeFound(r.claude));
    const short=c=>c.findings?(c.findings.map(f=>f.field+': '+f.problem).join('; ')||'no finding'):
      c.verdict?c.verdict+(c.problem?': '+c.problem:''):(c.agreed?'catalogue right':(c.changes||[]).map(x=>x.muscle+' '+x.old+'→'+x.new).concat(c.other||[]).join('; ')||c.reason||'');
    const src=items[0]?items[0].source:'?';
    const md=['## Second opinion (OpenAI '+this.model+') on '+src,'',
      items.length+' answers reviewed, '+res.ok.length+' reviewed back, '+res.failed.length+' failed: '+dis.length+' disagreements, '+agreed.length+' agreements ('+confirmed.length+' of them confirm a Claude finding).','',
      'Only the disagreements are proposals: each waits for Ivan, and nothing in the catalogue changes.','',
      '### Disagreements','','| id | Claude said | OpenAI | Disputed | Missed | Confidence |','|---|---|---|---|---|---|',
      ...dis.map(r=>'| `'+r.id+'` | '+L.cell(short(r.claude))+' | '+r.agree+' | '+L.cell(r.disputed.map(d=>d.point+' — '+d.why).join('; '))+' | '+
        L.cell(r.missed.map(m=>'('+m.severity+') '+m.point+' — '+m.why).join('; '))+' | '+r.confidence+' |'),'',
      '### Claude findings both agree on ('+confirmed.length+')','',confirmed.map(r=>'`'+r.id+'`').join(', ')||'none'];
    return {markdown:md.join('\n'),proposals:dis,answers:rows};
  }
};
job.SYSTEM=SYSTEM; job.SCHEMA=SCHEMA; job.disagrees=disagrees; job.claudeSaid=claudeSaid;
module.exports=job;
