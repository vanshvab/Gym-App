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
  /* the safety screen before the first workout is answered: safety-first.test.js holds it */
  js(SIGNBACK+'ST.settings.safety={v:SAFETY_V,at:1};save();render()');       // signed in: without an account there is only the sign-in screen (test/signin-gate.test.js)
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
    /* Tap the one button whose text holds these words: a card that opens with its figure, "4 days a week". */
    card(words){
      const hit=buttons().filter(b=>b.label.indexOf(words)>=0);
      if(hit.length!==1)throw new Error(hit.length+' cards hold "'+words+'" on '+A.top+': '+buttons().map(b=>b.label.slice(0,40)).join(' | '));
      js(hit[0].on);return A;
    },
    /* Tap the one button of the screen that does this: an icon, or one of two buttons with the same word on a page
       that keeps the last sheet's markup in this stand-in for the DOM. */
    act(on){
      const hit=[...els.view.innerHTML.matchAll(/<button\b([^>]*)>/g)].map(m=>(/\bonclick="([^"]*)"/.exec(m[1])||[])[1]||'').filter(o=>o===on);
      if(hit.length!==1)throw new Error(hit.length+' buttons do "'+on+'" on '+A.top);
      js(hit[0]);return A;
    },
    /* The ways to train that are on: the first run's own cards, for every plan since 23 Dec. */
    ways:()=>buttons().filter(b=>b.checked&&b.on.indexOf('lkFlip(')===0).map(b=>b.on.slice(8,-2)),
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

/* "Build your own" opens the editor itself (Ivan, 23 Dec: «Дублікатів також»). These tests work on the number of
   days they name; the three it starts with have their own test below. */
function ownPlan(a,o){
  o=o||{};
  a.tap(o.label||'Свій план');
  a.js('MB.days.splice('+(o.per||1)+');render()');
}


