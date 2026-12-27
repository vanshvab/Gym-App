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
   its Open button opens that workout. Then the two cards of 22 Dec (Ivan: «Ти повинен повернути той блок, який був до
   цього»; the mannequins «як місячна зводка чи річна зводка»): what each period counts on Sport, and in Statistics what the
   month and the year show and what a tap on a sport does, on days written out by hand.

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
    await P.screen("NAV=[];TAB='train'",'.tile.acb');
    const run=(o,m)=>P.page.evaluate(`(${STREAK.toString()})(${JSON.stringify(o)},${JSON.stringify(m||[])})`);
    await t('this week empty, last two trained: streak 2',async()=>{const v=await run([1,2]);ok(v===2,'got '+v)});
    await t('trained this week, none last week: streak 1',async()=>{const v=await run([0]);ok(v===1,'got '+v)});
    await t('nothing last week breaks the run: streak 0',async()=>{const v=await run([2]);ok(v===0,'got '+v)});
    await t('another activity counts like a workout: streak 2',async()=>{const v=await run([1],[2]);ok(v===2,'got '+v)});
    const pg=P.page;
    await t('a tap on a day with a workout names it and opens it',async()=>{
      const d=await pg.evaluate(()=>ST.sessions[0].date); await pg.evaluate(()=>{viewSet('act.range','m')});
      await pg.evaluate(d=>{ACBOFF=(+d.slice(0,4)-+today().slice(0,4))*12+(+d.slice(5,7)-+today().slice(5,7));render()},d);
      await pg.waitForTimeout(400);
      await pg.evaluate(d=>document.querySelector('.acb [data-d="'+d+'"]').scrollIntoView({block:'center'}),d);
      const box=await pg.evaluate(d=>{const r=document.querySelector('.acb [data-d="'+d+'"]').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2,r.width,r.height]},d);
      ok(box[2]>=40&&box[3]>=44,'the day is '+box[2]+' x '+box[3]);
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
      const p=Q.page; await Q.screen("NAV=[];TAB='train'",'.tile.acb'); await p.evaluate(`(${FIX.toString()})()`);
      const blk=(r,off)=>p.evaluate(([r,off])=>{viewSet('act.range',r);ACBOFF=off||0;render();const c=document.querySelector('.tile.acb');
        return{top:[...c.querySelectorAll('.acbstats>div')].map(d=>d.querySelector('b').textContent+' '+d.querySelector('span').textContent.trim()).join(', '),
          on:[...c.querySelectorAll('.actcal .on')].map(d=>+d.getAttribute('data-d').slice(8)).join(' '),
          gym:[...c.querySelectorAll('.actcal .m i.s')].map(d=>+d.closest('[data-d]').getAttribute('data-d').slice(8)).join(' '),
          mixed:[...c.querySelectorAll('.actcal .m')].filter(m=>m.children.length===2).map(m=>+m.closest('[data-d]').getAttribute('data-d').slice(8)).join(' '),
          cells:c.querySelectorAll('.acbheat .cols i').length,months:[...c.querySelectorAll('.acbweek.year em')].map(e=>e.textContent||'.').join(' ')}},[r,off]);
      /* the streak: weeks of 21 Dec (nothing yet), 14, 7 (only the fragment), so 1 */
      await t('Sport, a month: workouts, active days, days gone and the streak, with every date marked by what it was',async()=>{
        const r=await blk('m');
        ok(/^3 workouts, 6 active days, 22 days of the month so far, 1 week streak/.test(r.top),r.top);
        ok(r.on==='1 2 5 15 16 19'&&r.gym==='1 5 15'&&r.mixed==='5',JSON.stringify(r));
        const n=await blk('m',-1); ok(/^1 workout, 1 active day, 0\.2 workouts a week/.test(n.top)&&n.on==='30','November '+JSON.stringify(n));
      });
      await t('Sport, three months are 13 weeks of days, a year its months',async()=>{
        const q=await blk('q'); ok(q.cells===91&&/^4 workouts, 7 active days/.test(q.top),JSON.stringify(q));
        const y=await blk('y'); ok(y.months==='. . . . . . . . . . 1 3',JSON.stringify(y));
      });
      /* Ivan, 24 Dec: the calendar is an open block on every sport; in Gym it is one block with the Activity card, not two under
         each other. The week of 14 Dec by hand: the gym on the 15th only; the 15th, 16th and 19th active. */
      await t('Sport, one calendar: the week with what is planned, its figures follow the week walked to, and no second one under it',async()=>{
        await blk('w'); const see=()=>p.evaluate(()=>{const q=s=>document.querySelectorAll('#view '+s).length,c=document.querySelector('.calb');
          return{cal:q('.calb'),acb:q('.acb'),days:q('.calb-c'),grid:q('.actcal'),first:(document.querySelector('.calb-c')||{getAttribute:()=>''}).getAttribute('data-d'),
            in:!!c.querySelector('.acb'),row:[...document.querySelectorAll('#trainmanage .k-label')].filter(e=>/^Calendar$/.test(e.textContent)).length,
            top:[...c.querySelectorAll('.acbstats>div')].map(d=>d.querySelector('b').textContent+' '+d.querySelector('span').textContent.trim()).join(', ')}});
        let r=await see(); ok(r.cal===1&&r.acb===1&&r.in&&r.days===7&&r.grid===0&&r.row===0&&r.first==='2026-12-21'&&/^0 workouts, 0 active days, 0 sets, 1 week streak/.test(r.top),JSON.stringify(r));
        const sets=await p.evaluate(()=>ST.sessions.find(s=>s.date==='2026-12-15').entries.reduce((n,e)=>n+e.sets.filter(x=>x.done&&!x.warm).length,0));
        await p.evaluate(()=>document.querySelector('.calb .cal-nav button').click()); r=await see();
        ok(sets>0&&r.first==='2026-12-14'&&r.top.indexOf('1 workout, 3 active days, '+sets+' sets, ')===0,sets+' '+JSON.stringify(r));
        await blk('m'); r=await see(); ok(r.cal===1&&r.days===0&&r.grid===1,JSON.stringify(r));
      });
      await t('Sport, a month: a day ahead with a workout planned has a hollow mark and says so, a day done keeps the full one',async()=>{
        const r=await p.evaluate(()=>{viewSet('act.range','m');ACBOFF=0;render();
          const want=calItems('2026-12-22','2026-12-31','gym').filter(i=>i.plan&&!i.fact&&i.st!=='skipped').map(i=>i.date), L=[...document.querySelectorAll('.actcal .pl')].map(e=>e.closest('[data-d]'));
          return{want:want.join(' '),got:L.map(e=>e.getAttribute('data-d')).join(' '),say:L.every(e=>/Planned/.test(e.getAttribute('aria-label'))),bg:L.length&&getComputedStyle(L[0].querySelector('.pl')).backgroundColor,leg:!!document.querySelector('.acblegend .plk')}});
        ok(r.want&&r.want===r.got&&r.say&&r.leg&&r.bg==='rgba(0, 0, 0, 0)',JSON.stringify(r));
        const prev=await p.evaluate(()=>{ACBOFF=-1;render();return document.querySelectorAll('.actcal .pl,.acblegend .plk').length}); ok(prev===0,'a past month has planned marks');
      });
      /* Ivan's recording, 22 Dec: «Жахливо лагає, стрибає, не влазить в один екран». Each arrow redrew the whole page, and Safari
         scrolled it 52 px back when the switch left the page for the app bar. Safari's step is played here by hand. */
      const still=(sel,buttons)=>p.evaluate(([sel,buttons])=>{scrollTo(0,document.querySelector(sel).getBoundingClientRect().top+scrollY-120);
        const c=()=>Math.round(document.querySelector(sel).getBoundingClientRect().top);let n=0;const o=window.render;window.render=()=>{n++;o()};
        const was=c(),y=scrollY,all=[];for(const b of buttons){document.querySelector(sel+' '+b).click();all.push(c())}
        window.render=o;return{n,moved:scrollY-y,y,same:all.every(x=>x===was)&&all.length===buttons.length,all,was}},[sel,buttons]);
      await t('Sport: another month draws the card alone, the page and its place stay, and the month fits between the bars',async()=>{
        await blk('m'); const r=await still('.tile.acb',['.acbnav button','.acbnav button','.acbnav button:last-child']);
        ok(r.y>100&&r.n===0&&r.moved===0&&r.same,JSON.stringify(r));
        const h=await p.evaluate(()=>{const b=q=>document.querySelector(q).getBoundingClientRect();return[b('.tile.acb').height,b('nav.tabbar').top-b('.appbar').bottom]});
        ok(h[0]<=h[1],'the card '+h[0]+', the room '+h[1]);
      });

      await Q.screen("viewSet('stats.scope','all');NAV=[];TAB='prog'",'.tile.act');
      const show=(r,k,off)=>p.evaluate(([r,k,off])=>{viewSet('act.sum',r);viewSet('act.sport',k||'all');ACTOFF=off||0;render()},[r,k,off]);
      const read=()=>p.evaluate(()=>{const c=document.querySelector('.tile.act'),x=s=>{const e=c.querySelector(s);return e&&e.textContent};
        return{n:x('.actbig b'),words:x('.actbig span'),time:x('.acttime'),title:x('.actnav b'),fig:(c.querySelector('.actfig img')||{getAttribute:()=>null}).getAttribute('src'),
          rows:[...c.querySelectorAll('.acsrow')].map(b=>b.querySelector('.nm b').textContent+' '+b.querySelector('b.num').textContent+' '+b.querySelector('small').textContent+' '+b.querySelector('.ln').style.getPropertyValue('--w')+(b.getAttribute('aria-pressed')==='true'?'*':'')).join(', ')}});
      /* December's minutes: gym 60+50+45=155, run 30+25+20=75, bike 90, swim none: 320 = 5 h 20 min */
      await t('Statistics, a month: days trained once each, their time, every sport with its days as a line, the most frequent shown',async()=>{
        await show('m'); const r=await read();
        ok(r.n==='6'&&r.words==='days trained'&&r.time==='5 h 20 min'&&r.title==='December 2026',JSON.stringify(r));
        ok(/^Gym 3 2 h 35 min 100\.0%, Run(ning)? 3 1 h 15 min 100\.0%, (Bike|Cycling) 1 1 h 30 min 33\.3%, Swim(ming)? 1 time not recorded 33\.3%$/.test(r.rows),r.rows);
        ok(r.fig==='/img/sport-big/gym.webp',r.fig);
      });
      await t('This week finds Monday once for all sessions',async()=>{
        const reads=await p.evaluate(()=>{
          const original=window.weekStart;let count=0;
          window.weekStart=d=>{count++;return original(d)};
          try{actWeekCard();return count}finally{window.weekStart=original}
        });
        ok(reads===1,'week starts: '+reads);
      });
      await t('Statistics reads each day once for the total and all sport rows',async()=>{
        const reads=await p.evaluate(()=>{
          const original=window.actDays;let count=0;
          window.actDays=()=>{const D=original();D.by=new Proxy(D.by,{get(by,k){count++;return by[k]}});return D};
          try{activityCard();return count}finally{window.actDays=original}
        });
        ok(reads===31,'December day reads: '+reads);
      });
      await t('a tap on running: its days, its time, its mannequin; a second tap shows all of them again',async()=>{
        const tap=async()=>{await p.evaluate(()=>[...document.querySelectorAll('.acsrow')].find(b=>/Run/.test(b.textContent)).click());await p.waitForTimeout(600);return read()};
        let r=await tap(); ok(r.n==='3'&&r.words==='running days'&&r.time==='1 h 15 min'&&r.fig==='/img/sport-big/run.webp'&&/Run\w* 3 [^,]*\*/.test(r.rows),JSON.stringify(r));
        r=await tap(); ok(r.n==='6'&&!/\*/.test(r.rows),JSON.stringify(r));
      });
      await t('a year is January to December, last year behind the arrow',async()=>{
        await show('y'); let r=await read(); ok(r.n==='7'&&r.title==='2026'&&/^Gym 4 /.test(r.rows),JSON.stringify(r));
        await p.evaluate(()=>document.querySelector('.actnav button').click()); r=await read(); ok(r.n==='0'&&r.title==='2025'&&r.rows==='',JSON.stringify(r));
      });
      /* Ivan, 22 Dec: «якщо статистики мало… дуже великий зазор з'являється» */
      await t('little history is a short card, never an empty chart: a month with one sport is one line under the figure',async()=>{
        const h=async()=>p.evaluate(()=>{const c=document.querySelector('.tile.act').getBoundingClientRect(),k=[...document.querySelectorAll('.tile.act>*')].map(e=>e.getBoundingClientRect());
          let gap=0;for(let i=1;i<k.length;i++)gap=Math.max(gap,k[i].top-k[i-1].bottom);return{h:c.height,gap:gap,foot:c.bottom-k[k.length-1].bottom}});
        await show('m'); const a=await h(); await show('m',null,-1); const b=await h();
        ok(a.h-b.h>150&&b.gap<=16&&b.foot<=24&&a.gap<=16,JSON.stringify([a,b]));
      });
      await t('Statistics: another month draws the card alone and the page keeps its place',async()=>{
        await show('m'); const r=await still('.tile.act',['.actnav button','.actnav button:last-child','.k-seg button:last-of-type','.k-seg button']);
        ok(r.n===0&&r.moved===0&&r.same,JSON.stringify(r));
      });
      await t('a redraw of a tab keeps the page where it is, also when the browser scrolls it as the switch leaves the page',async()=>{
        const r=await p.evaluate(()=>{scrollTo(0,300);const o=window.segDock,y=scrollY;window.segDock=()=>{o();scrollBy(0,-52)};render();window.segDock=o;return[y,scrollY]});
        ok(r[0]>100&&r[0]===r[1],r.join(' → '));
      });
      await t('the summary of every sport is in Statistics · Overall alone: not in Gym, not on Sport',async()=>{
        await p.evaluate(()=>{viewSet('stats.scope','all');render()}); ok(await p.evaluate(()=>!!document.querySelector('.tile.act')),'not in Overall');
        await p.evaluate(()=>{viewSet('stats.scope','gym');render()}); ok(await p.evaluate(()=>!document.querySelector('.tile.act')&&!!document.querySelector('.pgstrip')),'still in Gym');
        await p.evaluate(()=>{TAB='train';render()}); ok(await p.evaluate(()=>!document.querySelector('.tile.act')&&!!document.querySelector('.tile.acb')),'still on Sport');
        await p.evaluate(()=>{viewSet('stats.scope','all');TAB='prog';render()});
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
      await p.evaluate(()=>{ST.settings.theme='dark';applyTheme()});
      await t('one colour at a time: the line of the sport shown has its hue, the others are grey',async()=>{
        for(const k of ['all','run']){await show('m',k);
          const col=await p.evaluate(()=>[...document.querySelectorAll('.acsrow .ln')].map(e=>getComputedStyle(e,'::after').backgroundColor));
          const hue=k==='all'?'rgb(169, 139, 255)':'rgb(252, 57, 119)', at=k==='all'?0:1;
          ok(col[at]===hue&&new Set(col.filter((c,i)=>i!==at)).size===1&&col.filter(c=>c===hue).length===1,k+' colours '+col)}
      });
      await t('the streak agrees with its number: 1 тиждень, 4 тижні, 5 тижнів серії (it read «4 тижнів»)',async()=>{
        const r=await p.evaluate(()=>{const was=ST.settings.lang;ST.settings.lang='uk';const x=[1,4,5].map(n=>t('train.acbStreak',{n}));ST.settings.lang=was;return x});
        ok(r.join('|')==='1 тиждень серії|4 тижні серії|5 тижнів серії',r.join('|'));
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
