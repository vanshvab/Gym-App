/* OVERHUMAN — the shape an AI model may hand back for an import
   (domain/import-structure.js)

   The clean cases are real: Ivan's six-day Hevy program as the phone read it
   off his "save as image" (test/fixtures-hevy6-words.json), and his nine real
   logged workouts (test/fixtures/real/hevy-ivan-anon.csv), each written into
   the model's JSON shape — exactly what a perfect reading of those sources
   must look like. Every doubtful case is one of those real records with one
   thing broken, so each test says what a wrong answer from the model does.

   Expected numbers come from the sources: 6 days with 10/7/9/7/8/7
   exercises (counted on the picture, and asserted the same way in
   test/program-text.test.js); the workout and set counts are counted off the
   CSV rows by a separate loop below, not by the code under test.

     node test/import-structure.test.js
*/
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const M=new Function('fold',rd('domain/set-spec.js')+'\n;\n'+rd('domain/program-text.js')+'\n;\n'+rd('domain/import-structure.js')+
  ';return{parseProgramText,checkProgramStructure,checkWorkoutsStructure,importJson,importFlagCount}')(s=>String(s).toLowerCase());
const parseCSV=new Function(rd('domain/imports.js').match(/^function parseCSV[\s\S]*?\n\}/m)[0]+';return parseCSV')();

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const clone=x=>JSON.parse(JSON.stringify(x));

/* ---------- the real program, as a perfect model would return it ---------- */
const W=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures-hevy6-words.json'),'utf8')).map(a=>({text:a[0],x0:a[1],y0:a[2],x1:a[3],y1:a[4]}));
const OC=require(path.join(ROOT,'domain','ocr-columns.js'));
const REAL=M.parseProgramText(OC.ocrReadingOrder(W));
/* raw: the count line in the picture's own print, "N sets - A-B reps" */
const PROGRAM={kind:'program',name:'CUT MESO1',days:REAL.days.map((d,i)=>({name:d.name,order:i,weekday:null,
  items:d.items.map(x=>({raw:x.name+' '+x.sets+' sets - '+x.repLow+(x.repHigh!==x.repLow?'-'+x.repHigh:'')+' reps',
    name:x.name,sets:x.sets,repLow:x.repLow,repHigh:x.repHigh,rir:null,rpe:null,rest:null,superset:null,note:'',conf:0.95}))})),unknownText:[]};

