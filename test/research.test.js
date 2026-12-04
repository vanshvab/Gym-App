/* OVERHUMAN — pooled patterns stay anonymous and honest
     node test/research.test.js                                            */
const fs=require('fs'),os=require('os'),path=require('path');
let pass=0,fail=0;const ok=(v,w)=>{if(v){pass++;console.log('PASS '+w)}else{fail++;console.log('FAIL '+w)}};
(async()=>{
  const tmp=path.join(os.tmpdir(),'oh-research-'+process.pid+'.mjs');
  fs.writeFileSync(tmp,fs.readFileSync(path.join(__dirname,'..','worker','research.js'),'utf8'));
  const R=await import(tmp); fs.unlinkSync(tmp);
  ok(R.researchKey('BPC-157')===R.researchKey('bpc 157')&&R.researchKey('bpc 157')===R.researchKey('БПЦ 157'),'one key for the ways people type the same name');
  ok(R.researchKey('Омега 3')==='omeha3','Cyrillic folded to Latin');
  const row=(w,o)=>({metrics:JSON.stringify({sleep:{w,o}})});
  ok(R.pool([row(4,3)],30).enough===false&&!('people' in R.pool([row(4,3)],30)),'below 30 people: nothing, not even the count');
  const many=Array.from({length:30},(_,i)=>row(3+i%2,3));
  const p=R.pool(many,30);
  ok(p.enough&&p.people===30&&p.metrics.sleep.n===30&&Math.abs(p.metrics.sleep.w-3.5)<1e-9&&p.metrics.sleep.o===3,'at 30: the mean of each side and how many');
  ok(!src().includes('authorization'),'the research route reads no account token');
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
function src(){return fs.readFileSync(path.join(__dirname,'..','worker','research.js'),'utf8').toLowerCase().replace(/\/\*[\s\S]*?\*\//g,'')}
