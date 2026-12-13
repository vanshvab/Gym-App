/* OVERHUMAN — the English pass (tr, data/i18n.js) walks a trie instead of
   compiling one huge regular expression

   Why: the expression built from the ~4 300 phrases was 176 KB of pattern.
   On a cold start in English (a fresh process, CPU slowed 4×) building it,
   compiling it and its first run took ~2.1 s of one long task:
   DOMContentLoaded 3.1–3.3 s in English against 0.9–1.2 s in Ukrainian
   (claude/qa/perf-2026-12-11.md). English is the main language.

   What is held:
   1. the walk gives exactly what the expression gave. The reference is the
      expression itself, built here the way data/i18n.js built it until
      11 Dec — independent of the code under test:
      - on every string the app translated while drawing every screen and
        sheet of the language sweep (test/sweep.js), old design and new;
      - on 4 000 generated strings made of phrases, broken phrases, letters,
        digits, markup, emoji and the user-text fences around them, which
        reach the guards (a phrase inside a word, next to a digit, at the
        ends of the string) that screens rarely do;
   2. the cost: building the walk and translating a whole screen, in a fresh
      page at 4× CPU, stays far under what compiling the expression took
      (measured side by side in the same page: the expression's first run
      against the walk's first run). A ratio, not milliseconds: under the full
      suite (three browsers on two cores) the same walk took 498 ms against
      the expression's 7 829 ms, where alone it is 56 against 1 900.

     node test/tr-engine.test.js                                              
   @serial: its cost check holds the walk to 400 ms at 4x CPU, a time only an idle machine measures (scripts/run-tests.js runs it alone, after the rest). */
const {boot,must}=require('./probe.js');
const {SCREENS,LANG_SCREENS,LANG_SHEETS}=require('./sweep.js');

let pass=0,fail=0;
function t(name,c,why){if(c){pass++;console.log('PASS '+name)}else{fail++;console.log('FAIL '+name+(why?': '+why:''))}}

/* The expression, exactly as data/i18n.js built it before the walk (git 0bc2f83). Run in the page. */
const REF=function(DICT){
  const edge=/[\p{L}\d]/u, esc=k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const L='(?<![\\p{L}\\d])', R='(?![\\p{L}\\d])';
  const root={};
  Object.keys(DICT).forEach(function(k){if(!k)return;let n=root;for(const ch of k){n=n[ch]||(n[ch]={})}n['']=1});
  function walk(n,ch){
    const alts=Object.keys(n).filter(c=>c!=='').map(c=>esc(c)+walk(n[c],c));
    if(n['']){const g=edge.test(ch)?R:'';return alts.length?'(?:'+alts.join('|')+'|'+g+')':g}
    if(!alts.length)return'';
    return alts.length===1?alts[0]:'(?:'+alts.join('|')+')';
  }
  const tops=Object.keys(root).filter(c=>c!=='').map(c=>(edge.test(c)?L:'')+esc(c)+walk(root[c],c));
  const re=new RegExp('(?:'+tops.join('|')+')','gu');
  return function(s){return s.replace(re,function(m){return DICT[m]!==undefined?DICT[m]:m})};
}.toString();

