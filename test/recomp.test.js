/* OVERHUMAN — «Body composition» (Склад тіла): what changed between two tape check-ins, with honest bands

   Ivan, 21 Dec 2026, chose version 3 of the card (one list on one grid, zero on one line, "was → now"
   under each name, one footnote) and the states picture (low signal, check-in on a cut, (i) «How I
   calculate»). His additions the same morning: a trend line through three measurements or more instead
   of two points; tips against measuring error behind a tap; an encouraging line only when a band backs
   it; when a change would show; the check-in on a cut with the weight standing — why, two weeks of each
   choice from the energy model, and «wait a week and re-measure»; (i) holds a line for every signal.

   Every expected value is worked out here, not read off bfRecomp:
     - the Navy equation is written out again below (Hodgdon & Beckett 1984, Siri 1961) and its slope
       taken numerically, by a central difference, not by the app's derivative;
     - the least-squares lines are this file's own sums;
     - strength is this file's own Epley (w · (1 + reps/30), the done work sets of each session, as
       test/lift-trend.test.js reads them), its median and MAD;
     - the window, R6 and the "visible after N" date are worked by hand.
   Data: a whole exports — the Hevy workouts (hevy-full.csv) and the Hevy body
   measurements (hevy-measures.csv) together; and a made-up man's tape check-ins (176 cm,
   made/tape.json) and food week (made/food-week.json, day totals).

     node test/recomp.test.js                                                                       */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const FX=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');
const CSV=fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8');
const MS=fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8');
const TAPE=JSON.parse(fs.readFileSync(path.join(MADE,'tape.json'),'utf8'));
const FOOD=JSON.parse(fs.readFileSync(path.join(MADE,'food-week.json'),'utf8'));
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
function near(a,b,m,eps){if(!(Math.abs(a-b)<=(eps||1e-6)))throw new Error((m||'')+' got '+a+' want '+b)}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* ---------- by hand ---------- */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const plus=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return iso(x)};
const gap=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
/* Navy, men (Hodgdon & Beckett 84-11) with Siri: density 1.0324 − 0.19077·log10(abdomen − neck) + 0.15456·log10(height). */
const navy=(abd,neck,h)=>495/(1.0324-0.19077*Math.log10(abd-neck)+0.15456*Math.log10(h))-450;
const slopeNavy=(abd,neck,h)=>(navy(abd+0.001,neck,h)-navy(abd-0.001,neck,h))/0.002;
function ols(pts,span,floor){
  const mx=mean(pts.map(p=>p.x)), my=mean(pts.map(p=>p.y));
  let sxx=0,sxy=0; pts.forEach(p=>{sxx+=(p.x-mx)**2;sxy+=(p.x-mx)*(p.y-my)});
  const b=sxy/sxx; let rss=0; pts.forEach(p=>{rss+=(p.y-my-b*(p.x-mx))**2});
  const s=pts.length>2?Math.sqrt(rss/(pts.length-2)):0, sd=Math.max(s,floor)*span/Math.sqrt(sxx);
  return{b,d:b*span,sd,y0:my-b*mx,y1:my+b*(span-mx),sxx};
}
/* The Hevy measurements export, read here on its own: date, weight, neck, abdomen, waist. */
const MON={Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
const MROWS=MS.trim().split('\n').slice(1).map(l=>{
  const m=/^"(\d+) (\w+) (\d+), [^"]*",(.*)$/.exec(l), c=m[4].split(',').map(v=>v===''?null:+v);
  return{date:m[3]+'-'+String(MON[m[2]]).padStart(2,'0')+'-'+m[1].padStart(2,'0'),kg:c[0],neck:c[2],abdomen:c[9],waist:c[10]};
});
const H=181;

