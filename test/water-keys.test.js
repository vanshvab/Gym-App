/* OVERHUMAN — the water card and its settings sheet, on keys (CLAUDE.md rule 0).

   Before: the screen was written in Ukrainian and tr() turned it into English.
   Now every text is a key with English first. What a person reads, worked out by hand:
     the card title is "Water" / "Вода";
     the sheet, goal 2950 ml, a goal of his own: "In force now: 2,950 ml (yours)" /
       "Зараз у силі: 2 950 мл (твоя)" (the number through Intl);
     no goal of his own: "(the reference)" / "(орієнтир)".
   A sentence is one key: no source line may hold a Cyrillic literal, and the
   in-force line is not three pieces glued.  Boots through test/probe.js. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};

(async()=>{
  await t('the screen has no Cyrillic literal left, and the in-force line is one key',()=>{
    const src=fs.readFileSync(path.join(__dirname,'..','public/js/ui/screen-water.js'),'utf8');
    ok(!/[Ѐ-ӿ]/.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'')),'Cyrillic in screen-water.js');
    ok(/water\.inForceYours/.test(src)&&/water\.inForceHint/.test(src),'in-force line keys');
  });
  for(const [lang,title,yours,hint] of [
    ['en','Water','In force now: 2,950 ml (yours)','In force now: 2,950 ml (the reference)'],
    ['uk','Вода','Зараз у силі: 2 950 мл (твоя)','Зараз у силі: 2 950 мл (орієнтир)']]){
    await t(lang+': card title and the in-force line',async()=>{
      const p=await boot({lang,seed:'lifter',state:"setWaterOn(true);setWaterGoal(2950);setWaterServe(250);"});
      if(!p){console.log('SKIP no browser');return}
      await p.screen("TAB='food';NAV=[];FDAY=null",'.wcard');
      const head=await p.page.evaluate(()=>document.querySelector('.wcard .wttl')?.textContent.trim());
      ok(head===title,'title '+head);
      await p.screen("waterOpen()",'.wscr');   // the goal and its basis: the water screen behind the gear since 14 Dec
      const norm=s=>s.replace(/[  ]/g,' ');
      const txt=norm(await p.page.evaluate(()=>document.querySelector('.wscr').textContent));
      ok(txt.includes(norm(yours))||txt.includes(norm(yours).replace(' ',' ')),lang+' sheet: '+txt.slice(0,300));
      await p.page.evaluate('setWaterGoal(0);render()');
      const t2=norm(await p.page.evaluate(()=>document.querySelector('.wscr').textContent));
      ok(!/[Ѐ-ӿ]/.test(t2)||lang==='uk','Cyrillic in the English sheet');
      ok(t2.includes(lang==='en'?'(the reference)':'(орієнтир)'),'hint line: '+t2.slice(0,200));
    });
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
