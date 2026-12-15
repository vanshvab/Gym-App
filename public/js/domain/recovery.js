/* OVERHUMAN — recovery, read over time
   The watch's nights and days (ST.daily) put next to everything else the app
   knows: strength sessions, cardio, food, the diet goal. Three things come
   out of it:
     recoverySummary   a period (week, month, three months) per metric: the
                       average, the change against the period before it, the
                       best and the worst day
     recoveryPatterns  what the numbers say when they are read together —
                       each finding with its figures, what it means, what to do
     recoveryFocus     which metric is the weakest now, so the advice on the
                       screen starts with it
   Layer rule: files under domain/ and core/ never touch the DOM.

   What every finding holds itself to (the same rules as domain/coach.js):
     - it is said only when the data is there: RCV_PAIRS days in each group
       that is compared, and a difference large enough to be more than noise.
       Too little data is silence, not a guess;
     - it carries its numbers, so the reader can check it;
     - a difference between two groups of days is a coincidence until shown
       otherwise, and the text says "after such days", never "because of".   */

const RCV_KEYS=['sleep','hrv','rhr','bb','stress','steps'];
/* Which way is better: +1 higher, −1 lower. */
const RCV_BETTER={sleep:1,hrv:1,rhr:-1,bb:1,stress:-1,steps:1};
const RCV_SPAN={day:1,week:7,month:30,q:90};
const RCV_PAIRS=5;                 // days in each group before two groups are compared
const RCV_SHORT=360, RCV_LONG=420; // a short night, a full night, minutes
const RCV_LOOK=90;                 // days a pattern is looked for in

/* One metric of one day as a plain number, or null. Sleep is minutes asleep,
   Body Battery is the value on waking. */
function rcvVal(date,k){
  const d=(ST.daily||{})[date]; if(!d)return null;
  const v=k==='sleep'?(d.sleep&&d.sleep.total):(k==='bb'?(d.bb&&d.bb.wake):d[k]);
  if(v==null||!isFinite(v))return null;
  if((k==='sleep'||k==='steps'||k==='hrv'||k==='rhr')&&!(v>0))return null;
  return +v;
}
/* The days of [from,to] that have the metric. */
function rcvVals(k,from,to){
  const out=[];
  dailyDates().forEach(d=>{if(d<from||d>to)return;const v=rcvVal(d,k);if(v!=null)out.push({date:d,v:v})});
  return out;
}
function rcvMean(k,from,to,min){
  const v=rcvVals(k,from,to);
  return v.length>=(min||3)?avg(v.map(x=>x.v)):null;
}
/* The newest day with a night's reading on it: the periods are counted
   back from it, not from today — an archive imported a week ago still has a
   last week. */
function rcvAnchor(){
  const ds=dailyDates();
  for(let i=ds.length-1;i>=0;i--)if(['sleep','hrv','rhr','bb'].some(k=>rcvVal(ds[i],k)!=null))return ds[i];
  return null;
}
/* A period `off` steps back from the newest one, and the one before it. */
function recoveryPeriod(mode,off){
  const a=rcvAnchor(); if(!a)return null;
  const n=RCV_SPAN[mode]||1, to=addDays(a,-n*(off||0)), from=addDays(to,-(n-1));
  return{mode:mode,n:n,from:from,to:to,prevFrom:addDays(from,-n),prevTo:addDays(from,-1),first:dailyDates()[0],last:a};
}
/* Minutes as "7 год 5 хв". */
function rcvHM(min){
  min=Math.round(min); const h=Math.floor(min/60), m=min%60;
  return h?(h+' год'+(m?' '+m+' хв':'')):(m+' хв');
}
const rcvPct=x=>(x>=0?'+':'−')+Math.abs(Math.round(x))+'%';
const rcvSign=(x,d)=>(x>=0?'+':'−')+coachN(Math.abs(x),d==null?0:d);
/* A change too small to call a change: ten minutes of sleep, 3% of HRV, one
   beat, three points of Body Battery, two of stress, 5% of steps. */
function rcvFlat(k,a,b){
  const d=Math.abs(a-b);
  if(k==='sleep')return d<10;
  if(k==='hrv')return d<b*0.03;
  if(k==='rhr')return d<1;
  if(k==='bb')return d<3;
  if(k==='stress')return d<2;
  return d<b*0.05;
}

