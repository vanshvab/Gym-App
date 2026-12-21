/* Job "catalogue" (alias "muscles"): the exercise catalogue, one movement per
   request — which muscles it counts toward, and (Ivan, 15 Dec 22:09) whether
   it is a duplicate, has the wrong equipment, is one-sided without the app
   knowing, lacks a video, or has an English and a Ukrainian name that differ.

   Ivan, 15 Dec: the rubric per muscle is primary = 1, secondary = 0.5,
   otherwise 0 — exactly how the app counts sets (IND_SET, D030, S20/S24).
   His examples are given to the model as fixed points. Output is only the
   exercises whose answer differs from the catalogue, each muscle old → new
   with one reason line. Nothing in the catalogue changes: Ivan decides.

   Items: every movement in CAT (public/js/domain/catalog.js) that names a
   muscle — cardio and warm-up blocks name none and are left out — in the
   catalogue's own order, once the folds of domain/exercise-merge.js are
   applied, as the app applies them at load: a movement folded into another
   is not asked about again. Pilot: a fixed set (PILOT_IDS).

   The run of 20 Dec (50662692228) showed what the model needs besides the
   movement: Ivan's decisions already written in catalog.js and in S20 (it
   proposed again adductors on goblet squats, glutes 1 on deadlifts, hams on
   the seated back-extension machine, all turned down on 14 Dec), and the
   truth about the kg (it was told the app counts a one-side movement's kg
   only by its name; the app never doubles a kg). Both are in SYSTEM now. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const L=require('../lib.js');

const ROOT=path.join(__dirname,'..','..','..');
/* The domain as the tests boot it (test/squat-muscles.test.js), plus the
   video list and the keyed names, so the names and the one-side reading are
   the app's own. */
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
  'domain/exercise-search.js','domain/exercise-detail.js','data/strings/exd-names.js','domain/exercise-text.js','domain/exercise-videos.js',
  'domain/exercise-merge.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','data/ex-images.js'];
function loadCatalogue(root){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(root||ROOT,'public/js',f),'utf8')).join('\n;\n');
  /* exercise-merge.js folds EX_MERGED at load (exMergeApply), as in the app. */
  vm.runInContext(src+'\n;globalThis.__o={CAT,MUS,EXN,EX_MERGED,exSide,exVideo,exTextApply:typeof exTextApply!=="undefined"?exTextApply:null,'+
    /* read by the technique, video and photos jobs: the card's text, the video table, the photo table */
    'exDetail,EXD,EXF,EXVID,EXVID_NONE,EXVID_CHANNELS,EXIMG,EXIMG_BASE};',ctx);
  const o=ctx.__o; if(o.exTextApply)try{o.exTextApply()}catch(e){}
  return o;
}
/* How the app knows a movement is one side at a time: exSide() in
   domain/training.js reads the catalogue's `side` (arm, leg, stance), else the
   name ("single / one arm / leg", "unilateral"). The name part is copied here
   as a pattern, checked by the test against the source so the two cannot
   drift; the field is read off the loaded catalogue. */
const ONE_SIDE_NAME=/single[ _-]?(arm|leg)|one[ _-]?(arm|leg)|unilateral/i;
/* Duplicate candidates by script: the same name once equipment words, word
   punctuation are set aside (word order kept), or the same muscles and equipment
   with most words shared. A word that says how the movement is LOADED
   (weighted, assisted, band, machine, bodyweight) is never set aside: Dip and
   Weighted Dip, Pull Up and Weighted Pull Up are separate entries on purpose
   (their own Hevy titles and Garmin codes, the dip belt, history kept per id). */
