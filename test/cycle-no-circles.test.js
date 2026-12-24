/* OVERHUMAN — the Cycle screen draws no circle, and its (i) says what the forecast does

   Ivan, 14 Dec: "По циклу в дизайні - менше кіл", then "Бля, я ж сказав. Не
   використовуємо круги в календарях та інших місцях у циклах / місячних",
   then "Одобрюю v9 гібрид". The screen and its (i) sheet are opened in every
   state a person can be in — steady cycles, irregular cycles (the real
   de-identified Period Calendar file), and during a period — under each
   palette (N1, Sport, Classic) in dark and light, and every round shape is
   counted and named — and so are the two other places the cycle stands:
   the tiles in Health and More; the day badge (on Strategy now) replaced the ring
   (the row in Strategy went with the old design, 15 Dec: Ivan, «старого
   дизайну не повинно бути взагалі ні в кого»):

     - an element or its ::before / ::after with something visible on it
       (a fill, a shadow, a border, an outline) and a corner radius of at
       least half its shorter side: a disc, a ring, or a pill;
     - an svg circle or ellipse, an svg rect rounded to half its side, and a
       "dot" path (a zero-length stroke with a round cap, h.01 / v.01).

   Then the (i) sheet's numbers are read and tied to CYC (domain/cycle.js),
   the constants the forecast is made with, and to what cycModel and
   cycPredict actually do — so the sheet cannot keep saying "14 days" if the
   forecast moves to another number.

   Histories:
   - steady: first days 5 Jan, 2 Feb, 2 Mar, 31 Mar, 27 Apr, 25 May 2026
     (gaps 28 28 29 27 28) through the app's own writer, each period 5 days,
     with flow and notes on some days. Regular: clock 4 Jun; period: 27 May.
   - irregular: the real file, clock 10 May 2026 (cycles 32–61 days).

     node test/cycle-no-circles.test.js                                     */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot}=require('./probe.js');
const ROOT=path.join(__dirname,'..','public','js');
const initSqlJs=require(path.join(ROOT,'vendor','sqljs-1.17.0','sql-wasm.js'));
let pass=0,fail=0;
async function test(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+(e&&e.message||e));fail++}}
function ok(c,m){if(!c)throw new Error(m||'assertion failed')}
function has(s,re,m){if(!re.test(s))throw new Error((m||'')+' — '+re+' not in: '+JSON.stringify(s.slice(0,600)))}

async function periods(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Error,Promise,Uint8Array,DataView,Intl,Blob,Response,TextDecoder,DecompressionStream,isFinite,isNaN,Infinity,
    navigator:{languages:['en-GB']},ST:{settings:{lang:'en'}},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},loadScript:()=>{throw new Error('no')}};
  vm.createContext(ctx);
  vm.runInContext(['core/dates.js','core/lang.js','data/strings/cycle.js','core/private.js','data/zip.js','domain/cycle.js','data/cycle-import.js']
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.__r=cyiRead;',ctx);
  const SQL=await initSqlJs({locateFile:f=>path.join(ROOT,'vendor','sqljs-1.17.0',f)});
  const r=await ctx.__r(fs.readFileSync(path.join(__dirname,'fixtures','real','period-calendar-deidentified.pc')),{sql:SQL});
  return r.periods;
}
const STEADY=['2026-01-05','2026-02-02','2026-03-02','2026-03-31','2026-04-27','2026-05-25'];
const steady=th=>`ST.profile.sex='f';ST.settings.newDesign=true;ST.settings.theme='${th}';save();applyTheme();setCycle(true);
  ${JSON.stringify(STEADY)}.forEach(function(d){addPeriod(d);PRIV.ends[d]=addDays(d,4)});
  [['2026-05-25',3],['2026-05-26',3],['2026-05-27',2],['2026-05-28',1]].forEach(function(x){setPrivDay(x[0],{flow:x[1]})});
  setPrivDay('2026-05-25',{pain:2,sym:['cramps']});setPrivDay('2026-05-14',{sym:['head']});setPrivDay('2026-06-02',{energy:3});psave();`;
const file=(P,th)=>`ST.profile.sex='f';ST.settings.newDesign=true;ST.settings.theme='${th}';save();applyTheme();setCycle(true);
  ${JSON.stringify(P)}.forEach(function(p){addPeriod(p.start);if(p.end)PRIV.ends[p.start]=p.end});PRIV.ends['2026-04-25']='2026-04-29';
  setPrivDay('2026-04-25',{flow:3,sym:['cramps']});setPrivDay('2026-05-03',{feel:'irritable'});psave();`;

