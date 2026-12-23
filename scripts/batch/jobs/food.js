/* Job "food": the generic food database (public/js/data/foods.js, FOOD_ROWS,
   215 rows from USDA SR Legacy). Ivan, 15 Dec 22:09.

   By script, at $0 (prepare): energy against the macros, impossible values,
   and names that are the same once normalised. Only what needs judgement goes
   to Haiku: duplicates under different names (English or Ukrainian) and unit
   mix-ups (a "ml" or a portion whose grams cannot be right).

   Energy. Atwater's general factors: 4 kcal/g protein, 4 carbohydrate, 9 fat
   (7 alcohol; no row carries alcohol). USDA's carbohydrate is "by difference"
   and includes fibre (Matvaretabellen's, `mvt`, is without it), which yields about 2 kcal/g, and SR Legacy computes
   kcal with specific factors per food, so a gap is expected. A row is flagged
   when its kcal differs from 4·P + 4·(C − fibre) + 2·fibre + 9·F by more than
   max(10 %, 15 kcal): 10 % covers the spread between the specific and the
   general factors, 15 kcal keeps a low-energy vegetable from flagging on a
   rounding. The plain 4·P + 4·C + 9·F is shown beside it.

   Requests: one per food category (the model sees every row it could be a
   duplicate of within the category; cross-category pairs come from the
   script). Pilot: the first 10 rows in one request.                       */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const L=require('../lib.js');
const ROOT=path.join(__dirname,'..','..','..');

