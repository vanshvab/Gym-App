/* OVERHUMAN — screen: plan builder
   The builder answers one question: WHAT is trained — days, movements, sets
   and reps. It starts from nothing or from a library program (`from`).
   HOW the plan is then run — as a mesocycle or without a block — is the next
   screen (viewRun in screen-onboard.js), asked of every plan whichever way it
   came to be. The builder used to have a second face with the mesocycle's
   weeks and RIR at the top of it; they moved to that screen, so the same
   three fields are no longer asked before there is a plan to ask them about.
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
/* A plan on its way to being started: what is trained (name, days, where the
   days came from) and how it will be run (`run`: 'meso' or 'plain', and a
   mesocycle's weeks and two ends of the RIR ramp). One shape for both
   screens: the builder edits the first half, the run screen the second, and
   a plan that skips the builder — a library program taken as written — is
   the same object made here and handed straight to the run screen. */
/* The folder a plan being made belongs to: the one "New program here" was
   tapped in. It rides on the route — the nearest "What do we train?" entry
   under the screen on top — so a flow started anywhere else has none, and
   nothing has to be remembered or cleared. */
function planDirNow(){
  for(let i=NAV.length-1;i>=0;i--)if(NAV[i].screen==='how'){
    const d=NAV[i].params&&NAV[i].params.dir;
    return d&&planFolderById(d)?d:'';
  }
  return'';
}
function planState(from){
  /* A program brought over with its weeks (data/program-import.js) says how
     many working weeks its block has and the reserve its author wrote. */
  const num=(v,d)=>v!=null&&isFinite(v)?v:d;
  const P={name:from?from.name:'',run:'meso',weeks:from&&from.weeks||null,
    startRIR:from?num(from.startRIR,3):3,endRIR:from?num(from.endRIR,0):0,
    kind:from?from.kind:'custom',tpl:from?from.tpl:null,focus:from?from.focus:null,
    days:from?from.days.map(d=>({name:dayBare(d.name),slots:d.slots.map(s=>Object.assign({},s))})):[{name:'День 1',slots:[]}]};
  /* What the days were taken from, by name, for the line under the title. */
  P.src=from&&from.src?from.src:null;
  /* Whose work the days are (domain/program-share.js): said by what they came from, else made here. */
  P.orig=from&&from.orig!==undefined?from.orig:from&&from.tpl?'':'own';
  /* The folder the plan lands in when it is started: one that exists (dir),
     or one by name, made if it is not there yet (dirName). */
  P.dir=from&&from.dir?from.dir:planDirNow();P.dirName=from&&from.dirName?from.dirName:'';
  /* The priority muscles its days were built for (domain/plan-prio.js); a copy of its own. */
  P.prio=from&&from.prio?JSON.parse(JSON.stringify(from.prio)):null;
  /* What had to change to fit this gym and this body (domain/avoid.js). */
  P.fixes=from&&from.fixes?from.fixes:null;
  /* The program's later blocks, each a plan of its own, filed beside this one
     when it starts (ui/screen-onboard.js, runStartNow). */
  P.queue=from&&Array.isArray(from.queue)?from.queue:[];
  /* The days exactly as the library gave them. While they still read the
     same, a new number of days is the library's to answer (mbDays). */
  P.lib=from&&from.lib?JSON.stringify(P.days):null;
  return P;
}
function newBuilder(from){MB=planState(from)}
function openBuilder(from){newBuilder(from);mbKeep();go('mesoNew')}

/* ---------- a plan you have not finished ----------
   The builder used to live only in the page: "‹ Назад" threw the work away
   without asking, and so did closing the app or reloading. A half-built
   mesocycle is twenty minutes of thinking, so it is kept.

   Written on every redraw of the builder, which is every structural change
   and every field the lifter leaves — not on every keystroke, because saving
   the whole state to storage per key is what makes a form feel slow. */
