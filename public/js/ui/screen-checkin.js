/* OVERHUMAN — screen: weekly check-in
   Shows what the nutrition engine measured, what it concluded and why, and
   the targets it proposes. Nothing is applied until the lifter says so.
*/

/* ---------- check-in ---------- */
let CK=null, CKWHY=false;
function checkInSheet(){ CK=checkIn(); CKWHY=false; checkInDraw() }
function checkInWhy(){ CKWHY=!CKWHY; checkInDraw() }

/* Where the miss in the rate came from, in kcal a day. The rows add up: each
   is what it put into the balance, so expenditure below the plan is a plus. */
function checkInSplit(c){
  const a=c.att, w=c.cor.why;
  if(!a||w==='first'||w==='stale'||w==='settling')return'';
  const row=(l,v,note)=>'<div class="lrow" style="padding:8px 0"><div class="grow tiny">'+l+
    (note?'<div class="dim">'+note+'</div>':'')+'</div><b class="num tiny">'+v+'</b></div>';
  return'<div><div class="tiny dim">Звідки відхилення темпу, ккал на день</div>'+
    row('Темп проти цілі',sgn(a.rate))+
    row('Їжа проти цілі',sgn(a.intake),'цілі за це не зсуваються')+
    row(a.exp<0?'Витрати нижчі за план':(a.exp>0?'Витрати вищі за план':'Витрати як у плані'),sgn(-a.exp),'сюди ж потрапляє їжа, якої немає в щоденнику')+
    (Math.abs(a.rest)>=20?row('Решта',sgn(a.rest),'ціль була іншою, ніж план плюс темп'):'')+'</div>';
}
/* The arithmetic and the reason behind each target. */
function checkInReasons(c){
  const y=c.macros.why, rows=[['Калорії',y.kcal],['Білок',y.p],['Білок на прийом їжі',y.meal],['Жири',y.f],['Вуглеводи',y.c],['Клітковина',y.fib]];
  return'<div class="card stack" style="margin-top:10px">'+rows.filter(r=>r[1]).map(r=>
    '<div><b class="sm">'+r[0]+'</b><div class="num tiny" style="margin-top:3px">'+esc(r[1].calc)+'</div>'+
    r[1].text.map(t=>'<div class="tiny muted" style="margin-top:4px">'+esc(t)+'</div>').join('')+
    '<div class="tiny dim" style="margin-top:4px">'+r[1].src.map(k=>esc(DIET_SRC[k]||'')).join(' · ')+'</div></div>').join('')+'</div>';
}
function checkInDraw(){
  const c=CK;
  if(!c){
    const miss=measureNeedsText();
    sheet('<h3>Чек-ін</h3><p class="muted sm">Витрати тут вимірюються, а не рахуються з формули, тому без даних числа не буде. Вигадане число гірше за його відсутність.</p>'+
      (miss.length?'<div class="card stack" style="margin-top:14px">'+coachLines(miss.map(p=>({k:'warn',p})))+'</div>':''));
    return;
  }
  const g=ST.food.goals, e=c.measured, se=c.noise?fnum(c.noise.tdeeSe):0, d=(a,b)=>fnum(b)-fnum(a);
  let h='<h3>Чек-ін</h3>'+
    '<p class="muted sm">'+esc(t('food.ciFrom',{n:e.days}))+'</p>'+   // the window measured over, not a fixed 14 (audit N3)
    '<div class="card" style="margin-top:14px"><div class="readout"><b class="num">'+fmtNum(fnum(e.tdee))+'</b><span>± '+se+' ккал витрати</span></div>'+
    '<div class="tiny muted num" style="margin-top:8px">Їжа '+fmtNum(fnum(e.intake))+' ккал · вага за трендом '+fmtNum(fnum(c.w,1))+' кг · рух ваги '+sgn(e.dKg,2)+' кг</div>'+
    '<div class="tiny muted num" style="margin-top:3px">У плані — '+fmtNum(fnum(c.tdee))+' ккал'+
      (c.noise&&c.noise.assumed?' · зважувань ще замало, щоб виміряти їхній розкид: узято верхню межу норми':'')+'</div></div>';

  const lines=[c.note].concat(c.paceLine?[c.paceLine]:[]).concat(c.flags.filter(x=>x!==c.note));
  h+='<div class="card stack" style="margin-top:10px">'+coachLines(lines)+checkInSplit(c)+'</div>';

  /* On a cut with the weight standing: why, the bands, two weeks of each choice, and three ways on (Ivan, 21 Dec). */
  const rc=typeof rcCheckBlock==='function'?rcCheckBlock(c):'';
  h+=rc;
  h+='<div class="sectitle">Нові цілі</div><div class="card">'+
    [['Калорії',g.kcal,c.kcal,'ккал'],['Білок',g.p,c.p,'г'],['Вуглеводи',g.c,c.c,'г'],['Жири',g.f,c.f,'г']]
      .map(([l,o,n,u])=>'<div class="lrow"><span class="grow sm">'+l+'</span>'+
        '<span class="num tiny dim">'+fmtNum(fnum(o))+'</span>'+
        '<span class="num sm" style="color:var(--hi);min-width:64px;text-align:right">'+fmtNum(fnum(n))+' '+u+'</span>'+
        '<span class="num tiny '+(d(o,n)>0?'':'dim')+'" style="min-width:42px;text-align:right">'+sgn(d(o,n))+'</span></div>').join('')+
    '<div class="lrow"><span class="grow sm">Клітковина</span>'+
      '<span class="num sm" style="color:var(--hi);min-width:64px;text-align:right">'+fmtNum(fnum(c.fib))+' г</span>'+
      '<span class="tiny dim" style="min-width:42px;text-align:right">мін.</span></div>'+
    '</div>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="checkInWhy()">'+(CKWHY?'Сховати розрахунок':'Звідки ці числа')+'</button>'+
    (CKWHY?checkInReasons(c):'')+
    (rc?'':'<button class="btn block primary" style="margin-top:14px" onclick="checkInAccept()">Прийняти цілі</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="skipCheckIn()">Лишити як є</button>');   // the three choices above take their place
  sheet(h);
}
function checkInAccept(){
  if(!CK)return;
  const wrote=checkInWrites(CK);
  acceptCheckIn(CK); CK=null; closeSheet();
  toast(t(wrote?'food.ciUpdated':'food.ciKeptMine')); render();
}
function skipCheckIn(){ declineCheckIn(CK); CK=null; closeSheet(); render() }
