/* "The first launch asks which sports, then where the history comes from" (Ivan, 29 Dec 09:48-09:49, voice: «Так, так»,
   then «обирати на що будемо робити онбординг… з вело… чи з залу… щоб людина бачила, що не тільки тут зал є… свайпом»).

   A fresh install, a real page, taps where a person taps:
   - the first screen holds every sport, the gym first, and Next does nothing until one is picked;
   - run + bike picked (no gym), then bike made the main sport (Ivan, 29 Dec: «треба запитувати за primary sport»): the
     profile and Sport's own list follow that order, Sport opens on bike, the next screen asks where the history is;
   - Hevy's own export (test/fixtures/made/hevy-full.csv, a real file) goes in through the same picker as Settings > Data,
     and the screen counts what came over. The expected 202 workouts and the dates were counted off the file by hand
     (python csv: 5 742 set rows, 202 distinct title + start_time, parsed dates 14 Apr 2025 to 26 Apr 2026), not read off the screen;
   - the history step is skipped with one tap and, with no gym picked, the first run ends on Sport, not on the gym's
     programme cards; after a real reload it stays ended;
   - the skip is never a dead end: Settings > Data still opens the same file picker (importFilesSheet). */
const path=require('path');
const {boot,must}=require('./probe.js');
const PHONE={viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'};
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+': got '+x+', expected '+y)}
const tap=async(p,s)=>{await p.click(s);await p.waitForTimeout(250)};

(async function(){
  for(const lang of ['en','uk']){
    const F=await boot({lang,seed:'none',onboarded:false,page:PHONE}), p=F.page;
    must(await p.$('.fsp-card[data-k="gym"]'),'the fresh install did not open on the sports screen');
    const first=await p.evaluate(()=>({k:[...document.querySelectorAll('.fsp-card')].map(c=>c.dataset.k),off:document.querySelector('#fsp_go').getAttribute('aria-disabled')}));
    await t(lang+': every sport is on the first screen, the gym first, Next waits for a pick',()=>{
      eq(first.k[0],'gym','first card');eq(['run','bike','swim'].every(k=>first.k.includes(k)),true,'run, bike, swim');eq(first.off,'true','Next')});
    await p.$eval('#fsp_go',b=>b.click());await p.waitForTimeout(250);   // aria-disabled: Playwright would refuse the tap a person can still make
    await t(lang+': Next with nothing picked stays on the sports screen',async()=>eq(await p.evaluate(()=>onboardStep()&&ST.onboard.at||'sports'),'sports','step'));

    await tap(p,'.fsp-card[data-k="run"]');await tap(p,'.fsp-card[data-k="bike"]');
    const pressed=await p.evaluate(()=>[...document.querySelectorAll('.fsp-card[aria-pressed="true"]')].map(c=>c.dataset.k));
    await t(lang+': a tapped sport says it is picked',()=>eq(pressed,['run','bike'],'pressed'));
    const nums=await p.evaluate(()=>[...document.querySelectorAll('.fsp-card[aria-pressed="true"] .fsp-tk')].map(b=>b.textContent));
    await t(lang+': each picked card shows its place in the order',()=>eq(nums,['1','2'],'numbers'));
    await tap(p,'#fsp_go');await p.waitForSelector('.fsp-mrow');
    const rows1=await p.evaluate(()=>[...document.querySelectorAll('.fsp-mrow')].map(r=>[r.dataset.k,r.getAttribute('aria-checked')]));
    await t(lang+': with two picked the next step asks which is the main sport, the first pick checked',()=>eq(rows1,[['run','true'],['bike','false']],'rows'));
    await tap(p,'.fsp-mrow[data-k="bike"]');
    const rows2=await p.evaluate(()=>[...document.querySelectorAll('.fsp-mrow')].map(r=>[r.dataset.k,r.getAttribute('aria-checked')]));
    await t(lang+': a tap on bike makes it the main sport and moves it first',()=>eq(rows2,[['bike','true'],['run','false']],'rows'));
    await tap(p,'#fsp_keep');await p.waitForSelector('#fsp_on');
    const set=await p.evaluate(()=>({sports:ST.profile.sports,scope:viewOf('sport.scope'),shown:smoShown(),at:ST.onboard.at}));
    /* a new person's modes are run, swim, bike (SMO_NEW); the picks go first in their order, the gym after them, swim after it */
    await t(lang+': bike then run go into the profile, Sport lists bike, run, gym, swim and opens on bike, the history screen follows',()=>
      eq(set,{sports:['bike','run'],scope:'bike',shown:['bike','run','gym','swim'],at:'from'}));

    await p.setInputFiles('#imp_f',[path.join(__dirname,'fixtures/made/hevy-full.csv')]);
    await p.waitForSelector('#scrim button[onclick="importGo()"]',{timeout:30000});
    await p.click('#scrim button[onclick="importGo()"]');
    await p.waitForFunction(()=>fspHad().n>0,null,{timeout:30000});
    await p.waitForSelector('#scrim button[onclick^="IMPDONE=null"]',{timeout:30000});   // the import's own result sheet, answered with Done
    await p.click('#scrim button[onclick^="IMPDONE=null"]');await p.waitForTimeout(600);
    const had=await p.evaluate(()=>{const h=fspHad();return{n:h.n,gym:h.by.gym,from:h.from&&h.from.slice(0,10),to:h.to&&h.to.slice(0,10),apps:h.apps,
      shown:(document.querySelector('.fsp-sum .lk-n')||{}).textContent}});
    await t(lang+': the Hevy export comes over whole: 202 workouts, 14 Apr 2025 to 26 Apr 2026, from Hevy, the count on the screen',()=>
      eq(had,{n:202,gym:202,from:'2025-04-14',to:'2026-04-26',apps:['Hevy'],shown:'202'}));

    await tap(p,'#fsp_on');
    const end=await p.evaluate(()=>({first:!!onboardStep(),tab:(document.querySelector('#tabbar > button[aria-current="page"]')||{dataset:{}}).dataset.tab||null,cards:!!document.querySelector('.fs-card')}));
    await t(lang+': with no gym picked the first run ends on Sport, not on the gym programme cards',()=>eq(end,{first:false,tab:'train',cards:false}));
    await p.reload({waitUntil:'load'});await p.waitForTimeout(800);
    await t(lang+': after a reload the first run stays ended and the workouts stay',async()=>
      eq(await p.evaluate(()=>({first:!!onboardStep(),n:ST.sessions.filter(s=>s.imp||s.hevy).length})),{first:false,n:202}));
    await t(lang+': the same file picker is still in Settings > Data',async()=>{
      await p.evaluate(()=>importFilesSheet());await p.waitForTimeout(400);
      eq(await p.evaluate(()=>{const n=NAV[NAV.length-1];return[n&&n.screen,!!document.querySelector('#imp_f')]}),['histImport',true],'screen')});
    await t(lang+': no page errors',()=>eq(F.errors||[],[],'errors'));
    await F.close();
  }
  console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
