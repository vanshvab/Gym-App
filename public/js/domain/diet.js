/* OVERHUMAN — diet model
   Phases, rates of change, macros, the weekly correction and the stops.
   Pure functions on plain objects: nothing in this file reads the store, the
   clock or the screen. nutrition.js hands it what was measured; this file
   says what follows from it, and why. NUTRITION.md gives the argument behind
   every number below and the page it was read on.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* What was read. Keys are quoted by the presets and the reasons below, so the
   screen can print the source beside the claim. Names stay as published. */
const DIET_SRC={
  nippardBulk:'Nippard — How To Bulk Like A Pro (Using Science)',
  nippardLean:'Nippard — How To Get Lean & Stay Lean Forever',
  nippardRecomp:'Nippard — How To Build Muscle And Lose Fat At The Same Time',
  nippardBreak:'jeffnippard.com — How To Approach Your Nutrition After A Training Break',
  mfV3:'MacroFactor — Expenditure V3 (Nuckols)',
  mfKB:'MacroFactor — knowledge base',
  mfBulk:'MacroFactor — How Fast To Gain Weight When Bulking (Nuckols)',
  mfCut:'MacroFactor — How Fast Should You Lose Weight When Cutting',
  mfBreaks:'MacroFactor — Are Refeeds and Diet Breaks All They Are Cracked Up To Be? (Trexler)',
  rpGain:'RP — How to choose an effective muscle gain phase',
  rpLoss:'RP — How to choose an effective fat loss phase',
  rpMaint:'RP — How to choose an effective maintenance phase',
  rpMinicut:'Israetel — All about Minicuts',
  rp10k:'RP — Insight from 10,000 Weight Loss Diets',
  garthe2011:'Garthe et al. 2011, Int J Sport Nutr Exerc Metab 21:97',
  garthe2013:'Garthe et al. 2013, Eur J Sport Sci 13:295',
  helms2023:'Helms et al. 2023, Sports Med Open 9:102',
  helms2014:'Helms, Aragon, Fitschen 2014, J Int Soc Sports Nutr 11:20',
  helmsProtein:'Helms et al. 2014, Int J Sport Nutr Exerc Metab 24:127',
  morton2018:'Morton et al. 2018, Br J Sports Med 52:376',
  iraki2019:'Iraki et al. 2019, Sports 7:154',
  murphy2022:'Murphy & Koehler 2022, Scand J Med Sci Sports 32:125',
  schoenfeld2018:'Schoenfeld & Aragon 2018, J Int Soc Sports Nutr 15:10',
  nnr2023:'Nordic Nutrition Recommendations 2023 — dietary fibre',
  ioc2023:'Mountjoy et al. 2023, IOC consensus statement on REDs, Br J Sports Med',
  fagerberg2018:'Fagerberg 2018, Int J Sport Nutr Exerc Metab 28:385',
  areta2021:'Areta, Taylor, Koehler 2021, Eur J Appl Physiol 121:1',
  trexler2021:'Trexler & Nuckols 2021, Stronger By Science — Body-Fat and P-Ratios',
  peos2021:'Peos et al. 2021, Med Sci Sports Exerc 53:1685 (ICECAP)',
  byrne2018:'Byrne et al. 2018, Int J Obes 42:129 (MATADOR)',
  roth2022:'Roth, Schoenfeld, Behringer 2022, Eur J Appl Physiol 122:1129',
  muller2015:'Müller et al. 2015, Am J Clin Nutr 102:807',
  cheuvront2013:'Cheuvront et al. 2013, Am J Clin Nutr 97:455',
  loucks1998:'Loucks & Thuma 2003, J Clin Endocrinol Metab 88:297 (energy availability and LH pulsatility)',
  lieberman2018:'Lieberman et al. 2018, Med Sci Sports Exerc 50:551',
  gallagher2000:'Gallagher et al. 2000, Am J Clin Nutr 72:694 (healthy body-fat ranges by sex and age)',
  morganBf:'Morgan — rippedbody.com, body-fat ranges for women (practice, no sources given)',
  hulmi2017:'Hulmi et al. 2017, Front Physiol 7:689 (DXA vs BIA vs calliper in the same women)'
};

/* Every constant of the model in one place. Nothing below is tuned by feel:
   each line has its paragraph in NUTRITION.md. */
