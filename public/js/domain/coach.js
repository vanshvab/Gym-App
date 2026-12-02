/* OVERHUMAN — coach
   Rules over the user own numbers. No advice without data behind it.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- coach: rule-based RP analysis ---------- */
function coach(){
  const out=[],m=ST.mesos.find(x=>x.active),wk=weekStart(today()),v=weeklyVol(wk);
  const done=ST.sessions.filter(s=>s.date>=wk).length;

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
  // 2. volume vs landmarks (this week, only if week has data)
  if(done>0){
    const below=[],above=[];
    Object.keys(MUS).forEach(k=>{
      const n=v[k]||0,st=volStatus(k,n);
      if(MUS[k].mev>0&&(st==='below'||st==='none'))below.push(mn(k)+' '+n);
      if(st==='above')above.push(mn(k)+' '+n+' (MRV '+MUS[k].mrv+')');
    });
    if(above.length)out.push({k:'bad',t:'Вище MRV',p:above.join(', ')+'. Це вже не стимул, а борг по відновленню. Зріж 2–4 сети або став делоад.'});
    if(below.length)out.push({k:'warn',t:'Нижче MEV цього тижня',p:below.join(', ')+'. Якщо тиждень ще не закінчився — нормально. Якщо закінчився — ці групи отримали максимум підтримку, не ріст.'});
  }
  // 3. mesocycle position
  if(m){
    const w=mesoWeek(m);
    if(isDeload(m,w))out.push({k:'cool',t:'Тиждень делоаду',p:'Половина сетів, ~68% робочої ваги, RIR 4–5. Делоад — частина програми, не пауза в ній.'});
    else if(w>=m.weeks)out.push({k:'warn',t:'Останній накопичувальний тиждень',p:'RIR '+rirFor(m,w)+'. Далі делоад — не продовжуй накопичення «бо йде добре».'});
    else out.push({k:'ok',t:'Тиждень '+w+' з '+m.weeks+', ціль RIR '+rirFor(m,w),p:'Запас '+rirFor(m,w)+' повтори на робочих сетах.'});
  } else {
    out.push({k:'warn',t:'Немає активного мезоциклу',p:'Без мезоциклу прогресія сетів і делоад не рахуються. Створи його на вкладці Тренування.'});
  }
  // 4. stalled exercises
  const stalled=[];
  allEx().forEach(ex=>{
    const t=exTrend(ex.id,4);
    if(t.length<3)return;
    const first=t[0].e1rm,last=t[t.length-1].e1rm;
    if(first>0&&last<=first*1.005)stalled.push(ex.name);
  });
  if(stalled.length)out.push({k:'warn',t:'Стоїть на місці: '+stalled.slice(0,4).join(', '),
    p:'3+ сесії без росту e1RM. Причина зазвичай одна з трьох: накопичена втома, недобір калорій, або техніка поїхала. Перевір у цьому порядку.'});

  // 5. bodyweight vs goal
  const bt=bwTrend(14);
  if(bt){
    const d=bt.delta,g=ST.profile.goal;
    const wk2=(d/2).toFixed(2);
    if(g==='cut'){
      if(d>-0.1)out.push({k:'bad',t:'Вага не йде вниз',p:'За 2 тижні '+(d>0?'+':'')+d.toFixed(1)+' кг. На сушці ціль — 0.3–0.7% ваги за тиждень. Калорії треба різати, не тренування.'});
      else if(d<-1.6)out.push({k:'warn',t:'Скидаєш надто швидко',p:wk2+' кг/тиждень. Нижче −0.8 кг/тиждень починає йти м’яз. Додай калорій.'});
      else out.push({k:'ok',t:'Темп сушки в нормі',p:wk2+' кг/тиждень за останні 2 тижні.'});
    } else if(g==='bulk'){
      if(d<0.1)out.push({k:'warn',t:'Вага стоїть на масі',p:'За 2 тижні '+d.toFixed(1)+' кг. Для набору треба +0.2–0.4 кг/тиждень. Додай калорій.'});
      else if(d>1.2)out.push({k:'warn',t:'Набираєш швидко',p:wk2+' кг/тиждень — більша частина приросту піде в жир. Зріж надлишок.'});
      else out.push({k:'ok',t:'Темп набору в нормі',p:wk2+' кг/тиждень.'});
    }
  }
  // 6. protein
  const fd=foodDays(7).filter(d=>d.kcal>0);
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
function mesoWeek(m){
  const diff=Math.floor((new Date(today())-new Date(m.start))/86400000);
  return clamp(Math.floor(diff/7)+1,1,totalWeeks(m));
}