/* ---------- a period, metric by metric ---------- */
function recoverySummary(mode,off){
  const P=recoveryPeriod(mode,off); if(!P)return null;
  const need=Math.max(3,Math.round(P.n*0.3)), M=[];
  RCV_KEYS.forEach(k=>{
    const cur=rcvVals(k,P.from,P.to); if(!cur.length)return;
    const by={}; cur.forEach(x=>{by[x.date]=x.v});
    const series=[]; for(let i=0;i<P.n;i++){const d=addDays(P.from,i);series.push({date:d,v:by[d]==null?null:by[d]})}
    const a=avg(cur.map(x=>x.v)), prev=cur.length>=Math.min(need,3)?rcvMean(k,P.prevFrom,P.prevTo,need):null;
    const sorted=cur.slice().sort((x,y)=>(y.v-x.v)*RCV_BETTER[k]);
    let dir=0, good=0;
    if(prev!=null&&!rcvFlat(k,a,prev)){
      dir=a>prev?1:-1; good=dir*RCV_BETTER[k];
      /* More sleep is better up to nine hours; past that it is only more. */
      if(k==='sleep'&&dir>0&&prev>=540)good=0;
    }
    M.push({k:k,avg:a,prev:prev,delta:prev==null?null:a-prev,pct:prev?(a-prev)/prev*100:null,dir:dir,good:good,
      days:cur.length,series:series,best:sorted[0],worst:sorted[sorted.length-1]});
  });
  return Object.assign({metrics:M},P);
}

/* ---------- training, day by day ----------
   A training day is a counted strength session, a strength session a watch
   recorded, or half an hour of cardio. A walk is not one, and neither is a
   ten-minute ride to work: called training, they would leave no rest days to
   compare with. */
function rcvTraining(from,to){
  const days={}, day=d=>days[d]||(days[d]={sets:0,st:0,ca:0});
  ST.sessions.forEach(s=>{
    if(s.date<from||s.date>to)return;
    const n=countSets([s]);
    if(sessionCounted(s))day(s.date).st++;
    if(n)day(s.date).sets+=n;
  });
  actsIn(from,addDays(to,1)).forEach(a=>{
    if(a.type==='strength'){day(a.date).st++;return}
    if(a.type!=='walk'&&(+a.dur||0)>=30)day(a.date).ca++;
  });
  const out={days:days,n:0,st:0,ca:0,sets:0};
  Object.keys(days).forEach(d=>{const x=days[d];out.sets+=x.sets;out.st+=x.st;out.ca+=x.ca;if(x.st||x.ca)out.n++});
  return out;
}
/* How a session went against the one before it: the mean change, in percent,
   of the best estimated single across the lifts both sessions hold. Deload
   weeks and recovery entries are easy on purpose and are left out. */
function rcvSessionGains(from,to){
  const last={}, out=[];
  ST.sessions.slice().sort((a,b)=>a.date<b.date?-1:(a.date>b.date?1:(a.started||0)-(b.started||0))).forEach(s=>{
    const mm=s.mesoId&&(ST.mesos||[]).find(x=>x.id===s.mesoId);
    if(mm&&isDeload(mm,s.week))return;
    const g=[];
    (s.entries||[]).forEach(en=>{
      if(en.rec)return;
      const ws=workSets(en); if(!ws.length)return;
      const ctx={exId:en.exId,date:s.date};
      const v=Math.max.apply(null,ws.map(x=>e1rm(loadIn(x,ctx),x.reps,0)));
      if(!(v>0))return;
      const p=last[en.exId];
      if(p&&dayGap(p.d,s.date)<=21)g.push(clamp((v/p.v-1)*100,-10,10));
      last[en.exId]={v:v,d:s.date};
    });
    if(g.length>=2&&s.date>=from&&s.date<=to)out.push({date:s.date,gain:avg(g)});
  });
  return out;
}
/* Two groups of days and the mean of one metric in each; null until both
   groups hold RCV_PAIRS values. */
function rcvSplit(pairs,isA,isB){
  const a=pairs.filter(isA).map(p=>p.y), b=pairs.filter(isB).map(p=>p.y);
  if(a.length<RCV_PAIRS||b.length<RCV_PAIRS)return null;
  return{a:avg(a),b:avg(b),na:a.length,nb:b.length};
}
/* The lowest and the highest third of the days by x: for inputs that have no
   threshold of their own (calories, steps, stress). */
function rcvThirds(pairs){
  if(pairs.length<RCV_PAIRS*3)return null;
  const s=pairs.slice().sort((p,q)=>p.x-q.x), n=Math.floor(s.length/3);
  const lo=s.slice(0,n), hi=s.slice(s.length-n);
  return{lo:avg(lo.map(p=>p.y)),hi:avg(hi.map(p=>p.y)),xlo:avg(lo.map(p=>p.x)),xhi:avg(hi.map(p=>p.x)),n:n};
}
/* When the night began, in minutes of the local clock, with the hours after
   midnight counted on past 24:00 so that 23:30 and 00:30 are an hour apart. */
function rcvBed(date){
  const d=(ST.daily||{})[date], s=d&&d.sleep&&d.sleep.s; if(!s)return null;
  const t=new Date(s*1000), m=t.getHours()*60+t.getMinutes();
  return m<12*60?m+1440:m;
}
const rcvClock=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const RCV_WD=['Неділя','Понеділок','Вівторок','Середа','Четвер','Пʼятниця','Субота'];
const rcvDow=date=>new Date(date+'T00:00:00').getDay();

