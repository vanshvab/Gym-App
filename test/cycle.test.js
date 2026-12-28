/* OVERHUMAN — the cycle forecast is the calendar method, done right

   domain/cycle.js against:
     1. an independent implementation of the same method, written here from
        docs/science/cycle-prediction.md and its sources (FIGO 2018, Wilcox
        1995, Bull 2019) and not from the code: dates as JS Date objects
        stepped one day at a time, not day numbers — run over thousands of
        generated histories with missed logs, pauses and duplicates mixed in;
     2. invariants any forecast must keep (a 6-day window ending on the
        ovulation day, a range that holds its own estimate, phases that never
        run backwards through a cycle);
     3. cases worked out by hand, written next to each.
   A whole Period Calendar history is held in test/cycle-import.test.js,
   through the real reader.

     node test/cycle.test.js                                                 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
function boot(){
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,isFinite,Infinity};
  vm.createContext(ctx);
  const src=fs.readFileSync(path.join(ROOT,'domain/cycle.js'),'utf8');
  vm.runInContext(src+'\n;globalThis.__api={CYC,cycNum,cycIso,cycCycles,cycModel,cycPredict,cycBbtShift,cycCalendar,cycFlags};',ctx);
  return ctx.__api;
}
const A=boot();
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))
  throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}

/* ---------- the independent calendar method ---------- */
/* Dates as Date objects at noon UTC, moved a day at a time. */
const D=s=>new Date(s+'T12:00:00Z');
const S=d=>d.toISOString().slice(0,10);
function plus(s,n){const d=D(s);d.setUTCDate(d.getUTCDate()+n);return S(d)}
function between(a,b){let n=0,x=a;if(a<=b){while(x<b){x=plus(x,1);n++}return n}while(x>b){x=plus(x,-1);n--}return n}
function median(a){const s=[...a].sort((x,y)=>x-y);const m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2}
function reference(starts,today){
  const st=[...new Set(starts)].sort();
  /* A cycle runs from the first day of one bleed to the first day of the
     next. A "first day" under 15 days after the one before it is the same
     bleed logged twice: the cycle keeps counting from the earlier one. */
  let gaps=[], from=st[0];
  for(let i=1;i<st.length;i++){const n=between(from,st[i]);if(n<15)continue;gaps.push({n,keep:n<=90});from=st[i]}
  const last=from;
  /* missed first day: 1.75 × usual, usual = median of 4+, the shortest of 2–3, 28 for one */
  const k0=gaps.filter(g=>g.keep).map(g=>g.n);
  const usual=k0.length>=4?median(k0):k0.length>=2?Math.min(...k0):28;
  gaps.forEach(g=>{if(g.keep&&g.n>=1.75*usual)g.keep=false});
  const used=gaps.filter(g=>g.keep).map(g=>g.n).slice(-12);
  const day=between(last,today)+1;
  if(day>90)return{stale:true};
  /* With none of her own cycles: 28 days and the whole normal span, 24–38 (FIGO 2018).
     From her first cycle on (docs/science/cycle-prediction.md):
       her mean, the newest cycle weighing 1 and one six cycles older a half;
       her variance: (2 × 2.6² + the sum of squares around her plain mean) / (n + 1) — what is typical for a
         woman counts as 2 cycles of evidence — but never under her own sample variance;
       the usual woman's 29 days counts as k of her cycles, k = (variance / 2.9², at most 1) / n;
       the 80 % range: Student t(0.90) with n + 1 degrees of freedom × √(variance × (1 + 1/(k + Σw))),
         laid on a ratio scale: len × e^(±half/len); each side at least 2 days. */
  const T80=[0,3.078,1.886,1.638,1.533,1.476,1.440,1.415,1.397,1.383,1.372,1.363,1.356,1.350,1.345,1.341,1.337,1.333,1.330,1.328,1.325];
  let len=28,early=null,late=null;
  if(used.length>=1){
    let W=0,X=0;
    used.forEach((x,i)=>{const w=Math.pow(2,-(used.length-1-i)/6);W+=w;X+=w*x});
    const n=used.length, m=used.reduce((a,x)=>a+x,0)/n, ss=used.reduce((a,x)=>a+(x-m)**2,0);
    let v=(2*2.6*2.6+ss)/(n+1);
    if(n>=2&&ss/(n-1)>v)v=ss/(n-1);
    const k=Math.min(1,v/(2.9*2.9))/n;
    len=(k*29+X)/(k+W);
    const half=T80[n+1]*Math.sqrt(v*(1+1/(k+W)));
    early=Math.max(2,Math.round(len-len*Math.exp(-half/len)));late=Math.max(2,Math.round(len*Math.exp(half/len)-len));
  }
  const L=Math.round(len), next=plus(last,L);
  let lo=early==null?plus(last,24):plus(next,-early), hi=late==null?plus(last,38):plus(next,late);
  /* a period cannot come before day 15 or count after day 90 */
  if(between(last,lo)<15)lo=plus(last,15);
  if(between(last,hi)>90)hi=plus(last,90);
  /* ovulation on cycle day (length − 12.4): the luteal phase is the days after ovulation
     up to the day before the next first day, 12.4 of them on average (Bull 2019) */
  const ov=plus(last,Math.round(len-12.4)-1);
  const res={day,len:L,next,lo,hi,ov:null,from:null,to:null};
  if(between(last,ov)>1)res.ov=ov;
  /* The fertile window from the calendar rhythm method (WHO handbook): cycle day
     (shortest − 18) to cycle day (longest − 11), shortest and longest widened to the
     forecast range's ends. Only with 4+ cycles no more than 9 days apart (FIGO). */
  const steady=used.length>=4&&Math.max(...used)-Math.min(...used)<=9;
  if(res.ov&&steady){
    const sh=Math.min(Math.min(...used),between(last,lo)), lg=Math.max(Math.max(...used),between(last,hi));
    const f=plus(last,sh-18-1);res.from=between(last,f)>=1?f:plus(last,1);res.to=plus(last,lg-11-1);
  }
  return res;
}

