/* OVERHUMAN — the menstrual cycle: what the person's own history says comes next

   Pure arithmetic over dates. No DOM, no storage, no network: the screen hands
   in the first days (and last days, and any tests or temperatures it holds)
   and gets back numbers it can draw. Nothing here is AI and nothing here is a
   diagnosis: every forecast is an estimate with its range, and the screen says
   so ("not for contraception or diagnosis").

   THE MODEL, and where each number comes from
   - A cycle is the gap from one first day to the next.
   - Gaps that are not cycles are left out of the average, never averaged in:
       under 15 days  — a second entry for the same bleed, or spotting;
       over 90 days   — months without logging (the Period Calendar
                        backup in test/fixtures/made has gaps of 314 and 125);
       a pregnancy    — the source marked it;
       ≥ 1.75 × the person's usual length — two cycles with the first day
                        between them not logged ('missed'). Usual is the
                        median of the others with 4+ cycles, the shortest of
                        them with 2–3, and 28 days with one (audit C5: first
                        days 10 May, 16 Jun, 22 Aug with 21 Jul not logged
                        gave 37 and 67, a range of months). A real long cycle in
                        a 28-day person (40) stays; a missed entry (56) goes.
                        The person can say it was one real cycle; then it
                        counts (`real` on its first day).
     A second first day less than 15 days after one is the same bleed: the
     cycle is counted from the first of them (audit C16).
     Every left-out gap keeps its reason, so the history can show it.
   - Next period = last first day + her usual length, and that length is
     learned (docs/science/cycle-prediction.md; measured by test/cycle.bench.js):
       · before any cycle of hers is known: 28 days and the whole normal span,
         24–38 days (FIGO 2018, Munro et al., Int J Gynecol Obstet 143:393) —
         the honest answer when nothing is known about this person;
       · from her first cycle on: the mean of her last 12 kept cycles, each
         weighted by recency (half-weight after 6 cycles), pulled toward the
         usual woman's 29 days. The usual woman counts as at most ONE of
         her cycles, shared out over the cycles she has, so the pull is
         strong after one cycle, slight after three and gone after twelve:
         a history that is truly long or short is believed;
       · the range is an 80 % prediction interval (Student t). Its spread is
         her own cycles' spread joined with what is typical for a woman
         (worth two cycles), and what is typical can only widen it: 28 and 31
         days give 4 days early to 5 late, not ±2 (audit F9), and cycles that
         scatter keep their own, wider range. Laid out on a ratio scale,
         because a cycle runs long far more often than short. Each side at
         least 2 days, never opening before day 15 and never past day 90 (a
         range has to be one a period could fall in; audit C5).
     Nothing here leaves the phone and nothing is learned from other people's
     records: "what is typical" is a handful of published figures (CYC_PRIOR).
     Phases and the fertile window from the calendar exist only when the
     cycles the forecast uses are steady: at least CYC.STEADY_MIN of them,
     shortest to longest no more than FLAG_SPREAD days apart (FIGO 2018) —
     the same cycles the forecast is made of, so a pause in logging cannot
     hide an irregular history (audit C1). A measured sign (LH, BBT) is drawn
     whatever the history.
   - Ovulation = cycle day (usual length − luteal phase). The luteal phase is
     the days after ovulation up to the day before the next first day: 12.4
     on average, 95 % of cycles 7–17 (Bull et al. 2019, npj Digit Med 2:83,
     612 613 cycles, where the follicular phase ENDS on the day of ovulation).
     So in a 28-day cycle it is day 16, the day LH testing finds most often
     too (Johnson 2018). Until 22 Dec this was "next first day − 12", which
     is day 17: one day late against the paper's own definition, 1.3 days
     late on the bench. Its range carries the period's range and ±3.
     Her own luteal phase is learned where she has measured it: every past
     cycle with a positive LH test or a temperature rise and a known next
     first day gives one length, and the 12.4 counts as one such cycle.
     A positive LH test in this cycle moves it to the day after the test (the
     surge comes 24–36 h before ovulation). A temperature shift by the
     three-over-six rule (three readings above the highest of the six before,
     the third at least 0.2 °C above it) confirms it after the fact: ovulation
     is put on the day before the first high reading.
   - Fertile window, from the calendar: the calendar rhythm method — first
     fertile day = shortest cycle − 18, last = longest cycle − 11 (WHO,
     Family Planning: A Global Handbook for Providers, calendar-based
     methods; Ogino-Knaus). "Shortest" and "longest" also take the forecast
     range's ends, so the window carries the forecast's uncertainty: a single
     6-day window around a point estimate claimed a precision nobody has —
     only about 30 % of women have their window wholly inside days 10–17
     (Wilcox, Dunson & Baird 2000, BMJ 321:1259; audit C2). After a measured
     sign (LH, BBT) the window is the 5 days before ovulation and its day
     (Wilcox, Weinberg & Baird 1995, NEJM 333:1517). Never contraception: the
     screen says so next to the window wherever it is drawn.
     Cycles that are the person's own but not steady get the most likely
     ovulation and its six days as `approx`, marked "approximate" on the
     screen with the range beside it (Ivan, 22 Dec: someone who brings her
     history over expects the forecast to learn from it and to work as the
     app she left). Until then nothing at all was drawn for them (C1).
   - Irregularity notes follow FIGO 2018, from at least 3 cycles of the last
     12 months: a usual (median) length under 24 or over 38 days, a spread
     shortest-to-longest over 9 days, bleeding over 8 days in two periods or
     more. They are a neutral "worth asking a doctor about", never a name.

   Dates are ISO strings 'YYYY-MM-DD' at the edge and whole day numbers inside
   (UTC, so a daylight-saving night never makes a day 23 hours long).

   Layer rule: files under domain/ and core/ never touch the DOM.           */