(async()=>{
  /* 2. cost first, in a page that has not built either yet */
  {
    const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844}}});
    try{
      const cdp=await P.page.context().newCDPSession(P.page);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      const r=await P.page.evaluate(function(REF){
        const html=viewFor(null,null);
        let a=performance.now(); TRIE=null; const w=trWalk(html); const walk=performance.now()-a;
        a=performance.now(); const ref=(0,eval)('('+REF+')')(DICT); const x=ref(html); const expr=performance.now()-a;
        return{walk:Math.round(walk),expr:Math.round(expr),same:w===x,kb:Math.round(html.length/1024)};
      },REF);
      t('a whole screen ('+r.kb+' KB) in a fresh page at 4× CPU: the walk builds and runs in '+r.walk+' ms, the expression took '+r.expr+' ms',
        r.same&&r.walk*5<r.expr,JSON.stringify(r));
      t('no page errors (cost)',P.clean(),P.errors.slice(0,3).join(' | '));
    }finally{await P.close()}
  }

  /* 1a. every string the app translates while drawing the sweep */
  {
    const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844}}});
    try{
      const p=P.page;
      await p.evaluate(function(){
        window.__trIn=new Set();
        const real=window.tr;
        window.tr=function(s){if(s!=null&&String(s).length>0&&__trIn.size<6000)__trIn.add(String(s));return real.apply(this,arguments)};
      });
      let drawn=0;
      for(const [name,js] of SCREENS.concat(LANG_SCREENS)){
        try{await p.evaluate(new Function(js+';ST.planDraft=null;render();'));drawn++}catch(e){}
      }
      for(const [name,js] of LANG_SHEETS){
        try{await p.evaluate(code=>{TAB='me';NAV=[];render();eval(code)},js);
          if(await p.evaluate(()=>!!document.querySelector('#scrim')))drawn++;
          await p.evaluate(()=>{if(typeof closeSheet==='function')closeSheet();ST.draft=null})}catch(e){}
      }
      const r=await p.evaluate(function(REF){
        const ref=(0,eval)('('+REF+')')(DICT);
        const diffs=[];let n=0,chars=0,changed=0;
        __trIn.forEach(function(s){
          /* tr() fences what the person typed; the walk and the expression each run between the fences */
          const parts=s.split('\u0001').map(function(c,i){if(i===0)return[c];const j=c.indexOf('\u0002');return j<0?[]:[c.slice(j+1)]});
          [].concat.apply([],parts).forEach(function(c){
            n++;chars+=c.length;const a=trWalk(c),b=ref(c);if(a!==c)changed++;
            if(a!==b&&diffs.length<3){let k=0;while(k<a.length&&a[k]===b[k])k++;diffs.push(JSON.stringify(a.slice(Math.max(0,k-40),k+40))+' vs '+JSON.stringify(b.slice(Math.max(0,k-40),k+40)))}
          });
        });
        return{n,chars,changed,diffs};
      },REF);
      must(drawn>=SCREENS.length,'only '+drawn+' screens and sheets drew, so the sweep measured little');
      must(r.changed>200,'only '+r.changed+' strings had anything to translate — the recorder did not see the app');
      t('every string of '+drawn+' screens and sheets ('+r.n+' strings, '+Math.round(r.chars/1024)+' KB, '+r.changed+' translated): the walk equals the expression',
        !r.diffs.length,r.diffs.join(' | '));

      /* 1b. generated strings that reach the guards */
      const g=await p.evaluate(function(REF){
        const ref=(0,eval)('('+REF+')')(DICT);
        const keys=Object.keys(DICT);
        let seed=12345; const rnd=n=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%n};
        const bits=[' ','  ',',','.','(',')','—','-','·','5','12','x','Ab','я','ні','<b>','</b>','<span class="x">','&amp;','😀','\n','"',"'",'́'];
        const piece=()=>{const r=rnd(10),k=keys[rnd(keys.length)];
          if(r<4)return k;                                       // a whole phrase
          if(r<6)return k.slice(0,1+rnd(Math.max(1,k.length)));  // a phrase cut short
          if(r<7)return k.slice(rnd(Math.max(1,k.length)));      // the end of one
          return bits[rnd(bits.length)];};
        let diffs=[],changed=0;
        for(let i=0;i<4000;i++){
          let s='';const m=1+rnd(6);for(let j=0;j<m;j++)s+=piece();
          const a=trWalk(s),b=ref(s);if(a!==s)changed++;
          if(a!==b&&diffs.length<3)diffs.push(JSON.stringify(s)+' → '+JSON.stringify(a)+' vs '+JSON.stringify(b));
        }
        return{changed,diffs};
      },REF);
      t('4 000 generated strings of phrases, broken phrases, digits, markup and emoji ('+g.changed+' translated): the walk equals the expression',
        !g.diffs.length&&g.changed>1000,g.diffs.join(' | '));

      /* the fences: what the person typed is never translated */
      const u=await p.evaluate(()=>tr('Зберегти '+usr('Зберегти')+' Зберегти'));
      t('text between the fences (the person\'s own words) stays as typed: '+JSON.stringify(u),u==='Save Зберегти Save');
      t('no page errors',P.clean(),P.errors.slice(0,3).join(' | '));
    }finally{await P.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exit(1);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
