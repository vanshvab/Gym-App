/* The app's own layout-lint and a11y-lint checks (test/layout-lint.test.js LINT, test/a11y-lint.test.js
   A11Y), run over every screen of the redesign overlay: SE / 13 / Pro Max, uk / en, dark / light.
   The check functions are taken from the test files as they are, not copied.
   node lint.js -> out2/lint.json and a report by screen. */
const fs=require('fs'),path=require('path');
const T=path.join(__dirname,'..','..','..','test');
const {boot}=require(path.join(T,'probe.js'));
function take(file,name){/* the source of a top-level function, cut by matching braces outside strings/regex-free code */
  const s=fs.readFileSync(path.join(T,file),'utf8'),i=s.indexOf('function '+name+'(');if(i<0)throw new Error(name+' not in '+file);
  let d=0,j=s.indexOf('{',i),q=null;
  for(let k=j;k<s.length;k++){const c=s[k];
    if(q){if(c==='\\'){k++;continue}if(c===q)q=null;continue}
    if(c==='"'||c==="'"||c==='`'){q=c;continue}
    if(c==='/'&&s[k+1]==='/'){k=s.indexOf('\n',k);continue}
    if(c==='/'&&s[k+1]==='*'){k=s.indexOf('*/',k)+1;continue}
    if(c==='{')d++;else if(c==='}'&&--d===0)return s.slice(i,k+1)}
  throw new Error('unbalanced '+name)}
const cst=(file,name)=>{const m=fs.readFileSync(path.join(T,file),'utf8').match(new RegExp('const '+name+"='([^']*)'"));return m[1]};
const LINT=take('layout-lint.test.js','LINT'), A11Y=take('a11y-lint.test.js','A11Y');
const HSCROLL=cst('layout-lint.test.js','HSCROLL')+',.pscope,.imdays', LAYERS=cst('layout-lint.test.js','LAYERS');
const SEED=require('./seed.js');
const LIVE=process.argv.includes('--live'), ONLY=process.argv.slice(2).find(a=>!a.startsWith('--'));
/* --live: the same checks over the app as it is today, on the same data, to tell an old violation of a kept
   block (it is there today too) from a new one of the redesign */
const SCREENS=LIVE?Object.assign([['live-acts',{nav:{screen:'acts',params:{}}}],['live-body',{nav:{screen:'body',params:{}}}],['live-food',{tab:'food'}],['live-strategy',{nav:{screen:'strategy',params:{}}}],['live-train',{tab:'train'}],['live-me',{tab:'me'}],['live-prog',{tab:'prog'}]],
  {SETUP:function(o){ST.settings.theme=o.theme;applyTheme();NAV=o.nav?[o.nav]:[];TAB=o.tab||'train';render();window.scrollTo(0,0)}}):require('./screens.js');
(async()=>{
  const found={};
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',state:SEED,clock:'2026-12-11T14:00:00+01:00',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
    const pg=P.page;
    if(!LIVE)for(const f of ['inject.js','improve.js'])await pg.addScriptTag({path:path.join(__dirname,f)});
    await pg.addStyleTag({content:(LIVE?'':fs.readFileSync(path.join(__dirname,'proto.css'),'utf8'))+'*,*::before,*::after{transition:none!important;animation:none!important}'});
    await pg.addScriptTag({content:'window.__LINT='+LINT+';window.__A11Y='+A11Y});
    await pg.evaluate(()=>{window.__daily=ST.daily;window.__acts=ST.activities.slice();window.__flog=ST.food.log.slice()});
    for(const [dev,w,h] of [['se',375,667],['13',390,844],['pm',430,932]])for(const theme of ['dark','light']){
      await pg.setViewportSize({width:w,height:h});
      for(const [name,o] of SCREENS){
        if(ONLY&&name.indexOf(ONLY)<0)continue;
        try{
          await pg.evaluate(SCREENS.SETUP,Object.assign({},o,{theme}));
          await pg.waitForTimeout(160);
          const v=[];
          if(theme==='dark')(await pg.evaluate(a=>window.__LINT(a),{root:null,only:null,hscroll:HSCROLL,layers:LAYERS})).forEach(x=>v.push(['layout',x.c,x.s,x.d]));
          if(dev==='13')(await pg.evaluate(a=>window.__A11Y(a),{root:null})).forEach(x=>v.push(['a11y',x.c,x.s,x.d]));
          v.forEach(x=>{const k=name+'|'+x[0]+':'+x[1]+'|'+x[2];if(!found[k])found[k]=dev+'/'+theme+'/'+lang+' '+String(x[3]||'').slice(0,140)});
        }catch(e){found[name+'|broken|'+String(e.message).slice(0,80)]=dev+'/'+theme+'/'+lang}
      }
    }
    await P.close();
  }
  const keys=Object.keys(found).sort();let cur='';
  keys.forEach(k=>{const [s,c,sl]=k.split('|');if(s!==cur){cur=s;console.log('\n## '+s)}console.log('  '+c.padEnd(18)+String(sl).slice(0,90)+'   ('+found[k]+')')});
  const by={};keys.forEach(k=>{const c=k.split('|')[1];by[c]=(by[c]||0)+1});
  console.log('\nby check:',JSON.stringify(by),' total',keys.length);
  fs.writeFileSync(path.join(__dirname,'out2',LIVE?'lint-live.json':ONLY?'lint-'+ONLY+'.json':'lint.json'),JSON.stringify(found,null,1));
})().catch(e=>{console.error(e);process.exit(1)});