/* A generator of plausible histories: a person's own mean and spread, with
   the things real exports hold mixed in — a missed first day (two cycles
   become one), a pause of months, a duplicate entry a few days apart. */
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function history(r){
  const mean=22+Math.floor(r()*24), spread=Math.floor(r()*8);
  let d=plus('2015-01-01',Math.floor(r()*3000));
  const out=[d], n=1+Math.floor(r()*25);
  for(let i=0;i<n;i++){
    const x=r();
    let gap=mean+Math.round((r()*2-1)*spread);
    if(x<0.07)gap+=mean;                       // a first day not logged
    else if(x<0.10)gap=100+Math.floor(r()*800);// months without logging
    else if(x<0.13)gap=1+Math.floor(r()*10);   // a second entry for one bleed
    d=plus(d,gap);out.push(d);
  }
  const today=plus(d,Math.floor(r()*(r()<0.1?120:mean+10)));
  return{starts:out,today};
}

t('the forecast equals the independent calendar method on 3000 generated histories',()=>{
  const r=rng(20261213);
  let checked=0,personal=0;
  for(let k=0;k<3000;k++){
    const h=history(r);
    const m=A.cycModel(h.starts.map(s=>({start:s})));
    const p=A.cycPredict(m,h.today);
    const want=reference(h.starts,h.today);
    if(want.stale){ok(p.stale,'case '+k+' should be stale');continue}
    checked++;if(m.personal)personal++;
    is([p.day,p.len,p.next.date,p.next.lo,p.next.hi],[want.day,want.len,want.next,want.lo,want.hi],'case '+k+' '+JSON.stringify(h)+' ');
    is(p.ovulation&&p.ovulation.date,want.ov,'case '+k+' ovulation ');
    is(p.fertile&&[p.fertile.from,p.fertile.to],want.from&&[want.from,want.to],'case '+k+' fertile ');
  }
  ok(checked>2000&&personal>1500,'the generator covered too little: '+checked+'/'+personal);
});

t('invariants hold on every generated history',()=>{
  const r=rng(7);
  for(let k=0;k<3000;k++){
    const h=history(r);
    const m=A.cycModel(h.starts.map(s=>({start:s})));
    const p=A.cycPredict(m,h.today);
    if(p.stale)continue;
    ok(p.next.lo<=p.next.date&&p.next.date<=p.next.hi,'next outside its range '+k);
    ok(p.next.date>m.last,'next period before the last one '+k);
    if(p.ovulation)ok(p.ovulation.lo<=p.ovulation.date&&p.ovulation.date<=p.ovulation.hi,'ovulation outside its range '+k);
    if(p.fertile){
      ok(m.steady,'a window without a steady history '+k);
      ok(p.fertile.from<=p.ovulation.date&&p.ovulation.date<=p.fertile.to,'the most likely ovulation outside the window '+k);
      ok(p.fertile.from>m.last,'window before the period '+k);
    }
    ok(between(m.last,p.next.lo)>=15&&between(m.last,p.next.hi)<=90,'a range outside days 15–90 '+k);
    if(m.personal)ok(between(p.next.date,p.next.hi)>=2||between(m.last,p.next.hi)===90,'a personal range narrower than ±2 '+k);
    /* phases never run backwards across the cycle */
    const order=['period','cycle','follicular','fertile','luteal','late'];let at=0;
    for(let i=0;i<60;i++){
      const q=A.cycPredict(m,plus(m.last,i));const j=order.indexOf(q.phase);
      ok(j>=at,'phase went back on day '+(i+1)+' of case '+k+': '+q.phase);at=j;
    }
  }
});

