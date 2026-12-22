/* OVERHUMAN — the Activity card: the streak and the tap on a day

   What Ivan saw on his iPhone (7 Dec, a Monday): "0 weeks in a row" with
   workouts in each of the last three weeks. The week still going had no
   workout yet and was counted as a broken one.
   Expected values are counted by hand from the dates in each case:
     a. workouts in the 2 weeks before this one, none yet this week -> 2
        (this week neither counts nor breaks the run)
     b. a workout this week, none in the week before -> 1
     c. nothing last week, a workout the week before, none this week -> 0
     d. another activity in a week counts like a workout -> 2
   And a tap on a day with a workout says the date and what was there, and
   its Open button opens that workout. Then D1 (Ivan, 22 Dec: «я зробив би D1»):
   what each period counts and what a tap on a sport shows, on days written out by hand.

     node test/activity-card.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

/* Set the lifter's sessions to one per listed week offset (0 = this week,
   1 = last week …) on that week's Monday, and read the streak off the card. */
const STREAK=(offs,moveOffs)=>{
  const mon=o=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)-7*o);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const base=ST.sessions[0];
  ST.sessions=offs.map((o,i)=>Object.assign({},base,{id:'t'+i,date:mon(o)}));
  ST.activities=(moveOffs||[]).map((o,i)=>({id:'m'+i,type:'run',date:mon(o),dur:30}));
  return activityStats(1).streak;
};

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
  try{
    await P.screen("viewSet('stats.scope','gym');NAV=[];TAB='prog'",'.tile.act');
    const run=(o,m)=>P.page.evaluate(`(${STREAK.toString()})(${JSON.stringify(o)},${JSON.stringify(m||[])})`);
    await t('this week empty, last two trained: streak 2',async()=>{const v=await run([1,2]);ok(v===2,'got '+v)});
    await t('trained this week, none last week: streak 1',async()=>{const v=await run([0]);ok(v===1,'got '+v)});
    await t('nothing last week breaks the run: streak 0',async()=>{const v=await run([2]);ok(v===0,'got '+v)});
    await t('another activity counts like a workout: streak 2',async()=>{const v=await run([1],[2]);ok(v===2,'got '+v)});
    const pg=P.page, draw=(r,k)=>pg.evaluate(([r,k])=>{viewSet('act.range',r);viewSet('act.sport',k||'all');ACTOFF=0;render()},[r,k]);
    await t('a tap on a day with a workout names it and opens it',async()=>{
      const d=await pg.evaluate(()=>ST.sessions[0].date); await draw('m');
      await pg.evaluate(d=>{ACTOFF=(+d.slice(0,4)-+today().slice(0,4))*12+(+d.slice(5,7)-+today().slice(5,7));render()},d);
      await pg.waitForTimeout(400);
      await pg.evaluate(d=>document.querySelector('.act [data-d="'+d+'"]').scrollIntoView({block:'center'}),d);
      const box=await pg.evaluate(d=>{const r=document.querySelector('.act [data-d="'+d+'"]').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,r.width,r.height]},d);
      ok(box[2]>=43&&box[3]>=44,'the day is '+box[2]+' x '+box[3]);
      await pg.mouse.click(box[0],box[1]);await pg.waitForTimeout(400);
      const txt=await pg.evaluate(()=>{const i=document.getElementById('island');return i?i.innerText:''});
      ok(/\d/.test(txt)&&/set/.test(txt),'no hint: '+JSON.stringify(txt));
      await pg.click('#island .iact');await pg.waitForTimeout(400);
      ok(await pg.evaluate(()=>!!document.querySelector('.hsheet')),'the workout did not open');
      await pg.evaluate(()=>closeSheet());
    });

    /* Tuesday 22 December 2026 (the page's own clock is pinned below). By hand:
         Dec 1  gym 60            Dec 2  run 30           Dec 5  gym 50 + run 25
         Dec 15 gym, a log with no time, and the watch's strength record of 45 the same day: one workout, 45 minutes
         Dec 16 swim, no time     Dec 19 bike 90 + run 20       Nov 30 gym 40
       and Dec 9 a fragment of a workout (one set logged, then nothing), which is no training day
       December: 6 days trained; gym 3 (1, 5, 15), run 3 (2, 5, 19), swim 1, bike 1. Gym and run tie on days and the gym
       has more minutes (155 to 75), so the gym leads. The last 13 weeks add Nov 30: 7 days. 2026: 7. */
    const FIX=()=>{
      const b=ST.sessions[0], s=(d,m)=>Object.assign(JSON.parse(JSON.stringify(b)),{id:'s'+d,date:d,durationMin:m});
      ST.sessions=[s('2026-12-01',60),s('2026-12-05',50),s('2026-12-15',0),s('2026-11-30',40),
        Object.assign(s('2026-12-09',5),{frag:{n:1}})];
      const a=(d,type,dur)=>({id:type+d,type:type,date:d,dur:dur});
      ST.activities=[a('2026-12-02','run',30),a('2026-12-05','run',25),a('2026-12-15','strength',45),a('2026-12-16','swim',0),
        a('2026-12-19','bike',90),a('2026-12-19','run',20)];
    };
    const Q=await boot({lang:'en',seed:'lifter',clock:'2026-12-22T15:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
    try{
      const p=Q.page; await Q.screen("viewSet('stats.scope','gym');NAV=[];TAB='prog'",'.tile.act'); await p.evaluate(`(${FIX.toString()})()`);
      const show=(r,k,off)=>p.evaluate(([r,k,off])=>{viewSet('act.range',r);viewSet('act.sport',k||'all');ACTOFF=off||0;render()},[r,k,off]);
      const read=()=>p.evaluate(()=>{const c=document.querySelector('.tile.act'),x=s=>{const e=c.querySelector(s);return e&&e.textContent};
        return{n:x('.actbig b'),words:x('.actbig strong'),fig:(c.querySelector('.actfig img')||{getAttribute:()=>null}).getAttribute('src'),
          strip:[...c.querySelectorAll('.actstrip button')].map(b=>b.querySelector('.nm').textContent+' '+b.querySelector('b').textContent+(b.getAttribute('aria-pressed')==='true'?'*':'')).join(', '),
          marked:[...c.querySelectorAll('.actcal .on')].map(d=>+d.getAttribute('data-d').slice(8)).join(' '),
          mixed:[...c.querySelectorAll('.actcal .m')].filter(m=>m.children.length===2).map(m=>+m.closest('[data-d]').getAttribute('data-d').slice(8)).join(' '),
          bars:[...c.querySelectorAll('.actcols .bar')].map(b=>(b.querySelector('b')||{textContent:'.'}).textContent).join(' ')}});
      await t('a month: days trained once each, every sport with its own days, the most frequent one shown',async()=>{
        await show('m'); const r=await read();
        ok(r.n==='6'&&r.words==='days trained','the large number '+JSON.stringify(r));
        ok(/^All 6\*, Gym 3, Run(ning)? 3, /.test(r.strip)&&/Bike|Cycling/.test(r.strip)&&/Swim(ming)? 1/.test(r.strip),r.strip);
        ok(r.fig==='/img/sport-big/gym.webp',r.fig); ok(r.marked==='1 2 5 15 16 19','days '+r.marked); ok(r.mixed==='5','mixed days '+r.mixed);
      });
      await t('a tap on running: its days, its number, its mannequin and nothing else',async()=>{
        await p.evaluate(()=>[...document.querySelectorAll('.actstrip button')].find(b=>/Run/.test(b.textContent)).click());
        await p.waitForTimeout(600); const r=await read();
        ok(r.n==='3'&&r.words==='running days'&&r.marked==='2 5 19'&&r.mixed===''&&r.fig==='/img/sport-big/run.webp',JSON.stringify(r));
      });
      await t('a week is minutes; a time nobody recorded is a dash, never a number',async()=>{
        await show('w',null,-1); let r=await read(); ok(r.bars==='. 45 — . . 110 .','14–20 December: '+r.bars);
        await show('w',null,-3); r=await read(); ok(r.bars==='40 60 30 . . 75 .','30 November – 6 December: '+r.bars);
      });
      await t('three months are thirteen weeks and a year is January to December, last year behind the arrow',async()=>{
        await show('q'); let r=await read(); ok(r.n==='7'&&r.bars.split(' ').length===13&&/ 4 . 3 .$/.test(r.bars),r.n+': '+r.bars);
        await show('y'); r=await read(); ok(r.n==='7'&&r.bars==='. . . . . . . . . . 1 6',r.n+': '+r.bars);
        await p.evaluate(()=>document.querySelector('.actper .nav button').click()); r=await read();
        ok(r.n==='0'&&/2025/.test(await p.evaluate(()=>document.querySelector('.actbig').textContent)),'last year '+JSON.stringify(r));
      });
      /* Ivan's recording, 22 Dec: «Жахливо лагає, стрибає, не влазить в один екран». Each arrow redrew the whole page, and Safari
         scrolled it 52 px back when the switch left the page for the app bar. Safari's step is played here by hand. */
      await t('another month draws the card alone: the page is not redrawn, its place and the card\'s height stay',async()=>{
        await show('m'); await p.evaluate(()=>scrollTo(0,document.querySelector('.tile.act').getBoundingClientRect().top+scrollY-120));
        const r=await p.evaluate(()=>{const c=()=>{const b=document.querySelector('.tile.act').getBoundingClientRect();return[Math.round(b.top),Math.round(b.height)]};
          let n=0;const o=window.render;window.render=()=>{n++;o()};const was=c(),y=scrollY,all=[];
          for(const b of ['.nav button','.nav button','button:nth-child(1)','button:nth-child(3)','button:nth-child(4)','button:nth-child(2)']){document.querySelector('.actper '+b).click();all.push(c())}
          window.render=o;return{n,moved:scrollY-y,y,same:all.every(x=>x+''===was+'')&&all.length===6,all,was}});
        ok(r.y>100&&r.n===0&&r.moved===0&&r.same,JSON.stringify(r));
      });
      await t('a redraw of a tab keeps the page where it is, also when the browser scrolls it as the switch leaves the page',async()=>{
        const r=await p.evaluate(()=>{const o=window.segDock,y=scrollY;window.segDock=()=>{o();scrollBy(0,-52)};render();window.segDock=o;return[y,scrollY]});
        ok(r[0]>100&&r[0]===r[1],r.join(' → '));
      });
      await t('the whole card fits between the bars of an iPhone 13, on Statistics and not on Sport',async()=>{
        await show('m'); const r=await p.evaluate(()=>{const b=q=>document.querySelector(q).getBoundingClientRect();
          return[b('.tile.act').height,b('nav.tabbar').top-b('.appbar').bottom]});
        ok(r[0]<=r[1],'the card '+r[0]+', the room '+r[1]);
        await p.evaluate(()=>{viewSet('stats.scope','all');render()}); ok(await p.evaluate(()=>!!document.querySelector('.tile.act')),'not in Overall');
        await p.evaluate(()=>{TAB='train';render()}); ok(await p.evaluate(()=>!document.querySelector('.tile.act')),'still on Sport');
        await p.evaluate(()=>{viewSet('stats.scope','gym');TAB='prog';render()});
      });
      /* Ivan's screenshot, 22 Dec: «Ще й іконки не однакового розміру», with «Ski & sn…» under one of them */
      await t('every sport\'s name under its picture is whole, in both languages',async()=>{
        await show('m'); const bad=await p.evaluate(()=>{const nm=document.querySelector('.actstrip .nm'),was=nm.textContent,l=ST.settings.lang,out=[];
          for(const g of ['en','uk']){ST.settings.lang=g;for(const k of SPORT_IMG.concat('other')){nm.textContent=actShort(k);if(nm.scrollWidth>nm.clientWidth)out.push(g+' '+nm.textContent)}}
          ST.settings.lang=l;nm.textContent=was;return out});
        ok(!bad.length,'cut: '+bad.join(', '));
      });
      await t('a tap on a month of the year opens that month',async()=>{
        await show('y'); await p.evaluate(()=>document.querySelectorAll('.actcols button')[10].click());
        const r=await read(); ok(r.n==='1'&&r.marked==='30'&&/November/.test(await p.evaluate(()=>document.querySelector('.actbig').textContent)),JSON.stringify(r));
      });
      await t('workouts, workouts a week, sets and the days of the month gone are one tap behind the number',async()=>{
        await show('m'); await p.evaluate(()=>document.querySelector('.actbig').click());
        const txt=await p.evaluate(()=>document.querySelector('#scrim .sheetc').innerText.replace(/\s+/g,' '));
        ok(/Days trained 6/.test(txt)&&/Workouts 3/.test(txt)&&/so far 22/.test(txt)&&/Working sets \d/.test(txt),txt);
        await p.evaluate(()=>closeSheet()); await show('m',null,-1); await p.evaluate(()=>actDetails());
        /* November: one workout in 30 days, 1/(30/7) = 0.23 a week, 0.2 */
        const nov=await p.evaluate(()=>document.querySelector('#scrim .sheetc').innerText.replace(/\s+/g,' '));
        ok(/Workouts a week 0\.2/.test(nov),nov); await p.evaluate(()=>closeSheet());
      });
      await t('the card keeps one height whichever sport is shown, and the strip keeps its place',async()=>{
        await show('m'); await p.addStyleTag({content:'.actstrip{width:200px!important}'});
        const h=[];for(const k of ['all','run','swim'])h.push(await p.evaluate(async k=>{const s=document.getElementById('actstrip');s.scrollLeft=9999;const x=s.scrollLeft;if(!(x>50))return['the strip does not scroll'];setActSport(k);await new Promise(r=>setTimeout(r,600));
          return[document.querySelector('.tile.act').offsetHeight,document.querySelector('.acthero').offsetHeight,document.getElementById('actstrip').scrollLeft-x]},k));
        ok(h.every(x=>x[0]===h[0][0]&&x[1]===208&&x[2]===0),JSON.stringify(h));
      });
      await p.evaluate(()=>{ST.settings.theme='dark';applyTheme()});
      await t('one colour at a time, flat: no gradient, no outline, no shadow anywhere in the block',async()=>{
        for(const k of ['all','run']){await show('m',k);
          const bad=await p.evaluate(()=>[...document.querySelectorAll('.tile.act, .tile.act *')].filter(e=>{const c=getComputedStyle(e);return c.backgroundImage!=='none'||c.boxShadow!=='none'||c.outlineStyle!=='none'||(c.borderTopWidth!=='0px'&&c.borderTopStyle!=='none')}).map(e=>e.className));
          ok(!bad.length,k+': '+bad.slice(0,4));
          const col=await p.evaluate(()=>[...new Set([...document.querySelectorAll('.act .m i.s,.actstrip [aria-pressed="true"] u')].map(e=>getComputedStyle(e).backgroundColor))]);
          ok(col.length===1&&col[0]===(k==='all'?'rgb(169, 139, 255)':'rgb(252, 57, 119)'),k+' colours '+col)}
      });
      await t('every sport has its large picture: transparent WebP, marked as an illustration, one under 80 KB, all under 850 KB',async()=>{
        const fs=require('fs'),D=__dirname+'/../public/img/sport-big/',want=await p.evaluate(()=>SPORT_IMG.map(k=>k+'.webp').sort().join(' '));
        ok(fs.readdirSync(D).sort().join(' ')===want,'the folder is not the 26 sports'); let sum=0;
        for(const f of want.split(' ')){const b=fs.readFileSync(D+f);sum+=b.length;
          ok(b.toString('latin1',8,16)==='WEBPVP8X'&&(b[20]&16),f+' is not transparent');ok(b.includes('trainedAlgorithmicMedia'),f+' is not marked');ok(b.length<80*1024,f+' '+b.length)}
        ok(sum<850*1024,'together '+sum);
        ok(/\/img\/sport-big\//.test(fs.readFileSync(__dirname+'/../public/sw.js','utf8')),'the service worker does not keep them');
      });
      ok(Q.clean(),'page errors: '+Q.errors.join(' | '));
    }finally{await Q.close()}
  }finally{await P.close()}
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
