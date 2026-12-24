/* OVERHUMAN — a button whose words take two lines keeps them off its edges
   Ivan, 24 Dec, circled «Підключити пристрій або застосунок» on the empty Run screen: «Виправити». The shared button had
   no padding above and below, so a second line stood against its edge.
   Every button on every screen and sheet, at 320, 360 and 390 px, Ukrainian and
   English. Red when it has a face (a fill or a border), its words wrap and stand closer than 6 px to an edge,
   or when words run past its edge; with no face, past its sides by more than 4 px (a figure over a chart's narrow column is not a fault).
   A clamp (-webkit-line-clamp) and words cut with an ellipsis are not judged here; the layout lint has those.
     node test/button-lines.test.js [screen]    --all prints every button whose words wrap, red or not */
const {boot}=require('./probe.js');
const {SCREENS,SHEETS,CREW_SCREENS,CREW_SHEETS,CREW_OFF,LINT_CLOCK}=require('./layout-lint.test.js');
const WIDTHS=[320,360,390], NEAR=6, ALL=process.argv.includes('--all'), ONLY=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const LOOK=function(near){
  const clear=c=>c==='transparent'||/, 0\)$/.test(c)||/\/ 0\)$/.test(c), out=[];
  document.querySelectorAll('button,[role=button],a.btn,a.k-btn').forEach(b=>{
    const r=b.getBoundingClientRect(), s=getComputedStyle(b);
    if(!r.width||!r.height||s.visibility==='hidden'||b.closest('[inert],[aria-hidden=true]'))return;
    const face=!clear(s.backgroundColor)||s.backgroundImage!=='none'||(parseFloat(s.borderLeftWidth)>0&&!clear(s.borderLeftColor));
    const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT); let n, wraps=false, bad=null;
    while(n=w.nextNode()){
      const p=n.parentElement; if(!n.data.trim()||p.closest('svg'))continue;
      const ps=getComputedStyle(p); if(ps.visibility==='hidden'||ps.position==='absolute'||ps.overflow!=='visible'||ps.webkitLineClamp!=='none')continue;
      const g=document.createRange();g.selectNodeContents(n);
      const L=[...g.getClientRects()].filter(q=>q.width>1&&q.height>1); if(!L.length)continue;
      const two=Math.max(...L.map(q=>q.top))-Math.min(...L.map(q=>q.top))>4, m={t:Math.min(...L.map(q=>q.top))-r.top,b:r.bottom-Math.max(...L.map(q=>q.bottom)),l:Math.min(...L.map(q=>q.left))-r.left,r:r.right-Math.max(...L.map(q=>q.right))};
      wraps=wraps||two; let c=p,cut=false; while(c!==b){cut=cut||getComputedStyle(c).overflowX!=='visible';c=c.parentElement} if(cut)continue;
      const k=Math.min(m.t,m.b,m.l,m.r);
      if(face?k<-1||two&&k<near-.5:Math.min(m.l,m.r)<-4)bad=bad||m;
    }
    if(wraps||bad)out.push({k:(b.id?'#'+b.id:'.'+String(b.className).trim().split(/\s+/).slice(0,3).join('.'))+' «'+b.textContent.trim().replace(/\s+/g,' ').slice(0,60)+'»',bad:bad&&Object.entries(bad).map(x=>x[0]+Math.round(x[1])).join(' '),h:Math.round(r.height)});
  });
  return out;
};
(async()=>{
  let pass=0,fail=0;const t=(n,ok,why)=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+n+(ok?'':': '+why))};
  const walk=async lang=>{
    const P=await boot({lang,seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}}), pg=P.page, bad={}, wrap={}, broken=[], ids=[];
    await pg.addScriptTag({content:'window.__LOOK='+LOOK.toString()});
    await pg.addScriptTag({content:'window.__OFF='+require('fs').readFileSync(__dirname+'/fixtures/real/off-products.json','utf8')});
    /* the judge first: a wrapped label against the edge is seen, one with room is not */
    const judge=await pg.evaluate(near=>{const d=document.createElement('div');d.innerHTML='<button id="jb" style="width:90px;padding:0;background:#333;font-size:15px">Two words here wrap</button><button id="jg" style="width:90px;padding:8px;background:#333;font-size:15px">Two words here wrap</button>';
      document.body.append(d);const o=window.__LOOK(near).filter(x=>/^#j/.test(x.k)).map(x=>x.k.slice(0,3)+(x.bad?1:0));d.remove();return o.join()},NEAR);
    t('['+lang+'] the judge: words against the edge are seen, words with room are not',judge==='#jb1,#jg0',judge);
    for(const S of SCREENS.concat(CREW_SCREENS,SHEETS,CREW_SHEETS)){
      if(ONLY.length&&!ONLY.some(x=>S.id.includes(x)))continue;
      const sheet=S.id.startsWith('sheet:');
      try{
        await pg.evaluate(a=>{eval(a.off);if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
          if(SHEET)closeSheet();ST.settings.lang=a.lang;ST.settings.newDesign=false;eval(a.go);if(!a.sheet)render()},{go:S.go,sheet,off:CREW_OFF,lang});
        await pg.waitForTimeout(sheet?60:80);
        for(const w of WIDTHS){
          await pg.setViewportSize({width:w,height:844});
          for(const x of await pg.evaluate(n=>new Promise(z=>requestAnimationFrame(()=>z(window.__LOOK(n)))),NEAR)){
            wrap[x.k]=wrap[x.k]||S.id+' @'+w+' h'+x.h; if(x.bad)(bad[x.k]=bad[x.k]||{at:S.id,by:x.bad,w:new Set()}).w.add(w)}
        }
        ids.push(S.id);
        if(sheet)await pg.evaluate(()=>{if(SHEET)closeSheet()});
      }catch(e){broken.push(S.id+' '+String(e.message).split('\n')[0].slice(0,90))}
    }
    await P.close();
    if(ALL)Object.keys(wrap).sort().forEach(k=>console.log('  wraps '+lang+' '+k+'  '+wrap[k]));
    Object.keys(bad).sort().forEach(k=>console.log('  '+lang+' '+k+'  '+bad[k].at+' @'+[...bad[k].w].join('/')+'  '+bad[k].by));
    t('['+lang+'] '+ids.length+' screens and sheets opened, the empty Run among them',!broken.length&&(ONLY.length||ids.length>200&&ids.includes('nd-sport-run')),broken.slice(0,3).join(' ; ')||ids.length);
    t('['+lang+'] no button holds its words against its edge',!Object.keys(bad).length,Object.keys(bad).length+' buttons, listed above');
  };
  try{await Promise.all(['uk','en'].map(walk))}catch(e){t('the walk ran',false,String(e.message).split('\n')[0])}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
