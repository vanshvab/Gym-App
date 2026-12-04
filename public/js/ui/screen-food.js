/* OVERHUMAN — screen: food
   Day log, the diet phase, weekly grid, insights, habits.
   The arithmetic lives in domain/diet.js and domain/nutrition.js; this file
   only draws it. Every string that did not come out of this app's own code —
   a food name, a meal name, a number read back from storage — is escaped or
   coerced before it reaches the page (SECURITY.md).
*/

/* ============================================================
   Food tab — day log, weekly grid, insights, habits
   ============================================================ */
let WGMODE='consumed';

/* A number for the page: whatever was stored, what is printed is a number. */
const fnum=(n,d)=>{n=+n;if(!isFinite(n))n=0;const k=Math.pow(10,d||0);return Math.round(n*k)/k};
const sgn=(n,d)=>{n=fnum(n,d);return(n>0?'+':(n<0?'−':''))+(d?Math.abs(n).toFixed(d):Math.abs(n))};
/* Lines in the shape the coach uses: {k,t,p}. */
function coachLines(list){
  return list.map(x=>'<div class="coach '+esc(x.k)+'">'+(x.t?'<b>'+esc(x.t)+'</b>':'')+'<p>'+esc(x.p)+'</p></div>').join('');
}

function viewFood(){
  const d=FDAY||today(), t=dayTotals(d), g=dayTargets(d), ck=checkIn();
  let h='<div class="spread"><div><h2 class="ptitle">Харчування</h2>'+
    '<div class="psub">'+(d===today()?'Сьогодні':fmtD(d))+'</div></div>'+
    '<div class="row"><button class="iconbtn" onclick="shiftDay(-1)">‹</button>'+
    '<button class="iconbtn" onclick="shiftDay(1)">›</button></div></div>';

  /* The dashboard first: the day as a ring, then the week, then the energy
     balance, swiped through. The phase card is reference — the rate band, the
     week of the phase, why the targets are what they are — and it was
     standing between the reader and the one thing they opened the screen for,
     which is how much is left today. */
  h+=foodDash();
  h+=dayJudgeNote(d,t);

  h+='<div class="row" style="margin-top:12px"><button class="btn primary grow" onclick="addAt(null)">+ Додати їжу</button>'+
     '<button class="btn qabtn" onclick="quickAddSheet()">'+icon('edit',16)+' Ккал вручну</button></div>';

  if(checkInDue()&&ck)
    h+='<button class="card" style="margin-top:12px;width:100%;text-align:left;border-color:var(--hi)" onclick="checkInSheet()">'+
       '<div class="spread"><div><b class="sm">Час чек-іну</b>'+
       '<div class="tiny muted" style="margin-top:3px">Перерахую цілі з витрат за 14 днів</div></div>'+
       '<span class="pill acc">Відкрити</span></div></button>';

  h+=waterCard();
  h+=suppCard();
  h+=phaseCard(ck);
  h+=modelNotes(ck);
  h+=dayItems(d);
  /* The analytics are made of logged days: with none in the last two weeks
     they were a wall of cards each saying "not enough data" in front of
     someone who has not started yet. The dashboard above is not one of them —
     it is built from the targets and reads correctly at zero — so it is no
     longer behind this gate, which is what used to leave this screen empty. */
  let logged=false;
  for(let i=0;i<14&&!logged;i++)logged=dayFood(addDays(today(),-i)).length>0;
  if(logged){
    h+=insights(ck);
  }
  h+=habits();
  return h;
}

/* ---------- the diet phase ---------- */
/* A rate is a share of bodyweight; the kilograms beside it are what that share
   comes to at the weight the trend shows today. */
function ratePct(kind,pre){
  return dietSign(kind)?pre.lo+'–'+pre.hi+'% ваги на тиждень':'у межах 0.1% ваги на тиждень';
}
function rateKg(kind,pre,w){
  const sign=dietSign(kind); if(!w)return'';
  /* One sign in front and an en dash between the ends, the way a range is
     written — the line under it already says "0.5–0.75%", and the two were
     reading as different kinds of number on the same card. */
  return sign?sgn(sign*pre.lo/100*w,2)+'–'+fnum(Math.abs(sign*pre.hi/100*w),2).toFixed(2)+' кг/тиждень'
    :'±'+fnum(DIET.MAINT_BAND/100*w,2).toFixed(2)+' кг/тиждень';
}
function phaseCard(ck){
  const ph=curPhase(), pre=dietPreset(ph.kind,ph.preset), w=trendAt(trendSeries(30),today()), wk=phaseWeek(ph);
  const when=ph.fresh?'<span class="pill acc">Обери темп</span>'
    :(wk?'<span class="pill">Тиждень '+fnum(wk)+(ph.weeks?' з '+fnum(ph.weeks):'')+'</span>':'<span class="pill">початок не задано</span>');
  /* Until the first check-in is accepted the targets on this screen are not
     the model's: either the ones the app starts with, or typed in by hand. */
  /* The goals no longer start at an invented 3000, so zero means "nothing
     measured yet" rather than "the defaults". Saying "the targets are
     typical for now" over a row of zeros was describing a state that no
     longer exists. */
  const g=ST.food.goals, unset=!(+g.kcal>0);
  const origin=ST.food.plan?'':(ck?'Цілі ще не розраховані моделлю. Дані для цього вже є: відкрий чек-ін.'
    :(unset?'Цілі ще не розраховані.':'Цілі задано вручну, модель їх ще не рахувала.')+
      ' Модель почне рахувати, коли буде тиждень записаної їжі й два тижні зважувань.');
  /* The title and the pill used to share one row, and a long pill squeezed
     "Маса · Рекомендований" into two lines broken after the separator. They
     wrap now, and the rate detail sits under both. */
  /* The card opens the strategy screen now, not the rate sheet: what the plan
     is and where it came from is the question this card raises, and changing
     the rate is one button on the screen it opens. */
  return'<button class="card" style="margin-top:14px;width:100%;text-align:left" onclick="go(\'strategy\')">'+
    '<div class="spread"><div class="tiny dim">Фаза</div>'+
    '<span class="tiny dim">Стратегія ›</span></div>'+
    '<div class="row wrap" style="gap:8px;align-items:center;margin-top:2px">'+
      '<b class="sm" style="font-size:15px">'+DIET_KIND_N[ph.kind]+(ph.kind==='maintain'?'':' · '+esc(pre.n))+'</b>'+
      when+'</div>'+
    '<div class="tiny muted num" style="margin-top:6px">'+ratePct(ph.kind,pre)+
      (w?' · '+rateKg(ph.kind,pre,w):'')+'</div>'+
    (origin?'<div class="tiny dim" style="margin-top:10px">'+origin+'</div>':'')+
    '</button>';
}
/* What the engine needs said on this screen: stops and warnings only. The
   full list, with the lines that are merely fine, is on the Progress tab. */
