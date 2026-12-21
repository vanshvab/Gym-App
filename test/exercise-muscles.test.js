/* OVERHUMAN — the muscles each movement counts toward, after the 14 Dec audit

   What a lifter saw: rows put nothing on the traps, a close-grip bench put the
   chest down as half a set, flat flies left the front delt out while every
   incline fly and press had it, a dead hang counted toward the back and traps,
   and one set of downward dog was a direct hamstring set on the RP scale.
   Ivan, 14 Dec: «ВИПРАВИТИ, будь ласка». Evidence and levels: docs/science/
   sources.md, row S24.

   Counting itself is unchanged: a target muscle gets 1 set, an assisting one
   0.5 (IND_SET, S20), and the RP landmarks compare target sets.

   Expected values are worked out here by hand from the audit's table
   (the muscles before and after, below) and from set counts taken straight
   off the CSV rows, never read off volumeOf().

   Ivan's real export (test/fixtures/real/hevy-ivan-full-anon.csv, 145
   workouts, 49 calendar weeks with training) through the real importer, the
   work sets of the movements that changed:
     P1 rows        Bent Over Row (Barbell) 79, Seated Cable Row V Grip 48 and
                    Bar Wide Grip 39, Dumbbell Row 32, T Bar Row 14,
                    Iso-Lateral Row 87, Chest Supported Incline Row 3,
                    Landmine Row 3                                = 305 sets
                    traps +305 × 0.5 = +152.5        (+3.11 a week)
     P2 hinges      Romanian Deadlift 42, Deadlift 6               = 48
                    back (lats) −24, erectors +24     (∓0.49 a week)
     P3 close grip  Bench Press - Close Grip 28 rows, 27.5 sets (one drop row is a mini-set): chest +27.5 target, −13.75
                    assisting (it was assisting before) (+0.57 target a week)
     P4 flies       Cable Fly Crossovers 82: front delt +41      (+0.84)
     P5 presses     Chest Press (Machine) 12 (15 rows; the 3 of 12 May 2025,
                    72–81 reps at 5–9 kg, are weight and reps swapped and the
                    importer keeps them out of work sets): front delt +6
     P6 dead hang   Dead Hang 21: back −10.5, traps −10.5
     P7 twist       Torso Rotation 4: abs −4 target, obliques +4 target,
                    abs +2 assisting
     the rest       Ivan logs none of them: 0.

     node test/exercise-muscles.test.js                                      */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
 'domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js','domain/meso.js','domain/session.js',
 'domain/validate.js','domain/records.js','domain/training.js','domain/session-volume.js',
 'domain/import-formats.js','domain/imports.js','data/strings/ai.js','data/ai-limit.js','data/import.js','data/import-ai.js','data/hevy.js','data/strings/food.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    Intl,navigator:{languages:['en-US']},sheet(){},$:()=>null,tr:s=>s,esc:s=>String(s),closeSheet(){},render(){},
    api:async()=>null,signedIn:()=>false,toast(){}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const sorted=o=>{const r={};Object.keys(o).sort().forEach(k=>r[k]=o[k]);return r};
const set=a=>a.slice().sort().join();

/* The audit's table (scratchpad ex-audit/muscles.md, appendix), id → [target before, assisting before,
   target after, assisting after]. The close-grip presses keep the triceps first so the plan builder
   still offers them for the triceps; the chest counts the same in either place. */
