/* OVERHUMAN — when to eat

   WHAT THIS IS NOT. There is no anabolic window. The idea that a meal must
   land within half an hour of the last set does not survive the evidence:
   Schoenfeld, Aragon and Krieger (2013) found the effect disappears once
   total daily protein is matched, and the practical window around training
   is hours wide, not minutes. Anything here that pretended otherwise would
   be decoration pretending to be coaching.

   WHAT DOES HOLD UP, and is all this file encodes:

     - Distribution. Roughly 0.4 g of protein per kg of bodyweight per meal,
       four or five times across the waking day, beats the same total eaten
       in two sittings (Areta et al. 2013; Schoenfeld and Aragon 2018). So
       the windows are spread, and a gap longer than about five waking hours
       is worth seeing.
     - Proximity to training, loosely. Eating within a couple of hours
       either side of a session is sensible for performance and recovery and
       costs nothing. It is a preference, not a requirement.
     - Before sleep. Protein in the last hour or two before bed is used
       overnight (Res et al. 2012; Snijders et al. 2015). Worth marking.
     - Sleep itself. Eating in the hour before bed is fine for muscle and
       poor for sleep in people with reflux; a large meal right at lights-out
       is the one thing worth discouraging outright, and the only "avoid"
       this file ever draws.

   Everything is computed from what the person actually told us — when they
   wake, when they sleep, when they train, how many meals they eat — and
   never from a clock hour held to be good in itself. A window has a reason
   attached because a colour without a reason teaches nothing.

   Layer rule: files under domain/ and core/ never touch the DOM.             */

/* The kinds a window can be, worst to best, so a later rule can override an
   earlier one without the caller caring about order. */
const MW_RANK={off:-2,avoid:-1,none:0,ok:1,good:2,best:3};  // @source S142

/* The person names the anchors; the app proposes everything between them.
   Asking "when do you have breakfast" is a question someone can answer
   without thinking; asking them to design a feeding schedule is not. */
const MW_DEFAULTS={  // @source S142
  on:false,         /* off until asked for: an unexplained colour is noise */
  breakfast:true,   /* false = skips it, and the day starts at `first` anyway */
  first:8*60,       /* the first meal, in minutes from midnight */
  last:21*60,       /* the last one */
  sleep:23*60,      /* only to place the one discouraged hour */
  train:null        /* when training usually starts; null = unknown */
};

/* Reading the meal settings does not create them.

   This used to write the defaults into the state the first time any screen
   asked, which made simply opening the food tab look like a change: the
   sync saw a different state and believed there was something to send. A
   record nobody has filled in is read as the defaults and stored only when
   somebody actually answers something — mwEdit(). */
function mwState(){
  const s=ST.settings, m=s&&s.meal;
  if(!m)return mwFromDay(Object.assign({},MW_DEFAULTS));
  const out=Object.assign({},MW_DEFAULTS);
  for(const k in m)if(m[k]!==undefined)out[k]=m[k];
  return mwFromDay(out);
}
/* The hours come from My day (domain/day.js), today's part of it: the first
   and last meal, every meal time, sleep, and training when today is a
   training day. What stays here is how the plan is shown (on, breakfast). */
function mwFromDay(out){
  if(typeof dayFor!=='function')return out;
  const d=dayFor(today());
  out.first=d.meals[0];out.last=d.meals[d.meals.length-1];out.sleep=d.sleep;out.train=d.train;out.times=d.meals;
  out.restDay=d.train==null;
  return out;
}
/* The same record, attached and ready to be written to. */
function mwEdit(){
  const s=ST.settings||(ST.settings={});
  if(!s.meal)s.meal=Object.assign({},MW_DEFAULTS);
  else for(const k in MW_DEFAULTS)if(s.meal[k]===undefined)s.meal[k]=MW_DEFAULTS[k];
  return s.meal;
}
function mwOn(){return !!mwState().on}
function setMwOn(v){mwEdit().on=!!v;save()}
function setMwBreakfast(v){
  const s=mwEdit();
  s.breakfast=!!v;
  /* Dropping breakfast moves the first meal rather than leaving it at an
     hour the person just said they do not eat at. Midday is the usual
     answer and it stays editable. */
  if(!s.breakfast&&s.first<11*60)s.first=12*60;
  if(s.breakfast&&s.first>=11*60)s.first=8*60;
  save();
}
function setMwTime(k,v){
  const s=mwEdit();
  if(k!=='first'&&k!=='last'&&k!=='sleep'&&k!=='train')return;
  /* The hours are My day's; a fix offered on the meal screen writes there. */
  if(typeof dayEdit==='function'){
    const r=dayEdit(), p=dayIsWeekend(today())&&r.we?r.we:r.wk;
    if(v===null||v===''||v===undefined){save();return}
    const n=dayMin(v); if(n==null)return;
    if(k==='first')p.meals[0]=n; else if(k==='last')p.meals[p.meals.length-1]=n;
    else if(k==='sleep')p.sleep=n; else r.train.at=n;
    p.meals=dayPart(p).meals; save(); return;
  }
  if(v===null||v===''||v===undefined){if(k==='train')s.train=null;save();return}
  const n=Math.round(+v);
  if(!isFinite(n))return;
  s[k]=((n%1440)+1440)%1440;
  save();
}
function setMwSpread(v){mwEdit().spread=!!v;save()}

