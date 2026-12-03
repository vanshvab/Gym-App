/* OVERHUMAN — Hevy import
   Reads the CSV export: sessions, warm-ups, supersets, RPE.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   Hevy import — the CSV from Hevy › Settings › Export Data
   Columns: title, start_time, end_time, description, exercise_title,
   superset_id, exercise_notes, set_index, set_type, weight_kg, reps,
   distance_km, duration_seconds, rpe
   ============================================================ */
function parseCSV(text){
  const rows=[]; let row=[], cell='', q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){
      if(ch==='"'){ if(text[i+1]==='"'){cell+='"';i++} else q=false }
      else cell+=ch;
    } else if(ch==='"') q=true;
    else if(ch===','){ row.push(cell); cell='' }
    else if(ch==='\n'){ row.push(cell); rows.push(row); row=[]; cell='' }
    else if(ch!=='\r') cell+=ch;
  }
  if(cell.length||row.length){ row.push(cell); rows.push(row) }
  return rows.filter(r=>r.length>1);
}

/* Hevy writes names like "Bench Press (Barbell)" — the catalogue does not.
   Two keys are taken from every title, because the bracket is not decoration:

     fullKey  every word, bracket included — "shrug smith machine"
     normName the bracket thrown away      — "shrug"

   Matching on normName alone is what broke the first import. Four kinds of
   shrug — Smith, cable, dumbbell, machine — all reduce to "shrug", so the
   first one imported swallowed the other three and 147 sets of Smith shrugs
   ended up in one history with cable shrugs. A weight progression read off
   that history is not wrong by a little; it is meaningless. The same went for
   the Smith calf raise landing on the machine calf raise, and the barbell
   preacher curl landing on the machine one.                                */
function normName(s){
  return String(s||'').replace(/\([^)]*\)/g,' ').replace(/[^a-zа-яїієґ0-9 ]/gi,' ')
    .replace(/\s+/g,' ').trim().toLowerCase();
}
function fullKey(s){
  return String(s||'').replace(/[^a-zа-яїієґ0-9 ]/gi,' ').replace(/\s+/g,' ').trim().toLowerCase();
}
/* What the bracket says about equipment. null means it says something else —
   "(Weighted)" and "(Assisted)" describe load, not a machine. */
const HEVY_EQ={barbell:'barbell',dumbbell:'dumbbell',machine:'machine',cable:'cable',
  smith:'smith','smith machine':'smith',bodyweight:'bodyweight',band:'band',
  kettlebell:'kettlebell',plate:'plate','machine plates':'machine'};
function hevyEquip(title){
  const m=/\(([^)]*)\)/.exec(String(title||''));
  if(!m)return null;
  const k=m[1].replace(/[^a-z ]/gi,' ').replace(/\s+/g,' ').trim().toLowerCase();
  return HEVY_EQ[k]||null;
}

/* Hevy's name for a movement, and ours. A value is either the catalogue name
   or [name, variation]. Keyed by fullKey, so the bracket matters.

   Where Hevy splits a movement by grip or handle and we treat that as a
   variation of one movement, the variation rides along: the V handle row and
   the wide bar row are one cable row with two handles, and the history stays
   in one place while still being splittable.                               */
