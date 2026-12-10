/* T00 screens: the running app with the redesign overlay (inject.js), every screen at full length.
   node shoot2.js [filter]   -> out2/<device>-<theme>-<lang>-<name>.png and out2/index.json */
const {boot}=require(require('path').join(__dirname,'..','..','..','test','probe.js'));
const path=require('path'),fs=require('fs');
const SEED=require('./seed.js');
const CSS=require('fs').readFileSync(require('path').join(__dirname,'proto.css'),'utf8');
const DEV={se:[375,667],'13':[390,844],pm:[430,932]};
(async()=>{
  const only=process.argv[2], out=path.join(__dirname,'out2'); fs.mkdirSync(out,{recursive:true});
  const idx=[];
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',state:SEED,clock:'2026-12-11T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
    const pg=P.page;
    await pg.addScriptTag({path:path.join(__dirname,'inject.js')});
    await pg.addScriptTag({path:path.join(__dirname,'improve.js')});
    await pg.addStyleTag({content:CSS});
    await pg.evaluate(()=>{const a=acts().find(x=>x.type==='treadmill');if(a){a.hr=undefined;a.hrMax=undefined;a.zones=undefined}
      window.__daily=ST.daily;window.__acts=ST.activities.slice();});
    const shot=async(name,o)=>{
      for(const [dev,[w,h]] of Object.entries(DEV)){ for(const theme of ['dark','light']){
        const want=o.on||['13:dark','se:light','pm:dark'];
        if(want.indexOf(dev+':'+theme)<0&&want.indexOf('*')<0)continue;
        const file=dev+'-'+theme+'-'+lang+'-'+name+'.png';
        await pg.setViewportSize({width:w,height:h});
        await pg.evaluate(L.SETUP,Object.assign({},o,{theme}));
        await pg.waitForTimeout(250);
        if(o.full){const H=await pg.evaluate(()=>Math.ceil(document.documentElement.scrollHeight));await pg.setViewportSize({width:w,height:Math.max(h,H)});await pg.waitForTimeout(150);}
        await pg.screenshot({path:path.join(out,file)});
        idx.push({file,name,dev,theme,lang,label:o.label||name,group:o.group||''});
      }}
      process.stdout.write('.');
    };
    const L=require('./screens.js');
    for(const [n,o] of L){ if(only&&n.indexOf(only)<0)continue; try{await shot(n,o)}catch(e){console.log('\nFAIL',n,String(e.message).slice(0,300))} }
    console.log('\n'+lang+' page errors:',P.errors.slice(0,5));
    await P.close();
  }
  let all=idx;/* a filtered run replaces only its own entries */
  if(only){try{const old=JSON.parse(fs.readFileSync(path.join(out,'index.json'),'utf8'));const mine=new Set(idx.map(x=>x.file));all=old.filter(x=>!mine.has(x.file)).concat(idx)}catch(e){}}
  fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(all,null,1));
  console.log(idx.length,'shots');
})().catch(e=>{console.error(e);process.exit(1)});
