/* A section title touched its card (Ivan, 11 Dec, More, light, English: "Data"
   sat on "Connections" with no gap while the cards above had a normal one).
   A title above a list needs a real gap below it, never zero or overlapping,
   on every screen of More and Health, three iPhones, both languages, both
   themes. Driven through the real app. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const SCREENS=[['more',"TAB='me';NAV=[];render()"],['connect',"TAB='me';NAV=[];go('connect')"],['dataio',"TAB='me';NAV=[];go('dataio')"],['health',"TAB='health';NAV=[];render()"]];
(async()=>{
  for(const lang of['en','uk'])for(const th of['light','dark'])for(const vw of[[375,667],[390,844],[430,932]]){
    let P;try{P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:vw[0],height:vw[1]},colorScheme:th},state:"ST.settings.newDesign=true;ST.settings.theme='"+th+"';"})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    for(const s of SCREENS)await t(lang+' '+th+' '+vw[0]+' '+s[0]+': a section title has a gap above its card',async()=>{
      const bad=await pg.evaluate(c=>{eval(c);return null},s[1]).then(()=>pg.waitForTimeout(250)).then(()=>pg.evaluate(()=>{
        const out=[];
        document.querySelectorAll('.k-sec,.sectitle').forEach(h=>{
          const n=h.nextElementSibling;if(!n||!h.offsetParent)return;
          const a=h.getBoundingClientRect(),b=n.getBoundingClientRect(),gap=b.top-a.bottom;
          if(gap<4)out.push((h.textContent.trim().slice(0,20))+' gap '+Math.round(gap*10)/10)});
        return out}));
      ok(bad.length===0,bad.join('; '));
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