const SPEC={
 /* P1 */
  s_barbell_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_pendlay_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_chest_supported_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_seated_cable_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_single_arm_dumbbell_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_bent_over_dumbbell_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_yates_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_reverse_grip_barbell_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_t_bar_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_chest_supported_t_bar_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_seal_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_chest_supported_dumbbell_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_meadows_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_smith_machine_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_seated_machine_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_iso_lateral_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_machine_high_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_machine_low_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_single_arm_machine_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_single_arm_cable_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_wide_grip_cable_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_underhand_cable_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_kettlebell_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_renegade_row:[['back'],['abs','biceps','rdelt'],['back'],['abs','biceps','rdelt','traps']],
  s_inverted_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_feet_elevated_inverted_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_band_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_underhand_dumbbell_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_wide_grip_chest_supported_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_landmine_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_smith_machine_bent_over_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_gorilla_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_suspension_low_row:[['back'],['biceps','rdelt'],['back'],['biceps','rdelt','traps']],
  s_cable_row_bar_grip:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_alternating_dumbbell_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_standing_cable_row:[['back'],['rdelt','biceps'],['back'],['rdelt','biceps','traps']],
  s_kroc_row:[['back'],['rdelt','biceps','forearm'],['back'],['rdelt','biceps','forearm','traps']],
  s_single_arm_cable_row_with_rotation:[['back'],['rdelt','biceps','obliques'],['back'],['rdelt','biceps','obliques','traps']],
 /* P2 */
  s_deadlift:[['hams'],['back','glutes','traps'],['hams'],['erectors','glutes','traps']],
  s_romanian_deadlift:[['hams'],['glutes','back'],['hams'],['glutes','erectors']],
  s_stiff_leg_deadlift:[['hams'],['glutes','back'],['hams'],['glutes','erectors']],
  s_dumbbell_romanian_deadlift:[['hams'],['glutes','back'],['hams'],['glutes','erectors']],
  s_single_leg_romanian_deadlift:[['hams'],['glutes','back'],['hams'],['glutes','erectors']],
  s_smith_machine_romanian_deadlift:[['hams'],['glutes','back'],['hams'],['glutes','erectors']],
  s_deficit_deadlift:[['hams'],['glutes','back','quads'],['hams'],['glutes','erectors','quads']],
  s_dumbbell_deadlift:[['hams'],['glutes','back','quads'],['hams'],['glutes','erectors','quads']],
  s_kettlebell_deadlift:[['hams'],['glutes','back','quads'],['hams'],['glutes','erectors','quads']],
  s_glute_ham_raise:[['hams'],['glutes','back'],['hams'],['glutes','erectors']],
  s_snatch_grip_deadlift:[['hams'],['back','glutes','traps'],['hams'],['erectors','glutes','traps']],
  s_clean_pull:[['hams'],['glutes','traps','back'],['hams'],['glutes','traps','erectors']],
  s_cable_pull_through:[['glutes'],['hams','back'],['glutes'],['hams','erectors']],
  s_kettlebell_swing:[['glutes'],['hams','back'],['glutes'],['hams','erectors']],
  s_single_arm_kettlebell_swing:[['glutes'],['hams','back'],['glutes'],['hams','erectors']],
  s_single_arm_dumbbell_swing:[['glutes'],['hams','back'],['glutes'],['hams','erectors']],
  s_trap_bar_deadlift:[['quads'],['glutes','hams','back','traps'],['quads'],['glutes','hams','erectors','traps']],
 /* P3 */
  s_close_grip_bench_press:[['triceps'],['chest','fdelt'],['triceps','chest'],['fdelt']],
  s_smith_machine_close_grip_bench_press:[['triceps'],['chest','fdelt'],['triceps','chest'],['fdelt']],
  s_close_grip_dumbbell_press:[['triceps'],['chest','fdelt'],['triceps','chest'],['fdelt']],
  s_close_grip_incline_barbell_press:[['triceps'],['chest','fdelt'],['triceps','chest'],['fdelt']],
  s_close_grip_incline_dumbbell_press:[['triceps'],['chest','fdelt'],['triceps','chest'],['fdelt']],
 /* P4 */
  s_cable_fly:[['chest'],[],['chest'],['fdelt']],
  s_pec_deck:[['chest'],[],['chest'],['fdelt']],
  s_dumbbell_fly:[['chest'],[],['chest'],['fdelt']],
  s_single_arm_cable_fly:[['chest'],[],['chest'],['fdelt']],
  s_single_arm_pec_deck:[['chest'],[],['chest'],['fdelt']],
  s_band_chest_fly:[['chest'],[],['chest'],['fdelt']],
 /* P5 */
  s_machine_chest_press:[['chest'],['triceps'],['chest'],['triceps','fdelt']],
  s_squeeze_press:[['chest'],['triceps'],['chest'],['triceps','fdelt']],
  s_band_chest_press:[['chest'],['triceps'],['chest'],['triceps','fdelt']],
  s_clap_push_up:[['chest'],['triceps'],['chest'],['triceps','fdelt']],
  s_one_arm_push_up:[['chest'],['triceps','abs'],['chest'],['triceps','abs','fdelt']],
 /* P6 */
  s_dead_hang:[['forearm'],['back','traps'],['forearm'],[]],
 /* P7 */
  s_rotary_torso_machine:[['abs'],[],['obliques'],['abs']],
  s_windshield_wiper:[['abs'],[],['obliques'],['abs']],
  s_bicycle_crunch_raised_legs:[['abs'],['obliques'],['obliques'],['abs']],
 /* P9 */
  s_single_arm_dumbbell_bench_press:[['chest'],['triceps','fdelt','abs'],['chest'],['triceps','fdelt','obliques']],
  s_single_arm_cable_chest_press:[['chest'],['triceps','fdelt','abs'],['chest'],['triceps','fdelt','obliques']],
  s_single_arm_incline_dumbbell_press:[['chest'],['fdelt','triceps','abs'],['chest'],['fdelt','triceps','obliques']],
  s_single_arm_dumbbell_press:[['fdelt'],['sdelt','triceps','abs'],['fdelt'],['sdelt','triceps','obliques']],
 /* P10 */
  s_downward_dog:[['hams'],['calves','fdelt'],[],[]],
  s_jumping_jack:[['calves'],['sdelt','quads'],[],[]],
  s_high_knees:[['quads'],['calves','abs'],[],[]],
  s_high_knee_skips:[['quads'],['calves'],[],[]],
  s_toe_touch:[['abs'],[],[],[]],
  s_spiderman:[['obliques'],['abs','glutes'],[],[]],
 /* P11 */
  s_sumo_squat:[['quads'],['glutes'],['quads'],['glutes','adduct']],
  s_lateral_lunge:[['glutes'],['quads'],['quads'],['glutes','adduct']],
 /* P12 */
  s_band_front_raise:[['fdelt'],[],['fdelt'],['sdelt']],
  s_suspension_front_raise:[['fdelt'],[],['fdelt'],['sdelt']],
 /* P13 */
  s_rack_pull:[['back'],['traps','glutes','hams'],['erectors'],['glutes','hams','traps']]
};