/* ---------- what the numbers say together ----------
   Returns up to five findings, most serious first:
     {id, k:'bad'|'warn'|'ok', w, t, p}
   t is the finding with its figures, p what it means and what to do.
   Kept between draws (stMemo, core/store.js): it walks every session's best
   sets and the whole watch history, ~60 ms of each Health draw on a phone. */
function recoveryPatterns(mode,off){
  return stMemo('recoveryPatterns',[mode,off],function(){return recoveryPatternsCalc(mode,off)}).map(function(x){return Object.assign({},x)});
}
function recoveryPatternsCalc(mode,off){
  let P=recoveryPeriod(mode,off); if(!P)return[];
  /* One day is not a period: a single night is read against the week it ends. */
  if(P.n<7)P=Object.assign({},P,{n:7,from:addDays(P.to,-6)});
  const out=[], say=x=>out.push(x), cut=ST.profile&&ST.profile.goal==='cut';
  const lookFrom=addDays(P.to,-(RCV_LOOK-1));
  const next=d=>addDays(d,1);

  /* 1. the period: load against recovery */
  const baseFrom=addDays(P.from,-30), baseTo=addDays(P.from,-1);
  const hv=rcvMean('hrv',P.from,P.to,Math.min(4,P.n)), hvB=rcvMean('hrv',baseFrom,baseTo,10);
  const rh=rcvMean('rhr',P.from,P.to,Math.min(4,P.n)), rhB=rcvMean('rhr',baseFrom,baseTo,10);
  const sl=rcvMean('sleep',P.from,P.to,Math.min(4,P.n));
  const sx=rcvMean('stress',P.from,P.to,Math.min(4,P.n)), sxB=rcvMean('stress',baseFrom,baseTo,10);
  const hd=hv!=null&&hvB?(hv-hvB)/hvB*100:null, rd=rh!=null&&rhB!=null?rh-rhB:null;
  const hrvLow=hd!=null&&hd<=-8, rhrHigh=rd!=null&&rd>=3;
  const offTxt=[hrvLow?'HRV на '+Math.abs(Math.round(hd))+'% нижче твоєї норми':'',
    rhrHigh?'пульс спокою на '+Math.round(rd)+' уд/хв вищий за твою норму':''].filter(Boolean).join(' і ');
  const T=rcvTraining(P.from,P.to), U=rcvTraining(addDays(P.from,-28),addDays(P.from,-1));
  const setsWk=Math.round(T.sets/P.n*7), usualWk=Math.round(U.sets/4);
  const sleepShort=sl!=null&&sl<390, stressHigh=sx!=null&&sxB!=null&&sx>=sxB+6;
  const lead=(hrvLow&&hd<=-15)||(rhrHigh&&rd>=6)?'bad':'warn';
  const other='алкоголь, застуда, що починається,'+(cut?' дефіцит калорій,':'')+' стрес поза залом';
  if((hrvLow||rhrHigh)&&(hd!=null||rd!=null)){
    if(!T.n){
      if(sleepShort)say({id:'noload',k:lead,w:100,
        t:'За '+coachDays(P.n)+' тренувань не було, а '+offTxt+'. Сон у середньому '+rcvHM(sl)+' — справа не в навантаженні, а в сні',
        p:'Це не втома від тренувань: їх не було. Тіло не відновлюється, бо мало спить. Ще кілька днів без залу нічого не змінять, а година сну змінить: лягай на годину раніше, і за 3–5 ночей показники повернуться до норми. Тренуватись можна, але без відмови.'});
      else if(stressHigh)say({id:'noload',k:lead,w:100,
        t:'За '+coachDays(P.n)+' тренувань не було, а '+offTxt+'. '+(sl!=null?'Сон у нормі ('+rcvHM(sl)+'). ':'')+'Стрес за годинником '+Math.round(sx)+' проти звичних '+Math.round(sxB),
        p:'Це не втома від тренувань: їх не було. Справа у стресі поза залом. Годинник рахує стресом усе, що тримає тіло в напрузі: роботу, нерви, кофеїн, алкоголь, хворобу. Легке тренування тут допомагає, а не шкодить: зроби його із запасом у 2–3 повтори.'});
      else say({id:'noload',k:lead,w:100,
        t:'За '+coachDays(P.n)+' тренувань не було, а '+offTxt+(sl!=null?'. Сон у нормі: '+rcvHM(sl):''),
        p:'Це не втома від тренувань: їх не було. І не недосип. Лишаються причини, яких годинник не бачить: '+other+'. Якщо за 3–4 дні не минає і є слабкість — це хвороба, а не втома: відпочинь. Якщо самопочуття добре — тренуйся за планом, але без відмови.'});
    } else if(usualWk>0&&setsWk>=usualWk*1.2&&setsWk-usualWk>=5){
      say({id:'heavy',k:lead,w:100,
        t:'Сетів '+setsWk+' на тиждень проти звичних '+usualWk+', і '+offTxt,
        p:'Це втома від навантаження: сетів стало на '+Math.round((setsWk/usualWk-1)*100)+'% більше, і тіло не встигає відновитись. Якщо це останній важкий тиждень блоку — так і задумано, далі розвантаження. Якщо ні — не додавай сетів наступного тижня, а якщо показники не повернуться за 5–7 днів, зроби розвантаження: половина сетів і легша вага.'});
    } else if(sleepShort){
      say({id:'sleepnotload',k:lead,w:100,
        t:'Навантаження звичне (сетів на тиждень: '+setsWk+'), а '+offTxt+'. Сон у середньому '+rcvHM(sl)+' — справа в сні, а не в тренуваннях',
        p:'Сетів стільки ж, скільки зазвичай, тож тренування тут ні до чого. Не зменшуй навантаження — додай сон: із 7–9 годинами ті самі сети відновлюються без проблем. Поки сон короткий, лишай у кожному сеті на 1 повтор більше в запасі.'});
    } else {
      say({id:'unexplained',k:lead,w:95,
        t:'Навантаження звичне'+(sl!=null?', сон у нормі ('+rcvHM(sl)+')':'')+', а '+offTxt,
        p:'Ні тренування, ні сон цього не пояснюють. Перевір те, чого годинник не бачить: '+other+'. Тренуйся за планом, але без відмови. Якщо так триває понад тиждень — зроби легкий тиждень: половина сетів.'});
    }
  } else if(sleepShort){
    say({id:'shortsleep',k:sl<RCV_SHORT?'bad':'warn',w:90,
      t:'Сон у середньому '+rcvHM(sl)+' за '+coachDays(P.n)+' — бракує '+rcvHM(RCV_LONG-sl)+' до того, що треба для відновлення',
      p:'HRV і пульс поки тримаються, але недосип накопичується: спершу падають повтори в останніх сетах, потім росте апетит'+(cut?', а на сушці разом із жиром починає йти мʼяз':'')+'. Мінімум для того, хто тренується, — 7 годин. Найпростіше — лягати на 30–40 хвилин раніше, а не вставати пізніше.'});
  } else if(hd!=null&&sl!=null&&T.n>=2){
    say({id:'coping',k:'ok',w:20,
      t:'Відновлення встигає за навантаженням: тренувань '+T.n+', HRV '+rcvPct(hd)+' до твоєї норми, сон '+rcvHM(sl),
      p:'За '+coachDays(P.n)+' показники тримаються у твоїй нормі. Навантаження тобі по силах: тренуйся за планом і додавай вагу або повтори, як він просить.'});
  }

  /* 2. the morning after a training day against the morning after a rest day */
  const LT=rcvTraining(lookFrom,P.to), trained=d=>{const x=LT.days[d];return !!(x&&(x.st||x.ca))};
  const mornings=k=>{const o=[];for(let i=0;i<RCV_LOOK-1;i++){const d=addDays(lookFrom,i),y=rcvVal(next(d),k);if(y!=null)o.push({d:d,y:y})}return o};
  if(LT.n>=RCV_PAIRS){
    const a=rcvSplit(mornings('hrv'),p=>trained(p.d),p=>!trained(p.d));
    if(a){
      const d=(a.a-a.b)/a.b*100;
      if(d<=-5)say({id:'aftertrain',k:d<=-12?'warn':'ok',w:d<=-12?70:30,
        t:'Після дня з тренуванням HRV наступного ранку '+Math.round(a.a)+' мс, після дня відпочинку — '+Math.round(a.b)+' мс ('+rcvPct(d)+')',
        p:d<=-12?'Таке падіння — багато. Тренування зараз важчі, ніж тіло встигає закрити за одну ніч. Перевір три речі: чи не йдеш до відмови в кожному сеті, чи не закінчуєш тренування пізніше ніж за 2–3 години до сну, чи їси після нього. Між двома важкими днями лишай день відпочинку.'
          :'Це нормальна реакція, а не проблема: тренування — це стрес, і за одну ніч тіло закриває його не повністю. Саме тому важкі дні на ті самі мʼязи не ставлять поспіль. Реагувати треба лише тоді, коли різниця переходить за 12%.'});
      else if(Math.abs(d)<3)say({id:'aftertrain',k:'ok',w:15,
        t:'Тренування не збивають твій HRV: '+Math.round(a.a)+' мс після дня з тренуванням і '+Math.round(a.b)+' мс після дня відпочинку',
        p:'Тіло закриває навантаження за одну ніч. Якщо прогрес у вправах зупиняється — запас для додаткових сетів у тебе є.'});
    }
  }

  /* 3. a short night against a full one: the same morning's readings */
  const nights=[];
  for(let i=0;i<RCV_LOOK;i++){const d=addDays(lookFrom,i),s=rcvVal(d,'sleep');if(s!=null)nights.push({d:d,s:s})}
  const nightSplit=k=>rcvSplit(nights.map(n=>({x:n.s,y:rcvVal(n.d,k)})).filter(p=>p.y!=null),p=>p.x<RCV_SHORT,p=>p.x>=RCV_LONG);
  const nb=nightSplit('bb'), nh=nightSplit('hrv'), nr=nightSplit('rhr');
  const bbHit=nb&&nb.b-nb.a>=8, hvHit=nh&&(nh.b-nh.a)/nh.b>=0.05, rhHit=nr&&nr.a-nr.b>=2;
  if(bbHit||hvHit||rhHit){
    /* The first reading that differs leads the sentence; the others follow it. */
    const hits=[];
    if(bbHit)hits.push(['Body Battery зранку',nb,'']);
    if(hvHit)hits.push(['HRV',nh,' мс']);
    if(rhHit)hits.push(['пульс спокою',nr,' уд/хв']);
    const h0=hits[0], n=h0[1].na;
    say({id:'shortnight',k:'warn',w:85,
      t:'Після ночей коротших за 6 годин '+h0[0]+' '+Math.round(h0[1].a)+h0[2]+', після ночей від 7 годин — '+Math.round(h0[1].b)+h0[2]+
        (hits.length>1?'. Те саме з іншими показниками: '+hits.slice(1).map(x=>x[0]+' '+Math.round(x[1].a)+' проти '+Math.round(x[1].b)+x[2]).join(', '):''),
      p:'Це ціна короткої ночі у твоїх власних цифрах. Таких ночей за 90 днів: '+n+'. У день після короткої ночі не йди на рекорд: роби план, але лишай на 1–2 повтори більше в запасі. А краще прибрати причину: подивись, що заважає лягти вчасно саме в ці дні.'});
  }

  /* 4. the night before a session against how the session went */
  const gains=rcvSessionGains(lookFrom,P.to).map(g=>({x:rcvVal(g.date,'sleep'),y:g.gain})).filter(p=>p.x!=null);
  const gs=rcvSplit(gains,p=>p.x<390,p=>p.x>=RCV_LONG);
  if(gs&&gs.b-gs.a>=1)say({id:'sleepstrength',k:'warn',w:80,
    t:'Після ночей від 7 годин сила на тренуванні '+rcvSign(gs.b,1)+'% до попереднього разу, після ночей коротших за 6 год 30 хв — '+rcvSign(gs.a,1)+'%',
    p:'Порівняно найкращий сет кожної вправи з тим самим сетом на попередньому тренуванні. Тренувань після довгої ночі: '+gs.nb+', після короткої: '+gs.na+'. Сон для тебе — це повтори й кілограми: перед найважчим тренуванням тижня він важить більше, ніж будь-яка добавка.'});

  /* 5. weekends, weekdays, and when the night begins */
  const wk=nights.filter(n=>{const w=rcvDow(n.d);return w===0||w===6}), wd=nights.filter(n=>{const w=rcvDow(n.d);return w>0&&w<6});
  let jetlag=false;
  if(wk.length>=6&&wd.length>=12){
    const bw=wk.map(n=>rcvBed(n.d)).filter(x=>x!=null), bd=wd.map(n=>rcvBed(n.d)).filter(x=>x!=null);
    const sw=avg(wk.map(n=>n.s)), sd=avg(wd.map(n=>n.s));
    if(bw.length>=6&&bd.length>=12&&avg(bw)-avg(bd)>=45){
      jetlag=true;
      say({id:'weekend',k:'warn',w:60,
        t:'У вихідні засинаєш у середньому о '+rcvClock(avg(bw))+', у будні — о '+rcvClock(avg(bd))+'. Різниця '+rcvHM(avg(bw)-avg(bd)),
        p:'Для тіла це як щотижня літати в інший часовий пояс і назад. У неділю ввечері заснути важко, у понеділок і вівторок сон коротший, а HRV нижчий. Тримай різницю до години: у вихідні лягай не пізніше ніж на годину після звичного часу, а вставай майже як у будні.'});
    } else if(sw-sd>=30){
      say({id:'weekend',k:'warn',w:55,
        t:'У будні сон '+rcvHM(sd)+', у вихідні — '+rcvHM(sw),
        p:'У будні сну бракує, а у вихідні тіло добирає своє. Борг так повністю не закривається: тренування серед тижня проходять на недосипі. Лягай у будні на 30 хвилин раніше — це дає більше, ніж довгий сон у суботу.'});
    } else if(sd-sw>=30){
      say({id:'weekend',k:'warn',w:55,
        t:'У вихідні сон '+rcvHM(sw)+', у будні — '+rcvHM(sd),
        p:'У вихідні сон коротший: зазвичай через пізній відбій. Понеділок тоді починається з недосипу. Якщо на початку тижня стоїть важке тренування — у неділю лягай як у будні.'});
    }
  }
  const byDow=[0,1,2,3,4,5,6].map(w=>{const v=[];for(let i=0;i<RCV_LOOK;i++){const d=addDays(lookFrom,i);if(rcvDow(d)===w){const y=rcvVal(d,'hrv');if(y!=null)v.push(y)}}return v});
  if(byDow.every(v=>v.length>=4)){
    const means=byDow.map(avg), low=means.indexOf(Math.min.apply(null,means));
    const rest=avg([].concat.apply([],byDow.filter((v,i)=>i!==low)));
    const d=(means[low]-rest)/rest*100;
    if(d<=-7)say({id:'weekday',k:'warn',w:50,
      t:RCV_WD[low]+' — день із найнижчим HRV: '+Math.round(means[low])+' мс проти '+Math.round(rest)+' мс в інші дні ('+rcvPct(d)+')',
      p:'Це HRV за ніч перед цим днем. Подивись, що буває напередодні: важке тренування, пізній відбій, алкоголь, щільна вечеря.'+(low===1||low===0?' Після вихідних найчастіше так дає збитий режим сну.':'')+' Якщо на цей день стоїть найважче тренування тижня — поміняй його місцями з легшим.'});
  }
  /* The bedtime's spread over the last 30 nights: the 10th to the 90th
     percentile, so one night out does not make a pattern. */
  if(!jetlag){
    const beds=[];for(let i=0;i<30;i++){const b=rcvBed(addDays(P.to,-i));if(b!=null)beds.push(b)}
    if(beds.length>=10){
      const m=avg(beds), sdv=Math.sqrt(avg(beds.map(b=>(b-m)*(b-m)))), s=beds.slice().sort((a,b)=>a-b);
      const lo=s[Math.floor((s.length-1)*0.1)], hi=s[Math.ceil((s.length-1)*0.9)];
      if(sdv>=60)say({id:'bedtime',k:'warn',w:45,
        t:'Час засинання плаває: '+rcvClock(lo)+'–'+rcvClock(hi)+', у середньому о '+rcvClock(m),
        p:'Тіло не знає, коли готуватися до сну, тому засинаєш довше, а глибокого сну менше, навіть коли годин стільки ж. Обери час відбою і тримай його в межах 30 хвилин, у вихідні теж. Сталий режим — найдешевший спосіб підняти HRV.'});
    }
  }

  /* 6. food against the next morning */
  const food=[];
  for(let i=0;i<RCV_LOOK-1;i++){
    const d=addDays(lookFrom,i), t=dayTotals(d);
    if(t.kcal>0&&dayCounted(d,t.kcal))food.push({d:d,kcal:t.kcal,p:t.p});
  }
  if(food.length>=RCV_PAIRS*3){
    const fh=rcvThirds(food.map(f=>({x:f.kcal,y:rcvVal(next(f.d),'hrv')})).filter(p=>p.y!=null));
    const fs=rcvThirds(food.map(f=>({x:f.kcal,y:rcvVal(next(f.d),'sleep')})).filter(p=>p.y!=null));
    const hHit=fh&&fh.xhi-fh.xlo>=300&&(fh.hi-fh.lo)/fh.hi>=0.05, sHit=fs&&fs.xhi-fs.xlo>=300&&fs.hi-fs.lo>=25;
    if(hHit||sHit){
      const x=hHit?fh:fs;
      say({id:'food',k:'warn',w:65,
        t:'Після днів, коли їжі менше (близько '+Math.round(x.xlo/10)*10+' ккал), '+(hHit?'HRV наступного ранку '+Math.round(fh.lo)+' мс':'сон '+rcvHM(fs.lo))+
          '. Після ситніших днів (близько '+Math.round(x.xhi/10)*10+' ккал) — '+(hHit?Math.round(fh.hi)+' мс':rcvHM(fs.hi)),
        p:cut?'На сушці це очікувано: коли калорій бракує, тіло відновлюється гірше, HRV нижчий, а сон чутливіший. Це плата за те, що йде жир, а не помилка. Що допомагає: не роби дефіцит більшим за план, більшість вуглеводів їж до і після тренування, а в дні найважчих тренувань їж ближче до підтримки. Якщо сила падає в кількох вправах одразу — дефіцит завеликий.'
          :'Мало їжі — гірше відновлення. Ти не на сушці, тож недоїдати немає сенсу: у дні тренувань їж не менше своєї цілі за калоріями, і вечерю не пропускай.'});
    }
    const w=trendAt(trendSeries(30),today());
    if(w>0&&!(hHit||sHit)){
      const low=1.6*w;
      const pp=rcvSplit(food.map(f=>({x:f.p,y:rcvVal(next(f.d),'hrv')})).filter(p=>p.y!=null),p=>p.x<low,p=>p.x>=low);
      if(pp&&(pp.b-pp.a)/pp.b>=0.07)say({id:'protein',k:'warn',w:40,
        t:'Після днів, коли білка менше '+Math.round(low)+' г, HRV наступного ранку '+Math.round(pp.a)+' мс, після решти днів — '+Math.round(pp.b)+' мс',
        p:'Збіг — ще не причина: у такі дні ти зазвичай і загалом їси менше. Але білок потрібен мʼязам щодня, а не в середньому за тиждень. Таких днів за 90 днів: '+pp.na+'. Дотягуй до '+Math.round(low)+' г у кожен із днів: додай порцію мʼяса, риби або кисломолочного сиру.'});
    }
  }

  /* 6b. caffeine late in the day against the night that follows (Rule E: the
     food log's caffeine through caffeineDay, late by the supplements' own
     rule, cafLate). Only logged days count, so a day without coffee is a day
     with none, not one nobody wrote down; said only when the nights after
     late days are shorter by CAF_SLEEP_DIFF minutes or more. */
  if(typeof caffeineDay==='function'){
    const cp=[];
    for(let i=0;i<RCV_LOOK-1;i++){
      const d=addDays(lookFrom,i), y=rcvVal(next(d),'sleep'); if(y==null)continue;
      const tk=dayTotals(d); if(!(tk.kcal>0)||!dayCounted(d,tk.kcal))continue;
      const c=caffeineDay(d);
      cp.push({late:c.lastMin!=null&&cafLate(c.lastMin,cafBed(d)),y:y});
    }
    const cs=rcvSplit(cp,p=>p.late,p=>!p.late);
    if(cs&&cs.b-cs.a>=CAF_SLEEP_DIFF)say({id:'caffeine',k:'warn',w:62,
      t:t('food.cafPatT',{a:rcvHM(cs.a),b:rcvHM(cs.b),h:CAF_SLEEP_GAP/60}),
      p:t('food.cafPatP',{n:cs.na,m:cs.nb,h:CAF_SLEEP_GAP/60})});
  }

  /* 7. a day's stress and steps against the night that follows */
  const dayPairs=(kx,ky)=>{const o=[];for(let i=0;i<RCV_LOOK-1;i++){const d=addDays(lookFrom,i),x=rcvVal(d,kx),y=rcvVal(next(d),ky);if(x!=null&&y!=null)o.push({x:x,y:y})}return o};
  const ss=rcvThirds(dayPairs('stress','sleep')), sh=rcvThirds(dayPairs('stress','hrv'));
  const ssHit=ss&&ss.xhi-ss.xlo>=8&&ss.lo-ss.hi>=25, shHit=sh&&sh.xhi-sh.xlo>=8&&(sh.lo-sh.hi)/sh.lo>=0.05;
  if(ssHit||shHit){
    const x=ssHit?ss:sh;
    say({id:'stress',k:'warn',w:58,
      t:'Після днів із високим стресом (у середньому '+Math.round(x.xhi)+') '+(ssHit?'сон '+rcvHM(ss.hi):'HRV '+Math.round(sh.hi)+' мс')+
        ', після спокійних днів ('+Math.round(x.xlo)+') — '+(ssHit?rcvHM(ss.lo):Math.round(sh.lo)+' мс'),
      p:'Стрес за годинником — це не лише нерви: кофеїн, алкоголь, хвороба і важке тренування теж його піднімають. Напружений день тягне за собою гіршу ніч, а гірша ніч — слабше тренування. У такий день зроби ввечері 10–15 хвилин спокійної прогулянки, не пий каву після обіду і не йди в залі до відмови.'});
  }
  const ps=rcvThirds(dayPairs('steps','sleep')), ph=rcvThirds(dayPairs('steps','hrv'));
  const big=x=>x&&x.xhi-x.xlo>=3000;
  if(big(ps)&&ps.hi-ps.lo>=25)say({id:'steps',k:'ok',w:35,
    t:'Після днів, коли кроків багато (близько '+Math.round(ps.xhi/100)*100+'), сон '+rcvHM(ps.hi)+'. Після малорухливих днів (близько '+Math.round(ps.xlo/100)*100+') — '+rcvHM(ps.lo),
    p:'Ходьба для тебе працює як снодійне: після активного дня сон довший. У дні без тренування добирай кроки прогулянкою — це допомагає відновленню і не забирає сил у мʼязів.'});
  else if(big(ph)&&(ph.lo-ph.hi)/ph.lo>=0.05)say({id:'steps',k:'warn',w:38,
    t:'Після днів, коли кроків багато (близько '+Math.round(ph.xhi/100)*100+'), HRV наступного ранку '+Math.round(ph.hi)+' мс. Після малорухливих днів (близько '+Math.round(ph.xlo/100)*100+') — '+Math.round(ph.lo)+' мс',
    p:'Дуже активні дні для тебе — теж навантаження, і тіло рахує їх разом із залом. Ходити менше не треба. Але напередодні найважчого тренування тижня не став рекорд із кроків, а довгий похід рахуй як тренування.'});

  /* 8. the last 30 days against the 30 before them, and against three months ago */
  const mo=k=>{const a=rcvMean(k,addDays(P.to,-29),P.to,10), b=rcvMean(k,addDays(P.to,-59),addDays(P.to,-30),10);
    return a==null||b==null?null:{a:a,b:b,old:rcvMean(k,addDays(P.to,-89),addDays(P.to,-60),10)}};
  const th=mo('hrv'), trr=mo('rhr'), ts=mo('sleep'), tx=mo('stress');
  const parts=[]; let better=0, worse=0;
  const note=(hit,good,text)=>{if(!hit)return;parts.push(text);if(good)better++;else worse++};
  if(th)note(Math.abs(th.a-th.b)/th.b>=0.05,th.a>th.b,'HRV '+Math.round(th.b)+' → '+Math.round(th.a)+' мс ('+rcvPct((th.a-th.b)/th.b*100)+')');
  if(trr)note(Math.abs(trr.a-trr.b)>=2,trr.a<trr.b,'пульс спокою '+Math.round(trr.b)+' → '+Math.round(trr.a)+' уд/хв');
  if(ts)note(Math.abs(ts.a-ts.b)>=20,ts.a>ts.b,'сон '+rcvHM(ts.b)+' → '+rcvHM(ts.a));
  if(tx)note(Math.abs(tx.a-tx.b)>=4,tx.a<tx.b,'стрес '+Math.round(tx.b)+' → '+Math.round(tx.a));
  if(parts.length){
    const far=th&&th.old?' Проти того, що було три місяці тому, HRV '+rcvPct((th.a-th.old)/th.old*100)+'.':'';
    if(worse&&!better)say({id:'trend',k:worse>=2?'bad':'warn',w:75,
      t:'За 30 днів відновлення погіршилось: '+parts.join(', '),
      p:'Порівняно останні 30 днів із попередніми 30.'+far+' Місяць — це вже не один поганий день. '+
        (cut?'Ти на сушці, і частина цього очікувана: що довше триває дефіцит, то важче тілу відновлюватись. Якщо сушка йде понад 8–12 тижнів — заплануй 1–2 тижні їжі на рівні підтримки, а сети тримай ближче до нижньої межі.'
          :'Найчастіше за цим стоїть одне з трьох: менше сну, більше сетів або стрес поза залом. Решта карток тут показує, що саме в тебе.')});
    else if(better&&!worse)say({id:'trend',k:'ok',w:25,
      t:'За 30 днів відновлення покращилось: '+parts.join(', '),
      p:'Порівняно останні 30 днів із попередніми 30.'+far+' Те, що ти робиш зараз, працює: тримай той самий режим сну і навантаження.'});
    else say({id:'trend',k:'warn',w:30,
      t:'За 30 днів показники розійшлись: '+parts.join(', '),
      p:'Порівняно останні 30 днів із попередніми 30.'+far+' Одне стало кращим, інше гіршим — однозначного висновку тут немає. Дивись на те, що погіршилось, і почни з нього.'});
  }

  const ORD={bad:0,warn:1,ok:2};
  return out.sort((a,b)=>(ORD[a.k]-ORD[b.k])||(b.w-a.w)).slice(0,5);
}

