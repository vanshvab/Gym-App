/* OVERHUMAN — the cycle, recorded and shown
   First day, pain, flow. Marks on the weight chart. The day of the cycle,
   and the length of the last one — which is what widens the measurement
   window, the one place this touches the engine.

   WHAT THIS DELIBERATELY DOES NOT DO: program by phase. Not because the
   cycle does not matter, but because no number worth assigning comes out of
   the evidence (SEX-AND-CYCLE.md §5: across 78 studies the effect of phase
   on performance is −0.06, interval −0.16 to +0.04; the one meta-analysis
   that found more has 95% heterogeneity and rates its own confidence low),
   and because the phase cannot be known from a calendar anyway. The engine
   already adapts to the real day: a rep that drops stops sets being added,
   whatever week of the cycle it is. That is the individual approach every
   one of those reviews asks for.

   What the cycle DOES change here:
     - it explains a dip, next to it, when pain or bad sleep was logged;
     - it explains the scale. Water peaks on day one — about a third to half
       a kilogram on average, over a kilogram in some women in some cycles —
       and the expenditure measurement reads half a kilogram of water over a
       fortnight as 275 kcal a day of fat. Marking the first day on the chart
       is how a reader can see that for themselves;
     - it sets the measurement window to the last cycle's length.

   Privacy: everything here lives in the separate store (core/private.js),
   never in a backup, and only the first days are kept — no temperature, no
   tests, nothing else. See SECURITY.md.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Day of the cycle, counting the first day of the last period as day 1.
   Null when nothing has been recorded, or when the last record is further
   back than any plausible cycle — a stale number is worse than none. */
function cycleDay(){
  const ps=(PRIV.periods||[]).slice().sort();
  if(!ps.length)return null;
  const last=ps[ps.length-1], n=dayGap(last,today())+1;
  return (n>=1&&n<=90)?n:null;
}
/* The lengths of the cycles there is evidence for: the gap between one first
   day and the next. */
function cycleLens(){
  const ps=(PRIV.periods||[]).slice().sort(), out=[];
  for(let i=1;i<ps.length;i++){
    const n=dayGap(ps[i-1],ps[i]);
    if(n>=15&&n<=90)out.push({from:ps[i-1],to:ps[i],n:n});
  }
  return out;
}

/* The card. Only for someone who has said they have a cycle: the question is
   asked of those it can concern, and the answer is already intimate. */
function cycleCard(){
  if(typeof hasCycle!=='function'||!hasCycle())return'';
  const d=cycleDay(), lens=cycleLens();
  const avg=lens.length?Math.round(lens.reduce(function(a,x){return a+x.n},0)/lens.length):null;
  let h='<div class="sectitle">Цикл</div><div class="card">';
  h+='<div class="spread"><div class="readout"><b class="num">'+(d?'День '+d:'—')+'</b>'+
    '<span>'+(avg?'цикл ~'+avg+' дн.':'перший день ще не записано')+'</span></div>'+
    '<button class="btn sm" onclick="cycleSheet()">Записати</button></div>';
  /* The cycle as a strip: one cell a day from the last first day, the first
     days of bleeding filled. Nothing is predicted — a forecast of the next
     period would be a number the app does not have. */
  if(d){
    const n=Math.max(d,avg||28);
    let cells='';
    for(let i=1;i<=Math.min(n,45);i++){
      const date=addDays((PRIV.periods||[]).slice().sort().pop(),i-1);
      const rec=privDay(date)||{};
      const bleed=rec.flow>0;
      cells+='<span class="cc'+(bleed?' bleed':'')+(i===d?' now':'')+'" title="'+esc(date)+'"></span>';
    }
    h+='<div class="cstrip">'+cells+'</div>'+
       '<div class="tiny dim" style="margin-top:6px">Залито — дні, коли записано кровотечу. Нічого не прогнозується.</div>';
  }
  /* The lengths, when there are two or more first days. */
  if(lens.length)
    h+='<div class="tiny dim" style="margin-top:10px">Останні цикли: '+
      lens.slice(-6).map(function(x){return x.n+' дн.'}).join(' · ')+'</div>';
  /* The one place it touches the engine. */
  h+='<p class="tiny muted" style="margin:12px 0 0">'+
    (avg?'Вікно виміру витрат береться за довжиною циклу — '+avg+' днів, а не 14: вода циклу інакше читається як жир.'
        :'Коли буде два записані перші дні, вікно виміру витрат візьме довжину циклу замість 14 днів: вода циклу інакше читається як жир.')+
    '</p>';
  h+='<p class="tiny dim" style="margin:8px 0 0">Сети, вагу й калорії за днем циклу застосунок не міняє: із доказів не виводиться число, яке можна було б призначити. Просідання повторів рушій бачить сам, у цієї людини й цього тижня.</p>';
  return h+'</div>';
}

/* Record: a first day, and today's pain and flow. */
function cycleSheet(){
  const rec=privDay(today())||{};
  const scale=function(name,cur,fn){
    let s='<div class="scale" role="group">';
    for(let i=0;i<=3;i++)
      s+='<button aria-pressed="'+(cur===i)+'" onclick="'+fn+'('+i+')">'+i+'</button>';
    return s+'</div>';
  };
  sheet('<h3>Цикл</h3>'+
    '<button class="btn block primary" onclick="cycleFirstDay()">Сьогодні перший день</button>'+
    '<p class="tiny muted" style="margin:10px 0 0">Записується лише дата. Ні температура, ні тести, ні будь-що інше — і це сховище не потрапляє в резервну копію.</p>'+
    '<div class="sectitle" style="margin-top:18px">Сьогодні</div>'+
    '<div class="setrow2"><span>Кровотеча</span>'+scale('flow',rec.flow,'cycleSet(\'flow\',')+'</div>'+
    '<div class="setrow2"><span>Біль</span>'+scale('pain',rec.pain,'cycleSet(\'pain\',')+'</div>'+
    cycleList());
}
function cycleList(){
  const ps=(PRIV.periods||[]).slice().sort().reverse();
  if(!ps.length)return'';
  return'<div class="sectitle" style="margin-top:18px">Записані перші дні</div><div class="card stack">'+
    ps.slice(0,12).map(function(d){
      return'<div class="lrow"><span class="grow tiny">'+fmtD(d)+'</span>'+
        delBtn('Прибрати дату?','Цей перший день буде видалено.',function(){removePeriod(d);cycleSheet();render()})+'</div>';
    }).join('')+'</div>';
}
function cycleFirstDay(){
  addPeriod(today());
  setPrivDay(today(),{flow:Math.max(1,(privDay(today())||{}).flow||1)});
  cycleSheet();render();
}
function cycleSet(k,v){
  const r={}; r[k]=v; setPrivDay(today(),r);
  cycleSheet();render();
}

/* The marks for the weight chart: the index of every point whose date is a
   recorded first day. */
function cycleMarks(pts){
  if(typeof hasCycle!=='function'||!hasCycle())return[];
  const ps=(PRIV.periods||[]), out=[];
  pts.forEach(function(p,i){if(p.date&&ps.indexOf(p.date)>=0)out.push({i:i})});
  return out;
}
