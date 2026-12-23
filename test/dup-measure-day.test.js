/* OVERHUMAN — on a measuring day Health asked for the same check-in three times down one page

   Ivan, 23 Dec: a duplicate that is logical and handy stays, one that is only visual clutter goes. The red «Time to
   measure» card stays, and so does «New measurements» under the numbers, where one looks at them. The third, a row with
   «Log» inside the Reminders settings, went with the box around it: Reminders hold settings
   only that day, and say when the next check-in is on any other.

   One tape written on Sunday 22 November, the rhythm every week on Mondays: seven days on, less three, is 26 November,
   so the next is Monday 30 November; on 7 December it is due, on Wednesday 25 November it is not. Boots through test/probe.js. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const SET="ST.profile.ms=[{date:'2026-11-22',waist:84,chest:104}];ST.settings.msEvery=1;ST.settings.msDay=0;ST.settings.msRemind=true;";

async function day(clock,f){
  const P=await boot({lang:'en',seed:'lifter',clock,page:{viewport:{width:390,height:844}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  /* every button on Health that starts a new check-in, by the block it stands in */
  const ways=js=>P.page.evaluate(js=>{if(SHEET)closeSheet();eval(js);TAB='health';NAV=[];render();
    const rem=document.querySelector('#hremind');
    return{due:msIsDue(),card:!!document.querySelector('.bdue'),
      at:[...document.querySelectorAll('#view [onclick="msSheet()"]')].map(b=>b.closest('.bdue')?'red card':b.closest('.setcard')?'reminders':'tape'),
      box:!!document.querySelector('.msnext'),set:!!document.querySelector('.setcard .wdpick')&&!!document.querySelector('.setcard .remhour')&&!!document.querySelector('.setcard [onclick*="msSetOn"]')}},js);
  await f(ways,P);is(P.errors,[],'page errors');await P.close();
}
(async()=>{
  await t('the measuring day: the red card and the button under the numbers, no third one in Reminders, which keep their day, rhythm, hour and switch',()=>day('2026-12-07T14:00:00+01:00',async(ways,P)=>{
    is(await ways(SET),{due:true,card:true,at:['red card','tape'],box:false,set:true});
    is(await P.page.evaluate(()=>{return [!!document.querySelector('#hdaystrip [data-k="checkin"]'),TSC.health.filter(x=>x.k==='measure').length]}),[true,1],'the check-in tile and the shortcut under the Health tab');
  }));
  await t('the hour stands in line with the day and the rhythm above it',()=>day('2026-12-07T14:00:00+01:00',async(ways,P)=>{
    await ways(SET);
    const x=await P.page.evaluate(()=>{const left=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect().left};
      return [left(document.querySelector('.setcard .setrow2 span')),left(document.querySelector('.setcard .remhour .k-lab')||document.querySelector('.setcard .remhour').firstElementChild)]});
    if(Math.abs(x[0]-x[1])>1)throw new Error('День at '+x[0]+', Година at '+x[1]);
  }));
  await t('any other day: New measurements stands under the tape, and Reminders say when the next is',()=>day('2026-11-25T14:00:00+01:00',async(ways,P)=>{
    is(await ways(SET),{due:false,card:false,at:['tape'],box:true,set:true});
    is(await P.page.evaluate(()=>document.querySelector('.msnhead b').textContent),'Monday 30 November');
  }));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