/* The eating day: from the first meal to the last, wrapping past midnight
   for anyone whose last meal is after it. Everything else is built on this,
   so there is one definition of "the day" rather than two. */
function mwAwake(st){
  const w=st.first, s=st.last;
  /* The same hour at both ends is not a day that lasts 1440 minutes, which
     is how this used to read it: it laid four meals across the clock and put
     two of them on the same reading, one at four in the morning. It is a
     window with no length, and the screen says so instead of inventing a
     day. The hours themselves are left as the person set them — the fix is
     theirs to make, and silently moving one would hide the mistake. */
  if(w===s)return[];
  return w<s?[[w,s]]:[[w,1440],[0,s]];
}
function mwIsAwake(st,min){
  return mwAwake(st).some(function(r){return min>=r[0]&&min<r[1]});
}
/* How long the person is awake, in minutes. */
function mwAwakeLen(st){
  return mwAwake(st).reduce(function(n,r){return n+(r[1]-r[0])},0);
}

/* The meals themselves: `n` of them, the first shortly after waking and the
   last before bed, evenly spaced through the waking day. Evenly, because
   that is the finding — not because a particular hour is special. */
function mwMeals(st,n){
  n=Math.max(2,Math.min(8,Math.round(n)||4));
  const len=mwAwakeLen(st);
  if(len<120)return [];
  /* The two the person gave are kept exactly: their breakfast is at the hour
     they said it is, not at the hour an even division would prefer. The rest
     are spread evenly between them. */
  /* My day names every meal: those are the times, not an even spread. */
  if(Array.isArray(st.times)&&st.times.length===n)return mwClearTraining(st,st.times.slice());
  const step=n>1?len/(n-1):0;
  const out=[];
  for(let i=0;i<n;i++)out.push(mwAt(st,Math.round(step*i)));
  return mwClearTraining(st,out);
}
/* Nobody eats while they are training.

   The spread above knows nothing about the session, so a meal can land on
   top of it — and did: a day of 08:30 / 13:00 / 17:30 / 22:00 with training
   at 17:30 put a meal at the exact minute the session started, labelled
   "closer to training, so there is something to work with". Eating at the
   moment you start is not eating before, and the advice contradicted
   itself on the screen.

   A meal inside the session, or within half an hour of its start, is moved
   to MW_PRE minutes before it — an hour and a half, which is long enough to
   sit and still be useful. If that would collide with the meal before it,
   the meal goes after the session instead. Only the middle meals move: the
   first and the last are the person's own hours and are never touched, and
   if the only colliding meal is one of those it is left where it is,
   because a plan that quietly overrides what somebody told it is worse
   than one that overlaps for an hour. */
const MW_PRE=90;       /* before the session  @source S142 */
const MW_SESSION=75;   /* how long a session is assumed to run  @source S142 */
/* Getting out of the gym, home, and something hot on a plate. The session
   ending is not the meal starting: showered, travelled, and either cooking
   or reheating is half an hour at the very least, and marking the hour the
   last set finishes told people to eat at a time they were on a bus. Every
   "after training" hour and every meal moved to after a session is measured
   from the end of the session PLUS this, so the two cannot drift apart. */
const MW_HOME=30;  // @source S142
const MW_AFTER=MW_SESSION+MW_HOME;   /* earliest a meal can really happen */
/* Protein in one sitting at which the meal stops being a meal and becomes a
   challenge. Not a physiological ceiling — there is none, and this file says
   so where it matters — but 60 g is ten eggs or 460 g of cottage cheese, and
   a plan built on sittings like that is a plan that gets abandoned by
   Wednesday. 50 g is the size it aims for when it suggests splitting. */