/* ---------- by hand ---------- */
t('one first day: day 9, the whole normal 24–38 span, ovulation on cycle day 16, no window and no phase',()=>{
  /* first day 1 Dec; 28-day default → 29 Dec; range 1 Dec + 24 = 25 Dec … 1 Dec + 38 = 8 Jan;
     ovulation on cycle day 28 − 12.4 = 15.6 → 16 = 16 Dec; one first day is no history: no window, no phase name */
  const p=A.cycPredict(A.cycModel([{start:'2026-12-01'}]),'2026-12-09');
  is([p.day,p.personal,p.next.date,p.next.lo,p.next.hi,p.next.inDays],[9,false,'2026-12-29','2026-12-25','2027-01-08',20]);
  is([p.ovulation.date,p.fertile,p.phase,p.steady],['2026-12-16',null,'cycle',false]);
});
t('four cycles of exactly 28: ±3 days, the window cycle days 7–20 (30 Nov – 13 Dec), ovulation 9 Dec',()=>{
  /* By hand. Σw = 1 + 0.8909 + 0.7937 + 0.7071 = 3.3917. Variance (2 × 6.76 + 0)/5 = 2.704: four alike cycles
     do not prove she never varies. k = 2.704/8.41/4 = 0.0804; length (0.0804 × 29 + 3.3917 × 28)/3.4721 = 28.023.
     Half-range t(0.90, 5) 1.476 × √(2.704 × (1 + 1/3.4721)) = 2.75; on the ratio scale 2.62 early, 2.89 late → 3 and 3.
     24 Nov + 28 = 22 Dec, range 19–25 Dec (cycle lengths 25 and 31 at its ends).
     Rhythm method: shortest min(28, 25) − 18 = day 7 = 30 Nov; longest max(28, 31) − 11 = day 20 = 13 Dec.
     Ovulation on cycle day 28.023 − 12.4 = 15.6 → 16 = 9 Dec, inside it. */
  const m=A.cycModel(['2026-08-04','2026-09-01','2026-09-29','2026-10-27','2026-11-24'].map(s=>({start:s})));
  const p=A.cycPredict(m,'2026-11-30');
  is([p.personal,p.steady,p.len,p.next.date,p.next.lo,p.next.hi,p.ovulation.date,p.fertile.from,p.fertile.to,p.day,p.phase],
     [true,true,28,'2026-12-22','2026-12-19','2026-12-25','2026-12-09','2026-11-30','2026-12-13',7,'fertile']);
  is(A.cycPredict(m,'2026-11-29').phase,'follicular','day 6 is before the window');
  is(A.cycPredict(m,'2026-12-13').phase,'fertile','day 20 closes it');
  is(A.cycPredict(m,'2026-12-14').phase,'luteal');
});
t('a missed first day (a 56-day "cycle" in a 28-day person) is left out, with its reason',()=>{
  const c=A.cycCycles(['2026-01-01','2026-01-29','2026-02-26','2026-03-26','2026-05-21','2026-06-18'].map(s=>({start:s})));
  is(c.map(x=>[x.n,x.why]),[[28,null],[28,null],[28,null],[56,'missed'],[28,null]]);
  /* she says it was one real cycle: it counts */
  const r=A.cycCycles(['2026-01-01','2026-01-29','2026-02-26'].map(s=>({start:s})).concat([{start:'2026-03-26',real:true},{start:'2026-05-21'},{start:'2026-06-18'}]));
  is(r.map(x=>[x.n,x.why]),[[28,null],[28,null],[28,null],[56,null],[28,null]]);
});
t('a pause of 314 days and a duplicate entry 4 days apart are left out; the cycle counts from the first entry',()=>{
  /* 9 Mar → 14 Apr 2021 = 36 days: the 13 Mar entry is the same bleed */
  const c=A.cycCycles(['2020-04-29','2021-03-09','2021-03-13','2021-04-14'].map(s=>({start:s})));
  is(c.map(x=>[x.n,x.why]),[[314,'gap'],[4,'short'],[36,null]]);
});
t('a cycle that began a pregnancy is not a cycle length',()=>{
  const c=A.cycCycles([{start:'2026-01-01'},{start:'2026-01-30',preg:true},{start:'2026-11-20'}]);
  is(c.map(x=>x.why),[null,'pregnancy']);
});
t('recent cycles weigh more: 30,30,30,30,30,30 then 24,24,24,24,24,24 → 26, not the plain 27',()=>{
  /* weights 2^-(age/6): ages 11..6 for the 30s, 5..0 for the 24s.
     Σw(30s)=2^-1·Σ2^-(a/6), a=0..5 = 0.5·S; Σw(24s)=S, S=Σ2^-(a/6) a=0..5 = 0.5/(1 − 2^(−1/6)) = 4.5829.
     her weighted mean = (30·0.5S + 24·S)/(1.5S) = (15+24)/1.5 = 26, Σw = 1.5S = 6.8744.
     Her sample variance 12 × 9/11 = 9.82 is over 2.9² = 8.41, so the usual woman's 29 counts as one cycle
     shared over her twelve, k = 1/12: (29/12 + 6.8744 × 26)/(1/12 + 6.8744) = 26.036 */
  let d='2025-01-01';const st=[d];
  [30,30,30,30,30,30,24,24,24,24,24,24].forEach(n=>{d=plus(d,n);st.push(d)});
  const m=A.cycModel(st.map(s=>({start:s})));
  ok(Math.abs(m.len-26.036)<0.001,'len '+m.len);
});
t('a positive LH test moves ovulation to the next day and the period to the day after 12 luteal days',()=>{
  const m=A.cycModel(['2026-10-01','2026-10-29','2026-11-26'].map(s=>({start:s})));
  /* LH positive 13 Dec → ovulation 14 Dec; luteal days 15–26 Dec (12.4 → 12), period 27 Dec ±3; window 9–14 Dec */
  const p=A.cycPredict(m,'2026-12-15',{lh:['2026-12-13']});
  is([p.ovulation.date,p.ovulation.source,p.next.date,p.next.lo,p.next.hi,p.fertile.from,p.fertile.to],
     ['2026-12-14','lh','2026-12-27','2026-12-24','2026-12-30','2026-12-09','2026-12-14']);
  /* an LH test from the cycle before does not count */
  is(A.cycPredict(m,'2026-12-15',{lh:['2026-11-10']}).ovulation.source,'calendar');
});
t('three-over-six: a 0.25 °C rise confirms ovulation the day before it; 0.15 does not',()=>{
  const base={'2026-12-01':36.40,'2026-12-02':36.50,'2026-12-03':36.40,'2026-12-04':36.45,'2026-12-05':36.50,'2026-12-06':36.40};
  /* highest of the six = 36.50; 36.60, 36.65, 36.75 all above; 36.75 − 36.50 = 0.25 ≥ 0.2 → ovulation 6 Dec */
  is(A.cycBbtShift(Object.assign({},base,{'2026-12-07':36.60,'2026-12-08':36.65,'2026-12-09':36.75})),'2026-12-06');
  is(A.cycBbtShift(Object.assign({},base,{'2026-12-07':36.60,'2026-12-08':36.65,'2026-12-09':36.65})),null,'0.15 rise');
  /* a missed morning breaks the run */
  is(A.cycBbtShift(Object.assign({},base,{'2026-12-07':36.60,'2026-12-09':36.75,'2026-12-10':36.8})),null,'gap');
});
t('overdue: past the range, the forecast stays put and says how late',()=>{
  const m=A.cycModel(['2026-09-01','2026-09-29','2026-10-27'].map(s=>({start:s})));
  /* two cycles of 28. Σw 1.8909; variance 13.52/3 = 4.507; k = 0.5359/2 = 0.2679; length (0.2679 × 29 + 1.8909 × 28)/2.1588
     = 28.12; half 1.638 × √(4.507 × 1.4632) = 4.21 → 3.91 early, 4.54 late → 4 and 5: due 24 Nov, range 20–29 Nov */
  const p=A.cycPredict(m,'2026-11-30');
  is([p.next.date,p.next.lo,p.next.hi,p.late,p.phase],['2026-11-24','2026-11-20','2026-11-29',6,'late']);
  is(A.cycPredict(m,'2026-11-29').phase,'cycle','the last day of the range is not late yet');
  is(A.cycPredict(m,'2026-11-30').phase,'late','the day after it is');
});
t('a first day older than 90 days says nothing about today',()=>{
  ok(A.cycPredict(A.cycModel([{start:'2026-01-01'}]),'2026-04-01').stale,'day 91');
  ok(!A.cycPredict(A.cycModel([{start:'2026-01-01'}]),'2026-03-31').stale,'day 90');
});
t('a period length comes only from logged ends',()=>{
  const m=A.cycModel([{start:'2026-01-01',end:'2026-01-06'},{start:'2026-01-29',end:'2026-02-01'},{start:'2026-02-26'}]);
  is([m.periodLens,m.periodLen],[[6,4],5]);
  is(A.cycModel([{start:'2026-01-01'}]).periodLen,5,'default');
});
t('the calendar: logged period to its end, forecast periods ahead, the window with its ovulation',()=>{
  const m=A.cycModel([{start:'2026-08-06'},{start:'2026-09-03'},{start:'2026-10-01',end:'2026-10-04'},{start:'2026-10-29',end:'2026-11-02'},{start:'2026-11-26',end:'2026-11-30'}]);
  /* four cycles of 28 (worked above): 26 Nov + 28 = 24 Dec ±3; period length (4+5+5)/3 → 5;
     window: day 25 − 18 = 7 (2 Dec) to day 31 − 11 = 20 (15 Dec); ovulation on cycle day 16 = 11 Dec.
     The past cycle 29 Oct → 26 Nov: 12 luteal days before 26 Nov, ovulation the day before them = 13 Nov.
     The next forecast cycle (24 Dec) repeats the window on its days 7–20 and its ovulation on day 16 = 8 Jan. */
  const p=A.cycPredict(m,'2026-12-01');
  const c=A.cycCalendar(m,p,'2026-11-01','2027-01-31');
  is(Object.keys(c).filter(d=>c[d].period==='logged'),['2026-11-01','2026-11-02','2026-11-26','2026-11-27','2026-11-28','2026-11-29','2026-11-30']);
  is(Object.keys(c).filter(d=>c[d].period==='predicted').slice(0,5),['2026-12-24','2026-12-25','2026-12-26','2026-12-27','2026-12-28']);
  is(Object.keys(c).filter(d=>c[d].ovulation),['2026-11-13','2026-12-11','2027-01-08']);
  is(Object.keys(c).filter(d=>c[d].fertile&&d<'2026-12-24'&&d>'2026-11-26'),
     ['2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14','2026-12-15']);
  is(Object.keys(c).filter(d=>c[d].fertile&&d>='2026-12-24'&&d<'2027-01-21'),
     ['2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03','2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10','2027-01-11','2027-01-12'],'the next cycle, days 7–20');
  /* two cycles: no window anywhere in the future */
  const m2=A.cycModel([{start:'2026-10-01'},{start:'2026-10-29'},{start:'2026-11-26'}]);
  const c2=A.cycCalendar(m2,A.cycPredict(m2,'2026-12-01'),'2026-12-01','2027-01-31');
  is(Object.keys(c2).filter(d=>c2[d].fertile||c2[d].ovulation),[]);
});
t('doctor notes follow FIGO 2018 and need 3 cycles of the last year',()=>{
  const mk=ls=>{let d='2026-01-01';const st=[d];ls.forEach(n=>{d=plus(d,n);st.push(d)});return A.cycModel(st.map(s=>({start:s})))};
  is(A.cycFlags(mk([28,29,27,28]),'2026-06-01'),[],'regular');
  is(A.cycFlags(mk([40,42,41]),'2026-06-01'),['infrequent']);
  is(A.cycFlags(mk([22,23,22]),'2026-03-15'),['frequent']);
  is(A.cycFlags(mk([26,38,30]),'2026-05-01'),['irregular'],'spread 12');
  is(A.cycFlags(mk([40,42]),'2026-06-01'),[],'two cycles are not enough');
  is(A.cycFlags(mk([40,42,41]),'2027-06-01'),[],'cycles older than a year');
  is(A.cycFlags(A.cycModel([{start:'2026-01-01',end:'2026-01-10'},{start:'2026-02-01',end:'2026-02-10'}]),'2026-03-01'),['long-bleeding']);
});
t('day counts do not slip across a daylight-saving night',()=>{
  /* Europe: clocks change 29 Mar and 25 Oct 2026 */
  const p=A.cycPredict(A.cycModel([{start:'2026-03-20'}]),'2026-04-02');
  is([p.day,p.next.date],[14,'2026-04-17']);
  const q=A.cycPredict(A.cycModel([{start:'2026-10-20'}]),'2026-11-02');
  is([q.day,q.next.date],[14,'2026-11-17']);
});

