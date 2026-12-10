/* Counts the taps of the daily scenarios of docs/redesign/flows.md §2 on the prototype, for real:
   each step is one tap on the iPhone 13 page, then the end state is asserted from the app's state,
   not from a word on the screen. node taps.js -> out2/taps.json and a table on stdout. */
const {boot}=require(require('path').join(__dirname,'..','..','..','test','probe.js'));
const path=require('path'),fs=require('fs');
const SEED=require('./seed.js');
/* [no, scenario, flows.md taps, setup, steps (in-page expressions returning the element to tap, or {type}), check] */
const S=[
  ['1','Готовність, сон, HRV',0,{},[],"!!document.querySelector('#prec .card')"],
  ['2','Записати вагу',2,{},["document.querySelector('#bwin')",{type:'82.4'},"document.querySelector('.bwin .btn.primary')"],"(ST.profile.bw[0]||{}).date===today()&&ST.profile.bw[0].kg===82.4"],
  ['2б','Записати вагу зі смуги дня',2,{pre:"if(ST.profile.bw[0]&&ST.profile.bw[0].date===today())ST.profile.bw.shift()"},["[...document.querySelectorAll('.k-row')].find(r=>/pTo\\('#pweight'\\)/.test(r.getAttribute('onclick')||''))",{type:'82.4'},"document.querySelector('.bwin .btn.primary')"],"(ST.profile.bw[0]||{}).date===today()"],
  ['3','Почати тренування зі смуги дня',1,{},["[...document.querySelectorAll('.k-row')].find(r=>/startDay/.test(r.getAttribute('onclick')||''))"],"!!ST.draft"],
  ['3а','Почати через таббар',2,{},["document.querySelectorAll('#tabbar .ptab')[1]","document.querySelector('.hero .btn.primary')"],"!!ST.draft"],
  ['4','Повернутись у тренування (плашка на «Здоровʼї»)',1,{draft:1},["[...document.querySelectorAll('.k-row')].find(r=>/openLog/.test(r.getAttribute('onclick')||''))"],"NAV.length>0||TAB==='train'"],
  ['6','Додати їжу (до пошуку)',2,{},["document.querySelectorAll('#tabbar .ptab')[2]","document.querySelector('[onclick=\"addAt(null)\"]')"],"(NAV[NAV.length-1]||{}).screen==='search'"],
  ['7','Склянка води',2,{pre:"setWaterOn(true)"},["document.querySelectorAll('#tabbar .ptab')[2]","[...document.querySelectorAll('button')].find(b=>/^addWater\\(\\d/.test(b.getAttribute('onclick')||''))"],"window.__w0!==JSON.stringify(ST.water)"],
  ['8','Відмітити добавку',2,{pre:"suppAdd('creatine')"},["document.querySelectorAll('#tabbar .ptab')[2]","document.querySelector('.spck[aria-pressed=\"false\"]')"],"!!document.querySelector('.spck[aria-pressed=\"true\"]')"],
  ['9','Чек-ін, коли настав час',1,{},["[...document.querySelectorAll('.k-row')].find(r=>/checkInSheet/.test(r.getAttribute('onclick')||''))"],"!!SHEET"],
  ['10','План харчування на тиждень',2,{},["document.querySelectorAll('#tabbar .ptab')[2]","document.querySelectorAll('.pscope button')[1]"],"PS.food==='strategy'"],
  ['11','Змінити ціль або темп',3,{},["document.querySelectorAll('#tabbar .ptab')[2]","document.querySelectorAll('.pscope button')[1]","document.querySelector('[onclick=\"phaseSheet()\"]')"],"(NAV[NAV.length-1]||{}).screen==='phase'"],
  ['12','Заміри, коли настав час',1,{pre:"ST.profile.ms=ST.profile.ms.filter(r=>r.date!==today());ST.profile.bp=(ST.profile.bp||[]).filter(r=>r.date!==today());ST.settings.msDay=(new Date(today()+'T00:00:00').getDay()+6)%7"},["document.querySelector('.bdue button, .bdue .btn')"],"!!SHEET||NAV.length>0"],
  ['13','Фото тіла (скрол + тап)',1,{},["[...document.querySelectorAll('button')].find(b=>/msSheet\\(\\)/.test(b.getAttribute('onclick')||''))"],"!!SHEET||NAV.length>0"],
  ['14','Записати пробіжку (перший раз)',3,{},["document.querySelectorAll('#tabbar .ptab')[1]","document.querySelectorAll('.pscope button')[2]","[...document.querySelectorAll('button')].find(b=>/pActNew/.test(b.getAttribute('onclick')||''))"],"(NAV[NAV.length-1]||{}).screen==='pActNew'"],
  ['14→','те саме, режим запамʼятовано',2,{ps:{sport:'run'}},["document.querySelectorAll('#tabbar .ptab')[1]","[...document.querySelectorAll('button')].find(b=>/pActNew/.test(b.getAttribute('onclick')||''))"],"(NAV[NAV.length-1]||{}).screen==='pActNew'"],
  ['15','Останнє вело (перший раз)',3,{},["document.querySelectorAll('#tabbar .ptab')[1]","document.querySelectorAll('.pscope button')[1]","[...document.querySelectorAll('.actrow,button')].find(b=>/pAct'/.test(b.getAttribute('onclick')||''))"],"(NAV[NAV.length-1]||{}).screen==='pAct'"],
  ['15→','те саме, режим запамʼятовано',2,{ps:{sport:'bike'}},["document.querySelectorAll('#tabbar .ptab')[1]","[...document.querySelectorAll('.actrow,button')].find(b=>/pAct'/.test(b.getAttribute('onclick')||''))"],"(NAV[NAV.length-1]||{}).screen==='pAct'"],
  ['16','Чи не перебираю (Загальна)',1,{},["document.querySelectorAll('#tabbar .ptab')[3]"],"TAB==='prog'&&PS.stats==='all'"],
  ['17','Прогрес вправи (Зал запамʼятовано)',2,{ps:{stats:'gym'}},["document.querySelectorAll('#tabbar .ptab')[3]","[...document.querySelectorAll('button')].find(b=>/go\\('ex',/.test(b.getAttribute('onclick')||''))"],"(NAV[NAV.length-1]||{}).screen==='ex'"],
  ['18','Тижневий звіт',2,{},["document.querySelectorAll('#tabbar .ptab')[3]","[...document.querySelectorAll('button')].find(b=>/go\\('weekly'/.test(b.getAttribute('onclick')||''))"],"(NAV[NAV.length-1]||{}).screen==='weekly'"],
  ['19','Стрічка друзів',2,{},["document.querySelectorAll('#tabbar .ptab')[4]","[...document.querySelectorAll('button')].find(b=>/go\\('crew'|authSheet\\(/.test(b.getAttribute('onclick')||''))"],"(NAV[NAV.length-1]||{}).screen==='crew'||!!SHEET"],
  ['20','Налаштування',2,{},["document.querySelectorAll('#tabbar .ptab')[4]","document.querySelector('[onclick*=\"setSheet()\"]')"],"!!SHEET"]];
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',state:SEED,clock:'2026-12-11T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  const pg=P.page;
  await pg.addScriptTag({path:path.join(__dirname,'inject.js')});
  await pg.addScriptTag({path:path.join(__dirname,'improve.js')});
  const base=await pg.evaluate(()=>JSON.stringify(ST));
  const res=[];
  for(const [no,name,want,set,steps,check] of S){
    let r={no,name,want,got:0,ok:false,err:''};
    try{
      await pg.evaluate(function(a){/* cold launch: Health, top, the seeded state */
        const s=JSON.parse(a.base);Object.keys(s).forEach(k=>ST[k]=s[k]);
        if(typeof closeSheet==='function')closeSheet();
        if(a.set.draft){const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.started=Date.now()-24*60000}else ST.draft=null;
        window.PS=Object.assign({sport:'gym',food:'log',stats:'all',noPlan:false,noRecipes:false,fewData:false,empty:false,scopeStyle:'fit'},a.set.ps||{});
        if(a.set.pre)eval(a.set.pre);window.__w0=JSON.stringify(ST.water);NAV=[];TAB='health';render();window.scrollTo(0,0);
      },{base,set});
      await pg.waitForTimeout(200);
      for(const st of steps){
        if(st.type){await pg.keyboard.type(st.type);continue}
        const ok=await pg.evaluate(function(e){document.querySelectorAll('[data-ptap]').forEach(x=>x.removeAttribute('data-ptap'));const el=eval(e);if(!el)return false;el.setAttribute('data-ptap','1');el.scrollIntoView({block:'center'});return true},st);
        if(!ok)throw new Error('step not found: '+st);
        await pg.waitForTimeout(120);
        await pg.tap('[data-ptap="1"]');r.got++;
        await pg.waitForTimeout(300);
      }
      r.end=await pg.evaluate(c=>{try{return String(eval(c))}catch(e){return "ERR "+e.message}},check);r.ok=r.end!=="false"&&r.end!=="null"&&!/^ERR/.test(r.end);
    }catch(e){r.err=String(e.message||e).slice(0,200)}
    res.push(r);
    console.log((r.ok&&r.got<=3?'PASS':'FAIL')+'  '+no.padEnd(4)+name.padEnd(46)+' taps '+r.got+' (flows.md '+want+')'+(r.err?'  '+r.err:''));
  }
  fs.mkdirSync(path.join(__dirname,'out2'),{recursive:true});
  fs.writeFileSync(path.join(__dirname,'out2','taps.json'),JSON.stringify(res,null,1));
  await P.close();
})().catch(e=>{console.error(e);process.exit(1)});
