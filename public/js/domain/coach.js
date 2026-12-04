/* OVERHUMAN — coach
   Rules over the user own numbers. No advice without data behind it.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- coach: rule-based RP analysis ----------
   Every note is {k,t,s,p} and optionally items / unit:
     k      'bad' | 'warn' | 'cool' | 'ok' — how serious
     t      the title; s the one line of numbers under it
     p      what it means and what to do, in plain words
     items  rows for the sheet. {l,v,of} is a bar against a landmark (unit
            says which); {l,t,raw} is a name with a ready-made figure and no
            bar — raw marks a label that is a name, not interface text.

   What the rules hold themselves to:
     - a note is said only when the numbers behind it are there. Too little
       data is silence, not a guess;
     - a week is judged as the week it will be: what is done plus what the
       plan still holds for it. After Monday's session the other days are
       not "zero sets";
     - the lifts looked at are the ones being trained now, over the last
       weeks. Years of imported history are history;
     - one fact, one note, and the list comes out most serious first.      */
/* Ukrainian plural for the counts in a note's one-line summary. The words are
   translated afterwards, one for one, so in English the choice has to be made
   here by English rules: "21 день" is right and "21 day" is not. */
function coachPl(n,one,few,many){
  if(typeof LANGUAGE==='function'&&LANGUAGE()==='en')return n===1?one:many;
  const a=n%10,b=n%100;return a===1&&b!==11?one:(a>=2&&a<=4&&(b<12||b>14)?few:many);
}
/* A number for a sentence: at most `d` decimals, and no ".0". */
const coachN=(x,d)=>String(+(+x).toFixed(d==null?1:d));
const coachGroups=n=>n+' '+coachPl(n,'група','групи','груп')+' м’язів';
const coachLifts=n=>n+' '+coachPl(n,'вправа','вправи','вправ');
const coachReps=n=>n+' '+coachPl(n,'повтор','повтори','повторів');
const coachSets=n=>n+' '+coachPl(n,'сет','сети','сетів');
const coachDays=n=>n+' '+coachPl(n,'день','дні','днів');
const COACH_ORDER={bad:0,warn:1,cool:2,ok:3};

/* ---------- the week as it will be ----------
   The block counts weeks by progress (mesoWeek), so its week is one pass
   through the plan's days, not Monday to Sunday. For that week:
     done  direct sets already logged — the block's own sessions, and any
           other session since the week's first one
     left  direct sets the plan still holds for the days not trained yet
     ind   indirect sets, done and still planned, half a set each
   done + left is what the week delivers, and that is what the landmarks
   are held against. */
function coachWeek(m){
  const w=mesoWeek(m), own=ST.sessions.filter(s=>s.mesoId===m.id&&s.week===w);
  const from=own.reduce((a,s)=>(!a||s.date<a)?s.date:a,null);
  const extra=from?ST.sessions.filter(s=>s.date>=from&&own.indexOf(s)<0&&!(s.mesoId===m.id)):[];
  const vol=volumeOf(own.concat(extra)), left={}, ind=Object.assign({},vol.ind), days={};
  let daysDone=0;
  m.days.forEach((d,di)=>{
    const isDone=dayDone(m,w,di); if(isDone)daysDone++;
    d.slots.forEach((sl,si)=>{
      const ex=exById(sl.exId); if(!ex)return;
      const n=plannedSets(m,di,si,w); if(!(n>0))return;
      /* How many of the plan's days work the muscle directly — its frequency. */
      ex.pri.forEach(k=>{(days[k]=days[k]||{})[di]=1});
      if(isDone)return;
      ex.pri.forEach(k=>left[k]=(left[k]||0)+n);
      (ex.sec||[]).forEach(k=>ind[k]=(ind[k]||0)+n*0.5);
    });
  });
  return{w,done:vol.dir,left,ind,days,daysDone,dayCount:m.days.length};
}
/* How many days one pass through the plan really takes: the gaps between
   the first sessions of consecutive weeks, the last three of them. null
   until two gaps exist. Deload weeks are left out. */
