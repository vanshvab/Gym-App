/* OVERHUMAN — Strategy's goal card when there is no recent weigh-in.

   What Ivan's real data showed (7 Dec, audit of the nutrition zone): with no
   weigh-in in the last 30 days the card read "— кг зараз" next to
   "±0 кг на тиждень", while the rate beside it said "+0,18% ваги на тиждень".
   ±0 was a number nobody measured: the share is known, its kilograms are not.
   Now:
     - gaining or losing, no weigh-in in 30 days → "—" for kilograms a week,
       a line saying why, and "Log weight" that opens the body screen;
     - at maintenance the target really is ±0 → "±0", no note;
     - with weigh-ins the kilograms are the rate times the weight on the card.
       Expected value worked out from the two figures the card itself shows:
       kg/week = weight × percent / 100, rounded to 2 decimals.

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
const fs=require('fs'),path=require('path');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const num=s=>+String(s).replace(/\s/g,'').replace('−','-').replace(',','.').replace('%','');

const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8'));
const WEIGHS="ST.profile.bw=[];"+JSON.stringify(FIX.weighins)+".forEach(function(w){addBW(w.kg,addDays(today(),-w.daysAgo))});";

async function card(lang,state){
  const p=await boot({lang,seed:'lifter',state:state});
  if(!p)return null;
  await p.screen("closeSheet();NAV=[{screen:'strategy',params:{}}]",'.g3');
  const o=await p.page.evaluate(()=>{
    const c=document.querySelector('.g3').closest('.card'), b=[...c.querySelectorAll('.g3 b')].map(e=>e.textContent.trim());
    const n=c.querySelector('.stratnow');
    return{now:b[0],kg:b[1],pct:b[2],note:n?n.querySelector('p').textContent:null,btn:!!(n&&n.querySelector('button'))}});
  if(o.btn){await p.page.click('.stratnow button');o.went=await p.value('NAV[NAV.length-1].screen')}
  o.clean=p.clean();o.errors=p.errors;
  await p.close();
  return o;
}

(async function(){
  const uk=await card('uk',"ST.profile.bw=[];ST.profile.goal='bulk';foodState().phase=null;");
  if(!uk){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const en=await card('en',"ST.profile.bw=[];ST.profile.goal='bulk';foodState().phase=null;");
  const maint=await card('uk',"ST.profile.bw=[];ST.profile.goal='maintain';foodState().phase=null;");
  const withW=await card('uk',WEIGHS+"ST.profile.goal='bulk';foodState().phase=null;");

  [['uk',uk],['en',en]].forEach(function([l,r]){
    t(l+': gaining with no weigh-in in 30 days — kilograms a week are "—", not ±0',function(){
      is(r.now,'—');is(r.kg,'—');ok(num(r.pct)>0,'the rate is still shown: '+r.pct);
    });
    t(l+': the card says why and offers to log the weight, which opens the body screen',function(){
      ok(r.note&&(l==='uk'?/30 днів/.test(r.note):/30 days/.test(r.note)),r.note);
      is(r.went,'body');
    });
  });
  t('maintenance with no weigh-in: the target really is ±0, and no note',function(){is(maint.kg,'±0');is(maint.note,null)});
  t('with weigh-ins: kilograms a week = weight × rate on the same card, no note',function(){
    ok(num(withW.now)>0,'weight '+withW.now);
    is(num(withW.kg),Math.round(num(withW.now)*num(withW.pct)/100*100)/100,'kg '+withW.kg+' from '+withW.now+' × '+withW.pct);
    is(withW.note,null);
  });
  [uk,en,maint,withW].forEach(function(r,i){t('no page errors ('+i+')',function(){ok(r.clean,r.errors.join(' | '))})});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
