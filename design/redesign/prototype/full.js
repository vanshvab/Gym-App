const {boot}=require(require('path').join(__dirname,'..','..','..','test','probe.js'));const path=require('path'),fs=require('fs');const SEED=require('./seed.js');
const CSS=`nav.tabbar .ptab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
 nav.tabbar .ptl{font-size:10px;line-height:1;opacity:.55} nav.tabbar .ptab[aria-current] .ptl{opacity:1}
 .pscope{display:flex;overflow-x:auto;scrollbar-width:none;margin:6px 0 14px}.pscope::-webkit-scrollbar{display:none}
 .pscope button{flex:1 0 auto;padding:0 13px;white-space:nowrap}
 #prec + .bodyscr{margin-top:8px}`;
async function run(after,list){
  const P=await boot({lang:'uk',seed:'lifter',state:SEED,clock:'2026-12-05T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  const pg=P.page;
  if(after){await pg.addScriptTag({path:path.join(__dirname,'inject.js')});await pg.addStyleTag({content:CSS})}
  await pg.addStyleTag({content:'nav.tabbar{background:var(--bg) !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important}'});
  fs.mkdirSync(path.join(__dirname,'full'),{recursive:true});
  for(const [name,o] of list){
    try{
      await pg.evaluate(function(o){ST.settings.theme='dark';applyTheme();NAV=[];TAB=o.tab;if(window.PS)Object.assign(PS,o.ps||{});render();if(o.go)go(o.go);if(window.pAfter)pAfter();window.scrollTo(0,0)},o);
      await pg.waitForTimeout(500);
      await pg.setViewportSize({width:390,height:844});await pg.waitForTimeout(150);
      const h=await pg.evaluate(()=>document.documentElement.scrollHeight);
      await pg.setViewportSize({width:390,height:Math.max(844,h)});await pg.waitForTimeout(350);
      await pg.screenshot({path:path.join(__dirname,'full',name+'.png')});
      await pg.setViewportSize({width:390,height:844});console.log('shot',name,h);
    }catch(e){console.log('FAIL',name,String(e.message).slice(0,200))}
  }
  console.log('errors',P.errors.slice(0,3));await P.close();
}
(async()=>{
  await run(false,[['was-train',{tab:'train'}],['was-food',{tab:'food'}],['was-strat',{tab:'strat'}],['was-prog',{tab:'prog'}],['was-me',{tab:'me'}],['was-body',{tab:'me',go:'body'}],['was-acts',{tab:'me',go:'acts'}]]);
  await run(true,[['now-health',{tab:'health'}],['now-gym',{tab:'train',ps:{sport:'gym'}}],['now-food',{tab:'food',ps:{food:'log'}}],['now-strat',{tab:'food',ps:{food:'strategy'}}],['now-recipes',{tab:'food',ps:{food:'recipes'}}],['now-stats-gym',{tab:'prog',ps:{stats:'gym'}}],['now-stats-all',{tab:'prog',ps:{stats:'all'}}],['now-more',{tab:'me'}],['now-bike',{tab:'train',ps:{sport:'bike'}}]]);
})().catch(e=>{console.error(e);process.exit(1)});
