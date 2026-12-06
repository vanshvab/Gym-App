/* OVERHUMAN — the analysis reads in one language, row and sheet
   What Ivan saw on his phone in English: Progress → Analysis →
   "Strength is dropping · 3 exercises · мінус 5% and більше", and under other
   rows "ніби жиру none зовсім". The notes were Ukrainian sentences glued
   around numbers and translated phrase by phrase afterwards; the line under a
   title was the paragraph's first sentence cut out BEFORE translation, a
   string the dictionary had never seen.

   This draws Progress through the real app (test/probe.js) for three states —
   the shared lifter fixture (a block three weeks in), the owner's real
   de-identified Hevy history with his weigh-ins, and a fresh install — in both
   languages, then opens every note's sheet. English must hold no Cyrillic;
   every Ukrainian title and line must be Ukrainian (not left in English).
   An exercise name from an imported file is the person's data and is skipped
   (it is drawn as usr() text inside .anbar, never translated).

     node test/analysis-lang.test.js                                          */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');

const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
const BW=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8');
const CYR=/[Ѐ-ӿ]/;

/* state: code run in the page after boot. */
const STATES=[
  ['lifter fixture','lifter',''],
  ['real Hevy history','none',
   'importCommit([importInspect("workouts.csv",'+JSON.stringify(CSV)+')],{});'+
   /* weigh-ins are stored as days before the last one, so they sit before today */
   '(function(){const b=JSON.parse('+JSON.stringify(BW)+');(b.weighins||[]).forEach(function(r){'+
   'if(r.kg>0)ST.profile.bw.push({date:addDays(today(),-r.daysAgo),w:r.kg})})})();'+
   'ST.profile.goal="cut";'],
  ['fresh install','none',''],
];

let pass=0,fail=0;
function report(name,bad){
  if(!bad.length){pass++;console.log('PASS '+name)}
  else{fail++;console.log('FAIL '+name+':\n  '+bad.slice(0,8).join('\n  '))}
}

/* The rule's own words live in data/strings/coach.js, never in the engine:
   a Ukrainian literal in coach() is a sentence that skipped the keys. The one
   exception compares against a nutrition note's Ukrainian title (that note is
   not on keys yet) — it is code, not text shown. */
(function(){
  const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','coach.js'),'utf8');
  const a=src.indexOf('function coach(){'), body=src.slice(a).replace(/\/\*[\s\S]*?\*\//g,'');
  const bad=[];
  for(const m of body.matchAll(/'([^'\n]*[\u0400-\u04FF][^'\n]*)'/g))if(m[1]!=='Маса без профіциту')bad.push(m[1].slice(0,70));
  report('coach() words every note through keys — no Ukrainian literal in the engine',bad);
})();

(async()=>{
  for(const lang of ['en','uk'])for(const [what,seed,state] of STATES){
    const P=await boot({lang,seed,state});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await P.screen("TAB='prog';NAV=[]",'.anlist, .card');
    /* Every row, and the list opened in full. */
    await P.page.evaluate(()=>{NOTESOPEN=true;render()});
    await P.page.waitForTimeout(150);
    const rows=await P.page.evaluate(()=>Array.from(document.querySelectorAll('.anrow')).map(r=>({
      t:(r.querySelector('b')||{}).textContent||'',s:(r.querySelector('small')||{}).textContent||''})));
    const n=await P.page.evaluate(()=>(COACHLIST||[]).length);
    must(rows.length===n,'the list drew '+rows.length+' rows for '+n+' notes');
    const bad=[];
    rows.forEach((r,i)=>{
      if(lang==='en'){if(CYR.test(r.t+r.s))bad.push('row '+i+': '+r.t+' · '+r.s)}
      else if(!CYR.test(r.t))bad.push('row '+i+' title not Ukrainian: '+r.t);
    });
    for(let i=0;i<n;i++){
      await P.page.evaluate(k=>coachSheet(k),i);
      await P.page.waitForTimeout(120);
      const txt=await P.page.evaluate(()=>{
        const sh=document.querySelector('#scrim'); if(!sh)return null;
        const c=sh.cloneNode(true);
        c.querySelectorAll('.anbar .spread > span:first-child, .annames').forEach(e=>e.remove());   // names the person's files carry
        return{head:(c.querySelector('h3')||{}).textContent||'',all:c.textContent};
      });
      must(txt,'coachSheet('+i+') opened nothing');
      if(lang==='en'&&CYR.test(txt.all))bad.push('sheet '+i+' ('+txt.head+'): '+txt.all.match(/[^.]*[Ѐ-ӿ][^.]*/)[0].trim().slice(0,90));
      if(lang==='uk'&&!CYR.test(txt.head))bad.push('sheet '+i+' title not Ukrainian: '+txt.head);
      await P.page.evaluate(()=>{if(typeof closeSheet==='function')closeSheet()});
    }
    report(lang+' · '+what+' · '+n+' note(s), every row and sheet in one language',bad);
    if(P.errors.length){fail++;console.log('FAIL '+lang+' · '+what+' threw: '+P.errors[0].slice(0,120))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
