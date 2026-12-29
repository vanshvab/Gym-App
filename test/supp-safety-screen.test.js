/* OVERHUMAN — supplements without medicines, through the running app with real reloads.

   Ivan, 24 Dec: «ДОБАВКИ БЕЗ ЛІКІВ», «попередити в додатку щонайменше за 30 днів і ще раз перед вимкненням», «Записи не
   видаляти»; the same day about reminders: «Нагадування треба». What a person meets, worked out from those words:
   1. A new entry under any name: the form has no look-up, no injection, no turn of sites and no safety block; saved with
      no class. Its times stand beside "a notification may not arrive".
   2. An entry of an injection medicine from before: the card still warns of the combination and has the row to the
      notice; the entry's screen still has its diary. The notice names what goes and the day 30 days on; nothing is
      stamped until «Got it»; after it the date stays where it was, through a reload.
   3. 31 December's clock moved 24 and 31 days on: the second notice, then the end — no warning, no diary, no site; the
      entry, its dose, its tick and its reminders are there as they were.
   4. The old records: every day of the diary to read, one deleted behind a question, the rest there after a reload; the
      download holds the diary and the entry.
   5. Somebody's ashwagandha is under their own, opens with no advice about it, and can be deleted; it is not offered.
   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
/* a stack as it was stored before 24 Dec */
const OLD="ST.supps={stack:[{id:'creatine',dose:'5 г',time:'08:00',days:'all'},{id:'ashwagandha',dose:'300 mg',time:'22:00',days:'all',auto:true}],log:{},custom:[],remind:true};"+
  "suppSaveCustom({n:'Reta',amount:2,unit:'mg',form:'injection',rotate:true,sched:{kind:'daily',start:'2026-12-01'},times:['09:00'],info:{cls:'glp1',status:'investigational'}});"+
  "suppSaveCustom({n:'Lantus',amount:null,unit:'iu',form:'injection',sched:{kind:'daily',start:'2026-12-01'},times:['21:00'],info:{cls:'insulin',status:'rx'}});"+
  "ST.supps.fx={'2026-12-20':{},'2026-12-22':{}};ST.supps.fx['2026-12-20'][suppCustom()[0].id]={nausea:true};ST.supps.fx['2026-12-22'][suppCustom()[0].id]={abdpain:true,nausea:true};";