const MW_HEAVY_MEAL=60, MW_EASY_MEAL=50;  // @source S142
const MW_MINGAP=120;   /* meals no closer together than this  @source S142 */
function mwClearTraining(st,plan){
  const t=st.train;
  if(t==null||!isFinite(t)||plan.length<3)return plan;
  const rel=function(m){let d=m-t;if(d>720)d-=1440;if(d<-720)d+=1440;return d};
  for(let i=1;i<plan.length-1;i++){
    const d=rel(plan[i]);
    if(d<-30||d>MW_SESSION)continue;          /* clear of the session */
    const before=((t-MW_PRE)%1440+1440)%1440;
    const after=((t+MW_AFTER)%1440+1440)%1440;
    const okBefore=rel(before)-rel(plan[i-1])>=MW_MINGAP;
    const okAfter=rel(plan[i+1])-rel(after)>=MW_MINGAP;
    if(okBefore)plan[i]=before;
    else if(okAfter)plan[i]=after;
    /* Neither fits without crowding a neighbour — a six-hour eating window
       with three meals and a session in the middle has nowhere good to put
       one. It still moves. Two meals ninety minutes apart is tight and
       perfectly edible; a meal scheduled inside the session is not a meal
       at all, and telling somebody to eat while they are training is the
       worse of the two by a distance. */
    else plan[i]=before;
  }
  return plan;
}
/* A point `off` minutes into the waking day, as minutes from midnight. */
function mwAt(st,off){
  let left=off;
  const rs=mwAwake(st);
  for(let i=0;i<rs.length;i++){
    const len=rs[i][1]-rs[i][0];
    if(left<len)return (rs[i][0]+left)%1440;
    left-=len;
  }
  return st.last;
}

/* What belongs in a meal, where there is something true to say — and only
   there. Three claims get made about nutrient timing and only two of them
   survive contact with the evidence:

     carbs around training — real, but for the session, not for growth.
       Having something to work with helps the work; it does not add muscle
       on its own once daily totals match.
     dairy last — real. Casein digests slowly and protein taken in the
       hour before sleep is used overnight (Res et al. 2012; Snijders et
       al. 2015). Milk, cottage cheese, yoghurt, casein powder.
     fat and carbs "early in the day" — not real. There is no body
       composition finding behind it. It is not in this table, and the
       advice says so out loud rather than leaving the person to wonder
       why the app ignored it.                                             */
const MW_TIPS={
  protein:{t:'Білок',d:'Рівна доза білка. Решта — як зручно.'},
  carbs:{t:'Вуглеводи',d:'Ближче до тренування — щоб було чим працювати. На ріст це не впливає, на саме тренування — так.'},
  casein:{t:'Молочне',d:'Казеїн із молочного засвоюється повільно й працює вночі (Res та ін., 2012). Сир, йогурт, молоко, казеїн.'}
};

/* ---------- what to actually put on the plate ----------
   The cards above say the true thing and leave the person no better off:
   "an even dose of protein, the rest as you like", twice in a row, with no
   number on it — while the app knows the number and prints it three
   centimetres further down the same screen. Advice that cannot be acted on
   is decoration.

   So each meal carries its own amount and two or three ways to hit it. The
   amounts come from the person's own goals: protein per sitting from body
   weight, carbohydrate from the day's target divided by the meals. The
   foods are rounded to something a person would actually serve — 150 g of
   chicken, not 147.

   Per 100 g, from the composition tables the rest of the app uses:
     chicken breast, cooked      31 g protein
     eggs                        12.6 g protein (about 6.3 g an egg)
     cottage cheese              13 g protein — the Western tub, which is
                                 what is on the shelf here. Eastern-style
                                 tvorog runs 17-18 and would make this
                                 number flatter than the plate; the card
                                 prints the figure it used so the person can
                                 scale it to whatever their tub says.
     Greek yoghurt               10 g protein
     whey                        80 g protein (a 30 g scoop is about 24 g)
     rice, cooked                28 g carbohydrate
     oats, dry                   60 g carbohydrate
     banana                      23 g carbohydrate (a medium one about 27 g)
     bread                       49 g carbohydrate                          */
const MW_P100={chicken:31,egg:12.6,curd:13,yog:10,whey:80};  // @source S142
const MW_C100={rice:28,oats:60,banana:23,bread:49};  // @source S142
/* Rounded the way a person serves it: to 10 g for a weighed food, to a
   whole one for a thing you count. */