/* Weeks after which the phase card offers to stop and review (S145). */
const DIET_REVIEW={cut:12,bulk:26};   // @source S145
const DIET={  // @source S01
  PROTEIN:{
    lo:1.6, hi:2.2,         // g/kg bodyweight: the plateau and the top of its interval [morton2018]
    base:2.0,               // what is asked for at maintenance and in a surplus
    cutLo:2.3, cutHi:3.1,   // g/kg of fat-free mass in a deficit [helmsProtein]
    cutNoFFM:2.2,           // g/kg bodyweight in a deficit when fat-free mass is unknown
    mealLo:0.4, mealHi:0.55 // g/kg per meal, at least four meals [schoenfeld2018]
  },
  FAT:{
    pct:0.25,               // of calories outside a deficit: the middle of 20-30 % [nippardBulk]
    pctCut:0.20,            // of calories in a deficit: the bottom of that range [nippardRecomp]
    perKg:0.5               // g/kg bodyweight, the absolute floor [iraki2019]
  },
  CARB:{thinPerKg:3},       // below this hard training tends to suffer [iraki2019]
  FIBRE:{perMJ:3},          // g per megajoule [nnr2023]; the daily least is per sex, below
  /* Energy availability: intake minus the cost of exercise, over fat-free
     mass. The number everyone quotes is 30, and the app used to put 30 on
     INTAKE — which is not the same thing, because the cost of exercise is not
     measured and was taken as zero. NUTRITION.md already knew this for a man:
     at 30 on intake with 300-400 kcal of training he is really at about 25.
     The same arithmetic is worse for a woman, because the same training
     calories divide by a smaller fat-free mass: about 24.

     So the two halves are separated. `ea` is the availability actually aimed
     at; `allowance` is what is set aside for training until the app measures
     it, and 5 kcal/kg of fat-free mass is the same 300-400 kcal assumption
     NUTRITION.md already makes. Intake floor = (ea + allowance) x mass, or,
     once exercise IS measured, ea x mass + exercise.

     For a man this is the same 30 on intake as before — nothing moves, the
     number simply gets an honest name. For a woman it becomes 35 on intake,
     which is what stops her being pushed to an availability of 24.

     Why the woman's target is 30 and not 45 or 35: in the zone model the IOC
     quotes (while warning it is not diagnostic) 45 is maintenance and fat
     loss is possible between 30 and 45. 30 is the bottom of that, and below
     it there is direct evidence of harm in women [loucks1998]. It is not a
     safe level — bone formation is already suppressed at 30, and risk rises
     across the whole range [lieberman2018] — it is the lowest that can still
     be defended for a deficit, and the stop text says exactly that rather
     than "safe". Sex not stated takes the woman's number: the same strictest
     reading dietFloor() already uses when fat-free mass is unknown. */
  EA:{allowance:5},
  LOOP:{
    /* Four weeks, not two. The question this answers came out of the cycle
       research but is not about cycles: `test/cycle.sim.js` runs the real
       engine over simulated lives and the longer window halves the scatter of
       the measurement for EVERYONE — 87 kcal a day down to 43 for someone
       with no cycle water at all, and the share of check-ins where the engine
       correctly says "on pace" goes from 61 % to 89 %. With a kilogram of
       cycle water it is the difference between a usable number and none:
       scatter 250 down to 43, and a third of check-ins claiming the weight
       disagrees with the food down to none.

       The cost everyone assumes — a slower answer to a real change — barely
       shows. When expenditure genuinely drops 200 kcal, the two windows are
       within a few kcal of each other from the second week on and converge
       by the sixth. It survives a realistic person too: intake wandering
       250 kcal a day with 200 of it never logged and the scale used four or
       five mornings a week, scatter is 126 against 82.

       minWindow is the shortest that still measures anything: a four-week
       window needs four weeks of weigh-ins, and a new lifter waiting a month
       for a first target is worse than a noisier first number. The window
       grows into place — see usableWindow() in nutrition.js. */
    window:28,              // days the expenditure is measured over
    minWindow:14,           // the shortest it falls back to while the log fills
    minDays:7,              // a correction is weekly, never more often
    settleDays:14,          // floor; the window in force wins when it is longer
    staleDays:35,           // a plan older than this is no longer a prior
    gainFloor:3,            // each new measurement counts for a third; the first three are a plain mean
    bound:0.04,             // the largest step, as a share of the planned expenditure
    big:0.10,               // a gap this large is worth a sentence of its own
    huge:0.15,              // a drop this large in two weeks is not physiology
    hugeSe:2.5,             // ...and it must clear the noise of the comparison too
    holdMax:2               // check-ins an unbelievable drop is held for before it is believed
  },
  BF:{staleDays:42},        // how old a body-fat estimate may be; the thresholds are per sex, below
  /* Everything that differs by sex, in one table.

     Body fat. The men's numbers are themselves practice rather than a
     threshold — NUTRITION.md says so outright. For women there is less: the
     population difference is 12-14 points [gallagher2000], the difference in
     essential fat about 8, and the only published rule for choosing between
     bulking and cutting is "add about eight to the men's numbers"
     [morganBf], which cites nothing but that difference. So: men 10/15/20,
     women 18/23/28, and the notes say it is practice in both cases. Sex not
     stated gets no thresholds at all and the notes that depend on them are
     not shown: advice with no data under it is the one thing this coach does
     not do.

     Worth keeping in view: in Hulmi 2017 the same women on the same day
     measured 12.7 % by DXA, 11.6 % by BIA and 18.3 % by calliper. Six or
     seven points between methods is more than the distance between any two
     sensible thresholds, so "body fat below N %" means little without the
     method named.

     Fibre. NNR 2023 asks at least 3 g per megajoule, which for adults means
     at least 25 g a day for women and 35 for men. The app had 25 for
     everyone — the women's figure applied silently to a man. The per-MJ rule
     only reaches 35 g at 2790 kcal, so on a cut at 2400 the engine was
     telling him 30 when NNR says 35. Sex not stated keeps 25: the floor only
     binds at low intake, and over-asking is worse than under-asking here. */
  SEX:{
    m :{ea:25, bf:{low:10, soft:15, hard:20}, fibre:35},
    f :{ea:30, bf:{low:18, soft:23, hard:28}, fibre:25},
    '':{ea:30, bf:null,                       fibre:25}
  },
  /* cutMax is the most weeks of a cut in a row, 12 for everyone (Ivan, 27 Dec:
     «12 тижнів це максимум по сушці»; it was a review mark at 16 from 21 Dec):
     at it the app goes over to maintenance (nutrition.js cutCapDue, S420).
     bulkReview 26 (Ivan, 21 Dec) stays a gentle offer to stop and review.
     From week 8 of a cut a diet break is offered (BREAK, S144). */
  LEN:{cutMax:DIET_REVIEW.cut, fastCutMax:6, bulkReview:DIET_REVIEW.bulk, maintAfterCut:2/3, maintMin:2, maintMax:4},   // weeks [rpLoss][rpMinicut][rpGain][rpMaint]; 2 to 4: S420
  MAINT_BAND:0.1,           // per cent of bodyweight a week that still counts as holding
  DEFICIT_HARD:500          // kcal a day past which lean mass stops being safe [murphy2022]
};

