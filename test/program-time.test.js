/* OVERHUMAN — the program screen with a time limit (T38), in the running app
   The lifter taps 45 minutes on a library program: the days shrink, each day
   says its minutes, what fell below MEV is named with numbers, and after a
   real reload the screen is drawn with the same minutes pressed. Both languages.
     node test/program-time.test.js                                          */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  for(const lang of ['uk','en']){
    const p=await boot({lang,seed:'lifter'});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const open=async min=>{await p.page.evaluate(m=>{viewSet('libMin',m);TAB='prog';NAV=[{screen:'prog',params:{id:'ul4'}}];render()},min);await p.page.waitForTimeout(250)};
    const info=()=>p.page.evaluate(()=>{
      const txt=document.body.innerText;
      const days=[...document.querySelectorAll('.card .spread .tiny.dim.num')].map(e=>e.textContent);
      return{txt,days,pressed:[...document.querySelectorAll('button.pill[aria-pressed=true]')].map(b=>b.textContent.trim())}});
    await open(0);
    const free=await info();
    t(lang+': no limit — every day carries its minutes and nothing is taken out',()=>{
      ok(free.days.length>=4,'days '+free.days.length);
      ok(free.days.every(x=>/(≈|about) \d+ (хв|min)/.test(x)),free.days.join('|'));
      ok(!/(Нижче MEV|Below MEV)/.test(free.txt));
    });
    await open(45);
    const cut=await info();
    t(lang+': 45 minutes — the pill is pressed, each day is within 45 and the sets are fewer',()=>{
      ok(cut.pressed.some(x=>/45/.test(x)),'pressed '+cut.pressed);
      const mins=cut.days.map(x=>+x.match(/(\d+) (хв|min)/)[1]);
      ok(mins.every(m=>m<=45),'days '+mins);
      const sets=a=>a.reduce((n,x)=>n+(+x.match(/^(\d+)/)[1]),0);
      ok(sets(cut.days)<sets(free.days),'nothing was taken out');
    });
    t(lang+': what fell below MEV is named, with its numbers',()=>{
      ok(/(Нижче MEV|Below MEV)/.test(cut.txt),'no below-MEV block');
      ok(/\d+ (із|of) \d+/.test(cut.txt),'no numbers');
    });
    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    const back=await p.page.evaluate(()=>viewOf('libMin',0));
    t(lang+': after a real reload the 45 minutes are still chosen',()=>ok(back===45,'got '+back));
    t(lang+': drew without errors',()=>ok(p.clean(),p.errors.join(' ; ')));
    await p.close&&p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