/* What the catalogue review of 20 Dec (Ivan: «Так, вносимо», S24) and its rest on 21 Dec changed since, on rows of the
   table above: id → [target now, assisting now]. Its own test is test/catalogue-review-1220.test.js.
   Here the 14 Dec decision is still measured on its own: these rows are put back at their 14 Dec
   lists while the history is compared, so the 20 Dec sets (erectors on the barbell row, quads on
   the deadlift) do not land in the 14 Dec deltas. Indented four spaces, so the group reader
   below (two spaces) does not take them for rows of P13. */
const LATER={
    s_barbell_row:[['back'],['rdelt','biceps','traps','erectors']],
    s_pendlay_row:[['back'],['rdelt','biceps','traps','erectors']],
    s_yates_row:[['back'],['rdelt','biceps','traps','erectors']],
    s_smith_machine_bent_over_row:[['back'],['rdelt','biceps','traps','erectors']],
    s_deadlift:[['hams'],['erectors','glutes','traps','quads']],
    s_one_arm_push_up:[['chest'],['triceps','obliques','fdelt']],
    s_bicycle_crunch_raised_legs:[['obliques','abs'],[]],
    s_renegade_row:[['back'],['abs','biceps','rdelt','traps','obliques']]
};
const A=boot();
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
A.hevyImport(CSV);
ok(A.ST.sessions.length===145,'ASSUMPTION BROKEN: the real export imports 145 workouts');
Object.keys(SPEC).forEach(id=>ok(A.exById(id),'ASSUMPTION BROKEN: no catalogue entry '+id));