function modelNotes(ck){
  const list=(ck&&!curPhase().fresh?(ck.paceLine?[ck.paceLine]:[]).concat(ck.flags):nutritionStatus()).filter(x=>x.k==='bad'||x.k==='warn');
  return list.length?'<div class="card stack" style="margin-top:12px">'+coachLines(list)+'</div>':'';
}

let PH=null;
function phaseSheet(){
  const ph=curPhase(), lean=leanMass();
  PH={kind:ph.kind,was:ph.kind,preset:ph.preset,weeks:ph.weeks||'',start:ph.start||'',bf:lean?lean.pct:'',meals:mealsPerDay()};
  phaseDraw();
}
/* The sheet is redrawn when a pill is tapped; what was typed is kept. */
function phaseRead(){
  [['ph_w','weeks'],['ph_s','start'],['ph_bf','bf'],['ph_m','meals']].forEach(function(x){const e=$('#'+x[0]);if(e)PH[x[1]]=e.value});
}
function phaseKind(k){
  phaseRead();PH.kind=dietKind(k);
  const p=dietPreset(PH.kind);PH.preset=p.id;PH.weeks=p.weeks||'';
  if(PH.kind!==PH.was)PH.start=today();
  phaseDraw();
}
function phasePick(id){phaseRead();const p=dietPreset(PH.kind,id);PH.preset=p.id;if(p.weeks)PH.weeks=p.weeks;phaseDraw()}
const PHASE_LEN={bulk:'RP радить набирати 8–16 тижнів поспіль, а далі звіритись. Це точка перевірки, не межа.',
  cut:'RP: сушка триває 6–12 тижнів і не довше; агресивний темп — до шести.',
  maintain:'Після сушки RP радить підтримку приблизно на дві третини її тривалості. Без терміну — теж нормально.'};
function phaseDraw(){
  const w=trendAt(trendSeries(30),today());
  /* Three questions, three blocks: which phase (a segmented control), how
     fast (one radio card per pace: the kg/week figure is the headline, the %
     and the trade-off under it, sources folded away), and the details. The
     old version printed every source for every option at once and labelled
     the recommended pace "Рекомендований" twice. */
  let h='<h3>Фаза</h3><div class="seg">'+DIET_KINDS.map(k=>'<button aria-pressed="'+(PH.kind===k)+
    '" onclick="phaseKind(\''+k+'\')">'+DIET_KIND_N[k]+'</button>').join('')+'</div>'+
    '<div class="sectitle">Темп</div><div class="stack" style="gap:8px">';
  dietPresets(PH.kind).forEach(p=>{
    const on=p.id===PH.preset, kg=w?rateKg(PH.kind,p,w):'';
    const badge=p.rec&&!/рекоменд/i.test(p.n)?'<span class="pill ok" style="min-height:24px;padding:0 9px;font-size:11px">рекомендовано</span>':'';
    h+='<button class="choice" role="radio" aria-checked="'+on+'" onclick="phasePick(\''+p.id+'\')">'+
      '<span class="dot"></span><span class="grow">'+
      '<span class="spread"><b>'+esc(p.n)+'</b>'+badge+'</span>'+
      (kg?'<span class="num" style="display:block;font-weight:600;margin-top:4px">'+kg+'</span>':'')+
      '<span class="tiny dim num" style="display:block;margin-top:2px">'+ratePct(PH.kind,p)+'</span>'+
      (on?'<span class="tiny muted" style="display:block;margin-top:8px">'+esc(p.cost)+'</span>':'')+
      '</span></button>';
  });
  h+='</div>';
  const cur=dietPresets(PH.kind).find(p=>p.id===PH.preset);
  if(cur&&cur.why&&cur.why.length)
    h+='<details class="why"><summary>Звідки ці цифри</summary>'+cur.why.map(y=>'<p>'+esc(y.t)+
      '<span>'+y.src.map(k=>esc(DIET_SRC[k]||'')).join(' · ')+'</span></p>').join('')+'</details>';
  h+='<div class="sectitle">Тривалість</div>'+
    '<div class="row"><label class="field grow"><span>Тижнів</span><input type="number" id="ph_w" inputmode="numeric" min="1" max="104" value="'+esc(PH.weeks)+'" placeholder="—"></label>'+
    '<label class="field grow"><span>Початок</span><input type="date" id="ph_s" value="'+esc(PH.start)+'" max="'+today()+'"></label></div>'+
    '<p class="tiny muted" style="margin:8px 0 0">'+PHASE_LEN[PH.kind]+'</p>'+
    '<div class="sectitle">Для розрахунку</div>'+
    '<div class="row"><label class="field grow"><span>Відсоток жиру, %</span><input type="text" inputmode="decimal" autocomplete="off" id="ph_bf" step="0.5" min="3" max="60"  value="'+esc(PH.bf)+'" placeholder="—"></label>'+
    '<label class="field grow"><span>Прийомів їжі на день</span><select id="ph_m">'+[3,4,5,6].map(n=>'<option'+(+PH.meals===n?' selected':'')+'>'+n+'</option>').join('')+'</select></label></div>'+
    '<p class="tiny muted" style="margin:8px 0 0">Відсоток жиру — твоя оцінка: з фото, дзеркала чи заміру. Застосунок його не вгадує. Від нього залежать нижня межа калорій і білок на сушці, а на масі — момент, коли час зупинитись.</p>'+
    '<button class="btn block primary" style="margin-top:16px" onclick="phaseSave()">Зберегти фазу</button>';
  sheet(h);
}
function phaseSave(){
  phaseRead();
  if(PH.bf!==''&&PH.bf!=null){
    const bf=decNum(PH.bf), lean=leanMass();
    if(!(bf>=3&&bf<=60)){toast('Відсоток жиру — число від 3 до 60');return}
    if(!lean||lean.pct!==bf)setBodyFat(bf);
  }
  ST.settings.meals=clamp(Math.round(+PH.meals)||4,2,8);
  const wk=Math.round(+PH.weeks), start=/^\d{4}-\d{2}-\d{2}$/.test(PH.start)&&PH.start<=today()?PH.start:null;
  const r=startPhase({kind:PH.kind,preset:PH.preset,weeks:wk>0?Math.min(wk,104):null,start});
  closeSheet();render();
  if(r.targets)toast('Фазу збережено, цілі перераховано');
  else if(checkIn())checkInSheet();
  else toast('Фазу збережено. Цілі порахую, коли вистачить даних');
}