/* The per-sex row, for a sex that may be missing or may be anything. Missing
   is a real state and stays one: it is not quietly turned into a man, which is
   what the app did before by having one set of numbers. */
const dietSex=x=>DIET.SEX[x==='m'||x==='f'?x:''];

/* ---------- rates of change ----------
   A rate is a share of bodyweight per week, so it stays right as the weight
   moves. Each preset is a band, because the sources give bands; `pct` is the
   point inside it the targets are aimed at. Magnitudes only: the phase gives
   the sign. `rec` marks the one recommended for an intermediate-to-advanced
   natural lifter, and `why` is the argument for it as data.                */
const DIET_PRESETS={  // @source S141
  bulk:[
    {id:'slow',lo:0.06,hi:0.12,pct:0.10,weeks:16,n:'Обережний',
      cost:'Жир майже не додається, але й мʼязи можуть рости повільніше, ніж могли б. Приріст такий малий, що ваги підтвердять його не раніше ніж за місяць.',
      why:[{t:'MacroFactor називає 0,1% на тиждень обережним темпом для досвідчених: жиру майже немає, можлива рекомпозиція.',src:['mfBulk']}]},
    {id:'rec',lo:0.12,hi:0.23,pct:0.175,weeks:16,rec:true,n:'Рекомендований',
      cost:'Жир додається, але повільно: дві третини — три чверті приросту мають бути безжировою масою.',
      why:[
        {t:'Ніппард для середнього й просунутого рівня: 0,5–1% ваги на місяць, тобто 0,12–0,23% на тиждень.',src:['nippardBulk']},
        {t:'MacroFactor: «золота середина» для досвідчених — 0,15% на тиждень.',src:['mfBulk']},
        {t:'RP: 0,125–0,5% на тиждень, і що досвідченіший атлет, то ближче до нижньої межі.',src:['rpGain']},
        {t:'Швидший набір у тренованих дає жир, а не мʼязи: Garthe 2013, Helms 2023.',src:['garthe2013','helms2023']}]},
    {id:'fast',lo:0.23,hi:0.46,pct:0.35,weeks:12,n:'Агресивний',
      cost:'Жиру більшає в рази, мʼязів — ні. У Garthe 2013 швидша група набрала стільки ж безжирової маси, а жирова зросла на 15% проти 3%. У Helms 2023 швидкість набору пояснювала приріст жиру, а не мʼязів.',
      why:[{t:'Це темп Ніппарда для початківців: 1–2% ваги на місяць. Досвідченому атлетові він лишає жир, який потім доведеться зрізати.',src:['nippardBulk','mfBulk']}]}
  ],
  maintain:[
    {id:'hold',lo:0,hi:0.1,pct:0,weeks:null,rec:true,get n(){return t('food.kind_maintain')},
      cost:'Вага тримається в межах 0,1% на тиждень у будь-який бік. Ріст можливий, але повільніший, ніж у профіциті.',
      why:[{t:'Менше за 0,1% на тиждень у таблицях MacroFactor уже не рахується ні набором, ні сушкою.',src:['mfBulk','mfCut']}]}
  ],
  cut:[
    {id:'slow',lo:0.25,hi:0.5,pct:0.375,weeks:12,n:'Обережний',
      cost:'Мʼязи в найбільшій безпеці: дефіцит менший за 500 ккал на день. Ціна — час: 5% ваги забирають понад три місяці, довше, ніж варто тримати одну сушку.',
      why:[
        {t:'MacroFactor: 0,25% на тиждень — обережний темп, і саме на повільному кінці утримання мʼязів найнадійніше.',src:['mfCut']},
        {t:'Murphy і Koehler 2022: до дефіциту близько 500 ккал на день безжирова маса в середньому не втрачається.',src:['murphy2022']}]},
    {id:'rec',lo:0.5,hi:0.75,pct:0.6,weeks:8,rec:true,n:'Рекомендований',
      cost:'Жир іде помітно, мʼязи тримаються, якщо білок і тренування на місці. Сила може стояти — на сушці це норма, а не провал.',
      why:[
        {t:'Helms 2014: 0,5–1% ваги на тиждень, щоб зберегти мʼязи.',src:['helms2014']},
        {t:'Garthe 2011: на 0,7% на тиждень атлети втрачали жир і додавали безжирову масу; у швидшій групі, що йшла на 1,0%, — ні.',src:['garthe2011']},
        {t:'MacroFactor: 0,6–0,7% на тиждень, коли головне — зберегти мʼязи.',src:['mfCut']},
        {t:'RP: найбільше дієт доходить до кінця на 0,5–0,7% на тиждень.',src:['rp10k']}]},
    {id:'fast',lo:0.75,hi:1.0,pct:0.875,weeks:6,n:'Агресивний',
      cost:'Мʼязи під ризиком, сила падає, голод росте. У Garthe 2011 швидша група втратила менше жиру й не додала безжирової маси. Лише на короткий відрізок: до шести тижнів.',
      why:[{t:'Стеля RP — 1% на тиждень, і ніколи вище. Такий темп беруть для мінікату на 2–6 тижнів, не для довгої сушки.',src:['rpLoss','rpMinicut','nippardBreak']}]}
  ]
};
const DIET_KINDS=['bulk','maintain','cut'];
const DIET_KIND_N={get bulk(){return t('food.kind_bulk')},get maintain(){return t('food.kind_maintain')},get cut(){return t('food.kind_cut')}};
const dietKind=k=>DIET_KINDS.indexOf(k)>=0?k:'maintain';       // never a key off the prototype: the goal comes from the store
const dietSign=k=>k==='bulk'?1:(k==='cut'?-1:0);
const dietPresets=k=>DIET_PRESETS[dietKind(k)];
function dietPreset(kind,id){
  const list=dietPresets(kind);
  return list.find(p=>p.id===id)||list.find(p=>p.rec)||list[0];
}
/* Weeks in a month, for turning a weekly share into the monthly one the
   sources quote. */