/* Student t, two-sided 80 % (the 0.90 quantile), df 1…20. Published table
   values. The forecast uses df 2…13 (CYC_PRIOR.DF + up to CYC.RECENT − 1). */
const CYC_T80=[0,3.078,1.886,1.638,1.533,1.476,1.440,1.415,1.397,1.383,1.372,1.363,1.356,1.350,1.345,1.341,1.337,1.333,1.330,1.328,1.325];  // @source S18
const CYC={  // @source S18
  DEFAULT_LEN:28, POP_LO:24, POP_HI:38,          // FIGO 2018 normal frequency
  LUTEAL:12, LUTEAL_RANGE:3,                     // @source S18 Bull 2019: mean 12.4 (CYC_PRIOR.LUTEAL, rounded for the text), 95 % 7–17
  FERTILE_BEFORE:5,                              // Wilcox 1995: 6-day window around a known ovulation
  RHYTHM_FIRST:18, RHYTHM_LAST:11,               // @source S18 WHO calendar rhythm: shortest − 18 … longest − 11
  MIN_GAP:15, MAX_GAP:90, MERGED:1.75,
  RECENT:12, HALF_LIFE:6, MIN_HALF:2, STEADY_MIN:4,
  STALE:90,                                      // a first day older than this says nothing about today
  PERIOD_DEFAULT:5, PERIOD_MAX:15,
  FLAG_MIN_CYCLES:3, FLAG_SHORT:24, FLAG_LONG:38, FLAG_SPREAD:9, FLAG_BLEED:8,   // @source S18 FIGO 2018; 9 for every age (C18)
  FUTURE:3                                       // forecast cycles drawn ahead in the calendar
};
/* What is known about a woman before her own cycles say anything, and how
   fast her own cycles take over (docs/science/cycle-prediction.md).
   LEN       the usual length of an unknown woman: the mean of the large
             published samples (28.7, 28.9, 29.3, 30.3 days);
   BETWEEN   how far women's usual lengths lie apart (SD, days): what is left
             of the spread of all cycles (5.2) once the spread inside one
             woman (about 4.3) is taken out;
   SD, DF    the spread of one woman's own cycles before hers are known,
             worth DF cycles of evidence: set so that about 43 % of women
             differ by more than 7 days over seven cycles, as measured twice
             (Fehring 2006, Najmabadi 2020);
   MAX       the usual woman never counts for more than this many of her own
             cycles, and that is divided by how many cycles she has: the
             published spread between women describes the middle, not the
             women with truly long cycles;
   LUTEAL    days from the day after ovulation to the day before the next
             first day (Bull 2019); LUTEAL_N how many of her own measured
             cycles that figure is worth; a measured length outside
             LUTEAL_MIN…LUTEAL_MAX is a test read wrong, not a luteal phase. */
const CYC_PRIOR={LEN:29, BETWEEN:2.9, SD:2.6, DF:2, MAX:1, LUTEAL:12.4, LUTEAL_N:1, LUTEAL_MIN:5, LUTEAL_MAX:18};  // @source S360

/* ---------- dates as day numbers ---------- */
function cycNum(s){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));
  return m?Math.round(Date.UTC(+m[1],+m[2]-1,+m[3])/864e5):null}
function cycIso(n){const d=new Date(n*864e5);
  return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')}

/* ---------- the history ---------- */
/* periods: [{start:'YYYY-MM-DD', end?:'YYYY-MM-DD', preg?:true}] in any order,
   duplicates allowed. Returns the cycles between consecutive first days, each
   {from, to, n, use, why} — why is null for a kept cycle. */
function cycCycles(periods){
  const by={};
  (periods||[]).forEach(function(p){const n=cycNum(p&&p.start);if(n==null)return;
    const o=by[n]||(by[n]={n:n,preg:false,real:false});if(p.preg)o.preg=true;if(p.real)o.real=true});
  const ps=Object.keys(by).map(Number).sort(function(a,b){return a-b}).map(function(k){return by[k]});
  const out=[];
  /* a: the first day the running cycle is counted from. A second first day
     less than CYC.MIN_GAP after it is the same bleed logged twice: it is
     listed (as 'short') and the cycle goes on counting from a. */
  let a=ps[0];
  for(let i=1;i<ps.length;i++){
    const n=ps[i].n-a.n;
    if(n<CYC.MIN_GAP){out.push({from:cycIso(a.n),to:cycIso(ps[i].n),n:n,use:false,why:'short',same:true});if(ps[i].preg)a.preg=true;continue}
    const why=a.preg?'pregnancy':n>CYC.MAX_GAP?'gap':null;
    out.push({from:cycIso(a.n),to:cycIso(ps[i].n),n:n,use:!why,why:why,real:a.real});
    a=ps[i];
  }
  /* A cycle nearly twice the person's usual is two cycles with a first day
     missing ('missed'), unless she said it was one real cycle. Usual: the
     median with 4+ cycles; with 2–3 the shortest of them; with one, 28. */
  const kept=out.filter(function(c){return c.use}).map(function(c){return c.n});
  const usual=kept.length>=4?cycMedian(kept):kept.length>=2?Math.min.apply(null,kept):CYC.DEFAULT_LEN;
  out.forEach(function(c){if(c.use&&!c.real&&c.n>=CYC.MERGED*usual){c.use=false;c.why='missed'}});
  return out;
}
const CYC_REF='velfallunbrihztep';
function cycMedian(a){const s=a.slice().sort(function(x,y){return x-y}),m=s.length>>1;
  return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):null}

