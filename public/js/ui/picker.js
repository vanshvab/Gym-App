/* OVERHUMAN — a date or a time on wheels, opened in place under its row.

   The browser's own pickers fire `change` while they are still open: on an
   iPhone a tap on a day in the calendar is a change. Every screen that acted
   on it — the birthday opened its confirmation, the cycle sheet and the
   supplement times redrew themselves — shut the picker under the finger, so
   the birthday took the day and never got as far as the year, and a warning
   toast landed on top of the picker. Here nothing is acted on until Готово.
   The chosen value lives in a hidden input with the id the screen already
   reads, so a form that collects its fields on Save keeps working unchanged.

   dtField(id, {kind:'date'|'time'|'day', value, min, max, label, onpick, empty})
   'day' is one wheel of the days from min to max ("Mon 14 Dec"): for a short
   range, where a year column would only offer years nobody can pick.
   Layer rule: UI only. */
const DTF={};
const DT_MON=['січ.','лют.','бер.','квіт.','трав.','черв.','лип.','серп.','вер.','жовт.','лист.','груд.'];
const DT_H=Array.from({length:24},(_,i)=>i), DT_M=Array.from({length:60},(_,i)=>i);
const dtPad=n=>String(n).padStart(2,'0');
function dtShow(kind,v){
  if(!v)return'';
  if(kind==='time')return v;
  if(kind==='day')return dtDayName(v);
  const p=v.split('-');return (+p[2])+' '+tr(DT_MON[+p[1]-1])+' '+p[0];
}
function dtField(id,o){
  DTF[id]=o;
  const shown=dtShow(o.kind,o.value)||tr(o.empty||'Обрати');
  return'<div class="dtf" id="dtf_'+id+'"><input type="hidden" id="'+id+'" value="'+esc(o.value||'')+'">'+
    '<button type="button" class="dtbtn" id="dtb_'+id+'" aria-expanded="false" onclick="dtOpen(\''+id+'\')">'+
      (o.label?'<span class="grow">'+esc(tr(o.label))+'</span>':'')+
      (o.icon?icon(o.icon,16):'')+'<b class="num" id="dtv_'+id+'">'+esc(shown)+'</b></button>'+
    '<div class="dtw" id="dtw_'+id+'" hidden></div></div>';
}
const dtDays=(y,m)=>new Date(y,m,0).getDate();   // m is 1-based
const dtDayName=v=>fmtDate(v,{weekday:'short',day:'numeric',month:'short'});
/* Every day of the range, oldest first (kind 'day'). */
function dtDayList(o){
  const lo=o.min||today(), hi=o.max||addDays(today(),84), out=[];
  for(let d=lo;d<=hi&&out.length<800;d=addDays(d,1))out.push(d);
  return out;
}
function dtYears(o){
  const lo=+(o.min||'1920').slice(0,4), hi=+(o.max||addDays(today(),365*5)).slice(0,4);
  return Array.from({length:hi-lo+1},(_,i)=>lo+i);
}
function dtOpen(id){
  const o=DTF[id], w=$('#dtw_'+id), b=$('#dtb_'+id); if(!o||!w)return;
  if(!w.hidden){dtDone(id);return}
  /* One wheel set open at a time. */
  Object.keys(DTF).forEach(k=>{if(k!==id){const x=$('#dtw_'+k);if(x&&!x.hidden){x.hidden=true;x.innerHTML='';const bb=$('#dtb_'+k);if(bb)bb.setAttribute('aria-expanded','false')}}});
  const cur=$('#'+id).value||o.start||'';
  let cols='';
  if(o.kind==='time'){
    const t=(cur||'09:00').split(':');
    cols=wheelHtml('dth_'+id,DT_H,+t[0]||0,dtPad)+'<span class="whsep">:</span>'+wheelHtml('dti_'+id,DT_M,+t[1]||0,dtPad);
  }else if(o.kind==='day'){
    const ds=dtDayList(o); cols=wheelHtml('dtw1_'+id,ds,Math.max(0,ds.indexOf(cur||today())),dtDayName);
  }else{
    const v=cur||o.max||today(), p=v.split('-'), ys=dtYears(o);
    cols=wheelHtml('dtd_'+id,Array.from({length:31},(_,i)=>i+1),+p[2]-1)+
      wheelHtml('dtm_'+id,DT_MON.map(tr),+p[1]-1)+
      wheelHtml('dty_'+id,ys,Math.max(0,ys.indexOf(+p[0])));
  }
  /* The band sits in a box that is exactly as wide as the wheels, so it
     frames them evenly however narrow the row they open in. */
  w.innerHTML='<div class="dtwheels"><div class="dtcols '+(o.kind==='time'?'t':o.kind==='day'?'w':'d')+'"><div class="whband"></div>'+cols+'</div></div>'+
    '<button type="button" class="btn block primary" onclick="dtDone(\''+id+'\')">'+esc(tr('Готово'))+'</button>';
  w.hidden=false; if(b)b.setAttribute('aria-expanded','true');
  const sync=()=>dtSync(id);
  (o.kind==='time'?['dth_','dti_']:o.kind==='day'?['dtw1_']:['dtd_','dtm_','dty_']).forEach(p=>wheelBind(p+id,sync));
  if(!$('#'+id).value)dtSync(id);
  if(w.scrollIntoView)setTimeout(()=>w.scrollIntoView({block:'nearest',behavior:'smooth'}),60);
}
/* Where each wheel stands right now, read from its scroll position rather
   than from the last settled callback, so Готово never takes a stale value. */
function dtIdx(wid){const el=$('#'+wid);return el?Math.max(0,Math.round(el.scrollTop/WH_ROW)):0}
function dtSync(id){
  const o=DTF[id]; if(!o)return'';
  let v;
  if(o.kind==='time')v=dtPad(Math.min(23,dtIdx('dth_'+id)))+':'+dtPad(Math.min(59,dtIdx('dti_'+id)));
  else if(o.kind==='day'){const ds=dtDayList(o);v=ds[Math.min(ds.length-1,dtIdx('dtw1_'+id))]}
  else{
    const ys=dtYears(o), y=ys[Math.min(ys.length-1,dtIdx('dty_'+id))], m=Math.min(12,dtIdx('dtm_'+id)+1);
    let d=Math.min(dtIdx('dtd_'+id)+1,dtDays(y,m));
    v=y+'-'+dtPad(m)+'-'+dtPad(d);
    /* Outside the allowed range the wheels are walked back to its edge. */
    if(o.max&&v>o.max)v=o.max; if(o.min&&v<o.min)v=o.min;
    const p=v.split('-');
    if(+p[2]-1!==dtIdx('dtd_'+id))wheelSet('dtd_'+id,+p[2]-1);
    if(+p[1]-1!==dtIdx('dtm_'+id))wheelSet('dtm_'+id,+p[1]-1);
    if(ys.indexOf(+p[0])!==dtIdx('dty_'+id))wheelSet('dty_'+id,ys.indexOf(+p[0]));
  }
  $('#'+id).value=v;
  const s=$('#dtv_'+id); if(s)s.textContent=dtShow(o.kind,v);
  return v;
}
function dtDone(id){
  const o=DTF[id], w=$('#dtw_'+id), b=$('#dtb_'+id); if(!o||!w)return;
  const v=dtSync(id);
  w.hidden=true; w.innerHTML=''; if(b)b.setAttribute('aria-expanded','false');
  if(typeof o.onpick==='function')o.onpick(v);
}
