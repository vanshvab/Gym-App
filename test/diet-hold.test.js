/* OVERHUMAN — a hard cut that stops set additions is said where the lifter trains
   (integration audit A5, diet -> training; Ivan via the coordinator, 13 Dec 21:13).

   What was wrong: on a hard cut the plan engine stops adding sets (meso.js applyFeedback ->
   trainingLimits -> dietTraining: a deficit past 500 kcal a day, a goal past 0.75 % of
   bodyweight a week, or a target on the energy floor), and the only place it said so was the
   finish sheet after a workout, as one muscle's reason. The Training tab's cards about MRV and
   the deload, the deload sheet and the logger said nothing, so "reps dropped, no sets added"
   read like a recovery problem when it was the diet.

   Through the running app (test/probe.js), both languages, on the shared lifter fixture with
   two phases set through the app's own writer (startPhase): a bulk (the engine adds sets) and
   the fastest cut the app offers, 0.875 % a week (past 0.75 %: the engine adds none). In each,
   the screens agree with the switch the engine itself reads (trainingLimits().addSets): the
   logger's line, the Training tab's card and the deload sheet's paragraph are there exactly
   when the engine will add no set. The reason is worked here from the engine's inputs, in its
   own order — a measured deficit past 500 kcal, else the rate past 0.75 %, else the floor —
   with its number (0.875 % shown to two decimals is 0.88).

     node test/diet-hold.test.js                                                            */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,what,detail)=>{if(c){pass++;console.log('PASS '+what)}else{fail++;console.log('FAIL '+what+(detail?' — '+detail:''))}};

(async()=>{
  for(const lang of ['en','uk']){
    for(const [kind,preset] of [['bulk','rec'],['cut','fast']]){
      const tag=lang+' '+kind+': ';
      const a=await boot({lang,seed:'lifter',page:{isMobile:true,hasTouch:true},
        state:"ST.profile.born=1990;startPhase({kind:'"+kind+"',preset:'"+preset+"'});beginDay(ST.mesos.find(m=>m.active),0,4);"});
      if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
      const p=a.page;
      const eng=await a.value("(function(){const L=trainingLimits();return{add:L.addSets,ph:ST.food.phase.kind,pct:Math.abs(ST.food.phase.pct),def:L.deficit,floor:L.atFloor}})()");
      const hold=eng.add===false;
      ok(eng.ph===kind&&(kind==='bulk'?!hold:hold),tag+'precondition: the engine '+(kind==='bulk'?'adds sets on a bulk':'adds none on the fastest cut'),JSON.stringify(eng));
      const dec=v=>lang==='uk'?String(v).replace('.',','):String(v);
      const want=!hold?null:(eng.def!=null&&eng.def>500)?dec(Math.round(eng.def)).replace(/\B(?=(\d{3})+(?!\d))/g,lang==='uk'?'\u00a0':','):eng.pct>0.75?dec(Math.round(eng.pct*100)/100)+' %':null;
      /* The logger. */
      await a.screen('openLog()','.logsub button');
      const log=await p.evaluate(()=>{const b=document.querySelector('.logdiet button');return b?b.textContent:null});
      ok(hold?log===(lang==='en'?'Hard cut: no sets added':'Жорсткий дефіцит: сети не додаються'):log===null,tag+'the logger says it exactly when the engine holds',String(log));
      if(hold){
        await p.evaluate(()=>document.querySelector('.logdiet button').click());
        await p.waitForSelector('#scrim .sheet');
        const sh=await p.evaluate(()=>document.querySelector('#scrim .sheet').textContent);
        ok(want==null||sh.indexOf(want)>=0,tag+'its sheet names the reason with its number: '+want,sh.slice(0,200));
        await a.value('(closeSheet(),1)');
      }

      /* The Training tab, beside the MRV and deload cards (its view, parsed). */
      const card=await p.evaluate(()=>{const m=ST.mesos.find(x=>x.active);const c=new DOMParser().parseFromString(viewTrainBody(m),'text/html').querySelector('#diethold');return c?c.textContent:null});
      ok(hold?!!card&&(want==null||card.indexOf(want)>=0):card===null,tag+'the Training tab card is there exactly when the engine holds'+(want?', with '+want:''),String(card).slice(0,160));
      await a.value('(closeSheet(),1)');

      /* The deload sheet, opened the way its card opens it. */
      const ds=await p.evaluate(()=>{const m=ST.mesos.find(x=>x.active);if(!m)return'no plan';
        const real=mesoSignals;mesoSignals=function(x){const s=real(x);return Object.assign({},s,{endNow:true,atMRV:s.trained.slice(0,Math.max(1,s.trained.length))})};
        try{if(!deloadAdvice(m))return'no advice';deloadSheet(m.id);const e=document.querySelector('#dldiet');return e?e.textContent:null}finally{mesoSignals=real}});
      if(ds!=='no plan'&&ds!=='no advice')ok(hold?!!ds:ds===null,tag+'the deload sheet says it exactly when the engine holds',String(ds));
      ok(a.clean(),tag+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
      await a.close();
    }
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