function dayCard(t,g){
  g={kcal:fnum(g.kcal),p:fnum(g.p),c:fnum(g.c),f:fnum(g.f)};
  /* No target yet is a state of its own. Printing "0 of 0 kcal" next to three
     empty bars reads as something that failed to load, when what is true is
     that the engine has not measured enough to set one — the goals no longer
     start at an invented 3000. */
  if(!(g.kcal>0))
    return'<div class="card" style="margin-top:14px">'+
      '<div class="readout"><b class="num">'+t.kcal+'</b><span>ккал сьогодні</span></div>'+
      '<p class="tiny muted" style="margin:10px 0 0">Цілі ще немає: рушій рахує витрати з їжі та руху ваги, і числа зʼявляться, коли даних стане досить. Записуй їжу — це і є ті дані.</p>'+
      (t.p||t.c||t.f?'<div class="tiny dim" style="margin-top:8px">Б '+t.p+' · В '+t.c+' · Ж '+t.f+' г</div>':'')+
      '</div>';
  const left=g.kcal-t.kcal, pct=Math.min(100,t.kcal/(g.kcal||1)*100);
  let h='<div class="card" style="margin-top:14px"><div class="spread">'+
    '<div class="readout"><b class="num">'+t.kcal+'</b><span>з '+g.kcal+' ккал</span></div>'+
    '<span class="pill '+(left<0?'bad':'ok')+'">'+(left<0?'+'+(-left)+' понад':left+' лишилось')+'</span></div>'+
    '<div class="mtrack" style="margin-top:10px"><div class="mfill" style="width:'+pct+'%;background:'+(left<0?'var(--bad)':'var(--hi)')+'"></div></div>';
  [['Б','p',g.p,'var(--hi)'],['В','c',g.c,'var(--cool)'],['Ж','f',g.f,'var(--warn)']].forEach(([l,k,gv,c])=>{
    h+='<div class="macro" style="margin-top:9px"><span class="dim">'+l+'</span>'+
      '<span class="mtrack"><span class="mfill" style="width:'+Math.min(100,t[k]/(gv||1)*100)+'%;background:'+c+'"></span></span>'+
      '<span class="num tiny" style="text-align:right">'+t[k]+' / '+gv+' г</span></div>';
  });
  return h+'</div>';
}

/* A day the import judged incomplete says so where the day is looked at, with
   the number that made it look that way — and the person, who was there, can
   overrule it. Any other past day can be marked incomplete by hand: the same
   thing happens to a day logged here when dinner never got written down. */
function dayJudgeNote(d,t){
  if(d>=today()||!(t.kcal>0))return'';
  const m=(ST.food.days||{})[d], id=safeId(d);
  if(!dayCounted(d,t.kcal)){
    const why=m&&m.by==='me'?'Цей день позначено як неповний вручну.'
      :'Записано '+fnum(t.kcal)+' ккал'+(m&&m.ref?', а звичний повний день тоді — близько '+fnum(m.ref):'')+
       (m&&m.why==='one'?', і все внесено за один раз':'')+'. Схоже, записано не все. Це оцінка: так само виглядає день, коли справді мало їси.';
    return'<div class="card" style="margin-top:12px"><div class="coach warn"><b>Цей день не йде в розрахунки</b><p>'+esc(why)+'</p></div>'+
      '<button class="btn block sm" style="margin-top:12px" onclick="setDayCounted(\''+id+'\',true);render()">Це весь день — рахувати</button></div>';
  }
  if(m&&m.by==='me')
    return'<div class="tiny dim" style="margin-top:10px">Цей день позначено як повний вручну. '+
      '<button class="tiny link" onclick="clearDayMark(\''+id+'\');render()">Повернути оцінку</button></div>';
  return'<div class="tiny dim" style="margin-top:10px">Записано не все? '+
    '<button class="tiny link" onclick="setDayCounted(\''+id+'\',false);render()">Не рахувати цей день</button></div>';
}
/* ---------- the day, hour by hour ----------
   The whole day, not only the hours with something in them: the empty ones
   are the point — at a glance you can see the six-hour gap before dinner, and
   every hour carries its own button, so adding food says WHEN without a
   second step. The entries that have no clock (everything imported, and
   everything logged before entries carried one) get a row of their own at the
   top rather than being dropped into an hour they were never in. */
let FHOUR=null;
function addAt(h){FHOUR=(h==null?null:+h);addFoodSheet()}
/* The time an entry being saved should carry: the hour its button was, or now
   when the sheet was opened from the page's own button. */
function pickTime(){return FHOUR==null?null:FHOUR*60}

/* What the colours mean, said once above the day rather than guessed at.
   Three of them, and the fourth state — asleep — is simply dimmed. */
function mealLegend(win){
  const has=function(k){return win.some(function(h){return h.kind===k})};
  const dot=function(k,t){return has(k)?'<span class="wkey w-'+k+'"><i></i>'+esc(tr(t))+'</span>':''};
  return'<div class="wlegend">'+
    dot('best','Навколо тренування')+
    dot('good','За планом прийомів')+
    dot('avoid','Перед сном')+
    '<button class="wkey lnk" onclick="mealSheet()">'+esc(tr('Налаштувати'))+'</button></div>';
}
function hourRow(label,items,hour,win){
  /* The band down the left of the hour. It carries its reason as a title and
     as the label a screen reader gets, because a colour on its own teaches
     nothing — and this particular colour is making a claim about training
     that deserves to be readable. */
  const k=win?win.kind:'';
  let h='<div class="hrow'+(items.length?' has':'')+(k?' w-'+k:'')+'"'+
    (win&&win.why?' title="'+esc(tr(win.why))+'"':'')+'>'+
    '<div class="hlab"><span class="hh">'+esc(label)+'</span>'+
    (hour==null?'':'<button class="hadd" type="button" aria-label="'+esc(tr('Додати їжу'))+
      '" onclick="addAt('+hour+')">'+icon('plus',16)+'</button>')+'</div>'+
    '<div class="hitems">';
  items.forEach(function(i){
    h+='<div class="lrow"><div class="grow"><span class="nm sm">'+usr(i.name)+'</span>'+
      '<div class="tiny dim num">'+(i.g?fnum(i.g)+' г · ':'')+fnum(i.per.kcal*i.g/100)+' ккал · Б '+fnum(i.per.p*i.g/100)+'</div></div>'+
      delBtn('Видалити запис?','Продукт зникне з цього дня.',function(){rmFood(safeId(i.id))})+'</div>';
  });
  return h+'</div></div>';
}
/* The hour in the reader's own format. Asking the browser for the hour alone
   gives "7 AM" where the locale uses one and a bare "7" where it does not,
   which on a column of them reads as a list numbers rather than as times — so
   a 24-hour locale gets the minutes written out: 07:00. */
function hourLabel(i){
  const h12=new Intl.DateTimeFormat(LOC(),{hour:'numeric'}).resolvedOptions().hour12;
  if(h12)return new Date(2000,0,1,i).toLocaleTimeString(LOC(),{hour:'numeric'});
  return (i<10?'0':'')+i+':00';
}
function dayItems(d){
  const f=hourFood(d), t=dayTotals(d);
  let h='<div class="spread" style="margin-top:18px"><div class="sectitle" style="margin:0">Щоденник</div>'+
    '<span class="tiny dim num">'+t.kcal+' ккал</span></div>';
  /* The windows, when the person has asked for them. Off by default: an
     unexplained colour down the side of a day is noise, and this one is
     making a claim that has to be earned. */
  const win=(typeof mwOn==='function'&&mwOn())?mealWindows({}):null;
  if(win)h+=mealLegend(win);
  h+='<div class="hours">';
  if(f.none.length)h+=hourRow(tr('Без часу'),f.none,null,null);
  for(let i=0;i<24;i++){
    h+=hourRow(hourLabel(i),f.by[i]||[],i,win?win[i]:null);
  }
  h+='</div>';
  /* A gap of five waking hours without protein is the one thing on this
     screen that is about muscle rather than about habit, so it is said in
     words under the timeline rather than left to a colour. */
  const gaps=(typeof mealGaps==='function')?mealGaps(foodState().log,d):[];
  if(gaps.length)h+='<p class="tiny" style="margin:10px 2px 0;color:var(--warn)">'+
    esc(tr('Проміжок без їжі'))+': '+gaps.map(function(g){
      return hourLabel(Math.floor(g.from/60))+'–'+hourLabel(Math.floor(g.to/60))+
        ' ('+fnum(g.hours,1)+' '+tr('год')+')';
    }).join(', ')+'</p>';
  return h;
}

