/* OVERHUMAN — a quiet plop when water is added

   Forwarded by Ivan, 15 Dec: «І якийсь звук можливо легенький «пуньк» коли додаєш випиті мл?». Ivan, of the proposal
   (a quiet plop on adding water, on by default): «Це ок».

   The sound, as proposed and approved: one sine swept 420 → 1100 Hz over 60 ms; its gain in from silence (0.0001) to
   0.16 in 5 ms and back to 0.0001 by 140 ms; the oscillator stops at 160 ms. Those numbers are the proposal, written
   here by hand, not read off the code.

   Checked by tapping the real buttons:
     - a glass on the card plays exactly one oscillator, with that envelope;
     - the back arrow plays nothing;
     - the switch on the water screen stores 'none', and after a real reload a glass is silent.
   Web Audio is a stand-in with the real interface (AudioContext, OscillatorNode, GainNode, AudioParam), installed
   before the page's scripts so it survives the reload; it records every call on the params, and an exponential ramp
   to zero throws as the real one does. Boots through probe.js. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m)}

const FAKE=()=>{
  window.__osc=[];
  class Param{constructor(v){this.value=v;this.calls=[]}
    setValueAtTime(v,t){this.calls.push(['set',v,t]);return this}
    exponentialRampToValueAtTime(v,t){if(!(v>0))throw new RangeError('exponential ramp to a value that is not positive');this.calls.push(['exp',v,t]);return this}
    linearRampToValueAtTime(v,t){this.calls.push(['lin',v,t]);return this}}
  class Node{connect(n){this.to=n;return n}disconnect(){}}
  class Gain extends Node{constructor(){super();this.gain=new Param(1)}}
  class Osc extends Node{constructor(){super();this.type='sine';this.frequency=new Param(440);this.detune=new Param(0)}
    start(t){this.t0=t;window.__osc.push(this)}stop(t){this.t1=t}}
  class Ctx{constructor(){this.state='running';this.destination=new Node();this.sampleRate=44100}
    get currentTime(){return 0}createOscillator(){return new Osc()}createGain(){return new Gain()}
    createBufferSource(){const n=new Node();n.start=function(){};return n}resume(){this.state='running';return Promise.resolve()}
    decodeAudioData(){return Promise.reject(new Error('not used'))}}
  window.AudioContext=Ctx; window.webkitAudioContext=Ctx;
};
const SEED="setWaterOn(true);setWaterGoal(2950);setWaterServe(250);ST.water.log={};ST.water.ent=[];ST.settings.sounds={};";

(async()=>{
  const p=await boot({lang:'en',seed:'lifter',state:SEED});
  if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  await p.page.addInitScript(FAKE);
  await p.page.evaluate(FAKE); await p.page.evaluate('SNDAC=null');
  const card=()=>p.screen("TAB='food';NAV=[];FDAY=null",'.wcard .wbtns');
  await card();
  const glass='.wcard .wbtns .btn.primary', back='.wcard .wbtns .btn.wic';
  const played=()=>p.page.evaluate(()=>window.__osc.map(o=>({type:o.type,f:o.frequency.calls,g:o.to&&o.to.gain?o.to.gain.calls:null,
    dest:!!(o.to&&o.to.to),t0:o.t0,t1:o.t1})));
  const clear=()=>p.page.evaluate('window.__osc=[]');

  await t('the sound is on by default and its kind is the plop',async()=>is(await p.value("sndChoice('water')"),'plop'));
  await t('a glass on the card plays one plop: 420 → 1100 Hz in 60 ms, in to 0.16 in 5 ms, gone by 140 ms',async()=>{
    await clear(); await p.page.click(glass); await p.page.waitForTimeout(60);
    const o=await played();
    is(o.length,1,'oscillators started');
    is(o[0].type,'sine','wave');
    is(o[0].f,[['set',420,0],['exp',1100,0.06]],'frequency sweep');
    is(o[0].g,[['set',0.0001,0],['exp',0.16,0.005],['exp',0.0001,0.14]],'gain envelope');
    ok(o[0].dest,'the gain is not connected to the output');
    is([o[0].t0,o[0].t1],[0,0.16],'start and stop');
  });
  await t('the back arrow is silent',async()=>{
    await clear(); await p.page.click(back); await p.page.waitForTimeout(60);
    is((await played()).length,0,'oscillators started on undo');
  });
  await t('switched off on the water screen: stored as the value none, and silent after a real reload',async()=>{
    await p.page.evaluate("NAV=[{screen:'water',params:{}}];render()"); await p.settled();
    const sw=await p.page.$$('.wscr [role=switch]');
    is(sw.length,2,'switch rows on the water screen (tracker, sound)');
    is(await sw[1].getAttribute('aria-checked'),'true','the sound switch starts on');
    await clear(); await sw[1].click(); await p.page.waitForTimeout(60);
    is(await p.value('ST.settings.sounds.water'),'none','stored');
    is((await played()).length,0,'switching off played a sound');
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    await card();
    is(await p.value("sndChoice('water')"),'none','after the reload');
    await clear(); await p.page.click(glass); await p.page.waitForTimeout(60);
    is(await p.value('waterOf(today())'),250,'the glass was added (the first one was taken back)');
    is((await played()).length,0,'a sound played while switched off');
  });
  await t('switched back on, the switch plays it once so the person hears what came on',async()=>{
    await p.page.evaluate("NAV=[{screen:'water',params:{}}];render()"); await p.settled();
    await clear(); await (await p.page.$$('.wscr [role=switch]'))[1].click(); await p.page.waitForTimeout(60);
    is(await p.value('ST.settings.sounds.water'),'plop','stored');
    is((await played()).length,1,'oscillators on switching on');
  });
  if(!p.clean())await t('no page errors',async()=>{throw new Error(p.errors.join('|'))});
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crash: '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
