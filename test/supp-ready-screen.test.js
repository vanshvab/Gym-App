/* OVERHUMAN — a supplement of the ready list on its own card, through the running app with a real reload.

   Ivan, 28 Dec 2026, of the picture: «Окей, добре. Прийнято». Done here the way he would, in both languages: magnesium is
   added from the list, its card opened by the name on the day card, 2 capsules at 08:30, a second hour with half a
   tablespoon, Mondays and Fridays, a name and a note. Expected, by hand: Save comes with the first change; everything is
   there after a reload; the day card shows the name, the amount and both hours; a typed, unsaved change survives the page
   closing; 300 mg gets one line with 250 mg; "Set it back" and "Remove" ask first; the last line of the page scrolls
   clear of the tab bar on a small phone. Through test/probe.js.
     node test/supp-ready-screen.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m?m+': ':'')+'got '+x+' want '+y)}
const yes2=async p=>{await p.page.click('#scrim .btn.danger');await p.page.waitForTimeout(500)};
(async()=>{
for(const [lang,w,h] of [['uk',390,844],['en',375,667]]){
  const uk=lang==='uk', n=x=>lang+' '+w+': '+x;
  const p=await boot({lang,seed:'lifter',clock:'2026-12-28T07:20:00',state:"ST.profile.born=1990;ST.profile.bday='1990-05-05';ST.supps={stack:[],log:{},custom:[]};",page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const $=(f,a)=>p.page.evaluate(f,a), card="closeSheet();NAV=[];TAB='food';FDAY=null";
  const pick=(id,v)=>$(([id,v])=>{document.getElementById(id).value=v;soPicked(id)},[id,v]);
  const saveOn=()=>$(()=>!document.querySelector('[data-save]').classList.contains('k-idle'));
  await p.screen(card,'.spcard,.spempty');
  await t(n('the card before adding: the usual amount and the hour, one tap adds it; then it opens as the person\'s own'),async()=>{
    await p.sheet("suppAbout('magnesium')");const s=await $(()=>document.querySelector('#scrim').innerText);
    ok(/200[–-]250/.test(s)&&/22:00/.test(s),s);ok(!/рекоменд|ідеальн|recommend|ideal/i.test(s),s);
    await p.page.click('#scrim .btn.primary');is(await p.value("suppHas('magnesium')"),true);
    await p.screen(card,'.spcard');await p.page.click('.spcard .spname');await p.page.waitForSelector('.siform');
    is([await saveOn(),await $(()=>document.querySelector('#so_amt').value)],[false,'']);
  });
  await t(n('2 capsules, a second hour of its own amount, Mondays and Fridays, a name and a note: kept after a reload'),async()=>{
    await p.page.fill('#so_amt','2');is(await saveOn(),true);await p.page.selectOption('#so_unit','caps');
    await pick('so_t0','08:30');await $(()=>{soMoreTime();dtDone('so_t1')});await pick('so_t1','21:45');
    await p.page.fill('#so_amt_1','1/2');await p.page.selectOption('#so_unit_1','tbsp');
    await p.page.click('label:has(#so_days_wd)');await p.page.click('label:has(#so_wd_1)');await p.page.click('label:has(#so_wd_5)');
    await p.page.selectOption('#so_food','with');await p.page.fill('#so_nm','Now');await p.page.fill('#so_note','Before coffee');
    await p.page.click('[data-save]');await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    is(await p.value("(function(){const x=suppEntryOf('magnesium');return[suppName('magnesium'),x.amount,x.unit,x.times,x.amts,x.days,x.wd,x.food,x.note]})()"),
      ['Now',2,'caps',['08:30','21:45'],[null,{amount:.5,unit:'tbsp',uo:''}],'wd',[1,5],'with','Before coffee']);
  });
  await t(n('the day card says it in the person\'s words, and each hour is ticked by itself'),async()=>{
    await p.screen(card,'.spcard');const s=await $(()=>document.querySelector('.spcard').innerText.replace(/\s+/g,' '));
    ok(/Now/.test(s)&&(uk?/2 капсули/:/2 capsules/).test(s)&&/08:30/.test(s),s);
    await p.page.click('.spcard .spck');is(await p.value("suppDoneCount('magnesium',today())"),1);
  });
  await t(n('a change typed and not saved comes back after the page was closed'),async()=>{
    await p.screen("suppItemOpen('magnesium')",'.siform');await p.page.fill('#so_amt','3');await $(()=>uiFormKeep());
    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);await p.page.waitForSelector('.siform');await p.page.waitForTimeout(200);
    is([await p.page.inputValue('#so_amt'),await saveOn(),await p.value("suppEntryOf('magnesium').amount")],['3',true,2]);
  });
  await t(n('300 mg against 250: one calm line, and it can still be saved; capsules get none'),async()=>{
    const over=()=>$(()=>{const e=document.querySelector('#so_over');return e.classList.contains('sohide')?'':e.textContent});
    await p.page.selectOption('#so_unit','caps');await p.page.fill('#so_amt','300');is(await over(),'');
    await p.page.fill('#so_amt_1','');await p.page.selectOption('#so_unit','mg');await p.page.fill('#so_amt','150');
    ok(/300/.test(await over())&&/250/.test(await over()),await over());ok(!/безпеч|safe/i.test(await over()));
    await p.page.click('[data-save]');is(await p.value("suppDaySum('magnesium','mg')"),300);
  });
  await t(n('what is not an amount is said, not kept'),async()=>{
    await p.screen("NAV=[];suppItemOpen('magnesium')",'.siform');await p.page.fill('#so_amt','abc');await p.page.click('[data-save]');
    is([!!(await p.page.$('.siform')),await p.value("suppEntryOf('magnesium').amount")],[true,150]);await $(()=>uiFormDone('si:magnesium'));
  });
  await t(n('the end of the page scrolls clear of the tab bar'),async()=>{
    await p.screen("NAV=[];suppItemOpen('magnesium')",'.siform');await $(()=>scrollTo(0,1e5));await p.page.waitForTimeout(250);
    const r=await $(()=>[document.querySelector('.siform .spmed').getBoundingClientRect().bottom,document.querySelector('nav.tabbar').getBoundingClientRect().top]);ok(r[0]<=r[1],r.join(' > '));
  });
  await t(n('"Set it back" and "Remove" ask first; the note stays with the first, the entry goes with the second'),async()=>{
    const go=async i=>{await $(()=>scrollTo(0,1e5));await p.page.click('.siend .linkbtn'+i);await p.page.waitForSelector('#scrim .btn.danger')};
    const yes=()=>p.page.click('#scrim .btn.danger');
    await go(':first-child');is(await p.value("suppEntryOf('magnesium').amount"),150);await yes();await p.page.waitForTimeout(500);
    is(await p.value("(function(){const x=suppEntryOf('magnesium');return[x.amount,x.name,x.days,x.note]})()"),[null,'','all','Before coffee']);
    await p.screen("closeSheet();NAV=[];suppItemOpen('magnesium')",'.siform');await go('.danger');is(await p.value("suppHas('magnesium')"),true);await yes();await p.page.waitForTimeout(500);
    is(await p.value("suppHas('magnesium')"),false);
  });
  await t(n('taken off in the list: at once when nothing on it is the person\'s, asked about when something is'),async()=>{
    await p.screen(card,'.spcard,.spempty');await p.sheet('suppPick()');const tap=()=>p.page.click('#scrim .sptog[onclick*="creatine"]');
    await tap();is(await p.value("suppHas('creatine')"),true);await tap();is(await p.value("suppHas('creatine')"),false);
    await tap();await $(()=>{suppReadySave('creatine',{amount:3,unit:'g',times:['09:00'],days:'all'});save()});await tap();
    await p.page.waitForSelector('#scrim .btn.danger');is(await p.value("suppHas('creatine')"),true);await yes2(p);is(await p.value("suppHas('creatine')"),false);
  });
  await t(n('Done tapped while the wheel of hours still turns: the hour stays what was chosen, and leaving the screen then breaks nothing'),async()=>{
    await p.screen("closeSheet();NAV=[];if(!suppHas('zma'))suppAdd('zma');suppItemOpen('zma')",'.siform');
    is(await $(async()=>{document.querySelector('#so_t0').value='21:45';dtOpen('so_t0');document.querySelector('#dth_so_t0').dispatchEvent(new Event('scroll'));dtDone('so_t0');const a=document.querySelector('#so_t0').value;
      await new Promise(r=>setTimeout(r,700));return[a,document.querySelector('#so_t0').value]}),['21:45','21:45']);
    await $(()=>{dtOpen('so_t0');document.querySelector('#dth_so_t0').dispatchEvent(new Event('scroll'));NAV=[];render()});await p.page.waitForTimeout(700);
  });
  await t(n('no page errors'),async()=>ok(p.clean(),p.errors.join(' | ')));await p.close();
}
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
