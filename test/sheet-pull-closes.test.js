/* OVERHUMAN — a sheet pulled down closes, and leaves you exactly where you were

   Ivan, 21 Dec: «І знову по свайпу даун не завжди закриває екран. Воно хоче вийти sometimes через стрілочку назад.
   От на моєму екрані Weekly Plans for Friends функція, і там є settings і swipe down. І swipe down не працює.»
   ("Again, a swipe down does not always close it; sometimes it only goes out through the back arrow. On my screen,
   Weekly plan for friends: there is Settings and a swipe down, and the swipe down does not work.")

   What he saw: the «Weekly plan for friends» switch (cpShareSheet, opened from Settings → Privacy, the same choice the
   Competition board asks about) opened in the Settings sheet as one of its sections. A pull down took it one step
   up, to the Settings sheet, like its «‹ Settings» link — so the pull looked like it did nothing, and the arrow had
   to be found. Since #224 Settings is a screen: the switch is the only sheet over it, and a pull closes it onto the
   Settings screen at the scroll it was left at.

   A real finger (test/thumb.js: the DevTools touch pipeline, as on an iPhone), never a call to the close:
     1. Settings → Weekly plan for friends, pulled down from its title, from its switch and from its grab bar:
        no sheet is left, the Settings screen is still the one shown, at the same scroll;
     2. every sheet the lint knows (test/layout-lint.test.js), and every sheet of Friends, pulled down from the
        top of its body: it closes onto the place it was opened over (same screen, same scroll), or — for a section
        whose «‹ …» link names the sheet it belongs to — that sheet is drawn at rest (ui/nav.js, «One way back»).

     node test/sheet-pull-closes.test.js       part 1: (1), and every other sheet of (2)
     node test/sheet-pull-closes-2.test.js     part 2: the rest of (2) — split for the runner's 240 s
*/
const {boot,must}=require('./probe.js');
const L=require('./layout-lint.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const SIGN="CL().token='t';CL().user={handle:'ivan',name:'Ivan'};ST.settings.feedVis={v:'all',at:1};VISASKED=true;VISSENT=true;";
/* The sheets of Friends that the lint does not draw, each opened the way its screen opens it. */
const FRIENDS=[
  {id:'friends: add a friend',      go:SIGN+"NAV=[{screen:'crew',params:{}}];render();addFriendPrompt()"},
  {id:'friends: someone\'s menu',   go:SIGN+"NAV=[{screen:'crew',params:{}}];render();safMore({handle:'masha',kind:'user',friend:true,name:'Masha'})"},
  {id:'friends: blocked people',    go:SIGN+"NAV=[{screen:'crew',params:{}}];render();safBlockedSheet()"},
  {id:'friends: my reports',        go:SIGN+"NAV=[{screen:'crew',params:{}}];render();safReports()"},
  {id:'friends: background',        go:SIGN+"NAV=[{screen:'crew',params:{}}];render();clBgSheet()"},
  {id:'friends: invite',            go:SIGN+"NAV=[{screen:'crew',params:{}}];render();clInviteSheet()"},
  {id:'friends: who sees, from Settings', go:SIGN+"NAV=[{screen:'settings',params:{}}];render();visSheet(false)"},
  {id:'friends: weekly plan, from Settings', go:SIGN+"NAV=[{screen:'settings',params:{}}];render();cpShareSheet()"}];

function run(part){(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:L.LINT_CLOCK,
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
  if(!P){console.log('0 passed, 1 failed (no browser)');process.exit(1)}
  const pg=P.page;
  /* Signed in with no server behind it: every call fails as it does offline. Nothing in a pull needs one. */
  await pg.route('**/api/**',r=>r.abort());
  /* The blur behind a sheet costs this headless browser about a second a frame, drawn in software; the gesture is
     the same without it (dragToClose, ui/shell.js, never reads it), so the run is four minutes shorter. */
  await pg.addStyleTag({content:'.scrim{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}'+
    'body.sheet-open main,body.sheet-open .appbar{filter:none!important}'});
  const cdp=await pg.context().newCDPSession(pg);
  const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
  /* A thumb pulling down 320 px in four moves, from (x,y). Few moves: each one waits for the page to be drawn again. */
  async function pull(x,y){
    await touch('touchStart',[{x,y}]);
    for(let i=1;i<=4;i++){await touch('touchMove',[{x,y:y+i*80}]);await pg.waitForTimeout(16)}
    await touch('touchEnd',[]);
  }
  async function tap(x,y){await touch('touchStart',[{x,y}]);await touch('touchEnd',[])}
  /* The sheet has arrived and stopped moving. */
  /* Only the sheet's own entrance or glide counts: a spinner inside it may turn for as long as it likes. */
  async function sheetAtRest(){
    await pg.waitForFunction(()=>{const s=document.querySelector('#scrim .sheet');
      const moving=e=>e.getAnimations().some(a=>a.playState==='running');
      return s&&!moving(s)&&!moving(s.parentNode)&&!s.style.transform},null,{timeout:4000});
  }
  /* The page under a sheet is drawn receded (index.html: body.sheet-open main and .appbar, scale .94 and 8 px down)
     and eases back over 380 ms once the sheet has gone (main,.appbar{transition:transform .38s}). A row measured
     while it eases back is not where it will be a moment later: after the previous pull the Weekly plan row was
     read 25-33 px below where it came to rest, and the finger landed on its bottom edge or past it, so the tap
     opened nothing and the wait for the sheet ran out (CI red on #309, #310 and main, 21 Dec — the first of
     the three pulls never has a sheet before it, and passed every time). */
  async function pageAtRest(){
    await pg.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&a.effect&&a.effect.target&&
      a.effect.target.matches&&a.effect.target.matches('main,.appbar')),null,{timeout:4000});
  }
  /* What the page shows when nothing more is moving: the slide-out and the close take ~180 ms. */
  async function settled(){
    await pg.waitForTimeout(250);
    /* gone, or a sheet standing still with nothing left of the pull on it (sprung back, or the parent drawn) */
    await pg.waitForFunction(()=>{const s=document.querySelector('#scrim .sheet');
      if(!s)return !SHEET;
      return !s.style.transform&&!s.getAnimations().some(a=>a.playState==='running')},null,{timeout:4000}).catch(()=>{});
    return pg.evaluate(()=>{const s=document.querySelector('#scrim .sheet');
      return {sheet:!!SHEET,scrim:!!document.getElementById('scrim'),nav:NAV.map(x=>x.screen),y:Math.round(window.scrollY),
        top:s?Math.round(s.getBoundingClientRect().top):null,tr:s?s.style.transform:null,html:SHEET?String(SHEET):'',
        back:(function(){const b=s&&s.querySelector('.backlink');return b?b.getAttribute('onclick'):null})()}});
  }
  const where=sel=>pg.evaluate(q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();
    return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+Math.min(r.height/2,20))}},sel);

  try{
    if(part===1)await t('pulling down the settings sheet on the Competition screen did not close it',async()=>{
      for(const from of [['its title','#scrim h3'],['its switch','#scrim .swrow'],['its grab bar','#scrim .grabwrap']]){
        await pg.evaluate(s=>{if(SHEET)closeSheet();(0,eval)(s);NAV=[];TAB='me';render();setSheet();go('access')},SIGN);
        await pageAtRest();
        /* Settings the way More opens it (a screen since #224), and in it Access and privacy, where the row lives
           since Settings took the iPhone's shape (21 Dec: the Privacy panel moved there; #279 gave it its id) */
        const row=await pg.evaluate(()=>{const e=document.getElementById('acc_plan');if(!e)return null;
          e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}});
        must(row,'Settings › Access draws no «Weekly plan for friends» row (#acc_plan): not signed in?');
        await pg.waitForTimeout(150);
        const y0=await pg.evaluate(()=>Math.round(window.scrollY));
        /* the finger comes down on the row itself, not on whatever has moved under the point measured */
        const under=await pg.evaluate(p=>{const e=document.elementFromPoint(p.x,p.y), r=document.getElementById('acc_plan');
          return r&&e&&r.contains(e)?null:(e?e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+' '+String(e.className||''):'nothing')},row);
        must(!under,'the tap at '+JSON.stringify(row)+' would land on '+under+', not on the Weekly plan row: the page moved after it was measured');
        await tap(row.x,row.y);
        /* When the sheet never comes to rest, say for which pull and what the page showed after the tap (CI red on
           #218 and #292, 21 Dec, never seen locally): the same wait and the same failure, only named. */
        try{await sheetAtRest()}
        catch(e){
          const seen=await pg.evaluate(function(pt){
            const s=document.querySelector('#scrim .sheet'), at=document.elementFromPoint(pt.x,pt.y), r0=document.getElementById('acc_plan');
            const name=el=>el?el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+(typeof el.className==='string'&&el.className?'.'+el.className.trim().split(/\s+/).join('.'):'')+
              ' «'+(el.textContent||'').trim().replace(/\s+/g,' ').slice(0,40)+'»':'nothing';
            const r=r0&&r0.getBoundingClientRect();
            return {SHEET:SHEET?String(SHEET).replace(/\s+/g,' ').slice(0,160):null,NAV:NAV.map(x=>x.screen),
              underTap:name(at),planSheetOpen:String(SHEET||'').indexOf('cpShareTap')>=0,
              sheetEl:s?{transform:s.style.transform||'',anims:s.getAnimations().concat(s.parentNode.getAnimations()).map(a=>a.playState+':'+(a.animationName||a.id||'?'))}:null,
              rowNow:r?{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}:null,scrollY:Math.round(window.scrollY)};
          },row).catch(x=>({unreadable:x.message}));
          throw new Error('pull from '+from[0]+': the sheet did not come to rest after the tap at '+JSON.stringify(row)+' ('+e.message+'); the page showed '+JSON.stringify(seen));
        }
        must(await pg.evaluate(()=>!!document.querySelector('#scrim .swrow')&&String(SHEET).indexOf('cpShareTap')>=0),
          'the tap on the row did not open the weekly-plan switch');
        const p=await where(from[1]);
        must(p,'the sheet has no '+from[0]);
        await pull(p.x,p.y);
        const a=await settled();
        ok(!a.sheet&&!a.scrim,'pulled down from '+from[0]+', a sheet is still open ('+(a.back?'its link: '+a.back+', ':'')+'top '+a.top+'px)');
        ok(a.nav.join('/')==='settings/access','pulled down from '+from[0]+', the screen is '+JSON.stringify(a.nav)+', not Settings › Access');
        ok(Math.abs(a.y-y0)<=1,'pulled down from '+from[0]+', Settings › Access moved from '+y0+' to '+a.y+' px');
      }
    });

    await t('every sheet pulled down from its body closes onto the place it was opened over (part '+part+' of 2)',async()=>{
      const bad=[];let n=0;
      for(const s of L.SHEETS.concat(L.CREW_SHEETS,FRIENDS).filter((x,i)=>i%2===part-1)){
        await pg.evaluate(()=>{if(SHEET)closeSheet();CL().token=null;CL().user=null});
        try{await pg.evaluate(g=>{(0,eval)(g)},s.go)}catch(e){continue}
        /* a sheet that cannot open on the fixture (it needs what the lifter has not got) is skipped, as in the lint */
        if(!await pg.evaluate(()=>!!document.querySelector('#scrim .sheet')))continue;
        /* a sheet that waits on the server and closes itself when the call fails (the invite link) is gone by now */
        try{await sheetAtRest()}catch(e){if(await pg.evaluate(()=>!!SHEET))bad.push(s.id+': never came to rest');continue}
        /* The island (a toast: «It did not go through», there is no server here) stands over the bottom of a short
           sheet and keeps the finger that lands on it, by Ivan's decision of 15 Dec (shell.js islandSwipe): it is a
           surface of its own, not the sheet. It is put away first; the pull is the sheet's. */
        const b=await pg.evaluate(()=>{document.querySelectorAll('#island,.toast').forEach(e=>e.remove());
          const sh=document.querySelector('#scrim .sheet');sh.scrollTop=0;
          const g=sh.querySelector('.grabwrap').getBoundingClientRect(), r=sh.getBoundingClientRect();
          const b=sh.querySelector('.backlink');
          return {x:Math.round(r.x+r.width/2),y:Math.round(g.bottom+12),nav:NAV.map(x=>x.screen),y0:Math.round(window.scrollY),
            html:String(SHEET),back:b?b.getAttribute('onclick'):null}});
        n++;
        await pull(b.x,b.y);
        const a=await settled();
        /* «‹ …» naming a sheet: the section steps up to that sheet, drawn at rest (ui/nav.js). */
        const up=b.back&&!/navBack|setSheet/.test(b.back);
        if(up){
          if(!a.sheet||!a.scrim)bad.push(s.id+': its «‹» link names a sheet ('+b.back+'), and no sheet came back');
          else if(a.html===b.html)bad.push(s.id+': still the same sheet after the pull');
          else if(a.tr||a.top>=844-4)bad.push(s.id+': the sheet it steps up to is not at rest ('+a.tr+', top '+a.top+')');
        }else{
          const nav=b.back==='setSheet()'?['settings']:b.nav;
          if(a.sheet||a.scrim)bad.push(s.id+': still open (top '+a.top+'px)');
          else if(a.nav.join('/')!==nav.join('/'))bad.push(s.id+': landed on '+JSON.stringify(a.nav)+', opened over '+JSON.stringify(b.nav));
          else if(Math.abs(a.y-b.y0)>1)bad.push(s.id+': the page under it moved from '+b.y0+' to '+a.y+' px');
        }
      }
      await pg.evaluate(()=>{if(SHEET)closeSheet();CL().token=null;CL().user=null});
      must(n>=20,'only '+n+' sheets opened: the lists or the fixture changed');
      ok(!bad.length,bad.length+' of '+n+' sheets:\n  '+bad.join('\n  '));
      console.log('  '+n+' sheets pulled down');
    });
  }finally{await P.close()}
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})()}
module.exports={run};
if(require.main===module)run(1);