/* ---------- the dashboard ----------
   Three cards you swipe through, which is how the reference app does it and
   what was asked for: the day, the week, the energy balance. They are all
   built from targets rather than from logged food, so they stand up on a day
   with nothing in them — a ring reading 0 of 2922 says something, and that is
   exactly the screen that used to be empty. (The analytics further down still
   wait for a logged day; those genuinely have nothing to say without one.) */
function foodDash(){
  const d=FDAY||today(), t=dayTotals(d), g=dayTargets(d);
  return'<div class="dash">'+
    '<div class="dashrow" id="dashrow" onscroll="dashDot(this)">'+
      '<section class="dashcard">'+dashDay(t,g)+'</section>'+
      '<section class="dashcard">'+dashWeek()+'</section>'+
      '<section class="dashcard">'+dashEnergy()+'</section>'+
    '</div><div class="dashdots" id="dashdots">'+
      '<i class="on"></i><i></i><i></i></div></div>';
}
/* The dots follow the scroll rather than a click, because the card can also
   be swiped to; rounding on the card's own width is enough, there is no need
   to watch intersections. */
function dashDot(el){
  const n=Math.round(el.scrollLeft/(el.clientWidth||1));
  const dots=el.parentNode.querySelector('.dashdots');
  if(!dots)return;
  for(let i=0;i<dots.children.length;i++)
    dots.children[i].classList.toggle('on',i===n);
}

/* An arc open at the bottom, 281 degrees of it, with the three figures the
   reference puts around it: what is left, what has gone in, what the target
   is. A full circle would have nowhere to put them. */
function dashRing(val,goal){
  /* An explicit arc rather than a dashed circle. A dash pattern depends on
     where the circle's path happens to start and which way it is wound, which
     is a thing to guess at; two endpoints worked out from the angles are not.
     The arc starts bottom-left, sweeps 281 degrees clockwise and ends
     bottom-right, so the opening is centred under the figure. */
  const R=58, CX=75, CY=75, A0=129.6, SWEEP=280.8;
  const pt=function(a){const r=a*Math.PI/180;
    return (CX+R*Math.cos(r)).toFixed(2)+' '+(CY+R*Math.sin(r)).toFixed(2)};
  const arc=function(deg,col,extra){
    if(!(deg>0))return'';
    const d='M'+pt(A0)+' A'+R+' '+R+' 0 '+(deg>180?1:0)+' 1 '+pt(A0+Math.min(deg,359.9));
    return'<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="9" stroke-linecap="round"'+(extra||'')+'/>';
  };
  const pct=goal>0?Math.min(1,val/goal):0, over=goal>0&&val>goal;
  return'<svg class="dring" viewBox="0 0 150 150" role="img" aria-label="'+
    esc(tr('Спожито'))+' '+val+' / '+goal+'">'+
    arc(SWEEP,'var(--ctl)')+
    arc(SWEEP*pct,over?'var(--bad)':'var(--hi)')+'</svg>';
}
function dashDay(t,g){
  g={kcal:fnum(g.kcal),p:fnum(g.p),c:fnum(g.c),f:fnum(g.f)};
  const left=Math.max(0,g.kcal-t.kcal);
  let h='<div class="dashttl">День</div>'+
    '<div class="ringwrap">'+
      '<div class="rside"><b class="num">'+(g.kcal>0?left:'—')+'</b><span>Лишилось</span></div>'+
      '<div class="rmid">'+dashRing(t.kcal,g.kcal)+
        '<div class="rin"><b class="num">'+t.kcal+'</b><span>Спожито</span></div></div>'+
      '<div class="rside"><b class="num">'+(g.kcal>0?g.kcal:'—')+'</b><span>Ціль</span></div>'+
    '</div>';
  /* Three macros as named columns, the reference's layout: the name over the
     bar and the pair of figures under it, so the row can be read across. */
  h+='<div class="m3">';
  [['Білок','p',g.p,'var(--signal)'],['Жири','f',g.f,'var(--warn)'],['Вуглеводи','c',g.c,'var(--cool)']]
    .forEach(function(r){
      const pct=r[2]>0?Math.min(100,t[r[1]]/r[2]*100):0;
      h+='<div><span class="tiny dim">'+r[0]+'</span>'+
        '<span class="mtrack" style="margin:5px 0"><span class="mfill" style="width:'+pct+'%;background:'+r[3]+'"></span></span>'+
        '<span class="tiny num">'+t[r[1]]+' / '+(r[2]>0?r[2]:'—')+' г</span></div>';
    });
  h+='</div>';
  if(!(g.kcal>0))h+='<p class="tiny muted" style="margin:12px 0 0">Цілі ще немає: рушій рахує витрати з їжі та руху ваги. Записуй їжу — це і є ті дані.</p>';
  return h;
}
function dashEnergy(){
  const b=(typeof energyBalance==='function')?energyBalance(30):null;
  let h='<div class="dashttl">Енергобаланс</div>';
  if(!b)
    return h+'<p class="tiny muted" style="margin:10px 0 0">Витрати ще не виміряні. Для цього треба щонайменше два тижні записаної їжі й зважувань — модель рахує витрати з них, а не з формули.</p>'+
      '<div class="eqrow" style="margin-top:14px"><div><b class="num">—</b><span>Їжа</span></div>'+
      '<span class="eq">−</span><div><b class="num">—</b><span>Витрати</span></div>'+
      '<span class="eq">=</span><div><b class="num">—</b><span>Різниця</span></div></div>';
  const s=b.diff>0?'+':'';
  h+='<div class="tiny dim" style="margin-top:4px">За 30 днів, на день</div>'+
    '<div class="eqrow" style="margin-top:14px">'+
      '<div><b class="num">'+fnum(b.intake)+'</b><span>Їжа</span></div>'+
      '<span class="eq">−</span>'+
      '<div><b class="num">'+fnum(b.tdee)+'</b><span>Витрати</span></div>'+
      '<span class="eq">=</span>'+
      '<div><b class="num" style="color:'+(b.diff<0?'var(--hi)':'var(--warn)')+'">'+s+fnum(b.diff)+'</b><span>Різниця</span></div>'+
    '</div>';
  return h;
}

