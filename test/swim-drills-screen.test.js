/* A swim's drills on the screen, through the running app (ui/swim-drills.js; Ivan, 29 Dec: «Роби все одночасно», of the swim
   drills with the kickboard, pull buoy, fins and paddles). The workout: 300 m easy, 3 × 50 m of kick on the side (half drill,
   half swim), 2 × 50 m kick, 2 × 100 m pull, 600 m, 150 m.

     node test/swim-drills-screen.test.js       SHOTS=<folder> keeps a picture of each screen; PLT_LANG, PLT_THEME */
const {boot}=require('./probe.js');
let pass=0,fail=0; const SHOTS=process.env.SHOTS||'', LANG=process.env.PLT_LANG||'uk', THEME=process.env.PLT_THEME||'dark';
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,4).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
(async()=>{
  const P=await boot({lang:LANG,seed:'lifter',clockRun:'2026-12-29T10:00:00',page:{viewport:{width:390,height:844},deviceScaleFactor:SHOTS?2:1,isMobile:true,hasTouch:true,colorScheme:THEME,serviceWorkers:'block'}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, E=(f,a)=>p.evaluate(f,a);
  const shot=async n=>{if(!SHOTS)return;await p.waitForTimeout(500);await p.screenshot({path:SHOTS+'/'+n+'-'+LANG+'-'+THEME+'.png'})};
  const make=()=>E(()=>{closeSheet();ST.cal={};ST.profile.swim={eq:[]};
    const D=(k,v,x)=>Object.assign({k:k,dur:{t:'dist',v:v},tgt:null},x||{}), R=(n,s)=>({k:'rep',n:n,steps:[s,{k:'rest',dur:{t:'time',v:15},tgt:null}]});
    const id=calPut({date:today()},{sport:'swim',name:'',steps:stwIds([D('warm',300),R(3,D('work',50,{dr:'side',half:1})),R(2,D('work',50,{dr:'kick'})),R(2,D('work',100,{dr:'pull'})),D('work',600),D('cool',150)])}).id;
    save();NAV=[];setTab('train');go('calItem',{id:id});return id});
  const id=await make();
  /* the rows of the drill, the kick and the pull: the three that stand after the warm-up and are no rest at the wall */
  const rows=()=>p.$$eval('#view .k-row .k-label',l=>l.map(x=>x.textContent).filter(x=>/·/.test(x)&&!/ 15 (s|с)$/.test(x)));

  await t('nothing in the kit: the drill is by feel, the kick is on the side, the pull is an easy swim',async()=>{
    const l=await rows();
    eq(l.slice(1,4),LANG==='en'?['Drill · Kick on your side · 50 m','Kick on your side · 50 m',(await E(()=>t('cal.work')))+' · 100 m']:['Вправа · Ноги на боці · 50 м','Ноги на боці · 50 м',(await E(()=>t('cal.work')))+' · 100 м']);
    eq(await E(()=>ST.profile.swim.eq),[]); await shot('d1-steps');
  });
  await t('the kit is four switches, each kept the moment it is turned, and a reload keeps them',async()=>{
    await E(()=>swdKitSheet()); await p.waitForSelector('#swk_fins'); eq(await p.$$eval('#scrim [role=switch]',l=>l.length),4);
    await p.click('#swk_fins'); await p.click('#swk_board'); await p.click('#swk_buoy');
    eq(await p.getAttribute('#swk_fins','aria-checked'),'true'); eq(await E(()=>ST.profile.swim.eq),['board','buoy','fins']); await shot('d2-kit');
    await p.reload({waitUntil:'load'}); await p.waitForTimeout(400); eq(await E(()=>swdKit()),['board','buoy','fins']);
    await E(id=>{NAV=[];setTab('train');go('calItem',{id:id})},id); await p.waitForTimeout(300);
    const l=await rows(); eq(l.slice(1,4),LANG==='en'?['Drill · Kick on your side · 50 m','Kick with a board · 50 m','Pull with a buoy · 100 m']:['Вправа · Ноги на боці · 50 м','Ноги з дошкою · 50 м','Руки з колобашкою · 100 м']);
    eq(await p.$$eval('#view .k-row:not([onclick="swdKitSheet()"]) .k-sub',l=>l.filter(x=>/Fins|Ласти/.test(x.textContent)).length),1,'fins on the drill only'); await shot('d3-steps-kit');
  });
  await t('a drill tapped: what it fixes and how, and the kit one row away',async()=>{
    await p.click('#view .k-row[onclick^="swdInfo(\'side\'"]'); await p.waitForSelector('#scrim .swd-i');
    eq(await p.$$eval('#scrim .swd-i b',l=>l.length),2); eq(await p.$$eval('#scrim .swd-i .k-row',l=>l.length),1); await shot('d4-info');
  });
  await t('at the wall the drill stands where the effort would, with the fins and its one line',async()=>{
    await E(id=>{closeSheet();NAV=[];setTab('train');go('cready',{mode:'swim',pick:1,plan:id})},id); await p.waitForTimeout(300);
    await p.click('#view #cd_start'); await p.clock.fastForward(10000); await p.clock.runFor(600); await p.click('#view #sw_done'); await p.clock.runFor(600);
    const w=await p.textContent('#view .sw-2'); eq(w.trim(),LANG==='en'?'Kick on your side':'Ноги на боці');
    const b=await p.$$eval('#view .sw-2c b',l=>l.map(x=>x.textContent)); eq(b[0],LANG==='en'?'Fins':'Ласти'); await shot('d5-wall');
  });
  eq(P.errors,[],'page errors');
  await P.browser.close(); P.srv.close();
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})();
