/* Every section of Sport has the open calendar (Ivan, 25 Dec: «Чому не у всіх розділах спорт є календар?»; 24 Dec: «всюди в
   спорті, щоб він не був схованим»): the five built-in ones, an added sport and Meditation. An added sport's week holds that
   sport alone, a workout planned from its page belongs to it, and another sport's workout never answers the plan. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(n,c,d)=>{if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(d!==undefined?': '+JSON.stringify(d):''))}};
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-09T12:00:00+01:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}}), pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  /* Wednesday 9 December. Padel on Monday, yoga on Tuesday, meditation today. */
  await ev(()=>{window.gateOn=()=>false;['padel','yoga','meditate','other'].forEach(k=>{if(!smoAdded(k))smoAdd(k)});
    ST.activities=[{id:'pad',type:'other',gtype:'padel',date:'2026-12-07',dur:60,source:'manual'},{id:'yog',type:'other',gtype:'yoga',date:'2026-12-08',dur:40,source:'manual'},{id:'hik',type:'hike',date:'2026-12-06',dur:90,source:'manual'}];
    ST.mind=[{id:'mi',date:'2026-12-09',dur:10,src:'manual'}];ST.cal={};save()});
  const go=sc=>ev(sc=>{NAV=[];TAB='train';viewSet('sport.scope',sc);render();
    return{n:document.querySelectorAll('.calb').length,days:[...document.querySelectorAll('.calb-c')].filter(e=>!e.classList.contains('none')).map(e=>e.dataset.d)}},sc);
  for(const sc of['gym','bike','run','swim','other','padel','yoga','meditate']){const r=await go(sc);ok('«'+sc+'» shows one open week',r.n===1,r)}
  ok('padel holds its own workout alone',(await go('padel')).days.join()==='2026-12-07',await go('padel'));
  ok('yoga holds its own workout alone',(await go('yoga')).days.join()==='2026-12-08');
  ok('meditation holds its session',(await go('meditate')).days.join()==='2026-12-09');
  ok('a padel and a yoga session are not in Other while they have their own sections',(await go('other')).days.length===0);
  await go('padel');await pg.click('.calb-c[data-d="2026-12-11"]');await pg.waitForTimeout(400);
  const add=await ev(()=>({s:NAV[NAV.length-1].screen,strip:!!document.querySelector('#view .k-segrow [aria-label]')&&!!document.getElementById('caladdsp'),own:/calEdit/.test(document.getElementById('view').innerHTML)}));
  ok('an empty day ahead plans padel: no choice of another sport, no running builder',add.s==='calAdd'&&!add.strip&&!add.own,add);
  await ev(()=>{calPutFree()});await pg.waitForTimeout(300);
  const x=await ev(()=>{const e=calList().find(y=>y.date==='2026-12-11');return e&&{sport:e.sport,sub:e.sub,name:calName(e)}});
  ok('the plan is padel, by name too',!!x&&x.sport==='other'&&x.sub==='padel'&&/^Падел/.test(x.name),x);
  ok('and stands in padel\'s week',(await go('padel')).days.join()==='2026-12-07,2026-12-11');
  ok('not in yoga\'s',(await go('yoga')).days.join()==='2026-12-08');
  const st=await ev(()=>{calWrite([calEntry({date:'2026-12-08',sport:'other',sub:'padel',kind:'easy',dur:40})]);const a=calStatus(calList().find(y=>y.date==='2026-12-08'));
    calWrite([calEntry({date:'2026-12-07',sport:'other',sub:'padel',kind:'easy',dur:60})]);return[a,calStatus(calList().find(y=>y.date==='2026-12-07'))]});
  ok('yoga does not answer a padel plan, padel does',st[0]==='missed'&&st[1]==='done',st);
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