const sets=n=>Array.from({length:n},()=>({w:40,reps:10,done:true}));
const one=(exId,n)=>A.volumeOf([{id:'t1',date:'2026-12-14',entries:[{exId,sets:sets(n)}]}]);

t('every movement the audit changed counts toward the muscles it decided',()=>{
  const bad=[];
  Object.entries(SPEC).forEach(([id,s])=>{const e=A.exById(id);
    const w=LATER[id]||[s[2],s[3]];
    if(set(e.pri)!==set(w[0])||set(e.sec)!==set(w[1]))bad.push(id+' is '+e.pri+' / '+e.sec+', want '+w[0]+' / '+w[1])});
  is(bad,[],'');
  is(Object.keys(SPEC).length,90,'rows in the decision: ');
});
t('rows count toward the traps',()=>{
  ['s_barbell_row','s_seated_cable_row','s_iso_lateral_row','s_t_bar_row','s_single_arm_dumbbell_row'].forEach(id=>{
    const v=one(id,4); is(v.dir.back,4,id+' back: '); is(v.ind.traps,2,id+' traps (4 x 0.5): ');
  });
});
t('close-grip bench counts toward the chest',()=>{
  const v=one('s_close_grip_bench_press',4);
  is(sorted(v.dir),{chest:4,triceps:4},'target: ');
  is(sorted(v.ind),{fdelt:2},'assisting: ');
  is(A.exById('s_close_grip_bench_press').pri[0],'triceps','the plan builder offers it for the triceps: ');
});
t('flat flies count toward the front delt',()=>{
  ['s_cable_fly','s_pec_deck','s_dumbbell_fly'].forEach(id=>{const v=one(id,4);is(sorted(v.dir),{chest:4},id+' ');is(sorted(v.ind),{fdelt:2},id+' ')});
});
t('a machine chest press counts toward the front delt',()=>{
  is(sorted(one('s_machine_chest_press',4).ind),{fdelt:2,triceps:2});
});
t('Dead Hang is not a back set',()=>{
  const v=one('s_dead_hang',3); is(sorted(v.dir),{forearm:3},'target: '); is(sorted(v.ind),{},'assisting: ');
});
t('Downward Dog is not a hamstring set',()=>{
  const v=one('s_downward_dog',3); is(sorted(v.dir),{},'target: '); is(sorted(v.ind),{},'assisting: ');
  is(A.exTrack(A.exById('s_downward_dog')),'dur','recorded as one block of minutes: ');
});
t('jumping jacks, high knees, toe touches and spidermen are not sets',()=>{
  ['s_jumping_jack','s_high_knees','s_high_knee_skips','s_toe_touch','s_spiderman'].forEach(id=>{
    const v=one(id,3); is([v.dir,v.ind],[{},{}],id+' ');
    is(A.exCountsVolume(A.exById(id)),false,id+' counts as volume: ');
  });
});
t('a deadlift counts toward the erectors, not the lats',()=>{
  const v=one('s_romanian_deadlift',4); is(sorted(v.dir),{hams:4}); is(sorted(v.ind),{erectors:2,glutes:2});
  const d=one('s_deadlift',2); ok(!d.ind.back&&!d.dir.back,'a deadlift still books the lats'); is(d.ind.erectors,1);
});
t('a rack pull is an erector set, not a back set',()=>{
  const v=one('s_rack_pull',3); is(sorted(v.dir),{erectors:3}); is(sorted(v.ind),{glutes:1.5,hams:1.5,traps:1.5});
});
t('a torso rotation counts toward the obliques',()=>{
  const v=one('s_rotary_torso_machine',4); is(sorted(v.dir),{obliques:4}); is(sorted(v.ind),{abs:2});
});
t('a one-arm press counts toward the obliques, not the abs',()=>{
  const v=one('s_single_arm_dumbbell_bench_press',2); is(sorted(v.ind),{fdelt:1,obliques:1,triceps:1});
});
t('a lateral lunge is a quad set and a sumo squat books the adductors',()=>{
  is(sorted(one('s_lateral_lunge',2).dir),{quads:2}); is(sorted(one('s_lateral_lunge',2).ind),{adduct:1,glutes:1});
  is(sorted(one('s_sumo_squat',2).ind),{adduct:1,glutes:1});
});
t('a band front raise counts toward the side delt',()=>{
  is(sorted(one('s_band_front_raise',2).ind),{sdelt:1});
});

