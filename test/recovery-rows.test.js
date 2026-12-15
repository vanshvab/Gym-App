/* OVERHUMAN — the list of metrics under the Garmin slider, variant B (Ivan, 14 Dec 15:09: the old rows — a grey
   band and pills — were the one thing he disliked on Health; he picked «B · list + mini line» of three).

   On Ivan's real Garmin export (test/fixtures/real/garmin-ivan-anon.json, moved forward so it ends yesterday, as
   on the phone), Month, iPhone SE / 13 / Pro Max, English (the main language) and Ukrainian, light and dark:
     1. six rows in order — sleep, HRV, resting heart rate, Body Battery, stress, steps — each with its average,
        «was <previous>», and the change; every figure worked out HERE from the export's raw days (the field each
        metric reads, the 30 days up to the newest night, the 30 before), not read from the app's own functions;
     2. the change sits under the value with its arrow, coloured by the metric's own better direction (more HRV is
        good, a higher resting pulse is bad, less stress is good, …) — and the row's line has that same colour;
     3. the row's line is the period: one point per day that has a reading, in date order (its highest point on
        the highest day);
     4. a tap on a row picks that card in the slider above (the slider moves to it, only that row is marked), and
        the pick is kept (ST.settings.recK; its reload row is in state-persists.test.js);
     5. every row the same height, the line in the same place in every row — also when a metric has a single
        reading (its line box stays, empty); nothing overlaps or spills (layout-lint), a11y-lint clean.
     node test/recovery-rows.test.js                                                                            */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {LINT}=require('./layout-lint.test.js');