const mwServe=g=>Math.max(10,Math.round(g/10)*10);
function mwProteinWays(g){
  if(!(g>0))return '';
  const eggs=Math.max(1,Math.round(g/6.3));
  /* Chicken is given as cooked, because raw and cooked differ by a third
     and a person weighing the wrong one is 10 g of protein out. The cottage
     cheese carries the per-100 g figure it was worked out from: tubs vary
     from 11 to 18, and a number with no basis printed beside it cannot be
     checked or corrected. */
  return mwServe(g*100/MW_P100.chicken)+' г готової курки, '+
         eggs+' '+mwEggWord(eggs)+' або '+
         mwServe(g*100/MW_P100.curd)+' г сиру ('+MW_P100.curd+' г/100 г)';
}
/* "яйце / яйця / яєць" — the number decides the word, and getting it wrong
   is the kind of thing that makes an app feel machine-written. */
/* "5 прийоми" is not Ukrainian. Two, three and four take one ending and
   everything else takes another, and the app writes both numbers itself —
   so it has to decline them itself too. */
function mwMealWord(n){
  const a=n%10, b=n%100;
  if(a===1&&b!==11)return 'прийом';
  if(a>=2&&a<=4&&(b<10||b>=20))return 'прийоми';
  return 'прийомів';
}
function mwEggWord(n){
  const a=n%10, b=n%100;
  if(a===1&&b!==11)return 'яйце';
  if(a>=2&&a<=4&&(b<10||b>=20))return 'яйця';
  return 'яєць';
}
function mwCarbWays(g){
  if(!(g>0))return '';
  const bananas=Math.max(1,Math.round(g/27));
  /* Past three, bananas stop being a meal and start being a joke; bread is
     what somebody would really reach for at that size. */
  const third=bananas<=3
    ? bananas+' '+(bananas===1?'банан':'банани')
    : mwServe(g*100/MW_C100.bread)+' г хліба';
  return mwServe(g*100/MW_C100.rice)+' г вареного рису, '+
         mwServe(g*100/MW_C100.oats)+' г вівсянки або '+third;
}
/* The card for one meal, with its numbers. `o` carries what the day knows:
   bodyweight, the carbohydrate goal, how many meals. Anything missing is
   simply left unsaid — a number nobody gave is not invented. */
function mwTip(k,o){
  o=o||{};
  const base=MW_TIPS[k];
  if(!base)return null;
  /* The day's own protein goal, divided by the meals — NOT 0.4 g/kg.

     Those two numbers disagree, and the app was printing both on one
     screen: for 82 kg on a 175 g goal, the card said 33 g a meal while the
     target three centimetres below said 175 g a day. Four meals of 33 g is
     132 g. A person who followed the card missed their own target by 43 g
     every day, and nothing anywhere said which number to believe.

     0.4 g/kg is a floor for a single sitting, not a cap on the day: it is
     the per-meal dose Schoenfeld and Aragon suggest as a way of REACHING
     about 1.6 g/kg over four meals. Where the goal is higher than that —
     which it is on a cut, where protein goes up while calories come down —
     the meals have to carry the goal, not the floor. So the goal leads and
     0.4 g/kg stays as the fallback for somebody who has no goal set yet. */
  const fromGoal=(o.protein>0&&o.meals>0)?Math.round(o.protein/o.meals):0;
  const p=fromGoal||(o.bw>0?Math.round(o.bw*0.4):0);
  const c=(o.carbs>0&&o.meals>0)?Math.round(o.carbs/o.meals):0;
  if(k==='protein'&&p)
    return{t:base.t,d:'≈'+p+' г білка: '+mwProteinWays(p)+'. Решта — як хочеш.'};
  if(k==='carbs'&&(c||p))
    /* "plus N g protein" double-counted: 160 g of oats already carries
       about 21 g of it. The card asks for the meal's protein TOTAL and
       lets the carbohydrate it names count towards it. */
    return{t:base.t,d:(c?'≈'+c+' г вуглеводів: '+mwCarbWays(c)+'. ':'')+
      (p?'Білка — ті самі ≈'+p+' г; крупа трохи його дає. ':'')+
      'Щоб було чим тягнути.'};
  if(k==='casein'&&p)
    return{t:base.t,d:'≈'+p+' г білка з молочного: '+mwServe(p*100/MW_P100.curd)+
      ' г сиру ('+MW_P100.curd+' г/100 г) або '+mwServe(p*100/MW_P100.yog)+' г грецького йогурту. '+
      'Молочне перетравлюється повільно, тож годує мʼязи вночі. Виграш малий, але дармовий.'};
  return base;
}
function mwNear(a,b,within){let d=Math.abs(a-b);if(d>720)d=1440-d;return d<=within}

