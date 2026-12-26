/* OVERHUMAN — sharing the sports of a week, a month or a year as a picture

   Ivan, 24 Dec, of the Activity card: «туди треба кнопку поділитися поставити… людина може обрати, чим саме поділитися:
   місяцем, тижнем чи роком… чи висвітлюється зверху людина на велосипеді, на лижах, біжить або в залі… але щоб вся
   статистика зберігалася».

   The clock is Tuesday 22 December 2026. The days, written by hand:
     Nov 30 gym 40     Dec 1 gym 60     Dec 2 run 30     Dec 5 gym 50 + run 25     Dec 15 gym 45     Dec 16 swim, no time
     Dec 19 bike 90 + run 20
   Counted by hand:
     December     6 days; gym 3 (155 min), run 3 (75), bike 1 (90), swim 1 (no time); 320 minutes = 5 h 20 min
     14–20 Dec    3 days (15, 16, 19); 45 + 90 + 20 = 155 minutes = 2 h 35 min; gym, run, bike, swim 1 each
     2026         7 days; gym 4
     21–27 Dec    nothing yet

     node test/share-sports.test.js                                                                                   */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const FIX=()=>{
  const b=ST.sessions[0], s=(d,m)=>Object.assign(JSON.parse(JSON.stringify(b)),{id:'s'+d,date:d,durationMin:m});
  ST.sessions=[s('2026-12-15',45),s('2026-12-05',50),s('2026-12-01',60),s('2026-11-30',40)];
  const a=(d,type,dur)=>({id:type+d,type:type,date:d,dur:dur});
  ST.activities=[a('2026-12-02','run',30),a('2026-12-05','run',25),a('2026-12-16','swim',0),a('2026-12-19','bike',90),a('2026-12-19','run',20)];
  save();viewSet('stats.scope','all');viewSet('act.sum','m');viewSet('act.sport','all');NAV=[];TAB='prog';render();
};
/* what the picture says: number, minutes as hours and minutes, and each sport's days */
const SAY=()=>{const s=shspSpec(shspData());return{num:s.num,time:(s.time.match(/\d+/g)||[]).join(':'),rows:s.rows.map(r=>r.k+' '+r.n)}};

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-22T15:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  try{
    await ev(FIX);
    await t('the button on the card opens the screen on the card\'s own month',async()=>{
      await pg.locator('.act .acttop > button').click();await pg.waitForSelector('.spsh-figs');
      is(await ev(()=>[NAV[NAV.length-1].screen,shspRange()]),['shareSports','m']);
    });
    await t('December: 6 days, 5 h 20 min, every sport with its days',async()=>
      is(await ev(SAY),{num:'6',time:'5:20',rows:['gym 3','run 3','bike 1','swim 1']}));
    await t('another figure changes the figure alone, never the numbers',async()=>{
      const was=await ev(SAY);
      await pg.locator('.spsh-fig[onclick*="bike"]').click();
      is(await ev(()=>shspData().lead),'bike');is(await ev(SAY),was,'the numbers moved');
      is(await ev(()=>[...document.querySelectorAll('.spsh-fig')].filter(b=>b.getAttribute('aria-pressed')==='true').length),1,'figures marked');
    });
    await t('a week with nothing says so and offers no button; the week before has 3 days, 2 h 35 min',async()=>{
      await pg.locator('#view .k-seg button').nth(0).click();
      is(await ev(()=>[!!document.querySelector('.spsh-none'),!!document.querySelector('.cps-go')]),[true,false]);
      await pg.locator('.spsh-nav button').nth(0).click();
      is(await ev(SAY),{num:'3',time:'2:35',rows:['bike 1','gym 1','run 1','swim 1']});
    });
    await t('the year: 7 days, the gym on 4 of them; there is no step into the future',async()=>{
      await pg.locator('#view .k-seg button').nth(2).click();
      const s=await ev(SAY);is([s.num,s.rows[0]],['7','gym 4']);
      ok(await ev(()=>document.querySelectorAll('.spsh-nav button')[1].disabled),'the next year can be opened');
    });
    await t('Other activity is the last row however many days it has, and never the figure while a named sport is there; the card and the year say the same',async()=>{
      /* five yoga-like days nobody names against three of the gym in December: more than any sport of the month */
      const r=await ev(()=>{const was=ST.activities;ST.activities=was.concat([6,7,8,9,10].map(d=>({id:'o'+d,type:'other',date:'2026-12-'+String(d).padStart(2,'0'),dur:200})));save();viewSet('share.sp.fig','');viewSet('share.sp.r','m');
        const D=actDays(),N=actCount(actWindow('m',0),D),o={n:N.n.other,ks:N.ks,lead:actLead(N,'all'),fig:shspData().lead,year:recapYSport({from:'2026-01-01',to:'2026-12-31'}).rows.map(x=>x.k),days:Object.keys(recapYDayKinds({days:{on:{a:{gym:0,kinds:{other:1}},b:{gym:0,kinds:{other:1,run:1}}}}}))};
        ST.activities=was;save();viewSet('share.sp.r','y');render();return o});
      is([r.n,r.ks[r.ks.length-1],r.ks[0],r.lead,r.fig],[5,'other','gym','gym','gym']);is(r.year[r.year.length-1],'other','the year');is(r.days,['run','other'],'the year\'s days');
    });
    await t('the picture is drawn, and Send hands over a PNG',async()=>{
      await pg.waitForFunction(()=>{const i=document.getElementById('rcimg');return i&&i.src&&i.naturalWidth>0},null,{timeout:20000});
      await ev(()=>{window.__f=null;Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});
        Object.defineProperty(navigator,'share',{value:async d=>{window.__f=d.files.map(f=>[f.type,f.size>20000])},configurable:true})});
      await pg.locator('.cps-go').click();await pg.waitForFunction(()=>window.__f,null,{timeout:20000});
      is(await ev(()=>window.__f),[['image/png',true]]);
    });
    /* from one sport to thirteen, both languages, every size: no text past the edge, none cut, none over another */
    for(const lang of['en','uk'])await t('nothing is cut on any size, one sport to all of them ('+lang+')',async()=>{
      const bad=await ev(async lang=>{
        ST.settings.lang=lang;if(typeof setLang==='function')setLang(lang);
        const all=['gym','run','bike','swim','snow','hike','walk','row','yoga','climb','box','ball','other'], out=[];
        for(const n of[1,3,7,13])for(const f of['story','post','square'])for(const num of['1','365']){
          const X=shspData(), s=shspSpec(X);
          s.fmt=f;s.num=num;s.rows=all.slice(0,n).map((k,i)=>({k,name:actName(k)||k,time:trdHM(6480-i*400),n:String(300-i*20),w:1-i*.07}));
          await shspLoad(s);const c=shareCanvas(s);
          if(c.shareOverflow.length||c.shareCut.length)out.push([f,n,num,c.shareOverflow,c.shareCut]);
        }
        return out},lang);
      is(bad,[]);
    });
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