/* The person's model: length, spread, period length, last first day. */
function cycModel(periods,signals){
  const cycles=cycCycles(periods);
  const starts=(periods||[]).map(function(p){return cycNum(p&&p.start)}).filter(function(n){return n!=null});
  const plist=(periods||[]).filter(function(p){return cycNum(p&&p.start)!=null})
    .map(function(p){return{start:p.start,end:cycNum(p.end)!=null&&cycNum(p.end)>=cycNum(p.start)?p.end:null}})
    .sort(function(x,y){return x.start<y.start?-1:1});
  if(!starts.length)return{cycles:cycles,periods:plist,last:null,personal:false,steady:false,irregular:false,spread:null,len:CYC.DEFAULT_LEN,sd:null,half:null,used:[],
    luteal:CYC_PRIOR.LUTEAL,lutealN:0,ovs:{},periodLen:CYC.PERIOD_DEFAULT,periodLens:[]};
  const used=cycles.filter(function(c){return c.use}).slice(-CYC.RECENT).map(function(c){return c.n});
  let len=CYC.DEFAULT_LEN, sd=null, half=null, early=null, late=null;
  if(used.length>=1){
    /* Her own cycles, the newest weighing most … */
    let sw=0,sx=0;
    const w=used.map(function(_,i){return Math.pow(0.5,(used.length-1-i)/CYC.HALF_LIFE)});
    used.forEach(function(x,i){sw+=w[i];sx+=w[i]*x});
    /* … their spread (the plain sum of squares around their own mean) joined
       with what is typical for a woman, which counts as CYC_PRIOR.DF cycles: one
       cycle says nothing about spread, two say little, twelve say nearly
       everything. */
    const m=used.reduce(function(a,x){return a+x},0)/used.length;
    const ss=used.reduce(function(a,x){return a+(x-m)*(x-m)},0);
    if(used.length>=2)sd=Math.sqrt(ss/(used.length-1));
    const df=CYC_PRIOR.DF+used.length-1;
    let s2=(CYC_PRIOR.DF*CYC_PRIOR.SD*CYC_PRIOR.SD+ss)/df;
    /* What is typical only ever widens: it guards against two or three
       cycles that happen to be alike. Cycles that scatter more than that
       are taken at their word, or the range of the very people who need
       an honest one would be drawn too narrow. */
    if(sd!=null&&sd*sd>s2)s2=sd*sd;
    /* … and her usual length pulled toward the usual woman's: k is how many
       of her cycles the population figure is worth. Steady cycles make it
       small at once; it is never more than CYC_PRIOR.MAX, and it is shared
       out over the cycles she has, so it fades as they arrive: the
       published spread between women describes the middle, and a woman
       whose cycles truly run 40 days must not be forecast early for ever. */
    const k=Math.min(CYC_PRIOR.MAX,s2/(CYC_PRIOR.BETWEEN*CYC_PRIOR.BETWEEN))/used.length;
    len=(k*CYC_PRIOR.LEN+sx)/(k+sw);
    /* The 80 % range for her next cycle: Student t with df degrees of freedom. */
    half=CYC_T80[Math.min(df,CYC_T80.length-1)]*Math.sqrt(s2*(1+1/(k+sw)));
    /* A cycle runs long far more often than it runs short (it is the part
       before ovulation that stretches), so the range is laid out on a
       ratio scale: as many per cent shorter as longer, which in days is a
       little less on the early side and a little more on the late side.
       With steady cycles the two differ by a day at most. */
    early=len*(1-Math.exp(-half/len)); late=len*(Math.exp(half/len)-1);
  }
  /* Period length from logged ends only; a first day without an end says
     nothing about how long the bleed was. */
  const periodLens=(periods||[]).map(function(p){const a=cycNum(p&&p.start),b=cycNum(p&&p.end);
      return a!=null&&b!=null&&b>=a?b-a+1:null})
    .filter(function(n){return n!=null&&n<=CYC.PERIOD_MAX});
  const recentP=periodLens.slice(-6);
  const periodLen=recentP.length?Math.round(recentP.reduce(function(a,x){return a+x},0)/recentP.length):CYC.PERIOD_DEFAULT;
  /* The day counts from the first day of the last bleed: a second "first
     day" logged during it does not move the count (audit C16). */
  let last=Math.max.apply(null,starts);
  const tail=cycles[cycles.length-1];
  if(tail&&tail.same&&cycNum(tail.to)===last)last=cycNum(tail.from);
  /* Steady and irregular are read from the cycles the forecast uses, not
     from the last calendar year (audit C1). */
  const spread=used.length>=2?Math.max.apply(null,used)-Math.min.apply(null,used):null;
  /* Her own luteal phase, from the cycles in which ovulation was measured (a
     positive LH test, or a temperature rise) and the next first day is known:
     the days between the two. The population's 12.4 counts as
     CYC_PRIOR.LUTEAL_N such cycles. ovs: the measured ovulation day of each cycle, by its first day. */
  const ovs=cycMeasured(cycles,signals), lut=[];
  cycles.forEach(function(c){const o=ovs[c.from];if(!c.use||o==null)return;
    const d=cycNum(c.to)-o-1;if(d>=CYC_PRIOR.LUTEAL_MIN&&d<=CYC_PRIOR.LUTEAL_MAX)lut.push(d)});
  const lu=lut.slice(-CYC.RECENT);
  const luteal=(CYC_PRIOR.LUTEAL_N*CYC_PRIOR.LUTEAL+lu.reduce(function(a,x){return a+x},0))/(CYC_PRIOR.LUTEAL_N+lu.length);
  return{cycles:cycles,periods:plist,last:cycIso(last),personal:used.length>=2,half:half,early:early,late:late,luteal:luteal,lutealN:lu.length,ovs:ovs,
    steady:used.length>=CYC.STEADY_MIN&&spread<=CYC.FLAG_SPREAD,
    irregular:used.length>=CYC.FLAG_MIN_CYCLES&&spread>CYC.FLAG_SPREAD,spread:spread,
    len:len,sd:sd,used:used,periodLen:periodLen,periodLens:periodLens};
}

