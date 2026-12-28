/* OVERHUMAN — a redraw nobody tapped for leaves the screen as it is
   (P0, Ivan, 13 Dec, four iPhone recordings, English)

   What he saw: the three body photos went blank and loaded again at 2.1 s and
   6.5 s; the Today strip went back to its first card about a second after he
   swiped it; "Day by day" on Food opened and then closed by itself.

   The trigger, traced (claude/qa/bug-2026-12-13-background-redraw.md): a
   loop in the sync. Before a push the sync checks that it is not about to
   shorten a history the device remembers holding (syncPushShrinks). When the
   remembered count could never be met again — the records gone from the
   account as well — every push found the same gap, pulled the account's copy,
   redrew the WHOLE screen (renderBg → render → #view.innerHTML) and pushed,
   which scheduled the next push 4 s later: a full rebuild every ~4.4 s
   (4 s of the sync's wait and the round trip), for as long as the app was
   open. A rebuild makes every node new: a new <img> loads its picture again,
   a new strip starts at its first card, a section opened in the DOM is closed.

   Held here, through the running app (test/probe.js) on a whole history
   (Hevy export, Garmin export, photos), signed in against a stand-in
   server that answers /api/state the way worker/state.js does, new design,
   iPhone SE and iPhone 13, English and Ukrainian, on every tab and on Body
   with its photos (brief docs/team/p0/background-redraw.md, point 3):
   1. 15 s of real time on each screen with every timer running and the sync
      firing — the traced trigger armed again (a remembered count that can no
      longer be met), and 7 s in, another device's revision pulled and merged
      in: no node of the view is made anew (so no picture is fetched again),
      every sideways strip keeps its offset, every opened section stays open,
      nothing shifts; the account is asked for its copy once for the trigger
      and once for the pull (it was every 4.4 s), and the screen is not
      redrawn at all, in the background or whole (nothing it shows changed);
   2. a background redraw (renderBg — what the sync, Garmin, the friends list
      and a chat call) with nothing on screen changed: every node of the view
      is the same node afterwards, every strip keeps its offset, every opened
      section stays open, and nothing shifts;
   3. a background redraw after something on screen DID change: only the part
      that shows it is new; the rest are the same nodes.

     node test/background-steady.test.js                                     */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
const REAL=path.join(__dirname,'fixtures','real'), MADE=path.join(__dirname,'fixtures','made');
const DAY=864e5, M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const G0=JSON.parse(fs.readFileSync(path.join(MADE,'garmin.json'),'utf8'));
/* the fixtures end in 2026; moved so that the history ends yesterday, as on a phone */
const todayLocal=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())};
const SH=Math.round((todayLocal()-DAY-Date.parse(G0.to+'T00:00:00Z'))/DAY)*DAY;
const iso=d=>new Date(Date.parse(d+'T00:00:00Z')+SH).toISOString().slice(0,10);
const hv=s=>s.replace(/"(\d{1,2}) (\w{3}) (\d{4}), (\d\d:\d\d)"/g,(m,d,mo,y,t)=>{
  const x=new Date(Date.UTC(+y,M.indexOf(mo),+d)+SH);return '"'+x.getUTCDate()+' '+M[x.getUTCMonth()]+' '+x.getUTCFullYear()+', '+t+'"'});
const DATA={wk:hv(fs.readFileSync(path.join(MADE,'hevy-full.csv'),'utf8')),
  ms:hv(fs.readFileSync(path.join(MADE,'hevy-measures.csv'),'utf8')),
  acts:G0.acts.map((a,i)=>Object.assign({},a,{id:'r'+i,date:iso(a.date)})),
  days:Object.fromEntries(Object.entries(G0.days).map(([d,v])=>[iso(d),v])),
  /* three photos (camera JPEGs with EXIF) for one photo day */
  jpg:['photo-exif-2025-10-12.jpg','photo-exif-ifd0-2024-03-05.jpg','avatar-1024.jpg'].map(f=>fs.readFileSync(path.join(__dirname,'fixtures',f)).toString('base64'))};