const CARD="if(SHEET)closeSheet();NAV=[];TAB='food';FDAY=null";
(async function(){
  for(const lang of ['en','uk']){
    const L=(en,uk)=>lang==='en'?en:uk, n=s=>s+' ['+lang+']';
    const open=clock=>boot({lang,seed:'lifter',clock,state:OLD});
    const p=await open('2026-12-28T12:00:00');
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const text=s=>p.page.evaluate(s=>[...document.querySelectorAll(s)].map(e=>e.innerText).join(' | '),s);
    const id=await p.value("suppCustom()[0].id");
    const later=async d=>{await p.page.clock.setFixedTime(new Date(d+'T12:00:00'));await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700)};
    await t(n('a new entry: no look-up, no injection, no sites, no safety block, whatever the name; and what a reminder can do'),async()=>{
      await p.screen(CARD+";render();suppOwn()",'.soform');await p.page.evaluate("soFoldOpen('rem')");await p.page.fill('#so_n','Ozempic');
      is(await p.page.evaluate(()=>['.solookrow','#so_look','.sosafe','.sosrc','#so_fx','#so_form_injection','#so_rot_1'].filter(s=>document.querySelector(s))),[]);
      ok(L(/may not arrive/,/може не дійти/).test(await text('.soform')));
      await p.page.click('[data-save]');
      is(await p.value("(function(){const d=suppCustom().find(x=>x.n==='Ozempic');return[d.info,suppFxDays(d.id).length,!!suppOldClass(d)]})()"),[null,0,false]);
      await p.page.evaluate("suppDropCustom(suppCustom().find(x=>x.n==='Ozempic').id);save()");
    });
    await t(n('an entry from before: the card warns as it did and leads to the notice, which starts nothing by itself'),async()=>{
      await p.screen(CARD,'.spcard');const c=await text('.spcard .spwarn');
      ok(c.includes('Reta, Lantus')&&L(/Reminders stay/,/Нагадування лишаються/).test(c),c);
      await p.page.click('.spcard .spold');await p.page.waitForSelector('#view .k-bar,.k-bar');
      const v=await p.page.evaluate(()=>document.body.innerText);
      for(const w of L(['27 January','combination check','diary','injection sites','will not warn you'],['27 січня','Перевірка поєднань','Щоденник','Черга місць','не попередить']))ok(v.includes(w),w+' is not in the notice');
      is(await p.value('ST.supps.oldSeen||null'),null);
    });
    await t(n('"Got it" starts the 30 days, back to the card with the date, kept through a reload'),async()=>{
      await p.page.click('.k-bar .k-btn.primary');await p.page.waitForSelector('.spcard .spold');
      await later('2026-12-30');is(await p.value('[ST.supps.oldSeen,suppOldEnd(),suppOldDue()]'),['2026-12-28','2027-01-27',0]);
      await p.screen(CARD,'.spcard');ok((await text('.spold')).includes(L('27 January','27 січня')));
    });
    await t(n('until then the diary works: a sign for a doctor on the screen and on the card, and off again'),async()=>{
      await p.screen("suppOwn('"+id+"')",'#so_fx');await p.page.click('#so_fx .sofx.red >> nth=0');
      ok(await p.page.evaluate(()=>!!document.querySelector('#so_fx .sored')));
      await p.screen(CARD,'.spcard');ok(L(/reason to see a doctor/,/привід звернут/).test(await text('.spwarn')),await text('.spwarn'));
      await p.screen("suppOwn('"+id+"')",'#so_fx');await p.page.click('#so_fx .sofx.red.on');
    });
    await t(n('the answer and a deleted day of the diary reach the other device, whichever way the two copies meet'),async()=>{
      is(await p.value(`(function(){const other=JSON.parse(JSON.stringify(ST));delete other.supps.oldSeen;delete other.supps.fx['2026-12-20']['${id}'].nausea;
        if(other.edits)delete other.edits['supps.oldSeen'];
        const mine=JSON.parse(JSON.stringify(ST));mine.supps.fx['2026-12-20']['${id}'].nausea=false;
        return[syncMerge(other,mine),syncMerge(mine,other)].map(m=>[m.supps.oldSeen,m.supps.fx['2026-12-20']['${id}'].nausea,m.supps.fx['2026-12-22']['${id}'].gall===undefined])})()`),
        [['2026-12-28',false,true],['2026-12-28',false,true]]);
    });
    const plan=()=>p.value("JSON.stringify(suppSchedule())"), before=await plan();
    await t(n('the last week: the second notice; read, the check stays to its day'),async()=>{
      await later('2027-01-21');await p.screen(CARD,'.spcard');is(await p.value('suppOldDue()'),2);
      await p.page.click('.spcard .spold');await p.page.click('.k-bar .k-btn.primary');await p.page.waitForSelector('.spcard .spold');
      ok((await text('.spwarn')).includes('Reta, Lantus'));
    });
    await t(n('after the end: no check, no diary, no site; the entry, its dose and its reminders as they were'),async()=>{
      await later('2027-01-27');await p.screen(CARD,'.spcard');
      ok(!(await text('.spwarn')).includes('Lantus'),await text('.spwarn'));is(await p.page.evaluate(()=>!!document.querySelector('.spold')),false);
      ok(/Reta/.test(await text('.spcard')));
      is(await p.value("(function(){const d=suppDef('"+id+"');return[d.amount,d.form,d.info.cls,suppNextSite(d.id)]})()"),[2,'injection','glp1',null]);
      const one=(s,id)=>{const m={};JSON.parse(s).filter(x=>x.id===id).forEach(x=>{(m.k=m.k||new Set()).add(x.time+' '+x.name);m.n=(m.n||0)+1});return[m.n,[...(m.k||[])]]};
      is(one(await plan(),id),one(before,id));is(one(await plan(),id),[35,['09:00 Reta']]);
      await p.screen("suppOwn('"+id+"')",'#so_fx');is(await p.page.evaluate(()=>document.querySelectorAll('.sofx').length),0);
      await p.page.click('#so_fx button');await p.page.waitForFunction(()=>NAV[NAV.length-1].screen==='suppRecords');
    });
    await t(n('the old records: every day to read, one deleted behind a question, the rest after a reload and in the download'),async()=>{
      const v=await text('#view');ok(v.indexOf('22')>0&&v.indexOf('22')<v.indexOf('20 '+L('December','грудня')),'newest first: '+v);
      const rows=()=>p.page.evaluate(()=>document.querySelectorAll('#view .k-row').length);is(await rows(),2);
      await p.page.click('#view .k-row .k-icon >> nth=0');is(await rows(),2,'deleted unasked');
      await p.page.click('#scrim .danger, #scrim .k-btn.danger, #scrim .btn.danger');await p.page.waitForTimeout(400);is(await rows(),1);
      await later('2027-01-28');await p.screen(CARD+";render();suppOldRecords()",'#view .k-row');is(await rows(),1);
      const [dl]=await Promise.all([p.page.waitForEvent('download'),p.page.click('.k-bar .k-btn')]);
      const o=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8')),s=JSON.stringify(o);ok(/"nausea":true/.test(s)&&/Reta/.test(s),'not in the download');
    });
    await t(n('somebody\'s ashwagandha: under their own, no advice, reminded as before, deletable; not offered to anyone'),async()=>{
      await p.screen(CARD+";render();suppPick()",'.sppick');
      is(await p.page.evaluate(()=>[...document.querySelectorAll('.sppick')].filter(e=>/Ashwagandha|Ашваганда|TUDCA/.test(e.textContent)).length),1);
      ok(await p.value("suppSchedule().filter(x=>x.id==='ashwagandha').length")===35);
      await p.page.evaluate("suppDropAsk('ashwagandha')");await p.page.click('#scrim .danger, #scrim .k-btn.danger, #scrim .btn.danger');await p.page.waitForTimeout(400);
      is(await p.value("[suppHas('ashwagandha'),suppHas('creatine')]"),[false,true]);
      await p.screen(CARD+";render();suppPick()",'.sppick');is(await p.page.evaluate(()=>/Ashwagandha|Ашваганда|TUDCA/.test(document.querySelector('#scrim,#view').innerText)),false);
    });
    await t(n('no page errors'),async()=>ok(p.clean(),p.errors.join(' | ')));
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