/* Every round shape under `root`, named by tag, class and parent. */
function roundShapes(root){
  const R=document.querySelector(root);if(!R)return['no '+root];
  const out=[], name=e=>e.tagName.toLowerCase()+'.'+String(e.className&&e.className.baseVal!=null?e.className.baseVal:e.className).split(' ').join('.')+' in '+String(e.parentElement&&e.parentElement.className).split(' ')[0];
  const round=(c,w,h)=>{
    if(!(w>0&&h>0)||c.display==='none'||c.visibility==='hidden')return false;
    const vis=c.backgroundColor!=='rgba(0, 0, 0, 0)'||c.backgroundImage!=='none'||c.boxShadow!=='none'||parseFloat(c.borderTopWidth)>0||(c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0);
    return vis&&parseFloat(c.borderTopLeftRadius)>=Math.min(w,h)/2-0.5;
  };
  R.querySelectorAll('*').forEach(e=>{
    if(e instanceof SVGElement){
      const tg=e.tagName.toLowerCase();
      if(tg==='circle'||tg==='ellipse')out.push('svg '+tg+' in '+name(e.closest('svg').parentElement));
      if(tg==='rect'){const b=e.getBBox(),rx=+e.getAttribute('rx')||0;if(b.width&&b.height&&rx>=Math.min(b.width,b.height)/2-0.01)out.push('svg rect rounded to half its side in '+name(e.closest('svg').parentElement))}
      if(tg==='path'&&/[hv]\.01/.test(e.getAttribute('d')||''))out.push('svg dot path in '+name(e.closest('svg').parentElement));
      return;
    }
    const r=e.getBoundingClientRect();
    if(round(getComputedStyle(e),r.width,r.height))out.push(name(e));
    ['::before','::after'].forEach(ps=>{const c=getComputedStyle(e,ps);if(c.content==='none'||c.content==='normal')return;
      if(round(c,parseFloat(c.width),parseFloat(c.height)))out.push(name(e)+ps)});
  });
  return out;
}

