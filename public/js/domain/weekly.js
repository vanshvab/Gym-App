/* OVERHUMAN — the week in review
   Layer rule: files under domain/ and core/ never touch the DOM.

   weeklyWeek(now)     which week is being reviewed: the current one from
                       Sunday 18:00 on (when the push says it is ready), the
                       one before it until then. Weeks start on Monday.
   weeklyFacts(ws)     everything the review may say, counted by rules from
                       the lifter's own records — numbers, muscle keys and
                       catalogue ids only. Too little data leaves a part out
                       rather than guessing at it:
         sessions  done (counted sessions) against the plan's days a week
         under/over/inRange   direct sets per muscle against its MEV / MRV
                              (the lifter's own landmarks when set, lm())
         lifts     best e1RM this week against the best of the four weeks
                   before, for catalogue movements trained in both
         bw        mean weigh-in this week against last week (2+ each)
         waist     the last tape this week against the last one before
         sleep     mean night this week against the 30 nights before (3+ / 10+)
         food      mean kcal and protein over finished, counted days (4+),
                   protein per kg of the week's mean weight
   weeklyTemplate(f)   the review with no AI: three lists — what worked, what
                       did not, the focus — each line a phrase and its figures.

   An AI may write the same three lists in its own words (data/ai-coach.js,
   worker/ai-coach.js); it is given these facts and nothing else, and a reply
   with a figure that is not in them is thrown away.                        */

const WEEKLY_READY_HOUR=18;
const WEEKLY_UP=1.01, WEEKLY_DOWN=0.97;

/* Monday of the week under review, as YYYY-MM-DD. `now` is a Date. */
function weeklyWeek(now){
  now=now||new Date();
  const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const dow=(d.getDay()+6)%7;                       // Monday 0 … Sunday 6
  d.setDate(d.getDate()-dow);
  const ready=dow===6&&now.getHours()>=WEEKLY_READY_HOUR;
  if(!ready)d.setDate(d.getDate()-7);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}

const weeklyR=(x,d)=>{const p=Math.pow(10,d==null?1:d);return Math.round(x*p)/p};

function weeklyFacts(ws){
  const we=addDays(ws,6), f={week:ws};
  const sess=ST.sessions.filter(s=>s.date>=ws&&s.date<=we);
  const m=ST.mesos.find(x=>x.active);
  f.sessions={done:sess.filter(sessionCounted).length,plan:m&&m.days&&m.days.length?m.days.length:null};

  /* Volume against the landmarks: only muscles that have them and were
     trained at all — a muscle left out on purpose is not "under MEV". */
  const v=volumeOf(sess).dir; f.under=[];f.over=[];f.inRange=0;
  Object.keys(MUS).forEach(k=>{
    const L=lm(k),n=v[k]||0; if(!L||L.opt||!(L.mev>0)||!n)return;
    if(n>L.mrv)f.over.push({m:k,v:n,mrv:L.mrv});
    else if(n<L.mev)f.under.push({m:k,v:n,mev:L.mev});
    else f.inRange++;
  });

  /* The lifts: catalogue movements trained this week and in the four before. */
  const prevFrom=addDays(ws,-28), best={};
  ST.sessions.forEach(s=>{
    if(s.date<prevFrom||s.date>we)return;
    const cur=s.date>=ws;
    (s.entries||[]).forEach(en=>{
      if(!CAT.some(e=>e.id===en.exId)||!workSets(en).length)return;
      const t=topSet(en,s.date); if(!t||!(t.e1rm>0))return;
      const b=best[en.exId]||(best[en.exId]={now:0,prev:0});
      if(cur)b.now=Math.max(b.now,t.e1rm); else b.prev=Math.max(b.prev,t.e1rm);
    });
  });
  f.lifts=Object.keys(best).filter(id=>best[id].now>0&&best[id].prev>0)
    .map(id=>({ex:id,prev:weeklyR(best[id].prev),now:weeklyR(best[id].now)}))
    .sort((a,b)=>Math.abs(b.now/b.prev-1)-Math.abs(a.now/a.prev-1)).slice(0,6);

  /* Bodyweight: the week's weigh-ins against last week's. */
  const kg=(a,b)=>ST.profile.bw.filter(x=>x.date>=a&&x.date<=b&&+x.kg>0).map(x=>+x.kg);
  const bn=kg(ws,we), bp=kg(addDays(ws,-7),addDays(ws,-1));
  f.bw=bn.length>=2&&bp.length>=2?{now:weeklyR(avg(bn)),prev:weeklyR(avg(bp))}:null;

  const ms=(ST.profile.ms||[]).filter(r=>+r.waist>0).sort((a,b)=>a.date<b.date?-1:1);
  const wn=ms.filter(r=>r.date>=ws&&r.date<=we).pop(), wp=ms.filter(r=>r.date<ws).pop();
  f.waist=wn&&wp?{now:weeklyR(+wn.waist),prev:weeklyR(+wp.waist)}:null;

  /* Sleep, in hours, from the watch: the week against the month before it. */
  const sn=typeof rcvMean==='function'?rcvMean('sleep',ws,we,3):null;
  const sp=typeof rcvMean==='function'?rcvMean('sleep',addDays(ws,-30),addDays(ws,-1),10):null;
  f.sleep=sn!=null&&sp!=null?{now:weeklyR(sn/60),norm:weeklyR(sp/60)}:null;

  /* Food: finished, counted days of this week only. */
  const days=[];for(let i=0;i<7;i++){const d=addDays(ws,i);if(d>=today())break;const t=dayTotals(d);if(t.kcal>0&&dayCounted(d,t.kcal))days.push(t)}
  if(days.length>=4){
    const w=bn.length?avg(bn):(ST.profile.bw.length?+ST.profile.bw[ST.profile.bw.length-1].kg:0);
    const p=avg(days.map(x=>x.p));
    f.food={days:days.length,kcal:Math.round(avg(days.map(x=>x.kcal))),p:Math.round(p),
      pkg:w>0?weeklyR(p/w):null,goalKcal:ST.food.goals.kcal||null};
  } else f.food=null;
  return f;
}

