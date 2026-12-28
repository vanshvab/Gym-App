/* A planned swim tapped at the wall (Ivan, 28 Dec, of the picture play-6: one tap per repeat, the rest and the next repeat start by
   themselves, a splash during the rest counts nothing, a tap can be taken back, metres and time are corrected at the end).

   Real taps through the running app. The workout: 300 m, 4 × 50 m, 4 × 100 m, 6 × 50 m, 200 m, that is 1400 m; every expected time
   is the one the clock was moved by.

     node test/swim-play.test.js        SHOTS=<folder> keeps a picture of every screen; PLT_LANG, PLT_THEME, PLT_W, PLT_H   */
const {boot}=require('./probe.js');
let pass=0,fail=0; const SHOTS=process.env.SHOTS||'', LANG=process.env.PLT_LANG||'uk', THEME=process.env.PLT_THEME||'dark', W=+process.env.PLT_W||390, H=+process.env.PLT_H||844;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message.split('\n').slice(0,4).join(' '));fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
(async()=>{
  const P=await boot({lang:LANG,seed:'lifter',clockRun:'2026-12-28T18:10:00',page:{viewport:{width:W,height:H},deviceScaleFactor:SHOTS?2:1,isMobile:true,hasTouch:true,colorScheme:THEME,serviceWorkers:'block'}});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, E=(f,a)=>p.evaluate(f,a), tap=s=>p.click('#view '+s), text=s=>p.textContent('#view '+s);
  const go=async s=>{await p.clock.fastForward(s*1000);await p.clock.runFor(600)};
  const shot=async n=>{if(!SHOTS)return;await p.waitForTimeout(700);await p.screenshot({path:SHOTS+'/'+n+'-'+LANG+'-'+THEME+'-'+W+'.png'})};
  const now=()=>E(()=>{const w=swimNow(plrNow());return[w.k,w.rep,w.rest,w.done]});
  /* seconds of a clock on the screen, against what it should be: a tap and a tick take a little of it */
  const near=(a,b,m)=>{const v=a.split(':').reduce((x,y)=>x*60+ +y,0);if(Math.abs(v-b)>4)throw new Error(m+': '+a+', expected about '+b+' s')};
  const plan=(k,steps)=>E(([k,steps])=>{closeSheet();ST.cal={};ST.draft=null;ST.activities=[];ST.settings.sportRun='';ST.thr={c:{id:'c',kind:'css',sport:'swim',v:100/115,from:'2020-01-01',at:1,src:'typed',off:false}};
    const id=calPut({date:today()},{sport:'swim',name:'',steps:stwIds(steps)}).id;viewSet('cardio.pick.swim',k);NAV=[];setTab('train');go('cready',{mode:'swim',pick:1,plan:id});return id},[k,steps]);
  const T=(k,v,x)=>({k:k,dur:{t:'time',v:v},tgt:x||null}), D=(k,v,x)=>({k:k,dur:{t:'dist',v:v},tgt:x||null}), css=(lo,hi)=>({m:'css',lo:lo,hi:hi}), R=(n,...s)=>({k:'rep',n:n,steps:s});
  const SWIM=[D('warm',300,css(60,75)),R(4,D('work',50,css(70,85)),T('rest',20)),R(4,D('work',100,css(100,104.5)),T('rest',20)),R(6,D('work',50,css(106,112)),T('rest',30)),D('cool',200)];

  await t('one tap per repeat: the rest starts by itself and leads to the next one by itself',async()=>{
    await plan('pool',SWIM); await shot('s0-ready'); await tap('#cd_start'); await go(10);
    eq(await now(),[0,1,false,0]); eq((await text('.sw-1')).trim(),LANG==='en'?'300 m':'300 м'); await go(350); await tap('#sw_done');
    eq(await now(),[1,1,false,300],'no rest after the first 300 m'); await go(60); await tap('#sw_done');
    eq(await now(),[1,2,true,350],'the rest'); near(await text('#sw_t'),20,'the rest counts down'); await go(20); eq(await now(),[1,2,false,350],'at 0:00 the next repeat');
    near(await text('#sw_t'),1,'its time counts from the end of the rest');
  });
  await t('a splash during the rest and right after it counts nothing',async()=>{
    await tap('#sw_done'); eq(await now(),[1,2,false,350],'the first seconds'); await go(55); await tap('#sw_done'); await go(5);
    eq(await now(),[1,3,true,400]); eq(await p.getAttribute('#view #sw_done','aria-disabled'),'true'); await p.click('#view #sw_done',{force:true}); await p.click('#view #sw_done',{force:true}); eq(await now(),[1,3,true,400],'the rest');
  });
  await t('a tap is taken back as if it had not been, and the rest can be cut short',async()=>{
    await tap('#sw_undo'); eq(await now(),[1,2,false,350]); near(await text('#sw_t'),62,'the repeat goes on from where it was');
    await tap('#sw_done'); eq(await now(),[1,3,true,400]); await go(4); await tap('#sw_early'); eq(await now(),[1,3,false,400]); await go(50); await tap('#sw_done'); await go(21); await go(50); await tap('#sw_done');
    eq(await now(),[2,1,true,500],'after the fourth 50 m the rest leads to the next series');
  });
  await t('at the wall: which repeat, how long the last one took, the target per 100 m',async()=>{
    for(const s of [114,112]){await go(21);await go(s);await tap('#sw_done')} await go(8);
    eq(await now(),[2,3,true,700]); eq(await p.$$eval('#view .sw-r i',l=>l.map(x=>x.className)),['d','d','c','']);
    const b=await p.$$eval('#view .sw-2c b',l=>l.map(x=>x.textContent)); eq(b[0].split(' ')[0],'1:50–1:55','css 1:55 per 100 m at 100 to 104,5 %'); near(b[1],113,'the last repeat'); near(await text('#sw_t'),11,'the rest'); await shot('s1-wall');
    await tap('#sw_all'); eq(await p.$$eval('#view .sw-l>div',l=>l.map(x=>x.className)),['d','d','c','','']); eq(await p.$eval('#view .sw-br i',e=>e.style.width),'50%'); await shot('s2-sets');
    await tap('#sw_back'); await go(13); eq(await now(),[2,3,false,700]); await shot('s3-swim');
  });
  await t('a pause stops the clock, a reload keeps every tap',async()=>{
    await tap('#cd_pause'); await go(600); await shot('s4-pause'); await E(()=>{render()}); eq(await now(),[2,3,false,700]); const was=await E(()=>JSON.stringify(smoRun().c.laps));
    eq(await E(()=>JSON.stringify(cardioRead(ST.settings.sportRun.split('@').find(x=>x[0]==='c'&&x[1]===':')).laps)),was); await tap('#cd_pause'); await go(100); await tap('#sw_done'); eq(await now(),[2,4,true,800]);
  });
  await t('the finish: the metres of the repeats done, corrected by a length, and the time in the water',async()=>{
    await go(21); await go(110); await tap('#sw_done'); for(let i=0;i<6;i++){await go(21);if(i)await go(10);await go(50);await tap('#sw_done')} eq(await now(),[4,1,true,1200]); await go(31); await go(240); await tap('#sw_done');
    eq(await E(()=>plrNow().pos.end),true); await tap('#sr_stop'); await p.clock.runFor(500);
    eq([await p.inputValue('#sr_dist'),await text('#sw_len')],['1400',LANG==='en'?'Distance, 56 lengths':'Відстань, 56 басейнів']); await shot('s5-end');
    const water=await E(()=>swimSum(smoRun()).sec), sum=360+60+77+50+50+115+112+113+110+300+240; if(Math.abs(water-sum)>40)throw new Error('water '+water+' s of about '+sum);
    await tap('.sw-f [onclick="swimDistBy(-1)"]'); eq(await p.inputValue('#sr_dist'),'1375'); await tap('[data-pool="50"]'); await tap('.sw-f [onclick="swimDistBy(1)"]'); eq(await p.inputValue('#sr_dist'),'1400');
    const sec=await E(()=>cardioTyped(cardioDef('pool')).sec); await tap('.sw-f [onclick="swimTimeBy(1)"]'); await tap('.sw-f [onclick="swimTimeBy(1)"]'); await tap('.sw-f [onclick="swimTimeBy(-1)"]');
    eq(await E(()=>cardioTyped(cardioDef('pool')).sec),sec+10); await tap('#sr_save');
    const a=await E(()=>{const a=acts()[0];return{n:acts().length,km:a.dist,pool:a.pool,laps:a.laps.length,m:Math.round(a.laps.reduce((x,l)=>x+(l.km||0),0)*1000),dur:a.dur,st:calStatus(calList()[0]),run:smoRun()}});
    eq([a.n,a.km,a.pool,a.laps,a.m,a.st,a.run],[1,1.4,50,16,1400,'done',null]); if(Math.abs(a.dur*60-sec-10)>4)throw new Error('the time '+a.dur*60);
    await E(()=>{go('act',{id:acts()[0].id})}); await p.clock.runFor(500); await shot('s6-act'); eq(await E(()=>document.querySelectorAll('.cv-t tbody tr').length),16,'its repeats on its page');
  });
  await t('a swim by time moves on by itself, and open water has no pool',async()=>{
    await plan('openwater',[T('warm',300),R(2,T('work',240,css(95,100)),T('rest',60)),{k:'work',dur:{t:'lap'},tgt:null}]); if(await p.$('#view .sw-sg'))throw new Error('a pool is asked for open water');
    await tap('#cd_start'); await go(301); eq(await now(),[1,1,false,0]); await go(240); eq(await now(),[1,2,true,0]); await go(60+240+60); eq(await now(),[2,1,false,0],'until the tap'); await go(90); await shot('s7-open'); await tap('#sw_done');
    await tap('#sr_stop'); await p.clock.runFor(300); await tap('.sw-f [onclick="swimDistBy(1)"]'); eq(await p.inputValue('#sr_dist'),'50'); await p.fill('#sr_dist','900'); await tap('#sr_save'); eq(await E(()=>[acts()[0].dist,acts()[0].pool||0,acts()[0].mach]),[.9,0,'openwater']);
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close(); console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
