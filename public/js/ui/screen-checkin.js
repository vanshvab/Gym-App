/* OVERHUMAN — screen: weekly check-in
   Shows what the nutrition engine measured and proposes new targets.
*/

/* ---------- check-in ---------- */
function checkInSheet(){
  const t=proposeTargets();
  if(!t){
    sheet('<h3>Чек-ін</h3><p class="muted sm">Потрібно щонайменше 7 днів записаної їжі та зважувань '+
      'за останні 2 тижні. Без них витрати порахувати нема з чого — і цифри були б вигадані.</p>');
    return;
  }
  const g=ST.food.goals, d=(a,b)=>b-a;
  sheet('<h3>Чек-ін</h3>'+
    '<p class="muted sm">Витрати пораховані з твого харчування і руху ваги за 14 днів, не з формули.</p>'+
    '<div class="card" style="margin-top:14px"><div class="readout"><b class="num">'+t.tdee+'</b><span>ккал витрати</span></div>'+
    '<div class="tiny muted" style="margin-top:8px">Вага за трендом '+t.w+' кг · ціль '+(t.perWeek>0?'+':'')+t.perWeek+' кг/тиждень</div></div>'+
    '<div class="sectitle" style="margin-top:18px">Нові цілі</div><div class="card">'+
    [['Калорії',g.kcal,t.kcal,'ккал'],['Білок',g.p,t.p,'г'],['Вуглеводи',g.c,t.c,'г'],['Жири',g.f,t.f,'г']]
      .map(([l,o,n,u])=>'<div class="lrow"><span class="grow sm">'+l+'</span>'+
        '<span class="num tiny dim">'+o+'</span>'+
        '<span class="num sm" style="color:var(--accent);min-width:64px;text-align:right">'+n+' '+u+'</span>'+
        '<span class="tiny '+(d(o,n)>0?'':'dim')+'" style="min-width:42px;text-align:right">'+(d(o,n)>0?'+':'')+d(o,n)+'</span></div>').join('')+
    '</div>'+
    '<button class="btn block primary" style="margin-top:14px" onclick="applyTargets('+t.kcal+','+t.p+','+t.c+','+t.f+')">Прийняти цілі</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="skipCheckIn()">Лишити як є</button>');
}
function applyTargets(kcal,p,c,f){
  ST.food.goals={kcal,p,c,f};
  ST.food.lastCheckIn=today(); save(); closeSheet();
  toast('Цілі оновлено'); render();
}
function skipCheckIn(){ ST.food.lastCheckIn=today(); save(); closeSheet(); render() }

