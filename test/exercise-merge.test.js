/* OVERHUMAN — a duplicate folded into the movement that stays (domain/exercise-merge.js)

   Ivan, 13 Dec: no duplicates in the catalogue. When two entries are the same
   movement, one is kept and the other is folded into it, and nothing the lifter
   did may be lost. This holds the mechanism on the owner's real Hevy export
   (test/fixtures/real/hevy-ivan-full-anon.csv, 145 workouts):

     - the export is imported first, so the state names the old id the way a
       real history does; a program, a mesocycle, an override, a note and an
       import alias naming it are written by the app's own writers;
     - then the pair is folded and the state normalised where it arrives (boot,
       and a state arriving through the sync);
     - after that no record anywhere names the old id, the sets of both
       movements are on the kept one, and the number of sets and the tonnage are
       exactly what the raw CSV holds.

   The pair is THIS TEST'S OWN choice, not a catalogue decision: Cable Fly
   (s_cable_fly, which the export's 91 "Cable Fly Crossovers" rows land on)
   folded into High-to-Low Cable Fly. The two share the search word "cable
   crossover", which is what test/catalog-dupes.test.js flags.

   Expected numbers come from parsing the CSV here, with a parser of this
   file's own (quoted fields, no importer code): 91 rows, all weighted sets.
   Mutation-checked by hand: dropping the state walk, the key move, the exById
   fallback, the Hevy old-name index or the sync call each turns a test red.

     node test/exercise-merge.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const STRINGS=fs.readdirSync(path.join(ROOT,'data','strings')).filter(f=>/^exd-.*\.js$/.test(f)).map(f=>'data/strings/'+f);
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].concat(STRINGS,[
 'domain/muscles.js','domain/catalog.js','domain/garmin-ex.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/exercise-text.js','domain/exercise-merge.js',
 'domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
 'domain/activities.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/stats.js','domain/draft.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/ex-match.js','data/strings/food.js']);

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Map,Set,Error,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},renderBg(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ---------- the export, read independently ---------- */
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
function rows(text){
  const out=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c;continue}
    if(c==='"')q=true; else if(c===','){row.push(f);f=''} else if(c==='\n'){row.push(f);out.push(row);row=[];f=''} else if(c!=='\r')f+=c;
  }
  if(f||row.length){row.push(f);out.push(row)}
  const h=out.shift();
  return out.filter(r=>r.length===h.length).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])));
}
const RAW=rows(CSV);
const OLD='s_cable_fly', KEEP='s_high_to_low_cable_fly';
const rawOf=title=>RAW.filter(r=>r.exercise_title===title&&!(+r.duration_seconds>0));
const ton=list=>Math.round(list.reduce((a,r)=>a+(+r.weight_kg||0)*(+r.reps||0),0)*100)/100;
const FLY=rawOf('Cable Fly Crossovers');
const ALL=RAW.filter(r=>!(+r.duration_seconds>0));

