/* Concept: the month's muscle distribution in Analytics · Gym — the app's own radar (ui/radar.js) fed a month,
   with the month before as a grey shape. Figures are invented for the picture. */
const {boot}=require('/home/claude/gym-app/test/probe.js');const path=require('path'),fs=require('fs');const SEED=require('./seed.js');
const CSS=fs.readFileSync(path.join(__dirname,'full.js'),'utf8').match(/const CSS=`([\s\S]*?)`;/)[1]+
 `.rdrprev{fill:color-mix(in srgb,var(--fg-3) 30%,transparent) !important;stroke:var(--fg-3) !important;stroke-dasharray:none !important;stroke-width:1.4 !important}
  .pleg{display:flex;gap:16px;justify-content:center;font-size:13px;color:var(--fg-2)}
  .pleg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
  .pleg .n{background:var(--hi)} .pleg .p{background:var(--fg-3)}`;
function card(){
  /* Weekly direct sets per muscle, picked by hand against the landmarks so the two months differ the way a
     cut with less leg work would. Invented for the picture. */
  const dir={chest:12,back:14,traps:5,fdelt:4,sdelt:12,rdelt:6,biceps:12,triceps:10,forearm:8,quads:5,hams:6,calves:6,abs:6};
  const prev={chest:8,back:11,traps:4,fdelt:3,sdelt:16,rdelt:8,biceps:10,triceps:7,forearm:8,quads:10,hams:8,calves:10,abs:8};
  const ind={chest:1,back:2,fdelt:5,triceps:4,biceps:5,glutes:3,forearm:4};
  const h=radarCard({dir:dir,ind:ind,prev:prev,weeks:4.3,title:''});
  const d=document.createElement('div');d.id='pmonth';
  d.innerHTML='<div class="sectitle">Розподіл за місяць</div>'+h;
  const key=d.querySelector('.rdrkey');
  if(key){key.insertAdjacentHTML('beforebegin','<div class="pleg"><span><i class="n"></i>Грудень</span><span><i class="p"></i>Листопад</span></div>');
    key.textContent='Кільця: MEV · MAV · MRV · сети за тиждень у середньому'}
  const at=document.querySelector('#progvol');
  at.insertAdjacentElement('afterend',d);
}
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',state:SEED,clock:'2026-12-10T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  const pg=P.page;
  await pg.addScriptTag({path:path.join(__dirname,'inject.js')});await pg.addStyleTag({content:CSS});
  await pg.addStyleTag({content:'nav.tabbar{background:var(--bg) !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important}'});
  for(const th of ['dark','light']){
    await pg.evaluate(function(a){ST.settings.theme=a.th;applyTheme();NAV=[];TAB='prog';PS.stats='gym';render();pAfter();(0,eval)('('+a.card+')')();},{th:th,card:card.toString()});
    await pg.waitForTimeout(400);
    const y=await pg.evaluate(()=>{const e=document.getElementById('pmonth');const r=e.getBoundingClientRect();window.scrollTo(0,window.scrollY+r.top-70);return r.height});
    await pg.waitForTimeout(300);
    await pg.screenshot({path:path.join('radar','month-'+th+'.png')});
    await (await pg.$('#pmonth')).screenshot({path:path.join('radar','card-'+th+'.png')});
    console.log('shot',th,Math.round(y));
  }
  console.log('errors',P.errors.slice(0,3));await P.close();
})().catch(e=>{console.error(String(e.stack||e).slice(0,600));process.exit(1)});