/* ---------- signals that move ovulation ---------- */
/* Three-over-six. temps: {'YYYY-MM-DD': °C}. Only consecutive days count —
   a missed morning breaks a run, as in every written version of the rule.
   Returns the estimated ovulation day, or null. */
function cycBbtShift(temps,from){
  const f=from?cycNum(from):-Infinity;
  const pts=Object.keys(temps||{}).map(function(d){return{n:cycNum(d),t:+temps[d]}})
    .filter(function(p){return p.n!=null&&p.n>=f&&isFinite(p.t)&&p.t>30&&p.t<45})
    .sort(function(a,b){return a.n-b.n});
  for(let i=6;i+2<pts.length;i++){
    const prev=pts.slice(i-6,i), run=pts.slice(i,i+3);
    if(prev[5].n-prev[0].n!==5||run[0].n!==prev[5].n+1||run[2].n-run[0].n!==2)continue;
    const base=Math.max.apply(null,prev.map(function(p){return p.t}));
    if(run.every(function(p){return p.t>base})&&run[2].t-base>=0.2-1e-9)return cycIso(run[0].n-1);
  }
  return null;
}

/* The measured ovulation day (a day number) of each finished cycle that has
   one, by the cycle's first day: the day after the first positive LH test in
   it, else the day before a three-over-six temperature rise in it. */
function cycMeasured(cycles,signals){
  const out={}, sig=signals||{};
  const lh=(sig.lh||[]).map(cycNum).filter(function(n){return n!=null}).sort(function(a,b){return a-b});
  const hasT=sig.temps&&Object.keys(sig.temps).length>0;
  if(!lh.length&&!hasT)return out;
  (cycles||[]).forEach(function(c){
    if(c.same)return;
    const a=cycNum(c.from), b=cycNum(c.to);
    const pos=lh.filter(function(n){return n>=a&&n<b})[0];
    if(pos!=null){if(pos+1<b)out[c.from]=pos+1;return}
    if(hasT){const o=cycNum(cycBbtShift(sig.temps,c.from));if(o!=null&&o>a&&o<b-1)out[c.from]=o}
  });
  return out;
}
/* Where ovulation fell in a finished cycle: measured if it was, else her
   luteal phase counted back from the first day that ended it. Day numbers. */
function cycOvOf(model,c){
  const o=model.ovs&&model.ovs[c.from];
  return o!=null?o:cycNum(c.to)-Math.round(model.luteal!=null?model.luteal:CYC_PRIOR.LUTEAL)-1;
}

/* ---------- the forecast ---------- */
/* signals: {lh:['YYYY-MM-DD' positive tests], temps:{date:°C}}.
   Returns null with no first day; {stale:true} when the last one is too old
   to say anything about today. */