const HEVY_ALIAS={
  'bench press dumbbell':'Dumbbell Bench Press',
  'front raise barbell':'Barbell Front Raise',
  'front raise cable':'Cable Front Raise',
  'lateral raise cable':'Cable Lateral Raise',
  'reverse curl dumbbell':'Dumbbell Reverse Curl',
  'behind the back curl cable':'Bayesian Curl',
  'bench press close grip barbell':'Close Grip Bench Press',
  'bent over row barbell':'Barbell Row',
  'bicep curl barbell':'Barbell Curl',
  'bicep curl cable':'Cable Curl',
  'bicep curl dumbbell':'Dumbbell Curl',
  'cable fly crossovers':'Cable Fly',
  'calf press machine':'Leg Press Calf Raise',
  'chest dip':'Dip',
  'chest press machine':'Machine Chest Press',
  'chest supported incline row dumbbell':'Chest Supported Dumbbell Row',
  'dumbbell row':'Single Arm Dumbbell Row',
  'ez bar biceps curl':'EZ Bar Curl',
  'hip abduction machine':'Hip Abduction Machine',
  'hip adduction machine':'Hip Adduction Machine',
  'hip thrust machine':'Machine Hip Thrust',
  'incline bench press barbell':'Incline Barbell Press',
  'incline bench press dumbbell':'Incline Dumbbell Press',
  'incline bench press smith machine':'Smith Machine Incline Press',
  'lat pulldown close grip cable':'Close Grip Lat Pulldown',
  'lat pulldown machine':'Iso-Lateral Lat Pulldown',
  'lying neck curls weighted':'Neck Curl',
  'lying neck extension weighted':'Neck Extension',
  'overhead triceps extension cable':'Overhead Cable Extension',
  'preacher curl barbell':'Barbell Preacher Curl',
  'pull up assisted':'Assisted Pull Up',
  'rear delt reverse fly cable':'Cable Rear Delt Fly',
  'rear delt reverse fly dumbbell':'Rear Delt Fly',
  'reverse fly single arm cable':'Single Arm Cable Rear Delt Fly',
  'seated cable row bar wide grip':['Seated Cable Row',{handle:'wide'}],
  'seated cable row v grip cable':['Seated Cable Row',{handle:'v'}],
  'seated incline curl dumbbell':'Incline Dumbbell Curl',
  'seated palms up wrist curl':'Wrist Curl',
  'seated shoulder press machine':'Machine Shoulder Press',
  'seated wrist extension barbell':'Barbell Reverse Wrist Curl',
  'shoulder press dumbbell':'Dumbbell Shoulder Press',
  'shoulder press machine plates':'Machine Shoulder Press',
  'shrug cable':'Cable Shrug',
  'shrug dumbbell':'Dumbbell Shrug',
  'shrug machine':'Machine Shrug',
  'shrug smith machine':'Smith Machine Shrug',
  'single arm lateral raise cable':'Cable Lateral Raise',
  'single arm triceps pushdown cable':'Single Arm Cable Pushdown',
  'skullcrusher barbell':'Skull Crusher',
  'skullcrusher dumbbell':'Dumbbell Skull Crusher',
  'squat barbell':'Back Squat',
  'squat smith machine':'Smith Machine Squat',
  'standing calf raise smith':'Smith Machine Calf Raise',
  'straight arm lat pulldown cable':'Straight Arm Pulldown',
  'back extension weighted hyperextension':'Weighted Back Extension',
  'decline crunch weighted':'Decline Crunch',
  'triceps kickback cable':'Cable Kickback',
  'triceps rope pushdown':['Triceps Pushdown',{handle:'rope'}],
  'torso rotation':'Rotary Torso Machine'
};

/* "Warm Up" is a row Hevy writes for a block that is not a movement. It is
   kept — the sets are real — but it is not an exercise missing a muscle, and
   the import must not nag about it. */
const HEVY_NOT_A_MOVEMENT={'warm up':1,'cardio':1,'stretching':1,'cool down':1};

/* Built once: the catalogue by name, and by name without the bracket. */
let _byName=null,_byBare=null;
function catIndex(){
  if(_byName)return;
  _byName=new Map(); _byBare=new Map();
  CAT.forEach(e=>{
    _byName.set(fullKey(e.name),e);
    const b=normName(e.name);
    if(!_byBare.has(b))_byBare.set(b,[]);
    _byBare.get(b).push(e);
  });
}
/* Returns {ex, v} for a Hevy title, or null when the catalogue has no match
   we are willing to claim. Order matters: the explicit table first, then the
   whole name, then the bare name — and the bare name only when equipment does
   not contradict it, because that is the step that used to merge movements. */
