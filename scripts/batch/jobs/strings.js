/* Job "strings": a review of the app's text, English and Ukrainian.

   Ivan, 15 Dec: «не перепис укр, а аналіз та пошук, я добрюю», then «з англ
   те само, також перевірка чи немає міксу». So nothing is rewritten: the
   model reads each key with both sides together and lists only the lines
   with a problem — key, language, category, severity, what is wrong, and a
   suggested fix. Ivan approves each fix himself. The language mix in the
   strings files is checked without the model (mix-scan.js), and on the
   rendered app by mix-render.js; both cost nothing.

   Items: every key in public/js/data/strings/*.js (files in name order, keys
   in file order) and the launch-screen tips, which live only in
   claude/tasks/launch-screen-tips-v3.md for now. Each key carries up to two
   lines of code where it is used, so "wrong against the code" can be judged.
   Requests: one per 40 keys of one file (the pair of languages together).
   Pilot: the first 10 keys of train.js — the workout logger — in one request. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const L=require('../lib.js');
const ROOT=path.join(__dirname,'..','..','..');
const GROUP=40;
const PILOT_FILE='train.js';

/* Every key: {key, file, en, uk}; en/uk are strings or plural objects. */
function loadStrings(root){
  const D=path.join(root||ROOT,'public/js/data/strings'), out=[];
  for(const f of fs.readdirSync(D).filter(f=>f.endsWith('.js')).sort()){
    const ctx={strings:(area,t)=>{for(const k of Object.keys(t)){const v=t[k];
      out.push({key:area+'.'+k,file:f,en:Array.isArray(v)?v[0]:v.en,uk:Array.isArray(v)?v[1]:v.uk})}}};
    vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(D,f),'utf8'),ctx);
  }
  return out;
}
/* The tips: "N. _kind_ · **Headline** text" with the Ukrainian on the next line. */
function loadTips(root){
  const p=path.join(root||ROOT,'claude/tasks/launch-screen-tips-v3.md');
  if(!fs.existsSync(p))return [];
  const lines=fs.readFileSync(p,'utf8').split('\n'), out=[];
  let inList=false;
  for(let i=0;i<lines.length;i++){
    if(/^## 2\./.test(lines[i])){inList=true;continue}
    if(inList&&/^## /.test(lines[i]))break;
    const m=inList&&lines[i].match(/^(\d+)\. _[^_]+_ · (\*\*.+)$/);
    if(!m)continue;
    const u=(lines[i+1]||'').match(/^\s+(\*\*.+)$/);
    out.push({key:'tips.'+m[1],file:'launch-screen-tips-v3.md',en:m[2].trim(),uk:u?u[1].trim():''});
  }
  return out;
}
/* Where each key is read: 'area.name' in public/js outside the strings files. */
function usageIndex(root){
  const base=path.join(root||ROOT,'public/js'), idx=new Map();
  const walk=d=>{for(const f of fs.readdirSync(d)){const p=path.join(d,f),s=fs.statSync(p);
    if(s.isDirectory()){if(f!=='vendor'&&f!=='strings')walk(p)}
    else if(f.endsWith('.js')){fs.readFileSync(p,'utf8').split('\n').forEach((line,n)=>{
      for(const m of line.matchAll(/['"`]([a-z][a-z0-9]*\.[A-Za-z0-9_.]+)['"`]/g)){
        const a=idx.get(m[1])||[]; if(a.length<2)a.push(path.relative(root||ROOT,p)+':'+(n+1)+': '+line.trim().slice(0,160)); idx.set(m[1],a);
      }})}}};
  walk(base);
  return idx;
}

const CATEGORIES=['unnatural','calque','unclear','wrong-meaning','inconsistent-term','not-ty-form','not-gender-neutral','wordy','typo-grammar'];
const SYSTEM=[
'You review the interface text of a strength-training and nutrition app. English is the source language; Ukrainian is its translation, kept beside it. You do NOT rewrite the files: you find the lines that have a problem and suggest a fix for each. A line that is fine produces no finding.',
'For EACH side (lang "en" and lang "uk") look for:',
'- unnatural: reads like no native speaker would say it;',
'- calque: (uk) translated word for word from English, or a Russianism / surzhyk; (en) translated word for word from Ukrainian;',
'- unclear: a reader would not know what it means or what happens on tap;',
'- wrong-meaning: says something other than what the code does with it (see the usage lines), or the two languages say different things;',
'- inconsistent-term: a term differs from the one the app uses elsewhere (glossary below) or within the group;',
'- not-ty-form: (uk) addresses the reader as ви instead of ти;',
'- not-gender-neutral: (uk) a form that assumes the reader is a man or a woman (past tense ти обрав, сам, готовий about the reader). Fix with present/future, a noun, the object as subject, or an impersonal form ("що обереш", "твій вибір");',
'- wordy: (mostly en) longer than it needs to be; Apple and Hevy write short;',
'- typo-grammar: spelling, agreement, case, punctuation, apostrophe (Ukrainian uses ʼ), dash.',
'Rules for suggestions: keep every {placeholder} exactly as it is; for a plural value give the suggestion as a JSON object with exactly the same forms (one/few/many/other); keep terms the app explains with an (i) (RIR, RPE, MEV, MAV, MRV, HRV, 1ПМ); English stays the source of meaning — a Ukrainian fix must say what the English says. Do not report taste: only what a careful native editor would change.',
'Severity: 3 = wrong meaning, broken grammar, wrong form of address or gender; 2 = clearly unnatural, a calque, or an inconsistent term; 1 = small polish.',
'Glossary the app uses (en — uk): set — сет; rep — повтор; workout — тренування; deload (a planned light week) — розвантаження; check-in (weekly review) — чек-ін; trend (average of recent days) — тренд; RIR (reps in reserve) — RIR (повтори в запасі); 1RM (one-rep max) — 1ПМ; MEV — MEV (мінімум для росту); MRV — MRV (максимум, з яким відновишся); hard cut — жорстка сушка.',
'Answer with the JSON object only.'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['findings'],properties:{findings:{type:'array',items:{
  type:'object',additionalProperties:false,required:['key','lang','category','severity','problem','suggestion'],
  properties:{key:{type:'string'},lang:{type:'string',enum:['en','uk']},category:{type:'string',enum:CATEGORIES},
    severity:{type:'integer',enum:[1,2,3]},problem:{type:'string'},suggestion:{type:'string'}}}}}};

const show=v=>typeof v==='string'?v:JSON.stringify(v);
const holes=v=>[...new Set((show(v).match(/\{[A-Za-z0-9_]+\}/g)||[]))].sort().join(',');

const job={
  id:'strings', model:'claude-sonnet-5-5', effort:'medium', maxTokens:16000,
  order:'strings files in name order, keys in file order, 40 keys of one file per request, the launch-screen tips last; pilot = the first 10 keys of train.js in one request',
  /* Items are the requests: groups of keys. */
  items(root){
    const all=loadStrings(root).concat(loadTips(root)), use=usageIndex(root);
    all.forEach(k=>{k.uses=use.get(k.key)||[]});
    this._keys=all;
    const groups=[], byFile=new Map();
    all.forEach(k=>{const a=byFile.get(k.file)||[];a.push(k);byFile.set(k.file,a)});
    for(const [f,ks] of byFile)for(let i=0;i<ks.length;i+=GROUP)groups.push({id:'str-'+f.replace(/\.(js|md)$/,'')+'-'+String(i/GROUP+1).padStart(2,'0'),file:f,keys:ks.slice(i,i+GROUP)});
    return groups;
  },
  /* The pilot is one request of the 10 keys, not 10 requests. */
  pilot(groups){
    const keys=[].concat(...groups.filter(g=>g.file===PILOT_FILE).map(g=>g.keys)).slice(0,L.PILOT_N);
    return [{id:'str-pilot-train',file:PILOT_FILE,keys}];
  },
  keyCount:groups=>groups.reduce((s,g)=>s+g.keys.length,0),
  buildRequest(g){
    const body=g.keys.map(k=>({key:k.key,en:k.en,uk:k.uk,used:k.uses}));
    const user='Strings file: '+g.file+' ('+g.keys.length+' keys). Each entry: key, en, uk, and up to two lines of code that use it.\n\n'+JSON.stringify(body,null,1);
    return {custom_id:L.safeId(g.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:user}],output_config:{effort:this.effort,format:{type:'json_schema',schema:SCHEMA}}}};
  },
  validate(d){ return d&&Array.isArray(d.findings)?'':'findings missing' },
  report(groups,res){
    const byCid=new Map(groups.map(g=>[this.buildRequest(g).custom_id,g]));
    const rows=[];
    for(const r of res.ok){
      const g=byCid.get(r.id); if(!g)continue;
      const keys=new Map(g.keys.map(k=>[k.key,k]));
      for(const f of r.data.findings){
        const k=keys.get(f.key);
        if(!k){rows.push(Object.assign({},f,{en:'',uk:'',note:'key not in this group'}));continue}
        const cur=k[f.lang];
        /* the placeholders of the suggestion against the current text */
        const note=holes(cur)!==holes(f.suggestion)?'placeholders differ: {'+holes(cur)+'} → {'+holes(f.suggestion)+'}':'';
        rows.push(Object.assign({},f,{file:k.file,en:show(k.en),uk:show(k.uk),current:show(cur),note}));
      }
    }
    rows.sort((a,b)=>b.severity-a.severity||a.key.localeCompare(b.key)||a.lang.localeCompare(b.lang));
    const n=groups.reduce((s,g)=>s+g.keys.length,0);
    const md=['## Strings review (English and Ukrainian)','',
      n+' keys in '+groups.length+' request(s); '+res.ok.length+' answered, '+res.failed.length+' failed; '+rows.length+' findings, worst first. Nothing is changed: each fix waits for Ivan.','',
      '| Sev | Key | Lang | Category | English | Current | Problem | Suggested fix | Note |','|---|---|---|---|---|---|---|---|---|',
      ...rows.map(r=>'| '+r.severity+' | `'+r.key+'` | '+r.lang+' | '+r.category+' | '+L.cell(r.en)+' | '+L.cell(r.current)+' | '+L.cell(r.problem)+' | '+L.cell(r.suggestion)+' | '+L.cell(r.note)+' |')];
    return {markdown:md.join('\n'),proposals:rows};
  }
};
job.loadStrings=loadStrings; job.loadTips=loadTips; job.CATEGORIES=CATEGORIES;
module.exports=job;
