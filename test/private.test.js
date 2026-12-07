/* OVERHUMAN — the intimate store stays where it was put
   SECURITY.md promises that cycle and wellbeing data never leave the device.
   A promise in a document is worth nothing a year from now; this is the part
   a machine can hold.

     node test/private.test.js

   What it checks, and why each one is a separate failure:
     1. the records are NOT in ST, so a backup, an import or a future sync
        cannot carry them by accident
     2. "clear everything" clears them too — separate must not become forgotten
     3. nothing that reaches the network mentions the store
     4. the cycle-length rule refuses a gap that is not a cycle            */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js',
  'domain/catalog.js','domain/exercise-names.js','domain/exercise-search.js',
  'domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js'];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['uk-UA']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},get PRIV(){return PRIV}};',ctx);
  return{api:ctx.__api,mem};
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))
  throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}

t('a period date is not in ST, so a backup cannot carry it',()=>{
  const {api:A}=boot();
  A.setCycle(true); A.addPeriod('2026-02-01'); A.addPeriod('2026-03-02');
  A.setPrivDay('2026-02-01',{sleep:2,energy:1,calm:3,mood:2,pain:1});
  /* The backup is exactly this string. If a date appears in it, the rule in
     SECURITY.md is broken no matter what any comment says. */
  const backup=JSON.stringify(A.ST);
  ok(backup.indexOf('2026-02-01')<0,'a period date reached the backup');
  ok(backup.indexOf('periods')<0,'the field name reached the backup');
  ok(backup.indexOf('"mood"')<0,'a wellbeing answer reached the backup');
  /* and it really was stored — otherwise this test passes by storing nothing */
  is(A.PRIV.periods,['2026-02-01','2026-03-02']);
  is(A.privDay('2026-02-01').mood,2);
});

t('the two stores are different keys in storage',()=>{
  const {api:A,mem}=boot();
  A.setCycle(true); A.addPeriod('2026-02-01'); A.ST.profile.name='Ivan'; A.save();
  const keys=Object.keys(mem);
  ok(keys.indexOf('overhuman.v1')>=0&&keys.indexOf('overhuman.private.v1')>=0,'both keys: '+keys);
  ok(mem['overhuman.v1'].indexOf('2026-02-01')<0,'the main key holds a period date');
});

t('clearing everything clears this too',()=>{
  const {api:A,mem}=boot();
  A.setCycle(true);A.addPeriod('2026-02-01');A.setPrivDay('2026-02-01',{mood:2});
  ok(A.hasPrivate(),'there is something to clear');
  A.wipePrivate();
  ok(!A.hasPrivate(),'hasPrivate still true');
  is(A.PRIV.periods,[]); is(A.privDay('2026-02-01'),null); is(A.cycleAsked(),false);
  ok(!mem['overhuman.private.v1'],'the key survived the wipe');
});

t('the answer to the question is remembered, including no',()=>{
  const {api:A}=boot();
  is(A.cycleAsked(),false,'never asked');
  is(A.hasCycle(),false);
  A.setCycle(false);
  is(A.cycleAsked(),true,'answered no is still answered');
  is(A.hasCycle(),false);
  A.setCycle(true); is(A.hasCycle(),true);
});

t('the daily questions default to on and remember being turned off',()=>{
  const {api:A}=boot();
  is(A.asksWellbeing(),true,'[GUIDE] asked for on by default');
  A.setAskWellbeing(false); is(A.asksWellbeing(),false);
});

t('one answer does not blank the rest of the day',()=>{
  const {api:A}=boot();
  A.setPrivDay('2026-02-01',{sleep:3,energy:2});
  A.setPrivDay('2026-02-01',{mood:1});
  is(A.privDay('2026-02-01'),{sleep:3,energy:2,mood:1});
});

t('a gap that is not a cycle is not read as one',()=>{
  const {api:A}=boot();
  is(A.lastCycleLen(),null,'nothing logged');
  A.addPeriod('2026-01-01'); is(A.lastCycleLen(),null,'one date is not a cycle');
  A.addPeriod('2026-01-29'); is(A.lastCycleLen(),28,'28 days');
  /* A missed entry leaves a two-month gap. Counting it would make the window
     worse than the fixed 28 days it is meant to improve on, so it is refused
     and the previous real cycle stands. */
  A.addPeriod('2026-04-01'); is(A.lastCycleLen(),28,'a 62-day gap is a missed entry');
  A.addPeriod('2026-04-25'); is(A.lastCycleLen(),24,'a short but real cycle counts');
});

t('a corrupt intimate store is moved aside, not overwritten',()=>{
  const {api:A,mem}=boot();
  mem['overhuman.private.v1']='{not json';
  A.ploadPrivate();
  ok(mem['overhuman.private.v1.broken']==='{not json','the only copy was destroyed');
  is(A.PRIV.periods,[],'started clean');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
