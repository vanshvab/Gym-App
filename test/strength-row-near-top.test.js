/* OVERHUMAN — the way into My strength is near the top of Analytics · Gym

   Usability review, 29 Dec: "how is my bench going" is the question asked most,
   and the row to My strength (record, pace and next goal per lift) sat about
   four screens down Analytics · Gym on iPhone 13, under the volume block, the
   trend chart and the period table. The exercise section now stands right
   under the analysis. Measured in the running app: the row starts within the
   first one and a half screens, in both languages. Red on the old order (~4).

     node test/strength-row-near-top.test.js                                   */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
(async()=>{
  for(const lang of ['uk','en']){
    const p=await boot({lang,seed:'lifter'});
    if(!p){console.log('SKIP no browser');console.log('0 passed, 1 failed');process.exit(1)}
    const pg=p.page;
    await pg.evaluate(()=>{setTab('prog');render()});await p.settled();
    /* the Gym tab of Analytics, through its own switch */
    const r=await pg.evaluate(()=>{const b=document.querySelector('button[onclick^="scopeSet(\'stats.scope\',\'gym\'"]');if(b)b.click();return!!b});
    must(r,'no Gym switch on Analytics');
    await p.settled();await pg.waitForTimeout(200);
    const y=await pg.evaluate(()=>{const b=document.querySelector('button[onclick="strengthOpen()"]');return b?b.getBoundingClientRect().top/innerHeight:null});
    await t(lang+': the My strength row starts within the first 1.5 screens of Analytics · Gym',()=>{
      ok(y!=null,'the row is not on the screen at all');
      ok(y<1.5,'it starts '+y.toFixed(1)+' screens down');
    });
    await t(lang+': no page errors',()=>ok(p.clean(),p.errors.join(' | ')));
    await p.close();
  }
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('0 passed, 1 failed');process.exit(1)});