let pass=0,fail=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function is(got,want,label){if(!eq(got,want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}

/* A new lifter on the first screen (the first run of 22 Dec, Ivan's A2; its own walk is test/first-run.test.js). Since
   23 Dec nothing stands between it and what its buttons name («нічого зайвого бути не має. Дублікатів також»):
   "I have a program" is the import, where a plan of one's own is a row, and "All programs" is the library. */
function atFirst(){
  const a=app();
  is([a.tabs,a.st.onboard.done],[false,false]);
  /* Since 29 Dec a first run opens on the sports and the history (ui/screen-onboard-sports.js, walked by
     test/first-launch-sports.test.js); these walks are about the gym's own first screen, which follows them. */
  a.js("ST.onboard.at='welcome';render()");
  return a;
}
const atWhat=()=>{const a=atFirst();a.tap('Маю програму');is([a.top,at(a)],['progImport','welcome']);return a};
const atLib=()=>{const a=atFirst();a.tap('Усі програми');is([a.top,at(a)],['lib','welcome']);return a};
const at=a=>a.st.onboard.at||'welcome';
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

t('"I have a program" is the import itself, and a plan of my own, the history and a backup stand there once each',()=>{
  const a=atWhat();
  ok(!a.tabs,'no tab bar on the first run');
  const cards=a.buttons().map(b=>b.label), n=re=>cards.filter(l=>re.test(l)).length;
  is([n(/^Свій план/),n(/^Історія тренувань/),n(/^Відновити резервну копію/),n(/^Тренування, вага/),n(/^Обрати файли/)],[1,1,1,0,1],cards.join(' | '));
  ok(a.view.indexOf('Що тренуємо?')<0&&!a.has('Готова програма'),'the screen between is gone');
  a.tap('Історія тренувань');is([a.top,at(a)],[null,'import']);ok(a.has('Hevy')&&a.has('Garmin')&&a.has('Обрати файли'),'the files are chosen on it, one screen');
  a.js('fsHistBack()');is([a.top,at(a)],['progImport','welcome'],'back to where it was opened');
  a.js('navBack()');ok(a.has('Пусте тренування'),'and back to the first screen');
});

t('first run, ready program, mesocycle: the advice is chosen already and explained next to the plan',()=>{
  const a=atLib();
  ok(a.view.indexOf('Новий мезоцикл')<0,'the library has one face');
  a.card('Верх / низ');is(a.top,'prog');
  ok(!a.has('Свої тижні й RIR'),'weeks and RIR are no longer a button on the program');
  a.tap('Обрати цю програму');
  is([a.top,at(a)],['run','welcome'],'how it is run is a step of its own');
  ok(a.view.indexOf('Як тренуємось?')>=0);
  /* the plan is on the screen */
  is(a.js('document.querySelector("#view").innerHTML.match(/id="run_name"[^>]* value="([^"]*)"/)[1]'),'Верх / низ');
  ok(a.view.indexOf('4 дні · ')>=0,'its days, exercises and sets are counted');
  /* the default, and why */
  is(a.ways(),['meso'],'the mesocycle is chosen when the screen opens');
  const why=a.js("runWhat(true)");
  ok(why.indexOf('Тиждень розвантаження')>=0&&why.indexOf('Навантаження не може рости без кінця')>=0&&why.indexOf('Чому радимо його.')>=0,'the explanation and the reason are behind its (i)');
  ok(a.view.indexOf('Звичайне тренування')>=0,'the other choice is in plain sight');
  ok(a.has('Роздивитись застосунок'),'and so is the way past');
  const weeks=a.js('rampForecast(RUN.days).weeks');
  a.act('runStart()');
  const m=usable(a,'library/meso');
  is([m.plain,m.kind,m.tpl,m.weeks,m.rirs],[undefined,'library','ul4',weeks,a.js('rirSchedule('+weeks+',3,0)')]);
  /* The week strip is shown, not tapped (weeks only go forward), so it is read off the markup. */
  ok(/<b>DL<\/b>/.test(a.html),'the deload is on the week strip');
  is(a.st.planDraft,null,'no draft left behind');
  is(a.toasts.slice(-1),['Мезоцикл розпочато']);
});

t('first run, a focus program, simply: the other choice says what it keeps and what it gives up',()=>{
  const a=atLib();
  a.card('Руки').tap('Обрати цю програму');
  is(a.top,'run');
  a.act("lkFlip('reg')");
  is(a.ways(),['reg'],'chosen');
  const says=a.js('runWhat(false)').replace(/<[^>]*>/g,'');
  ['Що лишається.','Чого немає.','Тижня розвантаження в розкладі немає','сети на наступний тиждень додаються або ні','наступне її тренування буде легким']
    .forEach(s=>ok(says.indexOf(s)>=0,'its (i) says: '+s));
  ok(!a.has('Свої тижні й RIR'),'no block, no weeks to set');
  a.act("lkFlip('meso')");is(a.ways(),['meso']);ok(a.has('Свої тижні й RIR'),'and back again');
  a.act("lkFlip('reg')").act('runStart()');
  const m=usable(a,'focus/plain');
  is([m.plain,m.tpl,m.focus,m.weeks,m.rirs,m.name],[true,'uls','arms',1,[2],'Фокус · Руки']);
  ok(!a.has('DL'),'no deload on the strip');
  ok(/Тиждень 1 · RIR 2$/.test(a.sub),'the bar counts no "out of": '+a.sub);
  is(a.toasts.slice(-1),['План розпочато']);
  /* where the plan is looked at, the way to the other choice is kept open */
  a.tap('План і обʼєм');ok(a.view.indexOf('Без блоку')>=0);
  a.tap('Почати на цьому плані мезоцикл');
  is(a.top,'run');is(a.ways(),['meso']);
});

t('first run, own plan from nothing, mesocycle with weeks and RIR set by hand',()=>{
  const a=atWhat();
  ownPlan(a);is([a.top,at(a)],['mesoNew','welcome']);
  ok(a.view.indexOf('Тижнів росту')<0&&a.view.indexOf('RIR на старті')<0,'the builder asks what, not how');
  a.act('mbNext()');
  is(a.top,'mesoNew','an empty plan does not go on');is(a.toasts.slice(-1),['Додай хоча б одну вправу']);
  a.type('mb_name','CUT MESO2');
  a.js("mbAdd(0,'s_bench_press');mbAdd(0,'s_barbell_row');MB.days.push({name:'День 2',slots:[]});mbAdd(1,'s_back_squat')");
  a.act('mbNext()');
  is([a.top,at(a)],['run','welcome']);
  ok(a.view.indexOf('2 дні · 3 вправи')>=0,'the plan just built is what the question is about');
  /* back loses nothing */
  a.act('runBack()');is(a.top,'mesoNew');
  is(a.js('MB.days.map(d=>d.slots.length)'),[2,1]);is(a.js('MB.name'),'CUT MESO2');
  a.act('mbNext()');
  a.tap('Свої тижні й RIR');
  ok(a.view.indexOf('Тижнів росту')>=0&&a.view.indexOf('Довжина блоку')>=0,'the three fields and the reason for the length');
  const fields=a.html.slice(a.html.indexOf('class="fieldrow"'));
  const ids=[...fields.matchAll(/<input type="number"[^>]*oninput="RUN\.(\w+)=/g)].map(m=>m[1]).slice(0,3);
  is(ids,['weeks','startRIR','endRIR']);
  a.type('run_weeks','5');a.js('RUN.startRIR=2;RUN.endRIR=1;runDerived()');
  ok(a.view.indexOf('2 → 2 → 2 → 1 → 1')>=0||a.view.indexOf(a.js('rirSchedule(5,2,1).join(" → ")'))>=0,'the schedule on screen follows the fields');
  a.act('runStart()');
  const m=usable(a,'own/meso');
  is([m.name,m.plain,m.kind,m.tpl,m.weeks,m.rirs,m.days.length],['CUT MESO2',undefined,'custom',null,5,a.js('rirSchedule(5,2,1)'),2]);
  is(a.st.planDraft,null,'the draft became the plan');
});

t('first run, own plan, simply',()=>{
  const a=atWhat();
  ownPlan(a);
  a.js("mbAdd(0,'s_lat_pulldown')");
  a.act('mbNext()').act("lkFlip('reg')").act('runStart()');
  const m=usable(a,'own/plain');
  is([m.name,m.plain,m.kind,m.weeks,m.rirs],['Мій план',true,'custom',1,[2]],'an unnamed plan gets a name, not a refusal');
});

t('the first run can be left at every step, and going back never strands anyone',()=>{
  /* later, from the first screen */
  let a=atFirst();a.tap('Роздивитись застосунок');
  is([a.st.onboard.done,a.st.mesos.length,a.tabs,a.top],[true,0,true,null]);
  /* With no plan the first run ends on Health, the first tab (Ivan, 15 Dec:
     «Згоден з тобою»; test/onboard-skip-tab.test.js). Sport is one tap of the
     tab bar away, and there it stands with no plan and says how to get one. */
  is(a.js('TAB'),'health','skipping the plan lands on Health');
  a.js("setTab('train')");
  ok(a.view.indexOf('З чого почнемо')>=0&&a.has('Обрати готову програму'),'the tab stands with no plan and says how to get one');
  a.tap('Обрати готову програму');ok(a.view.indexOf('Що тренуємо?')>=0&&a.has('‹ Назад'),'and the same question is one tap away');

  /* later, from the second question */
  a=atLib();a.card('Все тіло').tap('Обрати цю програму').tap('Роздивитись застосунок');
  is([a.st.onboard.done,a.st.mesos.length,a.tabs,a.top,a.st.planDraft],[true,0,true,null,null]);

  /* back, all the way down and up again */
  a=atLib();a.card('Жими / тяги / ноги').tap('Обрати цю програму');
  a.act('runBack()');is(a.top,'prog');is(a.js('RUN'),null);is(a.st.planDraft,null,'looking is not building: no draft');
  a.act('libBack()');is(a.top,'lib');
  a.act('navBack()');is([a.top,at(a)],[null,'welcome']);
  ok(a.has('Роздивитись застосунок')&&a.has('Пусте тренування')&&!a.st.onboard.done,'on the first screen again, still in the first run');

  /* a plan half built, left for later: kept, found again, and its answer to "how" with it */
  a=atWhat();ownPlan(a);
  a.js("mbAdd(0,'s_bench_press')");
  a.act('mbNext()').act("lkFlip('reg')").act('runBack()').act('mbLater()');
  is([a.top,at(a)],['progImport','welcome']);
  ok(a.view.indexOf('Незавершений')>=0,'the draft is shown where a plan is started');
  const b=app(a.mem);                                   // the app closed and opened again
  b.tap('Маю програму');
  b.act("mbResume()&&go('mesoNew')");is(b.top,'mesoNew');
  b.act('mbNext()');
  is(b.ways(),['reg'],'what was chosen is still chosen');
  b.act('runStart()');
  is([plan(b).plain,b.st.planDraft,b.st.onboard.done],[true,null,true]);
});

t('from the training tab, with the app set up: both ways again, and a new start of the plan already there',()=>{
  const a=atLib();
  a.card('Верх / низ').tap('Обрати цю програму').act('runStart()');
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
  a.act('mbLater()');is(a.top,'how');
  a.tap('Готова програма').card('Одна група на день').tap('Обрати цю програму');
  is(a.st.planDraft.mb.name,'Руки вдома','the draft is untouched by a program that was only picked');
  a.act("lkFlip('reg')").act('runStart()');
  let m=usable(a,'tab/library/plain');
  is([m.plain,m.tpl,first.active,a.st.mesos.length],[true,'bro5',false,2],'the new plan is active, the old one kept');
  is(a.st.planDraft.mb.name,'Руки вдома','and still untouched once that program is started');

  /* own plan, from the draft, as a mesocycle */
  a.tap('Інша програма').tap('Продовжити').act('mbNext()').act('runStart()');
  m=usable(a,'tab/own/meso');
  is([m.name,m.plain,m.kind,a.st.mesos.length,a.st.planDraft],['Руки вдома',undefined,'custom',3,null]);

  /* the plan already there, started again — and run the other way */
  a.tap('Інша програма').tap('Мої програми');
  /* The plan that is on first and marked, then the rest newest first; a tap
     opens the plan's own page (ui/plan-view.js, Vanshvab 28 Dec), whose ⋯ holds
     the plan's actions (ui/plan-sheet.js), and Start over is one of them.
     How each was run stands in that sheet since the rows became a name, its
     label and its gym (Ivan's design of 24 Dec): a block is a "мезоцикл". */
  const rows=a.buttons().filter(b=>b.on.indexOf('planViewOpen(')===0);
  is(rows.map(b=>{const m=a.st.mesos.find(x=>b.on.indexOf(x.id)>0);return m.plain?'без блоку':'мезоцикл'}),['мезоцикл','без блоку','мезоцикл'],'the plan on first, the rest newest first');
  is(rows.map(b=>/· мезоцикл/i.test(a.js("(function(){const o=sheet;let h='';sheet=x=>{h=x};"+b.on.replace('planViewOpen(','planSheet(')+";sheet=o;return h})()"))?'мезоцикл':'без блоку'),['мезоцикл','без блоку','мезоцикл'],'and the sheet of each says how it was run');
  ok(/Активна/.test(rows[0].label)&&!rows.slice(1).some(r=>/Активна/.test(r.label)),'and only the first is marked as on');
  ok(/class="plnowl"><span>Тиждень \d+ з \d+/.test(a.html),'and its card says which week it is in');
  a.tap('Спліт по групах');
  is(a.top,'planView','a tap on a plan opens its own page first');
  a.js("planSheet(NAV[NAV.length-1].params.id)");a.tap('Почати заново');
  is(a.top,'run');is(a.ways(),['meso'],'the advice is the same whatever it was run as');
  ok(a.js('RUN.name')==='Спліт по групах · 2','a new start is numbered');
  a.act('runStart()');
  m=usable(a,'tab/again/meso');
  is([m.name,m.plain,m.tpl,m.kind],['Спліт по групах · 2',undefined,'bro5','library']);

  /* from the bottom of the library, for whoever found nothing in it */
  a.tap('Інша програма').tap('Готова програма');
  ownPlan(a,{label:'Зібрати з нуля'});
  is(a.top,'mesoNew');is(a.js('MB.days.map(d=>d.slots.length)'),[0]);
});

t('building your own opens the editor at once: three empty days, no name, and what the four questions asked is asked once',()=>{
  const a=atWhat();
  a.tap('Свій план');
  is(a.top,'mesoNew','the editor, with no question before it');
  is([a.js('MB.name'),a.js('MB.run'),a.js('MB.days.map(d=>[d.name,d.slots.length])')],['','meso',[['День 1',0],['День 2',0],['День 3',0]]]);
  ok(a.has('Ціль харчування'),'the one question the editor had not');
  a.tap('Ціль харчування');ok(a.has('Масонабір')&&a.has('Сушка')&&a.has('Рекомпозиція'),'three goals');
});

t('the eating goal of an own plan is offered as a change of goal, not switched by a tap',()=>{
  const a=atWhat();
  ownPlan(a,{per:3});
  a.js("mbGoal('cut')");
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
  a.act('mbNext()').act('runStart()');
  is(a.js('ST.mesos[ST.mesos.length-1].name'),'Мій план');
});

t('another day goes onto the plan that is running, in place, without starting it again',()=>{
  const a=atWhat();
  ownPlan(a,{per:1});
  a.js("mbAdd(0,'s_bench_press')");
  a.act('mbNext()').act('runStart()');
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
  ownPlan(a);a.js("mbAdd(0,'s_bench_press')");
  a.act('mbNext()').act("lkFlip('reg')").act('runStart()');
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
  ownPlan(a);a.js("mbAdd(0,'s_bench_press')");
  a.act('mbNext()').act("lkFlip('reg')").act('runStart()');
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
  ownPlan(a);a.js("mbAdd(0,'s_bench_press')");
  a.act('mbNext()').act("lkFlip('reg')").act('runStart()');
  a.tap('D1');
  is(a.js('swSafe()'),false,'inside the logger a reload would yank the person out: ');
  /* Minimised, or simply somewhere else in the app. */
  a.js("NAV=[];TAB='me'");
  ok(a.st.draft,'the workout is still open');
  is(a.js('swSafe()'),true,'away from the logger an open workout blocked updates for ever: ');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