/* ---------- which metric is weakest now ----------
   The last 14 days up to `to`, each metric scored 0–3 (3 is worst): sleep
   and steps against what holds for everyone, HRV and resting pulse against
   the person's own 60 days before. The advice on the screen is put in this
   order. Metrics with no data are left out. */
function recoveryFocus(to){
  to=to||rcvAnchor(); if(!to)return[];
  const from=addDays(to,-13), bFrom=addDays(from,-60), bTo=addDays(from,-1), out=[];
  RCV_KEYS.forEach((k,i)=>{
    const v=rcvMean(k,from,to,3); if(v==null)return;
    const b=rcvMean(k,bFrom,bTo,10);
    let s=0;
    if(k==='sleep')s=v<360?3:(v<420?2:(v<450?1:0));
    else if(k==='hrv')s=b?((v-b)/b<=-0.10?3:((v-b)/b<=-0.05?2:0)):0;
    else if(k==='rhr')s=b!=null?(v-b>=5?3:(v-b>=3?2:0)):0;
    else if(k==='bb')s=v<25?3:(v<40?2:(v<55?1:0));
    else if(k==='stress')s=v>=50?3:(v>=40?2:(b!=null&&v-b>=6?1:0));
    else s=v<5000?2:(v<7500?1:0);
    out.push({k:k,score:s,v:v,base:b,i:i});
  });
  return out.sort((a,b)=>(b.score-a.score)||(a.i-b.i));
}
