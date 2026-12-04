/* OVERHUMAN — one reader for sets and reps (domain/set-spec.js)
   Inputs are real: the count lines of Ivan's six-day Hevy picture as the
   phone's reader produced them (test/fixtures-hevy6-words.json), the day
   headings of the same program, and every logged set of the real Hevy
   history (test/fixtures/real/hevy-ivan-anon.csv). The notation forms the
   import task names ("3×8–12", "4x6", "3 sets of 10", "8-10 @RIR2", "AMRAP",
   "до відмови", "A1/A2") are checked as written there.

   Every expected value below was read off the line by hand — the line is
   the source — not taken from what the code returns. Pound conversion uses
   the exact international pound, 0.45359237 kg.

     node test/set-spec.test.js
*/
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const S=new Function(fs.readFileSync(path.join(ROOT,'domain','set-spec.js'),'utf8')+
  ';return{parseSetSpec,checkSetSpec,setSpecDiffers}')();
const IMP=new Function(fs.readFileSync(path.join(ROOT,'domain','imports.js'),'utf8').match(/^function parseCSV[\s\S]*?\n\}/m)[0]+';return parseCSV')();

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const pick=(p,keys)=>p?keys.map(k=>p[k]):null;
const SR=['sets','repLow','repHigh'];

/* ---------- the real picture ---------- */
t('count lines from the real Hevy picture, as the phone read them',()=>{
  const rows=[
    ['5 sets - 8-15 reps',[5,8,15]],
    ['3 sets: 10-12 reps',[3,10,12]],
    ['3 sets 12-15 reps',[3,12,15]],
    ['2 sets - 8 reps',[2,8,8]],
    ['5 sets - 10-18 reps',[5,10,18]],
    ['3sets- 12-18 reps',[3,12,18]],          // the reader dropped both spaces
    ['2sets-20 reps',[2,20,20]],
    ['3 sets - 10-30 reps',[3,10,30]],
    ['3 sets: 6-12 reps',[3,6,12]],
    ['1set',[1,null,null]]                     // the warm-up row: a count and no reps
  ];
  rows.forEach(([line,want])=>is(pick(S.parseSetSpec(line),SR),want,line+': '));
});
t('every count line of the real picture gives its count and its range',()=>{
  /* The count and the range are taken straight off the line by a plain
     split on its digits, independent of the reader's patterns. */
  const W=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures-hevy6-words.json'),'utf8')).map(a=>({text:a[0],x0:a[1],y0:a[2],x1:a[3],y1:a[4]}));
  const OC=require(path.join(ROOT,'domain','ocr-columns.js'));
  const lines=OC.ocrReadingOrder(W).split('\n').filter(l=>/sets?\b/i.test(l)&&/reps/i.test(l));
  is(lines.length,48,'count lines on the picture (10+9+7+7+7+8 by day, counted on the dump): ');
  lines.forEach(l=>{
    const d=l.match(/\d+/g).map(Number);
    const want=[d[0],d[1],d.length>2?d[2]:d[1]];
    is(pick(S.parseSetSpec(l),SR),want,l+': ');
  });
});
t('a day heading carries the reserve but is not a prescription',()=>{
  const h=S.parseSetSpec('D1 / CUT MESO1 W1 / Upper Heavy / RIR 3');
  is([h.sets,h.repLow,h.rir],[null,null,3]);
  is(S.parseSetSpec('5 Week Mosocycle'),null,'"5 Week" is not five sets: ');
});