function cycPredict(model,todayIso,signals){
  if(!model||!model.last)return null;
  const t=cycNum(todayIso), last=cycNum(model.last), day=t-last+1;
  if(day>CYC.STALE)return{stale:true,last:model.last,day:null};
  const L=Math.round(model.len), lut=model.luteal!=null?model.luteal:CYC_PRIOR.LUTEAL, LU=Math.round(lut);
  let next=last+L, lo, hi;
  if(model.half!=null){lo=next-Math.max(CYC.MIN_HALF,Math.round(model.early));hi=next+Math.max(CYC.MIN_HALF,Math.round(model.late))}
  else{lo=last+CYC.POP_LO;hi=last+CYC.POP_HI}
  /* A range a period could fall in: not before day 15, not past day 90. */
  lo=Math.max(lo,last+CYC.MIN_GAP); hi=Math.min(hi,last+CYC.MAX_GAP);
  /* Ovulation: a measured sign in this cycle beats the calendar. */
  const sig=signals||{};
  const lh=(sig.lh||[]).map(cycNum).filter(function(n){return n!=null&&n>=last&&n<=t}).sort(function(a,b){return a-b});
  const bbt=cycBbtShift(sig.temps,model.last);
  let ov, ovLo, ovHi, source='calendar';
  if(lh.length){ov=lh[0]+1;ovLo=ov;ovHi=ov+1;source='lh'}
  else if(bbt){ov=cycNum(bbt);ovLo=ov;ovHi=ov;source='bbt'}
  if(source!=='calendar'){
    /* After ovulation the rest of the cycle is the luteal phase, which varies
       far less than the part before it. */
    next=ov+LU+1;lo=next-CYC.LUTEAL_RANGE;hi=next+CYC.LUTEAL_RANGE;
  }else{
    /* The follicular phase ends on the day of ovulation and the luteal phase
       is the days after it up to the day before the next first day (Bull
       2019), so ovulation is cycle day (length − luteal). */
    ov=last+Math.round(model.len-lut)-1;ovLo=lo-LU-1-CYC.LUTEAL_RANGE;ovHi=hi-LU-1+CYC.LUTEAL_RANGE}
  /* A cycle so short that ovulation would fall inside the period: no
     ovulation estimate rather than a wrong one. */
  const ovOk=ov>last+1;
  const steady=!!model.steady||source!=='calendar';
  /* The fertile window (day numbers, both ends included). From the calendar,
     the rhythm method over the person's shortest and longest cycle, each
     widened to the forecast range's ends; after a measured sign, the six
     days ending on ovulation. Only when steady: an irregular history or too
     few cycles get no window at all (audit C1, C2). */
  let fa=null, fb=null;
  if(ovOk&&steady){
    if(source==='calendar'){
      const sh=Math.min(Math.min.apply(null,model.used),lo-last), lg=Math.max(Math.max.apply(null,model.used),hi-last);
      fa=last+sh-CYC.RHYTHM_FIRST-1; fb=last+lg-CYC.RHYTHM_LAST-1;
    }else{fa=ov-CYC.FERTILE_BEFORE;fb=ov}
    fa=Math.max(last+1,fa);
  }
  /* A history that is not steady but is her own (two cycles or more): the most likely ovulation and the six days
     around it, as the app she came from draws them. It is kept apart as `approx` — never in `fertile`, so nothing
     that reads the window takes it for a steady one, and no phase is named from it. How far off it can be is the
     forecast range itself, which the screen says beside it. Not past the range: there it says nothing. */
  const approx=!steady&&model.personal&&ovOk&&t<=hi?{from:cycIso(Math.max(last+1,ov-CYC.FERTILE_BEFORE)),to:cycIso(ov),ovulation:cycIso(ov),
    lo:cycIso(Math.max(last+1,ovLo)),hi:cycIso(ovHi)}:null;
  const late=t>hi?t-next:0;
  return{
    stale:false, last:model.last, day:day, len:L, personal:model.personal,
    steady:steady, irregular:!!model.irregular&&source==='calendar',
    next:{date:cycIso(next),lo:cycIso(lo),hi:cycIso(hi),inDays:next-t},
    ovulation:ovOk?{date:cycIso(ov),lo:cycIso(Math.max(last+1,ovLo)),hi:cycIso(ovHi),source:source}:null,
    fertile:fa!=null?{from:cycIso(fa),to:cycIso(fb),how:source}:null,
    approx:approx,
    late:late,
    phase:cycPhase(model,{last:last,hi:hi,fa:fa,fb:fb,steady:steady},t)
  };
}
/* period → follicular → fertile → luteal; 'late' only once the whole
   forecast range has passed with no new first day — a period one day after
   its estimate is not late. Without a steady history there are no phase
   names: 'cycle' between the period and the end of the range (audit C1).
   Day numbers in. */
function cycPhase(model,f,t){
  if(t<f.last)return null;
  if(t<f.last+model.periodLen)return'period';
  if(t>f.hi)return'late';
  if(!f.steady||f.fa==null)return'cycle';
  if(t<f.fa)return'follicular';
  if(t<=f.fb)return'fertile';
  return'luteal';
}

