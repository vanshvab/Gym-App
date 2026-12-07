/* OVERHUMAN — a nutrition label, as a model read it, checked before it is believed

   The photo of a packet's back goes to a model that sees pictures (worker
   route food/label: DeepSeek V4.1 Flash first, Claude Haiku second). It
   answers in a strict JSON shape (AI_LABEL_PROMPT in worker/index.js):
     {basis:'g'|'ml', per100:{kj,kcal,fat,sat,carbs,sugar,fiber,protein,salt},
      portion:{size,unit,values}|null, name, pack:{amount,unit}|null,
      confidence:{field:0..1}}
   This file turns that answer into what the food log stores, and decides
   whether to believe it. Nothing a model says is taken as it comes.

   THE CHECKS (labelCheck) — each failing one names the fields to look at:
     energy    kcal ≈ 4·protein + 4·carbs + 9·fat + 2·fibre, within 10 %
               (the EU's own factors; without the fibre term a high-fibre
               pasta or muesli "does not add up" though the label is right).
               Below 50 kcal the allowance is 5 kcal, not 10 % — on a juice of
               41 kcal one rounded gram is already 10 %.
     kj        kJ ≈ kcal × 4.184, within 6 % or 4 kJ.
     range     every gram figure 0–100, kcal 0–900, kJ 0–3800.
     sum       fat + carbs + protein + fibre + salt ≤ 100 g (+1 for rounding):
               a per-portion or per-package column read as per 100 g breaks it.
     of which  saturates ≤ fat, sugars ≤ carbs (+0.1 for rounding).
     sure      a value the model itself scored under 0.6.
     missing   kcal, protein, carbs or fat unknown.
   `ok` only when none fails. Otherwise the form opens with those fields
   marked and asks the person to compare them with the packet.

   ROW SHIFT (labelShift). On many Nordic labels every number is printed one
   line above or below its name — TINE Yoghurt Skogsbær, AXA 4 Korn and
   Änglamark Råris among Ivan's packets. Read naively, protein comes out as
   the salt figure. When the energy check fails, the gram figures are moved
   one row up and one row down along the order they are printed in, and a
   shift is taken only if with it every other check passes and the energy
   holds (or leaves room for the one macro it lost, which then stays unknown)
   while without it the energy does not. It is reported, never silent.

   Unknown stays unknown: a null from the model is stored as null, never 0.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
const LABEL_FIELDS=['kj','kcal','fat','sat','carbs','sugar','fiber','protein','salt'];
/* The order the gram rows are printed in on an EU declaration. */
const LABEL_ORDER=['fat','sat','carbs','sugar','fiber','protein','salt'];
const LABEL_SURE=0.6;

/* A model's number, or null: "4,4" and "4.4" both read; anything else null. */
function labelNum(v){
  if(v==null||v==='')return null;
  if(typeof v==='string')v=v.replace(',','.').replace(/[^\d.\-]/g,'');
  v=+v; return isFinite(v)&&v>=0?v:null;
}
/* The model's reply (text or object) → the normalised answer, or null when it
   is not the asked-for shape at all. Tolerates a ```json fence. */