let pass=0,fail=0;
function t(name,c,why){if(c){pass++;console.log('PASS '+name)}else{fail++;console.log('FAIL '+name+(why?': '+why:''))}}

const SCREENS=[['Health',"NAV=[];TAB='health'"],['Sport',"NAV=[];TAB='train'"],['Food',"NAV=[];TAB='food'"],
  ['Analytics',"NAV=[];TAB='prog'"],['More',"NAV=[];TAB='me'"],['Body',"NAV=[{screen:'body',params:{}}]"]];

/* The phones of the brief: iPhone SE and iPhone 13. The four runs go side by side: each waits 15 s per screen. */
const PHONES=[['SE',375,667],['13',390,844]];

async function run(lang,phone){
  const L=lang+' '+phone[0]+': ';
  /* The stand-in server: /api/state as worker/state.js answers it (revision, 409 with the account's copy). */
  let acct={rev:0,enc:null,data:null,updated_at:''}, gets=0, inflight=0;
  const wire=async pg=>{
    await pg.route('**/api/**',async route=>{
      inflight++;
      try{
        const req=route.request(),p=new URL(req.url()).pathname.replace(/^\/api\//,''),m=req.method();
        const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
        if(p==='state'&&m==='GET'){gets++;return await J(acct)}
        if(p==='state'&&m==='POST'){const b=JSON.parse(req.postData()||'{}');
          if((b.base||0)!==acct.rev)return await J({error:'conflict',rev:acct.rev,enc:acct.enc,data:acct.data,updated_at:acct.updated_at},409);
          acct={rev:acct.rev+1,enc:b.enc,data:b.data,updated_at:new Date().toISOString()};return await J({rev:acct.rev,updated_at:acct.updated_at})}
        if(p==='pulse')return await J({requests:0,unread:0,invites:0,last:null});
        return await J({});
      }finally{inflight--}
    });
  };
  let P;
  try{P=await boot({lang,seed:'lifter',page:{viewport:{width:phone[1],height:phone[2]},isMobile:true,hasTouch:true},wire})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){t(L+'a browser to run in',false,'no browser');return}
  try{
    const pg=P.page;
    const got=await pg.evaluate(async function(a){
      ST.sessions=[];ST.profile.bw=[];ST.profile.ms=[];ST.profile.bp=[];hevyImport(a.wk);measureImport(a.ms);
      ST.activities=a.acts;ST.daily=a.days;ST.settings.newDesign=true;
      const d=addDays(today(),-1);
      for(let i=0;i<3;i++){const b=Uint8Array.from(atob(a.jpg[i]),c=>c.charCodeAt(0));await bpStore(d,BP_POSES[i],new Blob([b],{type:'image/jpeg'}))}
      if(typeof closeSheet==='function')closeSheet();
      CL().token='t';CL().user={id:1,email:'lifter@example.com',handle:'lifter'};CL().consent={sync:{granted:true,at:Date.now(),v:'1'}};
      save();
      return{s:ST.sessions.length,a:ST.activities.length,bp:(ST.profile.bp||[]).length};
    },DATA);
    must(got.s===202&&got.a===580&&got.bp===1,'the history did not go in: '+JSON.stringify(got));
    const idle=async()=>{for(let i=0;i<120;i++){const busy=await pg.evaluate(()=>!!(SYNCING||(typeof PULSEBUSY!=='undefined'&&PULSEBUSY)));if(!busy&&!inflight)return;await pg.waitForTimeout(50)}};
    await pg.evaluate(()=>syncNow(true));await idle();
    must(acct.rev>0,'the device never seeded the account — nothing here would test the sync');
    /* The history above was put in by hand, so it has not yet been through the clean-up every state gets where it
       arrives (sorted by day, timed sets put right: data/sync.js syncApply). The first copy that comes back from the
       account does that, and the order of what is shown changes once. So one comes back before anything is measured. */
    acct=Object.assign({},acct,{rev:acct.rev+1});
    await pg.evaluate(()=>syncNow(true));await idle();
    must(await pg.evaluate(r=>CL().rev===r,acct.rev),'the account\'s copy did not come back before the measuring');
    /* Every drawing is counted: a whole one (render() for a tap) and a background one (renderBg). */
    await pg.evaluate(()=>{window.__bgWhole=0;window.__bgBack=0;const r=window.render;
      window.render=function(){if(BGNOW)window.__bgBack++;else window.__bgWhole++;return r.apply(this,arguments)}});

    /* Mark every node on screen, open what can be opened, swipe every strip. */
    const mark=()=>pg.evaluate(function(){
      const v=document.getElementById('view'), all=v.querySelectorAll('*');
      all.forEach(function(e){e.__bgMark=1});
      v.querySelectorAll('details').forEach(function(d){d.open=true});
      const strips=[];
      v.querySelectorAll('*').forEach(function(e){const c=getComputedStyle(e);
        if((c.overflowX==='auto'||c.overflowX==='scroll')&&e.scrollWidth>e.clientWidth+20){e.scrollLeft=Math.round((e.scrollWidth-e.clientWidth)/2);strips.push(e)}});
      window.__bgStrips=strips.map(function(e){return{e:e,x:e.scrollLeft}});
      window.__bgImgs=v.querySelectorAll('img').length;
      window.__bgCls=0;
      if(!window.__bgObs){window.__bgObs=new PerformanceObserver(function(l){l.getEntries().forEach(function(x){if(!x.hadRecentInput)window.__bgCls+=x.value})});window.__bgObs.observe({type:'layout-shift'})}
      return{nodes:all.length,strips:strips.length,imgs:window.__bgImgs,details:v.querySelectorAll('details').length};
    });
    const check=()=>pg.evaluate(function(){
      const v=document.getElementById('view'), all=v.querySelectorAll('*');
      let fresh=0, imgFresh=0; all.forEach(function(e){if(!e.__bgMark){fresh++;if(e.tagName==='IMG')imgFresh++}});
      const moved=window.__bgStrips.filter(function(s){return !document.contains(s.e)||Math.abs(s.e.scrollLeft-s.x)>1}).length;
      const closed=[].filter.call(v.querySelectorAll('details'),function(d){return !d.open}).length;
      return{fresh:fresh,imgFresh:imgFresh,moved:moved,closed:closed,cls:+window.__bgCls.toFixed(3),nodes:all.length};
    });
    /* The body map takes its place once its picture is decoded (bplOr, ui/body-figure.js): that first arrival is
       waited for, or on a loaded machine it falls between the mark and the check and reads as a redraw. */
    const open=async js=>{await pg.evaluate(new Function(js+';render();'));
      await pg.waitForFunction(()=>!document.querySelector('#view [data-bpl]'),null,{timeout:30000});await P.settled()};

    /* 1. 15 s on every screen with the timers and the sync running */
    for(const [name,js] of SCREENS){
      await open(js);await idle();
      const m=await mark();
      if(name==='Body')must(m.imgs>=3,'Body shows '+m.imgs+' pictures — the photos did not reach the screen, so nothing about reloading them is measured');
      const g0=gets;
      /* the traced trigger armed again: a remembered count of weigh-ins that this device and the account can no longer reach */
      await pg.evaluate(()=>{window.__bgWhole=0;window.__bgBack=0;const h=CL().hist,k='weigh-ins';h[k]=Object.assign({},h[k],{n:h[k].n+3});save()});
      await pg.waitForTimeout(7000);
      const g1=gets;
      /* another device pushed (the account is a revision ahead) and the sync pulls, as it does when the app comes back
         (a sync still running takes it as a push, and the account answers 409 with its copy: merged in the same way) */
      acct=Object.assign({},acct,{rev:acct.rev+1,updated_at:new Date().toISOString()});
      await pg.evaluate(()=>{syncNow(true)});
      await pg.waitForTimeout(8000);await idle();
      const c=await check(), r=await pg.evaluate(()=>({whole:window.__bgWhole,back:window.__bgBack,rev:CL().rev}));
      t(L+name+': 15 s with the timers and the sync running: the account is asked '+(g1-g0)+' time(s) in the first 7 s (was every 4.4 s) and '+(gets-g0)+' in all, and another device\'s revision is merged in ('+r.rev+' of '+acct.rev+'); '+
        'the screen is redrawn in the background '+r.back+' time(s) and whole '+r.whole+' time(s) (nothing it shows changed)',
        g1-g0<=1&&gets-g0<=2&&r.rev===acct.rev&&r.back===0&&r.whole===0,JSON.stringify({gets:gets-g0,first7:g1-g0,r}));
      t(L+name+': after those 15 s every node is the one that was there ('+c.fresh+' of '+c.nodes+' new, '+c.imgFresh+' of '+m.imgs+' pictures new), '+
        'every strip keeps its offset ('+m.strips+' strips, '+c.moved+' moved), every opened section stays open ('+c.closed+' of '+m.details+' closed), nothing shifts (layout shift '+c.cls+')',
        c.fresh===0&&c.moved===0&&c.closed===0&&c.cls<=0.05,JSON.stringify(c));
    }

    /* 2 and 3, with the page's clock held still. "Nothing changed" must include the time: the caffeine card's
       "now" marker (ui/screen-supps.js, .cafnow / .caftop, left:N%) moves every minute or so, and a step falling
       between the mark and the redraw replaced those two spans — "uk: Food … (2 of 366 new)" on PR #253's CI,
       under load, at 07:06 UTC. A moved marker is a real change. (In 1 nothing is redrawn at all, so the clock runs.) */
    await pg.clock.setFixedTime(new Date(await pg.evaluate(()=>Date.now())));
    {const a=await pg.evaluate(()=>Date.now());await pg.waitForTimeout(250);const b=await pg.evaluate(()=>Date.now());
      must(a===b,'the page clock did not hold still ('+a+' → '+b+'), so a moved "now" marker would read as a needless redraw')}
    /* 2. one background redraw on every screen, nothing on it changed */
    for(const [name,js] of SCREENS){
      await open(js);
      const m=await mark();
      await pg.evaluate(()=>renderBg());await P.settled();
      const c=await check();
      t(L+name+': a background redraw with nothing changed keeps every node ('+c.fresh+' of '+c.nodes+' new, '+c.imgFresh+' of '+m.imgs+' pictures new)',c.fresh===0,JSON.stringify(c));
      t(L+name+': every sideways strip keeps its offset ('+m.strips+' strips, '+c.moved+' moved) and every opened section stays open ('+c.closed+' closed)',c.moved===0&&c.closed===0);
      t(L+name+': nothing shifts (layout shift '+c.cls+')',c.cls<=0.05);
    }
    /* 3. something shown changes: only that part is new */
    await open(SCREENS[0][1]);
    await mark();
    await pg.evaluate(()=>{ST.profile.bw.unshift({date:today(),kg:81.7});save();renderBg()});await P.settled();
    const c3=await check();
    t(L+'Health after a weigh-in arrives: only the part that shows it is new ('+c3.fresh+' of '+c3.nodes+' nodes), the strip keeps its offset ('+c3.moved+' moved)',
      c3.fresh>0&&c3.fresh<c3.nodes/2&&c3.moved===0,JSON.stringify(c3));
    t(L+'no page errors',P.clean(),P.errors.slice(0,3).join(' | '));
  }catch(e){fail++;console.log('FAIL '+L+e.message)}
  finally{await P.close()}
}

(async()=>{
  await Promise.all(['en','uk'].flatMap(lang=>PHONES.map(ph=>run(lang,ph))));
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exit(1);
})();
