/* OVERHUMAN — what is said about a marked place is what is done with it

   24 Dec: the line under «Mark the whole place» promised «Every movement that loads it is left out», and the filter
   (domain/avoid.js) takes out only movements by their main muscles. With a shoulder, an elbow or a wrist marked the
   bench press stayed, and nothing said so. A person with an injury relies on that sentence.

   By hand, from anatomy: the bench press trains the chest and loads the shoulder, the elbow and the wrist; the overhead
   press is the shoulder's own work, the barbell curl the elbow's (biceps). So with each place marked the bench press is
   still offered, and every text about the mark must say that such movements stay, name the muscles it goes by, and never
   say that all or every movement that loads the place is gone. No text speaks as «I».

     node test/pain-words.test.js                                                                          */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const ok=(c,m)=>{if(!c)throw new Error(m)};
const MUS={en:{shoulder:['side delts','front delts','rear delts','rotator cuff'],elbow:['triceps','biceps'],knee:['quads']},
  uk:{shoulder:['середні дельти','передні дельти','задні дельти','ротатори плеча'],elbow:['трицепс','біцепс'],knee:['квадрицепс']}};
const STAYS={en:/\bstay\b/i,uk:/лишається|лишитись|лишаються/i};
const ALL={en:/\b(every|all|any) (movement|exercise)s? that loads?|route around what loads|everything for this place/i,uk:/усі вправи, що|всі вправи, що|обійду|обходжу все|обходить ті рухи/i};
const ME={en:/\bI\b|\bI'll\b|\bmy\b/,uk:/(^|[^а-яіїєґ])(я|обійду|обходжу|запишу|триматиму|пропонуватиму|додаю|прибираю)(?![а-яіїєґ])/i};

(async()=>{
  await Promise.all(['en','uk'].map(async lang=>{
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:320,height:640},isMobile:true,hasTouch:true}});
    if(!P){fail++;console.log('FAIL no browser');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    const said=(what,s,area)=>{
      ok(s&&s.length>10&&!/\{\w+\}|avoid\.|mus\.name/.test(s),what+' is not a sentence: '+s);
      ok(!ALL[lang].test(s),what+' promises too much: '+s);ok(!ME[lang].test(s),what+' speaks as I: '+s);
      if(area)MUS[lang][area].forEach(m=>ok(s.toLowerCase().includes(m),what+' does not name '+m+': '+s));
      ok(STAYS[lang].test(s),what+' does not say what stays: '+s)};
    await t(lang+': the filter goes by main muscles: the bench press stays with a shoulder, an elbow or a wrist marked',async()=>{
      const r=await ev(()=>{const o={};['shoulder','elbow','wrist'].forEach(a=>{ST.profile.inj=[{area:a,how:'tweak',since:today(),off:[]}];o[a]=['s_bench_press','s_overhead_press','s_barbell_curl'].map(id=>!!bodyBlocked(id))});ST.profile.inj=[];return o});
      ok(JSON.stringify(r)===JSON.stringify({shoulder:[false,true,false],elbow:[false,false,true],wrist:[false,false,false]}),JSON.stringify(r))});
    await t(lang+': a torn place takes the neighbours too: the bench press goes with a torn shoulder',async()=>{
      ok(await ev(()=>{ST.profile.inj=[{area:'shoulder',how:'tear',since:today(),off:[]}];const b=!!bodyBlocked('s_bench_press');ST.profile.inj=[];return b}),'it stayed')});
    await t(lang+': «It hurts» in the workout says which movements go and that the rest stay',async()=>{
      await ev(()=>{NAV=[];const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.entries=ST.draft.entries.slice(0,1);ST.draft.entries[0].exId='s_overhead_press';openLog();go('hurt',{ei:0})});
      await pg.waitForSelector('[onclick^="hurtPlace("]');
      said('the row',await ev(()=>document.querySelector('[onclick^="hurtPlace("]').innerText),'shoulder');
      ok(!ME[lang].test(await ev(()=>document.querySelector('.k-screen').innerText)),'the screen speaks as I');
      const cut=await ev(()=>[...document.querySelectorAll('.k-screen p,.k-screen span')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.slice(0,40)));ok(!cut.length,'cut short: '+cut);
      ok(await ev(()=>document.documentElement.scrollWidth<=innerWidth),'wider than 320 px')});
    await t(lang+': Profile says it for every answer, and under the list',async()=>{
      for(const how of ['tweak','tear','dx'])for(const area of ['shoulder','elbow','knee']){
        const s=await ev(([how,area])=>{ST.profile.inj=[{area,how,since:today(),off:[]}];gymSheet();const e=[...document.querySelectorAll('#scrim .card.flat')].pop();const s=e.querySelector('p.dim').innerText;closeSheet();return s},[how,area]);
        said(how+' '+area,s,area)}
      said('the last lines',await ev(()=>{gymSheet();const s=[...document.querySelectorAll('#scrim .sheet>p, #scrim p')].pop().innerText;closeSheet();return s}))});
    await t(lang+': «Where does it hurt?» and the old mark made by one movement say the same',async()=>{
      said('the hint',await ev(()=>{painSheet();const s=document.querySelector('#scrim p').innerText;closeSheet();return s}));
      const w=await ev(()=>{ST.profile.inj=[{area:'elbow',since:today(),off:['s_barbell_curl']}];const d=document.createElement('div');d.innerHTML=injWideHtml(0,'gym');ST.profile.inj=[];return d.querySelector('p').textContent});
      ok(!ALL[lang].test(w)&&!ME[lang].test(w)&&MUS[lang].elbow.every(m=>w.toLowerCase().includes(m)),w)});
    await t(lang+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