const DIET_WK_MONTH=365.25/12/7;  // @source S141
const dietPerMonth=pct=>Math.round(pct*DIET_WK_MONTH*100)/100;
const dietKgWeek=(pct,weight)=>Math.round(pct/100*weight*1000)/1000;
const dietRound10=n=>Math.round(n/10)*10;
const dietFix=(n,d)=>{const k=Math.pow(10,d==null?1:d);return Math.round(n*k)/k};

/* A phase: what is being done, since when, how fast and for how long.
   `start` is null when nobody said when it began — a phase carried over from
   before the app knew about phases is not given an invented first day.     */
const maintWeeks=n=>Math.max(DIET.LEN.maintMin,Math.min(DIET.LEN.maintMax,Math.round(n*DIET.LEN.maintAfterCut)));
function dietNewPhase(kind,o){
  o=o||{}; kind=dietKind(kind);
  const p=dietPreset(kind,o.preset);
  let weeks=o.weeks===undefined?p.weeks:o.weeks;
  /* Maintenance after a cut: RP's two thirds of its length, held between two weeks (Nippard's break) and a month
     (Ivan, 27 Dec: of eight weeks «Дофіга», then «До місяця макс. Орієнтуйся на RP strength and Jeff Nippard»; S420).
     It is a suggestion: staying longer is always open. A cut of under two weeks is not a diet there is anything to recover from. */
  if(kind==='maintain'&&o.weeks===undefined&&o.afterCutWeeks>=2)
    weeks=maintWeeks(o.afterCutWeeks);
  return{id:o.id||null,kind,preset:p.id,pct:p.pct,start:o.start||null,
    weeks:weeks>0?Math.round(weeks):null,startW:o.startW>0?o.startW:null};
}

/* ---------- from expenditure to a calorie target ----------
   Expenditure plus the energy of the rate asked for. In a deficit the result
   is then held against the energy-availability floor, and the floor wins.  */

/* The floor: 30 kcal per kilogram of fat-free mass. Energy availability is
   intake minus the cost of exercise, over fat-free mass. The cost of exercise
   is not measured here, so it is taken as zero unless the caller has one — the
   most lenient reading, and the stop is still this strict. With no body-fat
   estimate the whole bodyweight stands in for fat-free mass: not a guess but a
   bound, and the strictest one there is.                                    */
/* Energy availability is per kilogram of FAT-FREE mass. Without a body-fat
   estimate the whole bodyweight used to stand in for it, which counts fat as
   muscle: for an 84 kg man that put the floor at 2520 kcal — above what an
   ordinary 0.5 %/week cut needs — so every cut without a body-fat figure
   quietly became a near-maintenance diet. A lean assumption takes its place
   (15 % for a man, 22 % for a woman): on the lean side on purpose, because a
   leaner guess means more fat-free mass and so a HIGHER floor — still the
   cautious direction, just not an impossible one. Sex unknown keeps the
   whole bodyweight, the strictest reading. */
const FFM_ASSUME={m:0.85,f:0.78};  // @source S11
function dietFloor(o){
  const known=o.ffm>0, assume=!known&&FFM_ASSUME[o.sex]?FFM_ASSUME[o.sex]:1;
  const mass=known?o.ffm:o.weight*assume, ex=o.exKcal>0?o.exKcal:0;
  const S=dietSex(o.sex);
  /* With the cost of exercise measured, the floor is the availability itself
     plus that cost. Without it, the allowance stands in — see DIET.EA. */
  const perKg=ex?S.ea:S.ea+DIET.EA.allowance;
  return{kcal:Math.round(perKg*mass+ex),perKg,ea:S.ea,known,assumed:!known&&assume<1,sex:o.sex||'',
    mass:dietFix(mass,1),ex:ex||null};
}
function dietTarget(o){
  const kind=dietKind(o.kind), sign=dietSign(kind), pct=Math.abs(o.pct||0);
  const perWeek=sign*o.weight*pct/100, delta=perWeek*KCAL_PER_KG/7, asked=o.tdee+delta;
  let kcal=dietRound10(asked), stop=null;
  if(sign<0){
    const fl=dietFloor(o);
    if(asked<fl.kcal){
      /* Never above what is burned: the floor limits a deficit, it does not
         turn a cut into a surplus. Room for less than 0.1 % a week is no room:
         by this model's own band that is maintenance, and it is called so. */
      const room=Math.max(0,o.tdee-fl.kcal), left=room*7/KCAL_PER_KG/o.weight*100, none=left<DIET.MAINT_BAND;
      kcal=none?dietRound10(o.tdee):Math.ceil(fl.kcal/10)*10;
      stop={code:none?'noroom':'ea',floor:fl.kcal,asked:Math.round(asked),known:fl.known,assumed:!!fl.assumed,mass:fl.mass,perKg:fl.perKg,ex:fl.ex,
        tdee:Math.round(o.tdee),room:Math.round(room),pct:none?0:dietFix(left,2)};
    }else if(kcal<fl.kcal)kcal=Math.ceil(fl.kcal/10)*10;       // rounding to ten is not a way under the floor
  }
  return{kcal,asked:Math.round(asked),perWeek:dietFix(perWeek,3),delta:Math.round(delta),stop};
}