const LOAD_WORDS=['weighted','assisted','band','banded','machine','bodyweight'];
const STOP=new Set(['the','a','with','on','and','of','to','in','barbell','dumbbell','cable','smith','kettlebell','exercise']);
const words=n=>String(n).toLowerCase().replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(w=>w&&!STOP.has(w)).map(w=>w.replace(/s$/,''));
function dupCandidates(cat){
  const out=new Map(), add=(a,b,why)=>{const x=out.get(a.id)||[];if(!x.some(y=>y.id===b.id))x.push({id:b.id,name:b.name,why});out.set(a.id,x)};
  for(let i=0;i<cat.length;i++)for(let j=i+1;j<cat.length;j++){
    const a=cat[i],b=cat[j]; if(a.varOf===b.id||b.varOf===a.id||(a.varOf&&a.varOf===b.varOf))continue;
    /* Word order counts: High-to-Low and Low-to-High Cable Fly, a twist Down
       to Up and Up to Down, are different movements with the same words. */
    const wa=words(a.name),wb=words(b.name), key=x=>x.join(' ');
    let why='';
    if(wa.length&&key(wa)===key(wb)&&a.eq===b.eq)why='same words, same equipment';
    else if(a.eq===b.eq&&a.pri.join()===b.pri.join()&&a.sec.slice().sort().join()===b.sec.slice().sort().join()){
      const A=new Set(wa),B=new Set(wb),inter=[...A].filter(w=>B.has(w)).length,uni=new Set([...A,...B]).size;
      const order=x=>x.filter(w=>A.has(w)&&B.has(w)).join(' ');
      if(uni&&inter/uni>=0.8&&order(wa)===order(wb))why='same muscles and equipment, '+inter+' of '+uni+' words shared';
    }
    if(why){add(a,b,why);add(b,a,why)}
  }
  return out;
}

/* What each key means here (MUS in domain/muscles.js). */
const GLOSS={
  chest:'pectoralis major and minor', back:'latissimus dorsi and the upper-back mass (teres major, mid/lower traps as a whole "back" for pulls and rows)',
  traps:'trapezius as a separate target (shrugs, upper traps; assists horizontal rows)', neck:'neck extensors and lateral flexors',
  neckflex:'neck flexors (front of the neck)', sdelt:'lateral (side) deltoid', rdelt:'posterior (rear) deltoid', fdelt:'anterior (front) deltoid',
  biceps:'elbow flexors: biceps brachii, brachialis', triceps:'triceps brachii', forearm:'forearm flexors/extensors and grip, brachioradialis',
  quads:'quadriceps', hams:'hamstrings', glutes:'gluteus maximus', abduct:'hip abductors: gluteus medius and minimus',
  adduct:'hip adductors incl. adductor magnus', calves:'gastrocnemius and soleus', tibialis:'tibialis anterior',
  abs:'rectus abdominis', obliques:'internal and external obliques', erectors:'spinal erectors', cuff:'rotator cuff'
};

/* Ivan's decisions as the catalogue writes them down, read off the files so
   the prompt follows them when they change: in catalog.js, "WHAT A SQUAT
   ASSISTS" and "THE REST OF THE VOLUME REVIEW" (up to the stretch-lift note)
   and "what the muscle audit changed" (up to `@source S24`); in
   docs/science/sources.md, the value of row S20 (which muscle each lift
   assists). Comment marks are taken off; nothing is reworded. */