/* ---- Ivan's real history, before and after ---- */
/* Work sets straight off the CSV: one line per set, warm-ups left out. */
function csvRows(text){
  const out=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true; else if(c===','){row.push(f);f=''} else if(c==='\n'){row.push(f);out.push(row);row=[];f=''} else if(c!=='\r')f+=c;
  }
  if(f||row.length){row.push(f);out.push(row)}
  return out;
}
const rowsCsv=csvRows(CSV), H=rowsCsv[0], col=n=>H.indexOf(n);
const work=rowsCsv.slice(1).filter(r=>r.length>5&&r[col('set_type')]!=='warmup');
const csvSets=title=>work.filter(r=>r[col('exercise_title')]===title).length;
const TITLES={
  P1:{'Bent Over Row (Barbell)':79,'Seated Cable Row - V Grip (Cable)':48,'Seated Cable Row - Bar Wide Grip':39,'Dumbbell Row':32,
      'T Bar Row':14,'Iso-Lateral Row (Machine)':87,'Chest Supported Incline Row (Dumbbell)':3,'Landmine Row':3},
  P2:{'Romanian Deadlift (Barbell)':42,'Deadlift (Barbell)':6},
  P3:{'Bench Press - Close Grip (Barbell)':28},
  P4:{'Cable Fly Crossovers':82},
  P5:{'Chest Press (Machine)':15},
  P6:{'Dead Hang':21},
  P7:{'Torso Rotation':4}
};
const SWAPPED=3;   // Chest Press (Machine), 12 May 2025: 81, 81 and 72 reps at 8, 5 and 9 kg
const N={};Object.entries(TITLES).forEach(([g,o])=>N[g]=Object.values(o).reduce((a,b)=>a+b,0));
N.P5-=SWAPPED;
/* 9 Jun 2025, close grip: 100 × 3, 90 × 5, 80 × 9, then a "dropset" row 50 × 8 — lighter than the set before, so it is
   that set's mini-set and counts half a set (dropFold, S153): 27 sets and a half, not 28. */
const FOLDED={P3:0.5};
Object.keys(FOLDED).forEach(g=>N[g]-=FOLDED[g]);
const WEEKS=(()=>{const M={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11},w=new Set();
  rowsCsv.slice(1).forEach(r=>{const m=/^(\d+) (\w+) (\d{4})/.exec(r[col('start_time')]||'');if(!m)return;
    const d=new Date(Date.UTC(+m[3],M[m[2]],+m[1])),dow=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-dow);w.add(d.toISOString().slice(0,10))});
  return w.size})();