/* ---------- macros ----------
   Protein is anchored and goes up in a deficit; fat has two floors and the
   higher one binds; carbohydrate takes what is left; fibre follows calories.
   Every figure comes back with the arithmetic that made it (`calc`), the
   reason for the rule (`text`) and the sources (`src`).                     */
function dietMacros(o){
  const P=DIET.PROTEIN, F=DIET.FAT, kind=dietKind(o.kind), w=o.weight;
  const kcal=dietRound10(o.kcal), meals=clamp(Math.round(o.meals)||4,2,8), why={};

  /* protein */
  let p, bind, k=null;
  /* The lifter's own choice of grams per kilogram, when the caller passed
     one; the engine's default otherwise. See PROT_LEVELS in nutrition.js. */
  const base=(o.perKg||P.base)*w;
  if(kind==='cut'&&o.ffm>0){
    /* Helms: 2.3-3.1 g per kg of fat-free mass, "scaled upwards with severity
       of caloric restriction and leanness". The review gives no formula; the
       position in the range here is the mean of two straight lines — rate of
       loss from 0.25 to 1 % a week, body fat from 20 down to 10 %. */
    /* How lean, as a share of the way from the top of the sensible range to
       the bottom of it. Those two ends are per sex, so a woman at 24 % is not
       read as the near-failure a man at 24 % would be. With no sex stated the
       men's ends are used here and only here, because this is a dial on
       protein rather than a sentence shown to anyone, and some number has to
       be picked; 0.5 already stands in when body fat is unknown. */
    const SB=dietSex(o.sex).bf||DIET.SEX.m.bf;
    const sev=clamp((Math.abs(o.pct||0)-0.25)/0.75,0,1), lean=o.bf>0?clamp((SB.hard-o.bf)/(SB.hard-SB.low),0,1):0.5;
    k=P.cutLo+(P.cutHi-P.cutLo)*(sev+lean)/2;
    if(k*o.ffm>=base){p=k*o.ffm;bind='ffm'}else{p=base;bind='bw'}
  }else if(kind==='cut'){p=(o.perKg||P.cutNoFFM)*w;bind='bwcut'}
  else{p=base;bind='base'}
  /* A level the person picked is the figure, not a floor under the engine's
     own: Ivan, 15 Dec, «Воно має працювати» — he chose his grams per kilogram
     and the plan counted the lean-mass rule instead. The engine's figure stays
     beside it as a note when it would ask for more (a target the person set
     is theirs: the app may warn, never overrule). */
  let engP=null;
  if(o.mine&&o.perKg>0){engP=Math.round(p);p=o.perKg*w;bind='mine'}
  p=Math.round(p);
  /* The arithmetic lines are keys with the numbers formatted for the
     language (audit N25: "2,6 г/кг × 83.3 кг" mixed a comma and a dot). */
  const F1=x=>fmtFix(x,1), F2=x=>fmtFix(x,2);
  const pBw=(perKg)=>t('food.calcPerKg',{perKg:F1(perKg),w:F1(w),g:p});
  if(bind==='mine'){
    why.p={calc:pBw(o.perKg),
      text:[t('food.protWhyMine',{perKg:F1(o.perKg)})],src:['morton2018']};
    if(engP>p)why.p.text.push(t(kind==='cut'?'food.protWhyMineCut':'food.protWhyMineLow',{g:engP}));
  }
  else if(bind==='ffm')why.p={calc:t('food.calcPerKgFfm',{perKg:F2(k),ffm:F1(o.ffm),g:p}),
    text:[t('food.protWhyFfm')],
    src:['helmsProtein']};
  else if(bind==='bw')why.p={calc:pBw(o.perKg||P.base),
    /* the g/kg the line above multiplies by, not a literal 2.0 (audit N5) */
    text:[t('food.protWhyBw',{perKg:F1(o.perKg||P.base)})],
    src:['helmsProtein','morton2018']};
  else if(bind==='bwcut')why.p={calc:pBw(o.perKg||P.cutNoFFM),
    text:[t('food.protWhyBwCut')],
    src:['helmsProtein','morton2018']};
  else why.p={calc:pBw(o.perKg||P.base),
    text:[t('food.protWhyBase',{perKg:F1(o.perKg||P.base)})],
    src:['morton2018','nippardBulk']};
  const meal=Math.round(p/meals);
  why.meal={calc:t('food.calcMeal',{g:p,n:meals,meal,perKg:F2(meal/w)}),
    text:[t('food.whyMeal')],
    src:['schoenfeld2018']};

  /* fat: a share of calories and an absolute floor, whichever is higher */
  const share=kind==='cut'?F.pctCut:F.pct, byPct=share*kcal/9, byKg=F.perKg*w;
  const f=Math.round(Math.max(byPct,byKg)), fBind=byPct>=byKg?'pct':'perkg';
  const fPct=()=>t('food.calcFatPct',{pct:Math.round(share*100),kcal:fmtNum(kcal),g:f});
  if(fBind==='perkg')why.f={calc:t('food.calcPerKg',{perKg:F1(F.perKg),w:F1(w),g:f}),
    text:[t('food.whyFatFloor')],src:['iraki2019']};
  else if(kind==='cut')why.f={calc:fPct(),
    text:[t('food.whyFatCut')],
    src:['nippardRecomp','helms2014']};
  else why.f={calc:fPct(),
    text:[t('food.whyFatBase')],
    src:['nippardBulk']};

  /* carbohydrate: the remainder */
  let c=Math.round((kcal-p*4-f*9)/4), over=0;
  if(c<0){over=-c*4;c=0}
  why.c={calc:t('food.calcCarb',{kcal:fmtNum(kcal),p4:fmtNum(p*4),f9:fmtNum(f*9),g:c,perKg:F1(c/w)}),
    text:[t('food.whyCarb')],
    src:['nippardBulk','iraki2019']};
  const thin=c/w<DIET.CARB.thinPerKg;
  if(thin)why.c.text.push(t('food.whyCarbThin',{perKg:fmtNum(DIET.CARB.thinPerKg)}));

  /* fibre: from calories, never under the day's least for the sex (NNR 2023:
     25 g for a woman, 35 g for a man). The text names the least that was
     applied, not a fixed 25 (audit N11). */
  const fibMin=dietSex(o.sex).fibre;
  const mj=kcal*4.184/1000, byMJ=Math.round(mj*DIET.FIBRE.perMJ), fib=Math.max(fibMin,byMJ);
  why.fib={calc:t('food.calcFib',{kcal:fmtNum(kcal),mj:F1(mj),per:fmtNum(DIET.FIBRE.perMJ),g:byMJ}),
    text:[t(fib>byMJ?'food.whyFibMin':'food.whyFib',{per:fmtNum(DIET.FIBRE.perMJ),min:fibMin})],
    src:['nnr2023']};

  return{kcal,p,f,c,fib,meals,meal,
    perKg:{p:dietFix(p/w,2),f:dietFix(f/w,2),c:dietFix(c/w,1),meal:dietFix(meal/w,2),pFFM:o.ffm>0?dietFix(p/o.ffm,2):null},
    bind:{p:bind,f:fBind,c:over?'none':'rest'},thin,over,why};
}