function ownerDecisions(root){
  const cat=fs.readFileSync(path.join(root||ROOT,'public/js/domain/catalog.js'),'utf8');
  const cut=(from,to)=>{const a=cat.indexOf(from),b=cat.indexOf(to,a);if(a<0||b<0)throw new Error('catalogue job: catalog.js no longer has "'+from+'"');return cat.slice(a,b)};
  const clean=t=>t.split('\n').map(l=>l.replace(/^\s*(\/\*|\*\/|\*)?\s?/,'').replace(/\*\/\s*$/,'').trimEnd()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  const reg=fs.readFileSync(path.join(root||ROOT,'docs/science/sources.md'),'utf8').split('\n').find(l=>/^\|\s*S20\s*\|/.test(l));
  if(!reg)throw new Error('catalogue job: sources.md has no row S20');
  return [clean(cut('WHAT A SQUAT ASSISTS','Left at 0 although')),
    clean(cut('what the muscle audit changed','@source S24')),
    'Register row S20: '+reg.split('|')[3].trim()].join('\n\n');
}

const SYSTEM=[
'You review which muscles a strength exercise counts toward in a training app. The app counts every working set this way:',
'- a PRIMARY (target) muscle gets 1 set,',
'- a SECONDARY (assisting) muscle gets 0.5 set,',
'- any other muscle gets 0.',
'Primary means the muscle is a prime mover whose growth the exercise is chosen for. Secondary means it does substantial assisting work that plausibly contributes some hypertrophy stimulus (meta-analytic basis: Pelland et al. 2025 counts indirect sets at about half). Stabilising, bracing or grip alone is not secondary, unless the movement is known to train it (e.g. obliques in one-arm carries and presses are anti-rotation work).',
'Fixed points decided by the owner, which you must keep:',
'- squats and leg presses: hamstrings 0; adductors 0.5 only from the barbell squat to depth, its front, Zercher, safety-bar and Smith forms, the guided squats and every leg press — not from box, Anderson, goblet, dumbbell, band, bodyweight or single-leg squats, split squats or lunges (Kubo 2019; glutes 0.5 as the app has them);',
'- hinges and lunges: glutes 0.5;',
'- back extension (45/90-degree hyperextension): erectors 1, hamstrings 0.5, glutes 0.5;',
'- dips: chest 1, triceps 1 (front delt 0.5);',
'- hinges (deadlifts, RDLs, swings): the erectors assist, not the lats (back).',
'Judge from biomechanics and the published EMG / hypertrophy literature. Prefer the current answer when the evidence does not clearly favour a change; propose a change only where you are confident. Keep the target list short: one target, two only when both are genuine prime movers (as dips or close-grip presses).',
'Muscle keys (use only these):',
...Object.keys(GLOSS).map(k=>'- '+k+': '+GLOSS[k]),
'Also check, for the same exercise: (a) duplicate — is it the same movement as one of the listed candidates under another name (same prime mover, same joint actions, same equipment)? (b) equipment — is the equipment value right? (values: barbell, dumbbell, machine, cable, smith, kettlebell, band, bodyweight, plate, other); (c) one_side — is it done one arm or one leg at a time? The app stores the kg exactly as typed and never doubles it (a pair of dumbbells is kept as the weight of one). It needs to know a one-side movement for three things only: not asking "one dumbbell or both together?" when one bell is held in one hand, showing "kg: one arm / one leg" on a cable or a machine, and the cue to start with the weaker side. It knows from the catalogue\'s side value (arm, leg, or stance: a split stance where one leg works but the load is carried whole, as in a lunge with a bar or two dumbbells), or else from the English name ("single arm", "one arm", "single leg", "one leg", "unilateral"). A finding is a one-side movement the app does not know as one-side; a lunge or split squat is stance, not leg; (d) names — do the English and the Ukrainian name mean the same movement?',
'A different way of loading the same movement (bodyweight, added weight such as a dip belt, assisted, band, machine) is a SEPARATE entry and NOT a duplicate: Dip and Weighted Dip, Pull Up and Weighted Pull Up, Pull Up and Assisted Pull Up each keep their own entry, history and import names.',
'So is the same movement in the opposite direction: High-to-Low and Low-to-High Cable Fly, a cable twist Down to Up and Up to Down, are different movements, NOT duplicates.',
'Never propose removing an exercise, a feature or a visual (the owner\'s rule: nothing goes); a duplicate is reported for the owner to decide, never as a deletion.',
'Answer with the JSON object only: "primary" and "secondary" are the full lists you propose (a muscle never in both), "changed" says whether that differs from the current lists, "confidence" is high/medium/low, "reason" is one short line naming the biomechanical reason or study; "duplicate_of" is the id of the candidate it duplicates or empty; "equipment" is the right equipment value; "one_side" is true or false; "names_match" is true or false, with "notes" saying in one line what is wrong with the duplicate, equipment, one-side or names, or empty.'
,
'Decisions the owner has already made, as the catalogue records them. Keep to them; a proposal against one is a finding only with new evidence, named:',
ownerDecisions()
].join('\n');

/* The pilot set, stated: Ivan's fixed points first, then four mixed others. */
const PILOT_IDS=[
  's_back_squat',              // squat: hamstrings 0, adductors 0.5
  's_leg_press',               // leg press: hamstrings 0, adductors 0.5
  's_romanian_deadlift',       // hinge: glutes 0.5, erectors assist, not lats
  's_dumbbell_lunge',          // lunge: glutes 0.5
  's_back_extension',          // erectors 1, hamstrings 0.5, glutes 0.5
  's_dip',                     // chest 1, triceps 1
  's_single_arm_dumbbell_row', // unilateral dumbbell row (one-side kg counting)
  's_dumbbell_curl',           // a curl
  's_lateral_raise',           // a lateral raise
  's_standing_calf_raise'      // a calf raise
];
const EQUIP=['barbell','dumbbell','machine','cable','smith','kettlebell','band','bodyweight','plate','other'];
function schema(keys){
  const mk={type:'array',items:{type:'string',enum:keys}};
  return {type:'object',additionalProperties:false,required:['primary','secondary','changed','confidence','reason','duplicate_of','equipment','one_side','names_match','notes'],
    properties:{primary:mk,secondary:mk,changed:{type:'boolean'},confidence:{type:'string',enum:['high','medium','low']},reason:{type:'string'},
      duplicate_of:{type:'string'},equipment:{type:'string',enum:EQUIP},one_side:{type:'boolean'},names_match:{type:'boolean'},notes:{type:'string'}}};
}

const job={
  id:'catalogue', aliases:['muscles'], model:'claude-sonnet-5-5', effort:'medium', maxTokens:8000,
  order:'catalogue order (public/js/domain/catalog.js CAT), movements that name at least one muscle; the pilot is the fixed set PILOT_IDS',
  /* The pilot covers each of Ivan's fixed points, then four mixed others. */
  pilot(items){
    const by=new Map(items.map(it=>[it.id,it]));
    return PILOT_IDS.map(id=>{const it=by.get(id);if(!it)throw new Error('catalogue pilot: '+id+' is not in the catalogue');return it});
  },
  items(root){
    const {CAT,MUS,EXN,exVideo}=loadCatalogue(root);
    const byId=new Map(CAT.map(e=>[e.id,e])), dups=dupCandidates(CAT.filter(e=>e.pri.length));
    return CAT.filter(e=>e.pri.length).map(e=>({id:e.id,name:e.name,uk:EXN[e.id]?EXN[e.id][0]:'',eq:e.eq,t:e.t,pri:e.pri.slice(),sec:e.sec.slice(),
      base:e.varOf&&byId.get(e.varOf)?byId.get(e.varOf).name:null,keys:Object.keys(MUS),
      video:!!exVideo(e.id),oneSideName:ONE_SIDE_NAME.test(e.id+' '+e.name),side:e.side||'',
      dups:(dups.get(e.id)||[]).slice(0,5)}));
  },
  buildRequest(it){
    const keys=it.keys;
    const user='Exercise: '+it.name+' (id '+it.id+')\nUkrainian name: '+(it.uk||'(none)')+'\nEquipment: '+it.eq+'; type: '+it.t+(it.base?'; a variation of '+it.base:'')+
      '\nCurrent primary: '+(it.pri.join(', ')||'none')+'\nCurrent secondary: '+(it.sec.join(', ')||'none')+
      '\nThe app reads it as one-side: '+(it.side?'yes (the catalogue says side: '+it.side+')':it.oneSideName?'yes (its name says so)':'no (no side value, and its name does not say so)')+
      '\nPossible duplicates: '+(it.dups.length?it.dups.map(d=>d.name+' ('+d.id+')').join('; '):'none found by the script');
    return {custom_id:L.safeId('mus-'+it.id),params:{model:this.model,max_tokens:this.maxTokens,system:SYSTEM,
      messages:[{role:'user',content:user}],output_config:{effort:this.effort,format:{type:'json_schema',schema:schema(keys)}}}};
  },
  validate(d){
    if(!d||!Array.isArray(d.primary)||!Array.isArray(d.secondary))return 'primary/secondary missing';
    if(d.primary.some(k=>d.secondary.includes(k)))return 'a muscle is both primary and secondary';
    return '';
  },
  /* old → new per muscle, only where the weight moved. */
  diff(it,d){
    const w=(p,s)=>{const m={};p.forEach(k=>m[k]=1);s.forEach(k=>{if(!m[k])m[k]=0.5});return m};
    const a=w(it.pri,it.sec), b=w(d.primary,d.secondary), out=[];
    for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if((a[k]||0)!==(b[k]||0))out.push({muscle:k,old:a[k]||0,new:b[k]||0});
    return out.sort((x,y)=>x.muscle.localeCompare(y.muscle));
  },
  report(items,res){
    const byCid=new Map(items.map(it=>[this.buildRequest(it).custom_id,it]));
    const answers=[];
    for(const r of res.ok){
      const it=byCid.get(r.id); if(!it)continue;
      const d=r.data, ch=this.diff(it,d), other=[];
      if(d.duplicate_of)other.push('duplicate of '+d.duplicate_of);
      if(d.equipment&&d.equipment!==it.eq)other.push('equipment '+it.eq+' → '+d.equipment);
      const known=!!(it.side||it.oneSideName);
      if(d.one_side&&!known)other.push('one-side, but the app does not know it (no side value, and the name does not say so)');
      if(d.one_side===false&&known)other.push('read as one-side, but is not');
      if(d.names_match===false)other.push('English and Ukrainian names differ');
      /* Every answer is kept, an agreement too: its reason is the audit trail. */
      answers.push({id:it.id,name:it.name,uk:it.uk,agreed:!ch.length&&!other.length,changes:ch,other,notes:d.notes||'',confidence:d.confidence,reason:d.reason||'',
        primary:d.primary,secondary:d.secondary,old_primary:it.pri,old_secondary:it.sec});
    }
    const proposals=answers.filter(a=>!a.agreed), agreed=answers.filter(a=>a.agreed);
    const rank={high:0,medium:1,low:2};
    proposals.sort((a,b)=>rank[a.confidence]-rank[b.confidence]||a.name.localeCompare(b.name));
    const noVideo=items.filter(it=>!it.video), dupRows=items.filter(it=>it.dups.length);
    const md=['## Catalogue: proposed changes','',
      items.length+' exercises asked, '+res.ok.length+' answered, '+proposals.length+' with a finding, '+res.failed.length+' failed.','',
      'agreed: '+agreed.length+(agreed.length?' ('+agreed.map(a=>'`'+a.id+'`').join(', ')+'). Their reasons are in the JSON beside this file.':''),'',
      'Rubric: primary = 1 set, secondary = 0.5, otherwise 0. Nothing is changed in the catalogue and nothing is removed: each row waits for Ivan.','',
      '| Exercise | id | Muscle: old → new | Muscles: why | Other findings | Confidence |','|---|---|---|---|---|---|',
      ...proposals.map(p=>'| '+L.cell(p.name)+(p.uk?' / '+L.cell(p.uk):'')+' | `'+p.id+'` | '+(p.changes.map(c=>c.muscle+' '+c.old+' → '+c.new).join('; ')||'—')+' | '+
        L.cell(p.reason)+' | '+L.cell(p.other.join('; ')+(p.notes?' — '+p.notes:''))+' | '+p.confidence+' |'),'',
      '### By script (no model): no technique video ('+noVideo.length+' of '+items.length+')','',
      noVideo.map(it=>'`'+it.id+'`').join(', ')||'none','',
      '### By script (no model): duplicate candidates ('+dupRows.length+')','',
      ...dupRows.map(it=>'- `'+it.id+'` '+L.cell(it.name)+' ↔ '+it.dups.map(d=>'`'+d.id+'` ('+d.why+')').join('; '))];
    return {markdown:md.join('\n'),proposals,answers};
  }
};
job.FILES=FILES; job.loadCatalogue=loadCatalogue; job.PILOT_IDS=PILOT_IDS; job.LOAD_WORDS=LOAD_WORDS; job.STOP=STOP; job.ONE_SIDE_NAME=ONE_SIDE_NAME; job.dupCandidates=dupCandidates; job.ownerDecisions=ownerDecisions;
module.exports=job;
