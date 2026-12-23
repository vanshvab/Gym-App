/* OVERHUMAN — the two questions, walked
   What is trained, then how it is run: the first run and the same flow from
   the training tab, driven through the real interface.

   Every script of index.html is loaded, in the order the page loads them,
   into a context whose DOM is a handful of stand-ins. Nothing is rendered to
   pixels: a screen here is the HTML string the view returned, and a tap is
   the `onclick` of the button whose visible text was asked for, run as the
   browser would run it. So a button that is missing, renamed, or wired to a
   function that no longer exists fails here, which the domain tests — that
   never load ui/ — cannot see.

   What this does not check is how anything looks. That is done by eye, in a
   browser, at phone width.

     node test/flow.test.js
*/
const {SIGNBACK}=require('./probe.js');
const fs=require('fs'),path=require('path'),vm=require('vm');
const PUB=path.join(__dirname,'..','public');
const SCRIPTS=[...fs.readFileSync(path.join(PUB,'index.html'),'utf8').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);

/* One app, as a phone would hold it. `mem` is its storage: pass the same one
   again and the app starts as it would after being closed and reopened. */
function app(mem){
  mem=mem||{};
  const els={}, toasts=[];
  const el=id=>els[id]||(els[id]={id,innerHTML:'',textContent:'',value:'',style:{},className:'',
    classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},addEventListener(){},
    remove(){},appendChild(){},scrollIntoView(){},focus(){},
    querySelectorAll(){return[]},querySelector(){return null}});
  const REAL=['view','barTitle','barSub','tabbar'];
  const document={
    querySelector:s=>s[0]==='#'&&REAL.indexOf(s.slice(1))>=0?el(s.slice(1)):null,
    querySelectorAll:()=>[],addEventListener(){},hidden:false,activeElement:null,
    documentElement:el('html'),
    body:{appendChild(n){if(/^island/.test(n.className))toasts.push(n.msg);if(n.id==='scrim')els.scrim=n},classList:{add(){},remove(){},toggle(){}}},
    createElement:()=>{const n=el('n'+Math.random());n.remove=()=>{if(els.scrim===n)delete els.scrim};return n}};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Map,Set,Promise,parseFloat,parseInt,isNaN,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document,window:{scrollTo(){},scrollY:0,addEventListener(){}},
    /* These tests read the Ukrainian copy, so the stand-in device speaks it.
       English is the app's default now, and an empty navigator gets English —
       which is correct behaviour and made every assertion here fail. */
    navigator:{languages:['uk-UA'],language:'uk-UA'},
    setInterval(){},setTimeout(){},clearTimeout(){},fetch:()=>Promise.reject(new Error('offline'))};
  vm.createContext(ctx);
  SCRIPTS.forEach(f=>vm.runInContext(fs.readFileSync(path.join(PUB,f),'utf8'),ctx,{filename:f}));
  const js=code=>vm.runInContext(code,ctx);
  js(SIGNBACK+'save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js)
  const text=h=>h.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  const screen=()=>els.view.innerHTML+(els.scrim?els.scrim.innerHTML:'');
  const buttons=()=>[...screen().matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map(m=>({
    label:text(m[2]),on:(/\bonclick="([^"]*)"/.exec(m[1])||[])[1]||'',checked:/aria-checked="true"/.test(m[1])}));
  const A={
    mem,js,toasts,
    get st(){return js('ST')},
    get view(){return text(els.view.innerHTML)},
    get html(){return els.view.innerHTML},
    get sub(){return els.barSub.textContent},
    get tabs(){return els.tabbar.style.display!=='none'},
    get top(){return js('NAV.length?NAV[NAV.length-1].screen:null')},
    buttons,
    has:label=>buttons().some(b=>b.label.indexOf(label)>=0),
    checked:()=>buttons().filter(b=>b.checked).map(b=>b.label),
    /* Tap the button whose text starts with `label`. Exactly one must. */
    tap(label){
      const hit=buttons().filter(b=>b.label.indexOf(label)===0);
      if(!hit.length)throw new Error('no button "'+label+'" on '+(A.top||'the tab')+': '+buttons().map(b=>b.label.slice(0,28)).join(' | '));
      if(hit.length>1&&!hit.every(b=>b.on===hit[0].on))throw new Error(hit.length+' buttons start with "'+label+'"');
      if(!hit[0].on)throw new Error('"'+label+'" has no onclick');
      js(hit[0].on);
      if(A.view.indexOf('Не вдалось показати екран')>=0)throw new Error('after "'+label+'" the screen could not be drawn: '+A.view.slice(-120));
      return A;
    },
    /* Type into the field with this id: its oninput, then its onchange. */
    type(id,value){
      const m=new RegExp('<(?:input|textarea)\\b[^>]*\\bid="'+id+'"[^>]*>').exec(screen());
      if(!m)throw new Error('no field #'+id);
      ['oninput','onchange'].forEach(ev=>{const h=new RegExp('\\b'+ev+'="([^"]*)"').exec(m[0]);
        if(h){ctx.__v=value;js('(function(){'+h[1]+'}).call({value:__v})')}});
      return A;
    }
  };
  return A;
}

/* "Build your own" now asks four questions before the editor: how the plan
   runs, its name, the phase it belongs to, and how many days. These tests
   are about what happens AFTER that, so they answer it the way a person
   would and go on. The quick start has its own test below. */
function ownPlan(a,o){
  o=o||{};
  a.tap(o.label||'Свій план');
  a.js('MQ.run="'+(o.run||'meso')+'";MQ.goal="'+(o.goal||'bulk')+'";MQ.per='+(o.per||1));
  a.js('mqApply()');
}


let pass=0,fail=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}

/* A new lifter at "what is trained": the first screen's "I have a program" (the first run of 22 Dec, Ivan's A2;
   its own walk is test/first-run.test.js). The step counter in the bar is gone with the steps it counted. */
function atWhat(){
  const a=app();
  is([a.tabs,a.st.onboard.done],[false,false]);
  a.tap('Маю програму');is(at(a),'own');
  return a;
}
const at=a=>a.st.onboard.at;
/* The plan the app ends up on. */
const plan=a=>a.st.mesos.find(m=>m.active)||null;
/* On the training tab, with a plan: its week is drawn and a day can be opened. */
function usable(a,tag){
  const m=plan(a);
  ok(m,tag+': there is an active plan');
  is([a.st.onboard.done,a.top,a.tabs],[true,null,true],tag+': first run over, on the tab, tab bar back');
  ok(a.has('D1')&&a.has('План і обʼєм')&&a.has('Інша програма'),tag+': the training tab is drawn');
  ok(a.view.indexOf('Крок')<0&&a.sub.indexOf(m.name)===0,tag+': the bar names the plan, got "'+a.sub+'"');
  a.tap('D1');
  is(a.top,'log',tag+': the first day opens in the logger');
  ok(a.st.draft&&a.st.draft.mesoId===m.id&&a.st.draft.week===1,tag+': a workout of week 1');
  ok(a.view.indexOf('RIR '+a.js('rirFor(ST.mesos.find(m=>m.active),1)'))>=0,tag+': the logger shows the week’s reserve');
  a.js('ST.draft=null;NAV=[];render()');
  return m;
}

t('the first question offers what to train, twice — and no way of running it among the choices',()=>{
  const a=atWhat();
  ok(a.view.indexOf('Що тренуємо?')>=0,'the question');
  ok(!a.tabs,'no tab bar on the first run');
  const cards=a.buttons().map(b=>b.label);
  is(cards.filter(l=>/^(Готова програма|Свій план)/.test(l)).length,2,'two choices');
  ok(!cards.some(l=>/RP|Мезоцикл|мезоцикл|Блок/.test(l.split(' ').slice(0,4).join(' '))),'no mesocycle offered as a third kind of plan: '+cards.join(' | '));
  ok(cards.some(l=>/^Перенести програму/.test(l)),'a plan from elsewhere can be brought in: '+cards.join(' | '));
  is(cards.length,6,'back, two choices, bringing one in, the history, the way past — nothing else: '+cards.join(' | '));
  ok(a.has('Пізніше — покажи застосунок'),'the way past is still there');
  ok(a.view.indexOf('Твої плани')<0,'nobody on a first run has plans of their own');
});

t('first run, ready program, mesocycle: the advice is chosen already and explained next to the plan',()=>{
  const a=atWhat();
  a.tap('Готова програма');is([a.top,at(a)],['lib','own']);
  ok(a.view.indexOf('Новий мезоцикл')<0,'the library has one face');
  a.tap('Верх / низ');is(a.top,'prog');
  ok(!a.has('Задати тижні й RIR самому'),'weeks and RIR are no longer a button on the program');
  a.tap('Обрати цю програму');
  is([a.top,at(a)],['run','own'],'how it is run is a step of its own');
  ok(a.view.indexOf('Як вести цей план?')>=0);
  /* the plan is on the screen */
  is(a.js('document.querySelector("#view").innerHTML.match(/id="run_name" value="([^"]*)"/)[1]'),'Верх / низ');
  ok(a.view.indexOf('4 дні · вправ:')>=0&&a.view.indexOf('D4')>=0,'its days are listed');
  /* the default, and why */
  is(a.checked().length,1);ok(a.checked()[0].indexOf('Мезоцикл Радимо')===0,'the mesocycle is chosen when the screen opens: '+a.checked());
  ok(a.view.indexOf('Що таке мезоцикл і навіщо розвантаження')>=0,'the explanation is here');
  ok(a.view.indexOf('Renaissance Periodization')>=0&&a.view.indexOf('Чому радимо його.')>=0,'and the reason for the advice');
  ok(a.has('Просто тренуватись'),'the other choice is in plain sight');
  ok(a.has('Пізніше — покажи застосунок'),'and so is the way past');
  const weeks=a.js('rampForecast(RUN.days).weeks');
  a.tap('Почати мезоцикл');
  const m=usable(a,'library/meso');
  is([m.plain,m.kind,m.tpl,m.weeks,m.rirs],[undefined,'library','ul4',weeks,a.js('rirSchedule('+weeks+',3,0)')]);
  /* The week strip is shown, not tapped (weeks only go forward), so it is read off the markup. */
  ok(/<b>DL<\/b>/.test(a.html),'the deload is on the week strip');
  is(a.st.planDraft,null,'no draft left behind');
  is(a.toasts.slice(-1),['Мезоцикл розпочато']);
});

t('first run, a focus program, simply: the other choice says what it keeps and what it gives up',()=>{
  const a=atWhat();
  a.tap('Готова програма').tap('Руки').tap('Обрати цю програму');
  is(a.top,'run');
  a.tap('Просто тренуватись');
  ok(a.checked()[0].indexOf('Просто тренуватись')===0&&a.checked().length===1,'chosen');
  ok(a.view.indexOf('Що означає «просто тренуватись»')>=0);
  ['Що лишається.','Чого немає.','Тижня розвантаження в розкладі немає','сети на наступний тиждень додаються або ні','наступне її тренування буде легким']
    .forEach(s=>ok(a.view.indexOf(s)>=0,'says: '+s));
  ok(a.view.indexOf('Що таке мезоцикл і навіщо')<0,'one explanation at a time');
  ok(!a.has('Задати тижні й RIR самому'),'no block, no weeks to set');
  a.tap('Мезоцикл');ok(a.view.indexOf('Що таке мезоцикл')>=0,'and back again, nothing is hidden');
  a.tap('Просто тренуватись').tap('Почати без блоку');
  const m=usable(a,'focus/plain');
  is([m.plain,m.tpl,m.focus,m.weeks,m.rirs,m.name],[true,'uls','arms',1,[2],'Фокус · Руки']);
  ok(!a.has('DL'),'no deload on the strip');
  ok(/Тиждень 1 · RIR 2$/.test(a.sub),'the bar counts no "out of": '+a.sub);
  is(a.toasts.slice(-1),['План розпочато']);
  /* where the plan is looked at, the way to the other choice is kept open */
  a.tap('План і обʼєм');ok(a.view.indexOf('Без блоку')>=0);
  a.tap('Почати на цьому плані мезоцикл');
  is(a.top,'run');ok(a.checked()[0].indexOf('Мезоцикл')===0);
});

t('first run, own plan from nothing, mesocycle with weeks and RIR set by hand',()=>{
  const a=atWhat();
  ownPlan(a);is([a.top,at(a)],['mesoNew','own']);
  ok(a.view.indexOf('Тижнів росту')<0&&a.view.indexOf('RIR на старті')<0,'the builder asks what, not how');
  a.tap('Далі: як вести план');
  is(a.top,'mesoNew','an empty plan does not go on');is(a.toasts.slice(-1),['Додай хоча б одну вправу']);
  a.type('mb_name','CUT MESO2');
  a.js("mbAdd(0,'s_bench_press');mbAdd(0,'s_barbell_row');MB.days.push({name:'День 2',slots:[]});mbAdd(1,'s_back_squat')");
  a.tap('Далі: як вести план');
  is([a.top,at(a)],['run','own']);
  ok(a.view.indexOf('2 дні · вправ: 3')>=0,'the plan just built is what the question is about');
  /* back loses nothing */
  a.tap('‹ Назад');is(a.top,'mesoNew');
  is(a.js('MB.days.map(d=>d.slots.length)'),[2,1]);is(a.js('MB.name'),'CUT MESO2');
  a.tap('Далі: як вести план');
  a.tap('Задати тижні й RIR самому');
  ok(a.view.indexOf('Тижнів росту')>=0&&a.view.indexOf('Довжина блоку')>=0,'the three fields and the reason for the length');
  const fields=a.html.slice(a.html.indexOf('class="fieldrow"'));
  const ids=[...fields.matchAll(/<input type="number"[^>]*oninput="RUN\.(\w+)=/g)].map(m=>m[1]).slice(0,3);
  is(ids,['weeks','startRIR','endRIR']);
  a.type('run_weeks','5');a.js('RUN.startRIR=2;RUN.endRIR=1;runDerived()');
  ok(a.view.indexOf('2 → 2 → 2 → 1 → 1')>=0||a.view.indexOf(a.js('rirSchedule(5,2,1).join(" → ")'))>=0,'the schedule on screen follows the fields');
  a.tap('Почати мезоцикл');
  const m=usable(a,'own/meso');
  is([m.name,m.plain,m.kind,m.tpl,m.weeks,m.rirs,m.days.length],['CUT MESO2',undefined,'custom',null,5,a.js('rirSchedule(5,2,1)'),2]);
  is(a.st.planDraft,null,'the draft became the plan');
});

t('first run, own plan, simply',()=>{
  const a=atWhat();
  ownPlan(a);
  a.js("mbAdd(0,'s_lat_pulldown')");
  a.tap('Далі: як вести план').tap('Просто тренуватись').tap('Почати без блоку');
  const m=usable(a,'own/plain');
  is([m.name,m.plain,m.kind,m.weeks,m.rirs],['Мій план',true,'custom',1,[2]],'an unnamed plan gets a name, not a refusal');
});

t('the first run can be left at every step, and going back never strands anyone',()=>{
  /* later, from the first question */
  let a=atWhat();a.tap('Пізніше — покажи застосунок');
  is([a.st.onboard.done,a.st.mesos.length,a.tabs,a.top],[true,0,true,null]);
  /* With no plan the first run ends on Health, the first tab (Ivan, 15 Dec:
     «Згоден з тобою»; test/onboard-skip-tab.test.js). Sport is one tap of the
     tab bar away, and there it stands with no plan and says how to get one. */
  is(a.js('TAB'),'health','skipping the plan lands on Health');
  a.js("setTab('train')");
  ok(a.view.indexOf('З чого почнемо')>=0&&a.has('Обрати готову програму'),'the tab stands with no plan and says how to get one');
  a.tap('Обрати готову програму');is(a.top,'lib','the ready programmes are one tap away, not the same three choices again');
  a.tap('‹ Назад');is([a.top,a.js('TAB')],[null,'train']);

  /* later, from the second question */
  a=atWhat();a.tap('Готова програма').tap('Все тіло').tap('Обрати цю програму').tap('Пізніше — покажи застосунок');
  is([a.st.onboard.done,a.st.mesos.length,a.tabs,a.top,a.st.planDraft],[true,0,true,null,null]);

  /* back, all the way down and up again */
  a=atWhat();a.tap('Готова програма').tap('Штовхай / тягни / ноги').tap('Обрати цю програму');
  a.tap('‹ Назад');is(a.top,'prog');is(a.js('RUN'),null);is(a.st.planDraft,null,'looking is not building: no draft');
  a.tap('‹ Назад');is(a.top,'lib');
  a.tap('‹ Назад');is([a.top,at(a)],[null,'own']);
  ok(a.has('Пізніше — покажи застосунок')&&!a.st.onboard.done,'at the first question again, still in the first run');
  a.js("obnGo('welcome',-1)");ok(a.has('Пусте тренування'),'and back to the first screen');

  /* a plan half built, left for later: kept, found again, and its answer to "how" with it */
  a=atWhat();ownPlan(a);
  a.js("mbAdd(0,'s_bench_press')");
  a.tap('Далі: як вести план').tap('Просто тренуватись').tap('‹ Назад').tap('Продовжити пізніше');
  is([a.top,at(a)],[null,'own']);
  ok(a.view.indexOf('Незавершений')>=0,'the draft is shown where a plan is started');
  const b=app(a.mem);                                   // the app closed and opened again
  is(at(b),'own');
  b.tap('Продовжити');is(b.top,'mesoNew');
  b.tap('Далі: як вести план');
  ok(b.checked()[0].indexOf('Просто тренуватись')===0,'what was chosen is still chosen');
  b.tap('Почати без блоку');
  is([plan(b).plain,b.st.planDraft,b.st.onboard.done],[true,null,true]);
});

t('from the training tab, with the app set up: both ways again, and a new start of the plan already there',()=>{
  const a=atWhat();
  a.tap('Готова програма').tap('Верх / низ').tap('Обрати цю програму').tap('Почати мезоцикл');
  const first=plan(a);

  /* a plan half built must not be lost by looking at a ready program */
  a.tap('Інша програма');is(a.top,'how');
  ok(a.view.indexOf('Крок')<0&&a.tabs,'not the first run any more');
  /* The plans already there are one tap away, on a screen of their own
     ("My programs", ui/screen-plans.js), not a list under the choices. */
  a.tap('Мої програми');is(a.top,'plans');
  ok(a.has('Верх / низ'),'the plan already there is offered');
  a.js('back()');is(a.top,'how');
  ownPlan(a);a.js("mbAdd(0,'s_barbell_curl')");a.type('mb_name','Руки вдома');
  a.tap('Продовжити пізніше');is(a.top,'how');
  a.tap('Готова програма').tap('Спліт по групах').tap('Обрати цю програму');
  is(a.st.planDraft.mb.name,'Руки вдома','the draft is untouched by a program that was only picked');
  a.tap('Просто тренуватись').tap('Почати без блоку');
  let m=usable(a,'tab/library/plain');
  is([m.plain,m.tpl,first.active,a.st.mesos.length],[true,'bro5',false,2],'the new plan is active, the old one kept');
  is(a.st.planDraft.mb.name,'Руки вдома','and still untouched once that program is started');

  /* own plan, from the draft, as a mesocycle */
  a.tap('Інша програма').tap('Продовжити').tap('Далі: як вести план').tap('Почати мезоцикл');
  m=usable(a,'tab/own/meso');
  is([m.name,m.plain,m.kind,a.st.mesos.length,a.st.planDraft],['Руки вдома',undefined,'custom',3,null]);

  /* the plan already there, started again — and run the other way */
  a.tap('Інша програма').tap('Мої програми');
  /* The plan that is on first and marked, then the rest newest first; a tap
     opens the plan's actions (ui/plan-sheet.js) and Start over is one of them.
     A block counts its weeks "of N"; a plan run without one has no N. */
  const rows=a.buttons().filter(b=>b.on.indexOf('planSheet(')===0);
  is(rows.map(b=>/тиждень \d+ з \d+/.test(b.label)?'мезоцикл':'без блоку'),['мезоцикл','без блоку','мезоцикл'],'the plan on first, the rest newest first, and each says how it was run');
  ok(/Активна/.test(rows[0].label)&&!/Активна/.test(rows[1].label),'and only the first is marked as on');
  a.tap('Спліт по групах').tap('Почати заново');
  is(a.top,'run');ok(a.checked()[0].indexOf('Мезоцикл')===0,'the advice is the same whatever it was run as');
  ok(a.js('RUN.name')==='Спліт по групах · 2','a new start is numbered');
  a.tap('Почати мезоцикл');
  m=usable(a,'tab/again/meso');
  is([m.name,m.plain,m.tpl,m.kind],['Спліт по групах · 2',undefined,'bro5','library']);

  /* from the bottom of the library, for whoever found nothing in it */
  a.tap('Інша програма').tap('Готова програма');
  ownPlan(a,{label:'Зібрати з нуля'});
  is(a.top,'mesoNew');is(a.js('MB.days.map(d=>d.slots.length)'),[0]);
});

t('building your own asks four questions before the hardest screen in the app',()=>{
  /* It used to open the full editor straight away: a name, a row of day
     pills and empty days. Everything was there and nothing was decided. */
  const a=atWhat();
  a.tap('Свій план');
  ok(a.top!=='mesoNew','still on the question — the editor has not opened yet');
  ok(a.has('Мезоцикл')&&a.has('Простий план'),'first: how the plan runs');
  /* the sheet is not in a.view, so each step is read by what it offers */
  a.js('mqGo(1)');a.type('mq_name','Руки');is(a.js('MQ.name'),'Руки','then its name');
  a.js('mqGo(1)');ok(a.has('Масонабір')&&a.has('Сушка'),'then the phase it belongs to');
  a.js('mqGo(1)');ok(a.has('3 дні')||a.has('3 дн'),'then how many days');
  a.js('mqApply()');
  is(a.top,'mesoNew','and only then the editor');
});

t('the four answers are what the editor starts from',()=>{
  const a=atWhat();
  ownPlan(a,{run:'plain',goal:'cut',per:3});
  is(a.js('MB.run'),'plain','the philosophy was chosen first, not after the days were built');
  is(a.js('MB.days.length'),3,'three days, as asked');
  /* Ivan, 21 Dec: the diet goal changes only knowingly — the answer is offered
     as a change of goal with a confirmation (ui/screen-strategy.js goalConfirm),
     and the person says yes to it here, with no maintenance break. */
  ok(a.js('ST.profile.goal')!=='cut','the answer alone changes no goal');
  /* A deficit needs a known age (test/deficit-needs-age.test.js): this lifter is an adult. */
  a.js('ST.profile.born=1990;goalConfirm("cut");goalPick(0);goalDo()');
  is(a.js('ST.profile.goal'),'cut','and training now knows which phase it belongs to');
  /* The phase is pointed at, not started: starting one would invent calorie
     targets out of nothing, which the nutrition side refuses to do. */
  is(a.js('(ST.food&&ST.food.plan)||null'),null,'no targets were invented');
});

t('a name left empty is a name, not a refusal',()=>{
  const a=atWhat();
  ownPlan(a);
  a.js("mbAdd(0,'s_bench_press')");
  a.tap('Далі: як вести план').tap('Почати мезоцикл');
  is(a.js('ST.mesos[ST.mesos.length-1].name'),'Мій план');
});

t('another day goes onto the plan that is running, in place, without starting it again',()=>{
  const a=atWhat();
  ownPlan(a,{per:1});
  a.js("mbAdd(0,'s_bench_press')");
  a.tap('Далі: як вести план').tap('Почати мезоцикл');
  const before=a.js('ST.mesos.length'), id=a.js('ST.mesos[ST.mesos.length-1].id');
  a.js("go('mesoEdit',{id:'"+id+"'})");
  a.tap('+ Додати день');
  is(a.js("ST.mesos.find(m=>m.id==='"+id+"').days.length"),2,'the plan has the new day at once');
  a.js("closeSheet()");
  a.js("planAddSlot(peM(),1,'s_barbell_curl')");
  is(a.js('ST.mesos.length'),before,'still one plan, not two with the same name');
  is(a.js('ST.mesos[ST.mesos.length-1].id'),id,'the same plan');
  is(a.js('ST.mesos[ST.mesos.length-1].days[1].slots.length'),1,'and the new day holds the movement');
});

t('a screen name nothing answers to says so, and offers a way out',()=>{
  /* It used to return an empty string, which drew a blank page: no title,
     no message, no back — only the tab bar, and nothing to say the app had
     not simply died. A name reaches here after a stale entry survives an
     update that renamed a screen, or a typo in a go() call. Found by
     rendering routes that do not exist. */
  const a=atWhat();
  a.js("NAV=[{screen:'nosuchscreen',params:{}}];render()");
  ok(a.view.indexOf('Не вдалось показати')>=0,'it says what happened');
  ok(a.view.indexOf('nosuchscreen')>=0,'and names the screen, for whoever has to fix it');
  ok(a.has('На початок'),'and there is a way out that is not the tab bar');
  a.tap('На початок');
  is(a.top,null,'which lands somewhere real');
});

t('a plan run without a block, trained from the tab: the next week is there, and the finish asks how it went',()=>{
  const a=atWhat();
  ownPlan(a,{run:'plain'});a.js("mbAdd(0,'s_bench_press')");
  a.tap('Далі: як вести план').tap('Просто тренуватись').tap('Почати без блоку');
  const done=()=>{a.js("ST.draft.entries.forEach(function(en){en.sets.forEach(function(s){s.w=60;s.reps=8;s.rir=2;s.done=true})})");
    a.tap('Завершити');is(a.top,'finish');};
  a.tap('D1');done();
  ok(a.view.indexOf('Як зайшло')>=0,'week 1 of a plain plan has a next week, so the answers are asked for');
  a.tap('Зберегти тренування');
  /* After Save the joints are asked about, then the workout is kept (Ivan, 21 Dec: step 2 of the survey, «гарно,
     зрозуміло»); nothing hurt, so Done with no answer keeps it as it was. */
  ok(a.has('Готово'),'the joints question after Save');
  a.tap('Готово');
  /* The very first workout ends on its own screen (ui/screen-onboard-start.js, fsdone); the app is a tap behind it. */
  is(a.top,'fsdone');a.js(/id="fsnot" onclick="([^"]*)"/.exec(a.html)[1]);      // «Готово» of the screen; the joints question on it has one too
  const m=plan(a);
  is([m.weeks,a.js('mesoWeek(ST.mesos.find(m=>m.active))'),a.st.sessions.length],[2,2,1]);
  ok(/Тиждень 2 · RIR 2$/.test(a.sub),a.sub);
  ok(/<b>W1<\/b>/.test(a.html)&&/<b>W2<\/b>/.test(a.html)&&!/<b>W3<\/b>/.test(a.html)&&!/<b>DL<\/b>/.test(a.html),'the strip shows what the plan holds');
  a.tap('D1');
  ok(a.view.indexOf('Ціль: 60 кг × 9 повт. · RIR 2')>=0,'on target last time: one more rep — '+a.view.slice(a.view.indexOf('Ціль'),a.view.indexOf('Ціль')+60));
  ok(a.view.indexOf('Запас збігся з ціллю')>=0,'and the reason is the true one');
});

/* A workout a person has decided not to do.

   Offering "cancel" first was wrong and was removed, because it threw away
   sets that had been done. Removing it everywhere was worse: the only other
   ways out are at the foot of the logger, past every exercise, and on the
   finish screen — neither of which can be seen from the sheet that opens
   when somebody taps Finish with nothing ticked. That is where a person who
   has decided to stop is standing. */
t('the unfinished-workout sheet offers a way out, and it is not the first thing',()=>{
  const a=atWhat();
  ownPlan(a,{run:'plain'});a.js("mbAdd(0,'s_bench_press')");
  a.tap('Далі: як вести план').tap('Просто тренуватись').tap('Почати без блоку');
  a.tap('D1');
  /* Nothing ticked — exactly the state in the report. */
  a.tap('Завершити');
  /* The sheet's own markup, not the whole screen: the logger underneath has
     a cancel button of its own at its foot, and asking the page as a whole
     would find that one and prove nothing about this sheet. */
  const sh=a.js('SHEET||""');
  ok(sh.indexOf('Скасувати тренування')>=0,'no way out of the sheet');
  ok(sh.indexOf('Продовжити тренування')<sh.indexOf('Скасувати тренування'),
     'cancelling is offered before carrying on, which is how sets got thrown away');
  /* And it asks before it does anything. The sheet's button is run
     directly: the logger underneath carries one of its own, so tapping by
     name here is ambiguous — which is the whole reason this one had to be
     added rather than relied upon. */
  a.js((/onclick="([^"]*)"/.exec(sh.slice(sh.indexOf('Скасувати тренування')-120))||[])[1]
       ||'cancelDraft()');
  ok(a.st.draft,'the workout was dropped without asking');
  ok(a.buttons().some(b=>b.label.indexOf('Відхилити тренування')>=0),
     'the question is not asked: '+a.buttons().map(b=>b.label).join(' | '));
});

/* A workout left open used to block every automatic update, for as long as
   it stayed open. The draft is written to storage on every keystroke, so a
   reload costs nothing unless the person is actually inside the logger. */
t('an open workout does not stop the app updating itself',()=>{
  const a=atWhat();
  ownPlan(a,{run:'plain'});a.js("mbAdd(0,'s_bench_press')");
  a.tap('Далі: як вести план').tap('Просто тренуватись').tap('Почати без блоку');
  a.tap('D1');
  is(a.js('swSafe()'),false,'inside the logger a reload would yank the person out: ');
  /* Minimised, or simply somewhere else in the app. */
  a.js("NAV=[];TAB='me'");
  ok(a.st.draft,'the workout is still open');
  is(a.js('swSafe()'),true,'away from the logger an open workout blocked updates for ever: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
