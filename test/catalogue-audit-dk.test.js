/* OVERHUMAN — catalogue audit, range D–K (11 Dec 2026): what a lifter reads as fact is right, not only present

   What Ivan saw: Dead Hang showed a pull-up; a card's technique was a family
   template that named another lift; cardio rows showed "—". The audit looked at
   every movement whose English name starts with D to K. This holds what it fixed:

     - every movement of the range has its OWN technique (keys in
       data/strings/exd-dk.js, put on the card by domain/exercise-text.js), except the
       ones still listed as pending below — a list that may only get shorter;
     - no step, mistake or description is shared with another movement or copied from
       a family template; the English holds no Cyrillic, the Ukrainian is Ukrainian
       with no Latin letter hiding inside a word; steps and mistakes have the same
       count in both languages and a safety note is in both or neither;
     - every movement names a muscle, or is a timed or distance block that counts no
       sets (cardio, warm-up, mobility);
     - the photo map equals the manifest of photos looked at by eye
       (test/fixtures/photo-check-dk.json), so a photo cannot change without a new look.

   Each rule is a function, and the self-check at the end feeds each one a broken
   copy that must fail — a check that cannot fail tests nothing.

     node test/catalogue-audit-dk.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js');
const mem={};
const ctx={console,Math,Date,Object,Array,String,Number,JSON,RegExp,Intl,Error,parseInt,parseFloat,isNaN,isFinite,Set,Map,
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
/* The page's order: the strings first, then the catalogue, its names and texts, and the adapter that puts the keys on the cards. */
['core/dates.js','core/store.js','core/drafts.js','core/lang.js','data/strings/exd-dk.js',
 'domain/muscles.js','domain/catalog.js','domain/garmin-ex.js','domain/exercise-names.js','domain/exercise-search.js',
 'domain/exercise-detail.js','domain/exercise-text.js','domain/stations.js','data/ex-images.js']
  .forEach(f=>vm.runInContext(fs.readFileSync(path.join(JS,f),'utf8'),ctx,{filename:f}));
vm.runInContext('globalThis.A={CAT,EXD,EXF,EXN,EXIMG,GX_MAP,GX_CAT,exDetail,exTrack,trackVolume,stationNeed};',ctx);
const A=ctx.A;
const MANIFEST=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','photo-check-dk.json'),'utf8'));

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}
function none(list,what){if(list.length)throw new Error(list.length+' '+what+':\n  '+list.slice(0,25).join('\n  ')+(list.length>25?'\n  … and '+(list.length-25)+' more':''))}

const IN_RANGE=e=>/^[D-Kd-k]/.test(e.name);
const RANGE=A.CAT.filter(IN_RANGE);
const own=id=>A.EXD[id]&&A.EXD[id][0]==='own.'+id;

/* Still on the old family text, by name, and why. Shrinks as batches land; a
   movement that gets its own text must leave this list in the same commit. */
const PENDING=new Set([]);
/* Not written on purpose: the audit could not confirm what the movement is.
   Wrong is worse than missing (hierarchy rule 12). */
const UNVERIFIED={};

const CYR=/[Ѐ-ӿ]/;
/* A Latin letter inside a Cyrillic word: «бережe» with a Latin e reads fine and
   searches as nothing. */
const MIXED=/[Ѐ-ӿ][A-Za-z]|[A-Za-z][Ѐ-ӿ]/;

