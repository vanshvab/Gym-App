/* OVERHUMAN — screen: plan builder
   One builder, two faces: a plain "own plan" and the RP mesocycle with its
   knobs showing. Both produce the same plan object for the same engine.
   Either face can start from nothing, from a library program or from a plan
   the lifter already has (`from`): a mesocycle is a way of running a program,
   so the RP face is normally opened over a program's days, not an empty list.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   SCREEN: plan builder
   ============================================================ */
let MB=null;
/* Why oninput and not onchange. On iOS a number field fires `change` when it
   loses focus; tapping a button that re-renders the screen can destroy the
   field first, and the typed value is gone. So every field writes into MB as
   it is typed, and only redraws the derived cards on the way out. Nothing the
   lifter types can be lost by a redraw. */
const NUMBOX='width:58px;padding:11px 4px;text-align:center;-moz-appearance:textfield';   // room for two digits
function newBuilder(mode,from){
  MB={mode:mode||'custom',name:from?from.name:'',weeks:null,startRIR:3,endRIR:0,
    kind:from?from.kind:(mode==='rp'?'rp':'custom'),tpl:from?from.tpl:null,focus:from?from.focus:null,
    days:from?from.days.map(d=>({name:d.name,slots:d.slots.map(s=>Object.assign({},s))})):[{name:'День 1',slots:[]}]};
  /* What the days were taken from, by name, for the line under the title. */
  MB.src=from&&from.src?from.src:null;
  /* The days exactly as the library gave them. While they still read the
     same, a new number of days is the library's to answer (mbDays). */
  MB.lib=from&&from.lib?JSON.stringify(MB.days):null;
}
function openBuilder(mode,from){newBuilder(mode,from);mbKeep();go('mesoNew')}

/* ---------- a plan you have not finished ----------
   The builder used to live only in the page: "‹ Назад" threw the work away
   without asking, and so did closing the app or reloading. A half-built
   mesocycle is twenty minutes of thinking, so it is kept.

   Written on every redraw of the builder, which is every structural change
   and every field the lifter leaves — not on every keystroke, because saving
   the whole state to storage per key is what makes a form feel slow. */
function mbKeep(){
  if(!MB)return;
  ST.planDraft={at:Date.now(),mb:JSON.parse(JSON.stringify(MB))};
  save();
}
function mbDrop(){ST.planDraft=null;MB=null;save()}
function mbResume(){
  const d=ST.planDraft;
  if(!d||!d.mb)return false;
  MB=d.mb;
  if(!MB.days||!MB.days.length)MB.days=[{name:'День 1',slots:[]}];
  return true;
}
/* Leaving is not discarding. The draft stays; the screen simply closes. */
function mbLater(){mbKeep();MB=null;toast('План збережено — знайдеш його там, де починав');libBack()}
function mbDiscardSheet(){
  sheet('<h3>Видалити чернетку?</h3>'+
    '<p class="muted sm" style="margin-top:8px">'+esc(((ST.planDraft||{}).mb||{}).name||'План без назви')+
    ' зникне назовсім. Скасувати це не вийде.</p>'+
    '<button class="btn block" style="margin-top:14px" onclick="closeSheet()">Залишити</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="mbDrop();closeSheet();NAV=[];render()">Видалити</button>');
}
/* Shown wherever a plan is started, so the draft is findable without
   remembering it exists. */
function planDraftCard(){
  const d=ST.planDraft; if(!d||!d.mb)return'';
  const mb=d.mb, ex=(mb.days||[]).reduce((n,x)=>n+(x.slots?x.slots.length:0),0);
  return'<div class="card" style="margin-bottom:12px"><div class="spread"><div>'+
    '<b class="sm">'+esc(mb.name||'План без назви')+'</b>'+
    '<div class="tiny muted" style="margin-top:4px">Незавершений · '+dayWord((mb.days||[]).length)+' · вправ: '+ex+'</div></div>'+
    '<button class="btn sm" onclick="mbResume()&&go(\'mesoNew\')">Продовжити</button></div>'+
    '<button class="btn block ghost sm" style="margin-top:10px" onclick="mbDiscardSheet()">Видалити чернетку</button></div>';
}
function mbWeeks(){return MB.weeks||rampForecast(MB.days).weeks}
/* ---------- what follows from the fields ----------
   The RIR line and the two cards under the days are derived from what is
   typed. They used to be refreshed by redrawing the whole screen when a field
   was left — and a redraw replaces every field, including the one the lifter
   has just tapped into. That field then had no focus and, on a phone, no
   keyboard: going from "weeks" to "RIR at the start" took two taps and looked
   like the app ignoring the first. So these three are redrawn in place and
   the fields are left alone. */