(async()=>{
  const P=await periods();
  ok(P.length===58&&P[P.length-1].start==='2026-04-25','fixture: 58 periods, the last on 25 Apr 2026');
  const STATES=[['steady cycles','2026-06-04T13:00:00',th=>steady(th),'.cyhero .cyphb .cyph-w'],
                ['irregular cycles','2026-05-10T13:00:00',th=>file(P,th),'.cyhero .cyphb .cyph-e'],
                ['a period','2026-05-27T13:00:00',th=>steady(th),'.cyhero .cyphb .cyph-p']];
  for(const [st,clock,seed,marker] of STATES)for(const th of ['dark','light']){
    const pr=await boot({lang:'en',seed:'lifter',clock,state:seed(th)});
    if(!pr){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    for(const pal of ['n1','sport','classic']){
      await test('no circle on the Cycle screen or its (i) sheet: '+st+', '+pal+', '+th,async()=>{
        await pr.screen("TAB='health';NAV=[{screen:'cycle'}]",marker);
        await pr.page.evaluate(p=>{const h=document.documentElement;if(p==='n1')h.removeAttribute('data-pal');else h.setAttribute('data-pal',p)},pal);
        ok(await pr.value("document.documentElement.getAttribute('data-theme')")===th,'the theme did not take: '+await pr.value("document.documentElement.getAttribute('data-theme')"));
        ok(await pr.page.$('.cycal .cyc.p'),'no logged period day on the calendar: the count would see too little');
        const onScreen=await pr.page.evaluate(roundShapes,'#view');
        await pr.sheet('cycleMarksSheet()','#scrim .cymk');
        const onSheet=await pr.page.evaluate(roundShapes,'#scrim');
        await pr.page.evaluate(()=>closeSheet());await pr.page.waitForTimeout(150);
        ok(!onScreen.length&&!onSheet.length,'round shapes — screen: '+JSON.stringify(onScreen)+'; (i) sheet: '+JSON.stringify(onSheet));
      });
      await test('no circle where the cycle stands elsewhere — the Health tile, the More tile: '+st+', '+pal+', '+th,async()=>{
        const out={};
        /* the tile carries a picture of a drop since 23 Dec (Ivan: «іконки треба переробити»), Today's tile the same one since 24 Dec */
        for(const [nm,go,sel,pic] of [['Health tile',"TAB='health';NAV=[]",'#view .ht-tile[data-k="cycle"]',' .ht-ic img'],
                                  ['More tile',"TAB='me';NAV=[]",'#view .metile[onclick="go(\'cycle\')"]',' .metic img']]){
          await pr.screen(go,sel);
          await pr.page.evaluate(p=>{const h=document.documentElement;if(p==='n1')h.removeAttribute('data-pal');else h.setAttribute('data-pal',p)},pal);
          ok(await pr.page.$(sel+pic),nm+': its picture is not drawn, so there is nothing to count');
          const r=await pr.page.evaluate(roundShapes,sel);
          if(r.length)out[nm]=r;
        }
        ok(!Object.keys(out).length,'round shapes: '+JSON.stringify(out));
      });
    }
    ok(!pr.errors.length,'page errors: '+pr.errors.join(' | '));
    await pr.close();
  }

  /* The sheet against the domain. Each number below is worked out by hand
     from the published rule it stands for (docs/science/sources.md, S18):
     ovulation with 12 luteal days before the next period (Bull 2019), a fertile window
     from the shortest cycle − 18 to the longest − 11 (WHO calendar rhythm
     method), 5 days and the day itself after a test (Wilcox 1995), a
     forecast that learns from the first kept cycle (S320), at most the last
     12, 28 days before that, and an irregular history at a spread over 9 days. */
  const pr=await boot({lang:'en',seed:'lifter',clock:'2026-06-04T13:00:00',state:steady('dark')});
  await test('the (i) sheet says the numbers the forecast uses: 12 days, 18 and 11, 5 days and the day itself, the first full cycle, the last 12, 28 days, more than 9 days',async()=>{
    const c=await pr.value('JSON.stringify(CYC)');
    const C=JSON.parse(c);
    ok(C.LUTEAL===12&&C.RHYTHM_FIRST===18&&C.RHYTHM_LAST===11&&C.FERTILE_BEFORE===5&&C.RECENT===12&&C.DEFAULT_LEN===28&&C.FLAG_SPREAD===9,'CYC moved from the sources: '+c+' — rewrite the sheet\'s sentences with it');
    await pr.sheet('cycleMarksSheet()','#scrim .cymk');
    const s=(await pr.value(`document.querySelector('#scrim .cymhow').innerText`)).replace(/\s+/g,' ');
    has(s,/about 12 days before the next period/);
    has(s,/from day 18 less than your shortest cycle to day 11 less than your longest/);
    has(s,/the 5 days before ovulation and the day itself/);
    has(s,/From your first full cycle \(two first days\) the forecast learns from your own cycles, up to the last 12\./);
    has(s,/Before the first one it assumes 28 days/);
    has(s,/differ by more than 9 days/);
    has(s,/average length of your recent cycles, 28 days/);   // 28 28 29 27 28, weighted toward the recent: 28
    has(s,/Not for contraception and not a diagnosis/);
    await pr.page.evaluate(()=>closeSheet());
  });
  await test('after one 34-day cycle the calendar counted 32 days while the (i) sheet said "the average length of your recent cycles, 28 days": the sheet says 32',async()=>{
    /* one cycle of 34: k = 6.76/8.41 = 0.8038; (0.8038 × 29 + 34)/1.8038 = 31.77 → 32; 31 May + 32 = 2 Jul */
    const keep=await pr.value('JSON.stringify(PRIV.periods)');
    await pr.page.evaluate(()=>{PRIV.periods=['2026-04-27','2026-05-31'];psave()});
    let s='',next='';
    try{
      next=await pr.value('cycleNow().p.next.date');
      await pr.sheet('cycleMarksSheet()','#scrim .cymk');
      s=(await pr.value(`document.querySelector('#scrim .cymhow').innerText`)).replace(/\s+/g,' ');
    }finally{await pr.page.evaluate(k=>{closeSheet();PRIV.periods=JSON.parse(k);psave()},keep)}
    ok(next==='2026-07-02','the next period after one 34-day cycle is not 2 Jul: '+next);
    has(s,/average length of your recent cycles, 32 days/);
    ok(!/recent cycles, 28 days/.test(s),'the sheet still says 28 days: '+s.slice(0,160));
  });
  await test('what the sheet says is what cycModel and cycPredict do: learning from the second first day, 12 luteal days after ovulation, the window shortest − 18 to longest − 11',async()=>{
    const r=await pr.value(`(function(){
      var two=cycModel(['2026-04-27','2026-05-25'].map(function(d){return{start:d}})),
          three=cycModel(['2026-03-31','2026-04-27','2026-05-25'].map(function(d){return{start:d}})),
          m=cycModel(PRIV.periods.map(function(d){return{start:d}})), p=cycPredict(m,'2026-06-04');
      return JSON.stringify({one:cycModel([{start:'2026-05-25'}]).half,learns:two.half,two:two.personal,three:three.personal,twoLen:Math.round(two.len),next:p.next.date,ov:p.ovulation.date,fer:p.fertile,len:Math.round(m.len),used:m.used.length});
    })()`);
    const o=JSON.parse(r);
    ok(o.one===null,'one first day already has a range of its own: '+r);
    /* one cycle of 28: k = 6.76/8.41 = 0.8038, (0.8038 × 29 + 28)/1.8038 = 28.45 → 28, with its own range */
    ok(o.learns>0&&o.twoLen===28,'the forecast does not learn from the first full cycle: '+r);
    ok(o.two===false,'two first days (one cycle) already draw the likely days: '+r);
    ok(o.three===true,'three first days (two cycles) do not make a personal forecast: '+r);
    /* 25 May + 28 = 22 Jun, 20–25 Jun (cycles of 26 and 31; worked by hand in test/cycle.test.js); ovulation 9 Jun,
       the 12 luteal days 10–21 Jun; window: min(27, 26) − 18 = day 8 = 1 Jun … max(29, 31) − 11 = day 20 = 13 Jun */
    ok(o.len===28&&o.next==='2026-06-22','next period is not 22 Jun after a 28-day usual: '+r);
    ok(o.ov==='2026-06-09','there are not 12 luteal days between ovulation and 22 Jun: '+r);
    ok(o.fer&&o.fer.from==='2026-06-01'&&o.fer.to==='2026-06-13','the fertile window is not 1–13 Jun: '+r);
  });
  await pr.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
