/* OVERHUMAN — коли їсти: що запитати і що запропонувати

   Запитується лише те, на що людина відповість не думаючи: чи снідає, о
   котрій перший прийом, о котрій останній, коли тренується. Усе між ними
   рахує рушій — бо в кожного свій графік, і «правильної години» не існує.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Laid out as the day it describes: your hours as settings rows at the top,
   then the plan as a timeline — each meal on the rail with what it is for,
   training and bedtime on the same rail so the spacing explains itself —
   then the few things worth knowing, each with its sign. */
const MW_HOURS=Array.from({length:24},function(_,i){return i});
const MW_MINS=Array.from({length:12},function(_,i){return i*5});
let MWOPEN=null;
function mealSheet(){
  const sh=document.querySelector('.sheet'), top=sh?sh.scrollTop:0;
  mealSheetDraw();
  const sh2=document.querySelector('.sheet'); if(sh2&&top)sh2.scrollTop=top;
  if(MWOPEN)setTimeout(function(){
    const k=MWOPEN;
    const upd=function(){
      const h=+((document.querySelector('#mwh_'+k+' .whit.on')||{}).getAttribute?document.querySelector('#mwh_'+k+' .whit.on').getAttribute('data-i'):0);
      const m=+((document.querySelector('#mwm_'+k+' .whit.on')||{}).getAttribute?document.querySelector('#mwm_'+k+' .whit.on').getAttribute('data-i'):0)*5;
      setMwTime(k,h*60+m);
      const lab=document.getElementById('mstv_'+k);
      if(lab){lab.textContent=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');lab.classList.remove('unset')}
    };
    wheelBind('mwh_'+k,upd);wheelBind('mwm_'+k,upd);
  },0);
}
/* Tapping a time opens its wheel under it; tapping it again (or another
   one) closes it and redraws the plan and the advice with the new hour. */
function mealOpen(k){MWOPEN=MWOPEN===k?null:k;mealSheet()}
function mealClear(){setMwTime('train','');MWOPEN=null;mealSheet()}
function mealFix(k,v){setMwTime(k,v);MWOPEN=null;mealSheet()}
function mealSheetDraw(){
  const st=mwState(), n=mealsPerDay();
  /* The advice is given the same two numbers the meal cards are given.
     Without them it fell back to bodyweight × 0.4 and the screen stated two
     different answers at once — cards saying 73 g a meal from the day's own
     goal, the panel under them saying 33 g from a rule of thumb. Three times
     33 is not his target and never was. One screen, one number. */
  const plan=mwMeals(st,n), adv=mealAdvice({meals:n,protein:mealGoal('p'),bw:mealBw()});
  const t=function(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
  /* The hour is the app's own 24-hour wheel, not the phone's time field: on
     an iPhone set to 12-hour time that field asks AM or PM, and "12:00 PM"
     for midnight is the mistake everybody makes once — it is noon. 00:00 on
     a 24-hour wheel cannot be misread. */
  const timeRow=function(ic,label,k,v,bad){
    const open=MWOPEN===k;
    return'<button type="button" class="msrow mstime'+(bad?' bad':'')+(open?' open':'')+'" onclick="mealOpen(\''+k+'\')">'+icon(bad?'warn':ic,18)+
      '<span class="grow">'+esc(tr(label))+'</span>'+
      '<b class="mstv num'+(v==null?' unset':'')+'" id="mstv_'+k+'">'+(v==null?esc(tr('Не вказано')):t(v))+'</b></button>'+
      (open?'<div class="pewheel mswheel"><div class="whband"></div>'+
        wheelHtml('mwh_'+k,MW_HOURS,v==null?18:Math.floor(v/60),function(x){return String(x).padStart(2,'0')})+
        '<span class="whsep">:</span>'+
        wheelHtml('mwm_'+k,MW_MINS,v==null?0:Math.round((v%60)/5)%12,function(x){return String(x).padStart(2,'0')})+
        (k==='train'&&v!=null?'<button class="btn sm ghost msclear" onclick="mealClear()">'+esc(tr('Прибрати'))+'</button>':'')+
      '</div>':'');
  };
  const TAG={protein:['Білок','p'],carbs:['Вуглеводи','c'],casein:['Молочне','f']};
  /* The timeline: meals, training and sleep, in clock order. */
  const ev=plan.map(function(m,i){
    const k=i===plan.length-1?'casein':(st.train!=null&&mwNear(m,st.train,150)?'carbs':'protein');
    return{m:m,kind:'meal',k:k,i:i};
  });
  if(st.train!=null)ev.push({m:st.train,kind:'train'});
  /* An impossible bedtime is left off the rail rather than drawn between two
     meals as though a person slept at noon. The warning above the rail says
     why it is missing; a drawn one would say nothing and look deliberate. */
  /* Which hours the engine says cannot be true, by field, so each row can
     mark itself instead of leaving the person to work out which of four
     times is the wrong one. */
  const probs={};
  if(typeof mwHourProblems==='function')mwHourProblems(st).forEach(function(p){probs[p.f]=1});
  const sleepOk=!probs.sleep;
  if(sleepOk)ev.push({m:st.sleep,kind:'sleep'});
  const first=plan.length?plan[0]:0;
  ev.sort(function(a,b){return((a.m-first+1440)%1440)-((b.m-first+1440)%1440)});

  sheet('<h3>Коли їсти</h3>'+
    '<p class="tiny muted" style="margin:-10px 0 14px">Вкажи свої години — решту розставить рушій. Анаболічного вікна не існує; значення має рівний розподіл білка.</p>'+

    '<div class="mscard">'+
      mealSwitch('label','Позначки на щоденнику',mwOn(),'mealOnS')+
      mealSwitch('clock','Снідаю',!!st.breakfast,'mealBfS')+
      '<div class="msrow">'+icon('food',18)+'<span class="grow">'+esc(tr('Прийомів на день'))+'</span>'+
        '<div class="stepper"><button aria-label="−" onclick="mealN(-1)"'+(n<=2?' disabled':'')+'>'+icon('minus',16)+'</button>'+
        '<b class="num">'+n+'</b><button aria-label="+" onclick="mealN(1)"'+(n>=8?' disabled':'')+'>'+icon('plus',16)+'</button></div></div>'+
    '</div>'+
    '<div class="mscard" style="margin-top:10px">'+
      timeRow('clock',st.breakfast?'Сніданок':'Перший прийом','first',st.first,!!probs.first)+
      timeRow('food','Останній прийом','last',st.last,!!probs.last)+
      timeRow('barbell','Тренування','train',st.train,!!probs.train)+
      timeRow('sleep','Лягаю спати','sleep',st.sleep,!sleepOk)+
    '</div>'+

    (plan.length?'<div class="sectitle" style="margin-top:20px">Твій день</div><div class="mstl">'+ev.map(function(e){
        if(e.kind==='train')return'<div class="mse ev"><span class="num">'+t(e.m)+'</span><i class="dot ev">'+icon('barbell',12)+'</i>'+
          '<div class="grow"><b>'+esc(tr('Тренування'))+'</b></div></div>';
        if(e.kind==='sleep')return'<div class="mse ev"><span class="num">'+t(e.m)+'</span><i class="dot ev">'+icon('sleep',12)+'</i>'+
          '<div class="grow"><b>'+esc(tr('Сон'))+'</b></div></div>';
        /* The numbers the day already knows, so the card can say how much
           rather than only what. */
        const tip=mwTip(e.k,{bw:mealBw(),carbs:mealGoal('c'),protein:mealGoal('p'),meals:n}), tg=TAG[e.k];
        return'<div class="mse"><span class="num">'+t(e.m)+'</span><i class="dot"></i>'+
          '<div class="grow msecard"><div class="spread"><b>'+esc(tr('Прийом'))+' '+(e.i+1)+'</b><span class="mtag '+tg[1]+'">'+esc(tr(tg[0]))+'</span></div>'+
          '<span class="tiny dim">'+esc(tr(tip.d))+'</span></div></div>';
      }).join('')+'</div>'
      :'<p class="tiny" style="color:var(--warn);margin-top:14px">Між першим і останнім прийомом менше двох годин — розставити нічого.</p>')+

    (adv.length?'<div class="sectitle" style="margin-top:20px">Що варто знати</div>'+
      adv.map(function(a){
        const w=a.k==='warn';
        return'<div class="msadv'+(w?' warn':'')+'">'+icon(w?'warn':'info',18)+'<div class="grow"><b>'+esc(tr(a.t))+'</b>'+
          '<span class="tiny">'+esc(tr(a.d))+'</span>'+
          /* The likely fix, one tap away, when the engine can name it. */
          (a.fix!=null&&a.f?'<button class="btn sm primary" style="margin-top:10px" onclick="mealFix(\''+a.f+'\','+a.fix+')">'+
            esc(tr('Поставити'))+' '+t(a.fix)+'</button>':'')+'</div></div>';
      }).join(''):'')+

    '<button class="btn block primary" style="margin-top:16px" onclick="mealDone()">Готово</button>');
}
/* Pressing Done is the person saying "this is my day": the prompt beside the
   diary is not shown again, and the marks go on unless they turned them off
   on purpose here. */
function mealDone(){
  MWOPEN=null;
  const st=mwState();
  if(!st.set){st.set=true;if(st.on==null||!st.touched)st.on=true}
  save();closeSheet();render();
}
/* The app's one switch row, with this sheet's icon. */
function mealSwitch(ic,label,on,fn){return switchRow(label,on,fn,{icon:ic})}
/* The two numbers the meal cards need, each read where the rest of the app
   reads it, and each allowed to be missing: a person who has not weighed
   themselves gets the card without the grams rather than a guess. */
function mealBw(){
  const b=(ST.profile&&ST.profile.bw)||[];
  return b.length?b[b.length-1].kg:0;
}
/* One of the day's macro goals, or 0 when it is not set. The cards divide
   these by the meals, so what a card tells somebody to eat adds up to the
   target the same screen shows them. */
function mealGoal(k){
  const g=(ST.food&&ST.food.goals)||{};
  return typeof g[k]==='number'&&isFinite(g[k])?g[k]:0;
}
function mealN(d){
  ST.settings.meals=clamp(mealsPerDay()+d,2,8);save();mealSheet();
}
/* The segmented control this screen uses, same shape as the profile's. */
function mealPill(label,cur,fn){
  return'<div class="setrow2"><span>'+esc(tr(label))+'</span><div class="seg" role="group" aria-label="'+esc(tr(label))+'">'+
    [['1','Так'],['0','Ні']].map(function(o){
      return'<button aria-pressed="'+(cur===o[0])+'" onclick="'+fn+'(\''+o[0]+'\')">'+esc(tr(o[1]))+'</button>';
    }).join('')+'</div></div>';
}
function mealOnS(v){setMwOn(v==='1');mwState().touched=true;save();mealSheet();render()}
function mealBfS(v){setMwBreakfast(v==='1');mealSheet()}

/* "08:30" -> minutes. An empty training field means "not stated", which is
   different from midnight and is kept as null. */
function mealTime(k,v){
  const m=/^(\d{1,2}):(\d{2})$/.exec(String(v||''));
  if(!m){if(k==='train')setMwTime('train','');mealSheet();return}
  setMwTime(k,(+m[1])*60+(+m[2]));
  mealSheet();
}
