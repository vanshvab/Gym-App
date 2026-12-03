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

/* Hevy writes names like "Bench Press (Barbell)" — the catalog does not. */
function normName(s){
  return String(s||'').replace(/\([^)]*\)/g,' ').replace(/[^a-zа-яїієґ0-9 ]/gi,' ')
    .replace(/\s+/g,' ').trim().toLowerCase();
}
const MUSCLE_HINTS=[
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
function resolveExercise(title,made){
  const n=normName(title);
  const hit=allEx().find(e=>normName(e.name)===n);
  if(hit)return hit.id;
  const m=guessMuscle(title);
  const ex={id:'u_'+uid(),name:String(title).trim(),pri:m?[m]:[],sec:[],
            eq:'other',t:'isolation',custom:true,imported:true};
  ST.customEx.push(ex); made.push(ex);
  return ex.id;
}
function hevyDate(s){
  s=String(s||'').trim();
  let d=new Date(s);
  if(isNaN(d)){                                  // "1 Dec 2026, 18:30"
    d=new Date(s.replace(',',''));
  }
  return isNaN(d)?null:d;
}

function importHevySheet(){
  sheet('<h3>Імпорт із Hevy</h3>'+
    '<p class="muted sm">У Hevy: Profile → Settings → Export Data → надійде CSV на пошту. '+
    'Збережи файл і вибери його тут. Нічого не перезапишеться — тренування, яких ще немає, просто додадуться.</p>'+
    '<input type="file" accept=".csv,text/csv" id="hv_f" style="margin-top:14px" onchange="doHevyImport(this)">'+
    '<div id="hv_msg" class="tiny muted" style="margin-top:12px"></div>');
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
        entries.push({exId:resolveExercise(name,made),sets:[],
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
    ST.sessions.push({id:uid(),hevy:start,date:iso(d),started:d.getTime(),
      mesoId:null,week:0,dayIdx:0,
      dayName:(iTitle>=0?rs[0][iTitle]:'')||'Hevy',
      durationMin:end?Math.max(0,Math.round((end-d)/60000)):0,
      entries:clean});
    added++;
  });

  ST.sessions.sort((a,b)=>a.date<b.date?1:-1);
  save();
  const noMuscle=made.filter(e=>!e.pri.length);
  let h='<h3>Імпорт завершено</h3>'+
    '<div class="card" style="margin-top:12px"><div class="row" style="gap:20px">'+
    '<div><div class="tiny dim">Додано</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+added+'</b></div>'+
    '<div><div class="tiny dim">Вже було</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+skipped+'</b></div>'+
    '<div><div class="tiny dim">Нових вправ</div><b class="num" style="font-family:var(--font-display);font-size:24px">'+made.length+'</b></div></div></div>';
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
  sheet(h);
}
function setExMuscle(id,m){
  const e=ST.customEx.find(x=>x.id===id); if(!e)return;
  e.pri=m?[m]:[]; save();
}