/* ---------- the rules, as functions ---------- */
function shapeFaults(id,r){
  const bad=[],en=r.en||{},uk=r.uk||{};
  if(!en.d||en.d.length<20)bad.push(id+': English description missing or too short');
  if(!uk.d||uk.d.length<20)bad.push(id+': Ukrainian description missing or too short');
  const n=(x)=>(x||[]).length;
  if(n(en.t)<2||n(en.t)>6||n(en.t)!==n(uk.t))bad.push(id+': steps '+n(en.t)+'/'+n(uk.t)+' (2–6, the same in both)');
  if(n(en.m)<2||n(en.m)>3||n(en.m)!==n(uk.m))bad.push(id+': mistakes '+n(en.m)+'/'+n(uk.m)+' (2–3, the same in both)');
  if(!!en.s!==!!uk.s)bad.push(id+': safety note in one language only');
  const enAll=[en.d].concat(en.t||[],en.m||[],en.s||[]), ukAll=[uk.d].concat(uk.t||[],uk.m||[],uk.s||[]);
  enAll.forEach(s=>{if(CYR.test(s||''))bad.push(id+' en has Cyrillic: '+s)});
  ukAll.forEach(s=>{if(!CYR.test(s||''))bad.push(id+' uk is not Ukrainian: '+s);if(MIXED.test(s||''))bad.push(id+' uk mixes scripts in a word: '+s)});
  return bad;
}
/* Every line, in either language, belongs to one movement only and is not a
   family template's line. */
function sharedLines(rows,families){
  const seen={},bad=[];
  const tpl=new Set();
  Object.keys(families).forEach(f=>{if(f.indexOf('own.')===0)return;['en','uk'].forEach(l=>{const x=families[f][l];if(x)(x.t||[]).concat(x.m||[]).forEach(s=>tpl.add(s))})});
  Object.keys(rows).forEach(id=>['en','uk'].forEach(l=>{
    const x=rows[id][l]; [x.d].concat(x.t||[],x.m||[]).forEach(s=>{
      if(tpl.has(s))bad.push(id+' '+l+' copies a family template: '+s.slice(0,70));
      if(seen[l+'|'+s]&&seen[l+'|'+s]!==id)bad.push(id+' '+l+' repeats '+seen[l+'|'+s]+': '+s.slice(0,70));
      seen[l+'|'+s]=id;
    });
  }));
  return bad;
}
function photoFaults(range,map,manifest){
  const bad=[];
  if(!/^\d{4}-\d{2}-\d{2}$/.test(manifest.checked||''))bad.push('the manifest carries no date of the check');
  if(!manifest.how)bad.push('the manifest does not say how the photos were checked');
  range.forEach(e=>{
    const m=manifest.items[e.id];
    if(!m){bad.push(e.name+': no verdict in the manifest');return}
    const have=map[e.id]||null;
    if(have!==m.photo)bad.push(e.name+': photo map says '+have+', the check says '+m.photo);
  });
  return bad;
}
function muscleFaults(range){
  return range.filter(e=>!(e.pri||[]).length&&A.trackVolume(A.exTrack(e))).map(e=>e.name+': names no muscle yet counts sets');
}
/* The texts as rows: own rows rebuilt from EXD/EXF. */
function ownRows(){
  const out={};
  RANGE.forEach(e=>{if(!own(e.id))return;const d=A.EXD[e.id],f=A.EXF[d[0]];
    out[e.id]={en:{d:d[1],t:f.en.t,m:f.en.m,s:f.en.s},uk:{d:d[2],t:f.uk.t,m:f.uk.m,s:f.uk.s}}});
  return out;
}

