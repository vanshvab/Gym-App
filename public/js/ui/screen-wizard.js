/* OVERHUMAN — складання програми, питання за питанням
   Все, що рушієві треба знати, перш ніж планувати, запитане так, як це
   робить референс: смужка прогресу, одне питання на екран, нічого зайвого
   поруч, а в кінці — тиждень і під ним пояснення, звідки взялося кожне
   число, а не сховане за ще одним дотиком.

   Кожне питання тут — те, відповідь на яке рушій справді використовує.
   Немає питання про рівень активності й немає питання про «швидкість
   обміну»: витрати застосунок МІРЯЄ з їжі та руху ваги, а питання, чию
   відповідь потім ніхто не читає, вчить людину, що її відповіді нічого не
   варті.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

let SW=null;
function wizStart(){
  const ph=curPhase(), lean=leanMass();
  SW={i:0,
    style:dietStyle(),
    kind:(ph&&ph.kind)||ST.profile.goal||'bulk',
    preset:(ph&&ph.preset)||'',
    weeks:(ph&&ph.weeks)||null,
    goalW:ST.profile.goalW||null,
    meals:mealsPerDay(),
    bf:lean?lean.pct:''};
  wizDraw();
}
function wizEnd(){SW=null;closeSheet();render()}

/* Кроки по черзі. `skip` прибирає крок, якого нема про що питати. */
function wizSteps(){
  return[
    {k:'style', q:'Хто задає цілі?',            body:wizStyle},
    {k:'kind',  q:'Що робимо з вагою?',         body:wizKind},
    {k:'preset',q:'Як швидко?',                 body:wizPreset},
    {k:'goal',  q:'До якої ваги і за скільки?', body:wizGoal, skip:function(){return SW.kind==='maintain'}},
    {k:'calc',  q:'Для розрахунку',             body:wizCalc},
    {k:'done',  q:'',                           body:wizDone}
  ].filter(function(s){return!s.skip||!s.skip()});
}
function wizGo(d){
  const st=wizSteps();
  if(d>0&&!wizReady(st[SW.i]))return;
  const i=clamp(SW.i+d,0,st.length-1);
  SW.i=i;
  if(st[i].k==='done')return wizApply();
  wizDraw();
}
/* Чи є відповідь на питання, що на екрані. Крок, який не пускає далі без
   відповіді, кращий за крок, що мовчки бере щось за замовчуванням. */
function wizReady(s){
  if(!s)return true;
  if(s.k==='style')return!!SW.style;
  if(s.k==='kind')return!!SW.kind;
  if(s.k==='preset')return!!SW.preset;
  return true;
}
function wizPick(k,v){
  /* A deficit waits for the date of birth (ui/screen-age.js); the wizard then goes on where it was. */
  if(k==='kind'&&ageCutAsk(v,function(){wizPick(k,v)}))return;
  if(k==='kind'&&dietKind(v)==='cut'&&cutMinor()){
    const why=teenCutWhy();if(why){toast(t(why==='height'?'food.tcHeight':why==='weight'?'food.tcWeight':'food.tcT'));return}
  }
  SW[k]=v;if(k==='kind')SW.preset='';wizDraw();setTimeout(function(){wizGo(1)},160)}

function wizDraw(){
  const st=wizSteps(), s=st[SW.i], pct=Math.round(SW.i/(st.length-1)*100);
  const next=st[SW.i+1];
  sheet('<div class="wizbar"><i style="width:'+pct+'%"></i></div>'+
    (s.q?'<h3 style="margin-top:16px">'+esc(s.q)+'</h3>':'')+
    s.body()+
    (s.k==='done'?'':
    '<div class="row" style="margin-top:20px">'+
      (SW.i>0?'<button class="btn grow" onclick="wizGo(-1)">Назад</button>':'')+
      '<button class="btn primary grow"'+(wizReady(s)?'':' disabled style="opacity:.45"')+
        ' onclick="wizGo(1)">'+(next&&next.k==='done'?'Скласти програму':'Далі')+'</button>'+
    '</div>'));
}
/* Одна картка вибору — форма, однакова на всіх кроках. */
function wizCard(k,v,title,sub,shut){
  const on=SW[k]===v;
  return'<button class="choice'+(shut?' shut':'')+'" role="radio" aria-checked="'+on+'"'+(shut?' disabled':'')+' onclick="wizPick(\''+k+'\',\''+esc(v)+'\')">'+
    (shut?'<span class="lock">'+icon('lock',22)+'</span>':'<span class="dot"></span>')+'<span class="grow"><b>'+esc(title)+'</b>'+
    (sub?'<span class="tiny dim" style="display:block;margin-top:3px">'+esc(sub)+'</span>':'')+
    '</span></button>';
}

