/* OVERHUMAN — the load chip on one-side movements.

   Friend's feedback on "Single Arm Overhead Cable Extension", forwarded by
   Ivan, 15 Dec: no chip said what the kg meant. «Повинна бути така ж сама
   логіка, як з гантелями. Ми вводимо одну руку чи обидві? … це повинно бути
   на всіх single side вправах».

   A dumbbell keeps its own chip ("kg: one dumbbell"). Any other movement done
   one arm or one leg at a time says "kg: one arm" / "kg: one leg", and that is
   what the app counts: the number is stored as typed and its tonnage is
   kg × reps of that one side (20 kg × 12 = 240 kg, by hand). */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const CASES=[
  ['s_single_arm_overhead_cable_extension',{en:'kg: one arm',uk:'кг: одна рука'}],
  ['s_single_arm_cable_row',{en:'kg: one arm',uk:'кг: одна рука'}],
  ['s_single_leg_press',{en:'kg: one leg',uk:'кг: одна нога'}],
  ['s_single_leg_extension',{en:'kg: one leg',uk:'кг: одна нога'}],
  ['s_single_arm_dumbbell_row',{en:'kg: one dumbbell',uk:'кг: 1 гантель'}],
  /* Both sides at once: no chip. */
  ['s_overhead_cable_extension',{en:null,uk:null}],
];
(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    const ids=await pg.evaluate(ids=>ids.filter(id=>!exById(id)),CASES.map(c=>c[0]));
    is(ids,[],'not in the catalogue');
    await pg.evaluate(ids=>{ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      ST.draft.entries=ids.map(id=>({exId:id,src:null,sets:[newSetFor('wr','')],note:'',rest:90,hint:null,ss:null,tgt:{w:null,reps:null,rir:null,lo:8,hi:12}}));
      save();TAB='train';NAV=[{screen:'log',params:{}}];render()},CASES.map(c=>c[0]));
    await pg.waitForTimeout(300);
    const chips=await pg.evaluate(()=>[...document.querySelectorAll('.exblock')].map(b=>{
      const c=[...b.querySelectorAll('.exchips .chipbtn')].map(x=>x.textContent.trim()).find(x=>/^(kg|кг):/.test(x));return c||null}));
    await t('a one-arm cable movement showed no chip saying whose kg it is: every one-side movement says it · '+lang,async()=>{
      is(chips,CASES.map(c=>c[1][lang]));
    });
    await t('the chip says what is counted: 20 kg × 12 on one arm is stored as 20 and is 240 kg of tonnage · '+lang,async()=>{
      const r=await pg.evaluate(()=>{const id='s_single_arm_overhead_cable_extension';
        const en={exId:id,sets:[{w:20,reps:12,done:true,warm:false}]};return[wK(id),wShow(20,id),volOf(en)]});
      is(r,[1,20,240]);
    });
    await t('nothing threw · '+lang,async()=>ok(P.clean(),P.errors.join(' ; ')));
    if(lang==='en'){
      const n=await pg.evaluate(()=>CAT.filter(e=>!wPair(e.id)&&exTrack(e)==='wr'&&wSide(e.id)).map(e=>e.name));
      console.log('one-side movements with the new chip ('+n.length+'): '+n.join(', '));
    }
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
