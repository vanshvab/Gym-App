/* OVERHUMAN — the lamp and its page (Ivan, 29 Dec, of the picture: yes). One small lit button in the Sport header opens
   every piece of advice the app has, gathered by domain/advice.js: what bears on today first, then what to improve
   by area. The page writes no advice of its own; the coach's notes are drawn by the same coachNotes() as in Analytics. */
const ADV_IC={strength:'barbell',muscle:'person',food:'food'}, ADV_NAME={strength:'advice.strength',muscle:'advice.muscle',food:'advice.food'};
function advWhen(date){const n=dayGap(today(),date);return t(n<=0?'advice.whenToday':n===1?'advice.whenTomorrow':'advice.whenIn2')}
function advNowCard(x){
  if(x.code!=='ahead')return'';
  return'<div class="card adv-c"><b>'+esc(t(x.kind==='race'?'advice.aheadRaceT':x.kind==='hard'?'advice.aheadHardT':'advice.aheadLongT',{when:advWhen(x.date)}))+'</b>'+
    '<p>'+esc(t('advice.aheadP',{sport:smoName(x.sport)}))+'</p></div>';
}
function viewAdvice(){
  const now=adviceNow(), areas=adviceAreas(), any=areas.some(a=>a.notes.length);
  const rows=areas.map(a=>uiRow({pic:uiPic(ADV_IC[a.id]),label:esc(t(ADV_NAME[a.id])),sub:esc(a.n?t('advice.tips',{n:a.n}):a.notes.length?t('advice.fine'):t('advice.none')),raw:true,chev:true,onclick:"go('adviceArea',{id:'"+a.id+"'})"}));
  const body=uiBlocks([
    now.length?'<div class="k-group"><div class="k-sec">'+esc(t('advice.now'))+'</div><div class="k-stack">'+now.map(advNowCard).join('')+'</div></div>':
      (any?'':'<div class="card adv-c"><p>'+esc(t('advice.calm'))+'</p></div>'),
    '<div class="k-group"><div class="k-sec">'+esc(t('advice.improve'))+'</div>'+uiList(rows)+'</div>']);
  return uiScreen({title:t('advice.title'),body});
}
function viewAdviceArea(p){
  const a=adviceAreas().find(x=>x.id===(p&&p.id))||{id:'strength',notes:[]};
  return uiScreen({title:t(ADV_NAME[a.id]),body:coachNotes(a.notes,{empty:'<div class="card adv-c"><p>'+esc(t('advice.areaNone'))+'</p></div>'})});
}
/* The lamp in the Sport header: lit (a soft glow and a small mark) while something bears on today or a note warns. */
/* The lamp is drawn at once with the mark it last had; whether it is lit is read after the draw, off its clock:
   the coach's notes walk the whole history, and a tab must not wait for them (test/perf-budget.test.js). */
let ADV_LIT=false, ADV_DUE=0;
function advLampPaint(b){
  b.classList.toggle('lit',ADV_LIT);b.setAttribute('aria-label',t(ADV_LIT?'advice.openNew':'advice.open'));
  b.innerHTML=icon('bulb',22)+(ADV_LIT?'<i aria-hidden="true"></i>':'');
}
function advLampMark(){
  ADV_DUE=0;const b=document.getElementById('barLamp'); if(!b||b.hidden)return;
  const lit=adviceLit(); if(lit===ADV_LIT)return;
  ADV_LIT=lit;advLampPaint(b);
}
function advLampOpen(){go('advice')}
function advLampSync(show){
  const b=document.getElementById('barLamp'); if(!b)return;
  b.hidden=!show; if(!show)return;
  b.onclick=advLampOpen;advLampPaint(b);
  if(!ADV_DUE)ADV_DUE=setTimeout(advLampMark,0);
}

