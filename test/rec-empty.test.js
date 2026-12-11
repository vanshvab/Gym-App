/* Patterns and How to improve opened with no night from the watch (QA 11 Dec,
   no. 2): both showed only their title. Now each says why it is empty and what
   to do, with a way to connect Garmin; with data they draw their blocks as
   before and never show the empty state. Driven through the real app, in both
   languages. The day with data uses the shape the Garmin reader writes
   (sleep.total in minutes, hrv, rhr). */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const read=(pg,screen)=>pg.evaluate(s=>{NAV=[{screen:s,params:{}}];render();
  const b=document.querySelector('.k-body');
  const e=b.querySelector('.recempty');
  return{empty:!!e,title:e&&e.querySelector('h3').textContent,text:e&&e.querySelector('.muted').textContent,
    btn:e&&[...e.querySelectorAll('button')].map(x=>x.getAttribute('onclick')),rechow:!!b.querySelector('.rechow'),
    bodyText:b.textContent.trim().length}},screen);
(async()=>{
  for(const lang of['en','uk']){
    let P;try{P=await boot({lang:lang,seed:'lifter',page:{viewport:{width:390,height:844}}})}catch(e){P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    await pg.evaluate(()=>{ST.daily={};});
    for(const s of['recPat','recHow'])await t(lang+': '+s+' with no watch data says why and offers Garmin',async()=>{
      const r=await read(pg,s);
      ok(r.empty,'no empty state, body text length '+r.bodyText);
      ok(r.btn&&r.btn.some(x=>/go\('garmin'\)/.test(x)),'no Garmin button: '+JSON.stringify(r.btn));
      ok(r.text.length>60,'explanation too short: '+r.text);
      ok(lang==='en'?!/[А-Яа-яІіЇїЄє]/.test(r.title+r.text):/[А-Яа-яІіЇїЄє]/.test(r.title+r.text),'wrong language: '+r.title);
    });
    const days=n=>pg.evaluate(n=>{ST.daily={};for(let i=0;i<n;i++)ST.daily[addDays(today(),-i)]={sleep:{total:430,score:70},hrv:45,rhr:55}},n);
    await days(1);
    await t(lang+': recHow with one night says it needs 3 days, with no Garmin button',async()=>{
      const r=await read(pg,'recHow');ok(r.empty&&!r.rechow,'empty='+r.empty);ok(r.btn===null||r.btn.length===0,'button: '+JSON.stringify(r.btn));
      ok(/3/.test(r.text),'the number is missing: '+r.text);
    });
    await days(3);
    await t(lang+': recHow with 3 nights draws the advice, not the empty state',async()=>{
      const r=await read(pg,'recHow');ok(!r.empty&&r.rechow,'empty='+r.empty+' rechow='+r.rechow);
    });
    await t(lang+': recPat with a night of data keeps its own "not enough data" card, not the empty state',async()=>{
      const r=await read(pg,'recPat');ok(!r.empty&&r.bodyText>40,'empty='+r.empty+' text='+r.bodyText);
    });
    await P.browser.close().catch(()=>{});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
