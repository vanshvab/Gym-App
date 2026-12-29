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
  /* The main button is not redrawn in place: "Start" shrinks into the round arrow (FLIP, width and corners), measured
     with the animation held at its first frame — it starts where and as wide as "Start" was. */
  const flip=await pg.evaluate(()=>{const b=document.querySelector('.obn-cta').getBoundingClientRect();
    obnGo('sports',1);const c=document.querySelector('.obn-cta'), an=c.getAnimations();an.forEach(a=>{a.pause();a.currentTime=0});
    const r=c.getBoundingClientRect(), out={n:an.length,from:[Math.round(r.right),Math.round(r.width)],was:[Math.round(b.right),Math.round(b.width)]};
    an.forEach(a=>a.finish());const e=c.getBoundingClientRect();out.end=Math.round(e.width);obnGo('welcome',-1);document.getAnimations().forEach(a=>{if(a.effect&&a.effect.getComputedTiming().endTime!==Infinity)a.finish()});return out});
  t('the main button travels: its first frame is the old button, its last the round one',()=>{
    if(flip.n<1)throw new Error('no animation on the button');
    is(flip.from,flip.was,'first frame [right edge, width]:');is(flip.end,56,'round at the end:');
  });
  await pg.emulateMedia({reducedMotion:'reduce'});
  const still=await pg.evaluate(()=>{obnGo('sports',1);const n=document.getAnimations().length;obnGo('welcome',-1);return n});
  t('with reduce-motion nothing moves',()=>is(still,0,'animations running:'));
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
  await tap('#pinhost>.k-back');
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

  /* The flag off — the default — draws the first screen of programs. */
  const q=await boot({lang:'en',onboarded:false,state:"ST.onboard={done:false,auth:false,imp:false,at:'welcome'};"});
  const old=await q.page.evaluate(()=>({newOne:typeof obnOn==='function'&&obnOn()||!document.querySelector('.fs-home'),flag:ST.settings.obNew}));
  t('with the flag off the first run is the program cards (22 Dec), not this one',()=>{is(old.newOne,false);is(old.flag===true,false)});
  await q.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