/* ---------- the state, as the owner's history makes it ---------- */
const setsOf=(A,id)=>{const l=[];A.ST.sessions.forEach(s=>(s.entries||[]).forEach(e=>{if(e.exId===id)(e.sets||[]).forEach(x=>{if(!x.sec)l.push(x)})}));return l};
const allSets=A=>{const l=[];A.ST.sessions.forEach(s=>(s.entries||[]).forEach(e=>(e.sets||[]).forEach(x=>{if(!x.sec)l.push(x)})));return l};
const tonOf=l=>Math.round(l.reduce((a,x)=>a+(+x.w||0)*(+x.reps||0),0)*100)/100;
function names(o,id,out,p){
  out=out||[];p=p||'';
  if(Array.isArray(o))o.forEach((x,i)=>{if(x===id)out.push(p+'['+i+']');else if(x&&typeof x==='object')names(x,id,out,p+'['+i+']')});
  else if(o&&typeof o==='object')Object.keys(o).forEach(k=>{if(k===id)out.push(p+'.'+k+' (key)');const x=o[k];if(x===id)out.push(p+'.'+k);else if(x&&typeof x==='object')names(x,id,out,p+'.'+k)});
  return out;
}
function owner(){
  const A=boot();
  const res=A.hevyImport(CSV);
  ok(res.added===145,'the export did not import: '+JSON.stringify(res));
  /* a program that trains the old movement, switched on as a plan */
  const prog=A.PROGRAMS.map(p=>p.id).find(id=>{const m=A.programMeso(id);return m&&m.days.some(d=>d.slots.some(s=>s.exId===OLD))});
  ok(prog,'no program trains '+OLD);
  const m=A.programMeso(prog); A.ST.mesos.push(m); A.activateMeso(m);
  /* the lifter's own correction, a note, and an import alias, by the app's writers */
  /* The correction must differ from the catalogue to be kept: since 14 Dec (S24) the catalogue's cable fly
     already has the front delt, so the lifter adds the biceps as well. */
  ok(!A.exOvEdit(OLD,{name:'Cable Fly',pri:['chest'],sec:['fdelt','biceps'],eq:'cable',t:'isolation'}).err,'override refused');
  A.ST.exNotes=A.ST.exNotes||{}; A.ST.exNotes[OLD]={t:'elbows soft',d:'2025-01-01'};
  ok(A.rememberExAlias('Cable Crossover Fly',OLD),'alias refused');
  return {A,prog};
}
function fold(A){Object.assign(A.EX_MERGED,{[OLD]:KEEP});return A.exMergeApply()}

t('the real export lands the 91 Cable Fly Crossovers rows on '+OLD+' (the state the fold starts from)',()=>{
  const {A}=owner();
  is(FLY.length,91,'raw rows: ');
  is(setsOf(A,OLD).length,FLY.length,'sets on the old id: ');
  is(tonOf(setsOf(A,OLD)),ton(FLY),'tonnage on the old id: ');
});

t('after the fold no record names the old id, and every set is on the kept one with the same numbers',()=>{
  const {A}=owner();
  const keepBefore=setsOf(A,KEEP), allBefore=allSets(A).length;
  is(fold(A),1,'entries folded: ');
  ok(A.normalizeExMerged(),'normalize reported nothing to do');
  is(names(A.ST,OLD),[],'still naming '+OLD+': ');
  is(setsOf(A,KEEP).length,FLY.length+keepBefore.length,'sets on the kept id: ');
  is(tonOf(setsOf(A,KEEP)),Math.round((ton(FLY)+tonOf(keepBefore))*100)/100,'tonnage on the kept id: ');
  is(allSets(A).length,ALL.length,'every set of the export (raw count): ');
  is(allSets(A).length,allBefore,'no set gained or lost: ');
  is(tonOf(allSets(A)),ton(ALL),'total tonnage (raw sum): ');
});

t('the plan, the override, the note and the alias follow the movement',()=>{
  const {A}=owner(); fold(A); A.normalizeExMerged();
  const plan=A.ST.mesos.find(x=>x.active);
  ok(plan.days.some(d=>d.slots.some(s=>s.exId===KEEP)),'the active plan lost the movement');
  ok(A.ST.exOv[KEEP]&&A.ST.exOv[KEEP].sec&&A.ST.exOv[KEEP].sec.join()==='fdelt,biceps','override not under the kept id: '+JSON.stringify(A.ST.exOv[KEEP]));
  is(A.ST.exNotes[KEEP],{t:'elbows soft',d:'2025-01-01'},'note: ');
  const al=Object.values(A.ST.exAliases).find(x=>x.id===KEEP);
  ok(al,'alias not on the kept id');
  is(A.matchExercise('Cable Crossover Fly').ex.id,KEEP,'the alias still matches: ');
});

/* "It is correct" said on either movement (ST.oddOk, keyed "<exId>|<code>", domain/validate.js)
   lives on under the kept one; where both had an answer, the newer one. */