/* ---------- the range as it is ---------- */
t('the range is the catalogue read whole: '+RANGE.length+' movements from D to K',()=>{
  if(RANGE.length<166)throw new Error('only '+RANGE.length+' movements from D to K; the audit covered 166');
});
t('every movement of the range has its own technique, apart from those listed as pending or unverified',()=>{
  const missing=RANGE.filter(e=>!own(e.id)&&!PENDING.has(e.name)&&!UNVERIFIED[e.name]).map(e=>e.name);
  none(missing,'movement(s) still on a shared family text and not listed as pending');
  const stale=[...PENDING].filter(n=>RANGE.some(e=>e.name===n&&own(e.id))).concat(Object.keys(UNVERIFIED).filter(n=>RANGE.some(e=>e.name===n&&own(e.id))));
  none(stale,'name(s) listed as pending that already have their own text — take them off the list');
});
t('own technique has the right shape in both languages',()=>{
  const rows=ownRows(),bad=[];
  Object.keys(rows).forEach(id=>bad.push(...shapeFaults(id,rows[id])));
  none(bad,'fault(s)');
});
t('no line of technique is a family template or another movement\'s line',()=>none(sharedLines(ownRows(),A.EXF),'shared line(s)'));
t('exDetail() serves the own text, safety note included',()=>{
  const d=A.exDetail('s_dip','en'),u=A.exDetail('s_dip','uk');
  if(!d||!/parallel bars/.test(d.desc)||!d.safety||!u.safety)throw new Error('s_dip did not come back as its own card with a safety note');
  if(d.setup.length!==0)throw new Error('an own card has no setup line on top of its steps');
});
t('every movement names a muscle, or is a timed or distance block that counts no sets',()=>none(muscleFaults(RANGE),'movement(s)'));
t('the photo map is the photos looked at by eye on '+MANIFEST.checked+', no more and no less',()=>none(photoFaults(RANGE,A.EXIMG,MANIFEST),'photo(s) not matching the check'));
t('Dead Hang no longer shows a pull-up (Ivan, 11 Dec)',()=>{
  if(A.EXIMG.s_dead_hang)throw new Error('s_dead_hang shows '+A.EXIMG.s_dead_hang);
});
t('a dip is sent to the watch as a bodyweight dip, not a TRX one',()=>{
  if(A.GX_MAP.s_dip[0]!==A.GX_CAT.tricepsExtension)throw new Error('s_dip is category '+A.GX_MAP.s_dip[0]);
});
t('a corrected Ukrainian name reaches EXN and the old name stays a search word',()=>{
  if(A.EXN.s_hack_squat[0]!=='Гак-присідання')throw new Error(A.EXN.s_hack_squat[0]);
  if(A.EXN.s_hack_squat[1].indexOf('Гакк-присідання')<0)throw new Error('the old name is no longer searchable');
});

/* ---------- self-check: each rule fails on the defect it is for ---------- */
t('self-check: every rule catches its defect',()=>{
  const good={en:{d:'A press with two dumbbells, flat bench.',t:['One step.','Two steps.'],m:['First mistake.','Second mistake.']},
              uk:{d:'Жим двох гантелей на рівній лаві.',t:['Перший крок.','Другий крок.'],m:['Перша помилка.','Друга помилка.']}};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const expect=(cond,what)=>{if(!cond)throw new Error('the rule did not catch: '+what)};
  expect(!shapeFaults('x',good).length,'(a good row was refused)');
  let r=clone(good);r.uk.t.pop();expect(shapeFaults('x',r).length,'steps missing in one language');
  r=clone(good);r.en.m.push('a','b');expect(shapeFaults('x',r).length,'four mistakes');
  r=clone(good);r.en.s='Careful.';expect(shapeFaults('x',r).length,'safety in English only');
  r=clone(good);r.en.t[0]='Крок.';expect(shapeFaults('x',r).length,'Cyrillic in the English');
  r=clone(good);r.uk.d='Жим гантелeй на рівній лаві.';expect(shapeFaults('x',r).length,'a Latin e inside a Ukrainian word');
  expect(sharedLines({a:good,b:clone(good)},{}).length,'two movements with the same lines');
  expect(sharedLines({a:good},{fam:{en:{t:['One step.'],m:[]},uk:{t:[],m:[]}}}).length,'a line copied from a family');
  const e=RANGE[0];
  expect(photoFaults([e],{[e.id]:'Pullups'},MANIFEST).length,'a photo that differs from the manifest');
  expect(photoFaults([e],A.EXIMG,{checked:'',how:'x',items:MANIFEST.items}).length,'a manifest without a date');
  expect(muscleFaults([{name:'X',pri:[],eq:'other'}]).length,'a lift with no muscle that counts sets');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