function labelFromAI(reply){
  let o=reply;
  if(typeof o==='string'){
    /* The object itself, or the span from the first "{" to the last "}"
       when the model wrapped it in a sentence or a code fence. */
    const a=o.indexOf('{'), b=o.lastIndexOf('}');
    if(a<0||b<=a)return null;
    try{o=JSON.parse(o.slice(a,b+1))}catch(e){return null}
  }
  if(!o||typeof o!=='object'||!o.per100||typeof o.per100!=='object')return null;
  const per={}, conf={}, c=o.confidence&&typeof o.confidence==='object'?o.confidence:{};
  LABEL_FIELDS.forEach(function(k){
    per[k]=labelNum(o.per100[k]);
    const s=+c[k]; conf[k]=per[k]==null?0:(isFinite(s)?Math.max(0,Math.min(1,s)):1);
  });
  let portion=null;
  if(o.portion&&typeof o.portion==='object'&&labelNum(o.portion.size)>0){
    const vals={}; LABEL_FIELDS.forEach(function(k){vals[k]=labelNum((o.portion.values||{})[k])});
    portion={size:labelNum(o.portion.size),unit:o.portion.unit==='ml'?'ml':'g',values:vals};
  }
  let pack=null;
  if(o.pack&&typeof o.pack==='object'&&labelNum(o.pack.amount)>0)pack={amount:labelNum(o.pack.amount),unit:o.pack.unit==='ml'?'ml':'g'};
  const name=typeof o.name==='string'&&o.name.trim()?o.name.trim().slice(0,80):null;
  /* kcal not printed but kJ is: worked out, and said so (the value is only as
     good as the kJ it came from, so it keeps the kJ's confidence). */
  let derived=null;
  if(per.kcal==null&&per.kj!=null){per.kcal=Math.round(per.kj/4.184);conf.kcal=conf.kj;derived='kcal'}
  return {basis:o.basis==='ml'?'ml':'g',per:per,conf:conf,portion:portion,pack:pack,name:name,derived:derived};
}
/* What the energy should be by the EU factors, or null if a macro is unknown. */
function labelEnergy(per){
  if(per.protein==null||per.carbs==null||per.fat==null)return null;
  return 4*per.protein+4*per.carbs+9*per.fat+2*(per.fiber||0);
}
function labelEnergyOk(per){
  const e=labelEnergy(per);
  if(e==null||per.kcal==null)return null;
  return Math.abs(per.kcal-e)<=Math.max(per.kcal*0.10,5);
}
/* Every check, each with the fields it points at. */
function labelCheck(r){
  const per=r.per, out=[];
  const flag=function(code,fields){out.push({code:code,fields:fields})};
  ['kcal','protein','carbs','fat'].forEach(function(k){if(per[k]==null)flag('missing',[k])});
  LABEL_ORDER.forEach(function(k){if(per[k]!=null&&per[k]>100)flag('range',[k])});
  if(per.kcal!=null&&per.kcal>900)flag('range',['kcal']);
  if(per.kj!=null&&per.kj>3800)flag('range',['kj']);
  if(per.kj!=null&&per.kcal!=null&&r.derived!=='kcal'&&Math.abs(per.kj/4.184-per.kcal)>Math.max(per.kcal*0.06,1))flag('kj',['kj','kcal']);
  const grams=['fat','carbs','protein','fiber','salt'].reduce(function(a,k){return a+(per[k]||0)},0);
  if(grams>101)flag('sum',['fat','carbs','protein','fiber','salt'].filter(function(k){return per[k]}));
  if(per.sat!=null&&per.fat!=null&&per.sat>per.fat+0.1)flag('sat',['sat','fat']);
  if(per.sugar!=null&&per.carbs!=null&&per.sugar>per.carbs+0.1)flag('sugar',['sugar','carbs']);
  if(labelEnergyOk(per)===false)flag('energy',['kcal','protein','carbs','fat','fiber']);
  /* The portion column is the 100 g column times size/100. A per-portion
     column read as per 100 g adds up just as well by energy (King Oscar's
     "per boks 60 g": 86 kcal, 16 g protein), so this is the check that sees it. */
  const pt=r.portion;
  if(pt&&pt.values&&pt.values.kcal!=null&&per.kcal>0&&pt.size>0&&Math.abs(pt.size-100)>2){
    const want=pt.size/100, got=pt.values.kcal/per.kcal;
    if(Math.abs(got-want)>Math.max(want*0.08,0.02))flag('portion',['kcal','protein','carbs','fat']);
  }
  LABEL_FIELDS.forEach(function(k){if(per[k]!=null&&r.conf[k]<LABEL_SURE)flag('sure',[k])});
  const fields=[]; out.forEach(function(x){x.fields.forEach(function(k){if(fields.indexOf(k)<0)fields.push(k)})});
  return {ok:!out.length,problems:out,fields:fields};
}
/* The gram rows moved one row along the printed order: dir +1 gives each
   name the figure of the row above it (the figures sit one line lower than
   their names), −1 the row below. Two readings of "the rows": all seven, or
   only those this label prints — a label without fibre has one row fewer,
   and the shift runs along the rows that are there. Both are tried. */
