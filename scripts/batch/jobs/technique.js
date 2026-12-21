/* Job "technique": the technique text of each movement, in both languages.

   Ivan, 21 Dec: «Ти має бути переконаний, що в правах, в тренажерах там все
   правильно» — among what he named, whether the texts match. What a card shows
   is exDetail(id, 'en' | 'uk') (domain/exercise-detail.js, with the keyed
   movements of domain/exercise-text.js put in at load): a description, the
   movement's own set-up line(s), then the steps, the mistakes and the safety
   note. Most steps are SHARED by a family (EXF: one set for every row, every
   press); the audit of 11 Dec found what that does — a dumbbell squat told to
   take a bar off the rack. So the model is told the family and who shares it.

   Per movement, Sonnet 5.5 checks:
     languages-differ     the English and the Ukrainian say different things;
     other-movement       the text describes another movement or variant;
     wrong-cue            a cue that is wrong for this movement;
     unsafe-cue           a cue that can hurt, or a missing safety note where
                          the lift can hurt;
     equipment-mismatch / setup-mismatch
                          kit or set-up that contradicts the catalogue entry
                          (equipment, one side, the muscles it trains);
     ukrainian-quality    Russian forms, not ти-form, gendered, calques;
     other.
   A movement that is fine gives no finding. Items: every movement in CAT that
   has a card text, catalogue order, folds applied. Pilot: the fixed set
   PILOT_IDS. Nothing changes in the app: Ivan decides each finding. */
'use strict';
const L=require('../lib.js');
const C=require('./catalogue.js');

const FIELDS=['desc','setup','steps','mistakes','safety','name'];
const KINDS=['languages-differ','other-movement','wrong-cue','unsafe-cue','equipment-mismatch','setup-mismatch','ukrainian-quality','other'];
const SYSTEM=[
'You review the technique text of one exercise in a strength-training app. A lifter reads it on the exercise card as fact, in English or in Ukrainian; English is the source and Ukrainian its translation.',
'The card has: a description (desc), the movement\'s own set-up line(s) (setup), the steps (steps), the mistakes that matter (mistakes) and a safety note (safety). The steps, mistakes and safety note are often SHARED by a family of similar movements (every row, every press); you are told the family and some of the movements that share it. Shared text must still be right for THIS movement: a dumbbell squat must not be told to take a bar off the rack, a kneeling assisted pull-up must not be told to hang from a bar.',
'Check, against the catalogue entry you are given (name, equipment, one side or both, target and assisting muscles):',
'- languages-differ: the English and the Ukrainian of a field do not say the same thing (a step missing, a different grip, a different number);',
'- other-movement: a field describes another movement or variant;',
'- wrong-cue: a cue that is biomechanically wrong for this movement (joint angles, range of motion, bar path, breathing, tempo);',
'- unsafe-cue: a cue that can hurt someone, or a lift that can hurt with no safety note at all;',
'- equipment-mismatch / setup-mismatch: kit, stance, bench or set-up that contradicts the entry;',
'- ukrainian-quality: the Ukrainian has Russian words or forms, is not in the informal "ти" form, is gendered where it need not be, or is a clumsy calque;',
'- name: the English and the Ukrainian name do not name the same movement (field "name");',
'- other: anything else a careful coach would correct.',
'A field that is fine gives no finding; an exercise that is fine gives an empty list. Do not rewrite for style; report only what is wrong. Suggest the corrected text in both languages (English first; Ukrainian literary, ти-form, gender-neutral, no Russian), for the one field and item you flag. Never propose removing an exercise, a feature or a visual (the owner\'s rule: nothing goes): only better words, or an added safety note.',
'Answer with the JSON object only: "findings" is a list; each has "field", "item" (the 1-based number of the step or mistake, 0 for a single-text field), "kind", "severity" (3 = can hurt or teaches another movement, 2 = wrong or the two languages disagree, 1 = minor), "problem" (one line), "suggestion_en" and "suggestion_uk".'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['findings'],properties:{findings:{type:'array',items:{type:'object',additionalProperties:false,
  required:['field','item','kind','severity','problem','suggestion_en','suggestion_uk'],properties:{
    field:{type:'string',enum:FIELDS},item:{type:'integer'},kind:{type:'string',enum:KINDS},severity:{type:'integer',enum:[1,2,3]},
    problem:{type:'string'},suggestion_en:{type:'string'},suggestion_uk:{type:'string'}}}}}};

/* The pilot: the squat and its dumbbell form (a family shared across kit),
   an assisted pull-up, a hinge, a dip, a one-arm row, a raise, the Pendlay
   row (a variant the video audit caught), a keyed movement of its own, and a
   cardio block. */
const PILOT_IDS=['s_back_squat','s_dumbbell_squat','s_assisted_pull_up','s_romanian_deadlift','s_dip','s_single_arm_dumbbell_row',
  's_lateral_raise','s_pendlay_row','s_dumbbell_lunge','s_treadmill'];