function loadFoods(root){
  const ctx={};vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root||ROOT,'public/js/data/foods.js'),'utf8')+';globalThis.__o={FOOD_ROWS};',ctx);
  return ctx.__o.FOOD_ROWS.map(r=>({id:r[0],cat:r[1],fdc:r[2],en:r[3],uk:r[4],per:{kcal:r[7][0],p:r[7][1],c:r[7][2],f:r[7][3]},nut:r[8]||{},units:r[9]||[],usda:r[11]||'',mvt:r[12]||''}));
}
const atwater=x=>4*x.per.p+4*x.per.c+9*x.per.f;
const atwaterFibre=x=>{const fb=x.nut.fiber||0;return 4*x.per.p+4*(x.mvt?x.per.c:Math.max(0,x.per.c-fb))+2*fb+9*x.per.f};
const TOL=k=>Math.max(0.1*k,15);
const norm=s=>String(s||'').toLowerCase().replace(/[ʼ'’]/g,'').replace(/[^a-zа-яіїєґ0-9]+/g,' ').split(' ').filter(Boolean).sort().join(' ');

/* The checks a script can make: each a finding with its numbers. */
function scriptChecks(rows){
  const energy=[],impossible=[],dupes=[];
  for(const x of rows){
    const e=atwaterFibre(x), d=x.per.kcal-e;
    if(Math.abs(d)>TOL(x.per.kcal))energy.push({id:x.id,en:x.en,kcal:x.per.kcal,atwater:+atwater(x).toFixed(0),atwaterFibre:+e.toFixed(0),gap:+d.toFixed(0)});
    const sum=x.per.p+x.per.c+x.per.f, why=[];
    if([x.per.kcal,x.per.p,x.per.c,x.per.f].some(v=>v<0))why.push('a negative value');
    if(sum>100)why.push('protein + carbs + fat = '+sum.toFixed(1)+' g in 100 g');
    if(x.per.kcal>900)why.push(x.per.kcal+' kcal per 100 g (pure fat is about 900)');
    if(!x.mvt&&(x.nut.fiber||0)>x.per.c+0.05)why.push('fibre '+x.nut.fiber+' g above carbohydrate '+x.per.c+' g');
    if((x.nut.sugars||0)>x.per.c+0.05)why.push('sugars '+x.nut.sugars+' g above carbohydrate '+x.per.c+' g');
    if((x.nut.sat||0)>x.per.f+0.05)why.push('saturated fat '+x.nut.sat+' g above fat '+x.per.f+' g');
    for(const u of x.units)if(!(u.g>0))why.push('unit "'+u.n+'" weighs '+u.g+' g');
    if(why.length)impossible.push({id:x.id,en:x.en,why});
  }
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
    const a=rows[i],b=rows[j];
    if(norm(a.en)===norm(b.en)||norm(a.uk)===norm(b.uk)||(a.fdc&&a.fdc===b.fdc))dupes.push({a:a.id,b:b.id,why:a.fdc&&a.fdc===b.fdc?'same USDA fdcId '+a.fdc:'same name once normalised'});
  }
  return {energy,impossible,dupes};
}

const SYSTEM=[
'You check rows of a food database used by a nutrition app (per 100 g values from USDA SR Legacy, an English and a Ukrainian name, and household units with their weight in grams). Look only for:',
'- duplicate: two rows that are the same food under different names (in either language), so a person would log the same thing twice;',
'- name-mismatch: the English and the Ukrainian name are not the same food (raw vs cooked, a different cut or fat %, a different plant);',
'- unit: a unit whose grams cannot be right for this food (a cup of a powder at a liquid’s weight, "ml" on a solid, a piece far too heavy or light), or a liquid with no ml.',
'Do not judge the nutrient values (a script does) and never propose removing a food, a feature or a visual (the owner’s rule: nothing goes). Report only what you are confident is wrong. Answer with the JSON object only.'
].join('\n');
const SCHEMA={type:'object',additionalProperties:false,required:['findings'],properties:{findings:{type:'array',items:{type:'object',additionalProperties:false,
  required:['id','kind','other_id','severity','problem','suggestion'],properties:{id:{type:'string'},kind:{type:'string',enum:['duplicate','name-mismatch','unit']},
  other_id:{type:'string'},severity:{type:'integer',enum:[1,2,3]},problem:{type:'string'},suggestion:{type:'string'}}}}}};

const job={
  id:'food', model:'claude-haiku-5-5', effort:'medium', maxTokens:8000,
  order:'one request per food category in FOOD_ROWS order; pilot = the first 10 rows in one request',
  items(root){
    const rows=loadFoods(root); this._rows=rows;
    const cats=[...new Set(rows.map(r=>r.cat))];
    return cats.map(c=>({id:'food-'+c,cat:c,rows:rows.filter(r=>r.cat===c)}));
  },
  pilot(groups){ const rows=[].concat(...groups.map(g=>g.rows)).slice(0,L.PILOT_N); return [{id:'food-pilot',cat:'pilot',rows}] },
  keyCount:g=>g.reduce((s,x)=>s+x.rows.length,0),
  prepare(groups){
    const rows=[].concat(...groups.map(g=>g.rows)), c=scriptChecks(rows);
    const md=['### By script (no model): energy against the macros ('+c.energy.length+' of '+rows.length+' rows)','',
      'Flagged when kcal differs from 4·P + 4·(C − fibre) + 2·fibre + 9·F by more than max(10 %, 15 kcal). USDA computes kcal with food-specific factors, so a gap here is a question to check against the fdcId, not a proven error.','',
      '| Row | kcal | 4P+4C+9F | with fibre at 2 | gap |','|---|---|---|---|---|',
      ...c.energy.map(e=>'| `'+e.id+'` '+L.cell(e.en)+' | '+e.kcal+' | '+e.atwater+' | '+e.atwaterFibre+' | '+(e.gap>0?'+':'')+e.gap+' |'),'',
      '### By script: impossible values ('+c.impossible.length+')','',...(c.impossible.length?c.impossible.map(x=>'- `'+x.id+'` '+L.cell(x.en)+': '+x.why.join('; ')):['none']),'',
      '### By script: same name or same USDA row ('+c.dupes.length+')','',...(c.dupes.length?c.dupes.map(d=>'- `'+d.a+'` ↔ `'+d.b+'`: '+d.why):['none'])];
    return {markdown:md.join('\n'),data:c};
  },
  buildRequest(g){
    const body=g.rows.map(r=>({id:r.id,en:r.en,uk:r.uk,usda:r.usda,per100g:r.per,units:r.units}));
    return {custom_id:L.safeId(g.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:'Category: '+g.cat+' ('+g.rows.length+' rows)\n\n'+JSON.stringify(body)}],
      output_config:{effort:this.effort,format:{type:'json_schema',schema:SCHEMA}}}};
  },
  validate(d){ return d&&Array.isArray(d.findings)?'':'findings missing' },
  report(groups,res){
    const rows=[].concat(...res.ok.map(o=>o.data.findings)).sort((a,b)=>b.severity-a.severity||a.id.localeCompare(b.id));
    const md=['## Food database: findings','',
      groups.reduce((s,g)=>s+g.rows.length,0)+' rows in '+groups.length+' request(s); '+res.ok.length+' answered, '+res.failed.length+' failed; '+rows.length+' findings, worst first. Nothing is changed or removed: each waits for Ivan.','',
      '| Sev | Row | Kind | Other row | Problem | Suggested fix |','|---|---|---|---|---|---|',
      ...rows.map(r=>'| '+r.severity+' | `'+r.id+'` | '+r.kind+' | '+(r.other_id?'`'+r.other_id+'`':'')+' | '+L.cell(r.problem)+' | '+L.cell(r.suggestion)+' |')];
    return {markdown:md.join('\n'),proposals:rows};
  }
};
job.loadFoods=loadFoods; job.scriptChecks=scriptChecks; job.atwaterFibre=atwaterFibre;
module.exports=job;