/* The whole day as 24 hours, each with a kind and the reason for it. This is
   what the screen draws and what a reminder is scheduled from, so there is
   one answer rather than two that can drift apart. */
function mealWindows(opt){
  opt=opt||{};
  const st=mwState();
  const meals=opt.meals||(typeof mealsPerDay==='function'?mealsPerDay():4);
  const train=opt.train!==undefined?opt.train:st.train;
  const out=[];
  for(let h=0;h<24;h++)out.push({hour:h,kind:'none',why:'',tip:''});

  const tip=function(h,k){const i=((h%24)+24)%24;if(!out[i].tip)out[i].tip=k};
  const put=function(h,kind,why){
    const i=((h%24)+24)%24, cur=out[i];
    if(MW_RANK[kind]>MW_RANK[cur.kind]||cur.kind==='none'){cur.kind=kind;cur.why=why}
  };

  /* Asleep hours are simply outside the day; they are not "bad". */
  for(let h=0;h<24;h++)if(!mwIsAwake(st,h*60+30))out[h].kind='off';

  /* The planned meals. Each carries what is worth putting IN it, where
     there is something true to say — see MW_TIPS. */
  const plan=mwMeals(st,meals);
  plan.forEach(function(m,i){
    tip(Math.floor(m/60),
      i===plan.length-1?'casein'
      :(train!=null&&isFinite(train)&&mwNear(m,train,150))?'carbs'
      :'protein');
    put(Math.floor(m/60),'good',
      i===0?(st.breakfast?'Сніданок — твоя власна година':'Перший прийом — твоя власна година')
      :i===plan.length-1?'Останній прийом — білок на ніч, трохи в плюс'
      /* "every 4.5 h" is precision the evidence does not have. Areta 2013
         found four doses three hours apart beat two and eight; nothing
         supports one spacing over another to the half hour. */
      :'Рівно через '+mwGapWord(plan)+'. Хвилина в хвилину не треба');
  });

  /* Around training, loosely.

     The hour before is the hour before the first set. The hours after are
     counted from the END of the session and then from being home with
     something hot — not from the hour it started, which is what this used
     to do: a session at 17:30 runs to about 18:45, and the hour after it
     was marked 18:00, in the middle of the work. Add getting out, home and
     a pan on, and the earliest hour anybody really eats is well past 19. */
  if(train!=null&&isFinite(train)){
    const t=Math.floor(train/60);
    /* The grid is whole hours and a session is not, so the hour holding the
       earliest realistic meal can still have the last sets in it: a 06:00
       session ends at 07:15, home and fed from 07:45, and the hour "07" —
       which is where that falls — is half training. Take the next hour
       whenever the one found still overlaps the session, and only then. */
    let hs=Math.floor((train+MW_AFTER)/60)*60;
    if(hs<train+MW_SESSION)hs+=60;
    const back=hs/60;
    tip(t-1,'carbs'); tip(back,'carbs');
    /* The meal itself is placed MW_PRE (90 min) before the session, so
       saying "an hour before" described something the app was not doing —
       and an hour is tight for a meal this size anyway. */
    put(t-1,'best','За 1–2 години до залу — щоб були сили');
    put(back,'best','Після залу й дороги додому. Бігти з роздягальні не треба');
    put(back+1,'best','Після залу й дороги додому. Бігти з роздягальні не треба');
  }

  /* The one thing worth discouraging: a full meal at lights-out. Not for
     muscle — for sleep. It is the last hour the person is AWAKE, not the
     hour the alarm says they are asleep: at 23:00 bedtime that is 22:00,
     and marking 23:00 marked an hour nobody is in.
     It never overrides a planned meal, because eating then is fine — it is
     eating HEAVILY then that costs sleep. */
  const lastAwake=Math.floor((((st.sleep-1)%1440)+1440)%1440/60);
  /* This marker and the dairy meal above it used to contradict each other:
     one said eat protein before sleep, the other said do not eat in the last
     waking hour. Res 2012 dosed casein THIRTY MINUTES before sleep, and a
     tub of cottage cheese is not a heavy meal. What costs sleep is volume,
     so that is what the marker now names — and the evidence behind even
     that is observational, so it says "rather" and not "spoils". */
  put(lastAwake,'avoid','Наїдатися перед самим сном — зіпсуєш сон, а не наростиш мʼязи. Сир чи йогурт — спокійно');

  return out;
}
/* "3 год" — the spacing the plan actually came out at, said once rather than
   recomputed in the reason of every meal. */