function matchHevy(title){
  catIndex();
  const fk=fullKey(title), eq=hevyEquip(title);
  const al=HEVY_ALIAS[fk];
  if(al){
    const nm=Array.isArray(al)?al[0]:al, v=Array.isArray(al)?al[1]:null;
    const ex=_byName.get(fullKey(nm));
    if(ex)return{ex,v};
  }
  const whole=_byName.get(fk);
  if(whole)return{ex:whole,v:null};
  const bare=_byBare.get(normName(title));
  if(bare&&bare.length){
    if(eq){
      const same=bare.find(e=>e.eq===eq);
      if(same)return{ex:same,v:null};
      return null;                 // equipment given and nothing matches it
    }
    if(bare.length===1)return{ex:bare[0],v:null};
    return null;                   // ambiguous without equipment: do not guess
  }
  return null;
}
/* Read top to bottom, first hit wins, so the specific patterns come first.
   "Hip adduction" has to be caught before "hip", "external rotation" before
   "rotation", and "woodchop" before "ab". */
const MUSCLE_HINTS=[
  [/hip adduction|adductor|inner thigh|copenhagen|cossack/,'adduct'],
  [/hip abduction|abductor|clamshell|lateral walk|monster walk/,'abduct'],
  [/external rotation|internal rotation|rotator|cuff|cuban/,'cuff'],
  [/oblique|torso rotation|woodchop|russian twist|side bend|pallof|side plank|suitcase/,'obliques'],
  [/back extension|hyperextension|erector|good morning|superman|bird ?dog/,'erectors'],
  [/tibialis|dorsiflex|shin/,'tibialis'],
  [/bench|chest|pec|fly|dip|push ?up/,'chest'],
  [/squat|leg press|leg extension|lunge|hack|quad/,'quads'],
  [/deadlift|rdl|romanian|leg curl|ham/,'hams'],
  [/hip thrust|glute/,'glutes'],
  [/calf/,'calves'],
  [/row|pulldown|pull ?up|chin ?up|lat |pullover/,'back'],
  [/shrug|trap/,'traps'],
  [/neck/,'neck'],
  [/lateral raise|side delt/,'sdelt'],
  [/rear delt|face pull|reverse (pec|fly)/,'rdelt'],
  [/overhead press|shoulder press|military|front raise/,'fdelt'],
  [/curl/,'biceps'],
  [/tricep|pushdown|skull|extension.*(tricep|overhead)/,'triceps'],
  [/wrist|forearm/,'forearm'],
  [/crunch|plank|ab |abs|leg raise|hanging/,'abs'],
];
function guessMuscle(name){
  const n=normName(name);
  for(const [re,m] of MUSCLE_HINTS) if(re.test(n)) return m;
  return null;
}
/* Returns {exId, v}. A movement the catalogue holds is linked to it, with its
   technique, its stretch grading and its muscle; only what the catalogue does
   not have becomes a new exercise of the lifter's own.

   The lifter's own exercises are matched on the WHOLE name, bracket included.
   Matching them the old way — bracket stripped — is how four shrugs became
   one. */
function resolveExercise(title,made){
  const hit=matchHevy(title);
  if(hit)return{exId:hit.ex.id,v:hit.v};
  const fk=fullKey(title);
  const own=ST.customEx.find(e=>fullKey(e.name)===fk);
  if(own)return{exId:own.id,v:null};
  const m=guessMuscle(title);
  const ex={id:'u_'+uid(),name:String(title).trim(),pri:m?[m]:[],sec:[],
            eq:hevyEquip(title)||'other',t:'isolation',custom:true,imported:true,
            nomus:HEVY_NOT_A_MOVEMENT[fk]?1:0};
  ST.customEx.push(ex); made.push(ex);
  return{exId:ex.id,v:null};
}

/* Repair, for history imported before the matching above existed.
   Walks the lifter's own exercises; any that the catalogue can now claim is
   rewritten into every session that used it and then dropped. Returns what it
   did, because silently rewriting someone's training history and saying
   nothing is not acceptable even when the rewrite is right. */
