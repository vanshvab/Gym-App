/* OVERHUMAN — Ivan, 7 Dec, three things "everywhere":
   1) numbers that are examples or last results (where a result is to be
      typed) must be dimmer — the logger's set 2 showed the plan's 20 and 10
      in its boxes exactly like numbers he had typed;
   2) tapping a field selects it;
   3) with the keyboard up the tab bar is gone.

   On every screen and sheet with a number field (the same list as
   keyboard-steady, plus the logger), light and dark, with the keyboard
   raised the way a home-screen iPhone app raises it (the window itself
   gets shorter — the case the tab bar used to survive):
     - the placeholder and a typed value are two different looks: the typed
       one at least 3:1 stronger in contrast against the placeholder colour
       and bolder;
     - a focused field with a value has all of it selected;
     - the tab bar is hidden from sight and from taps.
   And in the logger a number the app filled in (the plan's target, a
   warm-up, the set above) is the placeholder until typed over or ticked. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* [data-pad]: a number typed on the app's own pad (kit.js uiPadField). */
const NUM='input[inputmode="decimal"],input[inputmode="numeric"],input[type="number"],input[data-pad]';
const CASES=[
  {id:'logger',      go:"ST.settings.autoWarm=true;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));TAB='train';NAV=[{screen:'log',params:{}}];render()"},
  {id:'portion',     go:"NAV=[];openPortion(FOOD_BASE[0])"},
  {id:'measure',     go:"NAV=[];render();msSheet()"},
  {id:'goals',       go:"NAV=[];render();goalsSheet()"},
  {id:'new food',    go:"NAV=[];render();newFoodSheet({})"},
  {id:'quick add',   go:"NAV=[];render();quickAddSheet()"},
  {id:'activity',    go:"NAV=[];render();actSheet()"},
];
/* WCAG contrast between two CSS colours (alpha ignored: both are opaque here). */
const RATIO=(a,b)=>{const L=c=>{const m=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*m[0]+.7152*m[1]+.0722*m[2]};
  const x=L(a),y=L(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};

(async()=>{
  for(const scheme of ['light','dark']){
    const P=await boot({lang:scheme==='light'?'uk':'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:scheme}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    for(const C of CASES){
      const at=C.id+' · '+scheme;
      await pg.setViewportSize({width:390,height:844});
      await pg.evaluate(function(go){if(document.querySelector('#scrim .sheetc'))closeSheet();eval(go);render&&0},C.go);
      await pg.waitForTimeout(350);
      /* What runs for ever (a picture's place while it loads) has no end to be brought to. */
      await pg.evaluate(()=>document.getAnimations().forEach(a=>{if(a.effect&&a.effect.getComputedTiming().endTime!==Infinity)a.finish()}));
      /* A field that shows a hint (a placeholder) when there is one: that is where the two looks meet. */
      const sel=await pg.evaluate(function(q){const s=document.querySelector('#scrim .sheetc')?'#scrim ':'#view ';
        const all=[...document.querySelectorAll(q.split(',').map(x=>s+x).join(','))].filter(x=>x.getBoundingClientRect().height>0&&!x.readOnly&&!x.disabled);
        const e=all.find(x=>x.placeholder)||all[0];
        if(!e)return null;if(!e.id)e.id='__hv';return'#'+e.id},NUM);
      await t('a number field is there to check · '+at,async()=>ok(sel,'no number field — the case is out of date'));
      if(!sel)continue;
      await t('placeholder and typed value are two looks · '+at,async()=>{
        const r=await pg.evaluate(function(sel){const e=document.querySelector(sel),c=getComputedStyle(e),p=getComputedStyle(e,'::placeholder');
          return{tc:c.color,tw:+c.fontWeight,pc:p.color,pw:+p.fontWeight,ph:e.placeholder}},sel);
        /* A pre-filled suggestion (data-sug) is the other way a hint is shown. */
        if(!r.ph){const g=await pg.evaluate(function(sel){const e=document.querySelector(sel);if(!e.hasAttribute('data-sug'))return null;
            const a=getComputedStyle(e);const x={c:a.color,w:+a.fontWeight};e.removeAttribute('data-sug');const b=getComputedStyle(e);const y={c:b.color,w:+b.fontWeight};e.setAttribute('data-sug','');return{x,y}},sel);
          if(!g){console.log('  (no hint shown in this field — nothing to tell apart)');return}
          r.pc=g.x.c;r.pw=g.x.w;r.tc=g.y.c;r.tw=g.y.w}
        const k=RATIO(r.tc,r.pc);
        ok(k>=3,'typed '+r.tc+' and placeholder '+r.pc+' differ by only '+k.toFixed(2)+':1');
        ok(r.tw>=r.pw+200,'typed weight '+r.tw+' against placeholder '+r.pw);
      });
      await t('the keyboard up (home-screen app): the tab bar is gone, the focus selects all · '+at,async()=>{
        await pg.evaluate(function(sel){const e=document.querySelector(sel);if(!e.value){e.value='12';e.dispatchEvent(new Event('input',{bubbles:true}))}
          e.blur();e.focus({preventScroll:true})},sel);
        await pg.setViewportSize({width:390,height:844-336});await pg.waitForTimeout(500);
        await pg.evaluate(()=>document.getAnimations().forEach(a=>{if(a.effect&&a.effect.getComputedTiming().endTime!==Infinity)a.finish()}));
        const r=await pg.evaluate(function(sel){const e=document.querySelector(sel),tb=getComputedStyle(document.getElementById('tabbar'));
          return{kb:document.documentElement.classList.contains('kb'),hidden:tb.display==='none'||tb.visibility==='hidden',focused:document.activeElement===e,v:e.value}},sel);
        ok(r.focused,'the field lost the focus');
        ok(r.kb,'the keyboard was not noticed');
        ok(r.hidden,'the tab bar is still there over the keyboard');
        /* Selected all = the first key replaces it (a number input does not
           report its selection, so it is shown by typing). */
        await pg.keyboard.type('7');
        const v=await pg.evaluate(sel=>document.querySelector(sel).value,sel);
        ok(v==='7','typing after the focus did not replace '+r.v+': '+v);
        await pg.evaluate(()=>document.activeElement&&document.activeElement.blur());
      });
    }
    await pg.setViewportSize({width:390,height:844});
    await t('logger: what the app filled in is the placeholder until typed over or ticked · '+scheme,async()=>{
      const r=await pg.evaluate(async()=>{
        if(document.querySelector('#scrim .sheetc'))closeSheet();
        ST.settings.autoWarm=true;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));TAB='train';NAV=[{screen:'log',params:{}}];render();
        const en=ST.draft.entries[0], wi=en.sets.findIndex(s=>s.warm), si=en.sets.findIndex(s=>!s.warm);
        const box=id=>{const e=document.getElementById(id);return{v:e.value,p:e.placeholder}};
        const out={warm:wi>=0?[box('sw_0_'+wi),box('sr_0_'+wi)]:null,work:box('sw_0_'+si),stored:en.sets[si].w};
        setVal(0,si,'w','85');render();out.typed=box('sw_0_'+si);
        doneSet(0,wi>=0?wi:si);render();out.ticked=wi>=0?box('sw_0_'+wi):null;
        return out});
      ok(r.stored!==''&&r.stored!=null,'the plan put no weight in — the case is out of date');
      is(r.work,{v:'',p:String(r.stored)},'the plan\'s weight looks typed');
      if(r.warm){is(r.warm[0].v,'','a warm-up weight looks typed');is(r.warm[1].v,'','a warm-up rep count looks typed')}
      is(r.typed.v,'85','what was typed is not the value');
      if(r.ticked)ok(r.ticked.v!=='','a ticked set still shows its numbers as suggestions');
    });
    await t('nothing threw · '+scheme,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
