/* OVERHUMAN — every (i) is one icon, on the middle of its line, 44 px to tap

   What the lifter saw: the (i) after a term stood crooked — a slanted
   Georgia "i" in a circle, nudged up a pixel, sitting below or above the
   words beside it depending on where it was. And there were five of them:
   a circle span after a term, a circle inside a term button, a grey 30 px
   round button, a row's end mark and an "i" in an <em> on the recovery card.

   Now there is one, kit.js uiInfo / uiInfoGlyph, drawn from icons.js.
   Through the running app (test/probe.js), on the shared lifter fixture, in
   both languages, on every screen that has one:
     · there is no drawn letter "i" left: no element whose own text is "i";
     · every glyph is the icon from icons.js (an <svg> in .k-ig);
     · every glyph's centre is on the centre of its line of text, ±1 px — the
       line being the text right before it in the same line (a Range over its
       last character: the box the font gives that letter, whose middle is the
       middle of the line);
     · every (i) that is a control is at least 44 × 44 px;
     · taking an (i) out does not change the height of the line it is in, nor
       move the word before it — the target is pulled in by its margins.

     node test/info-icon.test.js                                          */
const {boot}=require('./probe.js');

let pass=0,fail=0;
const ok=(cond,what,detail)=>{if(cond){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+(detail?' — '+detail:''))}};

/* Screens where an (i) is drawn, with the selector that proves the screen
   is the one meant (never matched by its words). */
const SCREENS=[
  {id:'log',      go:"NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))", sel:'.logbar'},
  {id:'tab-train',go:"NAV=[];TAB='train'", sel:'.sechead'},
  {id:'tab-prog', go:"NAV=[];TAB='prog'", sel:'#progvol'},
  {id:'mesoEdit', go:"NAV=[{screen:'mesoEdit',params:{id:ST.mesos.find(m=>m.active).id}}]", sel:'.vchart'},
  {id:'ex',       go:"NAV=[{screen:'ex',params:{id:'s_bench_press'}}]", sel:'.exhero'},
  {id:'learn',    go:"NAV=[{screen:'learn'}]", sel:'.k-screen,.lrn,main'},
];

/* Measured in the page for every glyph on the screen. */
const MEASURE=`(function(){
  const out={legacy:[],glyphs:[],taps:[],lines:[]};
  document.querySelectorAll('body *').forEach(e=>{
    const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
    const r=e.getBoundingClientRect();
    if(own==='i'&&r.width>0)out.legacy.push(e.tagName+'.'+e.className);
  });
  /* The text right before a node, in document order, inside the same block. */
  const prevText=(node,stop)=>{
    const w=document.createTreeWalker(stop,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.textContent.trim()?1:3});
    let last=null,n;while((n=w.nextNode())){if(node.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_PRECEDING)last=n;else break}
    return last};
  document.querySelectorAll('.k-ig').forEach(g=>{
    const gr=g.getBoundingClientRect(); if(gr.width<1||gr.height<1)return;
    const svg=g.querySelector('svg');
    const block=g.closest('p,li,div,button,label,h1,h2,h3,span.recn')||g.parentElement;
    const t=prevText(g,block);
    let mid=null,where=block.className;
    if(t){const s=t.textContent.replace(/\\s+$/,'');const rg=document.createRange();rg.setStart(t,Math.max(0,s.length-1));rg.setEnd(t,s.length);
      const rr=[...rg.getClientRects()].pop(); if(rr&&Math.abs(rr.top-gr.top)<40)mid=(rr.top+rr.bottom)/2}
    out.glyphs.push({where,svg:!!svg,d:mid==null?null:+(((gr.top+gr.bottom)/2)-mid).toFixed(2),txt:t?t.textContent.trim().slice(-12):''});
  });
  document.querySelectorAll('.k-info').forEach(b=>{
    const r=b.getBoundingClientRect(); if(r.width<1)return;
    out.taps.push({w:r.width,h:r.height,where:b.parentElement.className});
    const par=b.parentElement, cs=getComputedStyle(par);
    if(/flex|grid/.test(cs.display))return;              /* a flex row is sized by its tallest item, checked by the lint */
    const t=prevText(b,par);
    const before=par.getBoundingClientRect().height, tr0=t?(()=>{const rg=document.createRange();rg.selectNodeContents(t);return rg.getBoundingClientRect().left})():0;
    b.style.display='none';
    const after=par.getBoundingClientRect().height, tr1=t?(()=>{const rg=document.createRange();rg.selectNodeContents(t);return rg.getBoundingClientRect().left})():0;
    b.style.display='';
    out.lines.push({where:par.className,dh:+(before-after).toFixed(2),dx:+(tr0-tr1).toFixed(2)});
  });
  return out})()`;

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',page:{isMobile:true,hasTouch:true}});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    let seen=0;
    for(const s of SCREENS){
      const tag=lang+' '+s.id+': ';
      await a.screen(s.go,s.sel);
      await a.page.evaluate(()=>document.fonts.ready);
      const m=await a.page.evaluate(MEASURE);
      seen+=m.glyphs.length;
      ok(!m.legacy.length,tag+'no drawn letter "i" left',m.legacy.join(', '));
      if(!m.glyphs.length){console.log('     ('+s.id+' has no (i) in '+lang+')');continue}
      ok(m.glyphs.every(g=>g.svg),tag+'every (i) is the icon from icons.js ('+m.glyphs.length+')');
      const off=m.glyphs.filter(g=>g.d!=null&&Math.abs(g.d)>1);
      const measured=m.glyphs.filter(g=>g.d!=null).length;
      ok(measured>0&&!off.length,tag+'every (i) sits on the middle of its line, ±1 px ('+measured+' measured)',
        off.slice(0,4).map(g=>g.where+' after "'+g.txt+'" '+g.d).join(' | '));
      const small=m.taps.filter(t=>t.w<44-0.5||t.h<44-0.5);
      ok(!small.length,tag+'every (i) control is at least 44 × 44 px ('+m.taps.length+')',small.slice(0,3).map(t=>t.where+' '+t.w+'×'+t.h).join(' | '));
      const moved=m.lines.filter(l=>Math.abs(l.dh)>0.5||Math.abs(l.dx)>0.5);
      ok(!moved.length,tag+'an (i) changes neither its line\'s height nor the word before it ('+m.lines.length+' in running text)',
        moved.slice(0,3).map(l=>l.where+' dh '+l.dh+' dx '+l.dx).join(' | '));
    }
    ok(seen>=8,lang+': (i)s were found to measure across the screens',String(seen));
    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