/* ---------- the forms the task names ---------- */
t('3×8–12, 4x6, 3 sets of 10, 3 підходи по 10',()=>{
  is(pick(S.parseSetSpec('3×8–12'),SR),[3,8,12]);
  is(pick(S.parseSetSpec('4x6'),SR),[4,6,6]);
  is(pick(S.parseSetSpec('3 sets of 10'),SR),[3,10,10]);
  is(pick(S.parseSetSpec('3 підходи по 10'),SR),[3,10,10]);
  is(pick(S.parseSetSpec('4 сети 8–12 повт.'),SR),[4,8,12]);
  is(pick(S.parseSetSpec('Bench Press 3 х 8-12'),SR),[3,8,12],'Cyrillic х between digits: ');
});
t('8-10 @RIR2, RIR 1-2, @RPE 8.5, @8',()=>{
  is(pick(S.parseSetSpec('8-10 @RIR2'),['sets','repLow','repHigh','rir']),[null,8,10,2]);
  is(pick(S.parseSetSpec('3 x 8-12 RIR 1-2'),['sets','rir','rirHigh']),[3,1,2]);
  is(pick(S.parseSetSpec('3 x 5 @RPE 8.5'),['sets','repLow','rpe']),[3,5,8.5]);
  is(pick(S.parseSetSpec('4 x 6 @8'),['sets','repLow','rpe']),[4,6,8]);
  is(pick(S.parseSetSpec('3 x 10 2 RIR'),['sets','rir']),[3,2],'reserve written after: ');
  is(pick(S.parseSetSpec('3 x 8-12 1-2 RIR'),['repHigh','rir','rirHigh']),[12,1,2]);
});
t('AMRAP and failure, with or without a count',()=>{
  is(pick(S.parseSetSpec('3 x AMRAP'),['sets','repLow','amrap','failure']),[3,null,true,false]);
  is(pick(S.parseSetSpec('AMRAP'),['sets','amrap']),[null,true]);
  is(pick(S.parseSetSpec('3 підходи до відмови'),['sets','failure']),[3,true]);
  is(pick(S.parseSetSpec('2 sets to failure'),['sets','failure']),[2,true]);
  is(pick(S.parseSetSpec('до відмови'),['failure']),[true]);
  is(pick(S.parseSetSpec('3 x 10-12, last set to failure'),['sets','repHigh','failure']),[3,12,true]);
});
t('A1 / A2 are a superset pair',()=>{
  is(S.parseSetSpec('A1. Incline DB Press 3 x 8-12').superset,{group:'A',pos:1});
  is(S.parseSetSpec('A2) Chest-supported row 3x10').superset,{group:'A',pos:2});
  is(S.parseSetSpec('Lateral raise 3x15 superset with rear delt').superset,{group:null,pos:null});
  is(S.parseSetSpec('Bench Press 3 x 8-12').superset,null);
});
t('rest in its usual spellings',()=>{
  is(S.parseSetSpec('3 x 8 rest 90s').rest,90);
  is(S.parseSetSpec('3 x 8, відпочинок 2 хв').rest,120);
  is(S.parseSetSpec('3 x 8 rest 2:30').rest,150);
  is(S.parseSetSpec('3 x 8 3 min rest').rest,180);
});
t('a logged set is weight and reps, never a set count',()=>{
  is(pick(S.parseSetSpec('100 kg x 5'),['sets','w','unit','repLow']),[null,100,'kg',5]);
  is(pick(S.parseSetSpec('225 lb × 5'),['sets','w','unit','repLow']),[null,225,'lb',5]);
  is(pick(S.parseSetSpec('60 x 12 kg'),['sets','w','repLow']),[null,60,12],'"60 x 12" is not sixty sets: ');
  is(S.parseSetSpec('22.5 кг x 10').w,22.5);
  const lp=S.parseSetSpec('Leg press 20 x 10');
  ok(!lp||lp.sets==null,'twenty sets is not a prescription — a weight without its unit');
});
t('nothing to read is null, and junk does not crash or hang',()=>{
  is(S.parseSetSpec(''),null); is(S.parseSetSpec(null),null); is(S.parseSetSpec('Bench Press'),null);
  is(S.parseSetSpec({}),null);
  const t0=Date.now(); S.parseSetSpec('3 x '.repeat(20000)+'a'.repeat(50000)); S.parseSetSpec('9'.repeat(100000));
  ok(Date.now()-t0<1000,'a 130 KB line took '+(Date.now()-t0)+' ms');
});

/* ---------- the check ---------- */
t('every logged set of the real Hevy history is inside the bounds',()=>{
  const rows=IMP(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8'));
  const head=rows[0], col=k=>head.indexOf(k);
  const sets=rows.slice(1).filter(r=>r.length>5&&r[col('weight_kg')]!==''&&r[col('reps')]!=='');
  is(sets.length>150,true,'real sets read: '+sets.length+' ');
  const bad=sets.map(r=>({w:+r[col('weight_kg')],unit:'kg',repLow:+r[col('reps')],repHigh:+r[col('reps')]}))
    .map(s=>S.checkSetSpec(s).issues).filter(x=>x.length);
  is(bad,[],'a real set flagged: ');
});
t('out of bounds is named, never dropped or capped',()=>{
  const c=x=>S.checkSetSpec(x).issues;
  is(c({sets:0}),['sets']); is(c({sets:11}),['sets']); is(c({sets:2.5}),['sets']); is(c({sets:'abc'}),['sets']);
  is(c({sets:3,repLow:0,repHigh:8}),['reps']); is(c({sets:3,repLow:8,repHigh:61}),['reps']);
  is(c({sets:3,repLow:12,repHigh:8}),['reps-order']);
  is(c({rpe:11}),['rpe']); is(c({rir:6}),['rir']); is(c({rest:5}),['rest']);
  is(c({w:700,unit:'kg'}),['weight']); is(c({w:-5,unit:'kg'}),['weight']);
  is(c({sets:3,repLow:8,repHigh:12,rir:2}),[],'a sound row: ');
  is(S.checkSetSpec({sets:12}).spec.sets,12,'the value is kept as written: ');
  is(c({rir:0,rpe:7}),['rir-rpe'],'RIR 0 and RPE 7 contradict each other: ');
  is(c({rir:2,rpe:8}),[],'RIR 2 and RPE 8 agree: ');
});
t('pounds become kilograms once, and say so',()=>{
  const r=S.checkSetSpec({w:225,unit:'lb',repLow:5});
  is([r.spec.w,r.spec.unit,r.spec.fromLb],[102.06,'kg',true]);           // 225 × 0.45359237 = 102.058
  is(r.issues,['lb']);
  is(S.checkSetSpec({w:405,unit:'lb'}).spec.w,183.7,'405 × 0.45359237 = 183.705: ');
  is(S.checkSetSpec({w:1400,unit:'lb'}).issues,['lb','weight'],'635 kg is past 600: ');
});
t('two readings that disagree on a number are named; a gap is not a disagreement',()=>{
  is(S.setSpecDiffers({sets:3,repLow:8,repHigh:12},{sets:3,repLow:8,repHigh:12}),[]);
  is(S.setSpecDiffers({sets:3,repLow:8,repHigh:12},{sets:4,repLow:8,repHigh:15}),['sets','repHigh']);
  is(S.setSpecDiffers({sets:3,repLow:8},{sets:3,repLow:null}),[]);
  is(S.setSpecDiffers({w:60},{w:60.25}),[],'a quarter kilo is rounding: ');
  is(S.setSpecDiffers({w:60},{w:62.5}),['w']);
  is(S.setSpecDiffers(null,{sets:3}),[]);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
