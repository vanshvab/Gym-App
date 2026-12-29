/* OVERHUMAN — something of one's own in a few seconds, with a note and a reminder of its own.

   Ivan, 28 Dec 2026: «щоб людина сама могла писати, створити кастом, що це таке, як часто, на котрій годині … щоб в неї
   була нотатка маленька … Коли воно має прилітати, як». By hand: the form opens with two things to fill, a name and a time;
   those two are enough; the note is on the entry when it is tapped on today's card; what was typed and chosen survives a
   reload in the middle; the other device gets the reminder as chosen, the later answer winning; nothing asks an AI.
     node test/supp-own-short.test.js */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.slice(0,400));fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
for(const lang of ['uk','en']){
  const L=(en,uk)=>lang==='en'?en:uk, n=s=>s+' ['+lang+']';
  const asked=[];
  const p=await boot({wire:pg=>pg.route('**/api/ai/**',r=>{asked.push(new URL(r.request().url()).pathname);r.abort()}),lang,seed:'lifter',clock:'2026-12-28T09:20:00',page:{viewport:{width:390,height:844}},state:"ST.supps={stack:[],log:{},custom:[],remind:true};"});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const vis=()=>p.page.evaluate(()=>[...document.querySelectorAll('.soform input,.soform textarea,.soform select')].filter(e=>e.checkVisibility()&&!e.classList.contains('sohide')).map(e=>e.id));
  const CARD="if(SHEET)closeSheet();NAV=[];TAB='food';FDAY=null";
  await t(n('the form opens with a name and a time, everything else folded, on one screen'),async()=>{
    await p.screen(CARD+";render();suppOwn()",'.soform'); is(await vis(),['so_n']); ok(await p.page.isVisible('#dtb_so_t0'));
    ok(await p.page.evaluate(()=>[...document.querySelectorAll('.sofold')].pop().getBoundingClientRect().bottom<innerHeight),'the folds end below the screen');
  });
  await t(n('a name and a time are enough'),async()=>{
    await p.page.fill('#so_n','Aspirin'); await p.page.click('#dtb_so_t0'); is(await p.page.evaluate(()=>document.querySelectorAll('.soform input[type=time],.soform input[type=date]').length),0); await p.page.click('#dtw_so_t0 .btn'); is(await p.page.textContent('#dtv_so_t0'),'09:00'); await p.page.click('[data-save]');
    is(await p.value("(function(){const d=suppCustom()[0];return[d.n,d.amount,d.note,d.sched.kind,suppMine()[0].times,ST.supps.rem||null]})()"),['Aspirin',null,'','daily',['09:00'],null]);
  });
  await t(n('nothing is said about what was typed, and no AI is asked'),async()=>{
    await p.screen(CARD,'.spcard'); is(await p.page.evaluate(()=>document.querySelectorAll('.spcard .spwarn').length),0); is(await p.value('suppNotes().length'),0); is(asked.filter(x=>!/weekly-prefs/.test(x)),[]);
  });
  await t(n('a reload in the middle of the form: the note, the schedule and the reminder are still there, and saved'),async()=>{
    const id=await p.value('suppCustom()[0].id');
    await p.screen("suppOwn('"+id+"')",'.soform');
    for(const k of ['note','sched','rem'])await p.page.click('[data-fold="'+k+'"] summary');
    await p.page.fill('#so_note','for the knee'); await p.page.click('label:has(#so_kind_weekdays)'); await p.page.click('label:has(#so_wd_1)');
    await p.page.click('label:has(#so_rep_10)'); await p.page.click('label:has(#so_repn_2)'); await p.page.click('label:has(#so_show_name)');
    is(await p.page.evaluate(()=>document.querySelector('#so_f_rem').textContent),L('Twice more, every 10 min','Ще двічі, що 10 хв'));
    await p.page.waitForTimeout(700); await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(900);
    if(!await p.page.$('.soform'))await p.screen("suppOwn('"+id+"')",'.soform');
    is(await p.page.evaluate(()=>[document.querySelector('#so_note').value,document.querySelector('#so_rep_10').checked,document.querySelector('#so_repn_2').checked,document.querySelector('.sorepn').classList.contains('sohide')]),['for the knee',true,true,false]);
    await p.page.click('[data-save]');
    is(await p.value("[suppCustom()[0].note,suppCustom()[0].sched.days,suppRem('"+id+"')]"),['for the knee',[1],{on:true,show:'name',rep:10,repN:2,until:''}]);
  });
  await t(n('a fold somebody opened stays open when the form is drawn again under them; a form opened anew starts folded'),async()=>{
    const id=await p.value('suppCustom()[0].id'), open=()=>p.page.evaluate(()=>[...document.querySelectorAll('.sofold[open]')].map(e=>e.dataset.fold));
    await p.screen("suppOwn('"+id+"')",'.soform'); await p.page.click('[data-fold="note"] summary'); await p.page.waitForTimeout(100);
    await p.page.evaluate('renderBg()'); await p.page.waitForTimeout(200); is(await open(),['note']);
    await p.page.evaluate("back();suppOwn('"+id+"')"); is(await open(),[]); await p.page.evaluate('back()');
  });
  await t(n('tapped on today\'s card: the note, when it comes, and "later" while the dose waits; 30 minutes is said and kept'),async()=>{
    await p.screen(CARD,'.spcard'); await p.page.click('.spcard .spname'); await p.page.waitForSelector('#scrim .spentn');
    is(await p.page.textContent('#scrim .spentn'),'for the knee');
    await p.page.click('#scrim .spsnz .k-chip >> nth=1');
    ok((await p.page.textContent('#scrim')).includes(L("I'll remind you at 09:50.",'Нагадаю о 09:50.')));
    is(await p.value("suppSchedule().filter(x=>x.date===today()).map(x=>[x.time,x.rep])"),[['09:50',[10,2]]]);
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700); await p.screen(CARD,'.spcard');
    ok((await p.page.textContent('.spcard .spname')).includes('09:50'));
  });
  await t(n('ticked: nothing is left to put off'),async()=>{
    await p.page.click('.spcard .spck'); await p.page.click('.spcard .spname'); await p.page.waitForSelector('#scrim .spentn'); is(await p.page.$('#scrim .spsnz'),null);
  });
  await t(n('Change leads to the form and Back returns to the entry'),async()=>{
    await p.page.click('#scrim .spentb button'); await p.page.waitForSelector('.soform'); await p.page.evaluate('navBack()'); await p.page.waitForSelector('#scrim .spentn'); await p.page.evaluate('closeSheet()');
  });
  await t(n('one of the ready list has the same reminder on a screen of its own; "Off" keeps the entry and sends nothing'),async()=>{
    await p.page.evaluate("suppAdd('creatine');save();render()"); await p.screen("suppDetail('creatine')",'.siform');
    await p.page.click('.siform .sigo'); await p.page.waitForSelector('.sorem'); await p.page.click('.soswitch');
    ok(await p.page.evaluate(()=>document.querySelector('.soremon').classList.contains('sohide'))); await p.page.click('[data-save]');
    is(await p.value("[suppHas('creatine'),suppRem('creatine').on,suppSchedule().some(x=>x.id==='creatine')]"),[true,false,false]);
  });
  await t(n('two devices: each entry\'s reminder is one answer, the later one, whichever way the copies meet'),async()=>{
    is(await p.value(`(function(){const c=()=>JSON.parse(JSON.stringify(ST));const a=c(),b=c(),k=v=>JSON.stringify(Object.assign(suppRem('creatine'),v));
      a.supps.rem.creatine=k({rep:10});b.supps.rem.creatine=k({rep:30,on:true});a.stamps=a.stamps||{};b.stamps=b.stamps||{};
      const T=Date.now();a.stamps['supps.rem.creatine']=T+1000;b.stamps['supps.rem.creatine']=T+5000;
      return[syncJoin(a,b),syncJoin(b,a)].map(m=>{const r=JSON.parse(m.supps.rem.creatine);return[r.rep,r.on]})})()`),[[30,true],[30,true]]);
  });
  ok(p.clean(),p.errors.join(' | ')); is(asked.filter(x=>!/weekly-prefs/.test(x)),[]); await p.close();
}
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