/* The one-letter macro marks, chosen by language rather than translated. A
   single Cyrillic letter is exactly the kind of dictionary key that matches
   inside a longer word — the same reason the weekday names come from the
   browser instead of a two-letter table. */
function macroL(k){
  const uk={kcal:'ккал',p:'Б',f:'Ж',c:'В'}, en={kcal:'kcal',p:'P',f:'F',c:'C'};
  return (LANGUAGE()==='en'?en:uk)[k]||k;
}

/* ---------- weekly grid, consumed or remaining ---------- */
function dashWeek(){
  const ws=weekStart(today()), g0=ST.food.goals, g={kcal:fnum(g0.kcal),p:fnum(g0.p),c:fnum(g0.c),f:fnum(g0.f)};
  const days=[];for(let i=0;i<7;i++){const d=addDays(ws,i);days.push({d,t:dayTotals(d)})}
  const rows=[['kcal',g.kcal,'var(--hi)'],['p',g.p,'var(--signal)'],['f',g.f,'var(--warn)'],['c',g.c,'var(--cool)']];

  /* Four rows of columns with nothing naming them: the `lab` table above was
     written and then never used, so the only words on the block were "0" and
     "з 0" and it could not be read at all. Each row says what it is, and the
     week has its days along the top. */
  const GRID='display:grid;grid-template-columns:34px repeat(7,1fr) 58px;gap:4px;align-items:end';
  let h='<div class="dashttl">Тиждень по БЖВ</div>';
  /* The weekday names come from the date, not from a list of Ukrainian
     abbreviations: a two-letter dictionary key is exactly the kind that
     matches inside a longer word, and the browser already knows these. */
  h+='<div style="'+GRID+';margin-bottom:6px"><span></span>'+
     days.map(x=>'<span class="tiny '+(x.d===today()?'':'dim')+'" style="text-align:center">'+
       esc(new Date(x.d+'T00:00:00').toLocaleDateString(LOC(),{weekday:'short'}).replace(/\.$/,''))+'</span>').join('')+
     '<span></span></div>';
  rows.forEach(([k,goal,col])=>{
    h+='<div style="'+GRID+';margin-bottom:10px">'+
       '<span class="tiny dim" style="padding-bottom:2px">'+macroL(k)+'</span>';
    days.forEach(x=>{
      const val=k==='kcal'?x.t.kcal:x.t[k];
      const shown=WGMODE==='consumed'?val:Math.max(0,goal-val);
      const pct=goal?Math.min(100,shown/goal*100):0;
      const isToday=x.d===today();
      /* This was var(--bg-3), which is not a token the app defines, so the
         empty part of every column was invisible and the block looked like
         a row of outlines. */
      /* The empty part of a column has to be visible against the card it sits
         on; --tile-2 is four points away from --tile and disappeared. */
      h+='<div style="height:38px;border-radius:4px;background:color-mix(in srgb,var(--fg) 8%,transparent);position:relative;overflow:hidden;'+
        (isToday?'outline:1px solid var(--fg-3);outline-offset:1px':'')+'">'+
        '<div style="position:absolute;left:0;right:0;bottom:0;height:'+pct+'%;background:'+(val?col:'var(--line)')+'"></div></div>';
    });
    const tot=k==='kcal'?dayTotals(today()).kcal:dayTotals(today())[k];
    h+='<div style="text-align:right"><b class="num sm">'+(WGMODE==='consumed'?tot:Math.max(0,goal-tot))+'</b>'+
       '<div class="tiny dim num">з '+goal+'</div></div></div>';
  });
  h+='<div class="row" style="justify-content:center;margin-top:4px">'+
     '<button class="pill '+(WGMODE==='consumed'?'acc':'')+'" onclick="WGMODE=\'consumed\';render()">Спожито</button>'+
     '<button class="pill '+(WGMODE==='left'?'acc':'')+'" onclick="WGMODE=\'left\';render()">Лишилось</button></div>';
  return h;
}

/* ---------- insight cards ---------- */
function insightCard(title,sub,body,value,unit){
  /* No figure rather than a dash where the figure goes. A 21px em dash under
     "Даних замало" looked like a number that had failed to render; the body
     has already said there is nothing to show. */
  const has=value!=null&&value!==''&&value!=='—';
  return'<div class="card"><b class="sm">'+title+'</b><div class="tiny dim">'+sub+'</div>'+
    '<div style="margin:10px 0 '+(has?'8px':'0')+'">'+body+'</div>'+
    (has?'<div class="row" style="gap:5px;align-items:baseline"><b class="num" style="font-family:var(--font-display);font-size:22px">'+value+'</b>'+
    '<span class="tiny dim">'+unit+'</span></div>':'')+'</div>';
}
function spark(vals,col){
  if(vals.length<2)return'<div class="tiny dim">Даних замало</div>';
  const mx=Math.max.apply(null,vals), mn=Math.min.apply(null,vals), r=(mx-mn)||1;
  const W=120,H=30;
  const pts=vals.map((v,i)=>(i*(W/(vals.length-1))).toFixed(1)+','+(H-((v-mn)/r)*H).toFixed(1)).join(' ');
  return'<svg viewBox="0 0 '+W+' '+H+'" class="chart" style="height:30px" aria-hidden="true">'+
    '<polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-width="1.6" stroke-linejoin="round"/></svg>';
}
function insights(ck){
  const e=ck?ck.measured:expenditure(14), s=trendSeries(28), eb=e?{diff:Math.round(e.intake-e.tdee)}:null;
  const tw=s.filter(x=>x.trend!=null).slice(-14).map(x=>x.trend);
  let h='<div class="sectitle">Аналітика</div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">';

  /* The measured figure with the width of its own doubt beside it; with no
     measurement, what exactly is missing instead of a number. */
  const se=ck&&ck.noise?fnum(ck.noise.tdeeSe):0;
  h+=e ? insightCard('Витрати','за 14 днів'+(se?' · ±'+se+' ккал':''),
        spark(measureNeeds(14).fed.slice().reverse(),'var(--hi)'),fnum(e.tdee),'ккал/день')
      : insightCard('Витрати','за 14 днів','<div class="tiny dim">'+(measureNeedsText().map(esc).join(' ')||'Потрібно 7+ днів записаної їжі та зважувань.')+'</div>','—','');

  h+=tw.length>1 ? insightCard('Тренд ваги','за 14 днів',spark(tw,'var(--signal)'),fnum(tw[tw.length-1],2),'кг')
      : insightCard('Тренд ваги','за 14 днів','<div class="tiny dim">Потрібно більше зважувань.</div>','—','');

  h+=eb ? insightCard('Енергобаланс','за 14 днів',
        '<div class="mtrack"><div class="mfill" style="width:'+Math.min(100,Math.abs(eb.diff)/600*100)+'%;background:'+(eb.diff>0?'var(--warn)':'var(--cool)')+'"></div></div>',
        sgn(eb.diff),(eb.diff>0?'ккал профіцит':'ккал дефіцит'))
      : insightCard('Енергобаланс','за 14 днів','<div class="tiny dim">Даних замало</div>','—','');

  h+=goalProgressCard(ck);
  return h+'</div>';
}
/* The realised rate against the band of the chosen preset: where it sits
   between the edges, and the verdict in the colour the coach would use. */
