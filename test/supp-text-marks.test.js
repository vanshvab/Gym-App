/* OVERHUMAN — the supplements screen's sentences end once and quote in pairs.

   What was seen (found moving the screen onto keys, 22 Dec): the patterns sheet read "…once there are 3 weeks
   of marks.." in both languages, and the English delete question "Delete «Vitamin K2”?" — the dictionary
   turned the closing » into ” and left the opening «. Expected, by the rule of each language's typography:
   no sentence ends in "..", English quotes are “…”, Ukrainian quotes are «…», each opened one closed.

     node test/supp-text-marks.test.js                                                                   */
const fs=require('fs'),path=require('path'),vm=require('vm');
let pass=0,fail=0,S=null;
const t=(n,f)=>{try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}};
const ctx={strings:(a,o)=>{if(a==='supp')S=o}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js','data','strings','supp.js'),'utf8'),ctx);
/* a sentence with a counted number is {en:{one,other},uk:{one,few,many,other}}: every form of it is read too */
const forms=v=>typeof v==='string'?[v]:Object.keys(v||{}).map(f=>v[f]);
const pairs=()=>Object.keys(S).reduce((out,k)=>{
  const v=S[k],en=forms(Array.isArray(v)?v[0]:v.en),uk=forms(Array.isArray(v)?v[1]:v.uk);
  for(let i=0;i<Math.max(en.length,uk.length);i++)out.push([k,en[i]||'',uk[i]||'']);
  return out;
},[]);
t('the strings are where this test reads them',()=>{if(!S||!S['drop.title']||!S['pat.weeksWait'])throw new Error('supp strings not found')});
t('no sentence ends in a double full stop, in either language',()=>{
  const bad=pairs().filter(([k,en,uk])=>/[^.]\.\.(\s|$)/.test(en)||/[^.]\.\.(\s|$)/.test(uk)).map(x=>x[0]);
  if(bad.length)throw new Error(bad.join(', '));
});
t('English quotes are “…” and Ukrainian «…», each opened one closed',()=>{
  const bad=[];
  pairs().forEach(([k,en,uk])=>{
    if(/[«»]/.test(en)||(en.split('“').length!==en.split('”').length))bad.push(k+' (en)');
    if((uk.split('«').length!==uk.split('»').length))bad.push(k+' (uk)');
  });
  if(bad.length)throw new Error(bad.join(', '));
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