function relinkImported(){
  const moved=[],merged=[];
  const map={};
  ST.customEx.slice().forEach(e=>{
    if(!e.imported)return;
    const hit=matchHevy(e.name);
    if(hit){map[e.id]={id:hit.ex.id,v:hit.v};moved.push([e.name,hit.ex.name]);return}
    /* a duplicate of another of the lifter's own, created by the old matcher */
    const twin=ST.customEx.find(o=>o!==e&&fullKey(o.name)===fullKey(e.name));
    if(twin&&twin.id<e.id){map[e.id]={id:twin.id,v:null};merged.push(e.name)}
  });
  if(!Object.keys(map).length)return{moved:[],merged:[]};
  ST.sessions.forEach(s=>s.entries.forEach(en=>{
    const to=map[en.exId];
    if(to){en.exId=to.id; if(to.v&&!en.v)en.v=to.v}
  }));
  (ST.mesos||[]).forEach(m=>(m.days||[]).forEach(d=>(d.ex||[]).forEach(en=>{
    const to=map[en.exId]; if(to)en.exId=to.id;
  })));
  ST.customEx=ST.customEx.filter(e=>!map[e.id]);
  save();
  return{moved,merged};
}
function hevyDate(s){
  s=String(s||'').trim();
  let d=new Date(s);
  if(isNaN(d)){                                  // "1 Dec 2026, 18:30"
    d=new Date(s.replace(',',''));
  }
  return isNaN(d)?null:d;
}

/* ---------- taking an import back ----------
   Every import writes one entry here with the ids it created, so undoing it
   removes exactly what it added and nothing a later session touched. Without
   this the wrong file was permanent: the only way back was wiping everything.
   Kept short — the last few are all anyone needs. */
function newImportBatch(kind,name){
  if(!ST.imports)ST.imports=[];
  const b={id:'i'+uid(),kind:kind,name:String(name||''),at:Date.now(),
           sessions:[],ex:[],bw:[],ms:[]};
  ST.imports.unshift(b);
  ST.imports=ST.imports.slice(0,8);
  return b;
}
function undoImport(id){
  const b=(ST.imports||[]).find(x=>x.id===id);
  if(!b)return null;
  const S={},E={},W={},M={};
  b.sessions.forEach(x=>S[x]=1); b.ex.forEach(x=>E[x]=1);
  b.bw.forEach(x=>W[x]=1); b.ms.forEach(x=>M[x]=1);
  const out={sessions:ST.sessions.filter(x=>S[x.id]).length,
             ex:ST.customEx.filter(x=>E[x.id]).length,
             bw:(ST.profile.bw||[]).filter(x=>W[x.date]).length,
             ms:(ST.profile.ms||[]).filter(x=>M[x.date]).length};
  ST.sessions=ST.sessions.filter(x=>!S[x.id]);
  ST.customEx=ST.customEx.filter(x=>!E[x.id]);
  ST.profile.bw=(ST.profile.bw||[]).filter(x=>!W[x.date]);
  ST.profile.ms=(ST.profile.ms||[]).filter(x=>!M[x.date]);
  ST.imports=ST.imports.filter(x=>x.id!==id);
  save();
  return out;
}
/* The undone import is described rather than counted, because "скасовано"
   with no numbers under it asks the lifter to trust that the right thing
   went away. */
function undoImportSheet(id){
  const r=undoImport(id);
  if(!r){sheet('<h3>Нема чого скасовувати</h3>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Добре</button>');return}
  const bits=[];
  if(r.sessions)bits.push('тренувань: '+r.sessions);
  if(r.ex)bits.push('своїх вправ: '+r.ex);
  if(r.bw)bits.push('днів ваги: '+r.bw);
  if(r.ms)bits.push('днів з обхватами: '+r.ms);
  sheet('<h3>Імпорт скасовано</h3>'+
    '<p class="muted sm" style="margin-top:8px">Прибрано '+(bits.length?esc(bits.join(', ')):'нічого — записи вже змінені або видалені')+
    '. Решта даних на місці.</p>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>');
}
function lastImport(kind){
  return (ST.imports||[]).find(b=>!kind||b.kind===kind)||null;
}