function goalProgressCard(ck){
  const pc=ck&&ck.pace;
  if(!pc)return insightCard('Прогрес до цілі','темп проти плану','<div class="tiny dim">Даних замало</div>','—','');
  /* The track runs from slower to faster, whichever way the phase goes: on a
     cut the slow edge of the band is the one nearer zero. */
  const span=(pc.hi-pc.lo)||0.01, cut=pc.kind==='cut';
  const pos=clamp((cut?pc.hi-pc.got:pc.got-pc.lo)/span,-0.5,1.5), left=clamp((pos+0.5)/2*100,0,100);
  const good=pc.status==='on'||pc.status==='edge', col=pc.status==='early'?'var(--cool)':(good?'var(--ok)':'var(--warn)');
  return insightCard('Прогрес до цілі','темп проти плану',
    '<div class="mtrack" style="position:relative;overflow:visible">'+
      '<div style="position:absolute;left:25%;width:50%;top:0;bottom:0;border-radius:999px;background:var(--accent-dim)"></div>'+
      '<div style="position:absolute;left:calc('+left.toFixed(1)+'% - 4px);top:-2px;width:8px;height:12px;border-radius:4px;background:'+col+'"></div></div>'+
    '<div class="tiny dim num" style="margin-top:7px">'+(cut?sgn(pc.hi,2)+'…'+sgn(pc.lo,2):sgn(pc.lo,2)+'…'+sgn(pc.hi,2))+' — ціль</div>',
    sgn(pc.got,2),'кг/тиждень');
}

/* ---------- habits ---------- */
function habitGrid(days){
  /* A missed day was --tile-2 on --tile: two greys four points apart, so the
     grid was invisible and the hits floated with nothing to count against.
     Same treatment, and the same rounded square, as the activity map. */
  return'<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px">'+
    days.map(x=>'<div title="'+x.date+'" style="aspect-ratio:1;border-radius:3px;background:'+
      (x.hit?'var(--fg)':'color-mix(in srgb,var(--fg) 11%,transparent)')+'"></div>').join('')+'</div>';
}
function habits(){
  const w=habit(30,loggedWeight), f=habit(30,loggedFood);
  const wk=d=>d.slice(-7).filter(x=>x.hit).length;
  return'<div class="sectitle">Звички</div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
    '<div class="card"><b class="sm">Зважування</b><div class="tiny dim">за 30 днів</div>'+
    '<div style="margin:10px 0 8px">'+habitGrid(w)+'</div>'+
    '<b class="num sm">'+wk(w)+'/7</b> <span class="tiny dim">цього тижня</span></div>'+
    '<div class="card"><b class="sm">Записи їжі</b><div class="tiny dim">за 30 днів</div>'+
    '<div style="margin:10px 0 8px">'+habitGrid(f)+'</div>'+
    '<b class="num sm">'+wk(f)+'/7</b> <span class="tiny dim">цього тижня</span></div></div>';
}

/* ---------- quick add: numbers without a product ---------- */
function quickAddSheet(){
  sheet('<h3>Калорії вручну</h3><p class="muted sm">Без пошуку продукту: просто цифри — з етикетки, з меню кафе чи на око.</p>'+
    '<label class="field" style="margin-top:12px"><span>Назва</span><input type="text" id="qa_n" placeholder="Назва"></label>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Ккал</span><input type="number" id="qa_k" inputmode="numeric"></label>'+
    '<label class="field grow"><span>Білок</span><input type="number" id="qa_p" inputmode="numeric"></label></div>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Вуглеводи</span><input type="number" id="qa_c" inputmode="numeric"></label>'+
    '<label class="field grow"><span>Жири</span><input type="number" id="qa_f" inputmode="numeric"></label></div>'+
    '<label class="field" style="margin-top:10px"><span>Прийом</span><select id="qa_m">'+
    ['Сніданок','Обід','Вечеря','Перекус'].map(m=>'<option>'+m+'</option>').join('')+'</select></label>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveQuickAdd()">Додати</button>');
}
function saveQuickAdd(){
  const k=+$('#qa_k').value||0;
  if(!k){toast('Вкажи калорії');return}
  addFood({date:FDAY||today(),t:pickTime(),name:($('#qa_n').value||'Швидкий запис').trim(),g:100,
    per:{kcal:k,p:+$('#qa_p').value||0,c:+$('#qa_c').value||0,f:+$('#qa_f').value||0},
    meal:$('#qa_m').value});
  closeSheet();render();
}

/* ============================================================
   SCREEN: food
   ============================================================ */
let FDAY=null;
function shiftDay(n){FDAY=addDays(FDAY||today(),n);if(FDAY>today())FDAY=today();render()}
/* The id rides in an inline handler, where escaping HTML is not enough: it is
   cut down to the characters an id is made of, on both sides of the compare. */
const safeId=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_-]/g,'');
function rmFood(id){ST.food.log=ST.food.log.filter(f=>safeId(f.id)!==id);save();render()}
function goalsSheet(){
  const g=ST.food.goals;
  sheet('<h3>Цілі вручну</h3>'+
    '<p class="muted sm">Зазвичай не потрібно: програма сама рахує цілі й щотижня їх уточнює. Числа звідси замінять середні цілі програми до наступного чек-іну — далі модель знову запропонує свої.</p>'+
    '<div class="row" style="margin-top:12px"><label class="field grow"><span>Калорії</span><input type="number" id="g_k" value="'+fnum(g.kcal)+'"></label>'+
    '<label class="field grow"><span>Білок, г</span><input type="number" id="g_p" value="'+fnum(g.p)+'"></label></div>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Вуглеводи, г</span><input type="number" id="g_c" value="'+fnum(g.c)+'"></label>'+
    '<label class="field grow"><span>Жири, г</span><input type="number" id="g_f" value="'+fnum(g.f)+'"></label></div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveGoals()">Зберегти</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="checkInSheet()">Порахувати з моделі</button>');
}
function saveGoals(){
  setManualTargets({kcal:$('#g_k').value,p:$('#g_p').value,c:$('#g_c').value,f:$('#g_f').value});
  closeSheet();render();
}

