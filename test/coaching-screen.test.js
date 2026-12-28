/* OVERHUMAN — coach accounts in the running app (ui/screen-coaching.js)

   The server's side, with every refusal, is test/worker-coaching.test.js; here its answers are stood in (the shapes of
   test/coaching-seed.js) and the screens are used by finger: a switch on My coach sends one category with the consent
   wording's version and is put back when the server refuses; End asks first; the Athletes list puts a missed workout and
   a new report under "Look now"; the answer to a workout sends the verdict, the general word and one line per exercise,
   and what was typed survives a real reload; a coach's link opens Add a coach and leaves the address clean.

     node test/coaching-screen.test.js
*/
const {boot}=require('./probe.js'), {cg,at,IN}=require('./coaching-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const NOW='2026-12-25T10:00:00';   // a Friday: the seed's Thursday is over
(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:NOW,state:IN,page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=s=>pg.waitForSelector(s,{timeout:20000});
    const calls=[]; let REFUSE=null;
    const J=(r,o,s)=>r.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
    await pg.route('**/api/coach/**',r=>{
      const q=r.request(), u=new URL(q.url()), p=u.pathname.replace(/^\/api\//,''), b=q.method()==='POST'?q.postDataJSON():null;
      calls.push([q.method(),p+(u.search||''),b]);
      if(REFUSE)return J(r,{error:REFUSE[0]},REFUSE[1]);
      if(/grants$/.test(p))return J(r,{link:'L1',grants:Object.assign({training:true,progress:true,nutrition:false,body:false,recovery:false,supps:false,city:false},b.cats)});
      if(/end$/.test(p))return J(r,{ok:true});
      if(/notes$/.test(p))return J(r,{ids:['n1','n2','n3'],at:Date.parse(NOW)});
      if(p==='coach/invite/peek')return J(r,{as:'coach',who:{name:'Mia Berg',handle:'miab'},bio:'',link:'',sports:['gym'],cats:[]});
      if(p==='coach/links')return J(r,{coaching:[],coaches:[]});
      if(p==='coach/me')return J(r,{role:false,terms:0,termsNow:1,adult:true,profile:null,athletes:0,limit:1,coaches:0,coachesMax:3});
      return J(r,{error:'Невідомий запит'},404)});
    const open=(go)=>ev(js=>{if(SHEET)closeSheet();(0,eval)(js);render()},go);
    const SW='.cg-sw .swrow';

    await t(lang+': a switch on My coach sends that one category with the consent version and the language',async()=>{
      calls.length=0;await open(IN+cg()+at('coachLink',"{id:'L1'}"));await wait(SW);
      const sw=await pg.$$(SW);eq(sw.length,7,'seven categories');
      eq(await ev(s=>[...document.querySelectorAll(s)].map(x=>x.getAttribute('aria-checked')),SW),['true','true','false','false','false','false','false']);
      await sw[2].click();await pg.waitForFunction(()=>CG.links.coaches[0].grants.nutrition===true);
      const g=calls.find(c=>/grants$/.test(c[1]));
      eq(g,['POST','coach/links/L1/grants',{cats:{nutrition:true},v:1,lang}]);
      eq(await ev(s=>document.querySelectorAll(s)[2].getAttribute('aria-checked'),SW),'true');
    });
    await t(lang+': a switch the server refuses goes back to what it was',async()=>{
      await open(IN+cg()+at('coachLink',"{id:'L1'}"));await wait(SW);
      REFUSE=['coach.age',403];await (await pg.$$(SW))[3].click();
      await pg.waitForFunction(s=>document.querySelectorAll(s)[3].getAttribute('aria-checked')==='false'&&!!document.querySelector('.toast,#toast'),SW,{timeout:10000}).catch(()=>{});
      REFUSE=null;
      eq(await ev(()=>CG.links.coaches[0].grants.body),false,'body stayed off');
      eq(await ev(s=>document.querySelectorAll(s)[3].getAttribute('aria-checked'),SW),'false');
    });
    await t(lang+': End asks first, then ends and leaves My coach',async()=>{
      calls.length=0;await open(IN+cg()+at('coachLink',"{id:'L1'}"));await wait(SW);
      await pg.click('.k-screen .k-btn.danger');await wait('#scrim .btn.danger');
      eq(calls.filter(c=>/end$/.test(c[1])).length,0,'nothing sent before the confirmation');
      await pg.click('#scrim .btn.danger');await pg.waitForFunction(()=>NAV[NAV.length-1].screen!=='coachLink');
      eq(calls.find(c=>/end$/.test(c[1])),['POST','coach/links/L1/end',{lang}]);
    });
    await t(lang+': Athletes: a missed workout, a new report and low protein under Look now; 3 of 7, 2 missed',async()=>{
      await open(IN+cg()+at('coachAthletes'));await wait('.cg-week');
      /* Anna: Lower on Thursday missed (the seed's own field), Sam: Legs on Tuesday; Ola has training shut: On plan */
      const g=await ev(()=>[...document.querySelectorAll('.k-group')].map(x=>[x.querySelector('.k-sec').textContent,[...x.querySelectorAll('.k-row')].map(r=>r.querySelector('.k-label').textContent.trim())]));
      /* Ola, a nutritionist's client: protein 99 g of 160 is 62 %, under four fifths, so a look too */
      eq(g.map(x=>x[1].length),[3]);
      ok(/Anna/.test(g[0][1][0])&&/Ola/.test(g[0][1][1])&&/Sam/.test(g[0][1][2]),JSON.stringify(g));
      eq(await ev(()=>document.querySelectorAll('.cg-st')[1].textContent),lang==='en'?'Protein: 62% of the goal':'Білок: 62 % від цілі');
      /* done 2 + 1 = 3 of planned 4 + 3 = 7; missed 1 + 1 */
      eq(await ev(()=>document.querySelector('.cg-week b').textContent),lang==='en'?'3 of 7 workouts':'3 з 7 тренувань');
      eq(await ev(()=>document.querySelector('.cg-miss').textContent),lang==='en'?'2 missed':'2 пропущені');
    });
    await t(lang+': the answer to a workout: typed, kept through a real reload, then sent whole',async()=>{
      calls.length=0;await open(IN+cg()+at('coachSession',"{id:'A1',sid:'s2'}"));await wait('#cg_fb');
      /* bench: the fourth set, 5 reps under 6–8, is a remark; row: the third set was not done */
      eq(await ev(()=>[...document.querySelectorAll('.cg-rem')].length),2);
      eq(await ev(()=>document.querySelector('.cg-sum .warn').textContent),lang==='en'?'2 remarks':'2 зауваги');
      await pg.fill('#cg_e0','Stop at 6 next time');await pg.click('#seg-cg_grade button[data-v="work"]');
      await pg.fill('#cg_body','Good pace');await pg.waitForTimeout(400);
      await pg.reload();await pg.waitForFunction(()=>typeof render==='function'&&document.querySelector('#view'));
      await ev(js=>{(0,eval)(js);render()},IN+cg()+at('coachSession',"{id:'A1',sid:'s2'}"));await wait('#cg_fb');
      await pg.waitForFunction(()=>document.getElementById('cg_body')&&document.getElementById('cg_body').value==='Good pace',null,{timeout:10000});
      eq(await ev(()=>[document.getElementById('cg_e0').value,document.querySelector('#seg-cg_grade [aria-selected="true"]')&&document.querySelector('#seg-cg_grade [aria-selected="true"]').dataset.v]),['Stop at 6 next time','work']);
      await pg.click('.k-bar [data-save]');await pg.waitForFunction(()=>NAV[NAV.length-1].screen!=='coachSession');
      eq(calls.find(c=>/notes$/.test(c[1])),['POST','coach/athletes/A1/notes',{sid:'s2',grade:'work',body:'Good pace',ex:{0:'Stop at 6 next time'}}]);
    });
    await t(lang+': a coach\'s link opens Add a coach with the person it is from, and the address is clean',async()=>{
      await pg.goto(new URL(pg.url()).origin+'/?coach=0123456789abcdef0123456789abcdef');
      await pg.waitForFunction(()=>typeof NAV!=='undefined'&&NAV.length&&NAV[NAV.length-1].screen==='coachAdd',null,{timeout:20000});
      await pg.waitForFunction(()=>CG.peek&&CG.peek.who,null,{timeout:10000});
      ok(!/coach=/.test(await ev(()=>location.href)),'the code stayed in the address');
      ok(!/0123456789abcdef/.test(await ev(()=>JSON.stringify(ST)+JSON.stringify(NAV))),'the code went into the state');
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
