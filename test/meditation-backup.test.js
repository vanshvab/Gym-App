/* Meditation (Ivan, 21 Dec: he asked for it among the Sport modes) keeps its sessions in ST.mind, apart from the
   activities so they carry no load. Rule E: a list of its own has to travel with the person's copy of their
   data like every other record. Here, through the running app: two sessions logged, the backup file written
   by More › Data › Export (exportData), the sessions deleted, the same file restored (doImport), and the app
   reopened for real — both sessions are back, with their minutes and note. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,ok,why){if(ok){console.log('PASS '+n);pass++}else{console.log('FAIL '+n+': '+why);fail++}}
(async function(){
  const p=await boot({lang:'en',seed:'lifter'});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
  const file=await p.page.evaluate(async function(){
    mindAdd({date:'2026-12-20',dur:12,src:'timer',t:'07:40',note:'Box breathing'});
    mindAdd({date:'2026-12-21',dur:20,src:'manual'});
    let blob=null; const was=URL.createObjectURL; URL.createObjectURL=b=>{blob=b;return'blob:x'};
    try{exportData()}finally{URL.createObjectURL=was}
    return blob?await blob.text():'';
  });
  const inFile=JSON.parse(file||'{}');
  t('the backup file carries the meditation sessions',Array.isArray(inFile.mind)&&inFile.mind.length===2,
    'mind in the file: '+JSON.stringify(inFile.mind));
  await p.page.evaluate(function(text){
    mindSorted().slice().forEach(r=>mindRm(r.id));
    if(mindList().length)throw new Error('ASSUMPTION BROKEN: the sessions were not deleted before the restore');
    const f=new File([text],'overhuman.json',{type:'application/json'});
    doImport({files:[f]});
  },file);
  await p.page.waitForFunction(()=>Array.isArray(ST.mind)&&ST.mind.length===2,null,{timeout:10000}).catch(()=>{});
  await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
  const back=await p.page.evaluate(()=>mindSorted().map(r=>[r.date,r.dur,r.src,r.note||'']));
  t('restored from the file and reopened: both sessions are back as they were',
    JSON.stringify(back)===JSON.stringify([['2026-12-21',20,'manual',''],['2026-12-20',12,'timer','Box breathing']]),
    'after the restore: '+JSON.stringify(back));
  t('the app drew without errors',p.clean(),p.errors.join(' ; '));
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