/* ---------- add food ---------- */
function addFoodSheet(){
  /* Search first — it is what this sheet is used for nine times in ten —
     then the three other ways in as real tiles with icons, then what was
     eaten recently, each row with its own add button. */
  sheet('<h3>Додати їжу</h3>'+
    '<div class="searchrow"><label class="searchbox">'+icon('search',18)+
    '<input type="text" id="fq" placeholder="Пошук у базі Open Food Facts" aria-label="Пошук у базі Open Food Facts" onkeydown="if(event.key===\'Enter\')searchFood()"></label>'+
    '<button class="btn primary" onclick="searchFood()">Шукати</button></div>'+
    '<div class="acts3">'+
      '<button onclick="scanSheet()">'+icon('scan',24)+'<span>Сканувати штрихкод</span></button>'+
      '<button onclick="codeSheet()">'+icon('edit',24)+'<span>Ввести код</span></button>'+
      '<button onclick="newFoodSheet()">'+icon('plus',24)+'<span>Свій продукт</span></button></div>'+
    '<div id="fres" style="margin-top:8px">'+recentList()+'</div>');
}
function recentList(){
  const r=ST.food.recent.concat(ST.food.custom);
  if(!r.length)return'<p class="muted sm">Нещодавніх продуктів ще немає.</p>';
  return'<div class="sublabel">Нещодавні та свої</div><div class="menu">'+r.slice(0,20).map((x,i)=>
    '<button class="foodrow" onclick="portionSheet('+i+')"><span class="grow"><span class="nm">'+usr(x.name)+'</span>'+
    '<span class="tiny dim num" style="display:block">'+fnum(x.per.kcal)+' ккал / 100 г</span></span>'+
    '<span class="addic">'+icon('plus',18)+'</span></button>').join('')+'</div>';
}
function portionSheet(i){
  const r=ST.food.recent.concat(ST.food.custom)[i];openPortion(r);
}
let PF=null;
function openPortion(f){
  PF=f;
  sheet('<h3>'+usr(f.name)+'</h3><p class="tiny muted num">На 100 г: '+fnum(f.per.kcal)+' ккал · Б '+fnum(f.per.p,1)+' · В '+fnum(f.per.c,1)+' · Ж '+fnum(f.per.f,1)+'</p>'+
    '<div class="row" style="margin-top:12px"><label class="field grow"><span>Грамів</span><input type="number" id="pf_g" value="100" oninput="pfCalc()"></label>'+
    '<label class="field grow"><span>Прийом</span><select id="pf_m">'+
    ['Сніданок','Обід','Вечеря','Перекус'].map(m=>'<option>'+m+'</option>').join('')+'</select></label></div>'+
    '<div class="card" style="margin-top:10px"><div class="readout"><b class="num" id="pf_k">'+fnum(f.per.kcal)+'</b><span>ккал</span></div>'+
    '<div class="tiny muted num" id="pf_m2">Б '+fnum(f.per.p,1)+' · В '+fnum(f.per.c,1)+' · Ж '+fnum(f.per.f,1)+'</div></div>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="savePortion()">Додати</button>');
}
function pfCalc(){
  const g=+$('#pf_g').value||0,k=g/100;
  $('#pf_k').textContent=Math.round(PF.per.kcal*k);
  $('#pf_m2').textContent=tr('Б '+(PF.per.p*k).toFixed(1)+' · В '+(PF.per.c*k).toFixed(1)+' · Ж '+(PF.per.f*k).toFixed(1));
}
function savePortion(){
  const g=+$('#pf_g').value||0; if(!g){toast('Вкажи грами');return}
  addFood({date:FDAY||today(),t:pickTime(),name:PF.name,g,per:PF.per,meal:$('#pf_m').value,code:PF.code});
  closeSheet();render();
}
function newFoodSheet(){
  sheet('<h3>Свій продукт</h3><p class="tiny muted">Значення на 100 г.</p>'+
    '<label class="field" style="margin-top:10px"><span>Назва</span><input type="text" id="nf_n"></label>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Ккал</span><input type="number" id="nf_k"></label>'+
    '<label class="field grow"><span>Білок</span><input type="number" id="nf_p"></label></div>'+
    '<div class="row" style="margin-top:10px"><label class="field grow"><span>Вуглеводи</span><input type="number" id="nf_c"></label>'+
    '<label class="field grow"><span>Жири</span><input type="number" id="nf_f"></label></div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="saveNewFood()">Зберегти продукт</button>');
}
function saveNewFood(){
  const n=$('#nf_n').value.trim(); if(!n){toast('Введи назву');return}
  const f={name:n,per:{kcal:+$('#nf_k').value||0,p:+$('#nf_p').value||0,c:+$('#nf_c').value||0,f:+$('#nf_f').value||0}};
  ST.food.custom.unshift(f);save();openPortion(f);
}
function codeSheet(){
  sheet('<h3>Штрихкод</h3><label class="field"><span>Введи цифри з упаковки</span>'+
    '<input type="number" id="bc" inputmode="numeric" placeholder="13 цифр зі штрихкоду"></label>'+
    '<button class="btn block primary" style="margin-top:12px" onclick="lookupCode($(\'#bc\').value)">Знайти</button>');
}
/* Open Food Facts — відкрита база. Працює на https (GitHub Pages), не у файлі з диска. */
function lookupCode(code){
  code=String(code||'').trim(); if(!code){toast('Введи код');return}
  sheet('<h3>Шукаю…</h3><p class="muted sm">Код '+esc(code)+'</p>');
  fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(code)+'?fields=product_name,brands,nutriments')
    .then(r=>r.json()).then(j=>{
      if(!j||j.status===0||!j.product){sheet('<h3>Не знайдено</h3><p class="muted sm">Такого коду немає в базі. Додай продукт вручну.</p>'+
        '<button class="btn block primary" style="margin-top:12px" onclick="newFoodSheet()">Свій продукт</button>');return}
      const p=j.product,n=p.nutriments||{};
      openPortion({name:[p.brands,p.product_name].filter(Boolean).join(' · ')||('Код '+code),code,
        per:{kcal:Math.round(n['energy-kcal_100g']||(n.energy_100g?n.energy_100g/4.184:0)),
             p:+(n.proteins_100g||0),c:+(n.carbohydrates_100g||0),f:+(n.fat_100g||0)}});
    }).catch(()=>sheet('<h3>Немає звʼязку з базою</h3><p class="muted sm">Open Food Facts недоступна. Перевір інтернет, або додай продукт вручну.</p>'+
      '<button class="btn block primary" style="margin-top:12px" onclick="newFoodSheet()">Свій продукт</button>'));
}
function searchFood(){
  const q=$('#fq').value.trim(); if(!q)return;
  $('#fres').innerHTML=tr('<p class="muted sm">Шукаю…</p>');
  fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)+
    '&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,brands,nutriments')
    .then(r=>r.json()).then(j=>{
      const ps=(j.products||[]).filter(p=>p.product_name&&(p.nutriments||{})['energy-kcal_100g']);
      if(!ps.length){$('#fres').innerHTML=tr('<p class="muted sm">Нічого не знайшлось. Спробуй іншу назву або додай свій продукт.</p>');return}
      window.__sr=ps.map(p=>({name:[p.brands,p.product_name].filter(Boolean).join(' · '),code:p.code,
        per:{kcal:Math.round(p.nutriments['energy-kcal_100g']),p:+(p.nutriments.proteins_100g||0),
             c:+(p.nutriments.carbohydrates_100g||0),f:+(p.nutriments.fat_100g||0)}}));
      $('#fres').innerHTML=tr('<div class="sublabel">Знайдено</div><div class="menu">'+window.__sr.map((x,i)=>'<button class="foodrow" onclick="openPortion(window.__sr['+i+'])">'+
        '<span class="grow"><span class="nm">'+esc(x.name)+'</span><span class="tiny dim num" style="display:block">'+fnum(x.per.kcal)+' ккал / 100 г · Б '+fnum(x.per.p,1)+'</span></span>'+
        '<span class="addic">'+icon('plus',18)+'</span></button>').join('')+'</div>');
    }).catch(()=>{$('#fres').innerHTML=tr('<p class="muted sm">Немає звʼязку з базою Open Food Facts.</p>')});
}
/* ---------- barcode camera scan ---------- */
/* What is actually on food. EAN-13 is the European grocery barcode, EAN-8
   the short one on small packets, UPC the American pair, ITF-14 the one
   printed on a multipack or a case. One list, so the still-photo path and
   the live camera cannot read different things. */
