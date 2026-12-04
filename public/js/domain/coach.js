/* OVERHUMAN — coach
   Rules over the user own numbers. No advice without data behind it.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- coach: rule-based RP analysis ---------- */
/* Ukrainian plural for the counts in a note's one-line summary. */
function coachPl(n,one,few,many){const a=n%10,b=n%100;return a===1&&b!==11?one:(a>=2&&a<=4&&(b<12||b>14)?few:many)}
function coach(){
  const out=[],m=ST.mesos.find(x=>x.active),wk=weekStart(today()),v=weeklyVol(wk);
  const done=ST.sessions.filter(s=>s.date>=wk&&sessionCounted(s)).length;

  if(!ST.sessions.length){
    out.push({k:'cool',t:'Даних ще немає',p:'Проведи 2–3 тренування — аналіз почне працювати на твоїх цифрах, а не на теорії.'});
    return out;
  }
  // 1. failure discipline
  const fa=failAudit(28);
  if(fa.tot>10){
    if(fa.pf>25)out.push({k:'bad',t:'Забагато сетів до відмови: '+Math.round(fa.pf)+'%',
      p:'За 28 днів '+fa.fail+' із '+fa.tot+' сетів до відмови. На накопичувальних тижнях відмова доречна на 1 останньому сеті вправи, не більше. Інакше втома ріже об’єм раніше, ніж приходить адаптація.'});
    else if(fa.po>45)out.push({k:'warn',t:'Працюєш важче за цільовий RIR',
      p:Math.round(fa.po)+'% сетів нижче цільового RIR тижня. Тиждень 1–2 має відчуватись майже легко — запас потрібен, щоб було куди рости.'});
    else out.push({k:'ok',t:'RIR під контролем',p:'Лише '+Math.round(fa.pf)+'% сетів до відмови за 28 днів. Так і тримай.'});
  }
  if(fa.unrated>Math.max(10,fa.tot))out.push({k:'cool',t:'RIR не записаний',s:fa.unrated+' сетів за 28 днів',
    p:'Без RIR не видно ні відмов, ні стимулюючих повторів, і вага на наступний раз не рахується. Торкнись кнопки RIR біля сету.'});

  // 2. volume vs landmarks: direct sets, the way RP counts them
  if(done>0){
    /* Each muscle also travels as an item (sets done against the landmark),
       so the screen can draw it as a bar instead of a run-on sentence. */
    const below=[],above=[];
    Object.keys(MUS).forEach(k=>{
      const n=v[k]||0,st=volStatus(k,n),L=lm(k);
      if(!L.opt&&(st==='below'||st==='none'))below.push({l:mn(k),v:n,of:L.mev});
      if(st==='above')above.push({l:mn(k),v:n,of:L.mrv});
    });
    if(above.length)out.push({k:'bad',t:'Вище MRV',s:above.length+' '+coachPl(above.length,'група','групи','груп')+' м’язів',items:above,unit:'MRV',
      p:'Це вже не стимул, а борг по відновленню. Зріж 2–4 сети або став делоад.'});
    if(below.length)out.push({k:'warn',t:'Нижче MEV цього тижня',s:below.length+' '+coachPl(below.length,'група','групи','груп')+' м’язів',items:below,unit:'MEV',
      p:'Якщо тиждень ще не закінчився — нормально. Якщо закінчився — ці групи отримали максимум підтримку, не ріст.'});
  }
  // 3. where the block stands, and what the muscles are saying
  if(m){
    const w=mesoWeek(m),sg=mesoSignals(m);
    if(mesoFinished(m))out.push({k:'cool',t:'Блок завершено',p:'Розвантаження позаду. Наступний блок починай знову з малого обʼєму — ріст іде від підйому, не від стелі.'});
    else if(isDeload(m,w))out.push({k:'cool',t:'Тиждень розвантаження',p:'Половина сетів і повторів, вага першого тижня, у другій половині тижня — половина ваги. Розвантаження — частина програми, не пауза в ній.'});
    else{
      if(sg.endNow)out.push({k:'bad',t:'Час на розвантаження',
        p:'Уперлись у MRV: '+sg.atMRV.map(mn).join(', ')+'. Це половина груп або більше — накопичення варто закінчувати зараз, а не за планом.'});
      else if(sg.atMRV.length)out.push({k:'warn',t:'MRV: '+sg.atMRV.map(mn).join(', '),
        p:'Двічі поспіль не вдалось повторити повтори минулого тижня. Наступна сесія для цих груп — відновлювальна, далі сетів менше.'});
      if(sg.watch.length)out.push({k:'warn',t:'Повтори просіли: '+sg.watch.map(mn).join(', '),
        p:'Один раз — ще не висновок: сон і стрес дають те саме. Сети не додаю. Якщо повториться наступного разу — це MRV.'});
      /* A plan run without a block has no last week and no deload to announce. */
      if(m.plain)out.push({k:'ok',t:'Тиждень '+w+' без блоку',s:'Ціль RIR '+rirFor(m,w),
        p:'Запас '+rirFor(m,w)+' повтори на робочих сетах, щотижня той самий. Розвантаження за розкладом немає: коли відпочити, вирішуєш ти.'});
      else if(w>=m.weeks)out.push({k:'warn',t:'Останній накопичувальний тиждень',s:'Ціль RIR '+rirFor(m,w),p:'RIR '+rirFor(m,w)+'. Далі розвантаження — не продовжуй накопичення «бо йде добре».'});
      else out.push({k:'ok',t:'Тиждень '+w+' з '+m.weeks,s:'Ціль RIR '+rirFor(m,w),p:'Запас '+rirFor(m,w)+' повтори на робочих сетах.'});
    }
  } else {
    out.push({k:'warn',t:'Немає активної програми',p:'Без програми сети, запас і розвантаження ніхто не веде. Обери її на вкладці Тренування.'});
  }
  // 4. stalled exercises
  const stalled=[];
  allEx().forEach(ex=>{
    const t=exTrend(ex.id,4);
    if(t.length<3)return;
    const first=t[0].e1rm,last=t[t.length-1].e1rm;
    if(first>0&&last<=first*1.005)stalled.push(typeof exShown==='function'?exShown(ex):exTitle(ex));
  });
  /* Two names in the title, the rest in the body. Four names ran the heading
     onto three lines, and a note the person has not opened yet is just a
     heading — it has to stay one or two lines long. */
  if(stalled.length)out.push({k:'warn',
    /* "+2" rather than "and 2 more": a short Ukrainian phrase like that one
       would collide inside longer sentences in the phrase dictionary, and a
       plus sign needs no translating. */
    t:'Без прогресу',s:stalled.length+' '+coachPl(stalled.length,'вправа','вправи','вправ')+' · 3+ сесії',names:stalled,
    p:'3+ сесії без росту e1RM. Причина зазвичай одна з трьох: накопичена втома, недобір калорій, або техніка поїхала. Перевір у цьому порядку.'});

  // 5. bodyweight vs goal. The diet phase judges its own pace, against the
  //    rate that was chosen (nutritionCoach, below); the fixed bands here are
  //    only for when it has nothing to measure with.
  /* The bands used to be absolute kilograms: −0.8 kg a week as "muscle starts
     going", +0.2-0.4 as the surplus. A kilogram means a different thing on a
     different body — −0.8 is 0.9 % a week for an 85 kg lifter and 1.3 % for a
     60 kg one, which is the difference between the recommended rate and one
     past every source's ceiling. The presets in diet.js have always been
     shares of bodyweight for exactly this reason; these fallback bands now
     are too, and they are converted back to kilograms for the sentence,
     because what the lifter sees on the scale is kilograms. */
  const bt=phasePace()?null:bwTrend(14);
  const bw=ST.profile.bw&&ST.profile.bw.length?ST.profile.bw[0].kg:null;
  if(bt&&bw>0){
    const d=bt.delta, g=ST.profile.goal;
    const wk2=(d/2).toFixed(2);
    const pct=(d/2)/bw*100;                       // per cent of bodyweight a week
    const kg=p=>dietFix(bw*p/100,2);              // and back, for the sentence
    if(g==='cut'){
      if(pct>-0.1)out.push({k:'bad',t:'Вага не йде вниз',p:'За 2 тижні '+(d>0?'+':'')+d.toFixed(1)+' кг. На сушці ціль — 0.3–0.7% ваги за тиждень, для тебе це '+kg(0.3)+'–'+kg(0.7)+' кг. Калорії треба різати, не тренування.'});
      else if(pct<-0.95)out.push({k:'warn',t:'Скидаєш надто швидко',p:wk2+' кг/тиждень — це '+dietFix(Math.abs(pct),2)+'% ваги. Швидше за 0.95% на тиждень втрата дедалі більше йде з мʼяза. Для тебе межа — '+kg(0.95)+' кг. Додай калорій.'});
      else out.push({k:'ok',t:'Темп сушки в нормі',p:wk2+' кг/тиждень за останні 2 тижні — '+dietFix(Math.abs(pct),2)+'% ваги.'});
    } else if(g==='bulk'){
      if(pct<0.1)out.push({k:'warn',t:'Вага стоїть на масі',p:'За 2 тижні '+d.toFixed(1)+' кг. Для набору треба 0.25–0.5% ваги за тиждень, для тебе це '+kg(0.25)+'–'+kg(0.5)+' кг. Додай калорій.'});
      else if(pct>0.7)out.push({k:'warn',t:'Набираєш швидко',p:wk2+' кг/тиждень — це '+dietFix(pct,2)+'% ваги, більша частина приросту піде в жир. Зріж надлишок.'});
      else out.push({k:'ok',t:'Темп набору в нормі',p:wk2+' кг/тиждень — '+dietFix(pct,2)+'% ваги.'});
    }
  }
  // 6. protein
  const fd=foodDays(7).filter(d=>d.kcal>0&&d.counted);
  if(fd.length>=3){
    const ap=avg(fd.map(d=>d.p)),bw=ST.profile.bw[0];
    out.push({k:ap>=(ST.food.goals.p*0.9)?'ok':'warn',
      t:'Білок: '+Math.round(ap)+' г/день у середньому',
      p:bw?('Це '+(ap/bw.kg).toFixed(1)+' г на кг ваги. Орієнтир 1.6–2.2 г/кг.'):('Ціль '+ST.food.goals.p+' г. Внеси вагу в профіль для розрахунку на кг.')});
  }
  // 7. nutrition against training
  nutritionCoach().forEach(x=>out.push(x));

  // 8. frequency
  const wh=weekHistory(4).filter(w=>w.n>0);
  if(wh.length>=2){
    const a=avg(wh.map(w=>w.n));
    if(a<3)out.push({k:'warn',t:'Частота '+a.toFixed(1)+' тренувань/тиждень',p:'Для гіпертрофії кожна група має отримувати стимул 2 рази на тиждень. На такій частоті це важко зібрати.'});
  }
  return out;
}