t('two cycles of 28 and 31 days showed the next period to ±2 days: it is 4 days early to 5 late, and no fertile window is drawn',()=>{
  /* by hand: weights 0.8909 and 1, Σw 1.8909, her mean (24.945 + 31)/1.8909 = 29.587; sum of squares 4.5;
     variance (13.52 + 4.5)/3 = 6.007 (her own 4.5 is under it); k = 6.007/8.41/2 = 0.3571;
     length (0.3571 × 29 + 55.945)/2.2480 = 29.49 → 29; half t(0.90, 3) 1.638 × √(6.007 × (1 + 1/2.2480)) = 4.83;
     29.49 × (1 − e^(−4.83/29.49)) = 4.45 → 4 early, 29.49 × (e^(4.83/29.49) − 1) = 5.24 → 5 late.
     (Two cycles alone, with no knowledge of other women, gave ±8: the t quantile for one degree of freedom.) */
  const m=A.cycModel([{start:'2026-09-01'},{start:'2026-09-29'},{start:'2026-10-30'}]);
  const p=A.cycPredict(m,'2026-11-05');
  is(p.len,29);
  is([p.next.lo,p.next.hi].map(d=>Math.round((Date.parse(d)-Date.parse(p.next.date))/864e5)),[-4,5]);
  is(p.steady,false,'two cycles: phases and the fertile window are not drawn from the calendar');
  is(p.fertile,null,'and the forecast holds no window either: nothing for a screen to draw by mistake');
});
t('three cycles of 29, 33 and 30: ±4 (4.1), not ±2; four kept cycles draw the phases',()=>{
  /* by hand: Σw 0.7937 + 0.8909 + 1 = 2.6846, her mean 82.417/2.6846 = 30.70; sum of squares 8.667;
     variance (13.52 + 8.667)/4 = 5.547; k = 0.6595/3 = 0.2198; length (6.375 + 82.417)/2.9044 = 30.57 → 31;
     half t(0.90, 4) 1.533 × √(5.547 × 1.3443) = 4.19 → 3.91 early, 4.49 late → 4 and 4 */
  const m=A.cycModel([{start:'2026-07-01'},{start:'2026-07-30'},{start:'2026-09-01'},{start:'2026-10-01'}]);
  const p=A.cycPredict(m,'2026-10-05');
  is([p.next.lo,p.next.hi].map(d=>Math.round((Date.parse(d)-Date.parse(p.next.date))/864e5)),[-4,4]);
  is(p.steady,false);
  const m4=A.cycModel([{start:'2026-06-02'},{start:'2026-07-01'},{start:'2026-07-30'},{start:'2026-09-01'},{start:'2026-10-01'}]);
  is(A.cycPredict(m4,'2026-10-05').steady,true,'four cycles: drawn');
});
t('a positive ovulation test draws the window whatever the count',()=>{
  const m=A.cycModel([{start:'2026-09-01'},{start:'2026-09-29'},{start:'2026-10-30'}]);
  is(A.cycPredict(m,'2026-11-14',{lh:['2026-11-12']}).steady,true);
});

