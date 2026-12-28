/* OVERHUMAN — on a computer a chart and a set table keep a phone's proportions

   Ivan, 28 Dec: «якість таблиці надто маштабовані, якісь нормальні». What he saw, measured on main at 1440 px:
   a chart drawn on a 320-unit box and stretched to a 650 px card printed its axis at 24 px (12 units × 2) and its
   line 4 px thick, against 11–12 px on the phone; and in the workout the weight and the reps stood 290 px apart in
   280 px fields, «90» in the middle of each.

     1. Every chart with words on Weight trend, Progress to goal, an exercise's card and Analytics: no word is drawn
        larger than 12 units × 1.15 = 13.8 px (a phone's 358 px card on a 320 box is ×1.12), and none smaller than
        it was drawn (×1). Its lines keep a phone's thickness (non-scaling stroke).
     2. The phone is untouched: at 390 px no chart is marked and no word carries a size of its own.
     3. Narrowing back to a phone takes the sizes off again.
     4. The workout at 1440: the weight field is at most 156 px wide and the reps field sits right beside it.

     node test/desk-fit.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+String(e&&e.message||e).split('\n')[0])}};
const ok=(c,m)=>{if(!c)throw new Error(m||'not ok')};
const SCR={'weight trend':"NAV=[{screen:'wtrend',params:{}}]",'progress to goal':"NAV=[{screen:'wgoal',params:{}}]",
  exercise:"NAV=[{screen:'exercise',params:{id:'s_bench_press'}}]",analytics:"NAV=[];TAB='prog'"};
const {SCREENS}=require('./sweep.js');
/* The sweep's own way into each screen where it has one, so a renamed route is caught there, not guessed here. */
for(const [n] of Object.entries(SCR)){const s=SCREENS.find(x=>x[0]===n);if(s)SCR[n]=s[1]}
/* The largest and smallest word of every chart in #view, as drawn on screen, with its drawn size in units. */
const WORDS=()=>[...document.querySelectorAll('#view svg[viewBox]')].filter(s=>s.querySelector('text')&&s.getBoundingClientRect().width>120).map(s=>{
  const vb=s.viewBox.baseVal,r=s.getBoundingClientRect(),k=Math.min(r.width/vb.width,r.height/vb.height);
  const sz=[...s.querySelectorAll('text')].map(x=>({px:parseFloat(getComputedStyle(x).fontSize)*k,u:+(x.dataset.dkfs||parseFloat(x.getAttribute('font-size'))||parseFloat(getComputedStyle(x).fontSize))}));
  return{k,max:Math.max(...sz.map(z=>z.px/z.u)),min:Math.min(...sz.map(z=>z.px/z.u)),own:[...s.querySelectorAll('text')].some(x=>x.style.fontSize),fit:s.classList.contains('dkfit'),
    stroke:[...s.querySelectorAll('path,line')].map(x=>getComputedStyle(x).vectorEffect)[0]}});

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-21T17:30:00',page:{viewport:{width:1440,height:900},colorScheme:'dark',reducedMotion:'reduce'}});
  if(!P){console.log('FAIL no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page;
  const go=async js=>{await p.evaluate(new Function(js+';ST.planDraft=null;render();scrollTo(0,0)'));await p.waitForTimeout(400)};
  let stretched=0;
  for(const [n,js] of Object.entries(SCR)){
    await p.setViewportSize({width:1440,height:900});await go(js);
    const w=await p.evaluate(WORDS);
    stretched+=w.filter(x=>x.k>1.3).length;
    await t(n+' at 1440: no chart word over 1.15× its drawn size, none under 1×, lines a phone\'s thickness',async()=>{
      ok(w.length,'premise: a chart with words');
      const bad=w.filter(x=>x.max>1.151||x.min<0.999||(x.k>1.15&&x.stroke!=='non-scaling-stroke'));
      ok(!bad.length,JSON.stringify(bad.map(x=>({k:+x.k.toFixed(2),max:+x.max.toFixed(2),min:+x.min.toFixed(2),stroke:x.stroke}))))});
    await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);
    await t(n+' narrowed to 390: the sizes come off again',async()=>{const v=await p.evaluate(WORDS);ok(v.every(x=>!x.own&&!x.fit),JSON.stringify(v))});
    await go(js);
    await t(n+' drawn at 390: untouched',async()=>{const v=await p.evaluate(WORDS);ok(v.length&&v.every(x=>!x.own&&!x.fit),JSON.stringify(v))});
  }
  await t('premise: at 1440 the charts are stretched past a phone\'s ×1.15, so the rule had something to do',async()=>ok(stretched>=3,stretched));

  await p.setViewportSize({width:1440,height:900});
  await go((SCREENS.find(x=>x[0]==='log: mini-sets')||[])[1]);
  await t('the workout at 1440: the weight field at most 156 px, the reps beside it',async()=>{
    const r=await p.evaluate(()=>{const row=[...document.querySelectorAll('#view .setrow')].find(x=>x.querySelectorAll('input').length>=2);if(!row)return null;
      const [a,b]=[...row.querySelectorAll('input')].map(x=>x.getBoundingClientRect());return{w:a.width,gap:b.left-a.right,dk:document.body.classList.contains('dk-work')}});
    ok(r&&r.dk,'premise: the workout laid out for a computer '+JSON.stringify(r));ok(r.w<=156.5&&r.gap<=12,JSON.stringify(r))});
  await t('no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
