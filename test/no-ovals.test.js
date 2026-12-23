/* OVERHUMAN — nothing on a screen is an oval or a circle
   Ivan, 23 Dec: «ми не використовуємо овали та кола, лише прямокутиники з заокругленими кутами».
   Every painted box of 12 px and more on every screen and sheet: its corner is under 45 % of its short side.
   Not judged: the spinner (it turns), drawings (svg: rings, charts, icons), lines and dots under 12 px.
     node test/no-ovals.test.js            --report prints what it found, by selector */
const {boot}=require('./probe.js');
const {SCREENS,SHEETS,CREW_SCREENS,CREW_SHEETS,CREW_OFF,LINT_CLOCK}=require('./layout-lint.test.js');
const ROUND=function(){
  const out={},num=(v,w,h)=>/%/.test(v)?parseFloat(v)/100*Math.min(w,h):parseFloat(v)||0;
  const see=(e,ps)=>{
    const s=getComputedStyle(e,ps);let w,h;
    if(ps){if(!s.content||s.content==='none'||s.content==='normal')return;w=parseFloat(s.width);h=parseFloat(s.height)}else{w=e.offsetWidth;h=e.offsetHeight}
    if(!(Math.min(w,h)>=12)||s.visibility==='hidden')return;
    const clear=c=>c==='transparent'||/, 0\)$/.test(c)||/\/ 0\)$/.test(c);
    const pic=e.tagName==='IMG'||e.tagName==='VIDEO';
    if(!pic&&clear(s.backgroundColor)&&s.backgroundImage==='none'&&!(parseFloat(s.borderTopWidth)>0&&!clear(s.borderTopColor))&&s.boxShadow==='none')return;
    const r=Math.min(...['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius'].map(k=>num(s[k].split(' ')[0],w,h)));
    if(r<0.45*Math.min(w,h))return;
    const k=e.tagName.toLowerCase()+'.'+String(e.className.baseVal||e.className||'').trim().split(/\s+/).slice(0,3).join('.')+(ps||'');
    out[k]=Math.round(w)+'x'+Math.round(h)+' r'+Math.round(r);
  };
  document.querySelectorAll('body *').forEach(e=>{if(e.closest('svg')||e.closest('.k-spin'))return;if(!e.offsetWidth)return;see(e);see(e,'::before');see(e,'::after')});
  return out;
};
(async()=>{
  let P;try{P=await boot({lang:'en',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}})}catch(e){}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page,found={};let n=0;
  await pg.addScriptTag({content:'window.__ROUND='+ROUND.toString()});
  await pg.addScriptTag({content:'window.__OFF='+require('fs').readFileSync(__dirname+'/fixtures/real/off-products.json','utf8')});
  for(const S of SCREENS.concat(CREW_SCREENS,SHEETS,CREW_SHEETS)){
    const sheet=S.id.startsWith('sheet:');
    try{
      await pg.evaluate(a=>{eval(a.off);if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
        if(SHEET)closeSheet();ST.settings.lang='en';ST.settings.newDesign=false;eval(a.go);if(!a.sheet)render()},{go:S.go,sheet,off:CREW_OFF});
      await pg.waitForTimeout(sheet?60:100);
      const v=await pg.evaluate(()=>window.__ROUND());n++;
      Object.keys(v).forEach(k=>{if(!found[k])found[k]=v[k]+'  '+S.id});
      if(sheet)await pg.evaluate(()=>{if(SHEET)closeSheet()});
    }catch(e){found['broken '+S.id]=String(e.message).slice(0,80)}
  }
  await P.close();
  const k=Object.keys(found).sort();
  k.forEach(x=>console.log('  '+x+'  '+found[x]));
  const ok=!k.length&&n>200;
  console.log((ok?'PASS':'FAIL')+' no oval and no circle on '+n+' screens and sheets');
  console.log('\n'+(ok?1:0)+' passed, '+(ok?0:1)+' failed');process.exit(ok?0:1);
})();
