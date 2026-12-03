/* OVERHUMAN — коли їсти: що запитати і що запропонувати

   Запитується лише те, на що людина відповість не думаючи: чи снідає, о
   котрій перший прийом, о котрій останній, коли тренується. Усе між ними
   рахує рушій — бо в кожного свій графік, і «правильної години» не існує.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

function mealSheet(){
  const st=mwState(), n=mealsPerDay();
  const plan=mwMeals(st,n), adv=mealAdvice({meals:n});
  const t=function(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
  sheet('<h3>Коли їсти</h3>'+
    '<p class="tiny muted" style="margin:-10px 0 14px">Вкажи свої години — решту розставить рушій. Анаболічного вікна не існує; значення має рівний розподіл білка.</p>'+

    '<div class="card" style="padding:4px 16px">'+
    mealPill('Позначки на щоденнику',mwOn()?'1':'0','mealOnS')+
    mealPill('Сніданок',st.breakfast?'1':'0','mealBfS')+
    '</div>'+

    '<div class="row" style="margin-top:12px">'+
      '<label class="field grow"><span>'+(st.breakfast?'Сніданок':'Перший прийом')+'</span>'+
        '<input type="time" value="'+t(st.first)+'" onchange="mealTime(\'first\',this.value)"></label>'+
      '<label class="field grow"><span>Останній прийом</span>'+
        '<input type="time" value="'+t(st.last)+'" onchange="mealTime(\'last\',this.value)"></label></div>'+
    '<div class="row">'+
      '<label class="field grow"><span>Тренування</span>'+
        '<input type="time" value="'+(st.train==null?'':t(st.train))+'" onchange="mealTime(\'train\',this.value)"></label>'+
      '<label class="field grow"><span>Лягаю спати</span>'+
        '<input type="time" value="'+t(st.sleep)+'" onchange="mealTime(\'sleep\',this.value)"></label></div>'+

    (plan.length?'<div class="sectitle" style="margin-top:18px">Пропоную</div>'+
      '<div class="card" style="padding:4px 16px">'+plan.map(function(m,i){
        const k=i===plan.length-1?'casein':(st.train!=null&&mwNear(m,st.train,150)?'carbs':'protein');
        const tip=MW_TIPS[k];
        return'<div class="lrow"><span class="num" style="min-width:58px">'+t(m)+'</span>'+
          '<span class="grow"><b class="sm">'+esc(tr(tip.t))+'</b>'+
          '<span class="tiny dim" style="display:block;margin-top:2px">'+esc(tr(tip.d))+'</span></span></div>';
      }).join('')+'</div>'+
      '<p class="tiny dim" style="margin:8px 2px 0">Прийомів на день — '+n+'. Змінюється у профілі.</p>'
      :'<p class="tiny" style="color:var(--warn);margin-top:14px">Між першим і останнім прийомом менше двох годин — розставити нічого.</p>')+

    (adv.length?'<div class="sectitle" style="margin-top:18px">Що з цього варто знати</div>'+
      adv.map(function(a){
        return'<div class="card" style="padding:12px 14px;margin-bottom:8px">'+
          '<b class="sm"'+(a.k==='warn'?' style="color:var(--warn)"':'')+'>'+esc(tr(a.t))+'</b>'+
          '<div class="tiny muted" style="margin-top:4px">'+esc(tr(a.d))+'</div></div>';
      }).join(''):'')+

    '<button class="btn block primary" style="margin-top:14px" onclick="closeSheet();render()">Готово</button>');
}
/* The segmented control this screen uses, same shape as the profile's. */
function mealPill(label,cur,fn){
  return'<div class="setrow2"><span>'+esc(tr(label))+'</span><div class="seg" role="group" aria-label="'+esc(tr(label))+'">'+
    [['1','Так'],['0','Ні']].map(function(o){
      return'<button aria-pressed="'+(cur===o[0])+'" onclick="'+fn+'(\''+o[0]+'\')">'+esc(tr(o[1]))+'</button>';
    }).join('')+'</div></div>';
}
function mealOnS(v){setMwOn(v==='1');mealSheet();render()}
function mealBfS(v){setMwBreakfast(v==='1');mealSheet()}

/* "08:30" -> minutes. An empty training field means "not stated", which is
   different from midnight and is kept as null. */
function mealTime(k,v){
  const m=/^(\d{1,2}):(\d{2})$/.exec(String(v||''));
  if(!m){if(k==='train')setMwTime('train','');mealSheet();return}
  setMwTime(k,(+m[1])*60+(+m[2]));
  mealSheet();
}
