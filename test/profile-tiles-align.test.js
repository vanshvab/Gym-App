/* Profile 2xN tiles (QA 11 Dec, B3 no. 5): in one row of tiles the first line
   of every title starts at the same height and the bottom of every value line
   is the same height, +-1 px, even when one title wraps to two lines
   ("Your gym and your body"). Three iPhones, both languages. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  for(const lang of['en','uk'])for(const w of[375,390,430]){
    const P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:w,height:800}}});
    await t(lang+' '+w+': titles share a top and values share a bottom in each tile row',async()=>{
      await P.page.evaluate("TAB='me';NAV=[];render()");await P.page.waitForTimeout(400);
      const r=await P.page.evaluate(()=>{const tiles=[...document.querySelectorAll('.metiles .metile')];const rows={};
        tiles.forEach(x=>{const R=x.getBoundingClientRect(),b=x.querySelector('b').getBoundingClientRect(),s=x.querySelector(':scope>span:last-child').getBoundingClientRect(),k=Math.round(R.top);
          (rows[k]=rows[k]||[]).push({bt:b.top,sb:s.bottom,h:R.height,two:b.height>26})});
        return Object.values(rows)});
      ok(r.length>0,'no tiles');
      r.forEach((row,i)=>{if(row.length<2)return;
        const d=a=>Math.max(...a)-Math.min(...a);
        ok(d(row.map(x=>x.bt))<=1,'row '+i+': title tops differ by '+d(row.map(x=>x.bt)).toFixed(1)+' px');
        ok(d(row.map(x=>x.sb))<=1,'row '+i+': value bottoms differ by '+d(row.map(x=>x.sb)).toFixed(1)+' px')});
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