/* ---------- the weekly correction ----------
   The targets rest on a planned expenditure. Each week that plan is compared
   with what was measured and moved toward it. Three guards, one per way a
   two-week measurement goes wrong:

     memory   an ordinary measurement is noisier than expenditure is
              changeable, so only part of each gap is believed — a third,
              once the plan has three measurements behind it;
     bound    whatever the inputs, one check-in moves the plan by at most 4 %;
     hold     the plan is not moved DOWN on evidence that is not believable:
              the log says a clear deficit and the scale did not go down, or
              expenditure appears to have fallen by 15 % in a fortnight. Both
              are water or missing food far more often than physiology, and
              cutting food on them is the classic mistake. They are said out
              loud instead. Seen a third check-in running, they are believed.

   Nothing is ever held on the way up: raising food by a bounded step on a
   false signal costs a slower week; cutting it on one costs the diet.

   o.plan      {tdee,n,held} or null — what the targets rest on now
   o.measured  the measured expenditure, kcal a day
   o.se        its standard error from the scale's own scatter, kcal a day
   o.intake    mean logged intake over the window, kcal a day
   o.got       the realised rate, kg a week;  o.rateSe  its standard error
   o.daysIn    days since the phase began, null when unknown
   o.daysSince days since the plan was last judged, null when unknown
   Returns the new plan figures and `why`:
     first · stale · soon · settling · held · step · bounded · believed       */
function dietCorrect(o){
  const L=DIET.LOOP, plan=o.plan&&o.plan.tdee>0?o.plan:null;
  if(!(o.measured>0))return{tdee:plan?plan.tdee:null,step:0,why:'thin',n:plan?plan.n||1:0,held:plan?plan.held||0:0,gap:0,bound:0};
  if(!plan)return{tdee:o.measured,step:0,why:'first',n:1,held:0,gap:0,bound:0};
  if(o.daysSince!=null&&o.daysSince>L.staleDays)return{tdee:o.measured,step:0,why:'stale',n:1,held:0,gap:Math.round(o.measured-plan.tdee),bound:0};
  const P=plan.tdee, gap=o.measured-P, bound=P*L.bound, n0=plan.n||1, h0=plan.held||0;
  /* The plan is itself an average of measurements, so the comparison is
     noisier than the measurement alone. */
  const gapSe=(o.se||0)*Math.sqrt(1+1/Math.min(n0,L.gainFloor));
  const big=Math.abs(gap)>=Math.max(P*L.big,2*gapSe);
  const keep=why=>({tdee:P,step:0,why,n:n0,held:h0,gap:Math.round(gap),bound:Math.round(bound),gapSe:Math.round(gapSe),big});
  if(o.daysSince!=null&&o.daysSince<L.minDays)return keep('soon');
  /* The window has to lie inside the phase, so settling follows whatever
     window the measurement actually used, not a fixed fourteen. */
  if(o.daysIn!=null&&o.daysIn<Math.max(L.settleDays,o.window||L.window))return keep('settling');
  /* What the log and the plan together say the scale should have done. */
  const rs=o.rateSe||0, pred=o.intake>0?(o.intake-P)*7/KCAL_PER_KG:0;
  const contra=gap<0&&n0>=2&&o.got!=null&&pred<0&&pred<=-3*rs&&o.got>=-rs;
  const huge=gap<0&&-gap>=Math.max(P*L.huge,L.hugeSe*gapSe);
  const doubt=contra?'contra':(huge?'huge':null);
  if(doubt&&h0<L.holdMax)return Object.assign(keep('held'),{held:h0+1,doubt,big:true,pred:dietFix(pred,2)});
  const n=n0+1, gain=1/Math.min(n,L.gainFloor), want=gain*gap, step=clamp(want,-bound,bound);
  return{tdee:P+step,step:Math.round(step),why:doubt?'believed':(step!==want?'bounded':'step'),n,held:doubt?h0:0,
    gap:Math.round(gap),bound:Math.round(bound),gapSe:Math.round(gapSe),gain,big,doubt};
}

/* Where a miss in the rate came from. The energy balance is an identity, so
   the split is exact:  rate x 7700/7 = intake - expenditure. A miss in the
   rate is therefore the miss in intake minus the miss in expenditure — plus
   whatever the target itself was off by (a floor, a hand-set figure).
   Only the expenditure part ever moves the targets: eating over the target is
   something to be told about, not something to be charged for next week.   */