/* ---------- audit 15 Dec: first days of the made-up Period Calendar
   backup (test/fixtures/made/period-calendar.pc, as the reader returns them) ---------- */
const PC_2019=['2019-05-10','2019-06-16','2019-07-21','2019-08-22','2019-09-19','2019-10-19','2019-11-15','2019-12-17','2020-01-21','2020-02-25','2020-03-26','2020-04-29'];
const NO_21JUL=['2019-05-10','2019-06-16','2019-08-22'];
t('after a 314-day pause the cycles before it (27 to 37 days) showed "Follicular phase" and a fertile window: no window, no phase, "irregular" (C1)',()=>{
  /* the forecast's cycles: 37 35 32 28 30 27 32 35 35 30 34; spread 10 days, over 9 → irregular, not steady */
  const m=A.cycModel(PC_2019.concat(['2021-03-09']).map(s=>({start:s})));
  const p=A.cycPredict(m,'2021-03-15');
  is(m.used,[37,35,32,28,30,27,32,35,35,30,34],'the cycles before the pause by hand');
  is([m.steady,m.irregular,p.steady,p.irregular,p.fertile,p.phase],[false,true,false,true,null,'cycle']);
});
t('the steady 28 28 29 27 28 history showed "Fertile 3–8 June": the window is 1–13 June, the forecast’s uncertainty in it (C2)',()=>{
  /* last 25 May. Σw 4.0217, her mean 112.51/4.0217 = 27.98; sum of squares 2; variance (13.52 + 2)/6 = 2.587;
     k = 0.3076/5 = 0.0615; length (1.784 + 112.51)/4.0832 = 27.99; half t(0.90, 6) 1.440 × √(2.587 × 1.2449) = 2.58 →
     2.47 early, 2.71 late → 2 and 3: 22 Jun, 20–25 Jun → cycle lengths 26 and 31 at the range's ends.
     First fertile day: min(27, 26) − 18 = day 8 = 1 Jun; last: max(29, 31) − 11 = day 20 = 13 Jun.
     Most likely ovulation on cycle day 27.99 − 12.4 = 15.6 → 16 = 9 Jun, inside. */
  const m=A.cycModel(['2026-01-05','2026-02-02','2026-03-02','2026-03-31','2026-04-27','2026-05-25'].map(s=>({start:s})));
  const p=A.cycPredict(m,'2026-06-06');
  is([p.next.date,p.next.lo,p.next.hi,p.fertile.from,p.fertile.to,p.fertile.how,p.ovulation.date],
     ['2026-06-22','2026-06-20','2026-06-25','2026-06-01','2026-06-13','calendar','2026-06-09']);
});
t('21 Jul 2019 not logged: the range opened before the last period; the 67 is a possible missed entry (C5)',()=>{
  /* 10 May → 16 Jun = 37, 16 Jun → 22 Aug = 67 ≥ 1.75 × 37 = 64.75 → missed. One cycle left, her 37:
     variance 6.76 (nothing of her own yet), k = 6.76/8.41 = 0.8038; length (0.8038 × 29 + 37)/1.8038 = 33.44 → 33;
     half t(0.90, 2) 1.886 × √(6.76 × 1.5544) = 6.11 → 5.59 early, 6.71 late → 6 and 7:
     22 Aug + 33 = 24 Sep, 18 Sep – 1 Oct. */
  const m=A.cycModel(NO_21JUL.map(s=>({start:s})));
  is(m.cycles.map(c=>[c.n,c.why]),[[37,null],[67,'missed']]);
  const p=A.cycPredict(m,'2019-09-01');
  is([p.next.date,p.next.lo,p.next.hi],['2019-09-24','2019-09-18','2019-10-01']);
  /* she confirms the 67 was real: 37 and 67. Her mean (0.8909 × 37 + 67)/1.8909 = 52.87; her own variance 450
     is far over what is typical, so it stands; k = 1/2; length (14.5 + 99.96)/2.3909 = 47.87 → 48 = 9 Oct;
     half 1.638 × √(450 × 1.4183) = 41.4 → 27.7 early, 65.8 late: 11 Sep … held to day 90, 20 Nov */
  const r=A.cycModel([{start:'2019-05-10'},{start:'2019-06-16',real:true},{start:'2019-08-22'}]);
  const q=A.cycPredict(r,'2019-09-01');
  is([r.used,q.next.date,q.next.lo,q.next.hi],[[37,67],'2019-10-09','2019-09-11','2019-11-20']);
});
t('a second "Started" on 24 Aug 2019 during the 22 Aug bleed moved every day number by 2: the count stays on 22 Aug (C16)',()=>{
  const m=A.cycModel(NO_21JUL.concat(['2019-08-24']).map(s=>({start:s})));
  is(m.last,'2019-08-22');
  is(A.cycPredict(m,'2019-09-01').day,11);
});

