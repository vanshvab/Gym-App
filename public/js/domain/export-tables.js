/* OVERHUMAN — the person's own data as tables (CSV)
   Four tables, each a file of its own: sets, workouts, food, weight and tape.
   Ivan, 22 Dec: approved with the mockup («все так»), free for good («так, це ж
   наче обовязково на законодавчому рівні» — GDPR art. 12(5), 15 and 20).
   Layer rule: files under domain/ and core/ never touch the DOM.

   - Sets and body carry Hevy's own column names, so an app that reads a Hevy
     export reads these. Columns of ours are named overhuman_*: they let this app
     know its own file again and never write a workout twice (data/hevy.js).
   - Weights are kilograms as they are stored, distance km, time seconds.
   - Cycle, wellbeing and photos are in no table. */

/* Where the decimal is a comma, a spreadsheet expects ; between the columns:
   with , in both roles Excel puts a whole row into one cell. */
const EXT_BOM='\uFEFF';
/* A spreadsheet runs a cell that begins like a formula. Food names come from
   shared databases, so such a text gets a leading apostrophe; parseTable takes
   it off again in a file of ours (extUntext, domain/imports.js). */
const extText=v=>{const s=String(v==null?'':v);return /^[=+\-@\t\r]/.test(s)?"'"+s:s};
const extNum=v=>{const n=v===''||v==null?NaN:+v;return isFinite(n)?Math.round(n*100)/100:''};
const extDay=(ms)=>{const d=new Date(ms);return iso(d)+' '+pad2(d.getHours())+':'+pad2(d.getMinutes())+':'+pad2(d.getSeconds())};
const extClock=m=>m!=null&&isFinite(m)&&m>=0&&m<1440?pad2(Math.floor(m/60))+':'+pad2(Math.round(m)%60):'';
const extByDay=(a,b)=>a.date<b.date?-1:a.date>b.date?1:0;

/* Rows to text. `comma`: this person writes 82,5. */
function extCsv(tb,comma){
  const sep=comma?';':',', cell=v=>{
    if(typeof v==='number')return comma?String(v).replace('.',','):String(v);
    const s=extText(v);
    return /[",;\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return EXT_BOM+[tb.head].concat(tb.rows).map(r=>r.map(cell).join(sep)).join('\r\n')+'\r\n';
}

const extSessions=()=>(ST.sessions||[]).filter(s=>s&&s.date).slice().sort((a,b)=>extByDay(a,b)||(+a.started||0)-(+b.started||0));
const extStart=s=>+s.started>0?extDay(+s.started):s.date;
const extEnd=s=>+s.started>0&&+s.durationMin>0?extDay(+s.started+s.durationMin*60000):'';
const extSetDone=x=>x&&x.done!==false;
const extType=x=>x.warm?'warmup':x.drop?'dropset':x.fail?'failure':'normal';

/* A variation is {handle:'wide',grip:'under'}: written handle=wide+grip=under. */
const extVar=v=>v&&typeof v==='object'?Object.keys(v).filter(k=>v[k]!=null&&v[k]!=='').map(k=>k+'='+v[k]).join('+'):'';

function extSets(){
  const rows=[];
  extSessions().forEach(s=>{
    const start=extStart(s), end=extEnd(s);
    (s.entries||[]).forEach((en,ei)=>{
      const x=exById(en.exId), nm=x?exNames(x):{en:'',uk:''};
      (en.sets||[]).filter(extSetDone).forEach((st,i)=>rows.push([s.dayName||'',start,end,s.note||'',nm.en||nm.uk||'?',en.ss||'',en.note||'',i,extType(st),
        extNum(st.w),extNum(st.reps),extNum(st.km),extNum(st.sec),st.rir===''||st.rir==null?'':extNum(10-st.rir),
        miniDone(st).map(m=>extNum(m.reps)).join('+'),nm.uk||'',extVar(en.v),en.exId||'',ei,s.id||'']));
    });
  });
  return{head:['title','start_time','end_time','description','exercise_title','superset_id','exercise_notes','set_index','set_type',
    'weight_kg','reps','distance_km','duration_seconds','rpe',
    'mini_set_reps','exercise_title_uk','variation','overhuman_exercise','overhuman_entry','overhuman_session'],rows:rows};
}
/* One row per workout: what was lifted, and everything that was not lifting. */
/* Where a workout came from, in the service's own words. Garmin asks to be named beside its data wherever it goes, a file
   the person takes away included: "Garmin [device model]", or "Garmin" when the model is not known (Brand Guidelines). */
function extOrigin(a){
  const dev=String(a.dev||'');
  if(a.source==='garmin')return!dev?'Garmin':/^garmin\b/i.test(dev)?dev:'Garmin '+dev;
  return a.source==='strava'?'Strava':dev;
}
function extWorkouts(){
  const rows=extSessions().map(s=>{
    const st=sessionStats(s);
    return[s.date,+s.started>0?extDay(+s.started).slice(11,16):'',s.dayName||'','strength',extNum(s.durationMin||''),(s.entries||[]).length,st.sets,st.vol,'','','','',s.place||'',s.note||'',s.hevy?'Hevy':'',s.src||SRC_HERE,'','',''];
  }).concat((ST.activities||[]).filter(a=>a&&a.date).map(a=>[a.date,typeof a.t==='string'?a.t:'',a.name||'',a.type||'other',extNum(a.dur),'','','',
    extNum(a.dist),extNum(a.elev),extNum(a.hr),extNum(a.hrMax),'',a.note||'',extOrigin(a),a.src||SRC_HERE,extNum(a.down),extNum(a.vmax),snowN(a)||'']));
  rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]<b[1]?-1:a[1]>b[1]?1:0);
  return{head:['date','start','title','type','duration_min','exercises','sets','volume_kg','distance_km','climb_m','heart_rate_avg','heart_rate_max','place','note','source','overhuman_summary','descent_m','speed_max_kmh','runs'],rows:rows};
}
/* `mealOf(entry)`: the meal's name as the diary shows it (the screen knows the words). */
function extFood(mealOf){
  const by=(e,k)=>extNum(((e.per&&+e.per[k])||0)*(+e.g||0)/100), nut=(e,k)=>e.nut&&e.nut[k]!=null?extNum(e.nut[k]*(+e.g||0)/100):'';
  const rows=((ST.food&&ST.food.log)||[]).filter(e=>e&&e.date&&e.per).slice().sort((a,b)=>extByDay(a,b)||(+a.t||0)-(+b.t||0))
    .map(e=>[e.date,extClock(e.t),mealOf?mealOf(e):'',e.name||'',extNum(e.g),by(e,'kcal'),by(e,'p'),by(e,'f'),by(e,'c'),nut(e,'fiber'),nut(e,'alcohol'),e.src||SRC_HERE]);
  return{head:['date','time','meal','food','amount_g','calories_kcal','protein_g','fat_g','carbs_g','fiber_g','alcohol_g','overhuman_food'],rows:rows};
}
const EXT_TAPE=[['fat','fat_percent'],['neck','neck_cm'],['shoulder','shoulder_cm'],['chest','chest_cm'],['bicepL','left_bicep_cm'],['bicepR','right_bicep_cm'],
  ['forearmL','left_forearm_cm'],['forearmR','right_forearm_cm'],['abdomen','abdomen_cm'],['waist','waist_cm'],['hips','hips_cm'],
  ['thighL','left_thigh_cm'],['thighR','right_thigh_cm'],['calfL','left_calf_cm'],['calfR','right_calf_cm']];