/* ---------- the calendar ---------- */
/* What each day between from and to shows. periods are the logged ones (with
   ends where known); flowDays: dates with bleeding logged. Returns
   {'YYYY-MM-DD': {period:'logged'|'predicted', fertile:true, ovulation:true}}
   — only days that carry a mark. Past fertile windows are drawn from the
   cycle that followed them (measured where it was, else her luteal phase
   counted back from the next first day), future ones from the
   forecast, up to CYC.FUTURE cycles ahead. */
function cycCalendar(model,pred,fromIso,toIso,flowDays){
  const out={}, a=cycNum(fromIso), b=cycNum(toIso);
  const put=function(n,k,v){if(n<a||n>b)return;const d=cycIso(n);(out[d]||(out[d]={}))[k]=v};
  (flowDays||[]).forEach(function(d){const n=cycNum(d);if(n!=null)put(n,'period','logged')});
  (model.cycles||[]).forEach(function(c){
    if(!c.use)return;
    const ov=cycOvOf(model,c);
    if(ov<=cycNum(c.from)+1)return;
    for(let n=ov-CYC.FERTILE_BEFORE;n<=ov;n++)put(n,'fertile',true);
    put(ov,'ovulation',true);
  });
  /* Each logged period from its first day to its logged last day (the first
     day alone when no end was logged: a length nobody logged is not drawn
     as fact). */
  (model.periods||[]).forEach(function(p){
    const s=cycNum(p.start), e=p.end?cycNum(p.end):s;
    for(let n=s;n<=Math.min(e,s+CYC.PERIOD_MAX-1);n++)put(n,'period','logged');
  });
  if(pred&&!pred.stale){
    const L=pred.len, pl=model.periodLen;
    /* The window and ovulation only where the forecast draws them (a
       steady history or a measured sign); each forecast cycle after this
       one repeats this cycle's window at the same days of the cycle. */
    const fr=pred.fertile, last=cycNum(pred.last);
    const fa=fr?cycNum(fr.from)-last:null, fb=fr?cycNum(fr.to)-last:null, ova=fr&&pred.ovulation?cycNum(pred.ovulation.date)-last:null;
    if(fr){for(let n=last+fa;n<=last+fb;n++)put(n,'fertile',true);if(ova!=null)put(last+ova,'ovulation',true)}
    let s=cycNum(pred.next.date);
    for(let k=0;k<CYC.FUTURE;k++,s+=L){
      for(let n=s;n<s+pl;n++){const d=cycIso(n);if(!(out[d]&&out[d].period==='logged'))put(n,'period','predicted')}
      if(k<CYC.FUTURE-1&&fr&&fr.how==='calendar'){for(let n=s+fa;n<=s+fb;n++)put(n,'fertile',true);if(ova!=null)put(s+ova,'ovulation',true)}
    }
  }
  return out;
}

/* ---------- worth asking a doctor about ---------- */
/* Codes, never a diagnosis: 'frequent' (usual length < 24), 'infrequent'
   (> 38), 'irregular' (spread > 9 days), 'long-bleeding' (> 8 days, twice).
   Only from cycles that ended in the last 12 months, at least 3 of them. */
function cycFlags(model,todayIso){
  const t=cycNum(todayIso), out=[];
  const recent=(model.cycles||[]).filter(function(c){return c.use&&t-cycNum(c.to)<=365&&cycNum(c.to)<=t}).map(function(c){return c.n});
  if(recent.length>=CYC.FLAG_MIN_CYCLES){
    const med=cycMedian(recent);
    if(med<CYC.FLAG_SHORT)out.push('frequent');
    if(med>CYC.FLAG_LONG)out.push('infrequent');
    if(Math.max.apply(null,recent)-Math.min.apply(null,recent)>CYC.FLAG_SPREAD)out.push('irregular');
  }
  if((model.periodLens||[]).filter(function(n){return n>CYC.FLAG_BLEED}).length>=2)out.push('long-bleeding');
  return out;
}

/* ---------- the cycle in the rest of the app ----------
   The other domains never read period dates. They ask these questions with
   the person's own model and get back a phase name, a yes/no or a finding
   with its numbers — the same boundary loopWindow() keeps (nutrition.js). */

/* Which phase a day was (or is expected to be) in.
   Past cycles are read from the first day that ended them: ovulation as
   cycOvOf() has it, the period from its logged end (else the person's
   usual period length). The current cycle and up to CYC.FUTURE ahead come
   from the forecast. 'expected' is a forecast period. A cycle left out of
   the model (a pause in logging, a pregnancy) has no phases: null. */