/* ---------- the review with no AI ----------
   Each line is {t, v, items?}: a phrase from the dictionary and its figures,
   so the phrase is translated whole and the figures never are; `items` are
   per-muscle or per-lift rows, {m|ex, v}, a name beside its own figures. Most important
   first in each list; the focus is at most three things. */
const WEEKLY_GOAL_P=1.6;
function weeklyTemplate(f){
  const good=[],bad=[],focus=[];
  const S=f.sessions||{done:0,plan:null};
  if(!S.done){
    bad.push({t:'Цього тижня тренувань не записано',v:''});
    focus.push({t:'Почни з одного тренування — решта підлаштується',v:''});
    return{good,bad,focus};
  }
  if(S.plan){
    if(S.done>=S.plan)good.push({t:'Усі тренування тижня зроблено',v:S.done+' / '+S.plan});
    else bad.push({t:'Пропущено тренувань',v:(S.plan-S.done)+' / '+S.plan});
  } else good.push({t:'Тренувань за тиждень',v:String(S.done)});
  if(f.inRange)good.push({t:'Груп м’язів між MEV і MRV',v:String(f.inRange)});
  if(f.over.length)bad.push({t:'Сетів більше за MRV',v:'',items:f.over.map(x=>({m:x.m,v:x.v+' / '+x.mrv}))});
  if(f.under.length)bad.push({t:'Сетів менше за MEV',v:'',items:f.under.map(x=>({m:x.m,v:x.v+' / '+x.mev}))});
  const up=f.lifts.filter(x=>x.now>x.prev*WEEKLY_UP), down=f.lifts.filter(x=>x.now<x.prev*WEEKLY_DOWN);
  if(up.length)good.push({t:'Сила зросла',v:'',items:up.map(x=>({ex:x.ex,v:x.prev+' → '+x.now}))});
  if(down.length)bad.push({t:'Сила впала',v:'',items:down.map(x=>({ex:x.ex,v:x.prev+' → '+x.now}))});
  if(f.food&&f.food.pkg!=null){
    if(f.food.pkg>=WEEKLY_GOAL_P)good.push({t:'Білка достатньо, г на кг ваги',v:String(f.food.pkg)});
    else bad.push({t:'Білка замало, г на кг ваги',v:String(f.food.pkg)});
  }
  if(f.sleep){
    if(f.sleep.now>=f.sleep.norm-0.25)good.push({t:'Сон як зазвичай, годин',v:f.sleep.now+' / '+f.sleep.norm});
    else if(f.sleep.now<f.sleep.norm-0.5)bad.push({t:'Сну менше, ніж зазвичай, годин',v:f.sleep.now+' / '+f.sleep.norm});
  }
  /* Weight is only good or bad against the goal: down on a cut, up on a
     gain, either way within half a kilo when keeping. */
  if(f.bw){
    const g=ST.profile.goal, dw=f.bw.now-f.bw.prev;
    const fine=g==='cut'?dw<0:(g==='bulk'?dw>0:Math.abs(dw)<=0.5);
    (fine?good:bad).push({t:'Вага, середня за тиждень, кг',v:f.bw.prev+' → '+f.bw.now});
  }
  if(f.waist)good.push({t:'Талія, см',v:f.waist.prev+' → '+f.waist.now});

  if(f.over.length)focus.push({t:'Прибери кілька сетів у групах понад MRV',v:''});
  if(f.under.length)focus.push({t:'Додай по сету групам, яким бракує до MEV',v:''});
  if(S.plan&&S.done<S.plan)focus.push({t:'Заплануй усі тренування тижня в календарі',v:''});
  if(f.sleep&&f.sleep.now<f.sleep.norm-0.5)focus.push({t:'Лягай раніше перед важкими днями',v:''});
  if(f.food&&f.food.pkg!=null&&f.food.pkg<WEEKLY_GOAL_P)focus.push({t:'Додай порцію білка щодня',v:''});
  if(down.length)focus.push({t:'Там, де сила впала, перевір сон і їжу',v:''});
  if(!focus.length)focus.push({t:'Продовжуй як є: щоразу повтор або крок ваги',v:''});
  return{good:good.slice(0,4),bad:bad.slice(0,4),focus:focus.slice(0,3)};
}

/* What the AI is given: the facts as they are, nothing added. */
function weeklyRequest(f,lang){
  return{week:f.week,lang:lang==='en'?'en':'uk',facts:f};
}
