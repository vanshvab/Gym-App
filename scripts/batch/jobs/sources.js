/* Job "sources": is every number the logic decides with backed by what its
   register row cites? Opus 5.5, the one job Ivan named it for.

   Items: every row of docs/science/sources.md (S01, S02, …, in the register's
   order), each with the lines of public/js/domain that carry its
   `@source Snn` tag, so the number in the code is checked, not only the row.
   Pilot: the first 10 rows.

   Web access. The Message Batches API takes server tools (batches.md: "Most
   Messages API features supported (vision, tools, caching, etc.)"; only
   async tools, stream, speed, fallbacks and max_tokens 0 are refused), so
   each request carries web_search and web_fetch, capped per request. Two
   consequences, both handled:
     - a request whose server-tool loop pauses (stop_reason pause_turn)
       cannot be resumed inside a batch: it is listed as a failure;
     - structured outputs are not combined with the web tools (their answers
       carry citations, and structured outputs refuse citations — tool-use
       concepts, "Incompatible with: Citations"), so the answer is a JSON
       block at the end of the text, read by lib.extractJson and checked here.
   Each answer says whether the web was actually used for each reference
   ("checked_with"), so a verdict from model knowledge alone is marked as such. */
'use strict';
const fs=require('fs'),path=require('path');
const L=require('../lib.js');
const ROOT=path.join(__dirname,'..','..','..');
const SEARCHES=4, FETCHES=3;

function loadRows(root){
  const md=fs.readFileSync(path.join(root||ROOT,'docs/science/sources.md'),'utf8');
  return md.split('\n').filter(l=>/^\| S\d+ \|/.test(l)).map(l=>{
    const c=l.split(/(?<!\\)\|/).slice(1,-1).map(s=>s.trim());
    return {id:c[0],constants:c[1],value:c[2],source:c[3],level:c[4],decides:c[5],test:c[6]};
  });
}
/* Every `@source Snn` line in public/js/domain, with the two lines after it. */
function tagIndex(root){
  const D=path.join(root||ROOT,'public/js/domain'), idx=new Map();
  for(const f of fs.readdirSync(D).filter(f=>f.endsWith('.js')).sort()){
    const lines=fs.readFileSync(path.join(D,f),'utf8').split('\n');
    lines.forEach((line,i)=>{for(const m of line.matchAll(/@source\s+(S\d+)/g)){
      const a=idx.get(m[1])||[];
      a.push('domain/'+f+':'+(i+1)+'\n'+lines.slice(i,i+3).map(s=>s.slice(0,300)).join('\n'));
      idx.set(m[1],a);
    }});
  }
  return idx;
}

const SYSTEM=[
'You audit the science register of a training and nutrition app. Each row names constants in the code, the value they hold, and the source cited for that value. For the row you are given:',
'1. For each reference cited: does it exist as cited (authors, year, journal, volume, pages, DOI)? Use web_search / web_fetch to look the DOI or the title up (doi.org, PubMed, the publisher). If you could not reach it, say so — never claim you checked what you did not open.',
'2. For each constant: does the cited evidence actually contain or support the number the code uses (the code lines are given)? If the number is derived (a rounding, a midpoint, a rule applied to a range), say whether the derivation follows.',
'3. Verdict for the row: "verified" (references exist and the numbers follow), "mismatch" (a reference is wrong, or a number does not follow — say which and what it should be), or "unverifiable-without-full-text" (the number is not in the abstract or any page you could open).',
'Be concise. End your answer with ONE ```json block, exactly this shape:',
'{"row":"Snn","verdict":"verified|mismatch|unverifiable-without-full-text","references":[{"citation":"...","exists":"yes|no|unsure","checked_with":"web|model-knowledge","note":"..."}],"constants":[{"name":"...","value_in_code":"...","supported":"yes|no|partly|unsure","note":"..."}],"reason":"one or two sentences","fix":"what the row or the constant should say, or empty"}'
].join('\n');
const VERDICTS=['verified','mismatch','unverifiable-without-full-text'];

const job={
  id:'sources', model:'claude-opus-5-5', effort:'medium', maxTokens:16000,
  /* what the web tools can add to one request's input: search results and
     fetched pages, counted generously for the ceiling */
  extraInputPerRequest:60000, searchesPerRequest:SEARCHES,
  web:'web_search (max '+SEARCHES+') and web_fetch (max '+FETCHES+') per row',
  order:'register order in docs/science/sources.md',
  items(root){
    const tags=tagIndex(root);
    return loadRows(root).map(r=>Object.assign(r,{code:tags.get(r.id)||[]}));
  },
  buildRequest(r){
    const user='Row '+r.id+' of the register.\nConstant (file): '+r.constants+'\nValue: '+r.value+'\nSource: '+r.source+'\nLevel: '+r.level+
      '\nWhat it decides: '+r.decides+'\nTest: '+r.test+'\n\nCode lines tagged @source '+r.id+':\n'+(r.code.join('\n---\n')||'(none found)');
    return {custom_id:L.safeId('src-'+r.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:user}],output_config:{effort:this.effort},
      tools:[{type:'web_search_20260318',name:'web_search',max_uses:SEARCHES},{type:'web_fetch_20260318',name:'web_fetch',max_uses:FETCHES}]}};
  },
  validate(d){
    if(!d||typeof d!=='object')return 'not an object';
    if(VERDICTS.indexOf(d.verdict)<0)return 'verdict '+JSON.stringify(d.verdict);
    if(!Array.isArray(d.references)||!Array.isArray(d.constants))return 'references/constants missing';
    return '';
  },
  report(items,res){
    const byCid=new Map(items.map(r=>[this.buildRequest(r).custom_id,r]));
    const rank={mismatch:0,'unverifiable-without-full-text':1,verified:2};
    const rows=res.ok.map(o=>{const r=byCid.get(o.id)||{};const d=o.data;
      const web=(d.references||[]).some(x=>x.checked_with==='web'), all=(d.references||[]).every(x=>x.checked_with==='web');
      return {row:r.id,verdict:d.verdict,checked:all?'web':web?'partly web':'model knowledge only',reason:d.reason,fix:d.fix||'',
        references:d.references,constants:d.constants,searches:(o.usage&&o.usage.server_tool_use&&o.usage.server_tool_use.web_search_requests)||0}});
    rows.sort((a,b)=>rank[a.verdict]-rank[b.verdict]||String(a.row).localeCompare(String(b.row)));
    const md=['## Science sources: verdicts','',
      items.length+' rows asked, '+res.ok.length+' answered, '+res.failed.length+' failed. Web access: '+this.web+'; "Checked" says whether each verdict rests on pages the model opened or on its own knowledge.','',
      '| Row | Verdict | Checked | Reason | Fix |','|---|---|---|---|---|',
      ...rows.map(r=>'| '+r.row+' | '+r.verdict+' | '+r.checked+' | '+L.cell(r.reason)+' | '+L.cell(r.fix)+' |'),'',
      '### Per reference and constant','',
      ...rows.map(r=>'**'+r.row+'** — '+(r.references||[]).map(x=>L.cell(x.citation)+': exists '+x.exists+' ('+x.checked_with+')'+(x.note?', '+L.cell(x.note):'')).join('; ')+
        '<br>'+(r.constants||[]).map(c=>'`'+L.cell(c.name)+'` = '+L.cell(c.value_in_code)+': '+c.supported+(c.note?', '+L.cell(c.note):'')).join('; '))];
    return {markdown:md.join('\n'),proposals:rows};
  }
};
job.loadRows=loadRows;
module.exports=job;
