/* Analytics › Gym › Trend and Progress by exercise, as Ivan approved them on 14 Dec
   («Тренди A, Прогрес P2? Ок, але не кругами. Заради бога.»).

   On a Hevy export (test/fixtures/made/hevy-full.csv, 14 April 2025 – 20 April 2026, with two weeks off taken out
   of it here: 30 March and 13 April), the page's clock frozen three days after its last workout, so every number is fixed:

   - the headline (Ivan, 15 Dec: T1, and the one comparison rule of docs/team/specs/compare-rule.md): the average
     of the period's finished weeks with workouts, the last of them against those before it, the week still going
     against the same days, no arrow and no colour that judges; the dashed average; each column read out — all
     equal what is counted
     straight off the CSV here in Node (working sets: every row that is not a warm-up set or the timed "Warm Up" block and has reps, a time or a
     distance; volume: kg × reps of those rows, twice for a pair of dumbbells; weeks start on Monday) — never off the screen's own selectors;
   - the three things Ivan saw on 15 Dec, each its own test: «▲» when the week before was empty, an unfinished week
     judged against a whole one, a year that compared a month with a month;
   - the record dots are liftNewBests, read in one pass (trdRecords): the pass equals the one-call-at-a-time
     function for every session of the year;
   - the finger on the chart: dragged sideways, the reading snaps to the column under the finger (the column
     hit area the browser finds at that point), the chart does not move, the headline keeps its height, and
     a tap on the column being read puts the headline back;
   - a week with sets and no RIR on the stimulating-reps chart has no number: "—", an outlined stub, not 0;
   - the bars rise when the card appears and stand still under reduce-motion;
   - Progress by exercise, the three things Ivan saw on screen: a bodyweight lift said "0 kg"; a verdict did
     not say what date it was as of; every read lift said "· 6 sessions", which is the rule's constant.

   Through test/probe.js on the iPhone 13 viewport, with touch. */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function eq(a,b,m){if(a!==b)throw new Error((m||'')+': got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The export has no week off this spring, and the headline's rules are about one: the workouts of these days are left
   out before anything reads the file, the app or this test. The last workout is then Monday 20 April.
   Two sets of the last four weeks (9 and 20 Apr) are marked "failure", which is no reps in reserve; they are read as ordinary
   sets here, so that four weeks stand with no word on the reserve at all. */
const OFF=/^[^"]*,"(30 Mar|2 Apr|3 Apr|13 Apr|14 Apr|19 Apr|24 Apr|26 Apr) 2026,/;
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8').split('\n').filter(l=>!OFF.test(l))
  .map(l=>/^[^"]*,"(9|20) Apr 2026,/.test(l)?l.replace(',failure,',',normal,'):l).join('\n');
const CLOCK='2026-04-23T12:00:00';                 // the Thursday after the last workout (Mon 20 Apr 2026)
const TODAY='2026-04-23';

/* ---- the CSV, read here and nowhere else ---- */
function parseCSV(s){
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<s.length;i++){const c=s[i];
    if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;
    else if(c===','){row.push(f);f=''}
    else if(c==='\n'){row.push(f);rows.push(row);row=[];f=''}
    else if(c!=='\r')f+=c}
  if(f||row.length){row.push(f);rows.push(row)}
  return rows;
}
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pad=n=>String(n).padStart(2,'0');
const dayOf=s=>{const m=s.match(/^(\d{1,2}) (\w{3}) (\d{4})/);return m[3]+'-'+pad(MON.indexOf(m[2])+1)+'-'+pad(+m[1])};
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const monday=d=>{const x=new Date(d+'T12:00:00Z');return addD(d,-((x.getUTCDay()+6)%7))};
const [H,...R]=parseCSV(CSV).filter(r=>r.length>5), col=k=>H.indexOf(k);
/* The "Warm Up" — a timed block of minutes in most sessions, no muscle — is part of the session,
   not a set (audit T6, 15 Dec: «Чи всі данні рахуються вірно»); a hold (Plank, Dead Hang) still is. */
const SETS=R.map(r=>({sess:r[col('title')]+'|'+r[col('start_time')],date:dayOf(r[col('start_time')]),type:r[col('set_type')],
  ex:r[col('exercise_title')],
  w:+r[col('weight_kg')]||0,reps:+r[col('reps')]||0,sec:+r[col('duration_seconds')]||0,km:+r[col('distance_km')]||0,rpe:r[col('rpe')]}))
  .filter(x=>x.type!=='warmup'&&x.ex!=='Warm Up'&&(x.reps>0||x.sec>0||x.km>0));
/* a week (Monday a, a+7) in the CSV's own numbers */
/* kilograms lifted: weight × reps, both dumbbells of a pair (Ivan, 23 Dec 2026). Read off the export's 15 dumbbell
   titles by hand: all fourteen "… (Dumbbell)" are done with two, "Dumbbell Row" with one. */
const KG=x=>x.w*x.reps*(/\(Dumbbell\)/.test(x.ex)?2:1);
function csvWeek(a){
  const b=addD(a,7), s=SETS.filter(x=>x.date>=a&&x.date<b);
  return{sets:s.length,vol:s.reduce((v,x)=>v+KG(x),0),rated:s.filter(x=>x.rpe!==''||x.type==='failure').length,sessions:new Set(s.map(x=>x.sess)).size};
}

(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:CLOCK,page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const pg=P.page;
  const n=await pg.evaluate(csv=>{ST.sessions=[];hevyImport(csv);ST.settings.newDesign=true;ST.settings.exProgAll=true;
    viewSet('prog.exOpen',1);viewSet('prog.period','12w');viewSet('prog.metric','sets');viewSet('stats.scope','gym');save();
    if(typeof closeSheet==='function')closeSheet();return ST.sessions.length},CSV);
  must(n===194,'the history is not in: '+n+' sessions');
  must(await pg.evaluate(()=>today())===TODAY,'the page clock is not '+TODAY);
  must(await pg.evaluate(()=>weekStart('2026-04-23'))==='2026-04-20','weeks do not start on Monday here');
  await P.screen("TAB='prog';NAV=[]",'#progtrend .tndchart');
  const CUR=monday(TODAY);

  /* The import marks a value nobody lifts as odd and shows it for checking; such a set
     is in the CSV and not a working set. The two counts differ by exactly those, and the weeks read below have none. */
  let ODD={};
  await t('precondition: the CSV read here and the import count the same working sets, week by week, over the year',async()=>{
    const bad=[];
    for(let i=0;i<53;i++){const a=addD(CUR,-7*i), x=csvWeek(a);
      const y=await pg.evaluate(a=>{const b=addDays(a,7),ss=ST.sessions.filter(s=>s.date>=a&&s.date<b);
        let odd=0;ss.forEach(s=>s.entries.forEach(e=>e.sets.forEach(x=>{if(x.odd&&!x.warm)odd++})));return{n:countSets(ss),odd}},a);
      if(y.odd)ODD[a]=y.odd;
      if(x.sets!==y.n+y.odd)bad.push(a+' csv '+x.sets+' app '+y.n+' + '+y.odd+' odd')}
    ok(!bad.length,'weeks differ: '+bad.join('; '));
    ok(Object.keys(ODD).every(a=>a<addD(CUR,-7*26)),'a flagged set falls inside the half year read below: '+JSON.stringify(ODD));
  });

  /* The headline (Ivan, 15 Dec: T1, and «І так зі всім» — one rule for every comparison,
     docs/team/specs/compare-rule.md), worked out here from the CSV by the rule's own words, not by compare.js:
     the period's finished weeks (months) that had workouts — a week with none is a break, not a 0 — their average
     once there are 2; the last of them against the average of those before it once there are 3; the week still
     going only against the same first days of those weeks, once there are 3 of them, else "so far". */
  const mean=(a)=>a.reduce((s,x)=>s+x,0)/a.length;
  const head=()=>pg.evaluate(()=>{const e=document.querySelector('#progtrend .tndhead'),b=e.querySelector('.tndbig b');
    return{when:e.querySelector('.tndwhen').textContent,big:b?b.textContent:'',unit:b?e.querySelector('.tndbig span').textContent:'',
      lines:[...e.querySelectorAll('.tnddl')].map(l=>l.textContent),judged:document.querySelectorAll('#progtrend .ok,#progtrend .warn,#progtrend .bad').length,
      text:document.querySelector('#progtrend').textContent}});
  const fmt=n=>n.toLocaleString('en-US');
  const fmtD=d=>{const x=new Date(d+'T00:00:00Z');return x.getUTCDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][x.getUTCMonth()]};
  const FIRST=SETS.reduce((m,x)=>x.date<m?x.date:m,'9999');
  /* a metric of the CSV's working sets from day a to day b, both included */
  const VAL={sets:s=>s.length, vol:s=>s.reduce((v,x)=>v+KG(x),0)};
  const span=(a,b,met)=>VAL[met||'sets'](SETS.filter(x=>x.date>=a&&x.date<=b));
  function rule(by,n,met){
    const cols=[];
    for(let k=n-1;k>=0;k--){let a,b;
      if(by==='w'){a=addD(CUR,-7*k);b=addD(a,6)}
      else{const y=+TODAY.slice(0,4),m=+TODAY.slice(5,7)-1-k;a=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);b=addD(new Date(Date.UTC(y,m+1,1)).toISOString().slice(0,10),-1)}
      cols.push({a,b,open:k===0})}
    const had=c=>SETS.some(x=>x.date>=c.a&&x.date<=c.b);
    const done=cols.filter(c=>!c.open&&c.a>=FIRST&&had(c)).map(c=>Object.assign(c,{v:span(c.a,c.b,met)}));
    const o={done,avg:done.length>=2?mean(done.map(c=>c.v)):null,last:done[done.length-1]||null};
    const base=done.slice(0,-1);
    if(base.length>=3){o.baseN=base.length;o.delta=o.last.v-mean(base.map(c=>c.v))}
    const oc=cols[cols.length-1], days=Math.round((new Date(TODAY)-new Date(oc.a))/864e5)+1;
    o.so={days,v:span(oc.a,TODAY,met),n:done.length,same:done.length>=3?mean(done.map(c=>{let e=addD(c.a,days-1);if(e>c.b)e=c.b;return span(c.a,e,met)})):null};
    return o;
  }
  const signed=(d,f)=>(d>0?'+':'−')+f(Math.abs(d));
  const setsW=v=>{const n=Math.round(v);return n+' '+(n===1?'set':'sets')};

  await t('12 wk, sets: the average of the finished weeks with workouts, the last one against those before it, this week against the same days, from the CSV',async()=>{
    const R=rule('w',12);
    ok(R.done.length>=4&&R.done.length<11,'precondition: some finished weeks had no workouts ('+R.done.length+' of 11 did)');
    const h=await head();
    eq(h.big,fmt(Math.round(R.avg)),'the big number ('+R.done.map(c=>c.v).join('+')+' / '+R.done.length+')');
    ok(/a week/.test(h.unit),'the unit says a week: '+h.unit);
    eq(h.lines[0],signed(R.delta,setsW)+' vs the average of the '+R.baseN+' weeks before','the last full week ('+R.last.v+') against the ones before it');
    eq(h.lines[1],signed(R.so.v-R.so.same,setsW)+' vs the same days of the '+R.so.n+' weeks before','this week ('+R.so.v+' in '+R.so.days+' days) against the same days ('+R.so.same.toFixed(2)+')');
    eq(h.judged,0,'a colour that judges in the card');
  });

  await t('12 wk, sets: the dashed average is the mean of the finished weeks with workouts, from the CSV',async()=>{
    const R=rule('w',12);
    const got=await pg.evaluate(()=>document.querySelector('#progtrend .tndavgv').textContent);
    eq(got,String(Math.round(R.avg)),'the average ('+R.done.map(c=>c.v).join('+')+' / '+R.done.length+')');
  });

  /* Ivan, 15 Dec: «Завжди показує що прогресую, хоч це і не правда» — this week had 10 sets in four days, the
     week before none, and the card said «▲ 10 sets vs the week before» in green. */
  await t('the trend says ▲ when the week before was empty — it must not: no arrow, no colour, the open week is not the headline',async()=>{
    await P.screen("viewSet('prog.period','4w');viewSet('prog.metric','sets');TAB='prog';NAV=[]",'#progtrend .tndchart');
    ok(csvWeek(CUR).sets>0&&csvWeek(addD(CUR,-7)).sets===0,'precondition: this week has sets in the CSV and the week before none');
    const R=rule('w',4), h=await head();
    const arrow=h.text.match(/.{0,20}[▲▼].{0,30}/);
    ok(!arrow,'an arrow in the card: '+(arrow&&arrow[0]));
    eq(h.judged,0,'a colour that judges in the card');
    /* one finished week with workouts in the period: no average, no comparison — that week, named */
    eq(R.done.length,1,'precondition: one finished week of the four had workouts');
    eq(h.big,fmt(R.last.v),'the big number is the last full week, not this one');
    ok(h.when.indexOf('Last full week with workouts')===0&&h.when.indexOf(fmtD(R.last.a))>=0,'the headline names the week: '+h.when);
  });

  await t('an unfinished week is not judged against a whole one: under three weeks to hold it against it is only "so far"; with them, the same days',async()=>{
    const R4=rule('w',4), h4=await head();
    eq(h4.lines.join(' | '),R4.so.v+' sets so far','4 wk: the week still going ('+R4.so.days+' days)');
    await P.screen("viewSet('prog.period','12w');viewSet('prog.metric','sets');TAB='prog';NAV=[]",'#progtrend .tndchart');
    const R=rule('w',12), h=await head(), whole=mean(R.done.map(c=>c.v));
    ok(Math.round(R.so.same)!==Math.round(whole),'precondition: the same days ('+R.so.same+') are not whole weeks ('+whole+')');
    eq(h.lines[1],signed(R.so.v-R.so.same,setsW)+' vs the same days of the '+R.so.n+' weeks before','12 wk');
    const so=await pg.evaluate(()=>{const b=[...document.querySelectorAll('#progtrend .tndbar')];return{last:b[b.length-1].classList.contains('so'),n:b.filter(x=>x.classList.contains('so')).length}});
    ok(so.last&&so.n===1,'the open week is drawn as "so far": '+JSON.stringify(so));
  });

  /* Ivan, 15 Dec: «Обрав рік а порівнює з попереднім місяцем» — with 1 yr chosen the card said «This month ·
     54 sets · ▼ 54 sets vs the month before»: half a December against all of November. */
  await t('choosing a year does not compare a month with a month',async()=>{
    await P.screen("viewSet('prog.period','1y');viewSet('prog.metric','sets');TAB='prog';NAV=[]",'#progtrend .tndchart');
    const R=rule('m',12), h=await head();
    ok(/12 months/.test(h.when),'the headline names the year: '+h.when);
    eq(h.big,fmt(Math.round(R.avg)),'the big number is the year\'s finished months ('+R.done.map(c=>c.v).join('+')+' / '+R.done.length+')');
    ok(/a month/.test(h.unit),'a month on average: '+h.unit);
    ok(!/[▲▼]/.test(h.text)&&!h.judged,'an arrow or a colour in the card');
    ok(R.baseN>=3,'precondition: the year holds more than one month before the last');
    eq(h.lines[0],signed(R.delta,setsW)+' vs the average of the '+R.baseN+' months before','the last full month ('+R.last.v+') against the year\'s months before it');
    eq(h.lines[1],signed(R.so.v-R.so.same,setsW)+' vs the same days of the '+R.so.n+' months before','this month ('+R.so.days+' days) against the same days');
    ok(h.lines.every(l=>l.indexOf('month before')<0),'a month against the one month before it: '+h.lines.join(' | '));
  });

  await t('stimulating reps with no RIR in the period: no number and nothing to compare',async()=>{
    await P.screen("viewSet('prog.period','4w');viewSet('prog.metric','stim');TAB='prog';NAV=[]",'#progtrend .tndchart');
    ok([0,1,2,3].every(i=>!csvWeek(addD(CUR,-7*i)).rated),'precondition: no RPE in the 4 weeks of the CSV');
    const h=await head(), row=await pg.evaluate(()=>{const r=document.querySelector('#progtrend .tndrow[data-m="stim"]');return{v:r.querySelector('b').textContent,vs:r.querySelector('.tndvs').textContent}});
    eq(h.big,'','the big number');
    eq(h.lines.length,0,'lines under it: '+h.lines.join(' | '));
    eq(row.v+row.vs,'','the list row: '+JSON.stringify(row));
    await P.screen("viewSet('prog.metric','sets');viewSet('prog.period','12w');TAB='prog';NAV=[]",'#progtrend .tndchart');
  });

  await t('6 mo, volume: the average a week and the last week against those before it are the CSV\'s kg × reps',async()=>{
    await P.screen("viewSet('prog.period','6m');viewSet('prog.metric','vol');TAB='prog';NAV=[]",'#progtrend .tndchart');
    const R=rule('w',26,'vol'), h=await head();
    const kg=v=>v>=10000?String(Math.round(v/100)/10):String(Math.round(v));
    eq(h.big.replace(/[\s,  ]/g,''),kg(R.avg),'the average a week ('+Math.round(R.avg)+' kg)');
    ok(h.lines[0].replace(/[\s,  ]/g,'').indexOf(kg(Math.abs(R.delta)))>=0&&h.lines[0][0]===(R.delta>0?'+':'−'),'the last week against the '+R.baseN+' before ('+Math.round(R.delta)+' kg) is not "'+h.lines[0]+'"');
    const got=(await pg.evaluate(()=>document.querySelector('#progtrend .tndavgv').textContent)).replace(/[\s,  ]/g,'');
    ok(Math.abs(parseFloat(got)-(R.avg>=1000?Math.round(R.avg)/1000:Math.round(R.avg)))<0.05,'the dashed average '+got);
  });

  /* Every column read in turn, as the finger reads it: its own number, the period's average under it, never an
     arrow or a colour; the list under the chart says that column's numbers; one headline height for all of them,
     on the sets chart and on the stimulating-reps one, where a week with no RIR writes a longer line. */
  await t('12 wk: every column read out says its week\'s sets and the period average, from the CSV; the list follows; the headline never changes height',async()=>{
    await P.screen("viewSet('prog.period','12w');viewSet('prog.metric','sets');TAB='prog';NAV=[]",'#progtrend .tndchart');
    const got=await pg.evaluate(()=>{const c=document.querySelector('#progtrend'),st=trdState(c),o=[];
      for(let i=1;i<st.rows.length;i++){trdShow(c,i);const h=c.querySelector('.tndhead');
        o.push({a:st.rows[i].a,big:h.querySelector('.tndbig b').textContent,lines:[...h.querySelectorAll('.tnddl')].map(l=>l.textContent),
          judged:c.querySelectorAll('.ok,.warn,.bad').length,row:c.querySelector('.tndrow[data-m="sets"] b').textContent,h:h.getBoundingClientRect().height})}
      trdShow(c,null);return o});
    eq(got.length,12,'columns');
    const avg='Period average: '+fmt(Math.round(rule('w',12).avg))+' a week';
    got.forEach(g=>{
      const now=csvWeek(g.a).sets;
      eq(g.big,fmt(now),'the week of '+g.a);
      eq(g.row,fmt(now),'the list row for the week of '+g.a);
      eq(g.lines[0],avg,'the week of '+g.a);
      ok(!g.lines.some(l=>/[▲▼]/.test(l))&&!g.judged,'the week of '+g.a+' is judged: '+g.lines.join(' | '));
    });
    ok(new Set(got.map(g=>g.h.toFixed(1))).size===1,'the headline height moved: '+[...new Set(got.map(g=>g.h.toFixed(1)))].join(', '));
    const stim=await pg.evaluate(()=>{viewSet('prog.metric','stim');uiRedraw('progtrend',progTrendHTML());
      const c=document.querySelector('#progtrend'),st=trdState(c),o=[];
      for(let i=1;i<st.rows.length;i++){trdShow(c,i);o.push(c.querySelector('.tndhead').getBoundingClientRect().height)}
      trdShow(c,null);viewSet('prog.metric','sets');return o});
    ok(new Set(stim.map(h=>h.toFixed(1))).size===1,'stimulating reps: the headline height moved: '+[...new Set(stim.map(h=>h.toFixed(1)))].join(', '));
  });

  await t('the list under the chart: a tap on a row makes it the chart\'s metric, and it is kept',async()=>{
    await P.screen("viewSet('prog.period','12w');viewSet('prog.metric','sets');TAB='prog';NAV=[]",'#progtrend .tndchart');
    const rows=await pg.evaluate(()=>[...document.querySelectorAll('#progtrend .tndrow')].map(r=>({m:r.dataset.m,h:r.getBoundingClientRect().height,on:r.getAttribute('aria-checked')})));
    eq(rows.map(r=>r.m).join(','),'sets,stim,vol,n,dur','the five metrics');
    ok(rows.every(r=>r.h>=44),'a row under 44 px: '+JSON.stringify(rows));
    await pg.tap('#progtrend .tndrow[data-m="vol"]');await P.settled();
    const r=await pg.evaluate(()=>({kept:viewOf('prog.metric',''),on:document.querySelector('#progtrend .tndrow[data-m="vol"]').getAttribute('aria-checked'),
      label:document.querySelector('#progtrend .tndchart').getAttribute('aria-label')}));
    eq(r.kept,'vol','prog.metric');eq(r.on,'true','the row is marked');ok(/Volume/.test(r.label),'the chart is not volume: '+r.label);
    await pg.evaluate(()=>trdMetric('sets',null));await P.settled();
  });

  await t('every record dot: one pass over the year says what liftNewBests says for each session',async()=>{
    const r=await pg.evaluate(()=>{
      const fast=trdRecords(), bad=[];let total=0;
      ST.sessions.forEach(s=>{const ids=[...new Set((s.entries||[]).map(e=>e.exId).filter(Boolean))];
        ids.forEach(id=>{const slow=liftNewBests(id,s).length, f=((fast[s.id]||[]).find(x=>x.exId===id)||{n:0}).n;total+=slow;
          if(slow!==f)bad.push(s.date+' '+id+' slow '+slow+' fast '+f)})});
      return{bad:bad.slice(0,5),nb:bad.length,total};
    });
    ok(r.total>20,'precondition: the year has records ('+r.total+')');
    ok(!r.nb,r.nb+' sessions differ: '+r.bad.join('; '));
    /* the chart asks only for its period (trdRecords(first day)): every session from that day on says the same */
    const p=await pg.evaluate(()=>{const all=trdRecords(),bad=[];let n=0;
      ['2026-02-09','2025-11-03','2025-05-01'].forEach(since=>{const part=trdRecords(since);
        ST.sessions.filter(s=>s.date>=since).forEach(s=>{const a=JSON.stringify(all[s.id]||[]),b=JSON.stringify(part[s.id]||[]);if(a!=='[]')n++;if(a!==b)bad.push(since+' '+s.date+' '+a+' / '+b)})});
      return{bad:bad.slice(0,5),nb:bad.length,n}});
    ok(p.n>20,'precondition: sessions with records inside the periods ('+p.n+')');
    ok(!p.nb,p.nb+' differ when only the period is asked: '+p.bad.join('; '));
  });

  /* ---- the finger ---- */
  await P.screen("viewSet('prog.period','12w');viewSet('prog.metric','sets');TAB='prog';NAV=[]",'#progtrend .tndchart');
  await pg.evaluate(()=>{const e=document.querySelector('#progtrend .tndchart');window.scrollTo({top:e.getBoundingClientRect().top+scrollY-260,behavior:'instant'})});
  await pg.waitForTimeout(150);
  const cdp=await pg.context().newCDPSession(pg);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const look=()=>pg.evaluate(()=>{const c=document.querySelector('#progtrend'),svg=c.querySelector('.tndchart'),h=c.querySelector('.tndhead'),r=c.querySelector('.tndrule');
    return{svgTop:svg.getBoundingClientRect().top,headH:h.getBoundingClientRect().height,when:h.querySelector('.tndwhen').textContent,big:h.querySelector('.tndbig b').textContent,
      rule:r.style.transform,vis:r.classList.contains('vis'),on:[...svg.querySelectorAll('.tndbar.on,.tndtick.on,.tndnorir.on')].length,
      sel:c.__trd?c.__trd.sel:null}});
  /* the column whose hit area is under (x, y), as the browser finds it */
  const under=(x,y)=>pg.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e&&e.classList.contains('tndhit')?+e.dataset.i:null},[x,y]);
  const DEFWHEN=await pg.evaluate(()=>document.querySelector('#progtrend .tndwhen').textContent);
  const cols=await pg.evaluate(()=>[...document.querySelectorAll('#progtrend .tndhit')].map(h=>{const r=h.getBoundingClientRect();return{i:+h.dataset.i,l:r.left,w:r.width,y:r.top+r.height*0.6}}));

  await t('the finger: dragged sideways the reading snaps to the column under it; the chart stays put; the headline keeps its height',async()=>{
    eq(cols.length,12,'12 columns for 12 weeks');
    const before=await look();
    const y=cols[0].y;
    await touch('touchStart',cols[1].l+cols[1].w/2,y);
    const seen=[];
    /* across six columns, landing at different places inside each: near its left edge, its middle, near its right edge */
    for(const [k,f] of [[2,.15],[3,.5],[4,.85],[5,.5],[6,.05],[7,.95]]){
      const x=cols[k].l+cols[k].w*f;
      await touch('touchMove',x,y);await pg.waitForTimeout(40);
      const want=await under(x,y), s=await look();
      ok(want===cols[k].i,'precondition: the browser finds column '+cols[k].i+' at that point, not '+want);
      eq(s.sel,want,'the column read at '+Math.round(f*100)+'% of column '+want);
      ok(Math.abs(s.svgTop-before.svgTop)<0.5,'the chart moved '+(s.svgTop-before.svgTop)+' px');
      ok(Math.abs(s.headH-before.headH)<0.5,'the headline changed height by '+(s.headH-before.headH)+' px');
      ok(s.vis&&s.on===1,'one column lit and the reading line shown');
      const mid=cols[k].l+cols[k].w/2, svgL=await pg.evaluate(()=>document.querySelector('#progtrend .tndchart').getBoundingClientRect());
      const rx=parseFloat(s.rule.match(/translateX\(([-\d.]+)px\)/)[1])*svgL.width/320+svgL.left;
      ok(Math.abs(rx-mid)<1,'the reading line stands at '+rx.toFixed(1)+', the column\'s middle is '+mid.toFixed(1));
      seen.push(s.when);
    }
    await touch('touchEnd');
    ok(new Set(seen).size===6,'six columns gave six readings: '+seen.join(' | '));
    /* what it says for the last one read is that week's sets in the CSV */
    const a=await pg.evaluate(i=>document.querySelector('#progtrend').__trd.rows[i].a,cols[7].i);
    eq((await look()).big,String(csvWeek(a).sets),'the week of '+a+' read under the finger');
  });

  await t('the finger: a tap on the column being read puts the headline back',async()=>{
    const s0=await look(), k=7;
    await pg.waitForTimeout(700);
    await pg.touchscreen.tap(cols[k].l+cols[k].w/2,cols[k].y);await pg.waitForTimeout(80);
    const s1=await look();
    eq(s1.sel,null,'still reading a column');
    eq(s1.when,DEFWHEN,'the headline is back');
    ok(!s1.vis,'the reading line is still shown');
    ok(s0.when!==s1.when,'precondition: it was reading another week');
  });

  await t('the chart is one control: the arrows step through the weeks, Enter puts the headline back, the spoken value follows',async()=>{
    const r=await pg.evaluate(()=>{const svg=document.querySelector('#progtrend .tndchart');
      const r=svg.getBoundingClientRect();return{role:svg.getAttribute('role'),w:r.width,h:r.height,hits:[...document.querySelectorAll('#progtrend .tndchart [role=button],#progtrend .tndchart [onclick]')].length}});
    eq(r.role,'slider','the chart\'s role');
    ok(Math.min(r.w,r.h)>=44,'the chart is '+r.w+' × '+r.h);
    eq(r.hits,0,'single columns are buttons again (each is 21 px wide)');
    await pg.focus('#progtrend .tndchart');
    const now=await pg.evaluate(()=>+document.querySelector('#progtrend .tndchart').getAttribute('aria-valuenow'));
    await pg.keyboard.press('ArrowLeft');await pg.keyboard.press('ArrowLeft');
    const a=await pg.evaluate(()=>{const svg=document.querySelector('#progtrend .tndchart'),c=document.querySelector('#progtrend');
      return{sel:c.__trd.sel,now:+svg.getAttribute('aria-valuenow'),txt:svg.getAttribute('aria-valuetext'),when:c.querySelector('.tndwhen').textContent,wk:c.__trd.rows[c.__trd.sel].a}});
    eq(a.sel,now-2,'two steps left of the headline\'s column');
    eq(a.now,a.sel,'aria-valuenow');
    ok(a.txt.indexOf(String(csvWeek(a.wk).sets))>=0&&a.txt.indexOf(a.when.split(' ')[0])>=0,'the spoken value "'+a.txt+'" is not that week ('+a.when+', '+csvWeek(a.wk).sets+' sets)');
    await pg.keyboard.press('Home');eq(await pg.evaluate(()=>document.querySelector('#progtrend').__trd.sel),1,'Home');
    await pg.keyboard.press('Enter');eq((await look()).sel,null,'Enter');
    eq((await look()).when,DEFWHEN,'the headline is back');
    /* a mouse: a click reads the column under it, a second click on it puts the headline back */
    await pg.waitForTimeout(700);
    const c5=await pg.evaluate(()=>{const r=document.querySelector('#progtrend .tndhit[data-i="5"]').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]});
    await pg.mouse.click(c5[0],c5[1]);eq((await look()).sel,5,'a click on column 5');
    await pg.mouse.click(c5[0],c5[1]);eq((await look()).sel,null,'a second click on it');
  });

  await t('stimulating reps: a week with sets and no RIR is "—" and an outlined stub, never a zero',async()=>{
    await P.screen("viewSet('prog.period','1y');viewSet('prog.period','6m');viewSet('prog.metric','stim');TAB='prog';NAV=[]",'#progtrend .tndchart');
    let a=null;for(let i=25;i>=1&&!a;i--){const w=addD(CUR,-7*i),x=csvWeek(w);if(x.sets>0&&!x.rated)a=w}
    ok(a,'precondition: the CSV has a week with sets and no RPE in the last half year');
    const r=await pg.evaluate(a=>{const c=document.querySelector('#progtrend'),rows=trdState(c).rows,i=rows.findIndex(r=>r&&r.a===a);
      const h=c.querySelector('.tndhit[data-i="'+i+'"]');trdShow(c,i);
      const hx=+h.getAttribute('x')+(+h.getAttribute('width'))/2, at=q=>[...c.querySelectorAll(q)].some(b=>Math.abs(+b.getAttribute('x')+(+b.getAttribute('width'))/2-hx)<0.6);
      return{i,big:c.querySelector('.tndbig b').textContent,stub:at('.tndnorir'),bar:at('.tndbar'),lab:c.querySelector('.tndchart').getAttribute('aria-valuetext')}},a);
    ok(r.i>0,'the week of '+a+' is not a column');
    eq(r.big,'—','the headline for '+a);
    ok(r.stub&&!r.bar,'the column is not an outlined stub ('+JSON.stringify(r)+')');
    ok(/no RIR/i.test(r.lab),'its spoken name does not say there is no RIR: '+r.lab);
  });

  await t('the bars rise when the card appears; under reduce-motion they stand still',async()=>{
    await P.screen("viewSet('prog.metric','sets');TAB='prog';NAV=[]",'#progtrend .tndchart');
    eq(await pg.evaluate(()=>getComputedStyle(document.querySelector('#progtrend .tndbar')).animationName),'tndrise','the animation');
    await pg.emulateMedia({reducedMotion:'reduce'});
    eq(await pg.evaluate(()=>getComputedStyle(document.querySelector('#progtrend .tndbar')).animationName),'none','the animation under reduce-motion');
    await pg.emulateMedia({reducedMotion:'no-preference'});
  });

  /* ---- Progress by exercise ---- */
  await P.screen("ST.settings.exProgAll=true;viewSet('prog.exOpen',1);TAB='prog';NAV=[]",'#progex .pxprow');
  const ROWS=await pg.evaluate(()=>[...document.querySelectorAll('#progex .pxprow')].map(e=>{const id=e.dataset.ex,B=liftBests(id);
    let last='';ST.sessions.forEach(s=>{if((s.entries||[]).some(en=>en.exId===id&&(en.sets||[]).some(isWork))&&s.date>last)last=s.date});
    return{id,name:e.querySelector('.nm').textContent,dir:e.closest('[data-dir]').dataset.dir,bw:!!(B.real&&B.real.w===0),text:e.textContent,line:e.querySelector('.pxpends').textContent,last,lastD:fmtD(last)}}));

  await t('a bodyweight lift never says "0 kg" (Ivan saw "Dip · 0 kg × 15")',async()=>{
    const bw=ROWS.filter(r=>r.bw);
    ok(bw.length>0,'precondition: a bodyweight lift is on the list');
    const bad=bw.filter(r=>/(^|[^\d.,])0 ?kg/.test(r.text));
    ok(!bad.length,'"0 kg" on '+bad.map(r=>r.name+': '+r.text.slice(0,80)).join(' | '));
  });

  await t('every verdict says the date it is as of: the last session of that lift',async()=>{
    const read=ROWS.filter(r=>r.dir!=='new');
    /* Two lifts, not three, since the first two weeks after time off are no verdict (Ivan, 23 Dec: «Перші тренування після
       10 і більше днів паузи не рахувати…»): in the 8 weeks read here the log comes back on 20 April after 10
       days, counted by hand from the CSV. */
    ok(read.length>=2,'precondition: lifts the rule reads ('+read.length+')');
    const bad=read.filter(r=>r.line.indexOf(r.lastD)<0);
    ok(!bad.length,bad.map(r=>r.name+': "'+r.line+'" has no '+r.lastD).join(' | '));
  });

  await t('no lift says the rule\'s constant "· 6 sessions"',async()=>{
    /* the phrase the old row printed, "{n} sessions" at the rule's constant (the key went with it, 14 Dec) */
    const six=(await pg.evaluate(()=>LIFT_MIN))+' sessions';
    /* a lift still short of the rule says "4 of 6 sessions in 8 weeks" — that is its own count, and it stays */
    const bad=ROWS.filter(r=>r.dir!=='new'&&r.text.indexOf(six)>=0);
    ok(ROWS.some(r=>r.dir!=='new'),'precondition: a lift the rule reads');
    ok(!bad.length,'"'+six+'" on '+bad.map(r=>r.name).join(', '));
  });

  /* Ivan, 14 Dec, on the approved pictures: «Ок, але не кругами. Заради бога.» Every shape in the two cards, on
     the All list (every row drawn) and with a week being read: no SVG circle or ellipse, no rect or box whose corner
     radius is half its short side or more (a dot, a capsule, a pill), pseudo-elements included. A gridline's
     rounded cap is a line, not a shape; the (i) glyph is the app's one info icon and is counted apart. */
  await t('no circles in Trend or Progress by exercise (Ivan: «не кругами»)',async()=>{
    await pg.evaluate(()=>{ST.settings.exProgAll=true;save();render()});await P.settled();
    await pg.evaluate(()=>{trdMetric('sets',null);progRange('12w',null)});await P.settled();
    /* read a week that set records, so the headline's records line is drawn too */
    await pg.evaluate(()=>{const c=document.querySelector('#progtrend'),st=trdState(c);const i=st.rows.findIndex((r,k)=>k>0&&r.prs);trdShow(c,i>0?i:5)});await P.settled();
    const r=await pg.evaluate(()=>{
      const out=[];let shapes=0;
      for(const e of document.querySelectorAll('#progtrend *, #progex *')){
        if(e.closest('.k-info'))continue;
        const tg=e.tagName.toLowerCase();
        if(tg==='circle'||tg==='ellipse'){out.push(tg+'.'+e.getAttribute('class'));continue}
        if(tg==='rect'){shapes++;const w=+e.getAttribute('width'),h=+e.getAttribute('height'),rx=+(e.getAttribute('rx')||0),ry=+(e.getAttribute('ry')||rx);
          if(Math.max(rx,ry)>0&&Math.max(rx,ry)>=Math.min(w,h)/2)out.push('rect.'+e.getAttribute('class')+' rx '+rx+' on '+w+'×'+h);continue}
        if(e.closest('svg'))continue;
        for(const ps of [null,'::before','::after']){
          const cs=getComputedStyle(e,ps);if(ps&&(cs.content==='none'||cs.content===''))continue;
          if(cs.display==='none')continue;
          const b=e.getBoundingClientRect(),w=ps?parseFloat(cs.width)||0:b.width,h=ps?parseFloat(cs.height)||0:b.height;if(!w||!h)continue;
          const rad=Math.max(...['TopLeft','TopRight','BottomLeft','BottomRight'].map(k=>parseFloat(cs['border'+k+'Radius'])||0));
          if(rad>0){shapes++;if(rad>=Math.min(w,h)/2-0.01)out.push((typeof e.className==='string'?e.className:tg)+(ps||'')+' r'+rad+' on '+Math.round(w)+'×'+Math.round(h))}}
      }
      /* a round glyph in the text is a circle too (the headline said «● 3 records») */
      const tx=(document.querySelector('#progtrend').textContent+document.querySelector('#progex').textContent).match(/[●•○◦⬤◯]/g);
      if(tx)out.push('glyphs '+tx.join(''));
      return{out,shapes,rec:document.querySelectorAll('#progtrend .tndrec').length,prLine:!!document.querySelector('#progtrend .tndpr'),seg:document.querySelectorAll('#expscope [role=tab]').length,
        chips:document.querySelectorAll('#progtrend .k-chip, #progtrend .pill, #expscope .k-chip').length}});
    ok(r.shapes>20,'precondition: the cards are drawn with their shapes ('+r.shapes+')');
    ok(r.rec>0,'precondition: record marks are on the chart');
    ok(r.prLine,'precondition: the headline reads a week with records');
    eq(r.seg,2,'Current / All is the segmented control');
    eq(r.chips,0,'pill chips over the cards');
    ok(!r.out.length,r.out.length+' round: '+r.out.join(' | '));
  });

  const errs=P.errors;
  await t('nothing threw',async()=>ok(!errs.length,errs.join('\n')));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