function mbRirLine(){
  const fc=rampForecast(MB.days), has=MB.days.some(d=>d.slots.length);
  return'RIR по тижнях: <b class="num">'+rirSchedule(mbWeeks(),MB.startRIR,MB.endRIR).join(' → ')+'</b>, далі розвантаження.'+
    (MB.weeks&&has&&MB.weeks!==fc.weeks?' <button class="tiny" style="text-decoration:underline" onclick="MB.weeks=null;render()">Повернути розрахункову довжину</button>':'');
}
function mbDerivedHtml(){
  if(!MB.days.some(d=>d.slots.length))return'';
  const fc=rampForecast(MB.days);
  return'<div class="sectitle" style="margin-top:18px">Обʼєм 1-го тижня проти орієнтирів</div><div class="card">'+
    '<p class="tiny muted" style="margin:0 0 10px">Прямі сети на тиждень. Риски: MEV · MAV · MRV. Старт має лежати між першими двома.</p>'+
    fc.rows.map(r=>volBar(r.k,r.start)).join('')+'</div>'+
    forecastCard(fc,mbWeeks(),MB.mode==='rp');
}
function mbDerived(){
  const a=$('#mb_rirs'), d=$('#mb_derived'), w=$('#mb_weeks');
  if(!MB||!d){render();return}
  if(a)a.innerHTML=tr(mbRirLine());
  d.innerHTML=tr(mbDerivedHtml());
  /* the calculated length moves with the sets, unless the lifter is typing one */
  if(w&&document.activeElement!==w)w.value=mbWeeks();
  mbKeep();
}
function viewMesoNew(){
  if(!MB&&!mbResume())newBuilder('custom');
  const rp=MB.mode==='rp', has=MB.days.some(d=>d.slots.length);
  mbKeep();
  let h='<button class="btn sm ghost" onclick="mbLater()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0">'+(rp?'Новий мезоцикл':'Свій план')+'</h2>';
  if(rp)h+='<p class="muted sm" style="margin:0 0 12px">Мезоцикл — блок із кількох тижнів, де навантаження росте, і тижня розвантаження в кінці. '+
    'Старт близько до мінімального обʼєму, далі сети додаються, поки тіло встигає відновлюватись.</p>';
  else h+='<p class="muted sm" style="margin:0 0 12px">Свої дні, вправи, сети й повтори. Скільки сетів додавати з тижня в тиждень і коли розвантажитись, застосунок вирішує з твоїх відповідей після тренувань.</p>';
  if(MB.src)h+='<p class="tiny muted" style="margin:-4px 0 12px;overflow-wrap:anywhere">Основа: <b>'+esc(MB.src)+'</b>. Дні, вправи й сети нижче можна міняти.</p>';

  h+='<div class="card"><label class="field"><span>Назва</span>'+
    '<input type="text" id="mb_name" value="'+esc(MB.name)+'" placeholder="'+(rp?'CUT MESO2':'Мій план')+'" oninput="MB.name=this.value"></label>';
  if(rp){
    h+='<div class="fieldrow" style="margin-top:10px">'+
      '<label class="field"><span>Тижнів росту</span><input type="number" inputmode="numeric" id="mb_weeks" min="3" max="8" value="'+mbWeeks()+'" oninput="MB.weeks=clamp(+this.value||0,3,8)" onchange="this.value=mbWeeks();mbDerived()"></label>'+
      '<label class="field"><span>RIR на старті</span><input type="number" inputmode="numeric" min="1" max="4" value="'+MB.startRIR+'" oninput="MB.startRIR=clamp(+this.value||0,0,4)" onchange="this.value=MB.startRIR;mbDerived()"></label>'+
      '<label class="field"><span>RIR у кінці</span><input type="number" inputmode="numeric" min="0" max="2" value="'+MB.endRIR+'" oninput="MB.endRIR=clamp(+this.value||0,0,3)" onchange="this.value=MB.endRIR;mbDerived()"></label></div>'+
      '<p class="tiny muted" id="mb_rirs" style="margin:10px 0 0">'+mbRirLine()+'</p>';
  }
  h+='</div>';

  /* How many days a week. With movements already in the plan, a new number
     rebuilds it (domain/rebuild.js) instead of cutting days off the end. */
  /* The selected pill is how many days the plan HAS. Counting only the days
     that already hold movements made the selection jump to a number the
     lifter never pressed, and on a plan with empty days it highlighted
     nothing at all. */
  h+='<div class="sectitle" style="margin-top:18px">Днів на тиждень</div>'+dayPills(MB.days.length,0,'mbDays')+
    (MB.rb?rebuildNote(MB.rb):'<p class="tiny muted" style="margin:10px 2px 0">'+(has?'Зміниш число — план перебудується під нього: тижневий обʼєм кожної групи лишиться, зміниться розклад по днях.':'Скільки днів на тиждень ти реально маєш?')+'</p>');

  h+='<div class="sectitle" style="margin-top:18px">Дні</div>';
  MB.days.forEach((d,di)=>{
    h+='<div class="card" style="margin-bottom:10px"><div class="spread">'+
      '<input type="text" value="'+esc(d.name)+'" oninput="MB.days['+di+'].name=this.value" style="font-weight:600">'+
      '<button class="iconbtn" onclick="MB.days.splice('+di+',1);render()">✕</button></div>';
    d.slots.forEach((s,si)=>{
      const at='MB.days['+di+'].slots['+si+']', rr=repRange(exById(s.exId));
      h+='<div class="lrow" style="flex-wrap:wrap"><span class="grow sm" style="flex-basis:100%">'+esc(exTitle(s.exId))+'</span>'+
        '<input type="number" inputmode="numeric" min="1" max="8" value="'+s.sets+'" style="'+NUMBOX+'" oninput="'+at+'.sets=clamp(+this.value||1,1,8)" onchange="this.value='+at+'.sets;mbDerived()">'+
        '<span class="tiny dim">сетів ×</span>'+
        '<input type="number" inputmode="numeric" min="1" max="30" value="'+(s.repLow||rr[0])+'" style="'+NUMBOX+'" oninput="'+at+'.repLow=clamp(+this.value||1,1,30)">'+
        '<span class="tiny dim">–</span>'+
        '<input type="number" inputmode="numeric" min="1" max="50" value="'+(s.repHigh||rr[1])+'" style="'+NUMBOX+'" oninput="'+at+'.repHigh=clamp(+this.value||1,1,50)">'+
        '<span class="tiny dim grow">повт.</span>'+
        '<button class="tiny" style="color:var(--bad)" onclick="MB.days['+di+'].slots.splice('+si+',1);render()">✕</button></div>';
    });
    h+='<button class="btn sm block" style="margin-top:9px" onclick="pickExercise(function(id){mbAdd('+di+',id)})">+ Вправа</button></div>';
  });
  h+='<button class="btn block" onclick="MB.days.push({name:\'День \'+(MB.days.length+1),slots:[]});render()">+ День</button>';

  h+='<div id="mb_derived">'+mbDerivedHtml()+'</div>';
  h+='<button class="btn block primary" style="margin-top:16px" onclick="createMeso()">'+(rp?'Створити мезоцикл':'Почати план')+'</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="mbLater()">Продовжити пізніше</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="mbDiscardSheet()">Видалити чернетку</button>';
  return h;
}
/* ---------- days a week ---------- */
const dayWord=n=>n+(n===1?' день':n>4?' днів':' дні');
function dayPills(cur,native,fn){
  return'<div class="row wrap">'+[2,3,4,5,6].map(n=>
    '<button class="pill '+(cur===n?'acc':'')+'" aria-pressed="'+(cur===n)+'" onclick="'+fn+'('+n+')">'+dayWord(n)+
    (native===n?' · як задумано':'')+'</button>').join('')+'</div>';
}
/* What the rebuild did, said plainly — above all anything it had to give up. */
function rebuildNote(r){
  if(!r||r.same)return'';
  const names=a=>a.map(k=>mn(k)).join(', ');
  const got=r.n+(r.padded||0);
  let h='<div class="card" style="margin-top:12px"><b class="sm">'+
    (r.padded?'Днів у плані: '+dayWord(got):'Перебудовано: було '+dayWord(r.from)+', стало '+dayWord(r.n))+'</b>';
  if(r.padded)h+='<p class="tiny muted" style="margin:8px 0 0">Наявні вправи вдалось розкласти на '+dayWord(r.n)+
    ' — щоб заповнити '+dayWord(got)+', роботи в плані поки замало. Решта днів порожні: додай у них вправи.</p>';
  else if(r.asked&&r.asked!==r.n)h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Ти просив '+dayWord(r.asked)+
    ', вийшло '+dayWord(r.n)+'.</p>';
  if(r.padded){}
  else if(!r.trimmed.length)h+='<p class="tiny muted" style="margin:8px 0 0">Тижневий обʼєм кожної групи той самий — сетів на тиждень: '+r.sets[1]+'. Змінився тільки розклад по днях.</p>';
  else{
    h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Увесь обʼєм не влазить у '+dayWord(r.n)+': стеля — '+SESSION_SETS+' сетів на тренування. Сетів на тиждень: '+r.sets[0]+' → '+r.sets[1]+'.</p>'+
      '<p class="tiny muted" style="margin:6px 0 0">'+r.trimmed.map(t=>mn(t.k)+' '+t.from+' → '+t.to).join(' · ')+'</p>';
    if(!r.below.length&&!r.dropped.length)h+='<p class="tiny muted" style="margin:6px 0 0">Жодна група не опустилась нижче свого мінімуму для росту (MEV).</p>';
  }
  if(r.below.length)h+='<p class="tiny" style="margin:6px 0 0;color:var(--bad)">Нижче MEV, тобто на підтримці, а не на рості: '+names(r.below)+'.</p>';
  if(r.dropped.length)h+='<p class="tiny" style="margin:6px 0 0;color:var(--bad)">Без прямої роботи лишились: '+names(r.dropped)+'. Вони працюють лише в базових рухах.</p>';
  if(r.moved.length)h+='<p class="tiny muted" style="margin:6px 0 0">Щоб не різати обʼєм, частину роботи перенесено на інші дні: '+names(r.moved)+'.</p>';
  return h+'</div>';
}
function mbDays(n){
  if(!MB.days.some(d=>d.slots.length)){
    MB.days=Array.from({length:n},(_,i)=>({name:'День '+(i+1),slots:[]}));MB.base=null;MB.rb=null;render();return;
  }
  /* A plan that is still the library's, untouched, is laid out by the library:
     from the week as it was written, not from the copy in the builder — and a
     focus moves to the week written for that number of days instead of being
     reshuffled from another one. One changed set, name or movement and the
     plan is the lifter's: from then on it is rebuilt as it stands. */
  const now=JSON.stringify(MB.days), lib=!!(MB.lib&&MB.lib===now&&progById(MB.tpl));
  let r;
  if(lib){r=programPlan(MB.tpl,MB.focus,n);MB.base=null}
  else{
    /* Rebuilt from the plan as the lifter last shaped it by hand, so going
       5 -> 3 -> 5 returns exactly what was built, not a copy of a copy. */
    if(!MB.base||MB.baseSig!==now)MB.base=copyDays(MB.days);
    r=rebuildDays(MB.base,n);
  }
  MB.days=copyDays(r.days);
  /* The rebuild can only spread the work that exists: ask for four days with
     one exercise in the plan and it returns one day, correctly. But the lifter
     pressed four because they want four — so the missing days are added empty
     and the note says so. Refusing in silence, which is what happened before,
     looked exactly like a broken button. */
  r.padded=0;
  while(MB.days.length<n){MB.days.push({name:'День '+(MB.days.length+1),slots:[]});r.padded++}
  MB.rb=(r.same&&!r.padded)?null:r;
  MB.baseSig=JSON.stringify(MB.days);
  if(lib)MB.lib=MB.baseSig;
  MB.weeks=null;render();
}
function mbAdd(di,id){
  const rr=repRange(exById(id));
  MB.days[di].slots.push({exId:id,sets:3,repLow:rr[0],repHigh:rr[1]});closeSheet();render();
}
/* Why the block is as long as it is: the ramp, muscle by muscle. */
function forecastCard(fc,weeks,rp){
  const late=fc.rows.filter(r=>r.st==='over'||r.st==='above'), low=fc.rows.filter(r=>r.st==='below'&&!lm(r.k).opt);
  let h='<div class="sectitle" style="margin-top:18px">Довжина блоку</div><div class="card">'+
    '<div class="readout"><b class="num">'+weeks+'</b><span>тижнів росту + тиждень розвантаження</span></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Розрахунок: якщо відновлення дозволяє додавати сет на групу щотренування, '+
    'до тижня '+fc.raw+' половина груп дійде до зони, де відновлення вже на межі. Далі накопичувати нема куди. '+
    'Довжина тримається в межах '+MESO_MIN+'–'+MESO_MAX+' тижнів.</p>';
  if(rp&&weeks!==fc.weeks)h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Розрахункова довжина — '+fc.weeks+' тижнів; ти поставив '+weeks+'.</p>';
  h+='<div style="margin-top:10px">'+fc.rows.slice().sort((a,b)=>a.zone-b.zone).map(r=>
    '<div class="lrow" style="padding:8px 0"><span class="grow sm">'+mn(r.k)+'</span>'+
    '<span class="tiny dim num">'+r.start+' сетів, +'+r.rate+' на тиждень</span>'+
    '<span class="pill '+(r.zone<=weeks?'warn':'')+'">тиждень '+r.zone+'</span></div>').join('')+'</div>';
  if(late.length)h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Уже на старті вище MAV: '+late.map(r=>mn(r.k)).join(', ')+'. Рости буде нікуди — зменш сети.</p>';
  if(low.length)h+='<p class="tiny muted" style="margin:8px 0 0">Нижче MEV на старті: '+low.map(r=>mn(r.k)).join(', ')+'. Це підтримка, не ріст — якщо так задумано, лишай.</p>';
  return h+'</div>';
}
/* Direct sets against the landmarks; indirect half-sets are named beside the
   bar and never drawn into it. */
