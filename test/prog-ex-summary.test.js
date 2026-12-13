/* Analytics > Gym, "Progress by exercise" opens on a tap (Ivan, 13 Dec: "the list is very long — about 40
   exercises — it should open on tap").

   Closed (the default): four counts — rising, holding, falling, too few — and the first five rows; a button
   under them says how many there are. Opened: every row, grouped. The choice is kept across a reload (rule 8).
   The counts are checked against the rows of the opened list counted from the page; the owner's real Hevy
   export is imported so the list is the long one. Three iPhones, both languages, dark and light.
     node test/prog-ex-summary.test.js        (SHOTS=dir saves screenshots)                              */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
const SEED="ST.settings.exProgAll=true;viewSet('prog.exOpen',0);TAB='prog';NAV=[];render()";
(async()=>{
  for(const lang of['en','uk'])for(const vw of[[375,667],[390,844],[430,932]]){
    let P;try{P=await boot({lang,seed:'lifter',page:{viewport:{width:vw[0],height:vw[1]}}})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, tag=lang+' '+vw[0];
    await pg.evaluate(csv=>{importCommit([importInspect('workouts.csv',csv)],{});save()},CSV);
    const read=()=>pg.evaluate(()=>({rows:document.querySelectorAll('#progex [data-ex]').length,
      cells:['up','flat','down','new'].map(k=>+document.querySelector('#progex .pexsum [data-n="'+k+'"] b').textContent),
      btn:(document.querySelector('#progex .pextog')||{}).textContent||null,
      sx:document.documentElement.scrollWidth-innerWidth,
      byDir:['up','flat','down','new'].map(k=>document.querySelectorAll('#progex [data-dir="'+k+'"] [data-ex]').length)}));
    await t(tag+': closed — four counts and five rows; the button says how many; opened — every row, the counts agree with the rows',async()=>{
      await pg.evaluate(SEED);await pg.waitForTimeout(300);
      const c=await read();
      ok(c.rows===5,'closed list shows '+c.rows+' rows');
      const total=c.cells.reduce((a,b)=>a+b,0);
      ok(total>5,'the list is not long enough to test ('+total+')');
      ok(c.btn&&c.btn.indexOf(String(total))>=0,'the button does not name the count '+total+': '+c.btn);
      ok(c.sx<=0,'sideways scroll '+c.sx);
      await pg.evaluate("progExToggle()");await pg.waitForTimeout(150);
      const o=await read();
      ok(o.rows===total,'opened list shows '+o.rows+' of '+total);
      ok(JSON.stringify(o.byDir)===JSON.stringify(c.cells),'summary '+c.cells+' ≠ rows by group '+o.byDir);
    });
    await t(tag+': the list stays open — and closed — through a reload',async()=>{
      await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
      await P.screen("TAB='prog';NAV=[]",'#progex');
      ok((await read()).rows>5,'opened list closed itself after a reload');
      await pg.evaluate("progExToggle()");await pg.waitForTimeout(150);
      await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
      await P.screen("TAB='prog';NAV=[]",'#progex');
      ok((await read()).rows===5,'closed list opened itself after a reload');
    });
    if(process.env.SHOTS&&lang==='en'||process.env.SHOTS&&vw[0]===390)for(const th of['dark','light']){
      await pg.evaluate(th=>{setTheme&&setTheme(th)},th).catch(()=>{});
      await pg.evaluate("document.getElementById('progex').scrollIntoView()");await pg.waitForTimeout(200);
      await pg.screenshot({path:path.join(process.env.SHOTS,'ex-'+lang+'-'+vw[0]+'-'+th+'.png')});
    }
    ok0(P.clean(),tag);
    await P.close();
  }
  function ok0(c,tag){if(c){pass++;console.log('PASS '+tag+': nothing threw')}else{fail++;console.log('FAIL '+tag+': threw')}}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
