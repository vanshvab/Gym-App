/* OVERHUMAN — "Share from Competition sent bare text" (Ivan, 21 Dec, two screenshots:
   Telegram got one line, «43% of my weekly plan — No. 1 among friends», no picture,
   no app name, no link — «Дуже погано і не професійно з share»).

   The running app (test/probe.js), English and Ukrainian, iPhone 13. The lifter's own
   sessions are last week (the fixture), the friends come in the shape GET compete
   answers (worker/compete.js: {people:[{handle,name,ava,me,w,plan}]}).

   WHAT THIS CHECKS
     1. Share under the week result opens the editor screen (not a line of text), with
        the card drawn in it; Back returns to the result;
     2. Share there hands the system share sheet ONE PNG of the chosen shape, and words
        that carry the week's percent as the result card shows it, the place, and the
        link — and no friend's name;
     3. a place switched off leaves the words without it, and the picture is redrawn;
     4. on iPhone SE, 13 and Pro Max, dark and light, in every shape: each switch is a 44 px
        tap, and the preview shows the whole card at its own proportions inside the screen
        (nothing cropped, nothing wider than the phone).
   That the choices come back after a real reload is test/state-persists.test.js ("Share your week").
   If Playwright is missing it says so and exits 0. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const SIGN="CL().token='t';CL().user={handle:'ivan',name:'Ivan'};ST.settings.planShare={v:'yes',at:1};";
const DATA="CPPLANSENT=true;cpPlanPush=function(){};COMPETE={data:{people:[{handle:'ivan',name:'Ivan',ava:null,me:true,w:[],plan:{}},"+
  "{handle:'masha',name:'Masha Kovalenko',ava:null,me:false,w:[],plan:{}}]},busy:false,err:false};";
const OPEN=DATA+"viewSet('compete.tab','plan');viewSet('compete.seen','open');NAV=[{screen:'crew',params:{}}];TAB='me';go('compete')";
const SHAPES={story:[360,640],post:[360,450],square:[360,360]}; /* SHARE_FMT, the three shapes a share takes */
const drawn="(function(){const i=document.getElementById('cpsimg');return !!(i&&i.complete&&i.naturalWidth>0&&!document.querySelector('.cps-prev.wait'))})()";

