/* OVERHUMAN — the real program and the real history, in the shape an AI
   import reader must return them (worker/import-ai.js, domain/import-structure.js).
   Built from real sources only: the six-day Hevy picture as the phone read it
   (test/fixtures-hevy6-words.json) and Ivan's nine logged workouts
   (test/fixtures/real/hevy-ivan-anon.csv). A perfect reading of those sources
   must look exactly like this, so the tests use it as the model's reply. */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','public','js');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const M=new Function('fold',rd('domain/set-spec.js')+'\n;\n'+rd('domain/program-text.js')+';return{parseProgramText}')(s=>String(s).toLowerCase());
const parseCSV=new Function(rd('domain/imports.js').match(/^function parseCSV[\s\S]*?\n\}/m)[0]+';return parseCSV')();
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
let realSets=0, realWorkouts=0, realTimed=0;
(()=>{
  let cur=null, ex=null;
  ROWS.slice(1).filter(r=>r.length>5).forEach(r=>{
    const key=r[C('title')]+r[C('start_time')];
    if(!cur||cur.key!==key){cur={key:key,date:isoOf(r[C('start_time')]),title:r[C('title')],exercises:[]};WORKOUTS.items.push(cur);ex=null;realWorkouts++}
    if(!ex||ex.name!==r[C('exercise_title')]){ex={raw:r[C('exercise_title')],name:r[C('exercise_title')],sets:[]};cur.exercises.push(ex)}
    const w=r[C('weight_kg')], reps=r[C('reps')], sec=r[C('duration_seconds')], km=r[C('distance_km')];
    /* a block of time (Hevy's "Warm Up"): its minutes as the page shows them, no sets */
    if(w===''&&reps===''){if(sec!==''){ex.minutes=+sec/60;if(km!=='')ex.km=+km;realTimed++}return}
    ex.sets.push({w:w===''?null:+w,unit:'kg',reps:reps===''?null:+reps,rir:null,rpe:null,type:TYPE[r[C('set_type')]]||'normal'});
    realSets++;
  });
  WORKOUTS.items.forEach(x=>delete x.key);
})();


module.exports={PROGRAM,WORKOUTS,realSets,realWorkouts,realTimed,REAL};
