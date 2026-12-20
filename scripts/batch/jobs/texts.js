/* Job "texts": error and empty-state texts, and abbreviations without an (i).
   Ivan, 15 Dec 22:09. Sonnet, only on candidates a script collects at $0:
     error   a key named or worded like an error (err, fail, could not, …);
     empty   a key named or worded like an empty state (empty, none, nothing,
             no … yet, …);
     abbr    a key whose text carries an abbreviation the app explains
             (MEV, MAV, MRV, RIR, RPE, 1RM / 1ПМ, e1RM, HRV, TDEE, BMR) where
             no line near any place that reads it calls abbrInfo / abbrMark /
             abbr( / infoBtn (ui/shell.js) — a static guess; the rendered
             scan (mix-render.js) checks the drawn page.
   The model judges each candidate: an error that says only that something
   failed without what to do, an empty state with no hint how to start, an
   abbreviation with no explanation. Requests: 30 candidates each. Pilot: the
   first 10 candidates in one request.                                     */
'use strict';
const fs=require('fs'),path=require('path');
const L=require('../lib.js');
const S=require('./strings.js');
const ROOT=path.join(__dirname,'..','..','..');
const GROUP=30;
const ABBR=/(^|[^A-Za-z0-9Ѐ-ӿ])(MEV|MAV|MRV|RIR|RPE|e1RM|1RM|1ПМ|HRV|TDEE|BMR)(?![A-Za-z0-9Ѐ-ӿ])/;
const ERR_KEY=/err|fail|invalid|denied|offline|unavail|retry|cant|couldnt|wrong|problem/i;
const ERR_TXT=/\b(error|failed|could not|couldn[’']t|can[’']t|unable|went wrong|try again|not available|invalid)\b/i;
const EMPTY_KEY=/empty|none|nothing|noData|nodata|zero|blank|^no[A-Z]/;
const EMPTY_TXT=/\b(no \w+ yet|nothing (here|yet|to)|empty|none yet|not yet)\b/i;
const INFO=/abbrInfo|abbrMark|abbr\(|infoBtn/;

const flat=v=>typeof v==='string'?v:JSON.stringify(v||'');
/* All key references with their file and line, outside the strings files. */
function refIndex(root){
  const base=path.join(root||ROOT,'public/js'), idx=new Map(), files=new Map();
  const walk=d=>{for(const f of fs.readdirSync(d)){const p=path.join(d,f),s=fs.statSync(p);
    if(s.isDirectory()){if(f!=='vendor'&&f!=='strings')walk(p)}
    else if(f.endsWith('.js')){const lines=fs.readFileSync(p,'utf8').split('\n');files.set(p,lines);lines.forEach((line,n)=>{
      for(const m of line.matchAll(/['"`]([a-z][a-z0-9]*\.[A-Za-z0-9_.]+)['"`]/g)){const a=idx.get(m[1])||[];a.push({p,n});idx.set(m[1],a)}})}}};
  walk(base);
  return {idx,files};
}
function candidates(root){
  const keys=S.loadStrings(root), {idx,files}=refIndex(root), out=[];
  for(const k of keys){
    const name=k.key.split('.').slice(1).join('.'), en=flat(k.en), refs=idx.get(k.key)||[];
    const why=[];
    if(ERR_KEY.test(name)||ERR_TXT.test(en))why.push('error');
    if(EMPTY_KEY.test(name)||EMPTY_TXT.test(en))why.push('empty');
    if(ABBR.test(en)||ABBR.test(flat(k.uk))){
      const near=refs.some(r=>files.get(r.p).slice(Math.max(0,r.n-4),r.n+5).some(l=>INFO.test(l)));
      if(!near)why.push('abbr');
    }
    if(why.length)out.push({key:k.key,en:k.en,uk:k.uk,why,used:refs.slice(0,2).map(r=>path.relative(root||ROOT,r.p)+':'+(r.n+1)+': '+files.get(r.p)[r.n].trim().slice(0,160))});
  }
  return out;
}

const SYSTEM=[
'You review candidate texts of a training and nutrition app (English first, Ukrainian beside it). A script picked each one as a possible error message, empty state, or abbreviation shown without an explanation. For each candidate decide whether it has one of these problems:',
'- error-no-action: an error that says only that something failed, without what happened in plain words or what the person can do next;',
'- empty-no-hint: an empty state that does not say how to start or what will appear here;',
'- abbr-no-info: an abbreviation a lifter may not know (MEV, MAV, MRV, RIR, RPE, 1RM, e1RM, HRV, TDEE, BMR) with no explanation and, judging by the code lines, no (i) next to it;',
'- other: misleading or blaming wording in an error.',
'A candidate that is fine produces no finding. Suggest the fix in both languages (English first; Ukrainian literary, ти-form, gender-neutral), keeping every {placeholder}. Never propose removing a feature, a text or a visual (the owner’s rule: nothing goes) — only better words or an added (i). Answer with the JSON object only.'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['findings'],properties:{findings:{type:'array',items:{type:'object',additionalProperties:false,
  required:['key','kind','severity','problem','suggestion_en','suggestion_uk'],properties:{key:{type:'string'},
  kind:{type:'string',enum:['error-no-action','empty-no-hint','abbr-no-info','other']},severity:{type:'integer',enum:[1,2,3]},
  problem:{type:'string'},suggestion_en:{type:'string'},suggestion_uk:{type:'string'}}}}}};

const job={
  id:'texts', model:'claude-sonnet-5-5', effort:'medium', maxTokens:12000,
  order:'candidates in strings-file order (files by name, keys in file order), 30 per request; pilot = the first 10 candidates in one request',
  items(root){
    const c=candidates(root); this._cands=c; const g=[];
    for(let i=0;i<c.length;i+=GROUP)g.push({id:'txt-'+String(i/GROUP+1).padStart(3,'0'),keys:c.slice(i,i+GROUP)});
    return g;
  },
  pilot(groups){ return [{id:'txt-pilot',keys:[].concat(...groups.map(g=>g.keys)).slice(0,L.PILOT_N)}] },
  keyCount:g=>g.reduce((s,x)=>s+x.keys.length,0),
  prepare(groups){
    const all=[].concat(...groups.map(g=>g.keys)), n=w=>all.filter(k=>k.why.includes(w)).length;
    return {markdown:'### By script (no model): candidates\n\n'+all.length+' keys picked: '+n('error')+' error-like, '+n('empty')+' empty-state-like, '+n('abbr')+' with an abbreviation and no abbrInfo / abbrMark / abbr( / infoBtn within 4 lines of where they are read.'};
  },
  buildRequest(g){
    return {custom_id:L.safeId(g.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:g.keys.length+' candidates:\n\n'+JSON.stringify(g.keys,null,1)}],
      output_config:{effort:this.effort,format:{type:'json_schema',schema:SCHEMA}}}};
  },
  validate(d){ return d&&Array.isArray(d.findings)?'':'findings missing' },
  report(groups,res){
    const keys=new Map([].concat(...groups.map(g=>g.keys)).map(k=>[k.key,k]));
    const rows=[].concat(...res.ok.map(o=>o.data.findings)).sort((a,b)=>b.severity-a.severity||a.key.localeCompare(b.key));
    const md=['## Error, empty-state and abbreviation texts: findings','',
      keys.size+' candidates in '+groups.length+' request(s); '+res.ok.length+' answered, '+res.failed.length+' failed; '+rows.length+' findings, worst first. Nothing is changed: each waits for Ivan.','',
      '| Sev | Key | Kind | English now | Problem | Suggested (en) | Suggested (uk) |','|---|---|---|---|---|---|---|',
      ...rows.map(r=>'| '+r.severity+' | `'+r.key+'` | '+r.kind+' | '+L.cell(flat((keys.get(r.key)||{}).en))+' | '+L.cell(r.problem)+' | '+L.cell(r.suggestion_en)+' | '+L.cell(r.suggestion_uk)+' |')];
    return {markdown:md.join('\n'),proposals:rows};
  }
};
job.candidates=candidates;
module.exports=job;