const {A11Y}=require('./a11y-lint.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const G0=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
const DAY=864e5, now=new Date(), T0=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
const SH=Math.round((T0-DAY-Date.parse(G0.to+'T00:00:00Z'))/DAY)*DAY;
const iso=ms=>new Date(ms).toISOString().slice(0,10);
const DAYS=Object.fromEntries(Object.entries(G0.days).map(([d,v])=>[iso(Date.parse(d+'T00:00:00Z')+SH),v]));

/* ---- the expected figures, from the raw days (Garmin's fields as the export has them) ---- */
const FIELD={sleep:d=>d.sleep&&d.sleep.total, hrv:d=>d.hrv, rhr:d=>d.rhr, bb:d=>d.bb&&d.bb.wake, stress:d=>d.stress, steps:d=>d.steps};
const POS={sleep:1,hrv:1,rhr:1,steps:1};                     // a zero there is "no reading", not a value
const BETTER={sleep:1,hrv:1,rhr:-1,bb:1,stress:-1,steps:1};  // Garmin's own reading of each: up is good, or down
const read=(k,d)=>{const x=DAYS[d];if(!x)return null;const v=FIELD[k](x);if(v==null||!isFinite(v))return null;if(POS[k]&&!(v>0))return null;return +v};
const dates=Object.keys(DAYS).sort();
const anchor=[...dates].reverse().find(d=>['sleep','hrv','rhr','bb'].some(k=>read(k,d)!=null));
const back=(d,n)=>iso(Date.parse(d+'T00:00:00Z')-n*DAY);
const from=back(anchor,29), pTo=back(from,1), pFrom=back(from,30);
const vals=(k,a,b)=>dates.filter(d=>d>=a&&d<=b).map(d=>({d,v:read(k,d)})).filter(x=>x.v!=null);
const mean=a=>a.reduce((s,x)=>s+x.v,0)/a.length;
const EXP={};
for(const k of Object.keys(FIELD)){
  const cur=vals(k,from,anchor), prv=vals(k,pFrom,pTo);
  const a=mean(cur), p=prv.length>=9?mean(prv):null;      // the comparison needs 30 % of the period: 9 of 30 days
  EXP[k]={avg:a,prev:p,n:cur.length,up:p==null?0:Math.sign(a-p),pct:p?Math.round(Math.abs(a-p)/p*100):null,
    hiIdx:cur.reduce((b,x,i)=>x.v>cur[b].v?i:b,0)};
}
const KEYS=['sleep','hrv','rhr','bb','stress','steps'];
/* Sleep as hours and minutes with their units (rcv.hm / hOnly / mOnly, audit U17: "7:03" read as a clock time). */
const HM={en:['{h} h {m} min','{h} h','{m} min'],uk:['{h} год {m} хв','{h} год','{m} хв']};
const hm=(m,lang)=>{m=Math.round(m);const h=Math.floor(m/60),r=m%60,P=HM[lang];
  return(h?(r?P[0]:P[1]):P[2]).replace('{h}',h).replace('{m}',r)};
const fmt=(k,v,lang)=>k==='sleep'?hm(v,lang):k==='steps'?Math.round(v).toLocaleString(lang==='uk'?'uk-UA':'en-US').replace(/\s/g,' '):String(Math.round(v));
const DEV=[['SE',375,667],['13',390,844],['Pro Max',430,932]];

(async()=>{
  ok(anchor&&EXP.hrv.n>20,'ASSUMPTION BROKEN: the export does not reach a month of HRV');
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    await pg.addScriptTag({content:'window.__LINT='+LINT.toString()+';window.__A11Y='+A11Y.toString()});
    const draw=(k,th,days)=>pg.evaluate(a=>{ST.daily=a.days;ST.settings.newDesign=true;ST.settings.theme=a.th;applyTheme();
      viewSet('rec.period','month');ST.settings.recK=a.k;NAV=[];TAB='health';render();
      const txt=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
      return[...document.querySelectorAll('.rec .recrow')].map(r=>{const b=r.getBoundingClientRect(),ln=r.querySelector('svg.recline'),lb=ln&&ln.getBoundingClientRect(),
        pl=ln&&ln.querySelector('polyline'), pts=pl?pl.getAttribute('points').trim().split(/\s+/).map(p=>p.split(',').map(Number)):[];
        return{k:r.dataset.k,on:r.classList.contains('on'),pressed:r.getAttribute('aria-pressed'),h:Math.round(b.height),
          name:txt(r.querySelector('.recn')),was:txt(r.querySelector('.grow small')),val:txt(r.querySelector('.recval')),
          chg:txt(r.querySelector('.recchg')),chgCls:(r.querySelector('.recchg')||{}).className||'',
          line:ln?{cls:ln.getAttribute('class'),x:Math.round(lb.left),w:Math.round(lb.width),pts}:null}})},{k,th,days:days||null});
    const drawReal=(k,th)=>draw(k,th,DAYS);
    for(const [dev,w,h] of DEV){
      await pg.setViewportSize({width:w,height:h});
      for(const th of ['light','dark']){
        await pg.emulateMedia({colorScheme:th});
        const L=lang+' · '+dev+' · '+th+': ';
        const R=await drawReal('hrv',th);
        await t(L+'six rows in order, each average / «was» / change worked out from the raw export',async()=>{
          ok(R.map(r=>r.k).join()===KEYS.join(),'rows: '+R.map(r=>r.k));
          for(const r of R){const e=EXP[r.k];
            ok(r.val.replace(/\s/g,' ').startsWith(fmt(r.k,e.avg,lang)),r.k+': value '+r.val+' ≠ '+fmt(r.k,e.avg,lang));
            if(e.prev!=null)ok(r.was.replace(/\s/g,' ').endsWith(fmt(r.k,e.prev,lang)),r.k+': was '+r.was+' ≠ '+fmt(r.k,e.prev,lang));
            if((r.k==='hrv'||r.k==='steps')&&r.chg.includes('%'))ok(r.chg.includes(e.pct+'%'),r.k+': change '+r.chg+' ≠ '+e.pct+'%');
            if(/[↑↓]/.test(r.chg))ok((e.up>0)===r.chg.includes('↑'),r.k+': arrow '+r.chg+' but the average went '+(e.up>0?'up':'down'));
          }
        });
        await t(L+'the change and the line take the metric\'s own verdict colour (more HRV good, higher pulse bad, less stress good)',async()=>{
          for(const r of R){if(!/[↑↓]/.test(r.chg))continue;const e=EXP[r.k], want=e.up*BETTER[r.k]>0?'ok':'bad';
            ok(r.chgCls.split(' ').includes(want),r.k+': change '+r.chg+' coloured "'+r.chgCls+'", want '+want);
            ok(r.line.cls.split(' ').includes(want),r.k+': line coloured "'+r.line.cls+'", want '+want);}
        });
        await t(L+'each line is the period: one point per day with a reading, highest point on the highest day',async()=>{
          for(const r of R){const e=EXP[r.k];ok(r.line,r.k+': no line');
            ok(r.line.pts.length===e.n,r.k+': '+r.line.pts.length+' points for '+e.n+' days');
            const top=r.line.pts.reduce((b,p,i)=>p[1]<r.line.pts[b][1]?i:b,0);
            ok(r.line.pts[top][1]===r.line.pts[e.hiIdx][1],r.k+': highest point at '+top+', highest day at '+e.hiIdx);}
        });
        await t(L+'rows one height, the line in one column, the picked row marked once',async()=>{
          const H=R[0].h;R.forEach(r=>ok(Math.abs(r.h-H)<=1,r.k+' is '+r.h+' high, not '+H));
          R.forEach(r=>ok(r.line.x===R[0].line.x&&r.line.w===64,r.k+' line at '+r.line.x+'/'+r.line.w));
          ok(R.filter(r=>r.on).map(r=>r.k).join()==='hrv'&&R.filter(r=>r.pressed==='true').length===1,'marked: '+R.filter(r=>r.on).map(r=>r.k));
          ok(R.every(r=>r.h>=44),'a row under 44 px');
        });
        await t(L+'layout-lint and a11y-lint find nothing in the list',async()=>{
          const r=await pg.evaluate(()=>{const g=document.querySelector('.rec .recrows');g.id='recrowsT';
            return{lint:window.__LINT({root:'#recrowsT',hscroll:'.recslides',layers:'#view,main'}).map(x=>x.c+' '+x.s+' '+x.d),
              a11y:window.__A11Y({root:'#recrowsT'}).map(x=>x.c+' '+x.s+' '+(x.d||''))}});
          ok(!r.lint.length,'layout: '+r.lint.slice(0,4).join(' | '));ok(!r.a11y.length,'a11y: '+r.a11y.slice(0,4).join(' | '));
        });
      }
      if(dev==='SE')for(const per of ['month','q'])await t(lang+' · SE · '+per+': every slide\'s axis label is whole inside the chart and Best / Worst never break inside a value («ı 2 min», «9 год 37 / хв» seen)',async()=>{
        const r=await pg.evaluate(a=>{ST.daily=a.days;ST.settings.newDesign=true;viewSet('rec.period',a.per);ST.settings.recK='sleep';NAV=[];TAB='health';render();
          return[...document.querySelectorAll('.rec .recslide')].map(sl=>{const svg=sl.querySelector('svg.recchart'),vb=svg?svg.viewBox.baseVal:null;
            const ax=svg?[...svg.querySelectorAll('text[text-anchor="end"]')].map(x=>{const b=x.getBBox();return{s:x.textContent,x:b.x,r:b.x+b.width,w:vb.width}}):[];
            const bw=[...sl.querySelectorAll('.recbw>div b')].map(b=>{const rg=document.createRange();rg.selectNodeContents(b);const R=[...rg.getClientRects()].filter(q=>q.width>0);
              const top=Math.min(...R.map(q=>q.top)),bot=Math.min(...R.map(q=>q.bottom));return{s:b.textContent,lines:R.some(q=>q.top>=bot-1)?2:1,over:b.scrollWidth>b.parentNode.clientWidth+1}});
            return{k:sl.dataset.k,ax,bw}})},{days:DAYS,per});
        ok(r.length===6,'slides: '+r.map(x=>x.k));
        for(const sl of r){ok(sl.ax.length>=1,sl.k+': no axis labels');
          sl.ax.forEach(x=>ok(x.x>=0&&x.r<=x.w,sl.k+': axis label "'+x.s+'" runs from '+x.x.toFixed(1)+' to '+x.r.toFixed(1)+' of 0..'+x.w));
          sl.bw.forEach(b=>{ok(b.lines===1,sl.k+': "'+b.s+'" breaks over two lines');ok(!b.over,sl.k+': "'+b.s+'" is wider than its cell')});}
        const s=r.find(x=>x.k==='sleep');ok(s.bw.length===3&&/\d/.test(s.bw[0].s),'ASSUMPTION BROKEN: no Best / Worst on the sleep slide');
      });
      if(dev==='SE')await t(lang+' · SE · week: the value over each bar is whole inside the chart and never runs into its neighbour («7 h 3 min» at 45 px a column)',async()=>{
        const r=await pg.evaluate(a=>{ST.daily=a.days;ST.settings.newDesign=true;viewSet('rec.period','week');ST.settings.recK='sleep';NAV=[];TAB='health';render();
          return[...document.querySelectorAll('.rec .recslide')].map(sl=>{const svg=sl.querySelector('svg.recchart');if(!svg)return{k:sl.dataset.k,L:[]};
            const vb=svg.viewBox.baseVal,T=[...svg.querySelectorAll('text[text-anchor="middle"]')],yb=Math.max(...T.map(x=>+x.getAttribute('y')||0));
            const av=svg.querySelector('line[stroke-dasharray]'),ay=av?+av.getAttribute('y1'):-1;
            const crossed=T.filter(x=>{if(!/\d/.test(x.textContent))return false;const b=x.getBBox();return b.y<ay&&ay<b.y+b.height&&(av.compareDocumentPosition(x)&Node.DOCUMENT_POSITION_PRECEDING)}).map(x=>x.textContent);
            return{k:sl.dataset.k,w:vb.width,crossed,L:T.filter(x=>x.getAttribute('y')!=null&&+x.getAttribute('y')<yb||x.querySelector('tspan')).filter(x=>/\d/.test(x.textContent))
              .map(x=>{const b=x.getBBox();return{s:x.textContent,x:b.x,r:b.x+b.width,y:b.y,b:b.y+b.height}})}})},{days:DAYS});
        for(const sl of r)(sl.crossed||[]).forEach(c=>ok(false,sl.k+': the dashed average is drawn over "'+c+'"'));
        const s=r.find(x=>x.k==='sleep');ok(s&&s.L.length>=5,'ASSUMPTION BROKEN: the sleep week has '+(s?s.L.length:0)+' bar values');
        for(const sl of r){sl.L.forEach((a,i)=>{ok(a.x>=0&&a.r<=sl.w&&a.y>=0,sl.k+': "'+a.s+'" runs out of the chart ('+a.x.toFixed(1)+'..'+a.r.toFixed(1)+', top '+a.y.toFixed(1)+')');
          const n=sl.L[i+1];if(n&&a.y<n.b&&n.y<a.b)ok(a.r<=n.x+0.5,sl.k+': "'+a.s+'" runs into "'+n.s+'" ('+a.r.toFixed(1)+' > '+n.x.toFixed(1)+')')});}
      });
      await t(lang+' · '+dev+': a tap on a row moves the slider to that card and marks only that row; the pick is kept',async()=>{
        await drawReal('sleep','light');
        await pg.evaluate(()=>document.querySelector('.rec .recrow[data-k="stress"]').click());
        await pg.waitForTimeout(700);
        const r=await pg.evaluate(()=>{const sl=document.getElementById('recsl'),c=sl.querySelector('.recslide[data-k="stress"]');
          return{off:Math.abs(c.getBoundingClientRect().left-sl.getBoundingClientRect().left),k:ST.settings.recK,
            on:[...document.querySelectorAll('.rec .recrow.on')].map(b=>b.dataset.k)}});
        ok(r.off<=2,'the slider is '+r.off+' px off the stress card');ok(r.k==='stress','recK '+r.k);ok(r.on.join()==='stress','marked: '+r.on);
      });
    }
    await t(lang+': a metric with a single reading keeps its empty line box, the columns do not move',async()=>{
      const one=JSON.parse(JSON.stringify(DAYS));
      dates.filter(d=>d>=from&&d<anchor).forEach(d=>{if(one[d])delete one[d].stress});
      await pg.setViewportSize({width:390,height:844});
      const R=await draw('hrv','light',one);
      const s=R.find(r=>r.k==='stress');ok(s,'the stress row is gone');
      ok(s.line&&s.line.pts.length===0&&s.line.w===64&&s.line.x===R[0].line.x,'stress line: '+JSON.stringify(s.line));
      const H=R[0].h;ok(R.every(r=>Math.abs(r.h-H)<=1),'heights '+R.map(r=>r.h));
    });
    await t(lang+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