function importHevySheet(){
  sheet('<h3>Імпорт із Hevy</h3>'+
    '<p class="muted sm">У Hevy: Profile → Settings → Export Data → надійде CSV на пошту. '+
    'Збережи файл і вибери його тут. Нічого не перезапишеться — тренування, яких ще немає, просто додадуться.</p>'+
    '<input type="file" accept=".csv,text/csv" id="hv_f" style="margin-top:14px" onchange="doHevyImport(this)">'+
    '<div id="hv_msg" class="tiny muted" style="margin-top:12px"></div>'+
    '<button class="btn block ghost sm" style="margin-top:14px" onclick="closeSheet()">Скасувати</button>');
}
function doHevyImport(inp){
  const f=inp.files[0]; if(!f)return;
  const msg=()=>$('#hv_msg');
  if(msg())msg().textContent=tr('Читаю файл…');
  const r=new FileReader();
  r.onload=()=>{
    try{ hevyImport(r.result) }
    catch(e){ if(msg())msg().textContent=tr('Не вдалось розібрати файл: '+e.message) }
  };
  r.readAsText(f);
}
function hevyImport(text){
  const rows=parseCSV(text);
  if(rows.length<2)throw new Error('файл порожній');
  const head=rows[0].map(h=>h.trim().toLowerCase());
  const col=n=>head.indexOf(n);
  const iTitle=col('title'), iStart=col('start_time'), iEnd=col('end_time'),
        iEx=col('exercise_title'), iSS=col('superset_id'), iNote=col('exercise_notes'),
        iType=col('set_type'), iW=col('weight_kg'), iR=col('reps'), iRpe=col('rpe');
  if(iStart<0||iEx<0)throw new Error('це не схоже на експорт Hevy');

  const batch=newImportBatch('workouts','тренування');
  const made=[], byStart={};
  for(let i=1;i<rows.length;i++){
    const r=rows[i]; if(!r[iStart]||!r[iEx])continue;
    (byStart[r[iStart]]=byStart[r[iStart]]||[]).push(r);
  }
  const have={}; ST.sessions.forEach(s=>{ if(s.hevy)have[s.hevy]=1 });
  let added=0, skipped=0;

  Object.keys(byStart).forEach(start=>{
    if(have[start]){skipped++;return}
    const rs=byStart[start], d=hevyDate(start);
    if(!d)return;
    const end=iEnd>=0?hevyDate(rs[0][iEnd]):null;
    const entries=[], order=[];
    rs.forEach(r=>{
      const name=r[iEx];
      if(order.indexOf(name)<0){
        order.push(name);
        const res=resolveExercise(name,made);
        entries.push({exId:res.exId,v:res.v||null,sets:[],
          note:(iNote>=0?r[iNote]:'')||'',rest:ST.settings.rest,fb:null,
          ss:(iSS>=0&&r[iSS])?('hv'+r[iSS]):null});
      }
      const en=entries[order.indexOf(name)];
      const type=(iType>=0?r[iType]:'').toLowerCase();
      const w=parseFloat(r[iW])||0, reps=parseInt(r[iR])||0;
      if(!reps&&!w)return;
      const rpe=iRpe>=0?parseFloat(r[iRpe]):NaN;
      en.sets.push({w,reps,
        rir:isNaN(rpe)?'':clamp(Math.round(10-rpe),0,5),
        done:true, warm:type.indexOf('warm')>=0,
        fail:type.indexOf('fail')>=0||(!isNaN(rpe)&&rpe>=10)});
    });
    const clean=entries.filter(e=>e.sets.length);
    if(!clean.length)return;
    const sid=uid(); batch.sessions.push(sid);
    ST.sessions.push({id:sid,hevy:start,date:iso(d),started:d.getTime(),
      mesoId:null,week:0,dayIdx:0,
      dayName:(iTitle>=0?rs[0][iTitle]:'')||'Hevy',
      durationMin:end?Math.max(0,Math.round((end-d)/60000)):0,
      entries:clean});
    added++;
  });

  ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  save();
  batch.ex=made.filter(e=>ST.customEx.some(c=>c.id===e.id)).map(e=>e.id);
  const fixed=relinkImported();
  batch.ex=batch.ex.filter(id=>ST.customEx.some(c=>c.id===id));  // relinked ones are gone
  save();
  /* Still worth asking about only if it is a real movement, has no muscle,
     and the relink above did not just fold it into the catalogue. */
  const noMuscle=made.filter(e=>!e.pri.length&&!e.nomus&&ST.customEx.some(c=>c.id===e.id));
  let h='<h3>Імпорт завершено</h3>'+
    '<div class="card" style="margin-top:12px"><div class="row" style="gap:20px">'+
    '<div><div class="tiny dim">Додано</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+added+'</b></div>'+
    '<div><div class="tiny dim">Вже було</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+skipped+'</b></div>'+
    '<div><div class="tiny dim">Нових вправ</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+made.length+'</b></div></div></div>';
  if(fixed.moved.length||fixed.merged.length){
    h+='<p class="muted sm" style="margin-top:14px">Підвʼязано до бази: '+fixed.moved.length+
       (fixed.merged.length?', злито дублів: '+fixed.merged.length:'')+
       '. Ці вправи були імпортовані раніше як власні й тепер мають опис, техніку та спільну історію.</p>'+
       (fixed.moved.length?'<div class="card tiny" style="margin-top:8px">'+
         fixed.moved.slice(0,14).map(m=>'<div class="lrow"><span class="grow">'+esc(m[0])+'</span><span class="dim">→ '+esc(m[1])+'</span></div>').join('')+
         (fixed.moved.length>14?'<div class="dim" style="margin-top:6px">…і ще '+(fixed.moved.length-14)+'</div>':'')+
       '</div>':'');
  }
  if(noMuscle.length){
    h+='<p class="muted sm" style="margin-top:14px">Вправ без визначеного мʼяза: '+noMuscle.length+'. '+
      'Поки він не вказаний, вони не рахуються в обʼємі проти MEV/MAV/MRV — історія ваг і повторів ціла.</p>'+
      '<div class="card" style="margin-top:10px">'+noMuscle.slice(0,12).map(e=>
      '<div class="lrow"><span class="grow sm">'+esc(e.name)+'</span>'+
      '<select onchange="setExMuscle(\''+e.id+'\',this.value)" style="width:auto">'+
      '<option value="">—</option>'+Object.keys(MUS).map(k=>'<option value="'+k+'">'+mn(k)+'</option>').join('')+
      '</select></div>').join('')+'</div>';
  }
  h+='<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>';
  h+='<button class="btn block ghost sm" style="margin-top:8px" onclick="undoImportSheet(\''+batch.id+'\')">Скасувати цей імпорт</button>';
  sheet(h);
}
/* ============================================================
   Measurements — a second, separate export from Hevy
   Columns: date, weight_kg, fat_percent, neck_cm, shoulder_cm, chest_cm,
   left_bicep_cm, right_bicep_cm, left_forearm_cm, right_forearm_cm,
   abdomen_cm, waist_cm, hips_cm, left_thigh_cm, right_thigh_cm,
   left_calf_cm, right_calf_cm

   Its own file and its own button, because it is its own kind of data: the
   workout export is a log of what was done, this is a record of what the body
   is. Most rows carry only a weight; a handful carry the tape. Both shapes are
   normal and neither overwrites the other.
   ============================================================ */
