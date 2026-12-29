/* OVERHUMAN — a goal has one name in the whole app (Ivan, 22 Dec: «Сушка, масонабір, рекомпозиція, підтримка. Воно
   повинно збігатися з тими цілями, які в нас є в стратегії»). Food said «Маса», the change of goal «набір маси» and
   «схуднення», the first run «Масонабір».

   1. The names a person reads on the first run's goal step are read again, off the drawn page, in Strategy, on the phase
      card and in its picker, in the wizard, the quick mesocycle, the block draft and the change of goal.
   2. Each goal is tapped in the first run, the app is reloaded, and Strategy shows the phase under the same name.

     node test/goal-names.test.js                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const PHONE={viewport:{width:390,height:844},isMobile:true,hasTouch:true};
/* Ivan's words, and the English beside them, written by hand */
const WANT={uk:{bulk:'Масонабір',cut:'Сушка',maintain:'Рекомпозиція / Підтримка'},en:{bulk:'Bulk',cut:'Cut',maintain:'Recomposition / Maintenance'}};
const TILE={bulk:'muscle',cut:'lose',maintain:'recomp'}, KINDS=['bulk','cut','maintain'];
const read=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s)].map(e=>e.textContent.replace(/\u00a0/g,' ').trim()),sel);
const tap=async(p,s)=>{await p.click(s);await p.waitForTimeout(250)};
const low=(o)=>KINDS.map(k=>o[k].toLowerCase());

(async()=>{
  for(const lang of['uk','en']){
    const W=WANT[lang], names=KINDS.map(k=>W[k]);

    /* ---------- the first run, and the phase it starts ---------- */
    for(const kind of KINDS){
      const F=await boot({lang,seed:'none',onboarded:false,state:"ST.onboard=Object.assign(ST.onboard||{},{at:'welcome'});",page:PHONE});
      if(!F){console.log('SKIP: playwright is not installed here');process.exit(0)}
      const p=F.page;
      await p.evaluate(()=>{ST.profile.sex='m';onboard().sexAns=true;save();render()});
      await tap(p,'#fsgo');await tap(p,'#fsnext');
      if(kind==='bulk'){const seen=await read(p,'.fs-goal b');t(lang+': the first run names the goals '+names.join(', '),()=>is(seen,names))}
      const tile=await p.evaluate(g=>document.querySelector('.fs-goal.g-'+g+' b').textContent.replace(/\u00a0/g,' ').trim(),TILE[kind]);
      await tap(p,'.fs-goal.g-'+TILE[kind]);
      await p.evaluate(()=>obnBday('1994-05-17'));await p.waitForTimeout(250);
      await p.fill('#obn_h','178');await p.fill('#obn_w','80');await tap(p,'#fscount');
      await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
      await p.evaluate(()=>{ST.draft=null;save();go('strategy')});await p.waitForTimeout(400);
      const got={kind:await p.evaluate(()=>curPhase().kind),strat:(await read(p,'.pgcard .pghead b'))[0]};
      t(lang+': «'+tile+'» tapped in the first run is the phase in Strategy, under the same name',()=>is(got,{kind,strat:tile}));
      await F.close();
    }

    /* ---------- everywhere else ---------- */
    const A=await boot({lang,seed:'lifter',page:PHONE}), a=A.page;
    await a.evaluate(()=>{obnBday('1990-05-17')});
    const see={};
    for(const kind of KINDS){
      await a.evaluate(k=>{NAV=[];startPhase({kind:k});save();ST.tab='food';render();},kind);
      const add=(where,v)=>{(see[where]=see[where]||[]).push(v)};
      add('the phase card on Food',(await a.evaluate(()=>{const d=document.createElement('div');d.innerHTML=phaseCard(null);return d.querySelector('b.sm').textContent.replace(/\u00a0/g,' ').trim()})));
      await a.evaluate(()=>go('strategy'));await a.waitForTimeout(250);
      add('Strategy, the program',(await read(a,'.pgcard .pghead b'))[0]);
      add('Strategy, the goal tile',(await read(a,'.stsct span:last-child')).map(x=>x.split(' · ')[0]).find(x=>names.includes(x))||null);
      await a.evaluate(()=>todaySheet());await a.waitForTimeout(200);
      add('today\'s numbers',await a.evaluate(()=>(/«([^»]+)»|“([^”]+)”/.exec(document.querySelector('#scrim').textContent.replace(/\u00a0/g,' '))||[]).slice(1).find(Boolean)||null));
      await a.evaluate(()=>closeSheet());
    }
    Object.keys(see).forEach(w=>t(lang+': '+w+' calls each goal what the first run calls it',()=>is(see[w],names)));

    await a.evaluate(()=>{NAV=[];phaseSheet()});await a.waitForTimeout(300);
    const pick=await read(a,'#seg-phkind [role=tab]');
    const fit=await a.evaluate(()=>[...document.querySelectorAll('#seg-phkind [role=tab]')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.querySelector('.k-slb').scrollHeight<=b.clientHeight));
    t(lang+': the phase picker offers the same three, all in view',()=>{is(pick.slice().sort(),names.slice().sort());is(fit,true,'fits its buttons:')});
    await a.evaluate(()=>{NAV=[];render();wizStart();SW.i=wizSteps().findIndex(s=>s.body===wizKind);wizDraw()});await a.waitForTimeout(300);
    const wiz=await read(a,'.choice[onclick*="\'kind\'"] b');
    t(lang+': the nutrition wizard offers the same three',()=>is(wiz.slice().sort(),names.slice().sort()));
    await a.evaluate(()=>{closeSheet();NAV=[];render()});
    const quick=await a.evaluate(()=>{mbGoalSheet();const r=[...document.querySelectorAll('#scrim .choice b')].map(e=>tr(e.textContent).replace(/\u00a0/g,' ').trim());closeSheet();return r});
    t(lang+': the eating goal of an own plan offers the same three',()=>is(quick.slice().sort(),names.slice().sort()));
    const draft=await a.evaluate(()=>{const d=document.createElement('div');d.innerHTML=viewPlanAsk({at:'goal'});return[...d.querySelectorAll('.fs-goal b')].map(e=>e.textContent.replace(/\u00a0/g,' ').trim())});
    t(lang+': "Build me a plan" offers the same three',()=>is(draft,names));
    const say=await a.evaluate(()=>['bulk','cut','maintain'].map(k=>gkName(k).replace(/\u00a0/g,' ')));
    t(lang+': a change of goal says the same words inside its sentence',()=>is(say,low(W)));
    t(lang+': no page error',()=>is(A.errors,[]));
    await A.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e.message));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
