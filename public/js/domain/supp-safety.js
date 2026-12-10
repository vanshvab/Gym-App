/* OVERHUMAN — what is known about a substance a person adds of their own,
   and what to watch for. Ivan, 7 Dec: "If people do it, let them do it right,
   so they do not harm themselves."

   Harm reduction, inside a line that does not move:
     - the app NEVER suggests, fills in or checks a dose, a step-up schedule or
       how often to inject for a prescription medicine, a peptide or an
       unapproved compound. The person enters what their doctor prescribed; the
       app reminds and records. There is no dose anywhere in this file.
     - what is shown is FACT from a named source — the drug's label, a
       regulator, the trial register — the same for everyone, with "talk to
       your doctor" as the only action. No score, no "safe for you".
     - the AI lookup (worker/supp-lookup.js) only says what a name is. Every
       safety text below is written here, not by a model, and a known name's
       status here wins over whatever the model said.

   SUPP_SAFETY_STACK: whether the stack check (two of one class, a class that
   lowers blood sugar beside another) runs. It is personalised decision
   support, the part docs/legal-questions.md (L1) asks counsel about; turning
   it off leaves the class facts and the red flags.

   Status as of the date below. A regulator's decision changes it; the source
   link is there so the person can check today's status.

   Layer rule: files under domain/ and core/ never touch the DOM.          */
const SUPP_SAFETY_STACK=true;
const SUPP_SAFETY_ASOF='2026-12-07';
const SUPP_STATUS=['supplement','otc','rx','investigational','unapproved','unknown'];
/* What may be prefilled from a lookup. A supplement: its form and that it is
   taken daily. Anything a doctor prescribes, or nobody has approved: its form
   only — when and how much is the prescription's, not ours. */
const suppPrefillOk=st=>st==='supplement'||st==='otc';

/* Sources, each a page that exists: a search on the label database or the
   trial register for the name, or a page checked on the date above. */
const SUPP_SRC={
  dailymed:n=>({k:'dailymed',u:'https://dailymed.nlm.nih.gov/dailymed/search.cfm?query='+encodeURIComponent(n)}),
  trials:n=>({k:'trials',u:'https://clinicaltrials.gov/search?term='+encodeURIComponent(n)}),
  fda:n=>({k:'fda',u:'https://www.fda.gov/search?s='+encodeURIComponent(n)}),
  lillyReta:()=>({k:'lillyReta',u:'https://lilly.com/news/stories/what-to-know-about-retatrutide'}),
  drugsReta:()=>({k:'drugsReta',u:'https://www.drugs.com/history/retatrutide'}),
};

/* Known names → class and status. Lower case, the name as people write it:
   the brand, the substance, the shorthand. */
const SUPP_KNOWN={  /* [class, status, usual form] */
  /* GLP-1 receptor agonists and the dual / triple agonists built on them */
  semaglutide:['glp1','rx','injection'], ozempic:['glp1','rx','injection'], wegovy:['glp1','rx','injection'], rybelsus:['glp1','rx','tablet'],
  liraglutide:['glp1','rx','injection'], saxenda:['glp1','rx','injection'], victoza:['glp1','rx','injection'],
  dulaglutide:['glp1','rx','injection'], trulicity:['glp1','rx','injection'],
  tirzepatide:['glp1','rx','injection'], mounjaro:['glp1','rx','injection'], zepbound:['glp1','rx','injection'],
  orforglipron:['glp1','rx','tablet'], foundayo:['glp1','rx','tablet'],
  retatrutide:['glp1','investigational','injection'], reta:['glp1','investigational','injection'],
  /* lower blood sugar on their own */
  insulin:['insulin','rx','injection'], lantus:['insulin','rx','injection'], novorapid:['insulin','rx','injection'], humalog:['insulin','rx','injection'], tresiba:['insulin','rx','injection'],
  glimepiride:['su','rx'], gliclazide:['su','rx'], glibenclamide:['su','rx'], glyburide:['su','rx'], glipizide:['su','rx'],
  /* sold "for research", not approved for people */
  ostarine:['sarm','unapproved'], enobosarm:['sarm','unapproved'], 'mk-2866':['sarm','unapproved'],
  ligandrol:['sarm','unapproved'], 'lgd-4033':['sarm','unapproved'], 'rad-140':['sarm','unapproved'], testolone:['sarm','unapproved'],
  'bpc-157':['peptide','unapproved','injection'], 'tb-500':['peptide','unapproved','injection'],
  'mk-677':['ghs','unapproved'], ibutamoren:['ghs','unapproved'], ipamorelin:['ghs','unapproved','injection'], 'cjc-1295':['ghs','unapproved','injection'],
};
/* The Ukrainian spellings people type, mapped to the same entries. */
const SUPP_KNOWN_UK={'семаглутид':'semaglutide','оземпік':'ozempic','вегові':'wegovy','ліраглутид':'liraglutide','тирзепатид':'tirzepatide',
  'мунджаро':'mounjaro','ретатрутид':'retatrutide','рета':'reta','інсулін':'insulin','остарин':'ostarine','лігандрол':'ligandrol'};