const MEASURE_COL={neck_cm:'neck',shoulder_cm:'shoulder',chest_cm:'chest',
  left_bicep_cm:'bicepL',right_bicep_cm:'bicepR',
  left_forearm_cm:'forearmL',right_forearm_cm:'forearmR',
  abdomen_cm:'abdomen',waist_cm:'waist',hips_cm:'hips',
  left_thigh_cm:'thighL',right_thigh_cm:'thighR',
  left_calf_cm:'calfL',right_calf_cm:'calfR'};

function importMeasureSheet(){
  sheet('<h3>Імпорт замірів</h3>'+
    '<p class="muted sm">У Hevy це окремий файл: Profile → Settings → Export Data. '+
    'Крім тренувань надходить <b>measurement_data.csv</b> — вага, відсоток жиру й обхвати. '+
    'Вибери саме його. Наявні записи не перезаписуються.</p>'+
    '<input type="file" accept=".csv,text/csv" id="ms_f" style="margin-top:14px" onchange="doMeasureImport(this)">'+
    '<div id="ms_msg" class="tiny muted" style="margin-top:12px"></div>'+
    '<button class="btn block ghost sm" style="margin-top:14px" onclick="closeSheet()">Скасувати</button>');
}
function doMeasureImport(inp){
  const f=inp.files[0]; if(!f)return;
  const msg=()=>$('#ms_msg');
  if(msg())msg().textContent=tr('Читаю файл…');
  const r=new FileReader();
  r.onload=()=>{
    try{ measureImport(r.result) }
    catch(e){ if(msg())msg().textContent=tr('Не вдалось розібрати файл: '+e.message) }
  };
  r.readAsText(f);
}
function measureImport(text){
  const rows=parseCSV(text);
  if(rows.length<2)throw new Error('файл порожній');
  const head=rows[0].map(h=>h.trim().toLowerCase().replace(/^"|"$/g,''));
  const iDate=head.indexOf('date');
  if(iDate<0)throw new Error('це не схоже на експорт замірів Hevy');
  const iW=head.indexOf('weight_kg'), iF=head.indexOf('fat_percent');
  const cols=Object.keys(MEASURE_COL).map(c=>[head.indexOf(c),MEASURE_COL[c]]).filter(p=>p[0]>=0);
  if(iW<0&&!cols.length)throw new Error('у файлі немає ні ваги, ні обхватів');

  const num=v=>{const n=parseFloat(String(v||'').replace(',','.'));return isNaN(n)?null:n};
  const batch=newImportBatch('measures','заміри');
  let wAdded=0,wHad=0,mAdded=0,bad=0;
  const haveBW={}; (ST.profile.bw||[]).forEach(b=>haveBW[b.date]=1);

  for(let i=1;i<rows.length;i++){
    const r=rows[i]; if(!r[iDate])continue;
    const d=hevyDate(r[iDate]);
    if(!d){bad++;continue}
    const date=iso(d);
    const kg=iW>=0?num(r[iW]):null;
    if(kg!=null){
      if(haveBW[date])wHad++;
      else{addBW(kg,date);haveBW[date]=1;wAdded++;batch.bw.push(date)}
    }
    const rec={date:date};let any=false;
    cols.forEach(([ix,k])=>{const v=num(r[ix]);if(v!=null){rec[k]=v;any=true}});
    if(iF>=0){const f=num(r[iF]);if(f!=null){rec.fat=f;any=true}}
    if(any){const had=(ST.profile.ms||[]).some(r2=>r2.date===date);addMeasure(rec);mAdded++;if(!had)batch.ms.push(date)}
  }
  save();

  const oddW=bwOddities(), oddM=measureOddities();
  let h='<h3>Заміри імпортовано</h3>'+
    '<div class="card" style="margin-top:12px"><div class="row" style="gap:20px">'+
    '<div><div class="tiny dim">Днів ваги</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+wAdded+'</b></div>'+
    '<div><div class="tiny dim">Вже було</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+wHad+'</b></div>'+
    '<div><div class="tiny dim">Днів з обхватами</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+mAdded+'</b></div></div></div>';
  if(bad)h+='<p class="muted sm" style="margin-top:12px">Рядків з нечитабельною датою: '+bad+'. Їх пропущено.</p>';
  const odd=oddW.map(o=>[o.date,Math.round(o.kg*10)/10+' кг — '+o.why])
         .concat(oddM.map(o=>[o.date,o.why]));
  if(odd.length){
    h+='<p class="muted sm" style="margin-top:14px">Числа, які варто перевірити: '+odd.length+'. '+
       'Нічого не змінено — можливо, вони правдиві. Але мовчати про них не можна.</p>'+
       '<div class="card tiny" style="margin-top:8px">'+odd.slice(0,10).map(o=>
       '<div class="lrow"><span class="dim" style="min-width:86px">'+esc(o[0])+'</span><span class="grow">'+esc(o[1])+'</span></div>').join('')+
       (odd.length>10?'<div class="dim" style="margin-top:6px">…і ще '+(odd.length-10)+'</div>':'')+'</div>';
  }
  h+='<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>';
  h+='<button class="btn block ghost sm" style="margin-top:8px" onclick="undoImportSheet(\''+batch.id+'\')">Скасувати цей імпорт</button>';
  sheet(h);
}

function setExMuscle(id,m){
  const e=ST.customEx.find(x=>x.id===id); if(!e)return;
  e.pri=m?[m]:[]; save();
}