t('the answers to the logger\'s strange-set questions follow the movement, the newer one winning',()=>{
  const A=boot(); fold(A);
  A.ST.oddOk={[OLD+'|step']:{ok:true,at:200},[KEEP+'|step']:{ok:false,at:100},[OLD+'|jump']:{ok:true,at:50},[KEEP+'|light']:{ok:true,at:70},'s_dip|step':{ok:true,at:10}};
  A.normalizeExMerged();
  is(A.ST.oddOk,{[KEEP+'|step']:{ok:true,at:200},[KEEP+'|light']:{ok:true,at:70},'s_dip|step':{ok:true,at:10},[KEEP+'|jump']:{ok:true,at:50}},'answers: ');
  A.ST.oddOk={[OLD+'|step']:{ok:true,at:100},[KEEP+'|step']:{ok:false,at:300}};
  A.normalizeExMerged();
  is(A.ST.oddOk,{[KEEP+'|step']:{ok:false,at:300}},'the kept movement\'s newer answer stays: ');
});

t('a newer decision under the old id wins over an older one under the kept id; both lists are kept',()=>{
  const A=boot(); fold(A);
  A.ST.exOv={[KEEP]:{at:100,sec:['triceps']},[OLD]:{at:200,sec:['fdelt']}};
  A.ST.testList={[KEEP]:[{id:'a'}],[OLD]:[{id:'a'},{id:'b'}]};
  A.ST.testIds=[OLD,'s_dip'];
  A.normalizeExMerged();
  is(A.ST.testIds,[KEEP,'s_dip'],'a list of ids: ');
  is(A.ST.exOv,{[KEEP]:{at:200,sec:['fdelt']}},'override: ');
  is(A.ST.testList,{[KEEP]:[{id:'a'},{id:'b'}]},'list: ');
  A.ST.exOv={[KEEP]:{at:300,sec:['triceps']},[OLD]:{at:200,sec:['fdelt']}};
  A.normalizeExMerged();
  is(A.ST.exOv,{[KEEP]:{at:300,sec:['triceps']}},'older old decision: ');
});

t('the old movement leaves the catalogue; both of its names still find the kept one',()=>{
  const A=boot(); const was=A.CAT.find(e=>e.id===OLD), uk=A.EXN[OLD]&&A.EXN[OLD][0];
  fold(A);
  ok(!A.CAT.some(e=>e.id===OLD),'still in CAT');
  is(A.exById(OLD).id,KEEP,'exById(old): ');
  is(A.findExByName(was.name).id,KEEP,'findExByName(old English name): ');
  if(uk)is(A.findExByName(uk).id,KEEP,'findExByName(old Ukrainian name): ');
  is(A.matchHevy('Cable Fly Crossovers').ex.id,KEEP,'the Hevy title: ');
  ok(A.EXN[KEEP][1].split(',').some(w=>w.trim()===was.name),'old English name not a search word: '+A.EXN[KEEP][1]);
  is(A.exMergeApply(),0,'second apply: ');
});

t('a state arriving through the sync with the old id is rewritten there',()=>{
  const {A}=owner(); const snap=JSON.parse(JSON.stringify(A.ST));
  const S=bootSync(); fold(S);
  S.syncApply(snap);
  is(names(S.ST,OLD),[],'still naming '+OLD+' after syncApply: ');
  is(setsOf(S,KEEP).length,FLY.length,'sets on the kept id: ');
});
function bootSync(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Map,Set,Error,Promise,setTimeout,clearTimeout,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US'],onLine:false},addEventListener(){},document:{addEventListener(){},visibilityState:'visible'},window:{addEventListener(){}},
    sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},renderBg(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.concat(['data/api.js','data/sync.js']).map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const nm=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(nm)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}

t('mechanism, self-check: an empty map changes nothing and leaves the catalogue whole',()=>{
  const {A}=owner(); const before=JSON.stringify(A.ST), n=A.CAT.length;
  is(A.normalizeExMerged(),false,'normalize: ');
  is(JSON.stringify(A.ST),before,'state: ');
  is(A.CAT.length,n,'catalogue: ');
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