(async()=>{
  /* ===== the combined history at 1 Oct 2025, 12 weeks ===== */
  const a=await boot({lang:'en',clock:'2025-10-01T12:00:00'});
  if(!a){console.log('SKIP no playwright');process.exit(1)}
  await a.page.evaluate(o=>{hevyImport(o.csv);measureImport(o.ms);ST.profile.sex='m';ST.profile.height=181;ST.profile.born=1990;viewSet('recomp.per',12);save();if(SHEET)closeSheet()},{csv:CSV,ms:MS});
  const R=await a.value("rcReading()");
  const tape=MROWS.filter(r=>r.neck!=null&&(r.abdomen!=null||r.waist!=null)&&r.date<='2025-10-01').sort((x,y)=>x.date<y.date?1:-1);

  await t('the window, by hand: the newest tape day with the Navy sites, and the one nearest 12 weeks before it, 21–84 days back',async()=>{
    const end=tape[0].date, want=plus(end,-84);
    const cand=tape.filter(r=>gap(r.date,end)>=21&&gap(r.date,end)<=84).sort((x,y)=>Math.abs(gap(want,x.date))-Math.abs(gap(want,y.date)));
    ok(R,'no reading at all');
    ok(R.from===cand[0].date&&R.to===end,'window '+R.from+' → '+R.to+', by hand '+cand[0].date+' → '+end);
    ok(R.from==='2025-07-13'&&R.to==='2025-09-28','the dates themselves');
  });
  const D=gap('2025-07-13','2025-09-28'), inP=r=>r.date>='2025-07-13'&&r.date<='2025-09-28';
  const X=d=>gap('2025-07-13',d);
  const abd=MROWS.filter(r=>inP(r)&&r.abdomen!=null).map(r=>({x:X(r.date),y:r.abdomen}));
  const wts=MROWS.filter(r=>inP(r)&&r.kg!=null).map(r=>({x:X(r.date),y:r.kg}));
  const bfs=MROWS.filter(r=>inP(r)&&r.neck!=null&&(r.abdomen!=null||r.waist!=null))
    .map(r=>({x:X(r.date),y:Math.round(navy(r.abdomen!=null?r.abdomen:r.waist,r.neck,H)*10)/10,abd:r.abdomen!=null?r.abdomen:r.waist,neck:r.neck}));

  await t('the abdomen is a least-squares line through all '+abd.length+' measurements of the period, not the last minus the first (Ivan, 21 Dec: «trend line»)',async()=>{
    ok(abd.length===4,'four tape days with the abdomen: '+abd.length);
    const L=ols(abd,D,1), row=R.rows.find(r=>r.k==='abdomen');
    near(row.d,L.d,'change');near(row.sd,L.sd,'its sd: max(scatter, TEM 1 cm) · span / √Sxx');
    near(row.lo,L.d-1.96*L.sd,'band low');near(row.hi,L.d+1.96*L.sd,'band high');
    ok(row.trend===true&&row.n===4,'says it is a line through 4');
    ok(Math.abs(L.d-(abd[abd.length-1].y-abd[0].y))>0.01,'the line differs from last − first here, so the test can tell them apart');
  });

  await t('the weight is a line through the weigh-ins of the period, its band the slope\'s standard error',async()=>{
    const n=wts.length, mx=mean(wts.map(p=>p.x)), my=mean(wts.map(p=>p.y));
    let sxx=0,sxy=0; wts.forEach(p=>{sxx+=(p.x-mx)**2;sxy+=(p.x-mx)*(p.y-my)});
    const b=sxy/sxx; let rss=0; wts.forEach(p=>{rss+=(p.y-my-b*(p.x-mx))**2});
    const sd=Math.sqrt(rss/(n-2)/sxx)*D, row=R.rows.find(r=>r.k==='weight');
    near(row.d,b*D,'change');near(row.sd,sd,'sd');
    const steady=(b*D-1.96*sd<=0&&b*D+1.96*sd>=0)||Math.abs(b*7)/my*100<0.1;
    ok(row.stall===steady,'steady '+row.stall+', by hand '+steady);
  });

  await t('fat in kg and lean mass: the Navy line × the weight line, bands propagated by hand',async()=>{
    const wl=ols(wts,D,0), mx=mean(wts.map(p=>p.x)), my=mean(wts.map(p=>p.y));
    const W0=my-wl.b*mx, W1=my+wl.b*(D-mx);
    let rss=0; wts.forEach(p=>{rss+=(p.y-my-wl.b*(p.x-mx))**2}); const sdW=Math.sqrt(rss/(wts.length-2)/wl.sxx)*D;
    const f0=bfs[0], f1=bfs[bfs.length-1];
    const one=r=>slopeNavy(r.abd,r.neck,H)*Math.sqrt(1+0.25);
    const fl=ols(bfs,D,Math.max(one(f0),one(f1)));
    const Wm=(W0+W1)/2, F=(fl.y0+fl.y1)/2/100;
    const dF=fl.y1/100*W1-fl.y0/100*W0, sdF=Math.sqrt((Wm*fl.sd/100)**2+(F*sdW)**2);
    const dL=(W1-W0)-dF, sdL=Math.sqrt(((1-F)*sdW)**2+(Wm*fl.sd/100)**2);
    const fat=R.rows.find(r=>r.k==='fat'), lean=R.rows.find(r=>r.k==='lean');
    near(fat.a,fl.y0,'fat % at the start');near(fat.b,fl.y1,'fat % at the end');
    near(fat.d,dF,'fat kg');near(fat.sd,sdF,'fat sd');near(lean.d,dL,'lean kg');near(lean.sd,sdL,'lean sd');
    ok(fat.seen===(fat.lo>0||fat.hi<0)&&lean.seen===(lean.lo>0||lean.hi<0),'seen is "the band leaves zero"');
  });

  await t('strength: the median change of the mean Epley estimate over lifts trained twice at each 14-day edge, band 1.96 · 1.4826 · MAD / √n',async()=>{
    const S=await a.value("JSON.stringify({ss:ST.sessions.filter(s=>s.date>='2025-07-13'&&s.date<='2025-09-28').map(s=>({date:s.date,e:s.entries.filter(e=>!e.rec).map(e=>({id:e.exId,sets:e.sets}))})),"+
      "ok:[...new Set(ST.sessions.filter(s=>s.date>='2025-07-13'&&s.date<='2025-09-28').flatMap(s=>s.entries.map(e=>e.exId)))].filter(id=>{const x=exById(id);return x&&exCountsVolume(x)&&!liftSigned(id)&&!(bwPart(id,'2025-09-28')>0)})})");
    const {ss,ok:ids}=JSON.parse(S);
    const ep=(w,r)=>w>0?(r<=1?w:w*(1+r/30)):0;   // Epley; a single is the weight itself
    const best=(sets)=>Math.max(0,...sets.filter(x=>x.done&&!x.warm&&!x.odd&&x.reps>0).map(x=>ep(+x.w||0,x.reps)));
    const ch=[];
    ids.forEach(id=>{
      const at=(lo,hi)=>ss.filter(s=>s.date>=lo&&s.date<=hi).map(s=>{const es=s.e.filter(e=>e.id===id);return es.length?Math.max(...es.map(e=>best(e.sets))):0}).filter(v=>v>0);
      const A=at('2025-07-13',plus('2025-07-13',14)), B=at(plus('2025-09-28',-14),'2025-09-28');
      if(A.length>=2&&B.length>=2)ch.push((mean(B)/mean(A)-1)*100);
    });
    const med=v=>{const s=v.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
    const d=med(ch), mad=med(ch.map(v=>Math.abs(v-d))), sd=1.4826*mad/Math.sqrt(ch.length);
    const row=R.rows.find(r=>r.k==='strength');
    ok(ch.length>=3,'three lifts at least on the history: '+ch.length);
    ok(row&&row.n===ch.length,'lifts '+(row&&row.n)+', by hand '+ch.length);
    near(row.d,d,'median change %');near(row.sd,sd,'sd');
  });

  await t('R6 by hand on every window of the history: no "looks like recomposition" where any condition fails',async()=>{
    const res=JSON.parse(await a.value("JSON.stringify((function(){const o=[];for(let d='2025-07-01';d<='2025-12-31';d=addDays(d,7))for(const p of [4,6,12]){const x=bfRecomp({sex:'m',height:181,ms:ST.profile.ms,bw:ST.profile.bw,asOf:d,per:p});if(x)o.push(x)}return o})())"));
    ok(res.length>5,'windows read: '+res.length);
    let cheers=0;
    res.forEach(x=>{
      const w=x.rows.find(r=>r.k==='weight'), s=x.rows.find(r=>r.k==='strength'), wa=x.rows.find(r=>r.k===x.site);
      const mine=!!(w&&w.stall&&wa&&wa.hi<0&&s&&s.hi>=0&&!s.down);
      ok(x.verdict===mine,x.from+'→'+x.to+' verdict '+x.verdict+', by hand '+mine);
      /* the encouraging line: only while nothing else shows, and only with strength's band wholly above zero */
      const low=!mine&&!x.rows.some(r=>(r.k==='fat'||r.k==='lean'||r.k===x.site)&&(r.lo>0||r.hi<0));
      ok(!!x.cheer===!!(low&&s&&s.lo>0),x.from+'→'+x.to+' cheer '+!!x.cheer+', by hand '+(low&&s&&s.lo>0));
      if(low&&s&&s.lo>0)cheers++;
    });
    ok(cheers>0,'the history has a window with strength above zero and nothing else showing, so the cheer rule is exercised');
  });

  await t('R6 itself, band by band (worked by hand): steady weight, waist below zero, strength not below zero — and nothing else',async()=>{
    const v=(w,wa,s)=>a.value('rcIsRecomp('+JSON.stringify(w)+','+JSON.stringify(wa)+','+JSON.stringify(s)+')');
    const W={stall:true}, WA={lo:-4.1,hi:-0.6}, S={lo:-1,hi:5,down:false};
    ok(await v(W,WA,S)===true,'all three');
    ok(await v({stall:false},WA,S)===false,'the weight moving');
    ok(await v(W,{lo:-3,hi:0.2},S)===false,'the waist band touching zero');
    ok(await v(W,WA,{lo:-6,hi:-0.5,down:false})===false,'strength wholly below zero');
    ok(await v(W,WA,{lo:-1,hi:5,down:true})===false,'a key lift going down');
    ok(await v(W,WA,null)===false,'no strength measured');
  });

  await t('the card on Body: one row per signal, "not visible yet" for every band across zero, the 12-week chip, a footnote',async()=>{
    await a.screen("NAV=[];go('body')",'#rccard');
    const v=JSON.parse(await a.value("JSON.stringify([...document.querySelectorAll('#rccard .rcval')].map(e=>[e.dataset.k,e.textContent]))"));
    ok(v.map(x=>x[0]).join()==='weight,fat,lean,abdomen,strength','rows '+v.map(x=>x[0]));
    R.rows.forEach((r,i)=>{if(r.k!=='weight'&&!r.seen)ok(v[i][1]==='not visible yet',r.k+': '+v[i][1])});
    ok((await a.textOf('#rccard .rcper'))==='12 weeks','chip');
    ok(await a.value("document.querySelectorAll('#rccard svg.rcband[role=img][aria-label]').length")===5,'every band has a name for VoiceOver');
  });

  await t('(i) «How I calculate» has a line for every signal the card and the check-in can show (Ivan, 21 Dec: it grows with the card)',async()=>{
    const keys=await a.value("JSON.stringify(RC_SIGNALS)");
    const sig=JSON.parse(keys);
    /* what the card shows now, by kind */
    const shown=JSON.parse(await a.value("JSON.stringify([...document.querySelectorAll('#rccard [data-k]')].map(e=>e.dataset.k).concat(['band','zero'],document.querySelector('#rccard .rctips')?['tips']:[],[...document.querySelectorAll('#rccard .k-sub')].some(e=>/measurements/.test(e.textContent))?['trend']:[]))"));
    shown.forEach(k=>ok(sig[k],'the card shows "'+k+'" and RC_SIGNALS has no line for it'));
    await a.page.evaluate(()=>rcInfo());await a.page.waitForTimeout(150);
    const txt=(await a.textOf('#scrim .sheet')).replace(/\s+/g,' ');
    for(const k of Object.keys(sig)){const line=(await a.value("t('"+sig[k]+"')")).replace(/\s+/g,' ');ok(txt.indexOf(line)>=0,'(i) is missing the line for '+k)}
    ok(await a.value("[...document.querySelectorAll('#scrim .rcabbr')].map(e=>e.getAttribute('onclick')).join()")==="abbrSheet('E1RM'),abbrSheet('DEXA')",'1RM and DEXA in (i) each open their explanation');
    await a.page.evaluate(()=>closeSheet());
  });

  await t('the period chip: a short choice, kept as a view (12 → 4 weeks, stored as 4)',async()=>{
    await a.page.evaluate(()=>document.querySelector('#rccard .rcper').click());await a.page.waitForTimeout(150);
    await a.page.evaluate(()=>[...document.querySelectorAll('#scrim .rcopt')].find(e=>/^4 weeks/.test(e.textContent)).click());
    await a.page.waitForTimeout(150);
    ok(await a.value("ST.settings.view['recomp.per']")===4&&await a.value("rcPer()")===4,'stored '+await a.value("ST.settings.view['recomp.per']"));
  });

  await t('the check-in on a cut with the weight standing (weigh-ins of Sep–Oct 2025): why, the bands, two weeks of each choice, three ways on',async()=>{
    await a.page.clock.setFixedTime(new Date('2025-10-12T12:00:00'));
    const out=JSON.parse(await a.value("(function(){ST.food.phase=Object.assign({},ST.food.phase,{kind:'cut',start:'2025-08-31'});ST.food.goals={kcal:2300,p:170,c:230,f:70,fib:35};"+
      "const c={kcal:2180,tdee:2600,noise:{tdeeSe:110},phase:{kind:'cut'}};const h=rcCheckBlock(c);const d=document.createElement('div');d.innerHTML=h;"+
      "return JSON.stringify({wp:weightPace(),why:(d.querySelector('[data-why]')||{}).dataset,ks:[...d.querySelectorAll('[data-k]')].map(e=>e.dataset.k),subs:[...d.querySelectorAll('.rcchoice .k-sub')].map(e=>e.textContent),decide:(d.querySelector('[data-k=decide]')||{}).textContent,"+
      "bulk:rcCheckBlock({kcal:2180,tdee:2600,phase:{kind:'bulk'}}),more:rcCheckBlock({kcal:2400,tdee:2600,phase:{kind:'cut'}})})})()"));
    const wp=out.wp; ok(wp&&((wp.perWeek-1.96*wp.se<=0&&wp.perWeek+1.96*wp.se>=0)||Math.abs(wp.pct)<0.1),'the weigh-ins stand: '+JSON.stringify(wp));
    ok(out.why&&out.why.why==='water','no cause in the data, so the general line about water: '+JSON.stringify(out.why));
    ['stood','why','decide','keep','take','wait'].forEach(k=>ok(out.ks.indexOf(k)>=0,'missing '+k+' in '+out.ks));
    ok(out.ks.indexOf('progress')<0,'"progress is there" only under R6, and the bands do not hold it');
    /* by hand: (kcal − tdee) · 14 / 7700, ± 1.96 · 110 · 14 / 7700 */
    const f=k=>{const d=(k-2600)*14/7700,e=1.96*110*14/7700;return[d-e,d+e].map(v=>(v>0?'+':v<0?'\u2212':'')+Math.abs(v).toFixed(1))};
    const keep=f(2300), take=f(2180);
    ok(out.subs[0]==='In 2 weeks: '+keep[0]+' to '+keep[1]+' kg','keep: '+out.subs[0]+' / '+keep);
    ok(out.subs[1]==='In 2 weeks: '+take[0]+' to '+take[1]+' kg','take: '+out.subs[1]+' / '+take);
    /* Ivan, 21 Dec: «Пропоную −120 ккал, бо вага не йде. Вирішуєш ти.» — the app suggests, not "the model"; 2180 − 2300 = −120 */
    ok(out.decide==='I suggest \u2212120 kcal because the weight isn\'t moving. Your call.','decide: '+out.decide);
    const said=JSON.parse(await a.value("JSON.stringify(Object.keys(STR).filter(k=>/^body\\.rc/.test(k)).map(k=>STR[k]))"));
    ok(said.length>50,'the card\'s lines were read: '+said.length);
    ok(!said.some(v=>/model|модел/i.test(JSON.stringify(v))),'no line of the card or the check-in speaks of "the model"');
    ok(out.bulk===''&&out.more==='','only on a cut, and only when the model asks for fewer calories');
  });

  await t('the reason for a standing weight is never invented: a week of food names no carbohydrate jump (too few days before it)',async()=>{
    const r=await a.value("(function(){const f="+JSON.stringify(FOOD.days)+";ST.food.log=ST.food.log.filter(x=>!x.rcT);Object.keys(f).forEach(d=>ST.food.log.push({id:'rc'+d,rcT:1,date:d,name:'',g:100,per:{kcal:f[d].kcal,p:f[d].p,c:f[d].c,f:f[d].f}}));"+
      "return JSON.stringify(rcStallCause('2026-11-20'))})()");
    ok(r==='null','got '+r);
  });
  await a.close();

  /* ===== two tape check-ins a month apart (tape.json): «not visible yet» ===== */
  for(const lang of ['uk','en']){
    const b=await boot({lang,clock:'2026-12-06T09:00:00'});
    await b.page.evaluate(o=>{ST.profile.ms=o.ms;ST.profile.sex='m';ST.profile.height=176;save()},{ms:TAPE.ms});
    await t(lang+': a tape 18 Oct → 22 Nov (abdomen 82 → 81, neck 38.5 → 37.5) reads «not visible yet», with no verdict',async()=>{
      const R2=await b.value("rcReading()");
      ok(R2&&R2.from==='2026-10-18'&&R2.to==='2026-11-22','window '+(R2&&R2.from)+' → '+(R2&&R2.to));
      const ab=R2.rows.find(r=>r.k==='abdomen'), fat=R2.rows.find(r=>r.k==='fat');
      /* two measurements: −1 cm, sd √2 · 1; fat: 82 − 38.5 = 81 − 37.5 = 43.5 cm, so 0 change, sd √2 · slope · √1.25 */
      near(ab.d,-1,'abdomen');near(ab.sd,Math.SQRT2,'abdomen sd');
      near(fat.d,0,'fat',1e-9);near(fat.sd,Math.SQRT2*slopeNavy(81,37.5,176)*Math.sqrt(1.25),'fat sd',1e-3);
      near(fat.sd,1.31,'the 1.3 points of the plan',0.01);
      ok(!ab.seen&&!fat.seen&&R2.low&&!R2.verdict,'not visible, no verdict');
      await b.screen("NAV=[];go('body')",'#rccard');
      const notYet=lang==='uk'?'ще не видно':'not visible yet';
      const vals=JSON.parse(await b.value("JSON.stringify([...document.querySelectorAll('#rccard .rcval')].map(e=>e.textContent))"));
      ok(vals.length===2&&vals.every(v=>v===notYet),'values '+vals);
      ok(await b.value("!!document.querySelector('#rccard [data-k=low]')&&!document.querySelector('#rccard [data-k=verdict]')"),'the low sentence, no verdict');
    });
    await t(lang+': when it would show, by hand: one check-in a week from the next due date, until the band of the line leaves zero',async()=>{
      const R2=await b.value("rcReading()"), due=await b.value("msDue()");
      const xs=[0,35]; let n=null,day=null;
      for(let k=1;k<=8;k++){const d=plus(due,(k-1)*7);xs.push(gap('2026-10-18',d));
        const m=mean(xs), sxx=xs.reduce((s,x)=>s+(x-m)**2,0), span=Math.max(...xs)-Math.min(...xs);
        if((1/35)*span>1.96*span/Math.sqrt(sxx)){n=k;day=d;break}}
      ok(R2.next&&R2.next.n===n&&R2.next.date===day,'next '+JSON.stringify(R2.next)+', by hand '+n+' '+day);
    });
    await t(lang+': no strength band above zero in the data here, so no encouraging line — never invented',async()=>{
      ok(await b.value("!document.querySelector('#rccard [data-k=cheer]')"),'a cheer with nothing behind it');
    });
    await t(lang+': tips against measuring error sit behind a tap, not on the card',async()=>{
      ok(await b.value("!!document.querySelector('#rccard .rctips')"),'the row');
      await b.page.evaluate(()=>document.querySelector('#rccard .rctips').click());await b.page.waitForTimeout(150);
      ok(await b.value("document.querySelectorAll('#scrim .rctip').length")===4,'four tips in the sheet');
    });
    ok(!b.errors.length,'page errors '+b.errors);
    await b.close();
  }

  /* ===== a minor: no photo estimate on the card, ever ===== */
  const m=await boot({lang:'en',clock:'2026-12-21T09:00:00'});
  await m.page.evaluate(o=>{window.ageBlocked=()=>false;/* An account under 18 is stopped (adults-only.test.js); here the calmer limits under that screen are seen to hold by themselves. */ST.profile.ms=o.ms;ST.profile.sex='m';ST.profile.height=176;ST.profile.born=2009;
    ST.profile.bfAi=[{id:'x',date:'2026-11-22',prev:'2026-10-18',src:'2026-11-22',lo:12,hi:17,pt:14,conf:'medium',comparable:true,trend:'leaner',poses:['front']}];save()},{ms:TAPE.ms});
  await t('under 18 (born 2009, 17 in Dec 2026) the card draws no photo reading even if one is stored',async()=>{
    await m.screen("NAV=[];go('body')",'#rccard');
    ok(await m.value("!document.querySelector('#rccard [data-k=photo]')"),'photo chip for a minor');
    await m.page.evaluate(()=>{ST.profile.born=1990;render()});
    ok(await m.value("!!document.querySelector('#rccard [data-k=photo]')"),'an adult with a comparable reading sees the chip (so the test can fail)');
  });
  await m.close();

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
