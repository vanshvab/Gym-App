/* Statistics (Progress → Statistics).

   Real data first: the owner's own Hevy export (test/fixtures/real, nine
   workouts, de-identified) goes in through the app's verified importer, and
   the period totals are counted again here straight from the CSV rows —
   workouts, minutes from start and end time, kilograms as weight × reps of
   the working sets — never read off statsTotals. Ranges and series are
   checked as properties against a brute-force walk. The end-to-end half goes
   through test/probe.js with real reloads.

     node test/stats.test.js                                                 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/body-map.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/compare.js','domain/stats.js','domain/recovery.js',
  'domain/import-formats.js','domain/imports.js','data/import.js','data/import-ai.js','data/hevy.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,render:()=>{},openLog:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.filter(f=>fs.existsSync(path.join(ROOT,f))).map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;const T=[];
function t(n,f){T.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return iso(x)};
const monday=d=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()-((x.getDay()+6)%7));return iso(x)};

/* The CSV, read here on its own: quoted fields, one row a set. */
function rows(text){
  const out=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'&&text[i+1]==='"'){f+='"';i++}else if(c==='"')q=false;else f+=c}
    else if(c==='"')q=true;else if(c===','){row.push(f);f=''}else if(c==='\n'){row.push(f);out.push(row);row=[];f=''}else if(c!=='\r')f+=c}
  if(f||row.length){row.push(f);out.push(row)}
  const h=out.shift();return out.filter(r=>r.length>1).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])));
}
const MON={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
const when=s=>{const m=/(\d+) (\w+) (\d+), (\d+):(\d+)/.exec(s);return new Date(+m[3],MON[m[2]],+m[1],+m[4],+m[5])};

(async()=>{
const A=boot();
const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-anon.csv'),'utf8');
ok(A.importCommit([A.importInspect('workouts.csv',csv)],{}),'the verified Hevy adapter refused the real file');
const R=rows(csv), LAST=A.ST.sessions.reduce((a,s)=>s.date>a?s.date:a,'');
ok(R.length>50&&LAST,'the real file read as nothing');

/* ---------- 1. the period's totals ---------- */
t('all time on the real export: workouts, minutes, kilograms and sets, counted again from the CSV rows',()=>{
  const by={};
  R.forEach(r=>{(by[r.start_time]=by[r.start_time]||[]).push(r)});
  const work=r=>r.set_type!=='warmup'&&(+r.reps>0||+r.duration_seconds>0||+r.distance_km>0);
  /* "Sets" leaves out a block of minutes or kilometres with no muscle — the catalogue
     books "Warm Up" as minutes (track dur), and this file has 6 such rows (audit T6) */
  const block=r=>{const e=A.CAT.find(x=>x.name===r.exercise_title);return !!e&&(e.track==='dur'||e.track==='dist')};
  /* A training day has at least FRAG_SETS (3) working sets — the import's
     own rule for a fragment, restated: fewer is a fragment, not a day. */
  const days=Object.keys(by).filter(k=>by[k].filter(work).length>=3);
  const minutes=days.reduce((a,k)=>a+Math.max(0,Math.round((when(by[k][0].end_time)-when(k))/60000)),0);
  /* two dumbbells of the logged weight are lifted (Ivan, 23 Dec 2026); read off the titles by hand */
  const PAIR=/\(Dumbbell\)/;   // every "(Dumbbell)" movement of this file is done with a pair
  const kg=Math.round(R.filter(work).reduce((a,r)=>a+((+r.weight_kg>0&&+r.reps>0)?(+r.weight_kg)*(+r.reps)*(PAIR.test(r.exercise_title)?2:1):0),0));
  const sets=R.filter(r=>work(r)&&!block(r)).length;
  const got=A.statsTotals('2000-01-01',LAST);
  is({w:got.workouts,m:got.minutes,v:got.volume,s:got.sets},{w:days.length,m:minutes,v:kg,s:sets});
  is(A.statsSummary('all',LAST).prev,null,'all time has nothing before it');
});
t('a period and the one before: the same length, back to back, ending on the day asked — every day of two years, every period',()=>{
  for(let i=0;i<730;i++){
    const to=plus('2025-01-01',i);
    for(const [p,n] of [['d30',30],['m3',91],['y1',365]]){
      const r=A.statsRange(p,to);
      is([r.from,r.to,r.prev.from,r.prev.to],[plus(to,-(n-1)),to,plus(to,-(2*n-1)),plus(to,-n)],p+' '+to);
    }
  }
  is(A.statsRange('nope',LAST).per,'d30','an unknown period is the default');
});
t('the change: up, down, the same, and none against a period with no record',()=>{
  is(A.statsDelta({sets:10},{sets:7},'sets'),{d:3,dir:'up'});
  is(A.statsDelta({sets:7},{sets:10},'sets'),{d:-3,dir:'down'});
  is(A.statsDelta({sets:7},{sets:7},'sets'),{d:0,dir:'same'});
  is(A.statsDelta({sets:7},null,'sets'),null);
  /* The 30 days before the first real workout hold nothing: no change shown. */
  const first=A.ST.sessions.reduce((a,s)=>s.date<a?s.date:a,LAST);
  is(A.statsSummary('d30',plus(first,3)).prev,null,'"+N against nothing" was offered');
});
t('the summary note: workouts first, then sets, silent with nothing before',()=>{
  const S=(w,s,pw,ps)=>({cur:{workouts:w,sets:s},prev:pw==null?null:{workouts:pw,sets:ps}});
  is(A.statsSummaryNote(S(5,60,3,40)),{k:'stats.noteMore',p:{n:2}});
  is(A.statsSummaryNote(S(3,60,5,40)),{k:'stats.noteFewer',p:{n:2}});
  is(A.statsSummaryNote(S(4,30,4,40)),{k:'stats.noteFewerSets',p:{n:10}});
  is(A.statsSummaryNote(S(4,40,4,40)),{k:'stats.noteSame'});
  is(A.statsSummaryNote(S(4,40,null)),null);
});

/* ---------- 2. the body, by day ---------- */
t('a real week on the body: the colour is the week\'s band, a day lights only its own muscles, every muscle is in the table or the folded zeros',()=>{
  const ws=monday(LAST), v=A.statsWeekView(ws);
  const wk=A.volumeOf(A.ST.sessions.filter(s=>s.date>=ws&&s.date<=plus(ws,6)));
  ok(v.rows.length,'the real week trained nothing — nothing checked');
  v.rows.forEach(r=>{
    is(r.week,wk.dir[r.m]||0,r.m+' week sets');
    if(r.week>0)is(v.tone[r.m],A.bodyBand(r.m,r.week).k,r.m+' coloured by its week');
  });
  const keys=Object.keys(A.MUS).filter(k=>!A.MUS[k].opt||wk.dir[k]||wk.ind[k]);
  is(v.rows.map(r=>r.m).concat(v.zero).sort(),keys.slice().sort(),'a muscle missing from both the table and the zeros');
  ok(v.zero.every(k=>!(wk.dir[k]>0)),'a trained muscle folded away as zero');
  /* One day of it. */
  const d=v.days.find(x=>x.sets>0).date, dv=A.statsWeekView(ws,d), day=A.volumeOf(A.ST.sessions.filter(s=>s.date===d));
  ok(dv.rows.length,'the day trained nothing');
  dv.rows.forEach(r=>{is(r.day,day.dir[r.m],r.m+' day sets');ok(r.day>0,'a muscle with no sets that day in the day table')});
  Object.keys(dv.tone).forEach(k=>{ok((day.dir[k]||0)>0||(day.ind[k]||0)>0,k+' lit on a day it was not trained');
    if(wk.dir[k]>0)is(dv.tone[k],A.bodyBand(k,wk.dir[k]).k,k+': a day took its own colour, not the week\'s')});
  is(dv.days.map(x=>x.date),[0,1,2,3,4,5,6].map(i=>plus(ws,i)),'the seven days');
  /* The case the rule is for: somewhere in the real history a muscle's day
     alone falls in another band than its week. There the day view must
     still carry the week's colour. */
  let seen=0;
  [...new Set(A.ST.sessions.map(x=>x.date))].forEach(dd=>{
    const w0=monday(dd), wv=A.volumeOf(A.ST.sessions.filter(x=>x.date>=w0&&x.date<=plus(w0,6))).dir, dy=A.statsDayVol(dd).dir, vv=A.statsWeekView(w0,dd);
    Object.keys(dy).forEach(k=>{const a=A.bodyBand(k,dy[k]),b=A.bodyBand(k,wv[k]);if(a&&b&&a.k!==b.k){seen++;is(vv.tone[k],b.k,k+' on '+dd+' coloured by its day')}});
  });
  ok(seen,'no day in the real history differs from its week — the colour rule went unchecked');
});
t('the week note counts the trained muscles in the zone, under and over it',()=>{
  const v=A.statsWeekView(monday(LAST)), hit=v.rows.filter(r=>r.week>0);
  /* The rule of the volume review (Ivan, 14-15 Dec), written out here: in the
     zone is MEV to MRV in direct sets with at least 4 counting half of each
     assisting set; under it is fewer than 4, or under MEV. MEV is the
     glutes' week-dependent one (mevFor). */
  const ss=A.ST.sessions.filter(s=>s.date>=monday(LAST)&&s.date<=plus(monday(LAST),6)), hip=A.hipDriveIn(ss);
  const frac=r=>r.week+(r.ind||0), mev=r=>A.mevFor(r.m,hip);
  const zone=hit.filter(r=>frac(r)>=4&&r.week>=mev(r)&&r.week<=A.lm(r.m).mrv).length;
  const low=hit.filter(r=>frac(r)<4||r.week<mev(r)).length, hi=hit.filter(r=>r.week>A.lm(r.m).mrv).length;
  is(A.statsWeekNote(v),{k:'stats.noteWeek',p:{n:zone,of:hit.length,low:low,hi:hi}});
  /* The week still going: the same counts, but no "under MEV" — on a Tuesday
     half the plan is still to come (audit A4 D11). The real last week, read as
     if it were this one. */
  const cur=Object.assign({},v,{ws:monday(A.today())});
  is(A.statsWeekNote(cur),{k:'stats.noteWeekSoFar',p:{n:zone,of:hit.length,hi:hi}},'this week');
  is(A.statsWeekNote(Object.assign({},v,{ws:plus(monday(A.today()),-7)})).k,'stats.noteWeek','last week is over');
  is(A.statsWeekNote(A.statsWeekView('2001-01-01')),null,'a week with nothing says nothing');
});

/* ---------- 3. sets per muscle over time ---------- */
t('weekly series over the real history: each week\'s sets as the volume engine counts them, a week with no training a gap, the last week partial',()=>{
  const k='chest', s=A.statsSeries([k],'y1','w',LAST);
  const first=A.ST.sessions.reduce((a,x)=>x.date<a?x.date:a,LAST);
  ok(s.buckets.length>=52,'a year is fewer than 52 weeks');
  s.buckets.forEach((b,i)=>{
    is(b.from,monday(b.from),'a week starts on Monday');
    if(i)is(b.from,plus(s.buckets[i-1].from,7),'weeks are back to back');
    const ss=A.ST.sessions.filter(x=>x.date>=b.from&&x.date<=b.to);
    const want=ss.length?(A.weeklyVol(b.from)[k]||0):null;
    is(b.val[k],want,b.from);
  });
  ok(s.buckets.some(b=>b.val[k]===null),'no gap in a year of nine workouts — the gap rule went unchecked');
  ok(s.buckets.some(b=>b.val[k]>0),'no chest at all');
  is(s.buckets.filter(b=>b.partial).map(b=>b.from),[monday(LAST)],'only the week of asOf is partial');
  ok(s.buckets[0].from<=plus(LAST,-364)&&s.buckets[0].to>=plus(LAST,-364),'the year does not start in its first week');
});
t('monthly series: calendar months, the month of asOf partial; at most four muscles',()=>{
  const s=A.statsSeries(['chest','back','biceps','triceps','quads'],'y1','m',LAST);
  is(s.muscles,['chest','back','biceps','triceps']);
  s.buckets.forEach((b,i)=>{
    ok(/-01$/.test(b.from),'a month starts on the 1st: '+b.from);
    const nx=new Date(b.from+'T12:00:00');nx.setMonth(nx.getMonth()+1);nx.setDate(0);
    is(b.to,iso(nx),'the month ends on its last day');
  });
  is(s.buckets[s.buckets.length-1].partial,true);
  is(s.buckets.filter(b=>b.partial).length,1);
});
t('one muscle\'s note: the mean of its last four FINISHED weeks against MEV–MRV, silent with fewer or a gap among them',()=>{
  const k='chest', L=A.lm(k);
  const mk=vals=>({step:'w',muscles:[k],buckets:vals.map((v,i)=>({partial:i===vals.length-1,val:{[k]:v}}))});
  const n=(a,b,c,d)=>Math.round((a+b+c+d)/4*10)/10;
  is(A.statsSeriesNote(mk([L.mev+1,L.mev+2,L.mev,L.mev+3,99])),{k:'stats.noteIn',p:{v:n(L.mev+1,L.mev+2,L.mev,L.mev+3),mev:L.mev,mrv:L.mrv}},'the partial 99 was counted');
  is(A.statsSeriesNote(mk([1,2,3,4,0])).k,'stats.noteUnder');
  is(A.statsSeriesNote(mk([1,2,null,3,4,0])),null,'a gap among the last four weeks, and still a verdict on weeks months apart');
  is(A.statsSeriesNote(mk([L.mrv+4,L.mrv+4,L.mrv+4,L.mrv+4,0])).k,'stats.noteOver');
  is(A.statsSeriesNote(mk([5,6,7,0])),null,'three finished weeks and a verdict');
  is(A.statsSeriesNote(Object.assign(mk([9,9,9,9,0]),{step:'m'})),null,'a monthly series judged against weekly landmarks');
});

for(const [n,f] of T){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* ---------- end to end ---------- */
let P=null;
try{P=await require('./probe.js').boot({lang:'uk',seed:'none',
  state:"importCommit([importInspect('workouts.csv',"+JSON.stringify(csv)+")],{});save()"})}catch(e){console.log('FAIL boot: '+e.message);fail++}
if(P){
  const e2e=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
  await e2e('Progress opens Statistics, a screen of its own with the period summary on top',async()=>{
    await P.screen("TAB='prog';NAV=[]",'button[onclick="go(\'stats\')"]');
    await P.page.click('button[onclick="go(\'stats\')"]'); await P.page.waitForTimeout(200);
    ok(await P.page.$('.k-screen .k-tiles'),'no summary tiles');
    is(await P.value("NAV[NAV.length-1].screen"),'stats');
  });
  await e2e('period, step and muscles are kept after a reload',async()=>{
    await P.page.click('button[onclick^="statsPer(\'all\'"]'); await P.page.waitForTimeout(120);
    await P.page.click('button[onclick^="statsStep(\'m\'"]'); await P.page.waitForTimeout(120);
    await P.page.click('button[onclick^="statsMus(\'back\'"]'); await P.page.waitForTimeout(120);
    const before=await P.value("JSON.stringify(statsPref())");
    await P.page.reload({waitUntil:'load'});
    await P.page.waitForFunction(()=>typeof statsPref==='function'&&typeof ST!=='undefined',null,{timeout:20000});
    is(await P.value("JSON.stringify(statsPref())"),before,'the choices after a reload');
    const p=JSON.parse(before); is(p.per,'all'); is(p.step,'m'); ok(p.mus.indexOf('back')>=0,'back was not picked');
  });
  await e2e('all time on screen: the tiles show the totals counted from the CSV, and "nothing before" instead of a made-up change',async()=>{
    await P.page.evaluate(()=>{TAB='prog';NAV=[{screen:'stats'}];render()}); await P.page.waitForTimeout(150);
    const tiles=await P.value("JSON.stringify([...document.querySelectorAll('.k-tile .k-tvalue')].map(e=>e.textContent))");
    const tot=JSON.parse(await P.value("JSON.stringify(statsTotals('2000-01-01',today()))"));
    ok(JSON.parse(tiles)[0]===String(tot.workouts),'workouts tile '+tiles);
    ok(await P.says('.k-tiles','За попередній період записів немає','Nothing logged in the period before'),'a change against nothing');
  });
  await e2e('the week strip: a day shows only its muscles, the week colour stays, the zeros are one folded row',async()=>{
    const last=await P.value("ST.sessions.reduce((a,s)=>s.date>a?s.date:a,'')");
    await P.page.evaluate(l=>{STATS_UI.ws=weekStart(l);STATS_UI.day=null;render()},last); await P.page.waitForTimeout(150);
    await P.page.click('button[onclick^="statsDay(\''+last+'\'"]'); await P.page.waitForTimeout(150);
    is(await P.value("STATS_UI.day"),last);
    const zero=await P.value("document.querySelectorAll('button[onclick^=\"statsZero\"]').length");
    is(zero,1,'the muscles with no sets are not one folded row');
    const v=JSON.parse(await P.value("JSON.stringify(statsWeekView(weekStart('"+last+"'),'"+last+"'))"));
    for(const r of v.rows)ok(await P.says('.k-screen',r.day+'',r.day+''),'no figure for '+r.m);
  });
  await e2e('English: no Cyrillic on the screen',async()=>{
    await P.page.evaluate(()=>{ST.settings.lang='en';save()});
    /* Wait for the reloaded app itself, not a fixed pause: under the parallel
       run a reload can take longer than any number picked here. */
    await P.page.reload({waitUntil:'load'});
    await P.page.waitForFunction(()=>typeof render==='function'&&typeof viewStats==='function'&&typeof ST!=='undefined',null,{timeout:20000});
    await P.page.evaluate(()=>{TAB='prog';NAV=[{screen:'stats'}];render()});
    await P.page.waitForSelector('#stser',{timeout:10000});
    const txt=await P.value("document.querySelector('.k-screen').innerText");
    const bad=txt.split('\n').filter(l=>/[А-Яа-яІіЇїЄєҐґ]/.test(l));
    ok(!bad.length,'Cyrillic: '+JSON.stringify(bad.slice(0,5)));
  });
  await P.close();
}
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