function extBody(){
  const by={}, at=d=>by[d]||(by[d]={}), P=ST.profile||{};
  (P.bw||[]).forEach(b=>{if(b&&b.date&&+b.kg>0){const r=at(b.date);r.kg=b.kg;r.src=b.src||SRC_HERE}});
  (P.ms||[]).forEach(m=>{if(m&&m.date)EXT_TAPE.forEach(k=>{if(+m[k[0]]>0)at(m.date)[k[0]]=m[k[0]]})});
  const rows=Object.keys(by).sort().map(d=>[d,extNum(by[d].kg)].concat(EXT_TAPE.map(k=>extNum(by[d][k[0]])),[by[d].src||SRC_HERE]));
  return{head:['date','weight_kg'].concat(EXT_TAPE.map(k=>k[1]),['overhuman_body']),rows:rows};
}
/* How many rows each table has, counted without building it: the sheet opens on this. */
function extCounts(){
  let sets=0,first='';
  (ST.sessions||[]).forEach(s=>{if(!s||!s.date)return;let n=0;(s.entries||[]).forEach(en=>{(en.sets||[]).forEach(x=>{if(extSetDone(x))n++})});
    sets+=n;if(n&&(!first||s.date<first))first=s.date});
  const days={}, P=ST.profile||{};
  (P.bw||[]).forEach(b=>{if(b&&b.date&&+b.kg>0)days[b.date]=1});
  (P.ms||[]).forEach(m=>{if(m&&m.date&&EXT_TAPE.some(k=>+m[k[0]]>0))days[m.date]=1});
  return{sets:sets,first:first,
    workouts:(ST.sessions||[]).filter(s=>s&&s.date).length+(ST.activities||[]).filter(a=>a&&a.date).length,
    food:((ST.food&&ST.food.log)||[]).filter(e=>e&&e.date&&e.per).length,body:Object.keys(days).length};
}