function dietAttribute(o){
  if(!(o.target>0)||!(o.planTdee>0))return null;
  const rate=(o.got-o.want)*KCAL_PER_KG/7, intake=o.intake-o.target, exp=o.tdee-o.planTdee;
  return{rate:Math.round(rate),intake:Math.round(intake),exp:Math.round(exp),rest:Math.round(rate-(intake-exp))};
}

/* ---------- is the phase on its rate ----------
   The realised rate against the preset's band. Inside the band is on pace;
   outside it by less than the scale's own noise is not a verdict.
   status: early · on · edge · fast · slow · wrong · up · down               */
function dietPace(o){
  const kind=dietKind(o.kind), p=dietPreset(kind,o.preset), sign=dietSign(kind), w=o.weight;
  const loPct=sign<0?-p.hi:(sign>0?p.lo:-DIET.MAINT_BAND), hiPct=sign<0?-p.lo:(sign>0?p.hi:DIET.MAINT_BAND);
  /* Judged in the figures that are shown: kilograms a week to two places.
     A verdict that the printed numbers do not bear out is worse than none. */
  const got=dietFix(o.rate,2), lo=dietFix(loPct/100*w,2), hi=dietFix(hiPct/100*w,2), se=dietFix(o.rateSe||0,2);
  const out={kind,preset:p.id,got,lo,hi,se,gotPct:dietFix(o.rate/w*100,2),loPct,hiPct,aim:dietFix(sign*p.pct/100*w,2)};
  out.settle=Math.max(DIET.LOOP.settleDays,o.window||DIET.LOOP.window);
  if(o.daysIn!=null&&o.daysIn<out.settle){out.status='early';return out}
  const off=got<lo?lo-got:(got>hi?got-hi:0);
  if(!off)out.status='on';
  else if(off<=se)out.status='edge';
  else if(sign===0)out.status=got>hi?'up':'down';
  else if(got*sign<-se)out.status='wrong';                  // the scale is going the other way
  else out.status=(sign>0?got>hi:got<lo)?'fast':'slow';
  return out;
}
/* The verdict in words, as one line of the kind the coach prints. */
function dietPaceLine(pc){
  if(!pc)return null;
  /* The band is read from its slow edge to its fast one, as the preset is. */
  const sg=n=>fmtSigned(n,2), cut=pc.kind==='cut';
  const seen=t('food.paceSeen',{got:sg(pc.got),lo:cut?sg(pc.hi):sg(pc.lo),hi:cut?sg(pc.lo):sg(pc.hi)});
  /* "Early" lasts as long as the phase keeps the model from judging: the
     window in force (28 days), not the "two weeks" it used to say (audit N10). */
  if(pc.status==='early')return{k:'cool',code:'early',t:t('food.paceEarlyT'),p:t('food.paceEarly',{n:pc.settle||DIET.LOOP.window})};
  if(pc.status==='on')return{k:'ok',code:'on',t:t('food.paceOnT'),p:seen};
  if(pc.status==='edge')return{k:'ok',code:'edge',t:t('food.paceEdgeT'),p:seen+' '+t('food.paceEdge')};
  if(pc.status==='wrong')return{k:'bad',code:'wrong',t:t(pc.kind==='bulk'?'food.paceWrongBulkT':'food.paceWrongCutT'),p:seen};
  if(pc.kind==='bulk')return pc.status==='fast'
    ?{k:'warn',code:'fast',t:t('food.paceBulkFastT'),p:seen+' '+t('food.paceBulkFast')}
    :{k:'warn',code:'slow',t:t('food.paceBulkSlowT'),p:seen};
  if(pc.kind==='cut')return pc.status==='fast'
    ?{k:'warn',code:'fast',t:t('food.paceCutFastT'),p:seen+' '+t('food.paceCutFast')}
    :{k:'warn',code:'slow',t:t('food.paceCutSlowT'),p:seen};
  return{k:'warn',code:pc.status,t:t(pc.status==='up'?'food.paceUpT':'food.paceDownT'),p:seen};
}

/* ---------- what the phase itself has to say ----------
   Length and body fat. These are the places the evidence is softest, and the
   words say so: a phase limit is a practice, not a threshold in physiology.
   o: kind, preset, weeksIn (null when the start is unknown),
      bf {pct,date,ageDays} or null, lastCut {weeks,daysAgo} or null          */
