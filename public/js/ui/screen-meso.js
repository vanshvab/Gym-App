/* OVERHUMAN — screen: mesocycle builder
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: mesocycle builder
   ============================================================ */
let MB=null;
function viewMesoNew(){
  if(!MB)MB={name:'',weeks:4,start:today(),goal:ST.profile.goal||'bulk',startRIR:3,endRIR:0,
    days:[{name:'Upper Heavy',slots:[]}]};
  let h='<button class="btn sm ghost" onclick="MB=null;back()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0">Новий мезоцикл</h2>';
  h+='<div class="card"><label class="field"><span>Назва</span>'+
    '<input type="text" id="mb_name" value="'+esc(MB.name)+'" placeholder="CUT MESO2" onchange="MB.name=this.value"></label>'+
    '<div class="row" style="margin-top:10px">'+
    '<label class="field grow"><span>Тижнів накопичення</span><input type="number" min="2" max="8" value="'+MB.weeks+'" onchange="MB.weeks=+this.value;render()"></label>'+
    '<label class="field grow"><span>Старт</span><input type="date" value="'+MB.start+'" onchange="MB.start=this.value"></label></div>'+
    '<div class="row" style="margin-top:10px">'+
    '<label class="field grow"><span>RIR на 1-му тижні</span><input type="number" min="0" max="5" value="'+MB.startRIR+'" onchange="MB.startRIR=+this.value;render()"></label>'+
    '<label class="field grow"><span>RIR на останньому</span><input type="number" min="0" max="4" value="'+MB.endRIR+'" onchange="MB.endRIR=+this.value;render()"></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Після '+MB.weeks+' тижнів автоматично додається тиждень делоаду: половина сетів, ~68% ваги, RIR 4–5.</p></div>';

  h+='<div class="sectitle" style="margin-top:18px">Дні</div>';
  MB.days.forEach((d,di)=>{
    h+='<div class="card" style="margin-bottom:10px"><div class="spread">'+
      '<input type="text" value="'+esc(d.name)+'" onchange="MB.days['+di+'].name=this.value" style="font-weight:600">'+
      '<button class="iconbtn" onclick="MB.days.splice('+di+',1);render()">✕</button></div>';
    d.slots.forEach((s,si)=>{
      h+='<div class="lrow"><span class="grow sm">'+esc(exName(s.exId))+'</span>'+
        '<input type="number" min="1" max="8" value="'+s.sets+'" style="width:56px;text-align:center" onchange="MB.days['+di+'].slots['+si+'].sets=+this.value">'+
        '<span class="tiny dim">сетів</span>'+
        '<button class="tiny" style="color:var(--bad)" onclick="MB.days['+di+'].slots.splice('+si+',1);render()">✕</button></div>';
    });
    h+='<button class="btn sm block" style="margin-top:9px" onclick="pickExercise(function(id){MB.days['+di+'].slots.push({exId:id,sets:3,repLow:8,repHigh:12});closeSheet();render()})">+ Вправа</button></div>';
  });
  h+='<button class="btn block" onclick="MB.days.push({name:\'День \'+(MB.days.length+1),slots:[]});render()">+ День</button>';

  // live volume preview against landmarks
  const pv={};
  MB.days.forEach(d=>d.slots.forEach(s=>{const ex=exById(s.exId);if(!ex)return;
    ex.pri.forEach(k=>pv[k]=(pv[k]||0)+s.sets);(ex.sec||[]).forEach(k=>pv[k]=(pv[k]||0)+s.sets*0.5)}));
  const ks=Object.keys(MUS).filter(k=>pv[k]);
  if(ks.length){
    h+='<div class="sectitle" style="margin-top:18px">Обʼєм 1-го тижня проти орієнтирів</div><div class="card">'+
      ks.map(k=>volBar(k,pv[k])).join('')+'</div>';
  }
  h+='<button class="btn block primary" style="margin-top:16px" onclick="createMeso()">Створити мезоцикл</button>';
  return h;
}
function volBar(k,n){
  const L=MUS[k],st=volStatus(k,n),mx=L.mrv*1.25;
  const col={below:'var(--fg-3)',prod:'var(--ok)',over:'var(--warn)',above:'var(--bad)',none:'var(--fg-3)'}[st];
  return'<div class="vbar" style="margin-bottom:7px"><span class="sm">'+mn(k)+'</span>'+
    '<span class="vtrack"><span class="vfill" style="width:'+Math.min(100,n/mx*100)+'%;background:'+col+'"></span>'+
    '<span class="vmark" style="left:'+(L.mev/mx*100)+'%"></span>'+
    '<span class="vmark" style="left:'+(L.mav/mx*100)+'%"></span>'+
    '<span class="vmark mrv" style="left:'+(L.mrv/mx*100)+'%"></span></span>'+
    '<span class="num sm" style="text-align:right">'+n+'</span></div>';
}
function createMeso(){
  if(!MB.name.trim()){toast('Назви мезоцикл');return}
  if(!MB.days.some(d=>d.slots.length)){toast('Додай хоча б одну вправу');return}
  const m={id:uid(),name:MB.name.trim(),weeks:MB.weeks,start:MB.start,goal:MB.goal,
    startRIR:MB.startRIR,endRIR:MB.endRIR,active:true,
    days:MB.days.filter(d=>d.slots.length).map(d=>({name:d.name,
      slots:d.slots.map(s=>({exId:s.exId,repLow:s.repLow,repHigh:s.repHigh,note:'',rest:ST.settings.rest,ws:ramp(s.sets,MB.weeks)}))}))};
  ST.mesos.forEach(x=>x.active=false);
  ST.mesos.push(m);save();MB=null;NAV=[];toast('Мезоцикл створено');render();
}
function viewMesoEdit(p){
  const m=ST.mesos.find(x=>x.id===p.id);
  const w=m.viewWeek||mesoWeek(m);
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0">'+esc(m.name)+'</h2>'+
    '<p class="muted sm">Сети по тижнях. Міняй вручну — або лишай, і вони самі підлаштуються з твого фідбеку після тренувань.</p>';
  m.days.forEach((d,di)=>{
    h+='<div class="card" style="margin-top:12px"><b>'+esc(d.name)+'</b>';
    d.slots.forEach((s,si)=>{
      h+='<div class="lrow"><span class="grow sm">'+esc(exName(s.exId))+'</span>'+
        '<button class="btn sm" onclick="setPlanned(ST.mesos.find(x=>x.id===\''+m.id+'\'),'+di+','+si+','+w+',plannedSets(ST.mesos.find(x=>x.id===\''+m.id+'\'),'+di+','+si+','+w+')-1);render()">−</button>'+
        '<b class="num" style="min-width:22px;text-align:center">'+plannedSets(m,di,si,w)+'</b>'+
        '<button class="btn sm" onclick="setPlanned(ST.mesos.find(x=>x.id===\''+m.id+'\'),'+di+','+si+','+w+',plannedSets(ST.mesos.find(x=>x.id===\''+m.id+'\'),'+di+','+si+','+w+')+1);render()">+</button></div>';
    });
    h+='</div>';
  });
  const pv=plannedWeeklyVol(m,w),ks=Object.keys(MUS).filter(k=>pv[k]);
  h+='<div class="sectitle" style="margin-top:18px">Запланований обʼєм · тиждень '+w+'</div><div class="card">'+ks.map(k=>volBar(k,pv[k])).join('')+'</div>';
  h+='<button class="btn block ghost danger" style="margin-top:16px" onclick="delMeso(\''+m.id+'\')">Видалити мезоцикл</button>';
  return h;
}
function delMeso(id){
  confirmSheet('Видалити мезоцикл?','Збережені тренування залишаться в історії.','Видалити',function(){
    ST.mesos=ST.mesos.filter(m=>m.id!==id);
    if(ST.mesos.length&&!ST.mesos.some(m=>m.active))ST.mesos[ST.mesos.length-1].active=true;
    save();NAV=[];render();
  });
}