function labelShifted(per,dir,rows){
  const vals=rows.map(function(k){return per[k]});
  const out=Object.assign({},per);
  rows.forEach(function(k,i){const j=i-dir;out[k]=j>=0&&j<vals.length?vals[j]:null});
  return out;
}
/* Does the energy hold — or, when exactly one of protein / carbs / fat came
   out unknown, is there room in the kcal for that one between 0 and 100 g?
   (On Änglamark Råris read naively the fat figure sits on the "Energi" line
   and is lost; the shift puts the other rows right and leaves fat unknown for
   the person to type, never guessed.) */
function labelEnergyFits(per){
  const ok=labelEnergyOk(per); if(ok!==null)return ok;
  if(per.kcal==null)return false;
  const miss=['protein','carbs','fat'].filter(function(k){return per[k]==null});
  if(miss.length!==1)return false;
  const known=4*(per.protein||0)+4*(per.carbs||0)+9*(per.fat||0)+2*(per.fiber||0);
  const left=per.kcal-known, g=left/(miss[0]==='fat'?9:4);
  return g>=-0.5&&g<=100&&left>=-Math.max(per.kcal*0.10,5);
}
function labelShift(r){
  if(labelEnergyOk(r.per)!==false)return null;
  /* A wrong energy alone is not a sign of moved rows: one misread figure
     does that too, and "repairing" it by shifting turned King Oscar's
     misread protein into protein 0 and salt 16.2 g. Moved rows also put a
     sub-row's figure above its parent's ("of which saturates" larger than
     fat, sugars larger than carbohydrate) or make more than 100 g of 100 g —
     both naive Änglamark and Skogsbær readings show it. Without that sign
     the reading is left as read, flagged. */
  const sign=labelCheck(r).problems.some(function(p){return p.code==='sat'||p.code==='sugar'||p.code==='sum'});
  if(!sign)return null;
  const printed=LABEL_ORDER.filter(function(k){return r.per[k]!=null});
  for(const rows of [LABEL_ORDER,printed])for(const dir of [1,-1]){
    const per=labelShifted(r.per,dir,rows), conf=labelShifted(r.conf,dir,rows);
    rows.forEach(function(k){if(per[k]==null)conf[k]=0});            // a figure moves with how sure the model was of it
    const t=Object.assign({},r,{per:per,conf:conf});
    if(!labelEnergyFits(per))continue;
    const rest=labelCheck(t).problems.filter(function(p){return p.code!=='sure'&&p.code!=='missing'});
    if(!rest.length)return {per:per,conf:conf,dir:dir};
  }
  return null;
}
/* The whole decision: the answer, checked, row shift tried. Returns
   {ok, per, problems, fields, shifted, basis, portion, pack, name} or null
   when the reply was not usable at all. */
function labelRead(reply){
  const r=labelFromAI(reply); if(!r)return null;
  let shifted=null;
  const s=labelShift(r);
  if(s){r.per=s.per;r.conf=s.conf;shifted=s.dir}
  const c=labelCheck(r);
  return Object.assign(r,{ok:c.ok,problems:c.problems,fields:c.fields,shifted:shifted});
}
/* A checked read → the food the log stores: per (kcal, p, c, f — unknown
   stays null), nut (fibre, sugars, saturates, sodium from salt), and units
   for the label's own portion and the package. Per 100 ml is kept as it is,
   with the millilitre as the unit (1 ml carries 1 "g" of the per-100 basis),
   so 200 ml of juice counts twice the label's figures. */
function labelFood(r){
  const p=r.per, nut={};
  if(p.fiber!=null)nut.fiber=p.fiber;
  if(p.sugar!=null)nut.sugars=p.sugar;
  if(p.sat!=null)nut.sat=p.sat;
  if(p.salt!=null)nut.sodium=Math.round(p.salt/2.5*1000);
  const units=[];
  if(r.basis==='ml')units.push({n:'мл',g:1});
  if(r.portion&&r.portion.size>0)units.push({n:'порція',g:r.portion.size});
  if(r.pack&&r.pack.amount>0)units.push({n:'упаковка',g:r.pack.amount});
  const food={name:r.name||'',src:'label',per:{kcal:p.kcal,p:p.protein,c:p.carbs,f:p.fat},nut:nut,units:units};
  if(r.basis==='ml')food.liquid=true;
  return food;
}