function mwGapWord(plan){
  if(plan.length<2)return '3 год';
  let gap=plan[1]-plan[0]; if(gap<0)gap+=1440;
  /* A range of whole hours, not one decimal. "Every 4.5 h" is precision
     nothing supports: Areta 2013 found four doses three hours apart beat
     two and eight, and no finding separates four hours from five. A decimal
     point makes a rough spacing look like a prescription. */
  const hrs=gap/60, lo=Math.floor(hrs);
  if(hrs-lo<0.25)return lo+' год';
  if(hrs-lo>0.75)return (lo+1)+' год';
  return lo+'–'+(lo+1)+' год';
}

/* What to say about the plan the person just described. Advice, not rules:
   each line is something that changes what they would do, and nothing is
   said that the evidence does not carry. Silence is a valid answer — a plan
   with nothing wrong with it gets no lecture. */
/* Whether the stated bedtime can be true at all.

   A person who eats from 08:30 to 22:00 does not go to bed at noon: the
   hour landed in the middle of their own eating day, which is the one
   thing a clock reading cannot be. It happens on a phone — the time wheel
   opens at 12:00 and a stray tap writes midday where midnight was meant,
   AM for PM — and until now the engine took it, planned around it and
   drew "Сон" on the rail between two meals without a word. Measured from
   the first meal, so a day that runs past midnight is judged the same way
   as one that does not. */
/* The same fault kept appearing in a different field, so it is checked in
   one place for all of them. Each returns the field it is about, so the
   screen can mark the row the person has to fix rather than making them
   guess which of four hours is the wrong one.

     sleep  — cannot land inside the eating day, or on its first meal.
     train  — cannot land between going to bed and the first meal. That is
              the only hour training truly cannot be: a late session after
              the last meal is unusual, not impossible, and is left alone.
     first,
     last   — cannot be the same hour. The engine read that as a day 1440
              minutes long and planned two meals onto the same clock
              reading, one of them at four in the morning.

   Everything is measured from the first meal, so a day that runs past
   midnight — a night shift — is judged by the same arithmetic and is not
   flagged for being unusual. */