function dietPhaseFlags(o){
  /* B is null when no sex was stated, and then every note that rests on a
     body-fat threshold is skipped. That is deliberate: those thresholds are
     practice, they differ by about eight points between the sexes, and a note
     built on the wrong set is worse than no note. The other notes — length,
     the stale estimate, the missing estimate — do not depend on sex and are
     shown to everyone. */
  const out=[], kind=dietKind(o.kind), L=DIET.LEN, B=dietSex(o.sex).bf, SB=DIET.BF,
    wk=o.weeksIn, bf=o.bf&&o.bf.pct>0?o.bf:null;
  if(kind==='cut'){
    if(wk!=null&&wk>L.cutMax)out.push({k:'cool',code:'cutLong',t:t('food.flagCutLongT',{wk:wk}),
      p:t('food.flagCutLongP',{max:L.cutMax,min:L.maintMin,n:L.maintMax})});
    else if(wk!=null&&o.preset==='fast'&&wk>L.fastCutMax)out.push({k:'warn',code:'fastCutLong',t:'Агресивний темп довше шести тижнів',
      p:'Темп 0,75–1% на тиждень розрахований на короткий відрізок: у RP це мінікат на 2–6 тижнів. Далі — або повільніше, або підтримка.'});
    /* What the floor really stands on without an estimate: a lean build for
       a stated sex (FFM_ASSUME), the whole weight only when sex is not stated
       — the note used to say "the whole weight" to everyone (audit N4). */
    if(!bf)out.push(FFM_ASSUME[o.sex]
      ?{k:'warn',code:'noBodyFat',t:t('food.noBfT'),p:t('food.noBfAssumed',{lean:Math.round(FFM_ASSUME[o.sex]*100)})}
      :{k:'warn',code:'noBodyFat',t:t('food.noBfT'),p:t('food.noBfWhole')});
    /* The men's framing — "from here the cut costs muscle" — is the wrong
       first thing to say to a woman. What low body fat plus a deficit costs
       her first is the cycle and the bone, and the note says that instead and
       points at the cycle signal when one is being kept. */
    else if(B&&bf.pct<=B.low)out.push(o.sex==='f'
      ?{k:'warn',code:'bfLow',t:'Відсоток жиру '+dietFix(bf.pct,1)+'%: нижній край практичного діапазону',
        p:'На такому жирі в дефіциті першими платять цикл і кістка, а не мʼязи: утворення кісткової тканини пригнічується вже на доступності енергії 30 ккал на кг безжирової маси. Сповільни темп або перейди на підтримку. Якщо ведеш цикл — довший за 35 днів або три пропущені поспіль це той самий сигнал, тільки виміряний.'}
      :{k:'warn',code:'bfLow',t:'Відсоток жиру '+dietFix(bf.pct,1)+'%: далі сушка дорожчає',
        p:'Що менше жиру лишається, то більша частка втрати припадає на мʼязи. Сповільнюй темп або переходь на підтримку.'});
    if(o.lastCut&&o.lastCut.weeks>0&&o.lastCut.daysAgo!=null&&o.lastCut.daysAgo<7*L.maintMin)
      out.push({k:'warn',code:'maintShort',t:t('food.flagMaintShortT'),
        p:t('food.flagMaintShortP',{n:L.maintMin})});
  }
  if(kind==='bulk'){
    if(B&&bf&&bf.pct>=B.hard)out.push({k:'bad',code:'bfCeiling',t:'Відсоток жиру '+dietFix(bf.pct,1)+'%: верх розумного діапазону',
      p:'Ніппард радить триматися в межах 10–20%, RP — закінчувати набір до 15%. Чесний наступний крок — сушка, а не ще місяць набору. Доказів, що вище цієї межі мʼязи ростуть гірше, немає: межа практична — що далі за неї, то довша наступна сушка.'});
    else if(B&&bf&&bf.pct>=B.soft)out.push({k:'cool',code:'bfHigh',t:'Відсоток жиру '+dietFix(bf.pct,1)+'%: зона, де варто думати про сушку',
      p:'Ніппард: із 15–20% головною ціллю стає втрата жиру. RP радить закінчувати набір до 15%. Це порада з практики, а не доведений поріг.'});
    if(wk!=null&&wk>L.bulkReview)out.push({k:'cool',code:'bulkReview',t:t('food.flagBulkLongT',{wk:wk}),
      p:t('food.flagBulkLongP')});
  }
  if(bf&&bf.ageDays!=null&&bf.ageDays>SB.staleDays&&kind!=='maintain')out.push({k:'cool',code:'bfStale',t:'Оцінка відсотка жиру застаріла',
    p:t('food.bfStaleP')});
  return out;
}

/* ---------- what the diet means for training ----------
   Facts for the mesocycle engine, not actions: this file does not touch a
   plan. NUTRITION.md documents the shape under "Звʼязок із тренуваннями".

   recovery  full     maintenance or a surplus
             reduced  a deficit of up to 500 kcal a day
             low      a larger deficit, a rate past 0.75 % a week, or a target
                      sitting on the energy-availability floor
   ceiling   the volume landmark the plan should not climb past
   addSets   whether set progression should still add sets
   cutSets   always false: nothing read supports cutting volume because of
             the diet alone; a drop is for measured MRV, as it already is
   expect    progress | hold — what a good week of lifting looks like        */
function dietTraining(o){
  const kind=dietKind(o.kind), pct=Math.abs(o.pct||0), def=o.deficit>0?Math.round(o.deficit):null, why=[];
  let recovery='full', ceiling='mrv', addSets=true, expect='progress';
  if(kind==='cut'){
    const hard=(def!=null&&def>DIET.DEFICIT_HARD)||pct>0.75||!!o.atFloor;
    recovery=hard?'low':'reduced'; ceiling='mav'; addSets=!hard; expect='hold';
    why.push({t:'На сушці обʼєм тримають біля MEV і рідко набагато вище: відновлення обмежене.',src:['rpMinicut']});
    why.push({t:'Скорочувати обʼєм через саму дієту підстав немає: в огляді менший обʼєм ішов разом із більшою втратою безжирової маси.',src:['roth2022']});
    why.push({t:'Дефіцит забирає приріст мʼязів, але не сили: утримана вага на штанзі — ознака, що мʼязи на місці.',src:['murphy2022']});
    if(hard)why.push({t:'Дефіцит понад 500 ккал на день або темп понад 0,75% на тиждень: сети не додаю, просідання повторів спершу читаю як голод, а не як MRV.',src:['murphy2022','garthe2011']});
  }else if(kind==='maintain')why.push({t:'На підтримці відновлення повне, але ріст повільніший, ніж у профіциті.',src:['murphy2022']});
  else why.push({t:'У профіциті відновлення повне: обʼєм обмежує лише виміряний MRV.',src:['murphy2022']});
  return{phase:kind,pct:dietSign(kind)*pct,deficit:def,recovery,ceiling,addSets,cutSets:false,expect,why};
}