function volBar(k,n,ind){
  const L=lm(k),st=volStatus(k,n),mx=L.mrv*1.25;
  const col={below:'var(--fg-3)',prod:'var(--ok)',over:'var(--warn)',above:'var(--bad)',none:'var(--fg-3)'}[st];
  return'<div class="vbar" style="margin-bottom:7px"><span class="sm">'+mn(k)+(L.prov?' *':'')+'</span>'+
    '<span class="vtrack"><span class="vfill" style="width:'+Math.min(100,n/mx*100)+'%;background:'+col+'"></span>'+
    '<span class="vmark" style="left:'+(L.mev/mx*100)+'%"></span>'+
    '<span class="vmark" style="left:'+(L.mav/mx*100)+'%"></span>'+
    '<span class="vmark mrv" style="left:'+(L.mrv/mx*100)+'%"></span></span>'+
    '<span class="num sm" style="text-align:right">'+n+(ind?'<span class="dim"> +'+ind+'</span>':'')+'</span></div>';
}
function volLegend(keys){
  return'<p class="tiny muted" style="margin:0 0 10px">Прямі сети; риски: MEV · MAV · MRV. Сіре «+» — непрямі, по пів сету, з орієнтирами не порівнюються.'+
    (keys.some(k=>MUS[k]&&MUS[k].prov)?' * Для шиї орієнтирів RP немає — це обережна стеля.':'')+'</p>';
}
function createMeso(){
  if(!MB.name.trim())MB.name=MB.mode==='rp'?'':'Мій план';
  if(!MB.name.trim()){toast('Назви мезоцикл');return}
  if(!MB.days.some(d=>d.slots.length)){toast('Додай хоча б одну вправу');return}
  const m=newMeso({name:MB.name.trim(),weeks:mbWeeks(),startRIR:MB.startRIR,endRIR:MB.endRIR,days:MB.days,
    kind:MB.kind,tpl:MB.tpl,focus:MB.focus});
  activateMeso(m);onboard().done=true;save();
  ST.planDraft=null;MB=null;VW=null;NAV=[];TAB='train';save();toast('План готовий');render();
}
function viewMesoEdit(p){
  const m=ST.mesos.find(x=>x.id===p.id);
  if(!m)return'<button class="btn sm ghost" onclick="back()">‹ Назад</button>';
  const w=viewWeek(m), ref="ST.mesos.find(x=>x.id==='"+m.id+"')";
  let h='<button class="btn sm ghost" onclick="back()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0">'+esc(m.name)+'</h2>'+
    '<p class="muted sm">'+(isDeload(m,w)?'Сети на тиждень розвантаження':'Сети на тиждень '+w)+'. Міняй вручну — або лишай: після кожного тренування вони підлаштовуються самі, окремо для кожної групи мʼязів.</p>';
  m.days.forEach((d,di)=>{
    h+='<div class="card" style="margin-top:12px"><b>'+esc(d.name)+'</b>';
    d.slots.forEach((s,si)=>{
      h+='<div class="lrow"><div class="grow"><span class="sm">'+esc(exTitle(s.exId))+'</span>'+
        '<div class="tiny dim num">'+s.repLow+'–'+s.repHigh+' повт.</div></div>'+
        '<button class="btn sm" onclick="setPlannedFrom('+ref+','+di+','+si+','+w+',plannedSets('+ref+','+di+','+si+','+w+')-1);render()">−</button>'+
        '<b class="num" style="min-width:22px;text-align:center">'+plannedSets(m,di,si,w)+'</b>'+
        '<button class="btn sm" onclick="setPlannedFrom('+ref+','+di+','+si+','+w+',plannedSets('+ref+','+di+','+si+','+w+')+1);render()">+</button></div>';
    });
    h+='</div>';
  });
  const pv=plannedWeeklyVol(m,w),pi=plannedIndirect(m,w),ks=Object.keys(MUS).filter(k=>pv[k]);
  h+='<div class="sectitle" style="margin-top:18px">Запланований обʼєм · '+(isDeload(m,w)?'розвантаження':'тиждень '+w)+'</div><div class="card">'+volLegend(ks)+
    ks.map(k=>volBar(k,pv[k],pi[k])).join('')+'</div>';

  if(!isDeload(m,w)&&!mesoFinished(m)){
    const fc=mesoForecast(m);
    h+='<div class="sectitle" style="margin-top:18px">Темп до межі</div><div class="card">'+
      '<p class="tiny muted" style="margin:0 0 6px">Коли група дійде до зони, де відновлення на межі, якщо сети ростимуть тим темпом, яким росли. '+
      'Справжню межу показує не розрахунок, а повтори: двічі поспіль не повторив — це вона.</p>'+
      fc.slice().sort((a,b)=>a.zone-b.zone).map(r=>
        '<div class="lrow" style="padding:8px 0"><span class="grow sm">'+mn(r.k)+'</span>'+
        '<span class="tiny dim num">'+r.start+' → '+r.now+' сетів</span>'+
        (r.mrv?'<span class="pill bad">MRV ≈ '+r.mrv+'</span>':
         r.strikes?'<span class="pill warn">повтори просіли</span>':
         '<span class="pill '+(r.zone<=m.weeks?'warn':'')+'">тиждень '+r.zone+'</span>')+'</div>').join('')+'</div>';
  }
  h+='<button class="btn block ghost danger" style="margin-top:16px" onclick="delMeso(\''+m.id+'\')">Видалити план</button>';
  return h;
}
function delMeso(id){
  confirmSheet('Видалити план?','Збережені тренування залишаться в історії.','Видалити',function(){
    ST.mesos=ST.mesos.filter(m=>m.id!==id);
    if(ST.mesos.length&&!ST.mesos.some(m=>m.active))ST.mesos[ST.mesos.length-1].active=true;
    save();VW=null;NAV=[];render();
  });
}
