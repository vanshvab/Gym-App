/* OVERHUMAN — the first run of 22 Dec (Ivan's A2): programs as cards on the first screen, one step for how the plan is
   run, one for food, then the workout; the account is offered after the first saved workout.

   1. The arithmetic of the first screen (domain/onboard-flow.js): days, weekdays, minutes, muscles left short and
      myo-reps, against values worked out by hand and properties that must hold for every program.
   2. The walk through the running app with real taps, a real reload in the middle and the real Worker: first screen →
      step 1 → goal → body → finished workout → account; then a second phone that did its own first workout signs in to
      the same account and both workouts are on it.
   3. What must not get weaker: no deficit under 18, no phase while the age is unknown, a person who already uses the
      app never sees it.

     node test/first-run.test.js                                        */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

let COPIES;
const BOX=[];
const net=async(url,init)=>{
  if(String(url)==='https://api.resend.com/emails'){BOX.push(JSON.parse(init.body));
    return new Response(JSON.stringify({id:'4ef9a417-02e9-4d39-ad75-9611e0fcc33c'}),{status:200,headers:{'content-type':'application/json'}})}
  throw new Error('network unavailable in tests');
};
const lastCode=()=>(BOX[BOX.length-1].subject.match(/\b(\d{6})\b/)||[])[1];
async function wire(page,W){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url()), init={method:q.method(),headers:q.headers()}, body=q.postData();
    if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const PHONE={viewport:{width:390,height:844},isMobile:true,hasTouch:true};
/* A first run now opens on the sports and the history (ui/screen-onboard-sports.js, 29 Dec); the phones below that are
   about the gym's own first screen stand past both, on 'welcome'. The walk goes through them by tapping. */
const GYM_FIRST="ST.onboard=Object.assign(ST.onboard||{},{at:'welcome'});";
const fresh=(lang,o)=>boot(Object.assign({lang,seed:'none',onboarded:false,page:PHONE,state:GYM_FIRST},o));
/* the first two screens as a person passes them: the gym picked, Next, then "I'm new here" */
async function fspPast(p){await p.waitForSelector('.fsp-card[data-k="gym"]');await tap(p,'.fsp-card[data-k="gym"]');await tap(p,'#fsp_go');
  await p.waitForSelector('#fsp_on');await tap(p,'#fsp_on');await p.waitForSelector('.fs-card[data-on="true"]')}
/* A phone nobody has signed in on: the email and the code come first (Ivan, 22 Dec), through the real Worker. */
const OUT=W=>({session:false,wire:pg=>wire(pg,W)});
const tap=async(p,s)=>{await p.click(s);await p.waitForTimeout(250)};
const at=p=>p.evaluate(()=>onboardStep()&&onboard().at);
/* every set of the open workout filled and ticked, then Finish and Save as their own buttons do it */
async function finish(p){
  await p.evaluate(()=>{ST.draft.entries.forEach(e=>e.sets.forEach(s=>{s.w=20;s.reps=10;s.done=true}));save();finishPrompt()});
  await p.waitForSelector('#finsave');await tap(p,'#finsave');
  if(await p.$('#jp_skip'))await tap(p,'#jp_skip');   // the joints are asked about first; skipped
}
/* A new account is asked for the date of birth (ui/screen-age.js); then the questions the app asks after it: the copy on the account is agreed to, AI is not. */
async function born(p){await p.waitForSelector('#age_bd',{state:'attached',timeout:10000});await p.evaluate(()=>{document.querySelector('#age_bd').value='1990-05-01'});await tap(p,'#age_next');await tap(p,'#age_ok')}
async function signIn(p,mail,known){
  await p.waitForSelector('#au_mail');await p.fill('#au_mail',mail);await p.click('#au_go');
  await p.waitForSelector('#au_code',{timeout:10000});await p.fill('#au_code',lastCode());
  if(!known)await born(p);
  await p.waitForFunction(()=>signedIn(),null,{timeout:15000});
  if(known)return;                                       // an account that has already answered is not asked again
  await p.waitForSelector('[data-consent="sync"] [data-yes]',{timeout:20000});
  const before=COPIES();
  await tap(p,'[data-consent="sync"] [data-yes]');
  await p.waitForSelector('[data-consent="ai"] [data-no]',{timeout:15000});await tap(p,'[data-consent="ai"] [data-no]');
  await p.waitForTimeout(1500);
  return before;
}

