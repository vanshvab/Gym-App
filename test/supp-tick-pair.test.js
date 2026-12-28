/* OVERHUMAN — the supplement card's answer per row (ui/screen-supps.js suppCard)

   Regression: «supplement ✕/✓ were two mismatched grey circles». Ivan, 20 Dec: «Коли є supplements, в тебе є
   хрестики і галочки, і вони дуже погано виглядають» — a 32 px grey circle beside a 40 px grey circle, six blobs
   down three rows. He chose variant B: one segmented pair [✕ | ✓] where only the answer given lights up.
   Checked on the drawn card, in the running app:
     the two halves sit in ONE strip, each the same size and a full 44 px tap (CLAUDE.md, Design);
     neither half is a circle, and an unanswered half carries no fill of its own (the strip is the one grey);
     taken lights ✓ in --ok, skipped lights ✕ in --bad, the other half stays unlit;
     behaviour as before: the lit half tapped again clears the answer, the other half switches it;
     VoiceOver names: the strip and both halves, English and Ukrainian.

     node test/supp-tick-pair.test.js                                      */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ashwagandha left the ready list on 24 Dec: here is somebody's entry from before, as suppAdd stored it */
const STATE="['creatine','zma'].forEach(function(i){if(!suppHas(i))suppAdd(i)});"+
  "suppEdit().stack.push({id:'ashwagandha',dose:'300 mg',time:'22:00',days:'all',auto:true});"+
  "suppMark('creatine',today(),true);suppMark('zma',today(),false);";
/* what the page draws for a row: sizes, radii, fills, colours, names */
function rows(){
  const cs=e=>getComputedStyle(e), box=e=>e.getBoundingClientRect();
  const root=cs(document.documentElement);
  const tok=n=>{const d=document.createElement('i');d.style.color='var('+n+')';document.body.appendChild(d);const c=cs(d).color;d.remove();return c};
  return{ok:tok('--ok'),bad:tok('--bad'),rows:[...document.querySelectorAll('.spcard .sprow')].map(function(r){
    const g=r.querySelector('.spseg'),no=r.querySelector('.spno'),ck=r.querySelector('.spck');
    const half=b=>({w:Math.round(box(b).width),h:Math.round(box(b).height),r:cs(b).borderRadius,bg:cs(b).backgroundColor,c:cs(b).color,
      name:b.getAttribute('aria-label'),on:b.getAttribute('aria-pressed'),inG:!!(g&&g.contains(b))});
    return{id:(r.querySelector('.spname').getAttribute('onclick').match(/'(\w+)'/)||[])[1],
      group:g?g.getAttribute('aria-label'):null,groupBg:g?cs(g).backgroundColor:null,no:half(no),ck:half(ck)}})};
}
const clear='rgba(0, 0, 0, 0)';
(async()=>{
  for(const lang of ['en','uk'])for(const theme of ['dark','light']){
    const p=await boot({lang,seed:'lifter',clock:'2026-12-20T23:50:00',page:{colorScheme:theme},
      state:"ST.settings.theme='"+theme+"';applyTheme();"+STATE});
    if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const card=()=>p.screen("TAB='food';NAV=[];FDAY=null",'.spcard .sprow');
    await card();
    const d=await p.page.evaluate(rows);
    must(d.rows.length===3,'three supplements on the card, got '+d.rows.length);
    const by=id=>d.rows.find(x=>x.id===id);
    const tag=' ['+lang+' '+theme+']';

    await t('supplement ✕/✓ were two mismatched grey circles: one strip, two equal 44 px halves'+tag,async()=>{
      d.rows.forEach(function(r){
        is([r.no.inG,r.ck.inG],[true,true],r.id+': both halves in one strip');
        is([r.no.w,r.no.h,r.ck.w,r.ck.h],[44,44,44,44],r.id+': ✕ and ✓ the same size, a full tap');
        if(/50%/.test(r.no.r)||/50%/.test(r.ck.r))throw new Error(r.id+': a half is still a circle');
        is(r.no.r,r.ck.r,r.id+': one radius for both halves');
        if(r.groupBg===clear)throw new Error(r.id+': the strip has no surface of its own');
      });
    });
    await t('an unanswered row: neither half lit, no grey blobs on the strip'+tag,async()=>{
      const r=by('ashwagandha');
      is([r.no.on,r.ck.on],['false','false']);
      is([r.no.bg,r.ck.bg],[clear,clear],'an unlit half carries no fill of its own');
    });
    await t('taken lights ✓ in ok; skipped lights ✕ in bad, the other half unlit'+tag,async()=>{
      const a=by('creatine'),b=by('zma');
      is([a.ck.on,a.ck.bg,a.no.bg],['true',d.ok,clear],'taken');
      is([b.no.on,b.no.c,b.ck.bg],['true',d.bad,clear],'skipped');
      if(b.no.bg===clear)throw new Error('the skipped half is not lit');
    });
    await t('names for VoiceOver come from strings'+tag,async()=>{
      const r=by('creatine');
      is([r.group,r.no.name,r.ck.name],lang==='en'?['Taken or skipped','Skipped','Taken']:['Прийнято чи пропущено','Пропущено','Прийнято']);
    });
    if(lang==='en'&&theme==='dark'){
      await t('the lit half tapped again clears; the other half switches (behaviour unchanged)'+tag,async()=>{
        const tap=async(id,cls)=>{await p.page.evaluate(a=>[...document.querySelectorAll('.spcard .sprow')].find(r=>r.querySelector('.spname').getAttribute('onclick').indexOf("'"+a.id+"'")>=0).querySelector('.spseg .'+a.cls).click(),{id,cls});await p.page.waitForTimeout(80)};
        const st=id=>p.page.evaluate(i=>{const v=suppTaken(i,today());return v==null?'unanswered':v},id);
        await tap('creatine','spck'); is(await st('creatine'),'unanswered','taken tapped again');
        await tap('zma','spck'); is(await st('zma'),true,'skipped switched to taken');
        await tap('ashwagandha','spno'); is(await st('ashwagandha'),false,'unanswered → skipped');
        await card();
        const r=(await p.page.evaluate(rows)).rows.find(x=>x.id==='ashwagandha');
        is([r.no.on,r.ck.on],['true','false'],'drawn as skipped');
      });
    }
    await t('nothing threw'+tag,async()=>{if(!p.clean())throw new Error(p.errors.join(' ; '))});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
