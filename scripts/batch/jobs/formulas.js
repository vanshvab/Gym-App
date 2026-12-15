/* Job "formulas": every formula against its source, and the same number
   computed two ways. Opus 5.5 (Ivan, 15 Dec 22:09).

   Items: one per quantity the app computes. For each, a script collects
   every definition in public/js (outside vendor and the strings) whose NAME
   says it computes that quantity — function, const arrow or const value —
   with its body, and the register rows of docs/science/sources.md that speak
   of it. Two definitions of one quantity in one item are exactly the parallel
   implementations to compare. Pilot: the first 10 quantities.            */
'use strict';
const fs=require('fs'),path=require('path');
const L=require('../lib.js');
const SRC=require('./sources.js');
const ROOT=path.join(__dirname,'..','..','..');

/* quantity → [name pattern, register words] */
const QUANTITIES=[
  ['calories: BMR and TDEE',/bmr|tdee|mifflin|^MSJ$|kcalTarget|calTarget|targetKcal|EST_ACTIVITY/i,/BMR|TDEE|Mifflin|MSJ|EST_ACTIVITY/i],
  ['energy balance and expenditure',/energy|expend|^EA$|^MET$|kcalPerKg|KCAL_PER_KG/i,/expenditure|energy|KCAL_PER_KG|\bEA\b|\bMET\b/i],
  ['macros: protein, fat, carbohydrate targets',/protein|^PROT|macro|^DIET$|^FFM/i,/protein|PROT|DIET|FFM/i],
  ['1RM estimate',/e1rm|epley|brzycki|onerm|EST_MAX_REPS|estmax|1rm/i,/1RM|Epley|Brzycki|EST_MAX_REPS|EPLEY/i],
  ['progression: next load and reps',/progress|nextload|overload|^LIFT|^ADD$|PLAIN_RIR|suggestw/i,/LIFT|progression|PLAIN_RIR/i],
  ['volume landmarks MEV / MAV / MRV',/mevfor|mrvfor|mavfor|landmark|volzone|^MUS$/i,/MEV|MAV|MRV|`MUS`/i],
  ['volume counting: sets per muscle',/volumeof|volfrac|fracweek|IND_SET|FRAC_MIN|FRAG_SETS|setsfor|musclesets|weeksets/i,/IND_SET|FRAC_MIN|FRAG_SETS/i],
  ['tonnage',/tonnage|volkg|totalkg|^volOf$|sessionKg|^tonn/i,/tonnage/i],
  ['stimulating reps',/^stim|STIM_REPS|effreps/i,/STIM_REPS|stimulat/i],
  ['body fat estimate',/bodyfat|navy|^BF_|bfpct|fatpct|photofat|^PF_/i,/BF_|PF_|body fat/i],
  ['weight trend',/trend|TREND_A|^ema/i,/TREND_A|trend/i],
  ['readiness, sleep and HRV',/ready|hrv|^NIGHT_|readiness/i,/READY|NIGHT_|HRV/i],
  ['deload',/deload|^DLS$/i,/DELOAD|DLS/i],
  ['water target',/^WATER_|watertarget|watergoal|waterneed|waterday/i,/WATER/i],
  ['RIR and RPE',/^rir|^rpe|DELOAD_RIR/i,/RIR|RPE/i],
];