/* The expected change per group, in sets over the whole history: target sets, assisting sets × 0.5. */
const WANT={
  P1:{ind:{traps:N.P1*0.5}},
  P2:{ind:{back:-N.P2*0.5,erectors:N.P2*0.5}},
  P3:{dir:{chest:N.P3},ind:{chest:-N.P3*0.5}},
  P4:{ind:{fdelt:N.P4*0.5}},
  P5:{ind:{fdelt:N.P5*0.5}},
  P6:{ind:{back:-N.P6*0.5,traps:-N.P6*0.5}},
  P7:{dir:{abs:-N.P7,obliques:N.P7},ind:{abs:N.P7*0.5}}
};
const GROUPS={};
(()=>{let g=null;fs.readFileSync(__filename,'utf8').split('\n').forEach(l=>{const m=/^ \/\* (P\d+) \*\/$/.exec(l);if(m)g=m[1];
  const r=/^  (s_[a-z0-9_]+):\[/.exec(l);if(r&&g)(GROUPS[g]=GROUPS[g]||[]).push(r[1])})})();
/* Put a group's muscles back as they were, measure, and restore. */
function withBefore(ids,fn){
  const saved=ids.map(id=>{const e=A.exById(id);const o={e,pri:e.pri,sec:e.sec,track:e.track,t:e.t};
    e.pri=SPEC[id][0].slice();e.sec=SPEC[id][1].slice();if(!SPEC[id][2].length){delete e.track}return o});
  try{return fn()}finally{saved.forEach(o=>{o.e.pri=o.pri;o.e.sec=o.sec;if(o.track!==undefined)o.e.track=o.track})}
}
const diff=(a,b)=>{const o={};['dir','ind'].forEach(t=>{const d={};new Set(Object.keys(a[t]).concat(Object.keys(b[t]))).forEach(k=>{
  const x=+((a[t][k]||0)-(b[t][k]||0)).toFixed(6);if(x)d[k]=x});o[t]=sorted(d)});return o};
/* The 14 Dec state: every LATER row back at the audit's "after" lists. */
function at1214(fn){
  const saved=Object.keys(LATER).map(id=>{const e=A.exById(id);const o={e,pri:e.pri,sec:e.sec};e.pri=SPEC[id][2].slice();e.sec=SPEC[id][3].slice();return o});
  try{return fn()}finally{saved.forEach(o=>{o.e.pri=o.pri;o.e.sec=o.sec})}
}
const after=at1214(()=>A.volumeOf(A.ST.sessions));

t('the history the expectations were worked out on',()=>{
  is(WEEKS,49,'calendar weeks with training: ');
  Object.values(TITLES).forEach(o=>Object.entries(o).forEach(([title,n])=>is(csvSets(title),n,title+' work sets in the CSV: ')));
  is(work.filter(r=>r[col('exercise_title')]==='Chest Press (Machine)'&&+r[col('reps')]>=72).length,SWAPPED,'swapped rows: ');
  is(Object.keys(GROUPS).length,12,'groups read: ');
});
Object.keys(WANT).forEach(g=>t('Ivan\'s history: '+g+' moves exactly what the audit worked out',()=>{
  const before=at1214(()=>withBefore(GROUPS[g],()=>A.volumeOf(A.ST.sessions)));
  const d=diff(after,before);
  is(d,{dir:sorted(WANT[g].dir||{}),ind:sorted(WANT[g].ind||{})});
}));
t('Ivan\'s history: the groups he does not log move nothing',()=>{
  ['P9','P10','P11','P12','P13'].forEach(g=>{const before=at1214(()=>withBefore(GROUPS[g],()=>A.volumeOf(A.ST.sessions)));
    is(diff(after,before),{dir:{},ind:{}},g+' ')});
});
t('Ivan\'s week: rows add 3.1 sets to the traps, close grip 0.56 target sets to the chest',()=>{
  const before=at1214(()=>withBefore([].concat(...Object.values(GROUPS)),()=>A.volumeOf(A.ST.sessions)));
  const d=diff(after,before), wk=x=>+(x/WEEKS).toFixed(2);
  is(wk(N.P1*0.5),3.11,'P1 alone, traps a week: ');
  is(wk(d.dir.chest),0.56,'chest target a week: ');
  is(sorted(d.dir),{abs:-4,chest:27.5,obliques:4},'all groups, target sets: ');
  is(sorted(d.ind),{abs:2,back:-34.5,chest:-13.75,erectors:24,fdelt:47,traps:142},'all groups, assisting sets x 0.5: ');
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
