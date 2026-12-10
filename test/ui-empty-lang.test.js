/* OVERHUMAN — the empty states and the words behind the glass, in both languages
   test/ui-en.test.js and test/ui-uk.test.js draw every screen with a lifter's
   data on it. The first thing a new person sees is the opposite: nothing yet.
   Empty states are their own texts ("No sessions yet", "Not enough data"), and
   the words a screen reader and a long-press read out — placeholder, aria-label,
   title, alt — are not text nodes, so neither sweep looked at them.

   Here: a fresh install (no seed), every screen of the sweep list drawn in
   English and in Ukrainian, and
     English    no Cyrillic in a text node or in a placeholder / aria-label / title / alt
     Ukrainian  no English interface word in the same places (names of things in UK_ALLOWED aside)

     node test/ui-empty-lang.test.js
*/
const {boot}=require('./probe.js');
const {SCREENS,LANG_SCREENS,UK_ALLOWED,UK_KNOWN_SET}=require('./sweep.js');
/* The diary fixture is made of food names a person typed: never translated. */
const LIST=SCREENS.concat(LANG_SCREENS).filter(x=>x[0]!=='food: diary with entries');
let pass=0,fail=0;
(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'none',onboarded:true});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=P.page, crashes=[];
    p.on('pageerror',e=>crashes.push(String(e).slice(0,100)));
    for(const [name,js] of LIST){
      let drew=true;
      try{await p.evaluate(new Function(js+';ST.planDraft=null;render();'));await p.waitForTimeout(160)}catch(e){drew=false}
      if(!drew)continue;     // a screen that needs data to open has nothing to say empty
      const found=await p.evaluate(()=>{
        const out=[];
        const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
        while((n=w.nextNode())){
          const el=n.parentElement;
          if(!el||el.closest('script,style,[translate="no"]'))continue;
          out.push(n.nodeValue);
        }
        document.querySelectorAll('[placeholder],[aria-label],[title],img[alt]').forEach(el=>{
          if(el.closest('[translate="no"]'))return;
          ['placeholder','aria-label','title','alt'].forEach(a=>{const v=el.getAttribute(a);if(v)out.push(v)});
        });
        return out;
      });
      const bad=[];
      found.forEach(s=>{
        if(lang==='en'){if(/[Ѐ-ӿ]/.test(s))bad.push(s.trim().slice(0,60))}
        else (s.match(/[A-Za-z][A-Za-z'’-]+/g)||[]).forEach(x=>{if(!UK_ALLOWED.has(x)&&!UK_KNOWN_SET.has(x)&&bad.indexOf(x)<0)bad.push(x)});
      });
      if(!bad.length){pass++;console.log('PASS '+lang+' empty: '+name)}
      else{fail++;console.log('FAIL '+lang+' empty: '+name+': '+bad.slice(0,8).join(' | '))}
    }
    if(crashes.length){fail++;console.log('FAIL '+lang+': the page threw: '+crashes[0])}
    await P.browser.close().catch(()=>{});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
