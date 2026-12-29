/* OVERHUMAN — "Your own" supplement, through the running app with a real reload.

   Ivan, 7 Dec: "Reta, 2 mg, 09:00" was in fact 2 mg once a week, and the form
   could only say every day. Here the form is filled the way he would fill it:
   2 mg, every 7 days from today at 09:00, 10 mg in stock. (Since 24 Dec no
   injection form and no turn of sites is offered: test/supp-safety-screen.) Expected, by hand:
     - saved and still there after a reload: every 7 days, 09:00, 2 mg, 10 left
     - today is the start, so today's card has it, with "2 мг"; tomorrow's plan does not
     - one tick: 10 − 2 = 8 left
     - "on weekdays" with no day picked is refused with a sentence, nothing saved
     - edited to 2.5 mg: same record, the tick kept
     - removed: gone from the list and the card, a tombstone left behind
   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const p=await boot({lang:'uk',seed:'lifter',state:"ST.supps={stack:[],log:{},custom:[]};"});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const o={};
  await p.screen("closeSheet();NAV=[];TAB='food';render();suppOwn()",'.soform');
  o.saveHidden=await p.page.evaluate(()=>document.querySelector('[data-save]').classList.contains('k-idle'));
  /* what is not a name or a time is under folds since 28 Dec */
  const unfold=()=>p.page.evaluate("document.querySelectorAll('.soform details').forEach(function(d){d.open=true})"); await unfold();
  /* the refusal first */
  await p.page.fill('#so_n','Reta');
  await p.page.click('label:has(#so_kind_weekdays)');
  await p.page.click('[data-save]');
  o.refusedCount=await p.value("suppCustom().length");
  o.toast=await p.page.evaluate(()=>{const e=document.querySelector('#island');return e?e.textContent:''});
  /* now the real thing */
  await p.page.click('label:has(#so_form_other)');
  await p.page.fill('#so_amt','2');
  await p.page.click('label:has(#so_kind_every)');
  await p.page.fill('#so_every','7');
  await p.page.evaluate(()=>{document.querySelector('#so_t0').value='09:00';soPicked('so_t0')});
  await p.page.fill('#so_left','10');
  o.everyShown=await p.page.evaluate(()=>!document.querySelector('[data-for="every"]').classList.contains('sohide'));
  o.cycleHidden=await p.page.evaluate(()=>document.querySelector('[data-for="cycle"]').classList.contains('sohide'));
  await p.page.click('[data-save]');
  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
  o.rec=await p.value("(function(){var d=suppCustom()[0],x=suppMine()[0];return d&&{n:d.n,amount:d.amount,unit:d.unit,form:d.form,kind:d.sched.kind,every:d.sched.every,start:d.sched.start===today(),times:x.times,left:d.stock&&d.stock.left,rotate:d.rotate,at:d.at>0}})()");
  o.dueTomorrow=await p.value("suppDueOn(suppCustom()[0].id,addDays(today(),1))");
  await p.screen("closeSheet();NAV=[];TAB='food';FDAY=null",'.spcard');
  o.card=await p.page.evaluate(()=>{const r=[...document.querySelectorAll('.sprow')].find(x=>/Reta/.test(x.textContent));return r?r.querySelector('.spname span').textContent:null});
  await p.page.evaluate(()=>[...document.querySelectorAll('.sprow')].find(x=>/Reta/.test(x.textContent)).querySelector('.spck').click());
  o.after=await p.value("(function(){var id=suppCustom()[0].id;return{left:suppStock(id).left,site:suppNextSite(id)}})()");
  /* edit: same record, tick kept */
  const id=await p.value("suppCustom()[0].id");
  await p.screen("suppOwn('"+id+"')",'.soform');
  await p.page.evaluate('render()');
  o.redrawHidden=await p.page.evaluate(()=>['cycle','weekdays','prn'].every(k=>document.querySelector('[data-for="'+k+'"]').classList.contains('sohide')));
  o.prefill=await p.page.evaluate(()=>({n:document.querySelector('#so_n').value,amt:document.querySelector('#so_amt').value,every:document.querySelector('#so_every').value,kind:(document.querySelector('input[name="so_kind"]:checked')||{}).value}));
  await unfold();
  await p.page.fill('#so_amt','2,5');
  await p.page.click('[data-save]');
  o.edited=await p.value("(function(){var d=suppCustom();return{n:d.length,id:d[0].id,amount:d[0].amount,done:suppDoneCount(d[0].id,today())}})()");
  /* remove */
  await p.page.evaluate("suppDropCustom('"+id+"');save();render()");
  o.gone=await p.value("!suppCustom().length&&!suppMine().some(function(x){return x.id==='"+id+"'})&&JSON.stringify(ST.gone||{}).indexOf('"+id+"')>=0");
  o.clean=p.clean();o.errors=p.errors;
  await p.close();

  t('Save stays hidden until something is typed',function(){ok(o.saveHidden)});
  t('"on weekdays" with no day picked is refused with a sentence, nothing saved',function(){is(o.refusedCount,0);ok(/хоча б один день/.test(o.toast),o.toast)});
  t('only the fields of the chosen schedule are shown',function(){ok(o.everyShown&&o.cycleHidden)});
  t('a weekly entry is saved as filled in and survives a real reload',function(){
    is(o.rec,{n:'Reta',amount:2,unit:'mg',form:'other',kind:'every',every:7,start:true,times:['09:00'],left:10,rotate:false,at:true});
  });
  t('it is due today (the start) and not tomorrow',function(){is(o.dueTomorrow,false)});
  t('today\'s card shows the dose and no injection site',function(){is(o.card,'2 мг')});
  t('a tick takes 2 mg off the 10 ',function(){is(o.after,{left:8,site:null})});
  t('a redraw of the open form does not bring back the fields of another schedule',function(){ok(o.redrawHidden)});
  t('opening it again fills the form with what was saved',function(){is(o.prefill,{n:'Reta',amt:'2',every:'7',kind:'every'})});
  t('editing keeps the record and the tick; "2,5" with a comma is 2.5',function(){is(o.edited.n,1);is(o.edited.id,id);is(o.edited.amount,2.5);is(o.edited.done,1)});
  t('removing it leaves nothing behind but the tombstone',function(){ok(o.gone)});
  t('no page errors',function(){ok(o.clean,o.errors.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