function coachWeekLength(m){
  const first={};
  ST.sessions.forEach(s=>{if(s.mesoId!==m.id||!(s.week>=1)||isDeload(m,s.week))return;
    if(!first[s.week]||s.date<first[s.week])first[s.week]=s.date});
  const gaps=[];
  Object.keys(first).map(Number).sort((a,b)=>a-b).forEach(w=>{if(first[w+1])gaps.push(dayGap(first[w],first[w+1]))});
  if(gaps.length<2)return null;
  const last=gaps.slice(-3);
  return{days:avg(last),n:last.length};
}

/* ---------- is a lift moving ----------
   Only the lifts of the active plan — or, with no plan, the ones trained in
   the last six weeks. Each is read over its sessions of the last eight
   weeks, leaving out what was easy on purpose: a deload week, a recovery
   session, and the first week of a block, which starts well short of
   failure. Like is compared with like: when every session has its RIR the
   estimate uses it, and when some do not, none does — otherwise a set that
   merely had its RIR written down would look like a stronger one.

   Four sessions are needed: the best of the last three against the best
   before them. One more rep at ten reps moves the estimate by 2.5 %, so
   "no gain" is anything within 1 %, and "falling" is 5 % down — two reps.  */
const COACH_LIFT_DAYS=56, COACH_LIFT_RECENT=42, COACH_LIFT_MIN=4;
function coachLiftTrend(exId){
  const since=addDays(today(),-COACH_LIFT_DAYS);
  const rows=[];
  ST.sessions.forEach(s=>{
    if(s.date<since)return;
    const mm=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
    if(mm&&(isDeload(mm,s.week)||(!mm.plain&&s.week===1)))return;
    const en=(s.entries||[]).find(e=>e.exId===exId&&!e.rec&&workSets(e).length); if(!en)return;
    const top=topSet(en,s.date); if(!top||!(top.e1rm>0))return;
    const ctx={exId:exId,date:s.date};
    rows.push({date:s.date,at:s.started||0,rated:setRIR(top)!=null,full:top.e1rm,
      bare:Math.max.apply(null,workSets(en).map(x=>e1rm(loadIn(x,ctx),x.reps,0)))});
  });
  if(rows.length<COACH_LIFT_MIN)return null;
  rows.sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:a.at-b.at));
  if(rows[rows.length-1].date<addDays(today(),-COACH_LIFT_RECENT))return null;
  const rated=rows.every(r=>r.rated), v=rows.map(r=>rated?r.full:r.bare);
  const ref=Math.max.apply(null,v.slice(0,-3)), now=Math.max.apply(null,v.slice(-3));
  if(!(ref>0))return null;
  return{n:rows.length,ref,now,state:now<ref*0.95?'down':(now<=ref*1.01?'flat':'up')};
}
/* The lifts to look at. */
function coachLiftIds(m){
  const ids={};
  if(m)m.days.forEach(d=>d.slots.forEach(sl=>{ids[sl.exId]=1}));
  else{
    const since=addDays(today(),-COACH_LIFT_RECENT);
    ST.sessions.forEach(s=>{if(s.date>=since)(s.entries||[]).forEach(en=>{if(workSets(en).length)ids[en.exId]=1})});
  }
  return Object.keys(ids).filter(id=>exById(id));
}

/* ---------- bodyweight, when the diet engine has nothing to measure with ----------
   A straight line through the weigh-ins of the last three weeks: kilograms a
   week. Five weigh-ins across ten days at least — a day's weight moves by a
   kilogram on water alone, and fewer points than that measure the water.
   (The old rule took the difference between the two halves of a fortnight,
   which is about one week of change, and then halved it as if it were two.) */