const SCAN_FORMATS=['ean_13','ean_8','upc_a','upc_e','code_128','itf'];
function scanSheet(){
  sheet('<h3>Сканування</h3><video id="scanvideo" playsinline muted></video>'+
    '<p class="tiny muted" id="scanmsg" style="margin-top:8px">Наведи камеру на штрихкод.</p>'+
    /* A photo is the way out when the live camera will not focus: a tin in a
       dim shop, a curved can, a barcode behind cellophane. The phone's own
       camera app focuses better than a video stream in a web page, and a
       still picture can be decoded at full resolution with as many attempts
       as it takes instead of once every 400 ms. */
    '<label class="btn block" style="margin-top:10px">Сканувати з фото'+
    '<input type="file" accept="image/*" style="display:none" onchange="scanPhoto(this)"></label>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="stopScan();codeSheet()">Ввести код вручну</button>');
  startScan();
}
/* Decode a barcode out of a picture the lifter already has, or takes now. */
function scanPhoto(input){
  const f=input&&input.files&&input.files[0]; if(!f)return;
  const msg=t=>{const m=$('#scanmsg');if(m)m.textContent=tr(t)};
  msg('Читаю фото…');
  const url=URL.createObjectURL(f);
  const done=c=>{URL.revokeObjectURL(url);stopScan();lookupCode(c)};
  const fail=()=>{URL.revokeObjectURL(url);
    msg('Штрихкод на фото не знайдено. Спробуй зняти ближче, щоб смуги були різкі й уся ширина коду була у кадрі, або введи код вручну.')};
  const img=new Image();
  img.onload=()=>{
    if('BarcodeDetector' in window){
      new window.BarcodeDetector({formats:SCAN_FORMATS})
        .detect(img).then(r=>{(r&&r.length)?done(r[0].rawValue):fail()}).catch(fail);
      return;
    }
    loadZXing().then(Z=>{
      try{ new Z.BrowserMultiFormatReader(zxHints(Z)).decodeFromImageElement(img)
            .then(res=>done(res.getText())).catch(fail) }
      catch(e){fail()}
    }).catch(()=>{URL.revokeObjectURL(url);msg('Сканер не завантажився. Введи код вручну.')});
  };
  img.onerror=fail;
  img.src=url;
}
/* ZXing with TRY_HARDER on. Without it the reader takes one pass down the
   middle of the frame and gives up; with it, it rotates the image and scans
   more lines. That is the whole difference between a barcode held square to
   the lens and one on a tin lying on its side in a basket — which is how
   people actually hold things. It costs milliseconds per frame, and the
   frames are free; a scan that fails costs the person a trip to the manual
   entry sheet.

   A 1D barcode is not a QR code, though, and no hint changes that: the bars
   carry the data across their width, so a photograph taken at a steep angle
   compresses them past reading. Rotation in the plane is fine; perspective
   is not. */
function zxHints(Z){
  const h=new Map();
  try{
    h.set(Z.DecodeHintType.TRY_HARDER,true);
    h.set(Z.DecodeHintType.POSSIBLE_FORMATS,[
      Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,
      Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E,
      Z.BarcodeFormat.CODE_128,Z.BarcodeFormat.ITF]);
  }catch(e){}
  return h;
}
let SCAN=null;
/* The decoder, loaded once and kept.
   Safari has no BarcodeDetector, so on an iPhone — which is what this app is
   mostly used on — the fallback IS the scanner, not a fallback. It used to be
   fetched from a CDN at the moment of use, which is the wrong shape twice
   over: a PWA whose whole point is working in a gym with no signal should not
   need the network to read a barcode, and a failure to load left the camera
   running under a line that still said "point the camera at a barcode". The
   library is vendored (Apache 2.0, LICENSES.md) and loaded from here; the
   service worker caches it on first use, so it is on the phone from then on
   and is not part of the install for people who never scan. */
function loadZXing(){
  if(window.ZXing)return Promise.resolve(window.ZXing);
  if(!loadZXing._p)loadZXing._p=new Promise((ok,no)=>{
    const s=document.createElement('script');
    s.src='js/vendor/zxing-0.21.3.min.js';
    s.onload=()=>window.ZXing?ok(window.ZXing):no(new Error('no global'));
    s.onerror=()=>{loadZXing._p=null;no(new Error('load failed'))};
    document.head.appendChild(s);
  });
  return loadZXing._p;
}
function startScan(){
  const msg=t=>{const m=$('#scanmsg');if(m)m.textContent=tr(t)};
  const hit=c=>{stopScan();lookupCode(c)};
  navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}).then(stream=>{
    SCAN={stream};
    const v=$('#scanvideo'); if(!v){stopScan();return}
    v.setAttribute('playsinline','');v.muted=true;
    v.srcObject=stream; const p=v.play(); if(p&&p.catch)p.catch(()=>{});
    if('BarcodeDetector' in window){
      const det=new window.BarcodeDetector({formats:SCAN_FORMATS});
      SCAN.t=setInterval(()=>{det.detect(v).then(r=>{if(r&&r.length)hit(r[0].rawValue)}).catch(()=>{})},400);
      return;
    }
    msg('Готую сканер…');
    loadZXing().then(Z=>{
      if(!SCAN)return;                                   // closed while it loaded
      msg('Наведи камеру на штрихкод.');
      const rd=new Z.BrowserMultiFormatReader(zxHints(Z));
      SCAN.reader=rd;
      /* decodeFromStream, not decodeFromVideoElement: the stream is already
         ours, and handing the element over without it made the reader wait
         for a source it was never given — the camera ran and nothing was
         ever decoded, which is exactly what this looked like. */
      rd.decodeFromStream(stream,v,(res,err)=>{if(res)hit(res.getText())})
        .catch(()=>msg('Сканер не запустився. Введи код вручну.'));
    }).catch(()=>msg('Сканер не завантажився. Введи код вручну.'));
  }).catch(()=>msg('Камера недоступна. Відкрий сторінку через https і дозволь доступ, або введи код вручну.'));
}
function stopScan(){
  if(!SCAN)return;
  if(SCAN.t)clearInterval(SCAN.t);
  if(SCAN.reader&&SCAN.reader.reset)try{SCAN.reader.reset()}catch(e){}
  if(SCAN.stream)SCAN.stream.getTracks().forEach(t=>t.stop());
  SCAN=null;
}
