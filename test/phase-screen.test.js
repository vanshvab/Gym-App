/* OVERHUMAN — the phase screen says which goal is in force, how far it has come, and changes it only after a question.

   What Ivan saw (27 Dec, iPhone): «не зрозуміло, що в мене вже обрано… чи якщо я його переключу… воно підключиться
   автоматично, чи воно запитає»; and on the same screenshot half of the Back arrow, cut off by the strip under the clock.
   The figures are worked out by hand: a cut of 12 weeks that began 32 days ago is in its 5th week (32 = 4·7 + 4) with
   84 − 32 = 52 days left.

     node test/phase-screen.test.js                                              */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const STATE='ST.profile.bw=[];for(let i=40;i>=0;i-=2)ST.profile.bw.push({date:addDays(today(),-i),kg:+(83.6+i*0.075).toFixed(2)});'+
  'ST.food.phase=null;ST.profile.goal="cut";startPhase({kind:"cut",preset:"rec",weeks:12,start:addDays(today(),-32)});';

(async function(){
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',state:STATE,page:{viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
    const pg=P.page, c=await pg.context().newCDPSession(pg);
    await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34}});
    await pg.evaluate(()=>{TAB='food';NAV=[];phaseSheet()});await pg.waitForTimeout(400);
    const look=()=>pg.evaluate(()=>{const v=document.querySelector('#view'), q=s=>v.querySelector(s), vis=e=>!!e&&e.offsetHeight>0;
      return{kind:ST.food.phase.kind,id:ST.food.phase.id,name:q('.phname').textContent,week:(q('.phweek')||{textContent:''}).textContent,
        text:q('.phcard').textContent,look:vis(q('.phcard.look')),mark:q('.phs').dataset.act,seg:Math.round(q('#seg-phkind').getBoundingClientRect().top),
        path:v.querySelectorAll('.phcard .phline').length,save:[...v.querySelectorAll('button[onclick="phaseSave()"]')].filter(vis).length,
        ask:!!document.querySelector('#scrim #goalcf'),title:!!q('.k-title')}});
    const cut=await pg.evaluate(()=>DIET_KIND_N.cut), bulk=await pg.evaluate(()=>DIET_KIND_N.bulk);

    const a=await look();
    t(lang+': the goal in force is named first, week 5 of 12, 52 days left, and there is nothing to save',()=>{
      is([a.kind,a.name,a.week.match(/\d+/g),a.path],['cut',cut,['5','12'],1]);ok(/52/.test(a.text),a.text);is([a.look,a.save],[false,0])});

    const back=await pg.evaluate(async()=>{const out=[];for(const y of [0,23,200,600]){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const r=document.querySelector('.k-back svg').getBoundingClientRect(), x=(r.left+r.right)/2;
      out.push([Math.round(scrollY),r.top>=83,[r.top+1,r.bottom-1].every(q=>{const h=document.elementFromPoint(x,q);return!!h&&!!h.closest('.k-back')})])}scrollTo(0,0);return out});
    t(lang+': the Back arrow is whole however far the page is scrolled',()=>is(back,[[0,true,true],[23,true,true],[200,true,true],[600,true,true]]));

    await pg.evaluate(()=>document.getElementById('step-phpace').scrollIntoView({block:'center'}));
    const bx=await pg.locator('#step-phpace .k-steptrack').boundingBox();await pg.mouse.click(bx.x+3,bx.y+bx.height/2);await pg.waitForTimeout(200);
    const e=await look(), pace=await pg.evaluate(()=>[PH.preset,ST.food.phase.preset]);
    t(lang+': the slider picks another pace, brings Save and writes nothing yet',()=>{is(pace,['slow','rec']);is(e.save,1)});
    await pg.evaluate(()=>{phaseSheet();scrollTo(0,0)});await pg.waitForTimeout(100);

    await pg.click('#seg-phkind [data-v=bulk]');await pg.waitForTimeout(200);const b=await look();
    t(lang+': a tap on another goal only shows it: the goal in force stays, and the screen says so',()=>{
      is([b.kind,b.id,b.name,b.mark,b.look,b.save],['cut',a.id,bulk,'cut',true,1]);is(b.seg,a.seg,'the switch moved under the finger:')});

    await pg.click('.k-bar button');await pg.waitForTimeout(300);const q=await look();
    t(lang+': the change is asked about first',()=>is([q.kind,q.ask],['cut',true]));
    await pg.evaluate(()=>goalCancel());await pg.waitForTimeout(300);
    const n=await look();
    t(lang+': «Cancel» leaves the goal in force',()=>is([n.kind,n.id],['cut',a.id]));

    await pg.click('.phback');await pg.waitForTimeout(200);const r=await look();
    t(lang+': one tap goes back to the goal in force',()=>is([r.look,r.save,r.name],[false,0,cut]));

    await pg.evaluate(()=>{ST.food.goals={kcal:2000,p:168,c:180,f:65,fib:30}});
    await pg.click('#seg-phkind [data-v=bulk]');await pg.waitForTimeout(150);await pg.click('.k-bar button');await pg.waitForTimeout(300);
    await pg.evaluate(()=>{goalPick(0);goalDo()});await pg.waitForTimeout(400);const d=await look();
    t(lang+': confirmed, the screen stays and shows the new goal in its first week',()=>is([d.kind,d.name,d.week.match(/\d+/)[0],d.look,d.title],['bulk',bulk,'1',false,true]));
    /* 2 000 kcal: a step is a tenth, 200 at most (KCAL_STEP), so this week is no higher than 2 200 */
    const kcal=await pg.evaluate(()=>ST.food.goals.kcal);
    t(lang+': the calories take the one step the question promised, not the whole jump',()=>ok(kcal>2000&&kcal<=2200,'the day is now '+kcal));
    await P.close();
  }
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1)});