function cycPhaseOn(model,pred,dateIso){
  const t=cycNum(dateIso); if(t==null||!model)return null;
  /* a first day logged twice for one bleed is not a cycle of its own */
  const dup={};(model.cycles||[]).forEach(function(c){if(c.same)dup[c.to]=1});
  const ps=(model.periods||[]).filter(function(p){return!dup[p.start]}), starts=ps.map(function(p){return cycNum(p.start)});
  const lenOf=function(i){const e=ps[i].end?cycNum(ps[i].end):null;return e!=null?e-starts[i]+1:model.periodLen};
  const inCycle=function(s,pl,next,ov){
    if(t<s+pl)return'period';
    if(ov!=null&&ov>s+1){if(t<ov-CYC.FERTILE_BEFORE)return'follicular';if(t<=ov)return'fertile'}
    return t<next?'luteal':null;
  };
  for(let i=starts.length-1;i>=0;i--){
    if(t<starts[i])continue;
    if(i<starts.length-1){
      const c=(model.cycles||[]).find(function(x){return x.from===ps[i].start&&!x.same});
      if(!c||!c.use)return null;
      return inCycle(starts[i],lenOf(i),starts[i+1],cycOvOf(model,c));
    }
    /* the running cycle and the ones after it */
    if(!pred||pred.stale)return null;
    /* The running cycle and the ones after it say only what the forecast
       says: phase names where it draws a window, 'cycle' where it does not. */
    const nx=cycNum(pred.next.date), fr=pred.fertile, s0=cycNum(pred.last);
    const fa=fr?cycNum(fr.from)-s0:null, fb=fr?cycNum(fr.to)-s0:null;
    const inF=function(s,pl,next){
      if(t<s+pl)return'period';
      if(fa==null)return t<next?'cycle':null;
      if(t<s+fa)return'follicular'; if(t<=s+fb)return'fertile';
      return t<next?'luteal':null;
    };
    if(t<nx)return inF(s0,lenOf(i),Infinity);
    const L=pred.len;
    for(let k=0;k<CYC.FUTURE;k++){
      const s=nx+k*L;
      if(t<s||t>=s+L)continue;
      if(t<s+model.periodLen)return'expected';
      /* the calendar draws CYC.FUTURE forecast periods and the windows
         between them: past the last forecast period nothing is said */
      return k<CYC.FUTURE-1&&(!fr||fr.how==='calendar')?inF(s,model.periodLen,s+L):null;
    }
    return null;
  }
  return null;
}

/* Days the scale is likely to carry water: the 5 days before a period and
   its first 2 days. Fluid retention rises through the late luteal phase and
   peaks on the first day of flow (White, Hitchcock, Vigna & Prior 2011,
   Obstet Gynecol Int 138451 — a year of daily data). A weigh-in on such a
   day says little about tissue, so a pace or a check-in should not react to
   it. Spans around every logged first day, and around the forecast one while
   it has not come yet (from the forecast range's start while she is late). */
CYC.WATER_BEFORE=5; CYC.WATER_AFTER=1;  // @source S18
function cycWaterSpans(model,pred){
  const out=(model&&model.periods||[]).map(function(p){const s=cycNum(p.start);
    return{from:cycIso(s-CYC.WATER_BEFORE),to:cycIso(s+CYC.WATER_AFTER),start:p.start,forecast:false}});
  if(pred&&!pred.stale&&pred.next){
    const nx=cycNum(pred.next.date), lo=cycNum(pred.next.lo);
    const from=pred.late>0?Math.min(nx,lo)-CYC.WATER_BEFORE:nx-CYC.WATER_BEFORE;
    const to=pred.late>0?cycNum(pred.last)+pred.day-1+CYC.WATER_AFTER:nx+CYC.WATER_AFTER;
    out.push({from:cycIso(from),to:cycIso(to),start:pred.next.date,forecast:true});
  }
  return out;
}
function cycWaterOn(spans,dateIso){
  return(spans||[]).some(function(s){return dateIso>=s.from&&dateIso<=s.to});
}

/* A pattern in her own numbers across her cycles: luteal against
   follicular, cycle by cycle. values: {'YYYY-MM-DD': number} — resting
   pulse, an energy answer, a lift, calories eaten. Each cycle kept in the
   model with at least 3 values in both phases gives one difference
   (luteal mean − follicular mean); the finding is their mean with a 95 %
   interval (Student t, n − 1). Nothing is said unless there are at least
   CYC.PATTERN_MIN such cycles and the interval leaves zero out — and, when
   o.min is given, the difference is at least that big. Paired by cycle
   because days in one cycle are not independent of each other. */
CYC.PATTERN_MIN=3; CYC.PATTERN_PER_PHASE=3;  // @source S18
// @source S18
const CYC_T95=[0,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086];
function cycPattern(model,values,o){
  o=o||{};
  const per={};
  Object.keys(values||{}).forEach(function(d){
    const v=+values[d]; if(!isFinite(v))return;
    const ph=cycPhaseOn(model,null,d); if(ph!=='luteal'&&ph!=='follicular')return;
    /* the cycle it belongs to: the last first day on or before it */
    let s=null;(model.periods||[]).forEach(function(p){if(p.start<=d)s=p.start});
    const c=per[s]||(per[s]={luteal:[],follicular:[]}); c[ph].push(v);
  });
  const mean=function(a){return a.reduce(function(x,y){return x+y},0)/a.length};
  const diffs=Object.keys(per).sort().map(function(s){const c=per[s];
    return c.luteal.length>=CYC.PATTERN_PER_PHASE&&c.follicular.length>=CYC.PATTERN_PER_PHASE?mean(c.luteal)-mean(c.follicular):null})
    .filter(function(x){return x!=null});
  const n=diffs.length;
  if(n<CYC.PATTERN_MIN)return{found:false,cycles:n,why:'few'};
  const m=mean(diffs), sd=Math.sqrt(diffs.reduce(function(a,x){return a+(x-m)*(x-m)},0)/(n-1));
  const tc=CYC_T95[Math.min(n-1,CYC_T95.length-1)]||1.96, half=tc*sd/Math.sqrt(n);
  const res={cycles:n,diff:m,lo:m-half,hi:m+half};
  res.found=(res.lo>0||res.hi<0)&&!(o.min>0&&Math.abs(m)<o.min);
  if(!res.found)res.why='unclear';
  return res;
}