(async function(){
  const W=await H.boot({net,env:{RESEND_API_KEY:'re_test',MAIL_FROM:'OVERHUMAN <no-reply@overhuman.app>'}});
  COPIES=()=>W.DB.db.prepare('SELECT COUNT(*) AS n FROM user_state').get().n;
  const A=await fresh('en',Object.assign(OUT(W),{state:''}));
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const a=A.page;

  /* ---------- 1. the arithmetic ---------- */
  const D=await a.evaluate(()=>{
    const slot=(exId,sets,repLow)=>({exId,sets,repLow:repLow||8,repHigh:12});
    const ids=[].concat(...Object.values(OB_RUN)), all=[];
    ids.forEach(id=>[2,3,4,5,6].forEach(n=>OB_RUN_MINS.forEach(m=>{const R=obRun(id,n,m),b=R.low.length?obRunBetter(id,n,m):null;
      all.push({id,n,m,days:R.days.length,empty:R.days.some(d=>!d.slots.length||!(d.sets>0)),over:Math.max(...R.days.map(d=>d.min))-m,low:R.low.length,
        better:b&&{n:b.n,m:b.m,low:obRun(id,b.n,b.m).low.length}})})));
    const myo=ids.map(id=>obRunDays(obRun(id,4,90),true)).flat().map(d=>d.slots).flat().filter(s=>s.tech&&s.tech.kind==='myo').map(s=>({t:exById(s.exId).t,lo:s.repLow,sc:s.tech.scope}));
    return{per:[0,1,4.4,9,'x'].map(obRunPer),wd:OB_RUN_WD,wed3:obRunWeek(3,2),sun5:obRunWeek(5,6),start:[OB_RUN_MIN,viewOf('start.min',OB_RUN_MIN)],
      chest:[obRunLow([{slots:[slot('s_bench_press',12)]}]),obRunLow([])],
      myo,myoOne:[obMyoSlot(slot('s_dumbbell_curl',3,8)),obMyoSlot(slot('s_dumbbell_curl',3,7)),obMyoSlot(slot('s_bench_press',3,12)),obMyoSlot(slot('s_back_squat',3,15))],
      off:obRunDays(obRun('fb3',3,75),false).some(d=>d.slots.some(s=>s.tech&&s.tech.kind==='myo')),all};
  });
  t('days a week are 2 to 6, whatever arrives',()=>is(D.per,[2,2,4,6,2]));
  t('the training days start today, are never the same day twice, and up to four a week no three come in a row',()=>{
    [2,3,4,5,6].forEach(n=>{const x=D.wd[n];is([x.length,new Set(x).size,x[0]],[n,n,0],'days for '+n);
      if(n<=4)for(let i=0;i<7;i++)ok(![0,1,2].every(k=>x.includes((i+k)%7)),n+' days: three in a row')});
    is(D.wed3,[2,4,6],'three days from a Wednesday: Wed, Fri, Sun');
    is(D.sun5,[6,0,1,3,4],'five days from a Sunday: Sun, Mon, Tue, Thu, Fri');
  });
  t('it starts at 75 minutes',()=>is(D.start,[75,75]));
  t('twelve sets of bench press hold the chest and leave the back and the quads behind',()=>{
    const [b,none]=D.chest;ok(!b.includes('chest'),'chest is named short');['back','quads'].forEach(k=>ok(b.includes(k),k+' is not named'));
    ok(none.includes('chest'),'an empty week leaves the chest behind too')});
  t('every program on 2 to 6 days and every session length: the days asked for, none of them empty',()=>{
    is(D.all.length,8*5*4);const bad=D.all.filter(x=>x.days!==x.n||x.empty);is(bad,[])});
  t('the way out it offers always leaves fewer muscles behind, and changes the days or the minutes, never both',()=>{
    const O=D.all.filter(x=>x.better);ok(O.length>0,'nothing was ever offered');
    is(O.filter(x=>x.better.low>=x.low||(x.better.n!==x.n)===(x.better.m!==x.m)),[])});
  t('myo-reps go to one-joint movements of 8 reps or more, on the last set, and nowhere when they are off',()=>{
    is(D.myoOne,[true,false,false,false]);ok(D.myo.length>0,'no myo-reps at all');
    is(D.myo.filter(x=>x.t!=='isolation'||x.lo<8||x.sc!=='last'),[]);is(D.off,false)});

  /* ---------- 2. the walk ---------- */
  const gate=await a.evaluate(()=>({g:!!document.querySelector('.signin'),fs:!!document.querySelector('.fs')}));
  t('a new phone asks for the account first, the first run is behind it',()=>is(gate,{g:true,fs:false}));
  const early=await signIn(a,'first.run@example.no');
  t('nothing leaves the phone before the yes to a copy on the account; after it the copy is there',()=>is([early,COPIES()],[0,1]));
  const sp=await a.evaluate(()=>({cards:[...document.querySelectorAll('.fsp-card')].map(x=>x.dataset.k),go:document.querySelector('#fsp_go').getAttribute('aria-disabled'),
    links:[...document.querySelectorAll('.fs-legal a')].map(x=>x.getAttribute('href'))}));
  t('then the first screen: every sport to swipe, the gym first, nothing picked yet, terms and privacy',()=>{
    is([sp.cards[0],sp.cards.length>=20,sp.go],['gym',true,'true']);is(sp.links,['/terms.html','/privacy.html'])});
  await fspPast(a);
  const picked=await a.evaluate(()=>({sports:ST.profile.sports,picked:onboard().picked}));
  t('the gym picked is the profile\'s sport, and the gym\'s own first screen follows the history',()=>is(picked,{sports:['strength'],picked:true}));
  const home=await a.evaluate(()=>({on:document.querySelector('.fs-card[data-on="true"]').dataset.p,cards:document.querySelectorAll('.fs-card[data-p]').length,
    links:[...document.querySelectorAll('.fs-legal a')].map(x=>x.getAttribute('href')),sign:!!document.querySelector('.fs-sign')}));
  t('then the first screen: four programs, the first one chosen, terms and privacy, and no second sign-in',()=>
    is(home,{on:'fb3',cards:4,links:['/terms.html','/privacy.html'],sign:false}));
  /* a drawing has some 6 px of air at each side, so its box may pass the card by that and no more (24 Dec: it passed by 30) */
  const duo=await a.evaluate(()=>{const c=document.querySelector('.fs-card[data-p="fb3"]'),r=c.getBoundingClientRect().right,f=[...c.querySelectorAll('.fs-pair .fs-fig')].map(x=>x.getBoundingClientRect()),
    plus=c.querySelector('.fs-pm button:last-child').getBoundingClientRect().bottom;return{n:f.length,over:Math.round(Math.max(...f.map(x=>x.right))-r),under:f.every(x=>x.top>=plus)}});
  t('with no sex answered both figures stand whole in the card: its edge cuts nobody\'s arm, and they start below the plus',()=>ok(duo.n===2&&duo.over<=6&&duo.under,JSON.stringify(duo)));
  await tap(a,'.fs-sex button:first-child');
  const more='.fs-card[data-p="fb3"] .fs-pm button:last-child';await tap(a,more);
  await tap(a,'#fsgo');
  const step=await a.evaluate(()=>[...document.querySelectorAll('.fs-sw [role=switch]')].map(b=>b.getAttribute('aria-checked')));
  t('step 1: the mesocycle is on, myo-reps and the regular training are off',()=>is(step,['true','false','false']));
  const sw=()=>a.evaluate(()=>[...document.querySelectorAll('.fs-sw [role=switch]')].map(b=>b.getAttribute('aria-checked')==='true'?1:0).join('')), seen=[];
  for(const i of [2,3,3,2,2,1,2]){await (await a.$$('.fs-sw [role=switch]'))[i-1].click();await a.waitForTimeout(150);seen.push(await sw())}
  t('one of the three always stands chosen: both ticks go together, the regular training clears them, clearing both brings it back',()=>
    is(seen,['110','001','001','010','001','100','110']));
  await a.reload({waitUntil:'load'});await a.waitForTimeout(700);
  const back=await a.evaluate(()=>({at:onboard().at,sw:[...document.querySelectorAll('.fs-sw [role=switch]')].map(b=>b.getAttribute('aria-checked')),n:fsRun(fsCur()).per,sex:ST.profile.sex}));
  t('closed and reopened: the same step, both ticks, four days and her mannequin',()=>is(back,{at:'tune',sw:['true','true','false'],n:4,sex:'f'}));
  const plain=await a.evaluate(()=>{fsFlip('reg');const P=fsRun(fsCur()),r={meso:fsMeso(),myo:fsMyo()};
    fsInfo('reg');const reg=document.querySelector('#scrim').textContent;closeSheet();fsInfo('myo');const my=document.querySelector('#scrim').textContent;closeSheet();fsFlip('meso');fsFlip('myo');return{r,reg:/sets/.test(reg),my:/adds work, it does not save time/.test(my)}});
  t('the (i) of the regular training says what happens to the sets, the one of myo-reps that they add work',()=>is(plain,{r:{meso:false,myo:false},reg:true,my:true}));
  await tap(a,'#fsnext');
  const goals=await a.evaluate(()=>[...document.querySelectorAll('.fs-goal')].map(b=>({n:b.querySelector('b').textContent.replace(/\u00a0/g,' '),w:b.querySelector('small').textContent,
    pic:b.querySelector('img').getAttribute('src'),drawn:b.querySelector('img').complete&&b.querySelector('img').naturalWidth>0})));
  t('step 2: three goals by their proper names, explained in brackets, on her mannequin',()=>is(goals,[
    {n:'Bulk',w:'(more muscle and strength)',pic:'img/goal/muscle-f.webp',drawn:true},{n:'Cut',w:'(less fat, muscle stays)',pic:'img/goal/lose-f.webp',drawn:true},
    {n:'Recomposition / Maintenance',w:'(less fat, more muscle, same weight)',pic:'img/goal/recomp-f.webp',drawn:true}]));
  await tap(a,'.fs-goal.g-lose');
  /* The date given before the account is already in the profile: never asked twice. Taken out here, because a phone can
     still be without one (its first run before it has signed in). */
  is(await a.evaluate(()=>BDAY()),'1990-05-01','the date given for the account is not in the profile');await a.evaluate(()=>{ST.profile.bday='';ST.profile.born=null;save();render()});
  await a.fill('#obn_h','170');await a.fill('#obn_w','70');await tap(a,'#fscount');
  const gap=await a.evaluate(()=>({at:onboard().at,say:document.querySelector('.fs-gap').textContent.length>0,ph:(curPhase()||{}).kind||null,draft:!!ST.draft,h:ST.profile.height}));
  t('without an age nothing is started: it says what is missing and keeps the rest',()=>{ok(gap.say,'says nothing');is([gap.at,gap.draft,gap.h],['foodbody',false,170]);ok(gap.ph!=='cut','a deficit began with no age')});
  await a.evaluate(()=>obnBday('1994-05-17'));await a.waitForTimeout(250);await tap(a,'#fscount');
  const go=await a.evaluate(()=>{const m=ST.mesos.find(x=>x.active);return{over:!onboardStep(),tpl:m&&m.tpl,days:m&&m.days.length,myo:m&&m.days.some(d=>d.slots.some(s=>s.tech&&s.tech.kind==='myo')),
    draft:!!(ST.draft&&ST.draft.entries.length),cut:(curPhase()||{}).kind,aim:ST.profile.aim}});
  t('one tap later the workout is open, the plan is on four days with myo-reps, and the cut has begun',()=>is(go,{over:true,tpl:'fb3',days:4,myo:true,draft:true,cut:'cut',aim:'lose'}));
  await a.reload({waitUntil:'load'});await a.waitForTimeout(700);
  const mid=await a.evaluate(()=>!!(ST.draft&&ST.draft.entries.length)&&!onboardStep());
  t('closed in the middle of it: the workout is still there and the first run does not come back',()=>is(mid,true));
  await finish(a);
  const done=await a.evaluate(()=>({scr:NAV.length&&NAV[NAV.length-1].screen,n:ST.sessions.length,keep:!!document.querySelector('#fskeep'),no:!!document.querySelector('#fsnot'),signed:signedIn()}));
  t('the first workout is saved, its own screen asks for no account and has one way on',()=>is(done,{scr:'fsdone',n:1,keep:false,no:true,signed:true}));
  await a.waitForTimeout(500);await a.evaluate(()=>syncNow(true));await a.waitForFunction(()=>!SYNCING,null,{timeout:20000});   // her workout is on the account
  t('no page error on her way',()=>ok(A.clean(),A.errors.join(' ; ')));
  const hers=await a.evaluate(()=>ST.sessions[0].id);
  await A.close();

  const E0=await fresh('uk'), e0=E0.page;
  await tap(e0,'#fsempty');
  const blank=await e0.evaluate(()=>({draft:!!ST.draft,n:ST.draft&&ST.draft.entries.length,picks:document.querySelectorAll('.fs-picks button').length,add:!!document.querySelector('#fsadd'),plan:ST.mesos.length}));
  t('«Пусте тренування»: straight into it, four common exercises to tap, no plan made and nothing asked',()=>is(blank,{draft:true,n:0,picks:4,add:true,plan:0}));
  await tap(e0,'.fs-picks button:first-child');
  await finish(e0);
  const kept=await e0.evaluate(()=>JSON.stringify(ST.sessions));
  t('…and it is saved',()=>is(JSON.parse(kept).length,1));
  await E0.close();

  /* A second phone, used without an account while that was still possible (that very workout is on it), then the same account. */
  const B=await fresh('uk',Object.assign(OUT(W),{onboarded:true,state:'ST.sessions='+kept+';'})), b=B.page;
  const his=JSON.parse(kept).map(x=>x.id);
  await signIn(b,'first.run@example.no',true);
  await b.waitForFunction(()=>ST.sessions.length===2,null,{timeout:15000}).catch(()=>{});
  const both=await b.evaluate(()=>ST.sessions.map(s=>s.id).sort());
  t('signing in to an account that has a workout keeps this phone\'s too: both are there',()=>is(both,[hers].concat(his).sort()));
  t('no page error on the second phone',()=>ok(B.clean(),B.errors.join(' ; ')));
  await B.close();

  /* ---------- 3. what must not get weaker ---------- */
  const C=await fresh('uk'), c=C.page;
  const y=new Date().getFullYear()-17;
  await tap(c,'#fsgo');await tap(c,'#fsnext');await tap(c,'.fs-goal.g-lose');
  await c.evaluate(()=>{ST.profile.sex='m';onboard().sexAns=true;save();render()});
  await c.evaluate(d=>obnBday(d),y+'-01-01');await c.waitForTimeout(250);await tap(c,'#scrim .k-btn.primary');   // a date under 18 is read back first
  const stop17=await c.evaluate(()=>[!!document.querySelector('[data-age="under"]'),!!ST.draft]);
  t('at 17 the app stops at the 18+ screen and starts nothing',()=>is(stop17,[true,false]));
  await c.evaluate(()=>{window.ageBlocked=()=>false;render()});   // the calmer limits under that screen still hold by themselves
 
  await c.fill('#obn_h','178');await c.fill('#obn_w','80');await tap(c,'#fscount');
  const young=await c.evaluate(()=>({draft:!!ST.draft,kind:(curPhase()||{}).kind}));
  t('at 17, «Сушка» starts the workout and no deficit: his phase is maintenance',()=>is(young,{draft:true,kind:'maintain'}));
  await C.close();
  /* Ivan, 23 Dec, of the goal asked twice: «нічого зайвого бути не має. Дублікатів також». "Build me a plan" asks it once,
     and every answer leads where it led with two questions: the days advised, the program, the phase. The table is the
     answers of the flow before the change (656ed3cd4), where all 648 combinations of sex, goal, days and place were
     compared with this one: a barbell takes full body up to 3 days, upper / lower up to 5, push / pull / legs on 6. */
  const Q=await fresh('uk'), q=Q.page;
  const W5=await q.evaluate(async()=>{
    const clean=JSON.stringify(ST), out={}, bar=()=>document.querySelectorAll('.fs-prog i.on').length+'/'+document.querySelectorAll('.fs-prog i').length;
    const by=(sel,re)=>[...document.querySelectorAll(sel)].find(b=>re.test(b.getAttribute('onclick'))).click(), skip=()=>document.querySelector('.fs-foot button').click();
    for(const [g,n,pl] of [['muscle',4,'big'],['lose',6,'garage'],['recomp',3,'street'],['strong',5,'small'],['health',0,'home'],['',0,'big']]){
      ST=JSON.parse(clean);ST.profile.sex='f';onboard().sexAns=true;NAV=[];render();
      const bars=[], ats=[], see=()=>{bars.push(bar());ats.push(onboard().at)};
      by('.fs-quiet button',/'goal'/);see();const tiles=document.querySelectorAll('.fs-goal').length;
      await Promise.all([...document.querySelectorAll('.fs-gi')].map(x=>x.decode()));
      g?by('.fs-goal',new RegExp("'"+g+"'")):skip();see();const adv=+document.querySelector('.fs-row.adv .fs-num').textContent;
      n?by('.fs-row',new RegExp(','+n+'\\)')):skip();see();
      by('.fs-row',new RegExp("'"+pl+"'"));see();by('.lk-foot button',/^obnGo\('tune'\)$/);see();document.querySelector('#fsnext').click();see();
      if(onboard().at==='food'){by('.fs-goal',/'lose'/);see()}
      const back=[];for(const a of ats.slice(0,-1).reverse()){document.querySelector('.fs-back').click();back.push(onboard().at===a)}
      obnGo('foodbody');ST.profile.height=170;ST.profile.bday='1990-01-01';ST.profile.born=1990;addBW(70);save();render();document.querySelector('#fscount').click();
      const m=ST.mesos.find(x=>x.active);
      out[g||'skipped']={tiles,adv,ats:ats.join(' '),bars:bars.join(' '),back:back.every(Boolean),tpl:m.tpl,days:m.days.length,phase:(curPhase()||{}).kind,aim:ST.profile.aim};
    }
    return out});
  const five=(adv,tpl,days,phase,aim)=>({tiles:5,adv,ats:'goal days place exact tune foodbody',bars:'1/6 2/6 3/6 4/6 5/6 6/6',back:true,tpl,days,phase,aim});
  t('the goal was asked twice on the way of «Склади мені план»: five goals once, then the body, the steps counted as they are, "A little more exact" passed, and Back through each',()=>is(
    {muscle:W5.muscle,lose:W5.lose,recomp:W5.recomp,strong:W5.strong,health:W5.health},
    {muscle:five(3,'ul4',4,'bulk','muscle'),lose:five(3,'ppl6',6,'cut','lose'),recomp:five(3,'yard3',3,'maintain','recomp'),
     strong:five(3,'ul4',5,'maintain','strong'),health:five(2,'bw3',2,'maintain','health')}));
  t('a goal passed there is asked at the food step, and only there',()=>is(W5.skipped,Object.assign(five(2,'fb3',2,'cut','lose'),
    {ats:'goal days place exact tune food foodbody',bars:'1/6 2/7 3/7 4/7 5/7 6/7 7/7'})));
  const short=await q.evaluate(()=>{ST.mesos=[];ST.draft=null;ST.profile.aim='';onboard().done=false;onboard().ask='yes';NAV=[];obnGo('welcome');
    document.querySelector('#fsgo').click();const a=[onboard().at,document.querySelectorAll('.fs-prog i').length];document.querySelector('#fsnext').click();
    return a.concat(onboard().at,document.querySelectorAll('.fs-goal').length)});
  t('from the first screen the goal is still asked after how the plan is run, three goals of three steps',()=>is(short,['tune',3,'food',3]));
  t('no page error on the way of the questions',()=>ok(Q.clean(),Q.errors.join(' ; ')));
  await Q.close();
  /* Ivan, 22 Dec: «якщо я хочу ходити там 5 днів на тиждень, але займатися full body» — and a week short of minutes */
  const G=await fresh('en'), g=G.page;
  const full=await g.evaluate(()=>[4,5].map(n=>OB_RUN_MINS.map(m=>{const R=obRun('fb3',n,m);return R.split+'|'+[...new Set(R.days.map(d=>tr(dayBare(d.name)).replace(/ [A-E]$/,'')))].join()})).flat());
  t('full body on 4 and 5 days is called full body, at every session length',()=>is([...new Set(full)],['|Full body']));
  const pair=await g.evaluate(()=>{const R=obRun('ul4',4,75), i=R.days.findIndex(d=>d.slots.some(s=>s.ss));
    if(i<0)return{none:true};
    const m=startPlan({name:'x',days:obRunDays(R,false),run:'meso',weeks:R.weeks,startRIR:3,endRIR:0,kind:'library',tpl:'ul4'}).meso;
    fsEnd();beginDay(m,i,1);render();
    return{want:R.days[i].slots.filter(s=>s.ss).map(s=>s.exId),got:ST.draft.entries.filter(e=>e.ss).map(e=>e.exId),tags:document.querySelectorAll('.sstag').length}});
  t('two movements paired to fit the minutes reach the workout as a superset, marked as one',()=>{is(pair.got,pair.want);is([pair.want.length,pair.tags],[2,2])});
  await G.close();
  /* Ivan's screen, 22 Dec: with no sex chosen the two mannequins stood over the program's name and days */
  for(const lang of ['uk','en'])for(const [w,h] of [[375,667],[390,664],[390,844],[430,739],[430,932]]){
    const K=await boot({lang,seed:'none',onboarded:false,page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}});
    const bad=await K.page.evaluate(async()=>{await document.fonts.ready;const out=[];
      for(const id of Object.keys(OB_RUN).reduce((l,k)=>l.concat(OB_RUN[k]),[]).filter((x,i,l)=>l.indexOf(x)===i)){
        viewSet('start.place',Object.keys(OB_RUN).find(k=>OB_RUN[k].indexOf(id)>=0));viewSet('start.prog',id);onboard().at='tune';NAV=[];render();window.scrollTo(0,0);
        const r=document.createRange();r.selectNodeContents(document.querySelector('.fs-mini>div'));
        const text=Math.max(...[...r.getClientRects()].map(x=>x.right)), figs=[...document.querySelectorAll('.fs-mini .fs-fig')].map(x=>x.getBoundingClientRect().left);
        const last=[...document.querySelectorAll('.fs-sw')].pop().getBoundingClientRect().bottom, foot=document.querySelector('.fs-stick').getBoundingClientRect().top;
        if(figs.length!==2||text>Math.min(...figs))out.push(id+' text '+Math.round(text)+' figures '+figs.map(Math.round));
        if(last>foot)out.push(id+' the last card ends at '+Math.round(last)+' under the button at '+Math.round(foot))}
      return out});
    t('the two mannequins stand clear of the program\'s name and all three cards stand above the button, '+lang+' '+w+'x'+h,()=>is(bad,[]));
    await K.close();
  }
  /* the first run kept an older, paler mannequin of its own after the rest of the app had moved to the graphite one */
  /* no service worker here: what it fetches passes by the route and the request events below */
  const NOSW=Object.assign({serviceWorkers:'block'},PHONE), files=[];
  const M=await boot({lang:'uk',seed:'none',onboarded:false,page:NOSW,wire:q=>q.on('request',x=>{const f=new URL(x.url()).pathname;if(f.startsWith('/img/body/'))files.push(f)})});
  const figs=await M.page.evaluate(async()=>{
    const out={};
    for(const [n,at] of [['home','welcome'],['plan','tune']]){
      onboard().at=at;NAV=[];render();
      for(let i=0;i<50&&document.querySelector('[data-bpl]');i++)await new Promise(r=>setTimeout(r,100));
      out[n]=[...document.querySelectorAll('.fs-fig')].map(x=>x.matches('.bplmap:not(.bplstill)')&&!!x.querySelector('[data-k$=" base"]'));
      out[n+'Lit']=[...document.querySelectorAll(n==='home'?'.fs-card[data-p="fb3"] .fs-fig':'.fs-mini .fs-fig')].map(x=>!!x.querySelector('[data-k="front chest-m"]'));
    }
    return out});
  t('every figure of the first run is the app\'s graphite one, his and hers, with the chest of «Все тіло» lit; the older picture is not even fetched',()=>{
    is([...new Set(figs.home.concat(figs.plan))],[true]);is([figs.homeLit,figs.planLit],[[true,true],[true,true]]);
    is(files.filter(x=>/\/(wo)?man\.webp$/.test(x)),[]);['man','woman'].forEach(k=>ok(files.some(x=>x.includes('front-'+k)),'no '+k))});
  await M.close();
  const S=await boot({lang:'uk',seed:'none',onboarded:false,page:NOSW,wire:q=>q.route('**/img/body/**',r=>r.abort())});
  const L=await fresh('uk');
  const where=async p=>{const o={};for(const at of ['welcome','tune'])o[at]=await p.evaluate(async([at,sel])=>{onboard().at=at;NAV=[];render();window.scrollTo(0,0);await document.fonts.ready;
    for(let i=0;i<20&&document.querySelector('[data-bpl]');i++)await new Promise(r=>setTimeout(r,100));
    return[...document.querySelectorAll(sel)].map(x=>{const r=x.getBoundingClientRect();return[x.classList.contains('bplstill'),Math.round(r.left),Math.round(r.top),Math.round(r.width)]})},
    [at,at==='tune'?'.fs-mini .fs-fig':'.fs-card[data-p="fb3"] .fs-fig']);return o};
  const still=await where(S.page), drawn=await where(L.page);
  t('with no picture yet her silhouette and his stand exactly where the figures will, not one on top of the other',()=>['welcome','tune'].forEach(k=>{
    is([still[k].map(x=>x[0]),drawn[k].map(x=>x[0])],[[true,true],[false,false]],k);
    is(still[k].map(x=>x.slice(1)),drawn[k].map(x=>x.slice(1)),k);ok(still[k][1][1]-still[k][0][1]>30,k+': on top of each other')}));
  await S.close();await L.close();
  const E=await boot({lang:'uk',page:PHONE});
  const old=await E.page.evaluate(()=>({step:onboardStep(),fs:!!document.querySelector('.fs'),blank:(beginEmpty(),!!document.querySelector('.fs-blank')),first:onboard().first===true}));
  t('a person who already uses the app sees none of it',()=>is([old.fs,old.first,!old.step,old.blank],[false,false,true,false]));
  await E.close();

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
