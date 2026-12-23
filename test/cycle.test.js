/* OVERHUMAN — the cycle forecast is the calendar method, done right

   domain/cycle.js against:
     1. an independent implementation of the same published method, written
        here from the sources (FIGO 2018, Wilcox 1995, Lenton 1984) and not
        from the code: dates as JS Date objects stepped one day at a time,
        not day numbers — run over thousands of generated histories with
        missed logs, pauses and duplicates mixed in;
     2. invariants any forecast must keep (a 6-day window ending on the
        ovulation day, a range that holds its own estimate, phases that never
        run backwards through a cycle);
     3. cases worked out by hand, written next to each.
   The real Period Calendar history is held in test/cycle-import.test.js,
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
  let len=28,half=null;
  if(used.length>=2){
    /* the newest cycle weighs 1, one six cycles older weighs a half */
    let W=0,X=0;const w=[];
    for(let i=0;i<used.length;i++){const age=used.length-1-i;w.push(Math.pow(2,-age/6))}
    used.forEach((x,i)=>{W+=w[i];X+=w[i]*x});len=X/W;
    /* the range: an 80 % prediction interval, sample SD × t(0.90, n − 1) × √(1 + 1/n),
       t from the published table (df 1…20), 1.28 past it (audit F9) */
    const T80=[0,3.078,1.886,1.638,1.533,1.476,1.440,1.415,1.397,1.383,1.372,1.363,1.356,1.350,1.345,1.341,1.337,1.333,1.330,1.328,1.325];
    const n=used.length, m=used.reduce((a,x)=>a+x,0)/n, s=Math.sqrt(used.reduce((a,x)=>a+(x-m)**2,0)/(n-1));
    half=Math.max(2,Math.round((n-1<T80.length?T80[n-1]:1.28)*s*Math.sqrt(1+1/n)));
  }
  const L=Math.round(len), next=plus(last,L);
  let lo=half==null?plus(last,24):plus(next,-half), hi=half==null?plus(last,38):plus(next,half);
  /* a period cannot come before day 15 or count after day 90 */
  if(between(last,lo)<15)lo=plus(last,15);
  if(between(last,hi)>90)hi=plus(last,90);
  /* ovulation 12 days before the next period (Bull 2019, luteal 12.4) */
  const ov=plus(next,-12);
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
t('one first day: day 9, the whole normal 24–38 span, ovulation 12 days before day 29, no window and no phase',()=>{
  /* first day 1 Dec; 28-day default → 29 Dec; range 1 Dec + 24 = 25 Dec … 1 Dec + 38 = 8 Jan;
     ovulation 29 Dec − 12 = 17 Dec; one first day is no history: no window, no phase name */
  const p=A.cycPredict(A.cycModel([{start:'2026-12-01'}]),'2026-12-09');
  is([p.day,p.personal,p.next.date,p.next.lo,p.next.hi,p.next.inDays],[9,false,'2026-12-29','2026-12-25','2027-01-08',20]);
  is([p.ovulation.date,p.fertile,p.phase,p.steady],['2026-12-17',null,'cycle',false]);
});
t('four cycles of exactly 28: ±2 days, the window cycle days 8–19 (1–12 Dec), ovulation 10 Dec',()=>{
  /* 24 Nov + 28 = 22 Dec, range 20–24 Dec (cycle lengths 26 and 30 at its ends).
     Rhythm method: shortest min(28, 26) − 18 = day 8 = 1 Dec; longest max(28, 30) − 11 = day 19 = 12 Dec.
     Ovulation 22 Dec − 12 = 10 Dec, inside it. */
  const m=A.cycModel(['2026-08-04','2026-09-01','2026-09-29','2026-10-27','2026-11-24'].map(s=>({start:s})));
  const p=A.cycPredict(m,'2026-11-30');
  is([p.personal,p.steady,p.len,p.next.date,p.next.lo,p.next.hi,p.ovulation.date,p.fertile.from,p.fertile.to,p.day,p.phase],
     [true,true,28,'2026-12-22','2026-12-20','2026-12-24','2026-12-10','2026-12-01','2026-12-12',7,'follicular']);
  is(A.cycPredict(m,'2026-12-01').phase,'fertile','day 8 opens the window');
  is(A.cycPredict(m,'2026-12-12').phase,'fertile','day 19 closes it');
  is(A.cycPredict(m,'2026-12-13').phase,'luteal');
});
t('a missed first day (a 56-day "cycle" in a 28-day person) is left out, with its reason',()=>{
  const c=A.cycCycles(['2026-01-01','2026-01-29','2026-02-26','2026-03-26','2026-05-21','2026-06-18'].map(s=>({start:s})));
  is(c.map(x=>[x.n,x.why]),[[28,null],[28,null],[28,null],[56,'missed'],[28,null]]);
  /* she says it was one real cycle: it counts */
  const r=A.cycCycles(['2026-01-01','2026-01-29','2026-02-26'].map(s=>({start:s})).concat([{start:'2026-03-26',real:true},{start:'2026-05-21'},{start:'2026-06-18'}]));
  is(r.map(x=>[x.n,x.why]),[[28,null],[28,null],[28,null],[56,null],[28,null]]);
});
t('a pause of 794 days and a duplicate entry 4 days apart are left out; the cycle counts from the first entry',()=>{
  /* 26 Feb → 11 Apr 2019 = 44 days: the 2 Mar entry is the same bleed */
  const c=A.cycCycles(['2016-12-24','2019-02-26','2019-03-02','2019-04-11'].map(s=>({start:s})));
  is(c.map(x=>[x.n,x.why]),[[794,'gap'],[4,'short'],[44,null]]);
});
t('a cycle that began a pregnancy is not a cycle length',()=>{
  const c=A.cycCycles([{start:'2026-01-01'},{start:'2026-01-30',preg:true},{start:'2026-11-20'}]);
  is(c.map(x=>x.why),[null,'pregnancy']);
});
t('recent cycles weigh more: 30,30,30,30,30,30 then 24,24,24,24,24,24 → 26',()=>{
  /* weights 2^-(age/6): ages 11..6 for the 30s, 5..0 for the 24s.
     Σw(30s)=2^-1·Σ2^-(a/6), a=0..5 = 0.5·S; Σw(24s)=S, S=Σ2^-(a/6) a=0..5.
     mean = (30·0.5S + 24·S)/(1.5S) = (15+24)/1.5 = 26 */
  let d='2025-01-01';const st=[d];
  [30,30,30,30,30,30,24,24,24,24,24,24].forEach(n=>{d=plus(d,n);st.push(d)});
  const m=A.cycModel(st.map(s=>({start:s})));
  ok(Math.abs(m.len-26)<1e-9,'len '+m.len);
});
t('a positive LH test moves ovulation to the next day and the period 12 days after it',()=>{
  const m=A.cycModel(['2026-10-01','2026-10-29','2026-11-26'].map(s=>({start:s})));
  /* LH positive 13 Dec → ovulation 14 Dec, period 14 Dec + 12 = 26 Dec ±3; window 9–14 Dec */
  const p=A.cycPredict(m,'2026-12-15',{lh:['2026-12-13']});
  is([p.ovulation.date,p.ovulation.source,p.next.date,p.next.lo,p.next.hi,p.fertile.from,p.fertile.to],
     ['2026-12-14','lh','2026-12-26','2026-12-23','2026-12-29','2026-12-09','2026-12-14']);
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
  const p=A.cycPredict(m,'2026-11-30');      // due 24 Nov, range to 26 Nov
  is([p.next.date,p.late,p.phase],['2026-11-24',6,'late']);
  is(A.cycPredict(m,'2026-11-26').phase,'cycle','the last day of the range is not late yet');
  is(A.cycPredict(m,'2026-11-27').phase,'late','the day after it is');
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
  /* four cycles of 28: 26 Nov + 28 = 24 Dec ±2; period length (4+5+5)/3 → 5;
     window: day 26 − 18 = 8 (3 Dec) to day 30 − 11 = 19 (14 Dec); ovulation 24 Dec − 12 = 12 Dec.
     The past cycle 29 Oct → 26 Nov: ovulation 26 Nov − 12 = 14 Nov. The next forecast cycle
     (24 Dec) repeats the window on its days 8–19 and its ovulation 24 Dec + 28 − 12 = 9 Jan. */
  const p=A.cycPredict(m,'2026-12-01');
  const c=A.cycCalendar(m,p,'2026-11-01','2027-01-31');
  is(Object.keys(c).filter(d=>c[d].period==='logged'),['2026-11-01','2026-11-02','2026-11-26','2026-11-27','2026-11-28','2026-11-29','2026-11-30']);
  is(Object.keys(c).filter(d=>c[d].period==='predicted').slice(0,5),['2026-12-24','2026-12-25','2026-12-26','2026-12-27','2026-12-28']);
  is(Object.keys(c).filter(d=>c[d].ovulation),['2026-11-14','2026-12-12','2027-01-09']);
  is(Object.keys(c).filter(d=>c[d].fertile&&d<'2026-12-31'&&d>'2026-12-01'),
     ['2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14']);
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

t('two cycles of 28 and 31 days showed the next period to ±2 days: it is ±8, and no fertile window is drawn',()=>{
  /* by hand: mean (weighted) 29.6 → 30; sample SD of 28, 31 = 2.121; t(0.90, 1) = 3.078;
     √(1 + 1/2) = 1.2247 → 2.121 × 3.078 × 1.2247 = 8.0 → ±8 */
  const m=A.cycModel([{start:'2026-09-01'},{start:'2026-09-29'},{start:'2026-10-30'}]);
  const p=A.cycPredict(m,'2026-11-05');
  is([p.next.lo,p.next.hi].map(d=>Math.round((Date.parse(d)-Date.parse(p.next.date))/864e5)),[-8,8]);
  is(p.steady,false,'two cycles: phases and the fertile window are not drawn from the calendar');
  is(p.fertile,null,'and the forecast holds no window either: nothing for a screen to draw by mistake');
});
t('three cycles of 29, 33 and 30: ±5 (4.53), not ±2; four kept cycles draw the phases',()=>{
  /* by hand: sample SD 2.082; t(0.90, 2) 1.886; √(4/3) 1.1547 → 4.53 → ±5 */
  const m=A.cycModel([{start:'2026-07-01'},{start:'2026-07-30'},{start:'2026-09-01'},{start:'2026-10-01'}]);
  const p=A.cycPredict(m,'2026-10-05');
  is([p.next.lo,p.next.hi].map(d=>Math.round((Date.parse(d)-Date.parse(p.next.date))/864e5)),[-5,5]);
  is(p.steady,false);
  const m4=A.cycModel([{start:'2026-06-02'},{start:'2026-07-01'},{start:'2026-07-30'},{start:'2026-09-01'},{start:'2026-10-01'}]);
  is(A.cycPredict(m4,'2026-10-05').steady,true,'four cycles: drawn');
});
t('a positive ovulation test draws the window whatever the count',()=>{
  const m=A.cycModel([{start:'2026-09-01'},{start:'2026-09-29'},{start:'2026-10-30'}]);
  is(A.cycPredict(m,'2026-11-14',{lh:['2026-11-12']}).steady,true);
});

/* ---------- audit 15 Dec: real first days from the de-identified Period Calendar
   backup (test/fixtures/real/period-calendar-deidentified.pc, as the reader returns them) ---------- */
const PC_2016=['2015-12-19','2016-01-21','2016-02-17','2016-03-22','2016-05-13','2016-07-12','2016-08-23','2016-09-24','2016-11-01','2016-12-24'];
const NO_17FEB=['2015-12-19','2016-01-21','2016-03-22'];
t('after a 794-day pause the 2016 cycles (33 to 60 days) showed "Follicular phase · Fertile 21–26 March": no window, no phase, "irregular" (C1)',()=>{
  /* the forecast's cycles: 33 27 34 52 60 42 32 38 53; spread 33 days, far over 9 → irregular, not steady */
  const m=A.cycModel(PC_2016.concat(['2019-02-26']).map(s=>({start:s})));
  const p=A.cycPredict(m,'2019-03-05');
  is(m.used,[33,27,34,52,60,42,32,38,53],'the 2016 cycles by hand');
  is([m.steady,m.irregular,p.steady,p.irregular,p.fertile,p.phase],[false,true,false,true,null,'cycle']);
});
t('the steady 28 28 29 27 28 history showed "Fertile 3–8 June": the window is 1–12 June, the forecast’s uncertainty in it (C2)',()=>{
  /* last 25 May; 22 Jun ±2 → cycle lengths 26 and 30 at the range's ends.
     First fertile day: min(27, 26) − 18 = day 8 = 1 Jun; last: max(29, 30) − 11 = day 19 = 12 Jun.
     Most likely ovulation 22 Jun − 12 = 10 Jun, inside. */
  const m=A.cycModel(['2026-01-05','2026-02-02','2026-03-02','2026-03-31','2026-04-27','2026-05-25'].map(s=>({start:s})));
  const p=A.cycPredict(m,'2026-06-06');
  is([p.next.date,p.next.lo,p.next.hi,p.fertile.from,p.fertile.to,p.fertile.how,p.ovulation.date],
     ['2026-06-22','2026-06-20','2026-06-24','2026-06-01','2026-06-12','calendar','2026-06-10']);
});
t('17 Feb 2016 not logged: the range read 24 Feb – 23 Jul, opening before the last period; the 61 is a possible missed entry (C5)',()=>{
  /* 19 Dec → 21 Jan = 33, 21 Jan → 22 Mar = 61 ≥ 1.75 × 33 = 57.75 → missed. One cycle left:
     the population span, 22 Mar + 24 = 15 Apr … 22 Mar + 38 = 29 Apr. */
  const m=A.cycModel(NO_17FEB.map(s=>({start:s})));
  is(m.cycles.map(c=>[c.n,c.why]),[[33,null],[61,'missed']]);
  const p=A.cycPredict(m,'2016-04-01');
  is([p.next.lo,p.next.hi],['2016-04-15','2016-04-29']);
  /* she confirms the 61 was real: 33 and 61 → 48 ± 75 days, held to days 15–90: 6 Apr … 20 Jun */
  const r=A.cycModel([{start:'2015-12-19'},{start:'2016-01-21',real:true},{start:'2016-03-22'}]);
  const q=A.cycPredict(r,'2016-04-01');
  is([r.used,q.next.date,q.next.lo,q.next.hi],[[33,61],'2016-05-09','2016-04-06','2016-06-20']);
});
t('a second "Started" on 24 Mar 2016 during the 22 Mar bleed moved every day number by 2: the count stays on 22 Mar (C16)',()=>{
  const m=A.cycModel(NO_17FEB.concat(['2016-03-24']).map(s=>({start:s})));
  is(m.last,'2016-03-22');
  is(A.cycPredict(m,'2016-04-01').day,11);
});

/* 22 Dec, a tester: «У людей може бути не стабільний цикл… він очікує що програма навчиться по них і буде працювати
   як попередня». Of the generated histories: the likely days exist exactly for the person's own cycles that are not
   steady and not past the range, ovulation 12 days before the next period and the five days before it. */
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

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