function coachWeightPace(){
  const since=addDays(today(),-21);
  const pts=(ST.profile.bw||[]).filter(b=>b.date>=since&&+b.kg>0).map(b=>({x:dayGap(since,b.date),y:+b.kg}));
  if(pts.length<5)return null;
  const xs=pts.map(p=>p.x), span=Math.max.apply(null,xs)-Math.min.apply(null,xs);
  if(span<10)return null;
  const mx=avg(xs), my=avg(pts.map(p=>p.y));
  const den=sum(pts.map(p=>(p.x-mx)*(p.x-mx))); if(!(den>0))return null;
  const perWeek=sum(pts.map(p=>(p.x-mx)*(p.y-my)))/den*7;
  return{perWeek,pct:perWeek/my*100,kg:my,n:pts.length,span:span+1};
}

function coach(){
  const out=[],m=ST.mesos.find(x=>x.active),wk=weekStart(today()),g=ST.profile.goal;
  const say=x=>out.push(x);

  if(!ST.sessions.length){
    say({k:'cool',code:'nodata',t:'Даних ще немає',p:'Запиши 2–3 тренування. Після цього тут з’являться поради, пораховані з твоїх власних цифр: сетів, ваги, повторів.'});
    return out;
  }
  const running=m&&!mesoFinished(m)&&!isDeload(m,mesoWeek(m));
  const W=running?coachWeek(m):null;

  // 1. the block is saying stop
  if(running){
    const sg=mesoSignals(m);
    if(sg.endNow)say({k:'bad',code:'deload',t:'Час на розвантаження',s:'MRV: '+sg.atMRV.map(mn).join(', '),
      p:'У цих групах повтори падають два тренування поспіль. Так виглядає MRV — стеля, після якої м’яз уже не встигає відновитися. Таких груп половина або більше, тож далі тиснути нема сенсу: закінчуй важкі тижні зараз і переходь до розвантаження.'});
    else if(sg.atMRV.length)say({k:'warn',code:'atmrv',t:'Досягнуто MRV',s:sg.atMRV.map(mn).join(', '),
      p:'Двічі поспіль не вийшло повторити повтори минулого тижня. Це MRV — стеля, після якої м’яз не встигає відновитися. Наступне тренування цих груп буде легким, а далі сетів стане менше. Нічого робити не треба — план уже змінено.'});
    if(sg.watch.length)say({k:'warn',code:'repdrop',t:'Повтори просіли',s:sg.watch.map(mn).join(', '),
      p:'На останньому тренуванні повторів вийшло менше, ніж тиждень тому. Один раз — ще не висновок: поганий сон чи стрес дають те саме. Сети поки не додаються. Якщо наступного разу повториться — це стеля (MRV), і план поставить легше тренування.'});
  }

  // 2. volume against the landmarks: direct sets, the way RP counts them
  const above=[],below=[],none=[],once=[];
  if(running){
    Object.keys(MUS).forEach(k=>{
      const L=lm(k), n=(W.done[k]||0)+(W.left[k]||0);
      if(n>L.mrv)above.push({k,l:mn(k),v:n,of:L.mrv});
      if(L.opt||!(L.mev>0))return;
      if(n<=0)none.push({k,l:mn(k),t:W.ind[k]>0?'непрямих сетів: '+coachN(W.ind[k]):'жодного сету'});
      else if(n<L.mev)below.push({k,l:mn(k),v:n,of:L.mev});
      /* Six sets or more, all on one day: enough to be worth splitting. */
      if(n>=6&&Object.keys(W.days[k]||{}).length===1)once.push({k,l:mn(k),t:'сетів за одне тренування: '+n});
    });
  } else if(!m){
    /* No plan: nothing says what the rest of the week holds. Over the
       ceiling is true the moment it happens; under the minimum is only true
       of a week that is over, so that is last week's verdict. */
    const v=weeklyVol(wk), pw=addDays(wk,-7), pv=weeklyVol(pw);
    const full=weekSessions(pw).filter(sessionCounted).length>=2;
    Object.keys(MUS).forEach(k=>{
      const L=lm(k);
      if((v[k]||0)>L.mrv)above.push({k,l:mn(k),v:v[k],of:L.mrv});
      if(full&&!L.opt&&L.mev>0&&pv[k]>0&&pv[k]<L.mev)below.push({k,l:mn(k),v:pv[k],of:L.mev});
    });
  }
  if(above.length)say({k:'bad',code:'overmrv',t:'Сетів більше за MRV',s:coachGroups(above.length)+(running?' · зроблене + план тижня':' · цей тиждень'),items:above,unit:'MRV',
    p:'MRV — стеля: більше сетів на тиждень м’яз уже не встигає відновити, і результати падають замість росту. '+
      (running?'Тут пораховано зроблені сети разом із тими, що ще стоять у плані на цей тиждень. ':'')+
      'Забери в цих груп по 2–4 сети на тиждень. Якщо втома вже відчувається в усьому тілі — зроби легкий тиждень.'});

  // 3. how close to failure the sets are
  const fa=failAudit(28);
  if(fa.tot>=20){
    const pf=Math.round(fa.failOff/fa.tot*100), po=Math.round(fa.po);
    if(pf>25)say({k:'bad',code:'failtoomuch',t:'Забагато сетів до відмови',s:fa.failOff+' із '+fa.tot+' сетів за 28 днів · '+pf+'%',
      p:'Це сети, де сил на ще один повтор уже не було, хоча план цього не вимагає. Відмова втомлює значно сильніше, ніж сет із 1–2 повторами в запасі, а росту дає майже стільки ж. Через це ти швидше видихаєшся і встигаєш зробити менше корисної роботи. Зупиняйся на RIR, який стоїть у плані тижня; до відмови — хіба останній сет вправи.'});
    else if(po>45)say({k:'warn',code:'rirlow',t:'Сети важчі, ніж у плані',s:fa.over+' із '+fa.tot+' сетів за 28 днів · '+po+'%',
      p:'У цих сетах запас (RIR) менший за ціль тижня. Наприклад, ціль RIR 3, а записано RIR 1. Перші тижні блоку мають бути помірними: запас потрібен, щоб щотижня додавати вагу чи повтори. Якщо на старті все віддати, далі рости нема куди. Візьми трохи меншу вагу або зупиняйся на повтор-два раніше.'});
    else say({k:'ok',code:'rirok',t:'RIR у межах плану',s:'до відмови поза планом: '+fa.failOff+' із '+fa.tot+' сетів за 28 днів',
      p:'Ти зупиняєш сети там, де просить план: із запасом у кілька повторів, без зайвих відмов. Так втома росте поступово, і сил вистачає на весь блок.'});
  }

  // 4. food and training together (the diet's own pace, its stops, its length)
  const nc=nutritionCoach();
  nc.filter(x=>x.k==='bad').forEach(say);

  if(below.length){
    below.sort((a,b)=>(b.of-b.v)-(a.of-a.v));
    const worst=below[0];
    say({k:'warn',code:'undermev',t:'Сетів менше за MEV',s:coachGroups(below.length)+(running?' · зроблене + план тижня':' · минулий тиждень'),items:below,unit:'MEV',
      p:'MEV — найменша кількість сетів на тиждень, від якої м’яз росте. Менше — форма тримається, але росту майже немає. '+
        (running?'Тут уже враховано і зроблені сети, і ті, що стоять у плані до кінця тижня — тобто справа не в тому, що тиждень ще триває. ':'Пораховано повний минулий тиждень. ')+
        'Найбільше бракує тут: '+worst.l+' — '+coachSets(worst.of-worst.v)+'. Додай цим групам по 1–2 сети на тренування або ще одну вправу. Якщо група зараз не в пріоритеті — можна лишити як є.'});
  }

  // 5. the lifts of the plan: falling, or standing still
  const down=[],flat=[];
  coachLiftIds(m).forEach(id=>{
    const t=coachLiftTrend(id); if(!t||t.state==='up')return;
    const ex=exById(id), name=typeof exShown==='function'?exShown(ex):exTitle(ex);
    (t.state==='down'?down:flat).push({l:name,raw:1,t:coachN(t.ref)+' → '+coachN(t.now)+' кг',d:t.now/t.ref});
  });
  down.sort((a,b)=>a.d-b.d);
  if(down.length)say({k:'warn',code:'strdown',t:'Сила падає',s:coachLifts(down.length)+' · мінус 5% і більше',items:down,
    p:'Числа — це e1RM: оцінка ваги, яку ти підіймеш на один раз. Ліворуч — найкращий результат раніше, праворуч — найкращий за три останні тренування. Падіння на 5% — це приблизно мінус два повтори з тією ж вагою. Найчастіше причина — втома або недосип'+(g==='cut'?', а на сушці ще й завеликий дефіцит калорій':'')+'. Якщо падає одразу кілька вправ — зроби легший тиждень. Якщо одна — перевір техніку і чи не завелика вага.'});
  /* On a cut holding strength is the goal, so a lift that stands still is
     the plan working. */
  if(flat.length&&g!=='cut')say({k:'warn',code:'flat',t:'Без прогресу',s:coachLifts(flat.length)+' · 3 тренування без приросту',items:flat,
    p:'Числа — це e1RM: оцінка ваги, яку ти підіймеш на один раз. Ліворуч — найкращий результат раніше, праворуч — найкращий за три останні тренування. У цих вправах він не зріс ні вагою, ні повторами. Спробуй наступного разу додати один повтор або найменший крок ваги. Не виходить — спершу перевір сон і їжу. Якщо вправа стоїть далі, заміни її на схожу в наступному блоці.'});

  // 6. bodyweight against the goal. The diet phase judges its own pace, against
  //    the rate that was chosen (nutritionCoach); these fixed bands are only
  //    for when it has nothing to measure with. Shares of bodyweight, because
  //    a kilogram means a different thing on a different body.
  const bp=phasePace()?null:coachWeightPace();
  if(bp&&(g==='cut'||g==='bulk')){
    const kg=p=>coachN(bp.kg*p/100,2), sign=bp.perWeek>0?'+':(bp.perWeek<0?'−':'');
    const line=sign+coachN(Math.abs(bp.perWeek),2)+' кг/тиждень · '+coachN(Math.abs(bp.pct),2)+'% ваги · '+'зважувань: '+bp.n+' за '+coachDays(bp.span);
    if(g==='cut'){
      if(bp.pct>-0.25)say({k:bp.pct>=0?'bad':'warn',code:'cutslow',t:'Вага майже не йде вниз',s:line,
        p:'На сушці добрий темп — 0.5–1% ваги за тиждень. Для тебе це '+kg(0.5)+'–'+kg(1)+' кг. Зараз вага стоїть, тобто дефіциту калорій фактично немає. Прибери 200–300 ккал на день (найпростіше — з солодкого, олії, перекусів) і подивись на вагу ще два тижні. Тренування не чіпай.'});
      else if(bp.pct<-1)say({k:'warn',code:'cutfast',t:'Вага падає надто швидко',s:line,
        p:'На сушці добрий темп — 0.5–1% ваги за тиждень. Для тебе це '+kg(0.5)+'–'+kg(1)+' кг. Коли вага йде швидше, разом із жиром іде і м’яз, а сил на тренуваннях стає менше. Додай 200–300 ккал на день.'});
      else say({k:'ok',code:'cutok',t:'Темп сушки в нормі',s:line,
        p:'На сушці добрий темп — 0.5–1% ваги за тиждень. Для тебе це '+kg(0.5)+'–'+kg(1)+' кг. Так іде жир, а м’язи лишаються. Продовжуй як є.'});
    } else if(!nc.some(x=>x.t==='Маса без профіциту')||bp.pct>=0.1){
      if(bp.pct<0.1)say({k:'warn',code:'bulkslow',t:'Вага не росте',s:line,
        p:'Для набору м’язів без зайвого жиру добрий темп — 0.25–0.5% ваги за тиждень. Для тебе це '+kg(0.25)+'–'+kg(0.5)+' кг. Зараз вага стоїть, тобто їжі вистачає лише на те, щоб її тримати. Додай 200–300 ккал на день і подивись на вагу ще два тижні.'});
      else if(bp.pct>0.6)say({k:'warn',code:'bulkfast',t:'Вага росте надто швидко',s:line,
        p:'Для набору м’язів без зайвого жиру добрий темп — 0.25–0.5% ваги за тиждень. Для тебе це '+kg(0.25)+'–'+kg(0.5)+' кг. М’яз не росте швидше від того, що їжі більше: усе понад цей темп відкладається жиром. Прибери 200–300 ккал на день.'});
      else say({k:'ok',code:'bulkok',t:'Темп набору в нормі',s:line,
        p:'Для набору м’язів без зайвого жиру добрий темп — 0.25–0.5% ваги за тиждень. Для тебе це '+kg(0.25)+'–'+kg(0.5)+' кг. Продовжуй як є.'});
    }
  }

  // 7. protein: the last seven FINISHED days — today is still being eaten
  const fd=foodDays(8).slice(0,7).filter(d=>d.kcal>0&&d.counted);
  if(fd.length>=4){
    const ap=avg(fd.map(d=>d.p)), w=trendAt(trendSeries(30),today());
    const days=coachDays(fd.length)+' із записаною їжею';
    if(w>0){
      const per=ap/w, low=g==='cut'?1.8:1.6;
      const range=low+'–2.2 г на кілограм ваги. Для тебе це '+Math.round(w*low)+'–'+Math.round(w*2.2)+' г на день.';
      const line=Math.round(ap)+' г/день · '+coachN(per)+' г/кг · '+days;
      if(per<low)say({k:'warn',code:'protlow',t:'Білка замало',s:line,
        p:(g==='cut'?'На сушці м’язам треба ':'Щоб м’язи росли, треба ')+range+' Зараз бракує близько '+Math.round(w*low-ap)+' г на день. Це одна додаткова порція м’яса, риби або кисломолочного сиру до будь-якого прийому їжі.'});
      else say({k:'ok',code:'protok',t:'Білка достатньо',s:line,
        p:(g==='cut'?'На сушці м’язам треба ':'Щоб м’язи росли, треба ')+range+' Ти в цих межах. Більше білка росту не додасть.'});
    } else {
      const goal=ST.food.goals.p;
      if(goal>0)say({k:ap>=goal*0.9?'ok':'warn',code:ap>=goal*0.9?'protok':'protlow',t:ap>=goal*0.9?'Білка достатньо':'Білка замало',s:Math.round(ap)+' г/день · ціль '+goal+' г · '+days,
        p:'Порівняно з твоєю ціллю на день. Запиши вагу тіла — тоді тут буде точніша оцінка: скільки грамів білка припадає на кілограм ваги.'});
    }
  }

  // 8. a plan week that takes longer than a week
  if(running){
    const wl=coachWeekLength(m);
    if(wl&&wl.days>=9)say({k:'warn',code:'weeklong',t:'Тиждень плану триває '+coachDays(Math.round(wl.days)),s:'у середньому за останні тижні: '+wl.n,
      p:'План і всі норми сетів (MEV, MRV) розраховані на 7 днів. Коли одне коло тренувань займає '+coachDays(Math.round(wl.days))+', м’язи за тиждень отримують приблизно на '+Math.round((1-7/wl.days)*100)+'% менше сетів, ніж показує план. Або тренуйся частіше, або додай сетів, або обери план на меншу кількість днів.'});
  }

  // 9. what is left of the nutrition notes
  nc.filter(x=>x.k!=='bad').forEach(say);

  // 10. sets with no RIR. Asked for only where the lifter chose to log it.
  const allSets=fa.tot+fa.unrated;
  if((!ST.settings||ST.settings.effort!=='off')&&fa.unrated>=10&&fa.unrated>=allSets*0.3)
    say({k:'cool',code:'rirmissing',t:'RIR не записаний',s:fa.unrated+' із '+allSets+' сетів за 28 днів · тренувань: '+fa.unratedSess,
      p:'RIR — скільки повторів ще лишалось у запасі, коли сет закінчено. Для цих сетів його не вказано, тому застосунок не знає, наскільки важкими вони були. Через це він не рахує для них стимулюючі повтори, не бачить зайвих відмов і добирає вагу на наступний раз так, ніби все йшло точно за планом. Після сету торкнись кнопки RIR біля ваги — це одна секунда.'});

  // 11. muscles the plan leaves out, and muscles it trains once a week
  if(none.length)say({k:'cool',code:'nodirect',t:'Без прямих сетів у плані',s:none.map(x=>x.l).join(', '),items:none,
    p:'У плані на цей тиждень немає вправ, де ці м’язи — головні. Частину роботи вони отримують як помічники в інших вправах: наприклад, біцепс у тягах, трицепс у жимах. Цього досить, щоб тримати форму, але замало, щоб рости. Якщо так задумано — усе гаразд. Якщо хочеш ріст — додай для групи окрему вправу.'});
  if(once.length)say({k:'cool',code:'oncea',t:'Раз на тиждень',s:once.map(x=>x.l).join(', '),items:once,
    p:'Усі сети цих груп стоять в одному тренуванні. Останні з них ідуть уже на втомлений м’яз і дають менше. Якщо ті самі сети розкласти на два дні, м’яз двічі на тиждень отримує сигнал рости — зазвичай так виходить краще. Перенеси половину сетів на інший день плану.'});

  // 12. where the block stands
  if(m){
    const w=mesoWeek(m);
    if(mesoFinished(m))say({k:'cool',code:'blockdone',t:'Блок завершено',p:'Розвантаження позаду. Наступний блок починай знову з невеликої кількості сетів і додавай щотижня: м’яз росте від того, що навантаження піднімається, а не від того, що воно одразу максимальне.'});
    else if(isDeload(m,w))say({k:'cool',code:'deloadweek',t:'Тиждень розвантаження',p:'Легкий тиждень: половина сетів і повторів, вага як на першому тижні, а в другій половині тижня — половина ваги. Так тіло скидає накопичену втому. Це частина програми, а не пропуск: саме після такого тижня приходить результат.'});
    else{
      const r=rirFor(m,w), prog='зроблено тренувань: '+W.daysDone+' із '+W.dayCount;
      const how=r>0
        ?'Цього тижня закінчуй робочі сети, коли в запасі лишається ще '+coachReps(r)+' (RIR '+r+'). '
        :'Цього тижня робочі сети — до останнього повтору, який виходить чисто (RIR 0). У вправах, де штанга може притиснути — жим лежачи, присідання, — лиши 1 повтор у запасі. ';
      /* A plan run without a block has no last week and no deload to announce. */
      if(m.plain)say({k:'ok',code:'weekplain',t:'Тиждень '+w+' без блоку',s:'Ціль RIR '+r+' · '+prog,
        p:how+'Запас щотижня той самий. Розвантаження за розкладом немає: коли відпочити, вирішуєш ти.'});
      else if(w>=m.weeks)say({k:'cool',code:'weeklast',t:'Останній важкий тиждень блоку',s:'Ціль RIR '+r+' · '+prog,
        p:how+'Далі — тиждень розвантаження. Не додавай ще один важкий тиждень, навіть якщо йде добре: втома вже накопичена, і результат проявиться саме після відпочинку.'});
      else say({k:'ok',code:'weekof',t:'Тиждень '+w+' з '+m.weeks,s:'Ціль RIR '+r+' · '+prog,
        p:how+'Щотижня запас стає меншим, а вага або повтори трохи ростуть — так навантаження піднімається поступово.'});
    }
  } else {
    say({k:'warn',code:'noplan',t:'Немає активної програми',p:'Без програми ніхто не веде рахунок сетів, запасу і легких тижнів, а оцінка тижня можлива лише заднім числом. Обери програму на вкладці Тренування.'});
  }
  /* Most serious first; inside one level, the order the rules ran in. */
  return out.map((x,i)=>({x,i})).sort((a,b)=>(COACH_ORDER[a.x.k]-COACH_ORDER[b.x.k])||(a.i-b.i)).map(o=>o.x);
}
