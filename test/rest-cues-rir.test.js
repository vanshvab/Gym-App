/* OVERHUMAN — two things Ivan asked for on 7 Dec, mid-workout.

   "After choosing something in this panel [RIR for sets] I want that set to
   be marked done automatically": choosing a set's RIR is its ✓ — the weight
   and reps it shows (the greyed target when the boxes are empty), the rest
   started once, for the latest set, never again for one re-rated before it;
   changing the RIR of a done set leaves it done.

   "No countdown in the last 5 seconds, no vibration": with the app open the
   time beats over the last five seconds, a short beep on each of 5…1 and a
   long one at 0 — counted here on a recording stand-in for Web Audio that
   keeps the real interface (createOscillator / createGain / start / stop)
   — and none with the sound switched off. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* Web Audio's surface, recording what is played: frequency and length. */
const FAKE_AUDIO=()=>{
  window.__beeps=[];
  class P{constructor(){this.v=0}setValueAtTime(v){this.v=v}exponentialRampToValueAtTime(){}}
  class O{constructor(){this.frequency=new P();this.type='sine'}connect(){}start(t){this.t=t}stop(t){window.__beeps.push({f:this.frequency.v,d:Math.round((t-this.t)*100)/100})}}
  class G{constructor(){this.gain=new P()}connect(){}}
  window.AudioContext=class{constructor(){this.state='running';this.destination={}}get currentTime(){return performance.now()/1000}createOscillator(){return new O()}createGain(){return new G()}resume(){}};
};

(async()=>{
  for(const [dev,w,h,lang] of [['se',375,667,'uk'],['13',390,844,'en']]){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,colorScheme:'light'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, wait=ms=>pg.waitForTimeout(ms||200);
    await pg.evaluate(FAKE_AUDIO);
    await pg.evaluate(()=>{ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      ST.draft.entries[0].sets.forEach(s=>{s.done=false;s.w='';s.reps=''});save();TAB='train';NAV=[{screen:'log',params:{}}];render()});

    await t('choosing a set\'s RIR ticks it, with the weight and reps the boxes showed · '+dev,async()=>{
      const r=await pg.evaluate(()=>{const en=ST.draft.entries[0],g=setGuess(en,1);skipRest();rirPad(0);setRir(0,1,2);
        const s=en.sets[1];return{done:s.done,rir:s.rir,w:s.w,reps:s.reps,g,rest:ST.draft.rest&&ST.draft.rest.total,want:en.rest,pad:!!document.querySelector('#scrim .rirpad')}});
      ok(r.g.w!==''&&r.g.reps!=='','the fixture has no target or last time for set 2 — the case is out of date');
      is([r.done,r.rir,r.w,r.reps],[true,2,r.g.w,r.g.reps],'not ticked with what the boxes showed');
      is(r.rest,r.want,'the rest did not start');
      ok(r.pad,'the pad closed under the finger');
    });
    await t('re-rating an earlier set ticks it but does not restart the rest · '+dev,async()=>{
      const r=await pg.evaluate(async()=>{const end=ST.draft.rest.end;await new Promise(x=>setTimeout(x,1100));
        setRir(0,0,1);return{done:ST.draft.entries[0].sets[0].done,same:ST.draft.rest&&ST.draft.rest.end===end}});
      is([r.done,r.same],[true,true],'the rest was restarted for an earlier set');
    });
    await t('changing or clearing the RIR of a done set leaves it done · '+dev,async()=>{
      const r=await pg.evaluate(()=>{setRir(0,1,3);const a=ST.draft.entries[0].sets[1].done;setRir(0,1,3);
        return[a,ST.draft.entries[0].sets[1].done,ST.draft.entries[0].sets[1].rir]});
      is(r,[true,true,'']);
      await pg.evaluate(()=>closeSheet());
    });
    await t('the last five seconds: five short beeps, a long one at the end, and the time beats · '+dev,async()=>{
      await pg.evaluate(()=>{window.__beeps=[];ST.settings.restSound=true;startRest(7,0)});
      let beat=false;
      for(let i=0;i<40;i++){await wait(200);if(await pg.evaluate(()=>!!document.querySelector('#rest.ending')))beat=true}
      const b=await pg.evaluate(()=>window.__beeps);
      ok(beat,'the time never beat');
      is(b.filter(x=>x.d<0.2).length,5,'not one short beep per second from 5 to 1: '+JSON.stringify(b));
      is(b.filter(x=>x.d>=0.5).length,1,'no long beep at the end: '+JSON.stringify(b));
      ok(b[b.length-1].d>=0.5,'the long one is not last');
    });
    /* CI, 21 Dec: five short beeps and no long one. The tick cues, then draws;
       when zero passes between the two, the drawing let the rest go before the
       cue had seen it end. The clock here stands one ms before the end for the
       cue and past it for the drawing, as a busy phone can make it. */
    await t('the long beep at the end still plays when zero passes between the countdown and the drawing · '+dev,async()=>{
      const b=await pg.evaluate(()=>{window.__beeps=[];ST.settings.restSound=true;startRest(7,0);
        const end=ST.draft.rest.end, real=Date.now, draw=drawRest;let at=end-1;
        Date.now=()=>at;window.drawRest=function(){at=end+5;return draw.apply(this,arguments)};
        try{tickWorkout()}finally{Date.now=real;window.drawRest=draw}
        return{rest:ST.draft.rest,beeps:window.__beeps}});
      is(b.rest,null,'the case is out of date: the drawing did not let the rest go');
      is(b.beeps.filter(x=>x.d<0.2).length,1,'the second before the end was not said: '+JSON.stringify(b.beeps));
      is(b.beeps.filter(x=>x.d>=0.5).length,1,'no long beep at the end: '+JSON.stringify(b.beeps));
      await wait(1500);
      is(await pg.evaluate(()=>window.__beeps.filter(x=>x.d>=0.5).length),1,'the end was said twice');
    });
    await t('sound off: not one beep · '+dev,async()=>{
      await pg.evaluate(()=>{window.__beeps=[];ST.settings.restSound=false;startRest(6,0)});
      await wait(7000);
      is(await pg.evaluate(()=>window.__beeps.length),0);
    });
    await t('nothing threw · '+dev,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