const side=d=>d?{desc:d.desc||'',setup:d.setup||[],steps:d.steps||[],mistakes:d.mistakes||[],safety:d.safety||''}:null;
const job={
  id:'technique', model:'claude-sonnet-5-5', effort:'medium', maxTokens:8000,
  order:'catalogue order (public/js/domain/catalog.js CAT, folds applied), every movement with a card text; the pilot is the fixed set PILOT_IDS',
  pilot(items){
    const by=new Map(items.map(it=>[it.id,it]));
    return PILOT_IDS.map(id=>{const it=by.get(id);if(!it)throw new Error('technique pilot: '+id+' has no card text');return it});
  },
  items(root){
    const o=C.loadCatalogue(root), fam={};
    o.CAT.forEach(e=>{const x=o.EXD[e.id];if(x)(fam[x[0]]=fam[x[0]]||[]).push(e.name)});
    return o.CAT.filter(e=>o.exDetail(e.id,'en')).map(e=>{
      const f=o.EXD[e.id][0], shared=String(f).startsWith('own.')||f==='none'||!o.EXF[f]?[]:fam[f].filter(n=>n!==e.name);
      return {id:e.id,name:e.name,uk:o.EXN[e.id]?o.EXN[e.id][0]:'',eq:e.eq,t:e.t,pri:e.pri.slice(),sec:e.sec.slice(),
        side:e.side||(C.ONE_SIDE_NAME.test(e.id+' '+e.name)?'by name':''),family:f,shared,
        en:side(o.exDetail(e.id,'en')),ukText:side(o.exDetail(e.id,'uk'))};
    });
  },
  buildRequest(it){
    const user='Exercise: '+it.name+' (id '+it.id+')\nUkrainian name: '+(it.uk||'(none)')+'\nEquipment: '+it.eq+'; type: '+it.t+
      '\nOne side at a time: '+(it.side?'yes ('+it.side+')':'no')+
      '\nTarget: '+(it.pri.join(', ')||'none')+'; assisting: '+(it.sec.join(', ')||'none')+
      '\nSteps, mistakes and safety: '+(it.shared.length?'shared by the family "'+it.family+'" with '+it.shared.length+' other movement(s), e.g. '+it.shared.slice(0,8).join('; '):'this movement\'s own')+
      '\n\nEnglish card:\n'+JSON.stringify(it.en,null,1)+'\n\nUkrainian card:\n'+JSON.stringify(it.ukText,null,1);
    return {custom_id:L.safeId('tec-'+it.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:user}],output_config:{effort:this.effort,format:{type:'json_schema',schema:SCHEMA}}}};
  },
  validate(d){ return d&&Array.isArray(d.findings)?'':'findings missing' },
  prepare(sel){
    /* $0: a field one language has and the other has not, by count. */
    const rows=[];
    for(const it of sel){const a=it.en,b=it.ukText,f=[];
      for(const k of ['setup','steps','mistakes'])if(a[k].length!==b[k].length)f.push(k+' '+a[k].length+' en / '+b[k].length+' uk');
      if(!!a.safety!==!!b.safety)f.push('safety note in one language only');
      if(!a.desc||!b.desc)f.push('no description in '+(!a.desc?'English':'Ukrainian'));
      if(f.length)rows.push('- `'+it.id+'` '+L.cell(it.name)+': '+f.join('; '))}
    return {markdown:['### By script (no model): fields that differ in count between the languages ('+rows.length+' of '+sel.length+')','',...rows,rows.length?'':'none'].join('\n')};
  },
  report(items,res){
    const byCid=new Map(items.map(it=>[this.buildRequest(it).custom_id,it]));
    const rows=[];
    for(const r of res.ok){const it=byCid.get(r.id);if(!it)continue;for(const f of r.data.findings)rows.push(Object.assign({id:it.id,name:it.name},f))}
    rows.sort((a,b)=>b.severity-a.severity||a.id.localeCompare(b.id)||a.field.localeCompare(b.field)||a.item-b.item);
    const clean=res.ok.filter(r=>!r.data.findings.length).map(r=>byCid.get(r.id)).filter(Boolean);
    const md=['## Technique texts: findings','',
      items.length+' exercises asked, '+res.ok.length+' answered, '+res.failed.length+' failed; '+rows.length+' findings on '+new Set(rows.map(r=>r.id)).size+' exercises, worst first; '+clean.length+' with none.','',
      'Nothing changes in the app: each row waits for Ivan.','',
      '| Sev | Exercise | id | Field | Kind | Problem | Suggested (en) | Suggested (uk) |','|---|---|---|---|---|---|---|---|',
      ...rows.map(r=>'| '+r.severity+' | '+L.cell(r.name)+' | `'+r.id+'` | '+r.field+(r.item?' '+r.item:'')+' | '+r.kind+' | '+L.cell(r.problem)+' | '+L.cell(r.suggestion_en)+' | '+L.cell(r.suggestion_uk)+' |')];
    return {markdown:md.join('\n'),proposals:rows};
  }
};
job.PILOT_IDS=PILOT_IDS; job.SYSTEM=SYSTEM;
module.exports=job;
