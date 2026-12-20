/* OVERHUMAN — the catalogue says which movements are done one arm or one leg
   at a time (`side`, domain/catalog.js SIDE; exSide in domain/training.js).

   What the lifter saw: Concentration Curl is one dumbbell in one hand, but its
   name does not say "single arm", so the first ticked set asked "one dumbbell
   or both together?" — and "both" halved every number of the movement for
   good. Ivan, 20 Dec, on the catalogue review: «Так, вносимо».

   Worked by hand, 3 sets × 10 reps at 14 kg, RIR 2, one dumbbell:
     tonnage  3 × 10 × 14                     = 420 kg
     e1RM     Epley, reps + RIR = 12: 14 × (1 + 12/30) = 14 × 1.4 = 19.6 kg
   Had "both" been answered, 14 typed would be kept as 7: 210 kg and 9.8.

   A movement the lifter makes has no `side`: its name still decides
   ("single arm", "one leg", "unilateral", "однією рукою"). The 40 movements of
   the old ONE_SIDE list (15 Dec) all keep the weaker-side cue.             */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* The ONE_SIDE set as it stood in domain/training.js before 20 Dec. */
const OLD_ONE_SIDE=['s_cable_lateral_raise','s_behind_the_back_cable_lateral_raise','s_cross_body_cable_y_raise',
  's_concentration_curl','s_reverse_grip_concentration_curl','s_kroc_row','s_meadows_row','s_cable_kickback',
  's_bulgarian_split_squat','s_barbell_bulgarian_split_squat','s_dumbbell_split_squat','s_barbell_split_squat',
  's_front_foot_elevated_split_squat','s_smith_machine_split_squat','s_bodyweight_split_squat',
  's_dumbbell_lunge','s_walking_lunge','s_reverse_lunge','s_barbell_lunge','s_barbell_walking_lunge',
  's_barbell_reverse_lunge','s_smith_machine_lunge','s_bodyweight_lunge','s_curtsy_lunge','s_lateral_lunge',
  's_barbell_side_lunge','s_deficit_reverse_lunge','s_sliding_reverse_lunge','s_overhead_dumbbell_lunge',
  's_barbell_step_up','s_dumbbell_step_up','s_dumbbell_lateral_step_up','s_pistol_squat','s_assisted_pistol_squat',
  's_standing_leg_curl','s_cable_leg_curl','s_cable_glute_kickback','s_standing_cable_glute_kickback',
  's_machine_glute_kickback','s_glute_kickback_on_floor'];

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, wait=ms=>pg.waitForTimeout(ms||250);
    const sheetText=()=>pg.evaluate(()=>{const e=document.querySelector('#scrim .sheetc');return e?e.innerText:''});

    await t('every id the catalogue marks one-side is a movement in it, with one of the three values · '+lang,async()=>{
      const r=await pg.evaluate(()=>({missing:Object.keys(SIDE).flatMap(s=>SIDE[s]).filter(id=>!exById(id)),
        bad:CAT.filter(e=>e.side!=null&&['arm','leg','stance'].indexOf(e.side)<0).map(e=>e.id)}));
      is(r,{missing:[],bad:[]});
    });
    await t('a one-arm concentration curl never asks one dumbbell or both · '+lang,async()=>{
      await pg.evaluate(()=>{ST.settings.wmode={};ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
        ST.draft.entries=[{exId:'s_concentration_curl',src:null,sets:[newSetFor('wr',''),newSetFor('wr',''),newSetFor('wr','')],note:'',rest:90,hint:null,ss:null,tgt:{w:null,reps:null,rir:null,lo:8,hi:12}}];
        save();TAB='train';NAV=[{screen:'log',params:{}}];render()});
      await wait();
      await pg.fill('#sw_0_0','14');await pg.fill('#sr_0_0','10');
      await pg.evaluate(()=>doneSet(0,0));await wait();
      is(await sheetText(),'','asked one dumbbell or both');
      const r=await pg.evaluate(()=>({w:ST.draft.entries[0].sets[0].w,done:ST.draft.entries[0].sets[0].done,mode:wMode('s_concentration_curl')}));
      is(r,{w:14,done:true,mode:'one'});
    });
    await t('3 × 10 at 14 kg, RIR 2, on one dumbbell: 420 kg of tonnage and an e1RM of 19.6 kg · '+lang,async()=>{
      const r=await pg.evaluate(()=>{const id='s_concentration_curl';
        const en={exId:id,sets:[0,1,2].map(()=>({w:14,reps:10,rir:2,done:true,warm:false}))};
        return[wK(id),wShow(14,id),volOf(en),Math.round(e1rm(14,10,2)*100)/100]});
      is(r,[1,14,420,19.6]);
    });
    await t('the catalogue marks: a one-arm cable movement shows "kg: one arm", a lunge with two dumbbells keeps the question and its cue · '+lang,async()=>{
      const r=await pg.evaluate(()=>[wSide('s_external_rotation'),wSide('s_cable_hip_abduction'),wSide('s_dumbbell_lunge'),
        wSingle('s_dumbbell_lunge'),exOneSide('s_dumbbell_lunge'),wSingle('s_kroc_row'),exSide('s_bench_press')]);
      is(r,['arm','leg','',false,true,true,'']);
    });
    await t('a movement the lifter makes is still read off its name · '+lang,async()=>{
      const r=await pg.evaluate(()=>{
        const mk=(name,eq)=>{const x=addCustomEx({name,pri:['biceps'],eq,track:'wr'});return x.ex?x.ex.id:'ERR '+x.err};
        const a=mk('Zz One Arm Cable Thing','cable'), b=mk('Zz Single Leg Cable Thing','cable'), c=mk('Zz Unilateral Curl Thing','dumbbell'),
          d=mk('Zz Plain Curl Thing','dumbbell'), e=mk('Зз згинання однією рукою','dumbbell');   // cyr-ok a lifter's own name, in their language
        return[exSide(a),exSide(b),exSide(c),exSide(d),exSide(e),wSingle(c),wSingle(d),wSingle(e)]});
      is(r,['arm','leg','side','','arm',true,false,true]);
    });
    await t('the 40 movements of the old one-side list all keep the weaker-side cue · '+lang,async()=>{
      is(await pg.evaluate(ids=>ids.filter(id=>!exOneSide(id)),OLD_ONE_SIDE),[]);
    });
    await t('nothing threw · '+lang,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