/* 22 Dec, a tester: «У людей може бути не стабільний цикл… він очікує що програма навчиться по них і буде працювати
   як попередня». Of the generated histories: the likely days exist exactly for the person's own cycles that are not
   steady and not past the range, ovulation on cycle day (length − 12.4) and the five days before it. */
t('irregular cycles get their likely fertile days, apart from the steady window, on 3000 generated histories',()=>{
  const r=rng(20261222); let n=0;
  for(let k=0;k<3000;k++){
    const h=history(r), m=A.cycModel(h.starts.map(s=>({start:s}))), p=A.cycPredict(m,h.today), w=reference(h.starts,h.today);
    if(w.stale)continue;
    const want=w.ov&&!w.from&&m.used.length>=2&&h.today<=w.hi;
    is(!!p.approx,!!want,'case '+k+' has likely days ');
    if(!want)continue; n++;
    const f=plus(w.ov,-5);
    is([p.approx.from,p.approx.to,p.approx.ovulation,p.fertile],[between(m.last,f)>=1?f:plus(m.last,1),w.ov,w.ov,null],'case '+k+' ');
    ok(p.approx.lo<=p.approx.ovulation&&p.approx.ovulation<=p.approx.hi,'likely ovulation outside its range '+k);
  }
  ok(n>300,'the generator covered too little: '+n);
});

