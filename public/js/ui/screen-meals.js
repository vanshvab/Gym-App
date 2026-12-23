/* OVERHUMAN — коли їсти: що запитати і що запропонувати

   Запитується лише те, на що людина відповість не думаючи: чи снідає, о
   котрій перший прийом, о котрій останній, коли тренується. Усе між ними
   рахує рушій — бо в кожного свій графік, і «правильної години» не існує.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Laid out as the day it describes: your hours as settings rows at the top,
   then the plan as a timeline — each meal on the rail with what it is for,
   training and bedtime on the same rail so the spacing explains itself —
   then the few things worth knowing, each with its sign.

   A screen of its own (Ivan, 23 Dec: «Це меню не повинно бути попапом. Я повинен мати змогу повернутися в
   нього»): My day opens over it and Back comes back here. */
function mealTimesOpen(){if(typeof closeSheet==='function'&&SHEET)closeSheet();go('mealTimes')}
/* A fix the advice offers ("put the last meal at 21:00") writes My day. */
function mealFix(k,v){setMwTime(k,v);render()}
function viewMealTimes(){
  const st=mwState(), n=mealsPerDay();
  /* The advice is given the same two numbers the meal cards are given.
     Without them it fell back to bodyweight × 0.4 and the screen stated two
     different answers at once — cards saying 73 g a meal from the day's own
     goal, the panel under them saying 33 g from a rule of thumb. Three times
     33 is not his target and never was. One screen, one number. */
  const plan=mwMeals(st,n), adv=mealAdvice({meals:n,protein:mealGoal('p'),bw:mealBw()});
  const TAG={protein:['mt.protein','p'],carbs:['mt.carbs','c'],casein:['mt.dairy','f']};
  /* Each meal by the name it has in the diary and in My day. */
  const named=Array.isArray(st.times)&&st.times.length===plan.length?mealsNamed(st.times):null;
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

  const body=['<p class="tiny muted">'+esc(t('mt.lead'))+'</p>',
    '<div class="mscard">'+
      mealSwitch('label',t('mt.marks'),mwOn(),'mealOnS')+
      mealSwitch('clock',t('mt.breakfast'),!!st.breakfast,'mealBfS')+
    '</div>',
    /* The hours — meals, training, sleep — are set in My day; this screen
       shows the plan built from them. */
    dayLinkRow(Object.keys(probs).length>0),

    (plan.length?'<div><div class="sectitle">'+esc(t('mt.yourDay'))+'</div><div class="mstl">'+ev.map(function(e){
        if(e.kind==='train')return'<div class="mse ev"><span class="num">'+dayHHMM(e.m)+'</span><i class="dot ev">'+icon('barbell',12)+'</i>'+
          '<div class="grow"><b>'+esc(t('day.training'))+'</b></div></div>';
        if(e.kind==='sleep')return'<div class="mse ev"><span class="num">'+dayHHMM(e.m)+'</span><i class="dot ev">'+icon('sleep',12)+'</i>'+
          '<div class="grow"><b>'+esc(t('mt.sleep'))+'</b></div></div>';
        /* The numbers the day already knows, so the card can say how much
           rather than only what. */
        const tip=mwTip(e.k,{bw:mealBw(),carbs:mealGoal('c'),protein:mealGoal('p'),meals:n}), tg=TAG[e.k];
        return'<div class="mse"><span class="num">'+dayHHMM(e.m)+'</span><i class="dot"></i>'+
          '<div class="grow msecard"><div class="spread"><b>'+esc(named?mealName(named[e.i]):t('day.meal',{n:e.i+1}))+'</b><span class="mtag '+tg[1]+'">'+esc(t(tg[0]))+'</span></div>'+
          '<span class="tiny dim">'+esc(tr(tip.d))+'</span></div></div>';
      }).join('')+'</div></div>'
      :'<p class="tiny mtnone">'+esc(t('mt.tooShort'))+'</p>'),

    (adv.length?'<div><div class="sectitle">'+esc(t('mt.know'))+'</div>'+
      adv.map(function(a){
        const w=a.k==='warn';
        return'<div class="msadv'+(w?' warn':'')+'">'+(w?icon('warn',18):uiInfoGlyph())+'<div class="grow"><b>'+esc(tr(a.t))+'</b>'+
          '<span class="tiny">'+esc(tr(a.d))+'</span>'+
          /* The likely fix, one tap away, when the engine can name it. */
          (a.fix!=null&&a.f?'<button class="btn sm primary" onclick="mealFix(\''+a.f+'\','+a.fix+')">'+
            esc(t('mt.set',{at:dayHHMM(a.fix)}))+'</button>':'')+'</div></div>';
      }).join('')+'</div>':''),

    uiBtn(t('mt.done'),'mealDone()','primary')];
  return uiScreen({title:t('set.meals'),body:uiStack.apply(null,body.filter(Boolean))});
}
/* Pressing Done is the person saying "this is my day": the prompt beside the
   diary is not shown again. The marks stay as the switch above shows them. */
function mealDone(){
  mwEdit().set=true;save();navBack();
}
/* The app's one switch row, with this screen's icon. */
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
function mealOnS(v){setMwOn(v==='1');mwEdit().touched=true;save();render()}
function mealBfS(v){setMwBreakfast(v==='1');render()}