function wizStyle(){
  return'<div class="stack" style="gap:8px">'+
    wizCard('style','auto','Рушій',
      'Міряє витрати з їжі та руху ваги й задає всі чотири числа сам. Якщо не знаєш, що обрати — це.')+
    wizCard('style','macros','Разом',
      'Білок і жири тримаєш ти, калорії рухає рушій, вуглеводи беруть різницю.')+
    wizCard('style','manual','Вручну',
      'Усі чотири числа твої. Рушій усе одно міряє й каже, що намірив, але цілей не чіпає.')+
    '</div>';
}
function wizKind(){
  const sub={bulk:'Їсти понад витрати, рости',cut:'Їсти менше за витрати, худнути',
             maintain:'Тримати вагу на місці'};
  return'<div class="stack" style="gap:8px">'+
    DIET_KINDS.map(function(k){return wizCard('kind',k,DIET_KIND_N[k],sub[k]||'')}).join('')+'</div>'+
    '<p class="tiny muted" style="margin:12px 0 0">Це міняє лише харчування. Програму тренувань фаза не чіпає.</p>';
}
function wizPreset(){
  const w=trendAt(trendSeries(30),today());
  return'<div class="stack" style="gap:8px">'+
    dietPresets(SW.kind).map(function(p){
      const kg=w?rateKg(SW.kind,p,w):'';
      const shut=SW.kind==='cut'&&cutMinor()&&p.id!=='slow';      // at 16–17 only the cautious pace (domain/age-policy.js)
      return wizCard('preset',p.id,p.n,ratePct(SW.kind,p)+(kg?' · '+kg:'')+(shut?' · '+t('food.tcFrom18'):''),shut);
    }).join('')+'</div>'+
    '<p class="tiny muted" style="margin:12px 0 0">Темп — частка ваги на тиждень. Кілограми поруч — та сама частка від сьогоднішньої ваги за трендом.</p>';
}
function wizGoal(){
  const w=trendAt(trendSeries(30),today());
  const pre=dietPreset(SW.kind,SW.preset), sign=dietSign(SW.kind);
  /* Скільки тижнів виходить із цільової ваги за обраним темпом — показано,
     але не нав'язано: поле тижнів лишається твоїм. */
  let hint='';
  if(w&&SW.goalW>0&&sign){
    const per=Math.abs(sign*pre.pct/100*w), need=Math.abs(SW.goalW-w);
    const wk=per>0?Math.ceil(need/per):0;
    const right=(SW.goalW>w)===(sign>0);
    hint=!right?'Ця вага в інший бік від обраної фази.'
      :(wk>0?'За обраним темпом це приблизно '+wk+' тиж.':'');
  }
  return'<div class="row">'+
    '<label class="field grow"><span>Цільова вага, кг</span>'+
      '<input type="text" inputmode="decimal" autocomplete="off" step="0.1"  value="'+esc(SW.goalW||'')+
      '" placeholder="'+(w?fmtNum(fnum(w,1)):'—')+'" oninput="SW.goalW=decNum(this.value)||null"></label>'+
    '<label class="field grow"><span>Тижнів</span>'+
      '<input type="number" inputmode="numeric" min="1" max="'+(SW.kind==='cut'?cutLongest(SW.preset):104)+'" value="'+esc(SW.weeks||'')+
      '" placeholder="8" oninput="SW.weeks=+this.value||null"></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+esc(PHASE_LEN[SW.kind]||'')+'</p>'+
    (hint?'<p class="tiny dim" style="margin:8px 0 0">'+esc(hint)+'</p>':'')+
    '<p class="tiny dim" style="margin:8px 0 0">Обидва поля можна лишити порожніми.</p>';
}
function wizCalc(){
  return'<div class="row">'+
    '<label class="field grow"><span>Відсоток жиру, %</span>'+
      '<input type="text" inputmode="decimal" autocomplete="off" step="0.5" min="3" max="60"  value="'+esc(SW.bf)+
      '" placeholder="—" oninput="SW.bf=this.value"></label>'+
    '<label class="field grow"><span>Прийомів їжі</span>'+
      '<select onchange="SW.meals=+this.value">'+
      [3,4,5,6].map(function(n){return'<option'+(+SW.meals===n?' selected':'')+'>'+n+'</option>'}).join('')+
      '</select></label></div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+esc(t('food.phBfNote'))+'</p>';
}
/* Пауза перед результатом. Це не театр: startPhase, setBodyFat і retarget
   виконуються саме тут, а кадр дає шторці перемалюватись до того, як
   почнеться арифметика. */
function wizApply(){
  sheet('<div class="wizbar"><i style="width:100%"></i></div>'+
    '<div style="padding:60px 0">'+uiWait('Вирівнюю план під ціль…')+'</div>');
  setTimeout(function(){
    setDietStyle(SW.style);
    if(SW.bf!==''&&SW.bf!=null){
      const bf=decNum(SW.bf);
      if(bf>=3&&bf<=60){const lean=leanMass();if(!lean||lean.pct!==bf)setBodyFat(bf)}
    }
    ST.settings.meals=clamp(Math.round(+SW.meals)||4,2,8);
    ST.profile.goalW=SW.goalW>0?SW.goalW:null;
    ST.profile.goal=SW.kind;
    const r=startPhase({kind:SW.kind,preset:SW.preset,
      weeks:SW.weeks>0?Math.min(SW.weeks,104):null,
      start:curPhase().kind===dietKind(SW.kind)&&curPhase().start?undefined:today()});      // the same phase goes on from its own first day
    /* too soon after the last cut: planned for its first free day (domain/nutrition.js cutWait) */
    if(r.planned)toast(t('food.phPlanned',{kind:tr(DIET_KIND_N.cut),date:fmtDate(r.planned,{day:'numeric',month:'long'})}),{kind:'info'});
    save();
    SW.i=wizSteps().length-1;
    wizDraw();
  },700);
}
function wizDone(){
  const g=foodState().goals;
  return'<h3 style="margin-top:16px">Готово</h3>'+
    (g.kcal>0
      ? '<p class="muted sm" style="margin:0 0 4px">Ось тиждень і звідки взялося кожне число.</p>'+
        stratProgram()+stratDesign()
      : '<p class="muted sm" style="margin:0">'+esc(t('food.wizSaved')+' '+measureRuleText()+' '+t('food.stratLogIt'))+'</p>')+
    '<button class="btn block primary" style="margin-top:16px" onclick="wizEnd()">Готово</button>';
}