(async()=>{
  for(const lang of['en','uk']){
    const P=await boot({lang,seed:'lifter',state:SIGN,page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
    if(!P){console.log('SKIP: playwright is not installed here');process.exit(0)}
    await P.screen(OPEN,'.cp-acts');
    const big=await P.value("(document.querySelector('.cp-big')||{}).textContent||''");
    must(/^\d+%$/.test(big),'the week result shows no percent ('+big+'), so the lifter has no last week to share');
    await P.page.evaluate(()=>{viewSet('share.cp.style','B');viewSet('share.cp.fmt','post');viewSet('share.cp.off','');
      window.__got=null;
      Object.defineProperty(navigator,'canShare',{configurable:true,value:o=>!!(o&&o.files&&o.files.length)});
      Object.defineProperty(navigator,'share',{configurable:true,value:async o=>{window.__got={n:o.files.length,type:o.files[0].type,size:o.files[0].size,text:o.text,
        wh:await new Promise(r=>{const i=new Image();i.onload=()=>r([i.naturalWidth,i.naturalHeight]);i.src=URL.createObjectURL(o.files[0])})}}});
    });

    await t(lang+': Share under the week result opens the editor with the card in it, not a line of text',async()=>{
      await P.tap('.cp-acts .k-btn:not(.cp-toboard)');
      await P.page.waitForFunction(new Function('return '+drawn),null,{timeout:10000});
      const r=await P.value("({nav:NAV.map(x=>x.screen).join(','),got:window.__got,styles:document.querySelectorAll('.cps-st').length,chips:document.querySelectorAll('.k-chip').length,sw:document.querySelectorAll('.cps-sw .swrow').length,go:!!document.querySelector('.k-bar .cps-go'),tabs:getComputedStyle(document.querySelector('nav.tabbar')).display})");
      ok(r.nav==='crew,compete,cpShare','the stack is '+r.nav);
      ok(r.got===null,'something was shared before the editor was even used');
      ok(r.styles===3&&r.chips===3,'styles '+r.styles+', shapes '+r.chips);
      ok(r.sw>=3,'only '+r.sw+' switches');
      ok(r.go&&r.tabs==='none','the Share bar / tab bar: '+JSON.stringify(r));
    });
    await t(lang+': Share hands over one PNG of the chosen shape, with the percent, the place and the link, and no friend',async()=>{
      await P.tap('.k-bar .cps-go');
      await P.page.waitForFunction(()=>!!window.__got,null,{timeout:10000});
      const g=await P.value('window.__got');
      ok(g.n===1&&g.type==='image/png'&&g.size>5000,'handed over '+JSON.stringify({n:g.n,type:g.type,size:g.size}));
      ok(g.wh[0]===1080&&g.wh[1]===1350,'the picture is '+g.wh.join('×')+', want the 4:5 post at 1080×1350');
      ok(g.text.indexOf(big)>=0,'the words do not carry '+big+': '+g.text);
      ok(g.text.indexOf('https://overhuman.app')>=0,'no link in: '+g.text);
      ok(g.text.indexOf(lang==='uk'?'№1':'No. 1')>=0,'no place in: '+g.text);
      ok(g.text.indexOf('OVERHUMAN')>=0,'no app name in: '+g.text);
      ok(!/Masha|masha/.test(g.text),'a friend in the words: '+g.text);
    });
    await t(lang+': the place switched off leaves the words without it and redraws the picture',async()=>{
      const before=await P.value("document.getElementById('cpsimg').src");
      await P.tap('.cps-sw .swrow');
      await P.page.waitForFunction(b=>{const i=document.getElementById('cpsimg');return i&&i.src!==b&&i.complete&&i.naturalWidth>0},before,{timeout:10000});
      await P.page.evaluate(()=>{window.__got=null});
      await P.tap('.k-bar .cps-go');
      await P.page.waitForFunction(()=>!!window.__got,null,{timeout:10000});
      const g=await P.value('window.__got');
      ok(g.text.indexOf(lang==='uk'?'№1':'No. 1')<0,'the place is still in: '+g.text);
      ok(g.text.indexOf(big)>=0&&g.text.indexOf('https://overhuman.app')>=0,'the rest is gone: '+g.text);
      ok(await P.value("viewOf('share.cp.off','')")==='rank','stored off: '+await P.value("viewOf('share.cp.off','')"));
    });
    await t(lang+': Back returns to the week result',async()=>{
      await P.tap('.k-screen .k-back, .k-back');
      ok(await P.value("NAV.map(x=>x.screen).join(',')")==='crew,compete','after Back: '+await P.value("NAV.map(x=>x.screen).join(',')"));
      ok(await P.value("!!document.querySelector('.cp-acts')"),'the week result is not there');
    });
    await t(lang+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  /* 4. three phones, both themes, every shape */
  for(const [ph,vw,vh] of [['SE',375,667],['13',390,844],['Pro Max',430,932]]){
    const P=await boot({lang:'uk',seed:'lifter',state:SIGN,page:{viewport:{width:vw,height:vh},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
    await P.screen(OPEN,'.cp-acts');
    await P.tap('.cp-acts .k-btn:not(.cp-toboard)');
    for(const theme of['dark','light'])for(const fmt of['story','post','square']){
      await t('iPhone '+ph+' '+theme+' '+fmt+': 44 px switches, the whole card in the preview at its proportions',async()=>{
        await P.page.evaluate(a=>{ST.settings.theme=a.theme;applyTheme()},{theme});
        await P.tap('#view .k-chip[onclick*='+fmt+']');
        /* the card is drawn after the tap (a blob); wait for the picture of this shape, then for layout */
        await P.page.waitForFunction(w=>{const i=document.getElementById('cpsimg');return i&&i.complete&&i.naturalWidth/i.naturalHeight===w&&!document.querySelector('.cps-prev.wait')},SHAPES[fmt][0]/SHAPES[fmt][1],{timeout:10000});
        await P.page.waitForTimeout(300);
        const r=await P.value("(function(){const i=document.getElementById('cpsimg'),b=i.getBoundingClientRect(),c=i.closest('.cps-prev').getBoundingClientRect();"+
          "return{nw:i.naturalWidth,nh:i.naturalHeight,w:b.width,h:b.height,l:b.left,r:b.right,cl:c.left,cr:c.right,vw:innerWidth,fit:getComputedStyle(i).objectFit,"+
          "sw:[...document.querySelectorAll('.cps-sw .swrow')].map(x=>Math.round(x.getBoundingClientRect().height)),"+
          "st:[...document.querySelectorAll('.cps-st,.k-chip')].map(x=>Math.round(x.getBoundingClientRect().height))}})()");
        const [fw,fh]=[SHAPES[fmt][0],SHAPES[fmt][1]];
        ok(r.nw===fw*3&&r.nh===fh*3,'the preview is '+r.nw+'×'+r.nh+', want the '+fmt+' card');
        ok(Math.abs(r.w/r.h-fw/fh)<0.01,'drawn at '+r.w.toFixed(1)+'×'+r.h.toFixed(1)+', not the card\'s '+fw+':'+fh+' — it is cropped or squashed');
        ok(r.l>=r.cl-0.5&&r.r<=r.cr+0.5&&r.l>=0&&r.r<=r.vw,'the preview runs past its box or the screen: '+JSON.stringify(r));
        ok(r.sw.length>=3&&r.sw.every(h=>h>=44),'switch heights '+r.sw.join(','));
        ok(r.st.every(h=>h>=44),'style / shape tap heights '+r.st.join(','));
      });
    }
    await t('iPhone '+ph+': no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