function mwHourProblems(st){
  const out=[];
  if(!st||st.first==null||st.last==null)return out;
  const hh=function(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
  const off=function(m){return(((m-st.first)%1440)+1440)%1440};
  const len=off(st.last);

  if(len===0)out.push({f:'last',t:'Перший і останній прийом — одна година',
    d:'Постав різні години, інакше день виходить або нульовий, або цілодобовий, '+
      'і апка вирішувала б це за тебе. Зараз обидва стоять на '+hh(st.first)+'.'});

  const badSleep=len>0&&st.sleep!=null&&off(st.sleep)<len;
  /* The fix to offer: the same clock reading twelve hours round, when that
     lands outside the eating day — 12:00 meant as 00:00, 11 as 23. */
  let sleepFix=null;
  if(badSleep){const alt=(st.sleep+720)%1440;if(off(alt)>=len)sleepFix=alt}
  if(badSleep)
    out.push({f:'sleep',fix:sleepFix,t:'Сон стоїть посеред дня',
      d:'Указана година сну — '+hh(st.sleep)+
        ', а це середина твого харчового дня. '+
        (sleepFix!=null?'Мабуть, малось на увазі '+hh(sleepFix)+'. ':'')+
        'Часта плутанина з AM/PM: 12:00 PM — це полудень, а північ — 12:00 AM.'});

  /* Between bedtime and the first meal, measured the same way. */
  /* Judged against a bedtime that is itself wrong, training would be flagged
     for the sleep field's mistake — one error reported twice, the second
     time on the wrong row. */
  if(st.train!=null&&st.sleep!=null&&!badSleep){
    const ds=function(m){return(((m-st.sleep)%1440)+1440)%1440};
    const night=ds(st.first);
    if(night>0&&ds(st.train)>0&&ds(st.train)<night)
      out.push({f:'train',t:'Тренування стоїть на годину сну',
        d:'За цими налаштуваннями о '+hh(st.train)+' ти спиш — між '+hh(st.sleep)+' і '+hh(st.first)+
          '. Постав правильну годину, бо від неї рахуються прийоми навколо залу.'});
  }
  return out;
}
/* Kept as its own question because the timeline asks exactly it: may the
   bedtime be drawn on the rail? */
function mwSleepOk(st){
  return !mwHourProblems(st).some(function(p){return p.f==='sleep'});
}

function mealAdvice(opt){
  opt=opt||{};
  const st=mwState();
  const meals=opt.meals||(typeof mealsPerDay==='function'?mealsPerDay():4);
  const plan=mwMeals(st,meals);
  const out=[];
  if(!plan.length)return out;

  /* Said before anything else, because every other line on the screen is
     measured from these hours and one of them is impossible. */
  mwHourProblems(st).forEach(function(p){out.push({k:'warn',t:p.t,d:p.d,f:p.f,fix:p.fix})});

  let gap=plan.length>1?plan[1]-plan[0]:0; if(gap<0)gap+=1440;
  const bw=opt.bw||((ST.profile&&(ST.profile.bw||[]).length)?ST.profile.bw[ST.profile.bw.length-1].kg:0);

  /* Protein per sitting, from the day's own goal where there is one.

     This panel used to end "the dose beyond which protein synthesis no
     longer rises (Schoenfeld, Aragon, 2018)". The paper says no such thing.
     It offers 0.4 g/kg a meal over at least four meals as the arithmetic
     that REACHES a minimum of 1.6 g/kg a day, calls that daily figure "not
     ironclad or universal", notes that 2.2 g/kg over four meals comes to
     0.55 g/kg a meal, and closes by saying research is still needed "to
     quantify a specific upper threshold". Trommelen 2023 then fed 100 g
     against 25 g and found a larger response lasting past twelve hours.
     A ceiling the cited paper does not claim, contradicted by newer work,
     is the worst kind of line to put on a screen: it reads as settled. */
  const perMeal=(opt.protein>0)?Math.round(opt.protein/meals):(bw>0?Math.round(bw*0.4):0);
  if(perMeal>0)out.push({k:'info',
    t:'Приблизно '+fnum(perMeal)+' г білка за прийом',
    d:(opt.protein>0?('Це твоя денна норма '+fnum(opt.protein)+' г, поділена на '+meals+' прийоми. '):
       ('Приблизно 0,4 г на кілограм ваги, '+meals+' рази на день. '))+
      'Стільки за раз мʼязи точно пустять у діло. Більше теж не пропаде — ліміту, після якого зайве просто згорає, немає.'});

  /* When the arithmetic is right and the plan is not.

     220 g of protein over three meals is 73 g a sitting, which is twelve
     eggs or 560 g of cottage cheese in one go. Nothing is wrong with the
     number — the body will use it, and this file says so two lines up —
     but a person is not going to eat it, and a plan nobody eats is worse
     than no plan. So the objection is the honest one: not that it will be
     wasted, but that it is a lot of food. The gap warning already suggests
     more meals for a different reason entirely; this one has to say its
     own reason or it reads as the same complaint twice. */
  /* Both this and the spacing warning below end in "eat more often", and
     they used to arrive with different numbers — split into five, try four
     instead of three — on the same screen. Two reasons are worth stating
     twice; two answers are not. The count is worked out once here and both
     use it. */
  const heavy=perMeal>=MW_HEAVY_MEAL&&meals<8;
  let suggest=meals+1;
  if(heavy){
    const total=opt.protein>0?opt.protein:perMeal*meals;
    suggest=Math.max(suggest,Math.ceil(total/MW_EASY_MEAL));
  }
  if(suggest>8)suggest=8;
  if(heavy){
    const n=suggest;
    const each=Math.round((opt.protein>0?opt.protein:perMeal*meals)/n);
    out.push({k:'warn',t:'За раз виходить забагато їжі',
      d:'На один прийом випадає '+fnum(perMeal)+' г білка. '+mwProteinWays(perMeal)+
        ' за раз. Засвоїться й більше — ліміту немає, просто це важко зʼїсти. Розбий на '+n+
        ' '+mwMealWord(n)+': вийде по '+fnum(each)+' г на прийом.'+(gap>=5*60?' '+'Заодно скоротяться проміжки — зараз вони по '+mwGapWord(plan)+'.':'')});
  }

  /* It used to say "try 5 meals instead of 5" to anybody already eating five
     or more: the suggestion was capped at the current count instead of being
     raised past it. Advice that recommends what is already set reads as a
     bug, because it is one. Above eight there is nothing left to suggest, so
     the spacing is reported without a number to change. */
  /* Already said inside the warning above when that one fired: one answer,
     "eat more often", with both reasons, not two cards with it. */
  if(gap>=5*60&&!heavy){
    const more=suggest;
    out.push({k:'warn',
      t:'Проміжки по '+mwGapWord(plan)+' — довгувато',
      d:more<=8?('Спробуй '+more+' '+mwMealWord(more)+' замість '+meals+'. Так рівніше, і це трохи на твою користь.')
        :'Прийоми рознесені далеко один від одного. Рівніший розподіл трохи на твою користь, але більше прийомів уже не впхнути.'});
  }
  if(gap>0&&gap<2*60)out.push({k:'warn',
    t:'Прийоми майже впритул',
    d:'Менше двох годин між прийомами — окремий прийом майже нічого не дає. Краще рідше, але більші порції.'});

  /* Said before he asks why the app ignored half of what he had heard. */
  out.push({k:'info',
    t:'Коли що їсти',
    /* Each clause now carries the confidence its evidence actually has.
       Pre-training carbohydrate is worth something mainly when glycogen is
       low, the session is long, or it is trained fasted — "may help", not
       "makes sense" flatly. Pre-sleep casein rests on one borderline acute
       finding (Res 2012, about 22%, P = 0.05) that was not protein-matched
       in the follow-up, and a 2025 meta-analysis found no strength effect
       from day-versus-night timing: small, free, not a pillar. The third
       clause, which names what was deliberately left out, is the most
       useful line here and is untouched. */
    d:'Вуглеводи перед залом можуть додати сил на саме тренування — на ріст вони не впливають. Молочне на ніч дає трохи, і це безкоштовно. А «жири й вуглеводи зранку» — вигадка, тому цього тут немає.'});

  if(!st.breakfast)out.push({k:'info',
    t:'Сніданку немає — і це нормально',
    d:'Пропущений сніданок не шкодить росту, якщо денна норма білка й калорій набрана. Просто день коротший, тому порції більші.'});

  if(st.train!=null&&isFinite(st.train)){
    const near=plan.some(function(m){let d=Math.abs(m-st.train);if(d>720)d=1440-d;return d<=150});
    if(!near)out.push({k:'warn',
      t:'Навколо тренування порожньо',
      d:'Прийом за годину-дві до або після — питання самопочуття й сил, а не анаболічного вікна. Воно широке.'});
  /* A rest day in My day is not a missing answer: nothing to ask for. */
  }else if(!st.restDay)out.push({k:'info',
    t:'Вкажи час тренування',
    d:'Тоді години навколо нього теж будуть позначені. Без цього рушій їх не вигадує.'});

  let toBed=st.sleep-plan[plan.length-1]; if(toBed<0)toBed+=1440;
  if(toBed<60)out.push({k:'warn',
    t:'Останній прийом майже перед сном',
    d:'Білок перед сном — це добре (Res та ін., 2012). Щільна вечеря за кілька хвилин до вимкнення світла — ні, але через сон, а не через ріст.'});

  return out;
}

/* The gaps that run long. Five waking hours without protein is the thing
   worth seeing on a timeline; it is also the only "warning" here that is
   about muscle rather than about sleep. */
const MW_LONG=5*60;  // @source S142
function mealGaps(log,date,opt){
  const st=mwState();
  if(!mwOn())return [];
  const mins=(log||[]).filter(function(e){return e.date===date&&e.min!=null})
    .map(function(e){return e.min}).sort(function(a,b){return a-b});
  if(!mins.length)return [];
  const out=[];
  for(let i=1;i<mins.length;i++){
    const a=mins[i-1], b=mins[i];
    if(b-a>=MW_LONG&&mwIsAwake(st,a)&&mwIsAwake(st,b))
      out.push({from:a,to:b,hours:Math.round((b-a)/6)/10});
  }
  return out;
}

/* When a reminder should fire: the planned meals that have not been eaten
   near, in minutes from midnight. The screen and the scheduler both read
   this, so a reminder can never point at an hour the timeline did not mark.
   `near` is generous on purpose — a meal half an hour off plan is on plan. */
const MW_NEAR=75;  // @source S142
function mealReminders(log,date,opt){
  if(!mwOn())return [];
  const st=mwState();
  const meals=(opt&&opt.meals)||(typeof mealsPerDay==='function'?mealsPerDay():4);
  const eaten=(log||[]).filter(function(e){return e.date===date&&e.min!=null})
    .map(function(e){return e.min});
  return mwMeals(st,meals).filter(function(m){
    return !eaten.some(function(e){return Math.abs(e-m)<=MW_NEAR});
  });
}

if(typeof module!=='undefined'&&module.exports)
  module.exports={MW_DEFAULTS,MW_LONG,MW_NEAR,MW_TIPS,mwState,mwOn,setMwOn,setMwTime,setMwBreakfast,mealAdvice,
    mwAwake,mwIsAwake,mwAwakeLen,mwMeals,mwAt,mealWindows,mealGaps,mealReminders};