/* ---------- the real history, as a perfect model would return it ---------- */
const ROWS=parseCSV(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8'));
const H=ROWS[0], C=k=>H.indexOf(k);
const TYPE={normal:'normal',warmup:'warmup',failure:'failure',dropset:'drop'};
const MON={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
const isoOf=s=>{const m=s.match(/^(\d{1,2}) (\w{3}) (\d{4})/);return m[3]+'-'+MON[m[2]]+'-'+m[1].padStart(2,'0')};
const WORKOUTS={kind:'workouts',items:[]};
let realSets=0, realWorkouts=0;
(()=>{
  let cur=null, ex=null;
  ROWS.slice(1).filter(r=>r.length>5).forEach(r=>{
    const key=r[C('title')]+r[C('start_time')];
    if(!cur||cur.key!==key){cur={key:key,date:isoOf(r[C('start_time')]),title:r[C('title')],exercises:[]};WORKOUTS.items.push(cur);ex=null;realWorkouts++}
    if(!ex||ex.name!==r[C('exercise_title')]){ex={raw:r[C('exercise_title')],name:r[C('exercise_title')],sets:[]};cur.exercises.push(ex)}
    const w=r[C('weight_kg')], reps=r[C('reps')];
    if(w===''&&reps==='')return;
    ex.sets.push({w:w===''?null:+w,unit:'kg',reps:reps===''?null:+reps,rir:null,rpe:null,type:TYPE[r[C('set_type')]]||'normal'});
    realSets++;
  });
  WORKOUTS.items.forEach(x=>delete x.key);
})();

t('the real program comes through whole, with nothing to check',()=>{
  const r=M.checkProgramStructure(JSON.stringify(PROGRAM));
  ok(r.ok,'refused: '+r.reason);
  is(r.value.days.map(d=>d.items.length),[10,7,9,7,8,7]);
  is(r.value.days.map(d=>d.name),['Upper Heavy','Lower Heavy','Upper Light','Lower Light','Arms & Core','Weak Points']);
  is(r.flags,{},'flags on a clean read: ');
  is(r.dropped,[]);
});
t('the real history comes through whole, with nothing to check',()=>{
  const r=M.checkWorkoutsStructure(WORKOUTS);
  ok(r.ok,'refused: '+r.reason);
  is(r.value.items.length,realWorkouts,'workouts: ');
  is(r.value.items.reduce((a,w)=>a+w.exercises.reduce((b,e)=>b+e.sets.length,0),0),realSets,'sets: ');
  is(r.flags,{});
  ok(r.value.items.some(w=>w.exercises.some(e=>e.sets.some(s=>s.type==='warmup'))),'warm-up sets kept as warm-up');
});

/* ---------- what a wrong answer does ---------- */
t('not JSON, the wrong kind, nothing in it: refused with a reason',()=>{
  is(M.checkProgramStructure('Sorry, I cannot read this image.').reason,'not-json');
  is(M.checkProgramStructure('[1,2,3]').reason,'not-json');
  is(M.checkProgramStructure('{"kind":"program","days":[{"name":"D1","items":[}').reason,'not-json');
  is(M.checkProgramStructure({kind:'workouts',items:[]}).reason,'kind');
  is(M.checkProgramStructure({kind:'program',days:[{name:'D1',items:[]}]}).reason,'empty');
  is(M.checkWorkoutsStructure({kind:'workouts',items:[{date:'2026-03-29',exercises:[]}]}).reason,'empty');
});
t('a code fence or a sentence around the JSON is fine',()=>{
  ok(M.checkProgramStructure('Here it is:\n```json\n'+JSON.stringify(PROGRAM)+'\n```').ok);
});
t('a field the shape does not have is dropped and named',()=>{
  const p=clone(PROGRAM); p.exercises_catalog_ids=['bench1']; p.days[0].items[0].volume=30; p.days[0].items[0].muscle='chest';
  const r=M.checkProgramStructure(p);
  ok(r.dropped.indexOf('exercises_catalog_ids')>=0,'top-level extra not named');
  ok(!('volume' in r.value.days[0].items[0])&&!('muscle' in r.value.days[0].items[0]),'the model may not decide volume or muscle');
});
t('a number that is not a number is dropped and the row flagged',()=>{
  const p=clone(PROGRAM); p.days[0].items[1].sets='three';
  const r=M.checkProgramStructure(p);
  is(r.value.days[0].items[1].sets,null);
  ok(r.flags['d0.i1'].indexOf('not-a-number')>=0,JSON.stringify(r.flags));
});
t('out of bounds is flagged, kept as written',()=>{
  const p=clone(PROGRAM); p.days[1].items[0].repHigh=80; p.days[1].items[1].repLow=15; p.days[1].items[1].repHigh=8;
  p.days[1].items[2].sets=12;
  const r=M.checkProgramStructure(p);
  ok(r.flags['d1.i0'].indexOf('reps')>=0);
  ok(r.flags['d1.i1'].indexOf('reps-order')>=0);
  ok(r.flags['d1.i2'].indexOf('sets')>=0);
  is(r.value.days[1].items[2].sets,12,'not capped: ');
});
t('numbers that disagree with the row\'s own words are flagged, not merged',()=>{
  const p=clone(PROGRAM); const it=p.days[0].items[1]; it.sets=4;          // raw still says 3 sets
  const r=M.checkProgramStructure(p);
  ok((r.flags['d0.i1']||[]).indexOf('raw-differs:sets')>=0,JSON.stringify(r.flags['d0.i1']));
  is(r.value.days[0].items[1].sets,4,'the model\'s number is shown, beside its raw, for the person: ');
});
t('a low confidence is flagged',()=>{
  const p=clone(PROGRAM); p.days[2].items[0].conf=0.4; p.days[2].items[1].conf=7;
  const r=M.checkProgramStructure(p);
  ok(r.flags['d2.i0'].indexOf('low-conf')>=0);
  is(r.value.days[2].items[1].conf,null,'a confidence outside 0..1 is not one: ');
});
t('a warm-up is one block of time; a cardio machine is time and distance',()=>{
  /* the kinds domain/exercise-search.js defines: dur for a warm-up, dist for
     a treadmill or a bike */
  const p=clone(PROGRAM);
  p.days[0].items.unshift({raw:'Warm-up 5 min',name:'Warm-up',sets:1,repLow:10,repHigh:10,conf:0.9});
  p.days[0].items.unshift({raw:'Treadmill 12 min, 1,5 km',name:'Treadmill',sets:3,conf:0.9});
  const r=M.checkProgramStructure(p), a=r.value.days[0].items[1], b=r.value.days[0].items[0];
  is([a.track,a.minutes,a.sets,a.repLow],['dur',5,null,null]);
  is([b.track,b.minutes,b.km,b.sets],['dist',12,1.5,null]);
  is(r.value.days[0].items[2].track,null,'a lift stays a lift: ');
  ok(!r.flags['d0.i0']&&!r.flags['d0.i1'],'a time block needs no sets: '+JSON.stringify(r.flags));
});
t('a weekday in the day\'s name becomes its weekday; a superset tag only A-F',()=>{
  const p=clone(PROGRAM); p.days[0].name='Mon – Upper Heavy'; p.days[1].name='Чт / Lower'; p.days[2].weekday=9;
  p.days[0].items[0].superset='a'; p.days[0].items[1].superset='Z';
  const r=M.checkProgramStructure(p);
  is(r.value.days.slice(0,3).map(d=>d.weekday),[0,3,null]);
  is([r.value.days[0].items[0].superset,r.value.days[0].items[1].superset],['A',null]);
});
t('too much is cut at the limit and said so',()=>{
  const p=clone(PROGRAM); p.days=Array.from({length:30},()=>clone(PROGRAM.days[0]));
  const r=M.checkProgramStructure(p);
  is(r.value.days.length,14); ok(r.dropped.indexOf('days[14+]')>=0);
  const q=clone(PROGRAM); q.days[0].items[0].name='x'.repeat(5000); q.days[0].items[0].raw='\u0000'+'y'.repeat(5000);
  const s=M.checkProgramStructure(q).value.days[0].items[0];
  ok(s.name.length===80&&s.raw.length===200&&s.raw.indexOf('\u0000')<0,'long text cut, control characters gone');
});
t('workouts: a bad date is dropped and asked for; pounds become kilograms and say so',()=>{
  const w=clone(WORKOUTS); w.items[0].date='29 Mar'; w.items[1].date='2026-02-30x';
  const ei=w.items[2].exercises.findIndex(e=>e.sets.length&&e.sets[0].w!=null);
  const s=w.items[2].exercises[ei].sets[0]; s.w=135; s.unit='lb';
  const r=M.checkWorkoutsStructure(w);
  is([r.value.items[0].date,r.value.items[1].date],[null,null]);
  ok(r.flags.w0.indexOf('no-date')>=0&&r.flags.w1.indexOf('no-date')>=0);
  const got=r.value.items[2].exercises[ei].sets[0];
  is([got.w,got.unit,got.fromLb],[61.23,'kg',true]);                         // 135 × 0.45359237 = 61.23497
  ok(r.flags['w2.e'+ei+'.s0'].indexOf('lb')>=0);
});
t('workouts: an unknown set type is dropped to normal, an empty set is gone, 700 kg is flagged',()=>{
  const w=clone(WORKOUTS); const e=w.items[0].exercises[0];
  e.sets[0].type='superset'; e.sets[1]={w:null,reps:null}; e.sets[2].w=700;
  const r=M.checkWorkoutsStructure(w), sets=r.value.items[0].exercises[0].sets;
  is(sets[0].type,'normal'); ok(r.dropped.indexOf('w0.e0.s0.type')>=0);
  is(sets.length,e.sets.length-1,'the empty set dropped: ');
  ok(r.flags['w0.e0.s1'].indexOf('weight')>=0,JSON.stringify(r.flags));
});
t('the count of rows to check is the count of flagged rows',()=>{
  const p=clone(PROGRAM); p.days[0].items[0].sets='x'; p.days[0].items[1].conf=0.1;
  is(M.importFlagCount(M.checkProgramStructure(p)),2);
  is(M.importFlagCount(M.checkProgramStructure(PROGRAM)),0);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
