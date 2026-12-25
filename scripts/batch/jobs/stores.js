/* Job "stores": App Store / Google Play readiness and GDPR special-category
   health data. Ivan, 15 Dec 22:09. Sonnet judges each checklist item on the
   evidence a script collects; one Opus request then gives the final
   judgement over all of Sonnet's answers (a second batch, run after the
   first ends).

   Evidence per item, at $0: the text of public/privacy.html and
   public/terms.html, and every line of the code (worker/, public/js outside
   vendor, schema.sql, wrangler.toml) that matches the item's words, each
   with file:line, so a verdict can point at its line. What the item cannot
   see — the live Cloudflare account, backups kept outside the code, the
   store listings — it must answer "unknown", never "pass".
   Items: the checklist below, in its order. Pilot: the first 10, then the
   Opus judgement over those 10.                                          */
'use strict';
const fs=require('fs'),path=require('path');
const L=require('../lib.js');
const ROOT=path.join(__dirname,'..','..','..');

const CHECKS=[
  ['weight','Weight and body measurements: what is collected, where it is kept (device, server), and whether the privacy text and consent say so.',/weigh|bodyweight|\bbw[A-Z_]|measure|waist|tape/i],
  ['photos','Body photos: where they are stored (device, R2, D1), who can see them, whether the privacy text and consent cover them and their deletion.',/photo|bucket|\bR2\b|image\//i],
  ['cycle','Menstrual cycle data: collected, stored, synced; covered by the privacy text and an explicit consent (GDPR art. 9 health data).',/cycle|period|menstr|ovulat|luteal/i],
  ['garmin','Garmin data: what is imported (activities, HRV, sleep, heart rate), the OAuth scope, storage, disconnect and deletion; covered by the privacy text.',/garmin/i],
  ['health','Other health data (HRV, sleep, heart rate, injuries, illness, supplements): collected and stored; covered by the privacy text and explicit consent.',/\bhrv\b|sleep|heart|injur|illness|\bsick|supplement/i],
  ['ai-chat','The AI coach and chat: what is sent to the model provider (Anthropic), whether the privacy text names it as a processor and says what is sent, and retention.',/anthropic|claude|ai-coach|aiCall|chat|body-ai|import-ai/i],
  ['social','Friends, crew, invites and the feed: what other people can see of a person, the defaults, and whether the privacy text says so.',/friend|crew|invite|feed|follow|share/i],
  ['erase-routes','Account deletion: an in-app path (App Store 5.1.1(v), Google Play account deletion) that deletes the account, not only signs out; the worker routes that do it.',/erase|deleteAccount|account\/delete|screen-erase/i],
  ['erase-tables','Deletion covers every table that holds personal data: compare the CREATE TABLE list of schema.sql with the ERASE list in worker/account.js.',/CREATE TABLE|ERASE|NOT_PERSONAL/],
  ['erase-files','Deletion of files and copies: R2 objects (photos, avatars), KV, caches and backups; anything kept after deletion and for how long.',/bucket|\bR2\b|\bKV\b|backup|\.put\(|\.delete\(|avatar/i],
  ['export','Data export (GDPR art. 15 / 20): can a person get all of their data in a usable format, from the app.',/export|download|portab|\.csv|\.json/i],
  ['consent','Explicit consent for special-category health data (GDPR art. 9(2)(a)): separate, specific, recorded with time and version, withdrawable as easily as given.',/consent|explicit|withdraw/i],
  ['retention','Retention: how long each kind of data is kept, on the server and in logs; whether the privacy text states it.',/retention|retain|ttl|expire|keep for|days/i],
  ['processors','Processors and transfers: every third party that receives personal data (Cloudflare, Anthropic, Garmin, mail sender, others found in the code) is named in the privacy text, with transfers outside the EEA.',/cloudflare|anthropic|garmin|resend|mailchannels|sendgrid|google|apple|fetch\(['"`]https/i],
  ['medical','Medical claims: texts that promise to diagnose, treat, cure or prevent a condition, or give dosing or medical advice that the stores (App Store 1.4.1, Google Play health policy) reject without a disclaimer.',/diagnos|treat|cure|prevent|disease|medical|doctor|clinic|therap|symptom|pregnan|fertil|contracept|dose|dosage/i],
  ['age','Age: the minimum age and how it is enforced (age gate), and the consent of minors (GDPR art. 8, store age ratings).',/\bage\b|birth|minor|AGE_MIN|AGE_ADULT|under ?1[36]/i],
  ['tracking','Tracking and ads: no analytics or advertising SDK, no health data used for ads or sold (App Store 5.1.2, Google Play health data policy); App Privacy and Data safety answers derivable from the code.',/analytics|gtag|tracking|advert|\bads\b|pixel|sentry|mixpanel|amplitude/i],
];

const strip=h=>String(h).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
function files(root){
  const r=root||ROOT, out=[];
  const walk=d=>{for(const f of fs.readdirSync(d).sort()){const p=path.join(d,f),s=fs.statSync(p);
    if(s.isDirectory()){if(f!=='vendor'&&f!=='node_modules')walk(p)}else if(/\.(js|sql|toml)$/.test(f))out.push(p)}};
  walk(path.join(r,'worker')); walk(path.join(r,'public/js'));
  out.push(path.join(r,'schema.sql'),path.join(r,'wrangler.toml'));
  return out.filter(p=>fs.existsSync(p));
}
function evidence(root,re,cap){
  const out=[];
  for(const p of files(root)){
    const rel=path.relative(root||ROOT,p);
    fs.readFileSync(p,'utf8').split('\n').forEach((l,i)=>{if(re.test(l)&&l.length<2000)out.push(rel+':'+(i+1)+': '+l.trim().slice(0,200))});
  }
  /* the server first: it decides what is kept */
  out.sort((a,b)=>(/^worker|^schema/.test(b)?1:0)-(/^worker|^schema/.test(a)?1:0));
  return out.slice(0,cap||350);
}

const SYSTEM=[
'You review a fitness app (a PWA with a Cloudflare Worker and D1 database) for App Store / Google Play readiness and GDPR, special-category health data included. You get one checklist item, the text of the privacy policy and the terms, and every code line that matches the item\'s words (file:line). Judge only from what you are shown:',
'- pass: the code and the texts both show the requirement is met (cite the lines);',
'- fail: the code or the texts show it is not met, or they contradict each other (cite the lines, say what is missing);',
'- unknown: the evidence cannot settle it (a server setting, a backup, the store listing) — say what would settle it.',
'Never propose removing a feature or a visual (the owner’s rule: nothing goes): a fix adds a text, a consent, a route or a setting. Answer with the JSON object only.'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['item','status','findings'],properties:{item:{type:'string'},
  status:{type:'string',enum:['pass','fail','unknown']},findings:{type:'array',items:{type:'object',additionalProperties:false,
  required:['what','where','why','fix','severity'],properties:{what:{type:'string'},where:{type:'array',items:{type:'string'}},why:{type:'string'},fix:{type:'string'},severity:{type:'integer',enum:[1,2,3]}}}}}};

const FINAL_SYSTEM=[
'You give the final judgement on App Store / Google Play readiness and GDPR special-category health data for a fitness app, from a first reviewer\'s answers per checklist item (each with its status, findings and file:line evidence). Check each answer for a status its own evidence does not support, merge findings that are the same problem, and rank what blocks a store submission first. Never propose removing a feature or a visual (nothing goes). Answer with the JSON object only.'
].join('\n');
const FINAL_SCHEMA={type:'object',additionalProperties:false,required:['checklist','blockers','summary'],properties:{
  checklist:{type:'array',items:{type:'object',additionalProperties:false,required:['item','status','evidence','fix'],properties:{item:{type:'string'},
    status:{type:'string',enum:['pass','fail','unknown']},evidence:{type:'string'},fix:{type:'string'}}}},
  blockers:{type:'array',items:{type:'string'}},summary:{type:'string'}}};

const job={
  id:'stores', model:'claude-sonnet-5-5', finalModel:'claude-opus-5-5', effort:'medium', maxTokens:12000,
  order:'the checklist in this file, in its order; then one Opus judgement over the answers',
  items(root){
    const r=root||ROOT, rd=f=>fs.existsSync(path.join(r,f))?strip(fs.readFileSync(path.join(r,f),'utf8')):'(missing)';
    const all=n=>['','uk/','no/'].map(d=>rd('public/'+d+n)).join('\n\n'), privacy=all('privacy.html'), terms=all('terms.html');   // one page per language
    return CHECKS.map(([id,question,re])=>({id,question,privacy,terms,lines:evidence(r,re)}));
  },
  buildRequest(it){
    const user='Checklist item "'+it.id+'": '+it.question+'\n\n=== Privacy policy (public/privacy.html, as text) ===\n'+it.privacy+
      '\n\n=== Terms (public/terms.html, as text) ===\n'+it.terms+'\n\n=== Code lines matching the item ('+it.lines.length+') ===\n'+it.lines.join('\n');
    return {custom_id:L.safeId('st-'+it.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:user}],output_config:{effort:this.effort,format:{type:'json_schema',schema:SCHEMA}}}};
  },
  validate(d){ return d&&d.status&&Array.isArray(d.findings||d.checklist)?'':'status/findings missing' },
  /* the second batch: one Opus request over the first batch's answers */
  stage2(items,res1){
    const answers=res1.ok.map(o=>o.data);
    return [{custom_id:'st-final',params:{model:this.finalModel,max_tokens:16000,system:FINAL_SYSTEM,
      messages:[{role:'user',content:answers.length+' checklist answers:\n\n'+JSON.stringify(answers,null,1)}],
      output_config:{effort:'medium',format:{type:'json_schema',schema:FINAL_SCHEMA}}}}];
  },
  /* its ceiling before the first batch runs: each answer counted at 4,000 tokens */
  stage2Ceiling(items){
    return [{custom_id:'st-final',params:{model:this.finalModel,max_tokens:16000,system:FINAL_SYSTEM,messages:[{role:'user',content:'x'.repeat(items.length*4000*3)}]}}];
  },
  validate2(d){ return d&&Array.isArray(d.checklist)?'':'checklist missing' },
  report(items,res,res2){
    const md=['## App Store / Google Play readiness and GDPR health data','',
      items.length+' checklist items asked, '+res.ok.length+' answered, '+res.failed.length+' failed. Nothing is changed: each fix waits for Ivan.',''];
    const fin=res2&&res2.ok[0]&&res2.ok[0].data;
    if(fin){
      md.push('### Final judgement (Opus)','',L.cell(fin.summary),'','Blockers, worst first:','',...(fin.blockers.length?fin.blockers.map(b=>'1. '+L.cell(b)):['none']),'',
        '| Item | Status | Evidence | Fix |','|---|---|---|---|',...fin.checklist.map(c=>'| '+c.item+' | '+c.status+' | '+L.cell(c.evidence)+' | '+L.cell(c.fix)+' |'),'');
    }else md.push('### Final judgement: not available (the Opus request did not answer)','');
    md.push('### Per item (Sonnet)','','| Item | Status | Sev | What | Where | Why it matters | Fix |','|---|---|---|---|---|---|---|');
    for(const o of res.ok)for(const f of (o.data.findings.length?o.data.findings:[{what:'',where:[],why:'',fix:'',severity:''}]))
      md.push('| '+o.data.item+' | '+o.data.status+' | '+f.severity+' | '+L.cell(f.what)+' | '+L.cell((f.where||[]).join(', '))+' | '+L.cell(f.why)+' | '+L.cell(f.fix)+' |');
    return {markdown:md.join('\n'),proposals:{items:res.ok.map(o=>o.data),final:fin||null}};
  }
};
job.CHECKS=CHECKS;
module.exports=job;