/* ---------- 22 Dec: the forecast learns from the first cycle on, and from her own tests ---------- */
t('one logged cycle of 34 days and the forecast still said 28 days, 24–38: it says 32, six days early to seven late',()=>{
  /* by hand: nothing of her own about spread yet, variance 2.6² = 6.76; the usual woman's 29 days counts as
     k = 6.76/2.9² = 0.8038 of a cycle: (0.8038 × 29 + 34)/1.8038 = 31.77 → 32; half t(0.90, 2) 1.886 ×
     √(6.76 × (1 + 1/1.8038)) = 6.11 → 31.77 × (1 − e^(−6.11/31.77)) = 5.56 early, 31.77 × (e^(6.11/31.77) − 1) = 6.74 late.
     4 Nov + 32 = 6 Dec, 30 Nov – 13 Dec. One cycle is not yet "her own cycles" for the window: nothing drawn. */
  const m=A.cycModel([{start:'2026-10-01'},{start:'2026-11-04'}]);
  const p=A.cycPredict(m,'2026-11-10');
  is([p.len,p.next.date,p.next.lo,p.next.hi,p.personal,p.fertile,p.approx],[32,'2026-12-06','2026-11-30','2026-12-13',false,null,null]);
});
t('twelve cycles of exactly 28: ±2 days, and ovulation on cycle day 16 with 12 luteal days after it — it was drawn on day 17',()=>{
  /* by hand: Σw 6.8744; variance 13.52/13 = 1.04; k = 0.1237/12 = 0.0103; length (0.0103 × 29 + 6.8744 × 28)/6.8847 = 28.002;
     half t(0.90, 13) 1.350 × √(1.04 × 1.1453) = 1.47 → under 2, so ±2.
     Ovulation: cycle day 28.002 − 12.4 = 15.6 → 16 (Bull 2019: the follicular phase ends on the day of ovulation).
     The most likely day in a 28-day cycle measured by LH is day 16 as well (Johnson 2018). */
  let d='2026-01-01';const st=[d];for(let i=0;i<12;i++){d=plus(d,28);st.push(d)}
  const m=A.cycModel(st.map(x=>({start:x}))), p=A.cycPredict(m,plus(d,3));
  is([p.next.date,p.next.lo,p.next.hi,p.ovulation.date],[plus(d,28),plus(d,26),plus(d,30),plus(d,15)]);
  is(between(p.ovulation.date,p.next.date)-1,12,'luteal days between ovulation and the next first day');
});
t('her own ovulation tests teach the forecast her luteal phase: 10 days, not the usual 12, moves ovulation a day later',()=>{
  /* three cycles of 30 days, the first positive LH test on cycle day 19 of each → ovulation day 20, and
     30 − 20 = 10 luteal days. The population's 12.4 counts as one such cycle: (12.4 + 3 × 10)/4 = 10.6.
     Length: Σw 2.6846, variance 13.52/4 = 3.38, k = 0.4019/3 = 0.1340 → (0.1340 × 29 + 2.6846 × 30)/2.8186 = 29.95.
     Ovulation: cycle day 29.95 − 10.6 = 19.4 → 19 = 17 Nov. Without her tests: 29.95 − 12.4 = 17.6 → 18 = 16 Nov. */
  const ps=['2026-08-01','2026-08-31','2026-09-30','2026-10-30'].map(x=>({start:x})), lh=['2026-08-19','2026-09-18','2026-10-18'];
  const m=A.cycModel(ps,{lh:lh});
  is([m.lutealN,+m.luteal.toFixed(2)],[3,10.6]);
  is(A.cycPredict(m,'2026-11-02',{lh:lh}).ovulation.date,'2026-11-17');
  is(A.cycPredict(A.cycModel(ps),'2026-11-02').ovulation.date,'2026-11-16','without tests');
  /* the calendar shows the past ovulations where they were measured: the day after each test */
  const c=A.cycCalendar(m,A.cycPredict(m,'2026-11-02',{lh:lh}),'2026-08-01','2026-10-29');
  is(Object.keys(c).filter(x=>c[x].ovulation),['2026-08-20','2026-09-19','2026-10-19']);
  /* a positive test in this cycle on day 19: ovulation 18 Nov, then her 10.6 → 11 luteal days, period 30 Nov */
  const q=A.cycPredict(m,'2026-11-18',{lh:lh.concat(['2026-11-17'])});
  is([q.ovulation.date,q.ovulation.source,q.next.date],['2026-11-18','lh','2026-11-30']);
  /* a test four days before the next period would mean 3 luteal days: not a luteal phase, nothing is learned */
  const odd=A.cycModel(ps,{lh:['2026-08-26','2026-09-25','2026-10-25']});
  is([odd.lutealN,odd.luteal],[0,12.4]);
});
t('a temperature rise in a past cycle counts as her measured ovulation too',()=>{
  /* cycle 20 Nov → 20 Dec; the three-over-six rise of the test above puts ovulation on 6 Dec;
     luteal days 7–19 Dec = 13; (12.4 + 13)/2 = 12.7 */
  const temps={'2026-12-01':36.40,'2026-12-02':36.50,'2026-12-03':36.40,'2026-12-04':36.45,'2026-12-05':36.50,'2026-12-06':36.40,
    '2026-12-07':36.60,'2026-12-08':36.65,'2026-12-09':36.75};
  const m=A.cycModel([{start:'2026-11-20'},{start:'2026-12-20'}],{temps:temps});
  is([m.lutealN,+m.luteal.toFixed(2),A.cycIso(m.ovs['2026-11-20'])],[1,12.7,'2026-12-06']);
});
t('nothing of hers yet: no first day gives no forecast, and a model with no tests keeps the usual luteal phase',()=>{
  is(A.cycPredict(A.cycModel([]),'2026-12-01'),null);
  const m=A.cycModel([{start:'2026-12-01'}]);
  is([m.half,m.luteal,m.lutealN],[null,12.4,0]);
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