/* A week (or any stretch) in the cycle's terms, for a report: how many of
   its days fell in each phase and how many were water days. */
function cycWeekContext(model,pred,fromIso,toIso){
  const out={period:0,follicular:0,fertile:0,luteal:0,cycle:0,expected:0,water:0,days:0};
  const spans=cycWaterSpans(model,pred);
  for(let n=cycNum(fromIso);n<=cycNum(toIso);n++){
    const d=cycIso(n), ph=cycPhaseOn(model,pred,d);
    out.days++; if(ph)out[ph]++; if(cycWaterOn(spans,d))out.water++;
  }
  return out;
}

/* ---------- the person's own records, read once for every module ----------
   The Cycle screen, the weight chart, the tape note, the weekly line and the
   diet check-in (domain/nutrition.js) all ask here, so each sees the same
   model and the same signals (rule E: one store, shared selectors, never
   copies). Reads the private store (core/private.js) and writes nothing.
   PRIV.real: first days whose long cycle she confirmed was one cycle;
   PRIV.preg: first days a source marked as the start of a pregnancy;
   PRIV.days[d].lh 'pos' | 'neg' and .temp (°C, a morning reading) are her
   own ovulation tests and temperatures (audit C4). */
function cycFromStore(todayIso){
  if(typeof hasCycle!=='function'||!hasCycle()||typeof PRIV==='undefined'||!(PRIV.periods||[]).length)return null;
  const ends=PRIV.ends||{}, real=PRIV.real||{}, preg=PRIV.preg||{}, days=PRIV.days||{};
  const lh=[], temps={};
  Object.keys(days).forEach(function(d){const r=days[d]||{};
    if(r.lh==='pos')lh.push(d);
    if(r.temp>30&&r.temp<45)temps[d]=+r.temp});
  const m=cycModel(PRIV.periods.map(function(s){return{start:s,end:ends[s]||null,real:real[s]===true,preg:preg[s]===true}}),{lh:lh,temps:temps});
  /* No forecast in a pregnancy: no next period, no days past it, no fertile days, no water days. `stale`
     is what every reader already takes for "nothing to say about today". */
  const p=pregNow(todayIso)?{stale:true,paused:true,last:m&&m.last,day:null}:cycPredict(m,todayIso,{lh:lh,temps:temps});
  return{m:m,p:p,water:cycWaterSpans(m,p)};
}
/* ---------- a pregnancy, as the records say it ----------
   The one test for the whole app (rule E; the year plan and the start plans each had a copy). Two ways to
   say it: a source marked the newest recorded first day (an imported file), or the person switched it on
   herself (PRIV.pg, core/private.js). It holds until
     · she says "not pregnant" (PRIV.pg off, said on or after that first day): her word wins over a file;
     · a later first day is logged;
     · PREG_MAX_DAYS have passed since the day it counts from: an old mark says nothing about today.
   Nothing is guessed from a late period, a symptom, weight or food. A reading: it writes nothing, and no
   caller stores the answer (the reason a target changed must not reach the account; SECURITY.md).
   null, or {since, own}: the day it counts from, and whether it is her own word. */
/* "Pregnancy normally lasts from 37 weeks to 42 weeks from the first day of your last period" (NHS).
   @source S531 */
const PREG_MAX_DAYS=294;
function pregInfo(todayIso){
  /* "No cycle" said outright hides the cycle everywhere, this too; never asked is not a no. */
  if(typeof PRIV==='undefined'||!PRIV||(PRIV.cycle&&PRIV.cycle.has===false))return null;
  const T=todayIso||(typeof today==='function'?today():''), g=PRIV.pg&&typeof PRIV.pg==='object'?PRIV.pg:null;
  const last=(PRIV.periods||[]).slice().sort().pop()||'', live=function(d){const n=cycNum(T)-cycNum(d);return n>=0&&n<=PREG_MAX_DAYS};
  if(g&&g.on===true&&g.since&&!(last>g.since)&&live(g.since))return{since:g.since,own:true};
  if(last&&(PRIV.preg||{})[last]===true&&!(g&&g.on===false&&g.since>=last)&&live(last))return{since:last,own:false};
  return null;
}
const pregNow=d=>!!pregInfo(d);

/* Is this day one that carries cycle water? A yes/no, never a date: the
   diet check-in asks it about today (audit C11). */
function cycIsWaterDay(date){
  const T=typeof today==='function'?today():date, c=cycFromStore(T);
  return!!(c&&cycWaterOn(c.water,date||T));
}
