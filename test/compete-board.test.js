/* OVERHUMAN — friend competitions end to end: the running app on phones,
   talking to the REAL Worker over the real schema (test/worker-harness.js).

   Ivan, 20 Dec, on the weekly plan reaching friends: «Лише за згодою.» The
   board ranks everyone by how much of their own week is done; a person's goal
   is their plan only if they said yes, otherwise their usual week, and the
   board says which.

   WHAT THIS CHECKS
     1. the board opens from the Friends tab and Back returns there; Compare
        opens from a friend's profile and Back returns to the profile;
     2. yes on the consent card: the answer is kept as a value with `at`, the
        server records the consent and holds this week's plan, the card does
        not come back after a reload, and a friend's board reads the plan;
     3. the board with mixed rows: my row measured by my plan, a friend who
        never agreed by the usual week, and that row says so;
     4. withdrawing in Settings → Privacy deletes the plan on the server and
        the friend no longer gets it;
     5. «Не зараз» on another phone: kept as 'no', no plan is ever sent, the
        server holds nothing, and after a reload the card is not asked again.

   If Playwright is missing it says so and exits 0. */
const {boot}=require('./probe.js');
const H=require('./worker-harness.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

async function wire(page,W,calls){
  await page.route('**/api/**',async function(route){
    const q=route.request(), u=new URL(q.url());
    const init={method:q.method(),headers:q.headers()};
    const body=q.postData(); if(body!=null&&!/^(GET|HEAD)$/.test(init.method))init.body=body;
    calls.push(init.method+' '+u.pathname+(body?' '+body:''));
    const res=await W.fetchRaw(new Request('https://overhuman.app'+u.pathname+u.search,init));
    const hdr={}; res.headers.forEach((v,k)=>{hdr[k]=v});
    await route.fulfill({status:res.status,headers:hdr,body:Buffer.from(await res.arrayBuffer())});
  });
}
const SIGNIN=u=>`CL().token=${JSON.stringify(u.token)};CL().user={handle:${JSON.stringify(u.handle)},name:${JSON.stringify(u.handle)}};`;
const rows=(W,h)=>W.DB.db.prepare("SELECT p.week,p.sets,p.sessions FROM compete_plan p JOIN users u ON u.id=p.user_id WHERE u.handle=?").all(h);
/* a click on a control that has stopped moving (probe.tap needs a touch context) */
const press=async(P,sel)=>{await P.settled();await P.page.click(sel);await P.settled()};
const until=(page,fn,arg)=>page.waitForFunction(fn,arg,{timeout:15000});

(async function(){
  const W=await H.boot();
  const ivan=W.user('ivan','Ivan'), masha=W.user('masha','Masha'), olena=W.user('olena','Olena'), taras=W.user('taras','Taras'), iryna=W.user('iryna','Iryna');
  const friends=async(a,b)=>{await W.call('POST','friends/request',{handle:b.handle},a);await W.call('POST','friends/respond',{handle:a.handle,accept:true},b)};
  for(const f of [masha,olena,taras,iryna])await friends(ivan,f);
  await friends(olena,masha);
  /* Masha trains every week and never agreed to share a plan: 8, 15 and 22 days
     ago fall in three different weeks before this one, whatever today is, so her
     usual week (domain/compete.js cpUsual, at least 2 weeks of 4) exists.
     The days are the phone's own calendar days, as the app writes them: a UTC
     date is still Sunday for the first hour or two of a Monday in Oslo, so
     "today" would have been seeded into last week (red at 00:08 on 21 Dec). */
  const day=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const bench=w=>[{id:'s_bench_press',sets:3,rows:[{w:40,r:10,k:'w',pr:0},{w,r:5,k:'',pr:0},{w,r:5,k:'',pr:0},{w,r:5,k:'',pr:0}]}];
  for(const [i,n] of [[1,8],[2,15],[3,22]])
    await W.call('POST','workouts',{workouts:[{id:'m'+i,date:day(n),title:'Push',duration_min:60,volume_kg:1200,sets:3,payload:{exercises:bench(80)}}]},masha);
  /* Olena, Taras and Iryna trained today as well, so they hold the top three and
     Masha's row is drawn in the list under them, where each row names its measure. */
  for(const [k,u] of [['o',olena],['t',taras],['i',iryna]])for(const n of [0,8,15])
    await W.call('POST','workouts',{workouts:[{id:k+n,date:day(n),title:'Push',duration_min:60,volume_kg:1200,sets:3,payload:{exercises:bench(70)}}]},u);

  const lang='uk';
  const ac=[];
  const A=await boot({wire:pg=>wire(pg,W,ac),lang,seed:'lifter',state:SIGNIN(ivan)});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=A.page;

  /* 1. Friends tab → Competition → Back; a friend's profile → Compare → Back. */
  await p.evaluate(()=>{NAV=[];TAB='me';go('crew');setCrew('friends')});
  await until(p,()=>!!document.querySelector('.cp-entry'));
  await press(A,'.cp-entry');
  await until(p,()=>!!document.querySelector('.cp-root'));
  const opened=await A.value("NAV.map(x=>x.screen).join(',')");
  await p.evaluate(()=>navBack());
  await A.settled();
  const backTo=await A.value("({nav:NAV.map(x=>x.screen).join(','),board:!!document.querySelector('.cp-root'),entry:!!document.querySelector('.cp-entry')})");
  t('the board opens from the Friends tab and Back returns to it',function(){
    ok(/compete$/.test(opened),'opened '+opened);
    is(backTo,{nav:'crew',board:false,entry:true});
  });
  await p.evaluate(()=>{go('friend',{handle:'masha'});render()});
  await until(p,()=>!!document.querySelector('.cp-vsentry'));
  await press(A,'.cp-vsentry');
  await until(p,()=>NAV.length&&NAV[NAV.length-1].screen==='vs'&&!!document.querySelector('.cp-vr'));
  const vs=await A.value("[...document.querySelectorAll('.cp-vr .cp-v')].map(e=>e.textContent)");
  /* «Я бачу тільки bench press, back squat, deadlift, overhead press, barbell row» (Ivan, 23 Dec): what only one of the two has done was nowhere */
  const all=await p.evaluate(()=>{const was=CPVS.data.best,n=()=>[...document.querySelectorAll('.cp-vr b')].map(e=>e.textContent),out={};
    CPVS.data.best=was.concat([['s_hip_thrust',140],['x_her_own',20]]);render();out.before=n();document.querySelector('.cp-vsall').click();out.after=n();document.querySelector('.cp-vsall').click();out.again=n();out.name=cpExName('s_hip_thrust');CPVS.data.best=was;render();return out});
  t('"Show all lifts" opens the ones only one of the two has, and folds them back; an unknown id is never shown',function(){
    ok(!all.before.includes(all.name),'shown before the tap');ok(all.after.includes(all.name),'not shown after the tap: '+JSON.stringify(all.after));
    ok(!all.after.includes('x_her_own'),'a raw id reached the screen');is(all.again,all.before);
  });
  await p.evaluate(()=>navBack());
  await A.settled();
  const fromVs=await A.value("NAV[NAV.length-1].screen");
  t('Compare opens from the friend\'s profile with her heaviest working set, and Back returns to the profile',function(){
    ok(vs.includes('80'),'Masha\'s 80 kg bench is not on Compare: '+JSON.stringify(vs));
    ok(!vs.includes('40'),'a warm-up set reached Compare');
    is(fromVs,'friend');
  });

  /* 2. Yes on the card. */
  await p.evaluate(()=>{viewSet('compete.tab','plan');viewSet('compete.seen',addDays(weekStart(today()),-7));go('compete');render()});
  await until(p,()=>!!document.querySelector('.cp-ask'));
  const askBefore=await A.value('ST.settings.planShare');
  await press(A,".cp-ask .k-btn.primary, .cp-ask button[onclick=\"cpAsk('1')\"]");
  await until(p,()=>!document.querySelector('.cp-ask'));
  const saidYes=await A.value('ST.settings.planShare');
  /* the consent first, then the plan; wait for the plan to land on the server */
  for(let i=0;i<60&&!rows(W,'ivan').length;i++)await p.waitForTimeout(100);
  const plan=await A.value("(function(){const ws=weekStart(today());return{ws:ws,mine:cpMyPlan(ws)}})()");
  const held=rows(W,'ivan');
  const consent=W.DB.db.prepare("SELECT c.granted FROM consents c JOIN users u ON u.id=c.user_id WHERE u.handle='ivan' AND c.kind='plan'").get();
  t('yes is kept as a value with when it was said, the server records the consent and holds this week\'s plan',function(){
    ok(askBefore==null,'the card was shown with an answer already given');
    ok(saidYes&&saidYes.v==='yes'&&saidYes.at>0,'planShare '+JSON.stringify(saidYes));
    ok(consent&&consent.granted===1,'no consent on the server');
    ok(plan.mine&&plan.mine.s>0,'the seeded lifter has no planned sets this week: '+JSON.stringify(plan));
    const wk=held.find(r=>r.week===plan.ws);
    is(wk&&[wk.sets,wk.sessions],[plan.mine.s,plan.mine.n],'what the server holds for this week');
    ok(ac.findIndex(c=>/^POST \/api\/consents/.test(c))<ac.findIndex(c=>/^POST \/api\/compete\/plan/.test(c)),'the plan went before the consent');
  });
  const mashaSees=(await W.call('GET','compete',undefined,masha)).data;
  t('a friend\'s board reads the plan as sets and workouts, nothing more',function(){
    const iv=mashaSees.people.find(x=>x.handle==='ivan');
    is(iv.plan[plan.ws],{s:plan.mine.s,n:plan.mine.n});
  });

  /* 3. Mixed rows on Ivan's board, the whole list open. */
  await p.evaluate(()=>{viewSet('compete.all','1');render()});
  await until(p,()=>!!document.querySelector('.cp-rk'));
  const mixed=await A.value(`(function(){
    const r=cpPlanRows(cpPeople(),weekStart(today())), me=r.find(x=>x.me), m=r.find(x=>x.handle==='masha');
    const row=[...document.querySelectorAll('.cp-rk')].find(e=>e.textContent.includes('Masha'));
    return{me:me.wk.kind,masha:m.wk.kind,mashaGoal:m.wk.goal&&m.wk.goal.sets,label:t('compete.ofSetsUsual',{a:m.wk.done,n:m.wk.goal.sets}),
      row:row?row.querySelector('small').textContent:null,expl:document.querySelector('.cp-expl').textContent===t('compete.expl.plan')}})()`);
  t('mixed rows: mine is measured by my plan, Masha\'s by her usual week, and her row says so',function(){
    is([mixed.me,mixed.masha],['plan','usual']);
    is(mixed.mashaGoal,3,'her usual week: 3 working sets in each of the three weeks she trained, (3+3+3)/3 = 3');
    is(mixed.row,mixed.label,'her row does not say it is her usual week');
    ok(mixed.expl,'the line that says what % means is missing');
  });

  /* the card does not come back after a reload */
  await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
  await p.evaluate(()=>{go('compete');render()});
  await until(p,()=>!!document.querySelector('.cp-root .cp-rk, .cp-root .cp-pod'));
  const afterReload=await A.value("({ask:!!document.querySelector('.cp-ask'),v:ST.settings.planShare.v})");
  t('after a reload the answer is kept and the card is not shown again',function(){is(afterReload,{ask:false,v:'yes'})});

  /* 4. Withdraw in Settings → Access and privacy › Friends and visibility (the old Privacy panel's home since 21 Dec). */
  await A.sheet("setSheet();go('access')",'#view [onclick="cpShareSheet()"]');   // its row opens the switch in a sheet
  await press(A,'#view [onclick="cpShareSheet()"]');
  await until(p,()=>!!document.querySelector('#scrim [role=switch][aria-checked=true]'));
  await press(A,'#scrim [role=switch]');
  for(let i=0;i<60&&rows(W,'ivan').length;i++)await p.waitForTimeout(100);
  const off=await A.value("({v:ST.settings.planShare.v,at:ST.settings.planShare.at>0,sw:document.querySelector('#scrim [role=switch]').getAttribute('aria-checked')})");
  const mashaAfter=(await W.call('GET','compete',undefined,masha)).data.people.find(x=>x.handle==='ivan');
  t('withdrawing in Settings deletes the plan on the server; the friend no longer gets it',function(){
    is(off,{v:'no',at:true,sw:'false'});
    is(rows(W,'ivan'),[],'plan rows left on the server');
    is(mashaAfter.plan,{},'Masha still reads his plan');
  });
  t('no page errors on Ivan\'s phone',function(){ok(A.clean(),A.errors.join(' ; '))});
  await A.close();

  /* 5. «Не зараз» on Olena's phone. */
  const bc=[];
  const B=await boot({wire:pg=>wire(pg,W,bc),lang,seed:'lifter',state:SIGNIN(olena)});
  await B.page.evaluate(()=>{viewSet('compete.tab','plan');viewSet('compete.seen',addDays(weekStart(today()),-7));NAV=[{screen:'crew',params:{}}];TAB='me';go('compete');render()});
  await until(B.page,()=>!!document.querySelector('.cp-ask'));
  await press(B,".cp-ask button[onclick=\"cpAsk('0')\"]");
  await until(B.page,()=>!document.querySelector('.cp-ask'));
  await B.page.waitForTimeout(500);
  const no=await B.value('ST.settings.planShare');
  await B.page.reload({waitUntil:'load'});await B.page.waitForTimeout(700);
  await B.page.evaluate(()=>{go('compete');render()});
  await until(B.page,()=>!!document.querySelector('.cp-root .cp-rk, .cp-root .cp-pod, .cp-root .cp-me'));
  const noAfter=await B.value("({ask:!!document.querySelector('.cp-ask'),v:ST.settings.planShare.v,me:(function(){const r=cpPlanRows(cpPeople(),weekStart(today())).find(x=>x.me);return r.wk.kind})()})");
  t('«Не зараз»: kept as no with when, no plan is sent, the server holds none, and the card is not asked again',function(){
    ok(no&&no.v==='no'&&no.at>0,'planShare '+JSON.stringify(no));
    is(bc.filter(c=>/compete\/plan/.test(c)),[],'a plan was sent without consent');
    is(rows(W,'olena'),[],'plan rows on the server');
    is(noAfter.ask,false,'the card came back after a reload');
    is(noAfter.v,'no');
    ok(noAfter.me!=='plan','her own row is measured by a plan she did not share: '+noAfter.me);
  });
  t('no page errors on Olena\'s phone',function(){ok(B.clean(),B.errors.join(' ; '))});
  await B.close();

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the run: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