/* Every definition in public/js whose name matches, with its body. */
function definitions(root,re){
  const base=path.join(root||ROOT,'public/js'), out=[];
  /* the logic and the screens that show a number; not vendor, not the strings, not data/ */
  const walk=d=>{for(const f of fs.readdirSync(d).sort()){const p=path.join(d,f),s=fs.statSync(p);
    if(s.isDirectory()){if(['vendor','strings','data'].indexOf(f)<0)walk(p)}
    else if(f.endsWith('.js')){
      const lines=fs.readFileSync(p,'utf8').split('\n');
      lines.forEach((line,i)=>{
        const m=line.match(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);
        const name=m&&(m[1]||m[2]); if(!name||!re.test(name))return;
        let depth=0,end=i;
        for(let j=i;j<Math.min(lines.length,i+60);j++){
          for(const ch of lines[j].replace(/(['"`])(?:\\.|(?!\1).)*\1/g,'')){if(ch==='{'||ch==='['||ch==='(')depth++;else if(ch==='}'||ch===']'||ch===')')depth--}
          end=j; if(depth<=0&&j>=i)break;
        }
        out.push({name,where:path.relative(root||ROOT,p)+':'+(i+1),code:lines.slice(i,end+1).map(l=>l.slice(0,220)).join('\n')});
      });
    }}};
  walk(base);
  return out;
}

const SYSTEM=[
'You audit the arithmetic of a strength-training and nutrition app (plain JavaScript). You get one quantity, every definition in the code whose name says it computes that quantity (file:line and body), and the rows of the science register that cite sources for it. Find:',
'1. formula-vs-source: a formula, factor or threshold that does not match the published formula or the source the register cites (say what the source gives and what the code does, with the numbers);',
'2. two-ways: the same quantity computed in two places in different ways, so two screens can show different values for the same thing (give both file:line and an example input where they differ);',
'3. bug: an arithmetic or unit error (kg/lb, per week/per day, percent/fraction, rounding that changes a decision).',
'Report only what the code shown supports; say "needs the full code" rather than guess. Never propose removing a feature, a number on screen or a visual (the owner’s rule: nothing goes): the fix makes the number right or the two ways one. End your answer with ONE ```json block: {"findings":[{"kind":"formula-vs-source|two-ways|bug","severity":1-3,"where":["file:line",…],"problem":"…","evidence":"source and numbers","fix":"…"}]} — an empty list when nothing is wrong.'
].join('\n');
const KINDS=['formula-vs-source','two-ways','bug'];

const job={
  id:'formulas', model:'claude-opus-5-5', effort:'medium', maxTokens:16000,
  order:'the quantities in the order of QUANTITIES in this file',
  items(root){
    const rows=SRC.loadRows(root);
    return QUANTITIES.map(([name,re,words],i)=>({id:'frm-'+String(i+1).padStart(2,'0'),name,
      defs:definitions(root,re),rows:rows.filter(r=>words.test(r.constants+' '+r.value+' '+r.decides)).map(r=>r.id+' | '+r.constants+' | '+r.value.slice(0,600)+' | '+r.source.slice(0,600))}));
  },
  buildRequest(q){
    const code=q.defs.map(d=>'// '+d.where+'\n'+d.code).join('\n\n').slice(0,90000);
    const user='Quantity: '+q.name+'\n\nRegister rows:\n'+(q.rows.join('\n')||'(none)')+'\n\nDefinitions ('+q.defs.length+'):\n\n'+(code||'(none found by name)');
    return {custom_id:L.safeId(q.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:user}],output_config:{effort:this.effort}}};
  },
  validate(d){
    if(!d||!Array.isArray(d.findings))return 'findings missing';
    if(d.findings.some(f=>KINDS.indexOf(f.kind)<0))return 'unknown kind';
    return '';
  },
  report(items,res){
    const byCid=new Map(items.map(q=>[this.buildRequest(q).custom_id,q]));
    const rows=[];
    for(const o of res.ok)for(const f of o.data.findings)rows.push(Object.assign({quantity:(byCid.get(o.id)||{}).name},f));
    rows.sort((a,b)=>(b.severity||0)-(a.severity||0));
    const md=['## Formulas: findings','',
      items.length+' quantities asked, '+res.ok.length+' answered, '+res.failed.length+' failed; '+rows.length+' findings, worst first. Nothing is changed: each waits for Ivan.','',
      '| Sev | Quantity | Kind | Where | Problem | Evidence | Fix |','|---|---|---|---|---|---|---|',
      ...rows.map(r=>'| '+r.severity+' | '+L.cell(r.quantity)+' | '+r.kind+' | '+L.cell((r.where||[]).join(', '))+' | '+L.cell(r.problem)+' | '+L.cell(r.evidence)+' | '+L.cell(r.fix)+' |'),'',
      '### Definitions each quantity was judged on','',
      ...items.map(q=>'- '+q.name+': '+(q.defs.map(d=>'`'+d.name+'` '+d.where).join(', ')||'none found by name'))];
    return {markdown:md.join('\n'),proposals:rows};
  }
};
job.definitions=definitions; job.QUANTITIES=QUANTITIES;
module.exports=job;
