/* OVERHUMAN — "Deload now?": the case and before/after on screen, apply, undo

   What it replaces: "Start the deload" asked only "Remove the remaining
   weeks?" — no numbers, and no way back once tapped. The decision and its
   arithmetic are the self-learning chat's (domain/deload.js, tested by hand
   in test/learn.test.js on this same block); this checks what the lifter sees
   and taps, through the running app, in both languages:
     · the training tab's "Time to deload" card opens the sheet;
     · the sheet names the muscles at their limit and lists, for each muscle,
       next week's planned sets → the deload's, then all muscles, then RIR,
       exactly as deloadAdvice gives them (no figure of the screen's own);
     · Apply cuts accumulation (week 3 becomes the deload) and leaves a card
       that takes it back; Undo returns the planned 5 weeks;
     · after a reload the deload still stands (the decision is kept).

   The block is the one test/learn.test.js calls fatigued(): 5 weeks, chest and
   back pressed and pulled; week 1 at 10 reps RIR 3, week 2 at 8 reps to
   failure on every set — two sessions in a row short of last week's reps,
   the engine's local-MRV rule, for both muscles: two of two at their limit.

     node test/deload-ui.test.js                                           */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const FATIGUED=`(function(){
  const id=n=>{const e=CAT.find(x=>x.name===n);if(!e)throw new Error('ASSUMPTION BROKEN: no '+n);return e.id};
  const S=(w,reps,rir)=>({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0});
  const m=newMeso({name:'Cut short',weeks:5,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  activateMeso(m);
  let n=0;
  const run=(w,day,reps,rir)=>{const d={id:'f'+(++n),date:addDays(today(),-20+n),started:Date.now(),mesoId:m.id,week:w,dayIdx:day,dayName:'x',
    fb:{chest:{sore:1,pump:1},back:{sore:1,pump:1}},
    entries:m.days[day].slots.map(sl=>({exId:sl.exId,rec:false,sets:[S(day?26:30,reps,rir),S(day?26:30,reps,rir),S(day?26:30,reps,rir)]}))};
    ST.draft=d;commitSession(d);};
  run(1,0,10,3);run(1,1,10,3);run(2,0,8,0);run(2,1,8,0);ST.draft=null;save();
  return m.id})()`;

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'none'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    const id=await a.value(FATIGUED);
    const adv=await a.value("deloadAdvice(ST.mesos.find(x=>x.active))");
    must(adv&&adv.atMRV.length===2,'the fatigued block should give a case for deloading with chest and back at MRV');
    await a.screen("TAB='train';NAV=[]",'#dlask');
    await p.click('#dlask');await p.waitForSelector('#dlrows');
    const shown=await a.value("[...document.querySelectorAll('#dlrows .k-row')].map(r=>[r.querySelector('.k-label').textContent,(r.querySelector('.k-value')||{}).textContent])");
    const want=Object.keys(adv.muscles).sort((x,y)=>adv.muscles[y].before-adv.muscles[x].before)
      .map(k=>[null,adv.muscles[k].before+' → '+adv.muscles[k].after])
      .concat([[null,adv.sets.before+' → '+adv.sets.after],['RIR',adv.days[0].rows[0].before.rir+' → 5']]);
    is(shown.map(r=>r[1]),want.map(r=>r[1]),lang+': per muscle, all muscles, then RIR — next week as planned → the deload, as deloadAdvice gives them');
    is(shown.length,Object.keys(adv.muscles).length+2,lang+': one row per muscle of the week, plus all muscles and RIR');
    const why=await a.value("document.querySelector('#scrim .sheet').textContent");
    is([/\b2\b/.test(why),why.indexOf(await a.value("tr(mn('chest'))"))>=0],[true,true],lang+': it says how many muscles hit their limit and which');

    await p.click('#dlapply');await p.waitForTimeout(150);
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return [isEnded(m),m.weeks,isDeload(m,3),!!document.querySelector('#dlundo')]})()"),
      [true,2,true,true],lang+': applied — week 3 is the deload, and a card offers to take it back');

    await p.reload({waitUntil:'load'});await p.waitForTimeout(600);
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return [isEnded(m),m.weeks]})()"),[true,2],lang+': after a reload the deload still stands');

    await a.screen("TAB='train';NAV=[]",'#dlundobtn');
    await p.click('#dlundobtn');await p.waitForTimeout(150);
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return [isEnded(m),m.weeks,!!document.querySelector('#dlundo'),!!document.querySelector('#dlask')]})()"),
      [false,5,false,true],lang+': undone — the 5 planned weeks are back, and so is the case for deloading');
    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