function mbKeep(){
  if(!MB)return;
  ST.planDraft={at:stampAt(),mb:JSON.parse(JSON.stringify(MB))};
  save();
}
function mbDrop(){ST.planDraft=null;MB=null;save()}
function mbResume(){
  const d=ST.planDraft;
  if(!d||!d.mb)return false;
  MB=d.mb;
  if(!MB.days||!MB.days.length)MB.days=[{name:'День 1',slots:[]}];
  /* A draft kept by an earlier version has no `run`; the mesocycle is the
     default there as everywhere. */
  if(MB.run!=='plain')MB.run='meso';
  return true;
}
/* Leaving is not discarding. The draft stays; the screen simply closes. */
function mbLater(){mbKeep();MB=null;toast('План збережено — знайдеш його там, де створюєш плани');libBack()}
function mbDiscardSheet(){
  sheet('<h3>Видалити чернетку?</h3>'+
    '<p class="muted sm" style="margin-top:8px">'+esc(((ST.planDraft||{}).mb||{}).name||'План без назви')+
    ' зникне назовсім. Скасувати це не вийде.</p>'+
    '<button class="btn block" style="margin-top:14px" onclick="closeSheet()">Залишити</button>'+
    '<button class="btn block danger" id="mbdrop" style="margin-top:8px" onclick="mbDrop();closeSheet();NAV=[];render()">'+icon('trash',16)+' Видалити</button>');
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
/* How long a mesocycle on these days runs: the lifter's number if one was
   typed, otherwise the ramp forecast. */
/* The lifter's own length, else the recommendation (domain/plan-list.js). */
const planWeeks=P=>P.weeks||blockWeeksRec(P.days).weeks;
/* ---------- what follows from the fields ----------
   The card under the days is derived from what is typed. It used to be
   refreshed by redrawing the whole screen when a field was left — and a
   redraw replaces every field, including the one the lifter has just tapped
   into. That field then had no focus and, on a phone, no keyboard: going
   from one number to the next took two taps and looked like the app ignoring
   the first. So the card is redrawn in place and the fields are left alone.
   The run screen does the same with its own (runDerived). */
function mbDerivedHtml(){
  if(!MB.days.some(d=>d.slots.length))return'';
  const fc=rampForecast(MB.days);
  return'<div class="sectitle">Обʼєм 1-го тижня проти орієнтирів</div><div class="card">'+
    '<p class="tiny muted" style="margin:0 0 4px">Старт має лежати в зоні росту, між MEV і MAV.</p>'+
    volChart(Object.fromEntries(fc.rows.map(r=>[r.k,r.start])),{},fc.rows.map(r=>r.k),{m:MB,all:Object.fromEntries(fc.rows.map(r=>[r.k,r.sets]))})+'</div>';
}
function mbDerived(){
  const d=$('#mb_derived');
  if(!MB||!d){render();return}
  d.innerHTML=tr(mbDerivedHtml());
  mbKeep();
}
function viewMesoNew(){
  if(!MB&&!mbResume())newBuilder();
  const has=MB.days.some(d=>d.slots.length);
  mbKeep();
  let h='<button class="backlink" onclick="mbLater()">‹ Назад</button>'+
    '<h2 style="font-size:22px;margin:12px 0">Свій план</h2>'+
    '<p class="muted sm" style="margin:0 0 12px">Свої дні, вправи, сети й повтори. Як вести план із тижня в тиждень — мезоциклом чи без блоку — оберемо наступним кроком.</p>';
  if(MB.src)h+='<p class="tiny muted" style="margin:-4px 0 12px;overflow-wrap:anywhere">Основа: <b>'+esc(MB.src)+'</b>. Дні, вправи й сети нижче можна міняти.</p>';
  h+=fixesNote(MB.fixes);

  h+='<div class="card"><label class="field"><span>Назва</span>'+
    '<input type="text" id="mb_name" value="'+esc(MB.name)+'" placeholder="Мій план" oninput="MB.name=this.value"></label></div>';

  /* How many days a week. With movements already in the plan, a new number
     rebuilds it (domain/rebuild.js) instead of cutting days off the end. */
  /* The selected pill is how many days the plan HAS. Counting only the days
     that already hold movements made the selection jump to a number the
     lifter never pressed, and on a plan with empty days it highlighted
     nothing at all. */
  h+='<div class="sectitle">Днів на тиждень</div>'+dayPills(MB.days.length,0,'mbDays')+
    (MB.rb?rebuildNote(MB.rb):'<p class="tiny muted" style="margin:10px 2px 0">'+(has?'Зміниш число — план перебудується під нього: тижневий обʼєм кожної групи лишиться, зміниться розклад по днях.':'Скільки днів на тиждень ти реально маєш?')+'</p>');

  if(has)h+=prioRow(MB,'');

  h+='<div class="sectitle">Дні</div>';
  MB.days.forEach((d,di)=>{
    h+='<div class="card" style="margin-bottom:10px"><div class="spread">'+
      '<input type="text" aria-label="'+esc(t('a11y.dayName'))+'" value="'+esc(d.name)+'" oninput="MB.days['+di+'].name=this.value" style="font-weight:600">'+
      '<button class="iconbtn" onclick="MB.days.splice('+di+',1);render()">✕</button></div>';
    d.slots.forEach((s,si)=>{
      const at='MB.days['+di+'].slots['+si+']', rr=repRange(exById(s.exId)), tk=exTrack(exById(s.exId)), ts=trackSlot(tk);
      if(ts&&!s.sec)s.sec=ts.sec;
      const sec=s.sec||0;
      /* The name was a span. Nothing in the builder could open a movement to
         read what it trains or how it is done, and nothing could swap one out
         — the only way past a choice you did not like was to delete the row
         and add another, losing its sets and reps. The name now opens the
         movement and the swap button keeps the numbers. */
      h+='<div class="exrow">'+
        '<div class="row" style="gap:10px;align-items:center">'+
          uiExBtn({id:s.exId,size:30,place:'plan',cls:'sm',onclick:"go('ex',{id:'"+s.exId+"'})"})+
          '<button class="iconbtn" title="Замінити" aria-label="Замінити" onclick="mbSwap('+di+','+si+')">'+icon('repeat',15)+'</button>'+
        '</div>'+
        '<div class="nums">'+
        '<input class="numbox" type="number" inputmode="numeric" min="1" max="8" value="'+s.sets+'" oninput="'+at+'.sets=clamp(+this.value||1,1,8)" onchange="this.value='+at+'.sets;mbDerived()">'+
        '<span class="tiny dim">×</span>'+
        /* A hold is planned in seconds, cardio in minutes — not in reps. */
        (tk==='dist'||tk==='time'?
          '<input class="numbox" type="number" inputmode="numeric" min="1" max="'+(tk==='dist'?300:600)+'" value="'+(tk==='dist'?Math.round(sec/60):sec)+'" oninput="'+at+'.sec=clamp(+this.value||1,1,'+(tk==='dist'?300:600)+')*'+(tk==='dist'?60:1)+'">'+
          '<span class="tiny dim grow">'+(tk==='dist'?'хв':'с')+'</span>':
        '<input class="numbox" type="number" inputmode="numeric" min="1" max="30" value="'+(s.repLow||rr[0])+'" oninput="'+at+'.repLow=clamp(+this.value||1,1,30)">'+
        '<span class="tiny dim">–</span>'+
        '<input class="numbox" type="number" inputmode="numeric" min="1" max="50" value="'+(s.repHigh||rr[1])+'" oninput="'+at+'.repHigh=clamp(+this.value||1,1,50)">'+
        '<span class="tiny dim grow">повт.</span>')+
        delBtn('Прибрати вправу з дня?','Її можна буде додати знову.',()=>{MB.days[di].slots.splice(si,1);render()})+'</div></div>';
    });
    h+='<button class="btn sm block" style="margin-top:9px" onclick="pickExercise(function(id){mbAdd('+di+',id)})">+ Вправа</button></div>';
  });
  h+='<button class="btn block" onclick="MB.days.push({name:\'День \'+(MB.days.length+1),slots:[]});render()">+ День</button>';

  h+='<div id="mb_derived">'+mbDerivedHtml()+'</div>';
  h+='<button class="btn block primary" style="margin-top:16px" onclick="mbNext()">Далі: як вести план</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="mbLater()">Продовжити пізніше</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="mbDiscardSheet()">Видалити чернетку</button>';
  return h;
}
/* What was changed to fit the gym and the body, said plainly and once.
   Shown above the days so it is read before the plan, not discovered in it. */
function fixesNote(fixes){
  if(!fixes||!fixes.length)return'';
  const why=n=>n.drop?'прибрано — травма: '+((INJURY_AREAS[n.area]||{}).n||'')
    :n.to?('замінено — '+(n.why==='eq'?'немає обладнання':n.why==='gone'?'немає цього тренажера'
      :n.why==='hurts'?'болить':'травма: '+((INJURY_AREAS[n.area]||{}).n||'')))
    :'лишено як є — заміни не знайшлось';
  return'<div class="coach cool" style="margin:0 0 12px"><b>Підлаштовано під твій зал і стан: '+fixes.length+'</b>'+
    '<div class="tiny" style="margin-top:6px">'+fixes.map(n=>
      esc(exName(n.from))+(n.to?' → '+esc(exName(n.to)):'')+' <span class="dim">('+why(n)+')</span>').join('<br>')+'</div>'+
    '<p class="tiny dim" style="margin:8px 0 0">Усе нижче можна змінити вручну. Що саме застосунок обходить — у профілі.</p></div>';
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
  else if(r.asked&&r.asked!==r.n)h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Запитано '+dayWord(r.asked)+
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
  /* Priority muscles hold on the new number of days, or say that they cannot (domain/plan-prio.js). */
  const pv=prioOf(MB);
  if(pv.length){
    const q=planPrio(MB.days,pv,MB.prio);
    if(q.ok){MB.days=q.days;r=Object.assign({},r,{same:true})}
    else toast(t('prio.offT'),{sub:mnIn(q.off)+': '+prioWhyText(q.why,MB.days),kind:'info'});
    MB.prio={v:q.ok?pv:[],at:stampAt(),was:q.was};
  }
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
/* Replace one movement with another and keep the row's sets and reps: the
   numbers were a decision of their own and a swap should not throw them away.
   The rep range follows only when it was never touched, so a range set by
   hand survives and a default follows the new movement. */
function mbSwap(di,si){
  const slot=MB.days[di]&&MB.days[di].slots[si]; if(!slot)return;
  const old=repRange(exById(slot.exId));
  pickExercise(function(id){
    const def=slot.repLow===old[0]&&slot.repHigh===old[1], rr=repRange(exById(id));
    if(slot.exId!==id&&slot.startW)slot.startW=0;   /* the old movement's starting weight */
    slot.exId=id;finisherSwapped(slot);
    if(def||slot.repLow==null){slot.repLow=rr[0];slot.repHigh=rr[1]}
    closeSheet();render();
  });
}

function mbAdd(di,id){
  const rr=repRange(exById(id)), ts=trackSlot(exTrack(exById(id)));
  MB.days[di].slots.push(Object.assign({exId:id,sets:3,repLow:rr[0],repHigh:rr[1]},ts||{}));closeSheet();render();
}
/* Why the block is as long as it is: the ramp, muscle by muscle. */
function forecastCard(fc,weeks,rp){
  const late=fc.rows.filter(r=>r.st==='over'||r.st==='above'), low=fc.rows.filter(r=>r.st==='below'&&!lm(r.k).opt);
  let h='<div class="sectitle">Довжина блоку</div><div class="card">'+
    '<div class="readout"><b class="num">'+weeks+'</b><span>тижнів росту + тиждень розвантаження</span></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">Розрахунок: якщо відновлення дозволяє додавати сет на групу щотренування, '+
    'до тижня '+fc.raw+' половина груп дійде до зони, де відновлення вже на межі. Далі накопичувати нема куди. '+
    'Довжина тримається в межах '+MESO_MIN+'–'+MESO_MAX+' тижнів.</p>';
  if(rp&&weeks!==fc.weeks)h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Розрахункова довжина — '+fc.weeks+' тижнів; у плані — '+weeks+'.</p>';
  /* Name over figures, not beside them. Three things on one line — a muscle,
     "8 сетів, +2 на тиждень" and a pill — do not fit a phone: the longer
     names ran under the figures or broke in two, and the rows sat ragged. */
  h+='<div style="margin-top:10px">'+fc.rows.slice().sort((a,b)=>a.zone-b.zone).map(r=>
    '<div class="lrow" style="padding:8px 0"><span class="grow"><span class="sm" style="display:block">'+mn(r.k)+'</span>'+
    '<span class="tiny dim num" style="display:block;margin-top:2px">'+esc(t('vol.fcRow',{n:r.sets,rate:fmtNum(r.rate)}))+'</span>'+
    (r.sets-r.start>=VC_EASY_MIN?'<span class="tiny dim num" style="display:block;margin-top:2px">'+esc(t('vol.countedAs',{n:r.start}))+'</span>':'')+'</span>'+
    '<span class="pill '+(r.zone<=weeks?'warn':'')+'" style="flex:0 0 auto">тиждень '+r.zone+'</span></div>').join('')+'</div>';
  if(late.length)h+='<p class="tiny" style="margin:8px 0 0;color:var(--warn)">Уже на старті вище MAV: '+late.map(r=>mn(r.k)).join(', ')+'. Рости буде нікуди — зменш сети.</p>';
  if(low.length)h+='<p class="tiny muted" style="margin:8px 0 0">Нижче MEV на старті: '+low.map(r=>mn(r.k)).join(', ')+'. Це підтримка, не ріст — якщо так задумано, лишай.</p>';
  return h+'</div>';
}
/* A bullet chart, which is what this is: one measure read against a scale
   of bands and a target. It used to be a dark green pill laid over a light
   green band — two greens of the same hue, the fill rounded at both ends so
   it read as a slider knob rather than a quantity, one tick for three
   landmarks the caption promised, and the number marooned at the far right.

   Now the bands behind carry the scale (under MEV, the growth zone, the
   hard end, past MRV) in warm neutral tints, and a single thin bar in the
   text colour carries the amount. Only going past MRV recolours the bar,
   because that is the one state worth a colour of its own. */
/* Weekly volume per muscle as rings, the way Apple's Activity rings read:
   one glance, the ring is how full the week is. A full ring is MRV, the most
   that can be recovered from; two notches mark MEV (where growth starts) and
   MAV (where the top end begins). The ring takes the colour of where the
   week sits and the word under the name says it outright, so nothing needs a
   legend to decode. The old bullet bars — three pale bands, a black stub and
   a red tick per row — were a chart that needed reading lessons. */
const VSTAT={none:['var(--fg-3)','немає сетів'],below:['var(--fg-2)','нижче MEV'],prod:['var(--hi)','зона росту'],
  over:['var(--warn)','верхній край'],above:['var(--bad)','понад MRV']};
function volBar(k,n,ind){
  n=Math.round((+n||0)*10)/10;
  const L=lm(k),st=volStatus(k,n),[col,word]=VSTAT[st];
  const R=27,C=2*Math.PI*R,f=Math.max(0,Math.min(1,n/L.mrv));
  /* The target band, MEV to MAV, is painted into the track itself: where to
     aim is visible before a single set is done. */
  const z0=L.mev/L.mrv, z1=L.mav/L.mrv;
  const R2=34.5,C2=2*Math.PI*R2;
  const zone='<circle cx="32" cy="32" r="'+R2+'" class="vrz" style="stroke-dasharray:'+(C2*(z1-z0)).toFixed(1)+' '+C2.toFixed(1)+';stroke-dashoffset:'+(-C2*z0).toFixed(1)+'"/>';
  const sub=st==='below'?word+' · '+tr('ще')+' '+Math.ceil(L.mev-n):word;
  return'<div class="vring'+(n>0||ind?'':' vzero')+'" title="MEV '+L.mev+' · MAV '+L.mav+' · MRV '+L.mrv+'">'+
    '<span class="vrsvg"><svg viewBox="0 0 64 64" aria-hidden="true">'+
      '<circle cx="32" cy="32" r="'+R+'" class="vrt"/>'+zone+
      (n>0?'<circle cx="32" cy="32" r="'+R+'" class="vra" style="stroke:'+col+';stroke-dasharray:'+(C*f).toFixed(1)+' '+C.toFixed(1)+'"/>':'')+
      '</svg>'+
      '<b class="num">'+n+'</b>'+(ind?'<i class="num">+'+ind+'</i>':'')+'</span>'+
    '<span class="vrname">'+mn(k)+(L.prov?' *':'')+'</span>'+
    '<span class="vrst" style="color:'+(st==='none'||st==='below'?'var(--fg-3)':col)+'">'+esc(sub)+'</span></div>';
}
function volLegend(keys){
  return'<p class="vlegend tiny dim">'+esc(tr('Тонка дуга навколо — зона росту, від MEV до MAV. Повне кільце — MRV. «+» — непрямі сети, по пів.'))+'</p>'+
    (keys.some(k=>MUS[k]&&MUS[k].prov)?'<p class="tiny dim" style="margin:-6px 0 10px">* Для шиї орієнтирів RP немає — це обережна стеля.</p>':'');
}
/* The plan is built; the next screen asks how it is run and is where it is
   started. Nothing is created here, so "back" from there returns to these
   days with everything as it was left. */
function mbNext(){
  if(!MB.days.some(d=>d.slots.length)){toast('Додай хоча б одну вправу');return}
  if(!MB.name.trim())MB.name='Мій план';
  mbKeep();runOpen(MB);
}
/* ============================================================
   SCREEN: the plan, editable in place
   ============================================================
   A plan is written the way it is trained: a day before the gym, the next
   one at home afterwards. Everything here changes the running plan itself
   (domain/plan-edit.js) — days, movements, sets, reps, rest, notes, order —
   and is saved on the spot. The week, the reserve ramp, the per-muscle state
   and the history stay. "+ Додати день" used to send the plan back through
   the builder and the run question and start it again as a new plan; a day
   is now one tap and the plan goes on. */
let PE=null;                                   // the open plan's id
const peM=()=>ST.mesos.find(x=>x.id===PE);
function viewMesoEdit(p){
  const m=ST.mesos.find(x=>x.id===p.id);
  if(!m)return'<button class="backlink" onclick="navBack()">‹ Назад</button>';
  PE=m.id;
  const w=viewWeek(m), dl=isDeload(m,w);
  let h='<button class="backlink" onclick="navBack()">‹ Назад</button>'+
    '<button class="pehead" onclick="peRenamePlan()"><h2>'+esc(m.name)+'</h2>'+icon('edit',17)+'</button>'+
    '<p class="muted sm" style="margin:6px 0 0">'+(dl?'Розвантаження':'Тиждень '+w)+' · '+abbr('RIR','RIR '+rirLabel(m,w))+
    '. Зміни зберігаються одразу; тиждень, RIR та історія лишаються. Утримуй вправу й тягни, щоб змінити порядок.</p>';
  if(m.days.some(d=>d.slots.length))h+=prioRow(m,m.id);
  m.days.forEach((d,di)=>{
    const sets=d.slots.reduce((a,_,si)=>a+plannedSets(m,di,si,w),0);
    h+='<div class="card peday" id="peday'+di+'">'+
      '<div class="pedayhead"><span class="idx">D'+(di+1)+'</span>'+
      '<button class="grow pedayname" onclick="peRenameDay('+di+')"><b>'+esc(dayBare(d.name))+'</b>'+
        '<span class="tiny dim">'+(d.slots.length?d.slots.length+' '+exWord(d.slots.length)+' · '+sets+' '+setWord(sets):'порожній')+'</span></button>'+
      '<button class="iconbtn plain" aria-label="'+esc(tr('Дії з днем'))+'" onclick="peDayMenu('+di+')">'+icon('more',18)+'</button></div>';
    if(!d.slots.length)h+='<p class="tiny muted" style="margin:10px 0 0">Додай вправи тут — або почни цей день у залі й додавай їх по ходу: після тренування збережу їх як цей день.</p>';
    h+='<div class="peslots" data-sort="peSort" data-sortarg="'+di+'">';
    d.slots.forEach((s,si)=>{
      h+='<div class="peslot" data-sortrow>'+uiExBtn({id:s.exId,size:34,place:'plan',cls:'peslotname',onclick:'peSlot('+di+','+si+')',
        sub:'<span class="tiny dim num">'+slotAmount(s)+' · '+fmtDur(restFor(s))+(s.note?' · '+esc(tr('нотатка')):'')+'</span>'})+
        '<button class="iconbtn sm" aria-label="−" onclick="peSets('+di+','+si+',-1)">−</button>'+
        '<b class="num pesetn">'+plannedSets(m,di,si,w)+'</b>'+
        '<button class="iconbtn sm" aria-label="+" onclick="peSets('+di+','+si+',1)">+</button></div>';
    });
    h+='</div>';
    h+='<button class="btn sm block" style="margin-top:10px" onclick="peAddEx('+di+')">+ Вправа</button></div>';
  });
  h+=(m.days.length<PLAN_DAY_MAX?'<button class="btn block primary" style="margin-top:16px" onclick="peAddDay()">+ '+esc(tr('Додати день'))+'</button>':'');
  const pv=plannedWeeklyVol(m,w),pi=plannedIndirect(m,w),ks=Object.keys(MUS).filter(k=>pv[k]);
  h+='<div class="sectitle">Запланований обʼєм · '+(isDeload(m,w)?'розвантаження':'тиждень '+w)+'</div><div class="card">'+volChart(pv,pi,ks,{m,all:plannedDirect(m,w)})+'</div>';

  if(!isDeload(m,w)&&!mesoFinished(m)){
    const fc=mesoForecast(m);
    h+='<div class="sectitle">Темп до межі</div><div class="card">'+
      '<p class="tiny muted" style="margin:0 0 6px">Коли група дійде до зони, де відновлення на межі, якщо сети ростимуть тим темпом, яким росли. '+
      'Справжню межу показує не розрахунок, а повтори: двічі поспіль не вдалося повторити — це вона.</p>'+
      fc.slice().sort((a,b)=>a.zone-b.zone).map(r=>
        '<div class="lrow" style="padding:8px 0"><span class="grow sm">'+mn(r.k)+'</span>'+
        '<span class="tiny dim num">'+r.start+' → '+r.now+' сетів</span>'+
        (r.mrv?'<span class="pill bad">MRV ≈ '+r.mrv+'</span>':
         r.strikes?'<span class="pill warn">повтори просіли</span>':
         '<span class="pill '+(!m.plain&&r.zone<=m.weeks?'warn':'')+'">тиждень '+r.zone+'</span>')+'</div>').join('')+'</div>';
  }
  /* How this plan is run, where the lifter looks at the plan — and, for one
     run without a block, the way to the other choice. It was promised when
     that choice was made. */
  if(m.plain)h+='<div class="sectitle">Як ведеться</div><div class="card">'+
    '<b class="sm">Без блоку</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">'+abbr('RIR','RIR '+rirFor(m,w))+' щотижня, розвантаження за розкладом немає. Сети підлаштовуються після кожного тренування.</p>'+
    '<button class="btn sm block ghost" style="margin-top:12px" onclick="runFromPlan(\''+m.id+'\')">Почати на цьому плані мезоцикл</button></div>';
  /* A block has its way out here too (a tester, 21 Dec: «не можна скасувати мезоцикл»). */
  else if(m.active)h+='<div class="sectitle">'+esc(t('plans.wayHow'))+'</div><div class="card" id="peway">'+
    '<b class="sm">'+esc(t('plans.wayIsMeso'))+'</b>'+
    '<p class="tiny muted" style="margin:7px 0 0">'+esc(t('plans.wayIsMesoSub',{w:clamp(mesoWeek(m),1,totalWeeks(m)),of:m.weeks}))+'</p>'+
    '<button class="btn sm block ghost" style="margin-top:12px" onclick="planWaySheet(\''+m.id+'\')">'+esc(t('plans.wayActLong'))+'</button></div>';
  h+='<button class="btn block ghost danger" style="margin-top:10px" onclick="delMeso(\''+m.id+'\')">Видалити план</button>';
  return h;
}
/* The slot's note. Words the person first wrote in the gym are kept with the movement (domain/session.js exNoteFor): edited
   here, they change there too. Counted from what the field opened with, not letter by letter. */
let PE_NOTE=null;
function peNoteOpen(di,si){
  const sl=peM().days[di].slots[si];
  PE_NOTE={exId:sl.exId,base:exNoteBase(sl.exId),was:sl.note||''};
}
function peNote(di,si,v){
  if(PE_NOTE)exNotePlanTyped(PE_NOTE.exId,PE_NOTE.base,PE_NOTE.was,v.slice(0,300));
  planSetNote(peM(),di,si,v);
}
function peRedraw(){const y=window.scrollY;render();window.scrollTo(0,y)}
function peSets(di,si,d){
  const m=peM(); if(!m)return; const w=viewWeek(m);
  setPlannedFrom(m,di,si,w,plannedSets(m,di,si,w)+d);peRedraw();
}
function peRenamePlan(){
  const m=peM(); if(!m)return;
  sheet('<h3>Назва плану</h3><input type="text" id="pe_nm" value="'+esc(m.name)+'" maxlength="60" autocomplete="off" oninput="$(\'#pe_ok\').hidden=!this.value.trim()||this.value.trim()===this.defaultValue">'+
    '<button class="btn block primary" id="pe_ok" hidden style="margin-top:14px" onclick="if(planRename(peM(),$(\'#pe_nm\').value)){closeSheet();peRedraw()}">Зберегти</button>');
}
function peRenameDay(di){
  const m=peM(), d=m&&m.days[di]; if(!d)return;
  sheet('<h3>Назва дня</h3><input type="text" id="pe_dn" value="'+esc(dayBare(d.name))+'" maxlength="40" autocomplete="off" placeholder="Push, Ноги, Верх…" oninput="$(\'#pe_ok\').hidden=!this.value.trim()||this.value.trim()===this.defaultValue">'+
    '<button class="btn block primary" id="pe_ok" hidden style="margin-top:14px" onclick="if(planRenameDay(peM(),'+di+',$(\'#pe_dn\').value)){closeSheet();peRedraw()}">Зберегти</button>');
}
function peDayMenu(di){
  const m=peM(), d=m&&m.days[di]; if(!d)return;
  const n=m.days.length;
  sheet('<h3>'+esc(dayBare(d.name))+'</h3>'+
    '<div class="menu" style="margin-top:6px">'+
    '<button onclick="closeSheet();peRenameDay('+di+')"><span>Перейменувати</span><i>›</i></button>'+
    (n>1?'<button id="pedayorder" onclick="peDayOrderSheet()"><span>'+esc(t('train.dayOrder'))+'</span><i>›</i></button>':'')+
    (d.slots.length&&n<PLAN_DAY_MAX?'<button id="pedaycopy" onclick="peCopyDay('+di+')"><span>'+esc(t('train.dayCopy'))+'</span><i>›</i></button>':'')+
    (di>0?'<button onclick="planMoveDay(peM(),'+di+','+(di-1)+');closeSheet();peRedraw()"><span>Перемістити вище</span><i>↑</i></button>':'')+
    (di<n-1?'<button onclick="planMoveDay(peM(),'+di+','+(di+1)+');closeSheet();peRedraw()"><span>Перемістити нижче</span><i>↓</i></button>':'')+
    '</div>'+
    (n>1?'<button class="btn block ghost danger" style="margin-top:14px" onclick="peDropDay('+di+')">'+icon('trash',16)+' Видалити день</button>':
      '<p class="tiny muted" style="margin:12px 2px 0">Останній день не видаляється: план без днів — не план.</p>'));
}
/* The plan's days, held and dragged into a new order. Logged sessions follow
   their day (planMoveDay → planRemap), so the week's done days stay done. */
function peDayOrderSheet(){
  const m=peM(); if(!m)return;
  sheet('<h3>'+esc(t('train.dayOrder'))+'</h3><p class="tiny dim" style="margin:-4px 0 12px">'+esc(tr('Утримуй і тягни'))+'</p>'+
    '<div class="menu roword" data-sort="peDayOrderMove" data-sortarg="0">'+
    m.days.map((d,i)=>'<div class="rorow" data-sortrow><span class="emic"><b>D'+(i+1)+'</b></span><span class="grow"><b>'+esc(dayBare(d.name))+'</b></span><span class="rograb">'+icon('drag',18)+'</span></div>').join('')+
    '</div><button class="btn block primary" style="margin-top:14px" onclick="closeSheet()">'+esc(tr('Готово'))+'</button>');
}
function peDayOrderMove(_,from,to){planMoveDay(peM(),from,to);peRedraw();peDayOrderSheet()}
function peCopyDay(di){
  const m=peM(), d=m&&m.days[di]; if(!d)return;
  const at=planCopyDay(m,di,t('train.planCopyName',{name:dayBare(d.name)}).slice(0,40)); if(at<0)return;
  closeSheet();render();toast(t('train.dayCopied'),{kind:'ok'});
  const el=$('#peday'+at); if(el&&el.scrollIntoView)el.scrollIntoView({block:'center'});
}
function peDropDay(di){
  const m=peM(), d=m&&m.days[di]; if(!d)return;
  confirmSheet('Видалити «'+dayBare(d.name)+'»?','Його тренування лишаться в історії. День і його вправи зникнуть із плану.','Видалити',function(){
    planDropDay(peM(),di);peRedraw();
  });
}
function peAddDay(){
  const m=peM(); if(!m)return;
  const di=planAddDay(m); if(di<0)return;
  render();
  const el=$('#peday'+di); if(el&&el.scrollIntoView)el.scrollIntoView({block:'center'});
  peAddEx(di);
}
function peAddEx(di){
  pickExercise(function(id){
    const si=planAddSlot(peM(),di,id); closeSheet(); peRedraw();
    if(si>=0)toast(exTitle(id)+' — '+tr('додано'));
  });
}
/* One movement of a day, the way an iOS settings sheet does it: the picture
   and the name on top, then a grouped list whose rows open a picker wheel in
   place. Every change is written into the plan straight away. Order is not
   here: the rows of the day are held and dragged (ui/drag-sort.js). */
const PE_REPS=Array.from({length:50},(_,i)=>i+1);
const PE_REST=Array.from({length:41},(_,i)=>i*15);
const PE_MIN=Array.from({length:36},(_,i)=>(i+1)*5*60);     // 5 min … 3 h
const PE_HOLD=Array.from({length:60},(_,i)=>(i+1)*5);       // 5 s … 5 min
/* A length of time the way it is said: 45 с, 30 хв, 1 год 15 хв. */
function fmtLen(sec){
  sec=Math.round(+sec||0); if(sec<60)return sec+' '+tr('с');
  if(sec%60)return fmtDur(sec);
  const m=sec/60; if(m<60)return m+' '+tr('хв');
  return Math.floor(m/60)+' '+tr('год')+(m%60?' '+(m%60)+' '+tr('хв'):'');
}
/* What one set of a slot is, in the words of its kind. */
function slotSec(sl){const ts=trackSlot(exTrack(exById(sl.exId)));return sl.sec||(ts?ts.sec:0)}
function slotAmount(sl){
  const tk=exTrack(exById(sl.exId));
  if(!trackHasReps(tk))return fmtLen(slotSec(sl));
  return sl.repLow+'–'+sl.repHigh+' '+tr('повт.');
}
/* "90 kg × 10, 9, 9": sets on the same weight name it once. */
function peSetsText(exId,sets){
  if(!trackHasReps(exTrack(exById(exId))))return sets.map(s=>fmtLen(s.sec||0)).join(', ');
  const out=[];
  sets.forEach(s=>{const w=+s.w>0?kgStr(wShow(s.w,exId)):'', g=out[out.length-1];
    if(g&&g.w===w)g.r.push(s.reps);else out.push({w:w,r:[s.reps]})});
  return out.map(g=>g.w?t('train.peKg',{w:g.w,r:g.r.join(', ')}):g.r.join(', ')).join(' · ');
}
function peLastLine(m,di,si){
  const x=planLast(m,di,si);
  return x?'<p class="sm muted num pelast">'+esc(t('train.peLast',{date:fmtD(x.date),v:peSetsText(m.days[di].slots[si].exId,x.sets)}))+'</p>':'';
}
function peSlot(di,si){
  const m=peM(), sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl)return;
  window.__pe={di,si,open:null};
  const ex=exById(sl.exId), rest=restFor(sl), tk=exTrack(ex);
  sheet('<div class="pesh">'+
      '<button class="peshpic" aria-label="'+esc(tr('Як виконувати'))+'" onclick="closeSheet();go(\'ex\',{id:\''+sl.exId+'\'})">'+exPic(ex,64,{place:'plan'})+'</button>'+
      '<div class="grow" style="min-width:0"><h3>'+esc(exTitle(sl.exId))+'</h3>'+
      '<button class="peshhow" onclick="closeSheet();go(\'ex\',{id:\''+sl.exId+'\'})"><span>Як виконувати</span>'+icon('fwd',12)+'</button></div></div>'+
    /* A warm-up is one block of minutes: no repetitions to set and nothing
       to recover from, so neither row is drawn. Showing "Reps 1-1" and
       "Rest 2:30" beside a warm-up is what started this. */
    peLastLine(m,di,si)+'<div class="pegroup">'+
      (trackHasReps(tk)?
        '<button class="perow" id="pe_r_reps" onclick="peOpen(\'reps\')"><span class="grow">Повторення</span><b class="num" id="pe_rv">'+sl.repLow+'–'+sl.repHigh+'</b>'+icon('fwd',14)+'</button>':
        '<button class="perow" id="pe_r_reps" onclick="peOpen(\'reps\')"><span class="grow">'+(tk==='time'?'Час утримання':'Тривалість')+'</span><b class="num" id="pe_rv">'+slotAmount(sl)+'</b>'+icon('fwd',14)+'</button>')+
      '<div class="pewheel" id="pe_w_reps" hidden></div>'+
      (trackHasSets(tk)?
        '<button class="perow" id="pe_r_rest" onclick="peOpen(\'rest\')"><span class="grow">Відпочинок</span><b class="num" id="pe_tv">'+fmtDur(rest)+'</b>'+icon('fwd',14)+'</button>'+
        '<div class="pewheel" id="pe_w_rest" hidden></div>':'')+
    '</div>'+
    '<label class="field" style="margin-top:16px"><span>Нотатка</span><textarea id="pe_note" rows="2" maxlength="300" placeholder="Сидіння 4, хват ширше…" '+
      'onfocus="peNoteOpen('+di+','+si+')" oninput="peNote('+di+','+si+',this.value)" onblur="peRedraw()">'+esc(sl.note||'')+'</textarea></label>'+
    '<div class="row" style="margin-top:16px;gap:10px">'+
      '<button class="btn grow" onclick="peSwap()">'+icon('repeat',16)+' Замінити вправу</button>'+
      '<button class="btn pedel" aria-label="'+esc(tr('Прибрати з дня'))+'" onclick="peDropSlot()">'+icon('trash',18)+'</button></div>');
}
/* One wheel open at a time; a second tap on its row folds it away. */
function peOpen(k){
  const p=window.__pe, m=peM(), sl=m&&m.days[p.di].slots[p.si]; if(!sl)return;
  ['reps','rest'].forEach(x=>{const w=$('#pe_w_'+x),r=$('#pe_r_'+x);if(!w)return;
    const on=x===k&&p.open!==k; w.hidden=!on; r.classList.toggle('open',on); if(!on)w.innerHTML=''});
  p.open=p.open===k?null:k;
  if(!p.open)return;
  const w=$('#pe_w_'+k);
  const tk=exTrack(exById(sl.exId));
  if(k==='reps'&&!trackHasReps(tk)){
    const L=tk==='time'?PE_HOLD:PE_MIN, cur=slotSec(sl), i=Math.max(0,L.indexOf(L.reduce((a,b)=>Math.abs(b-cur)<Math.abs(a-cur)?b:a,L[0])));
    w.innerHTML='<div class="whband"></div>'+wheelHtml('pe_du',L,i,fmtLen);
    wheelBind('pe_du',i=>{planSetDur(peM(),p.di,p.si,L[i]);const v=$('#pe_rv');if(v)v.textContent=slotAmount(peM().days[p.di].slots[p.si]);peRedraw()});
  }else if(k==='reps'){
    w.innerHTML='<div class="whband"></div>'+wheelHtml('pe_lo',PE_REPS,sl.repLow-1)+'<span class="whsep">–</span>'+wheelHtml('pe_hi',PE_REPS,sl.repHigh-1)+'<span class="whunit">'+esc(tr('повт.'))+'</span>';
    wheelBind('pe_lo',i=>peReps(i+1,null));wheelBind('pe_hi',i=>peReps(null,i+1));
  }else{
    const cur=restFor(sl);
    w.innerHTML='<div class="whband"></div>'+wheelHtml('pe_rs',PE_REST,Math.max(0,PE_REST.indexOf(Math.round(cur/15)*15)),fmtDur)+'<span class="whunit">'+esc(tr('хв'))+'</span>';
    wheelBind('pe_rs',i=>{planSetRest(peM(),p.di,p.si,PE_REST[i]);const v=$('#pe_tv');if(v)v.textContent=fmtDur(PE_REST[i]);peRedraw()});
  }
}
/* The two ends of a range never cross: the one that was not moved follows. */
function peReps(lo,hi){
  const p=window.__pe, sl=peM().days[p.di].slots[p.si];
  let a=lo==null?sl.repLow:lo, b=hi==null?sl.repHigh:hi;
  if(a>b){if(lo!=null){b=a;wheelSet('pe_hi',b-1)}else{a=b;wheelSet('pe_lo',a-1)}}
  planSetReps(peM(),p.di,p.si,a,b);
  const v=$('#pe_rv'); if(v)v.textContent=a+'–'+b;
  peRedraw();
}
function peSort(di,from,to){if(planMoveSlot(peM(),+di,from,to))peRedraw()}
function peSwap(){
  const p=window.__pe;
  pickExercise(function(id){planSwapSlot(peM(),p.di,p.si,id);closeSheet();peRedraw();peSlot(p.di,p.si)});
}
function peDropSlot(){
  const p=window.__pe, m=peM(), sl=m.days[p.di].slots[p.si];
  confirmSheet('Прибрати «'+exTitle(sl.exId)+'»?','Записані тренування з нею лишаться в історії.','Прибрати',function(){
    const id=m.id, di=p.di, was=planSlotsCopy(m,di);
    planDropSlot(peM(),di,p.si);peRedraw();
    const left=JSON.stringify(m.days[di].slots);
    /* Only while the day is as the removal left it: a later change is never undone with it. */
    toast(t('train.peGone',{name:exTitle(sl.exId)}),{kind:'info',action:{label:t('swap.undo'),fn:function(){
      const x=ST.mesos.find(q=>q.id===id);
      if(x&&x.days[di]&&JSON.stringify(x.days[di].slots)===left){planSlotsBack(x,di,was);peRedraw()}}}});
  });
}
function delMeso(id){
  /* One way to delete a plan (domain/plan-list.js). No other plan is
     switched on in its place: which one to train next is the lifter's to say,
     and the Training tab stands on "My programs" until they do. */
  if(ST.draft&&ST.draft.mesoId===id){planDraftFirst();return}
  confirmSheet('Видалити план?','Збережені тренування залишаться в історії.','Видалити',function(){
    planDelete(ST.mesos.find(m=>m.id===id));VW=null;NAV=[];render();
  });
}
