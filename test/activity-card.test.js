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
   its Open button opens that workout. Month names (Ivan saw "Sept Oct"
   crowded at the left) stand over each month's first Monday, 4+ columns apart.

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
    await P.screen("NAV=[];TAB='train'",'#view');
    const run=(o,m)=>P.page.evaluate(`(${STREAK.toString()})(${JSON.stringify(o)},${JSON.stringify(m||[])})`);
    await t('this week empty, last two trained: streak 2',async()=>{const v=await run([1,2]);ok(v===2,'got '+v)});
    await t('trained this week, none last week: streak 1',async()=>{const v=await run([0]);ok(v===1,'got '+v)});
    await t('nothing last week breaks the run: streak 0',async()=>{const v=await run([2]);ok(v===0,'got '+v)});
    await t('another activity counts like a workout: streak 2',async()=>{const v=await run([1],[2]);ok(v===2,'got '+v)});
    await t('a tap on a day with a workout names it and opens it',async()=>{
      const pg=P.page;
      const d=await pg.evaluate(()=>{ST.settings.actRange='q';save();render();return ST.sessions[0].date});
      await pg.waitForTimeout(500);
      await pg.evaluate(()=>document.querySelector('.tile.act').scrollIntoView({block:'start'}));
      const box=await pg.evaluate(d=>{const r=document.querySelector('.actheat i[data-d="'+d+'"]').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]},d);
      await pg.mouse.click(box[0],box[1]);await pg.waitForTimeout(400);
      const txt=await pg.evaluate(()=>{const i=document.getElementById('island');return i?i.innerText:''});
      ok(/\d/.test(txt)&&/set/.test(txt),'no hint: '+JSON.stringify(txt));
      await pg.click('#island .iact');await pg.waitForTimeout(400);
      ok(await pg.evaluate(()=>!!document.querySelector('.hsheet')),'the workout did not open');
    });
    await t('month names stand over the first Monday of each month and never crowd',async()=>{
      const r=await P.page.evaluate(()=>{ST.settings.actRange='q';save();render();
        const labs=[...document.querySelectorAll('.actheat .mos span')], cols=[...document.querySelectorAll('.actheat .cols>div')];
        return labs.map((l,i)=>l.textContent?{i,d:cols[i].querySelector('i').getAttribute('data-d')}:null).filter(Boolean)});
      ok(r.length>=2,'fewer than two month names: '+JSON.stringify(r));
      r.forEach(x=>ok(+x.d.slice(8)<=7&&new Date(x.d+'T12:00:00').getDay()===1,'a name over '+x.d+', not a first Monday'));
      for(let k=1;k<r.length;k++)ok(r[k].i-r[k-1].i>=4,'two names '+(r[k].i-r[k-1].i)+' columns apart');
    });
  }finally{await P.close()}
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