function suppKnown(name){
  const k=String(name||'').trim().toLowerCase().replace(/\s+/g,' ');
  const key=SUPP_KNOWN[k]?k:SUPP_KNOWN_UK[k]||k.split(/[\s(,]/)[0];
  const e=SUPP_KNOWN[key]||SUPP_KNOWN[SUPP_KNOWN_UK[key]]; if(!e)return null;
  return{key:SUPP_KNOWN[key]?key:SUPP_KNOWN_UK[key],cls:e[0],status:e[1],form:e[2]||(e[0]==='sarm'||e[0]==='su'||e[0]==='ghs'?'tablet':null)};
}

/* What each class is known for, from its labels. Red flags: go to a doctor
   now. Contraindications: facts to raise with the doctor before starting.
   Common: what most people notice and what usually settles. Codes are what
   the side-effect diary stores; the words are keys in data/strings/supp.js. */
const SUPP_CLASSES={
  glp1:{red:['abdpain','vomit','hypo','gall','neck','allergy'],contra:['mtc','pancr','preg','anaest'],common:['nausea','diarr','constip','appetite'],
    muscle:true,src:n=>[SUPP_SRC.dailymed(n),SUPP_SRC.trials(n)]},
  insulin:{red:['hypo'],contra:[],common:[],src:n=>[SUPP_SRC.dailymed(n)]},
  su:{red:['hypo'],contra:[],common:[],src:n=>[SUPP_SRC.dailymed(n)]},
  sarm:{red:['jaund','chest','allergy'],contra:[],common:[],grey:true,src:n=>[SUPP_SRC.fda(n)]},
  peptide:{red:['allergy'],contra:[],common:[],grey:true,src:n=>[SUPP_SRC.fda(n),SUPP_SRC.trials(n)]},
  ghs:{red:['hypo','allergy'],contra:[],common:[],grey:true,src:n=>[SUPP_SRC.fda(n),SUPP_SRC.trials(n)]},
};
/* Sources for one entry: the class's, and for retatrutide the two pages that
   state its status. */
function suppSources(name,info){
  const c=info&&SUPP_CLASSES[info.cls]; const out=c?c.src(name):[SUPP_SRC.dailymed(name),SUPP_SRC.trials(name)];
  const k=suppKnown(name);
  if(k&&(k.key==='retatrutide'||k.key==='reta'))out.unshift(SUPP_SRC.lillyReta(),SUPP_SRC.drugsReta());
  return out;
}
/* Grey market: anything not approved for people, and anything of a
   prescription class bought without one, is of unknown content and purity. */
const suppGrey=info=>!!info&&(info.status==='unapproved'||info.status==='investigational'||!!(SUPP_CLASSES[info.cls]||{}).grey);

/* ---------- the stack: two of a kind, and what lowers blood sugar ----------
   Facts about combinations stated on the labels, run over what the person
   has added. Each says what and "talk to your doctor"; none says stop. */
function suppStackNotes(){
  if(!SUPP_SAFETY_STACK)return[];
  const mine=suppCustom().filter(d=>d.info&&d.info.cls&&suppMine().some(x=>x.id===d.id));
  const by={};mine.forEach(d=>{(by[d.info.cls]=by[d.info.cls]||[]).push(d)});
  const out=[];
  if((by.glp1||[]).length>1)out.push({k:'dupGlp1',names:by.glp1.map(d=>d.n)});
  if((by.glp1||[]).length&&((by.insulin||[]).length||(by.su||[]).length))
    out.push({k:'hypoMix',names:by.glp1.concat(by.insulin||[],by.su||[]).map(d=>d.n)});
  if(((by.insulin||[]).length+(by.su||[]).length)>1&&!(by.glp1||[]).length)
    out.push({k:'hypoMix',names:(by.insulin||[]).concat(by.su||[]).map(d=>d.n)});
  return out;
}

/* ---------- the side-effect diary ----------
   ST.supps.fx[date][id][code] = true / false — a switch, not a list, so
   taking a tick off travels between devices (a list would be joined back).
   A red flag ticked is the cue for "this is a reason to see a doctor". */
function suppFx(id,d){const f=(ST.supps&&ST.supps.fx)||{};return(f[d||today()]||{})[id]||{}}
function suppFxSet(id,d,code,v){
  const s=suppEdit();s.fx=s.fx&&typeof s.fx==='object'?s.fx:{};
  const k=d||today();s.fx[k]=s.fx[k]||{};s.fx[k][id]=s.fx[k][id]||{};s.fx[k][id][code]=!!v;
  const cut=addDays(today(),-366);Object.keys(s.fx).forEach(x=>{if(x<cut)delete s.fx[x]});
}
function suppFxRed(id,d){
  const def=suppCustom().find(x=>x.id===id), c=def&&def.info&&SUPP_CLASSES[def.info.cls]; if(!c)return[];
  const f=suppFx(id,d);return c.red.filter(code=>f[code]===true);
}

/* ---------- losing weight fast on a GLP-1 class medicine ----------
   In the semaglutide trial's body-scan sub-study about two fifths of the
   weight lost was lean mass (Wilding et al., NEJM 2021, STEP 1, DXA). Losing
   more than 1 % of body weight a week on one of these, the app points at what
   it is good at: the protein target and two hard sessions per muscle a week.
   Silent without a pace (weightPace: 21 days, enough weigh-ins). */
const SUPP_FAST_PCT=1;
function suppFastLoss(){
  const on=suppCustom().some(d=>d.info&&(SUPP_CLASSES[d.info.cls]||{}).muscle&&suppMine().some(x=>x.id===d.id));
  if(!on||typeof weightPace!=='function')return null;
  const p=weightPace(); if(!p||!(p.pct<=-SUPP_FAST_PCT))return null;
  const tg=typeof dayTargets==='function'?dayTargets(today()):null;
  return{pct:Math.abs(p.pct),protein:tg&&tg.p?Math.round(tg.p):null};
}
