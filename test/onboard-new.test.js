/* OVERHUMAN — the new first run (T37 concept) keeps every answer and its place

   Driven through the running app with real taps and a real reload (probe.js):
   a person who answers the first four questions and closes the app opens it on
   the fourth, with the four answers where onboarding.md § 8 puts them. The
   expected values are the taps made here, not what the screen returns.
   And with the flag off — the default — the first run is still the old one.

     node test/onboard-new.test.js                                          */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async()=>{
  const p=await boot({lang:'en',onboarded:false,state:"ST.settings.obNew=true;ST.onboard={done:false,auth:false,imp:false};",
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=p.page, tap=async sel=>{await pg.tap(sel);await pg.waitForTimeout(120)};
  /* the rows of a screen, by their handler — a selector, never a word */
  const row=fn=>'[onclick="'+fn+'"]';

  t('the flag on: the new first run opens on its welcome',()=>{});
  is(await pg.$('.obn-welcome')!==null,true,'welcome drawn:');
  /* One primary button, one place, one size on every step (Ivan, 12 Dec: a button that changed shape and size between
     steps read as a glitch). Its rectangle is measured on each step, every step a fresh draw; all must be equal to the
     welcome's, to the pixel. And the step that arrives is never blank: its first frame is already 40 % visible. */
  const steady=await pg.evaluate(()=>{
    const rect=()=>{const r=document.querySelector('.obn .k-bar .obn-cta').getBoundingClientRect();return[r.left,r.top,r.width,r.height].map(Math.round).join(',')};
    const P=ST.profile, keep=JSON.stringify(P), keepO=JSON.stringify(ST.onboard), out={};
    P.sports=['strength','run'];P.aim='muscle';P.level={strength:'mid',endur:'mid'};P.gym={place:'big',have:STATION_PRESET.big.slice()};
    ['welcome','sports','goal','level','place','week','body','plan'].forEach(id=>{ST.onboard.at=id;render();out[id]=rect()});
    ST.onboard.at='welcome';render();obnGo('sports',1);
    const an=document.querySelector('.obn .k-body').getAnimations()[0]; let first=null;
    if(an){an.pause();an.currentTime=0;first=+getComputedStyle(document.querySelector('.obn .k-body')).opacity;an.finish()}
    Object.assign(ST,{profile:JSON.parse(keep),onboard:JSON.parse(keepO)});save();render();
    return{rects:out,first:first};
  });
  t('the main button stays the same size in the same place on every step',()=>{
    const r=steady.rects, w=r.welcome;Object.keys(r).forEach(k=>is(r[k],w,k+' [x,y,w,h]:'));
    if(+w.split(',')[2]<300)throw new Error('not full width: '+w);
  });
  t('the arriving step is never blank: first frame at least 40 % visible',()=>{
    if(steady.first==null)throw new Error('no transition played');
    if(steady.first<.39)throw new Error('first frame opacity '+steady.first);
  });
  await pg.emulateMedia({reducedMotion:'reduce'});
  const still=await pg.evaluate(()=>{obnGo('sports',1);const a=document.getAnimations(),k=a.map(x=>x.effect.getKeyframes().some(f=>f.transform&&f.transform!=='none'));
    a.forEach(x=>x.finish());obnGo('welcome',-1);document.getAnimations().forEach(x=>x.finish());return k.filter(Boolean).length});
  t('with reduce-motion nothing slides',()=>is(still,0,'sliding animations:'));
  await pg.emulateMedia({reducedMotion:'no-preference'});
  await tap('.obn-welcome .k-bar .k-btn.primary');                    // Start
  await tap(row("obnSport('strength')"));await tap(row("obnSport('swim')"));
  await tap('.k-bar .k-btn.primary');                                 // Next → goal
  await tap(row("obnGoalSet('muscle')"));                             // one choice leads on by itself → level
  await tap(row("obnLevelSet('strength','new')"));
  await tap(row("obnLevelSet('endur','mid')"));                       // both answered → place
  await tap(row("obnPlaceSet('small')"));
  await tap(row("obnFoldTap('gone-free')"));
  await tap(row("obnSt('dumbbell')"));                                // the small gym has no dumbbells after all

  const before=await pg.evaluate(()=>({at:ST.onboard.at,sports:ST.profile.sports,aim:ST.profile.aim,level:ST.profile.level,
    place:ST.profile.gym.place,dumb:ST.profile.gym.have.indexOf('dumbbell')}));
  t('each tap is written where onboarding.md § 8 puts it',()=>{
    is(before.at,'place','screen:');is(before.sports,['strength','swim'],'sports, in the order tapped:');
    is(before.aim,'muscle','goal:');is(before.level,{strength:'new',endur:'mid'},'level:');
    is(before.place,'small','place:');is(before.dumb,-1,'a station struck out is gone from the list:');
  });

  await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
  const after=await pg.evaluate(()=>({at:ST.onboard.at,sports:ST.profile.sports,aim:ST.profile.aim,level:ST.profile.level,
    place:ST.profile.gym.place,dumb:ST.profile.gym.have.indexOf('dumbbell'),drawn:!!document.querySelector('.obn [onclick="obnPlaceSet(\'small\')"][aria-pressed="true"]'),
    open:!!document.querySelector('.obn-fold.open')}));
  t('closed on the fourth screen, the app opens on it with every answer',()=>{
    is(after.at,'place');is(after.sports,['strength','swim']);is(after.aim,'muscle');is(after.level,{strength:'new',endur:'mid'});
    is(after.place,'small');is(after.dumb,-1);is(after.drawn,true,'the chosen place drawn as chosen:');
    is(after.open,true,'the group that was open is open again:');
  });

  /* Back walks the same path in reverse (obPrev): place → level */
  await tap('.obn .k-back');
  t('Back from the place returns to the level',async()=>{});
  is(await pg.evaluate(()=>ST.onboard.at),'level','Back:');

  /* "Skip" on the level keeps a value, never a missing field, and goes on */
  await tap('.obn-skip');
  const sk=await pg.evaluate(()=>({at:ST.onboard.at,skip:ST.onboard.skip}));
  t('Skip marks the question as passed and moves on',()=>{is(sk.at,'place');is(sk.skip,{level:true})});

  /* The plan is drawn from the answers and is not stored */
  await pg.evaluate(()=>{ST.onboard.at='plan';save();render()});await pg.waitForTimeout(150);
  const plan=await pg.evaluate(()=>({card:!!document.querySelector('.obn-plan .obn-card'),stored:'plan' in ST.profile||'week' in ST.profile&&'days' in ST.profile.week}));
  t('the plan is drawn, and the assembled week is not kept in the state',()=>{is(plan.card,true);is(plan.stored,false)});
  t('no page error on the way',()=>{if(p.errors.length)throw new Error(p.errors.join(' | '))});
  await p.close();

  /* The flag off — the default — leaves the first run exactly as it was. */
  const q=await boot({lang:'en',onboarded:false,state:"ST.onboard={done:false,auth:false,imp:false};"});
  const old=await q.page.evaluate(()=>({newOne:!!document.querySelector('.obn'),flag:ST.settings.obNew}));
  t('with the flag off the old first run is drawn',()=>{is(old.newOne,false);is(old.flag===true,false)});
  await q.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
