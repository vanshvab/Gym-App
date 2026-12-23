/* OVERHUMAN — a tab's badge counts what that tab shows, and nothing else.

   Ivan, 20 Dec: the More tab carried a red 1 and nothing on More said what it
   was («в More досі світиться одиничка… натискаючи на нього, я нічого не
   бачу»). It was the measurement check-in, which is done on Health («тільки в
   Health його можна робити»). His rule: «значок має світитися, якщо там щось
   є. І відноситься до того блоку».

   One source, tabNeeds(tab) (ui/pulse-ui.js). For every source of a count —
   the check-in due, friend requests, new messages, workout invites, a learned
   limit proposed, all at once, none — and for every tab, through the running app:
     - the tab's badge is the sum of the counts that tab itself shows
       (More: its «Needs you» rows — requests, messages, invites, a learned
       limit waiting for a yes; Health: the "Time to measure" card;
       Sport, Food, Analytics: nothing asks there today, so no badge);
     - a tap on each item opens the place it is about;
     - the app icon's number is the sum of every tab's.
   The expected numbers are the counts this test sets, added by hand.
   And the case Ivan saw: the check-in due and nothing else lights Health, not
   More, and goes out when the check-in is done or the reminder is off.

   Boots through test/probe.js. */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const TABS=['health','train','food','prog','me'];
/* test/learn.test.js brokenBlock, in the page: week 1 at 10 reps, then two chest days that cannot tie them. */
const BLOCK=function(){
  const id=n=>CAT.find(e=>e.name===n).id;
  const m=newMeso({name:'Block 1',weeks:5,goal:'bulk',days:[
    {name:'A',slots:[{exId:id('Dumbbell Bench Press'),sets:3,repLow:6,repHigh:10},{exId:id('Cable Fly'),sets:2,repLow:12,repHigh:20},{exId:id('Lat Pulldown'),sets:3}]},
    {name:'B',slots:[{exId:id('Incline Dumbbell Press'),sets:3},{exId:id('Seated Cable Row'),sets:3}]}]});
  activateMeso(m);
  let n=ST.sessions.length;
  const S=(w,reps,rir)=>({w,reps,rir:rir==null?'':rir,done:true,warm:false,fail:rir===0});
  const run=(week,day,sets,fb)=>{
    const d={id:'Block 1s'+(++n),date:addDays(today(),-120+n),started:Date.now(),mesoId:m.id,week,dayIdx:day,dayName:'x',fb:fb||{},
      entries:m.days[day].slots.map(sl=>{const e=exById(sl.exId),rows=sets[e.name];
        const rec=!!(m.mus[e.pri[0]]&&m.mus[e.pri[0]].rec==='due');
        return{exId:sl.exId,rec,sets:(rows||[]).map(r=>S(r[0],r[1],r[2]))}})};
    ST.draft=d;commitSession(d);
  };
  const dayA=(w,reps,rir)=>run(w,0,{'Dumbbell Bench Press':[[30,reps,rir],[30,reps,rir],[30,reps,rir]],'Cable Fly':[[15,15,3],[15,15,3]],'Lat Pulldown':[[60,10,3],[60,10,3],[60,10,3]]},{chest:{sore:1,pump:1},back:{sore:1,pump:1}});
  const dayB=(w,reps,rir)=>run(w,1,{'Incline Dumbbell Press':[[26,reps,rir],[26,reps,rir],[26,reps,rir]],'Seated Cable Row':[[60,10,3],[60,10,3],[60,10,3]]},{});
  dayA(1,10,3);dayB(1,10,3);dayA(2,8,0);dayB(2,8,0);
  ST.draft=null;save();
};
/* Set one case up; read every tab's badge and what that tab shows. */
const READ=function(a){
  const c=a.c;
  if(c.signed){ST.cloud={token:'test',user:{handle:'ivan',name:'Ivan'},synced:{},email:''}}else{ST.cloud=null}
  PULSE={requests:c.req,unread:c.msg,invites:c.inv,last:null};
  if(!c.ms){ST.profile.ms=[{date:today(),waist:85}]}
  let icon=null; navigator.setAppBadge=function(n){icon=n;return Promise.resolve()};navigator.clearAppBadge=function(){icon=0;return Promise.resolve()};
  const out={};
  a.tabs.forEach(function(tab){
    TAB=tab;NAV=[];CHAT=null;closeSheet&&closeSheet();render();
    const b=document.querySelector('nav.tabbar [data-tab="'+tab+'"] .badge');
    const rows=[].slice.call(document.querySelectorAll('[data-need]')).map(function(r){const x=r.querySelector('.badge');return[r.getAttribute('data-need'),x?+x.textContent.trim():0]});
    const cards=document.querySelectorAll('.bdue').length;
    const sec=document.querySelector('[data-need]');
    out[tab]={badge:b?+b.textContent.trim():0,rows:rows,cards:cards,
      title:sec&&sec.closest('.k-group')?sec.closest('.k-group').querySelector('.k-sec').textContent:null};
  });
  appBadge();
  return{tabs:out,icon:icon};
};

const CASES=[
  {name:'the measurement check-in alone',signed:true,alone:true,ms:1,req:0,msg:0,inv:0,want:{health:1,me:0},me:[],icon:1},
  {name:'friend requests',signed:true,ms:0,req:2,msg:0,inv:0,want:{health:0,me:2},me:['friends'],icon:2},
  {name:'new messages',signed:true,ms:0,req:0,msg:3,inv:0,want:{health:0,me:3},me:['chats'],icon:3},
  {name:'workout invites',signed:true,ms:0,req:0,msg:0,inv:1,want:{health:0,me:1},me:['invites'],icon:1},
  {name:'all of them at once',signed:true,ms:1,req:2,msg:1,inv:3,want:{health:1,me:6},me:['friends','chats','invites'],icon:7},
  /* a block whose chest breaks at the planned volume, built the way test/learn.test.js builds it
     through the real engine: the app proposes one step down for chest, and waits for a yes */
  /* how many limits it proposes is test/learn.test.js's business (chest's ceiling, and here its start too);
     what is held here is that More's badge and its row carry that number, whatever it is */
  {name:'a limit the app learned, waiting for a yes',signed:true,ms:0,req:0,msg:0,inv:0,learn:true,seed:'none',want:{health:0,me:'learn'},me:['learn'],icon:'learn'},
  {name:'nothing waiting',signed:true,ms:0,req:0,msg:0,inv:0,want:{health:0,me:0},me:[],icon:0}
];

(async function(){
  const res=[];
  for(const lang of ['en','uk']){
    for(const c of CASES){
      const p=await boot({lang,seed:c.seed||'lifter',clock:'2026-12-20T09:30:00'});
      if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
      must(await p.value("!!document.querySelector('button[data-tab=\"health\"]')"),'no Health tab is drawn, so this is not the app Ivan saw');
      if(c.ms)must(await p.value('msIsDue()&&msSet().on'),'the lifter is not due a check-in on 20 Dec, so the 1 this test is about is not there');
      if(c.learn)await p.page.evaluate(BLOCK);
      const lp=await p.value('learnProposals().map(r=>r.k)');
      if(c.learn)must(lp.indexOf('chest')>=0,'the broken block proposed nothing for chest: '+JSON.stringify(lp));
      else must(!lp.length,'the app proposes learned limits in a case that is not about them: '+JSON.stringify(lp));
      const want=Object.assign({},c.want), icon=c.icon==='learn'?lp.length:c.icon;
      Object.keys(want).forEach(k=>{if(want[k]==='learn')want[k]=lp.length});
      const r=await p.page.evaluate(READ,{c,tabs:TABS});
      const taps={};
      for(const k of c.me){
        taps[k]=await p.page.evaluate(function(k){
          TAB='me';NAV=[];CHAT=null;closeSheet&&closeSheet();render();
          const b=document.querySelector('[data-need="'+k+'"]');if(!b)return null;b.click();
          const top=NAV.length?NAV[NAV.length-1].screen:null;
          return k==='learn'?[top]:[top,crewTab()];
        },k);
      }
      if(c.ms)taps.ms=await p.page.evaluate(function(){
        TAB='health';NAV=[];CHAT=null;closeSheet&&closeSheet();render();
        const b=document.querySelector('.bdue button');if(!b)return false;b.click();
        /* the check-in, with the tape in it (Ivan, 22 Dec) */
        return !!document.querySelector('#view [data-ck="tape"]')&&NAV[NAV.length-1].screen==='checkin';
      });
      /* What Ivan saw, then the two ways it goes out. */
      let after=null;
      if(c.alone)after=await p.page.evaluate(function(){
        const n=function(tab){const b=document.querySelector('nav.tabbar [data-tab="'+tab+'"] .badge');return b?+b.textContent.trim():0};
        closeSheet&&closeSheet();TAB='health';NAV=[];
        ST.settings.msRemind=false;save();render();const off=[n('health'),n('me')];
        ST.settings.msRemind=true;save();render();const on=[n('health'),n('me')];
        ST.profile.ms=[{date:today(),waist:85}];save();render();const done=[n('health'),n('me')];
        return{off:off,on:on,done:done};
      });
      res.push({lang,c:Object.assign({},c,{want,icon}),r,taps,after,errors:p.errors.slice()});
      await p.close();
    }
  }
  for(const x of res){
    const c=x.c, pre=x.lang+' · '+c.name+': ', T=x.r.tabs;
    t(pre+'each tab\'s badge equals what that tab shows',function(){
      TABS.forEach(function(tab){
        const want=c.want[tab]||0, o=T[tab];
        is(o.badge,want,tab+' badge');
        const shown=tab==='me'?o.rows.reduce(function(s,r){return s+r[1]},0):tab==='health'?(c.ms?o.cards:0):0;
        is(shown,o.badge,tab+': the badge says '+o.badge+', the tab shows '+shown);
      });
      is(T.me.rows.map(function(r){return r[0]}),c.me,'More: one «Needs you» row per counted thing');
      if(c.me.length)is(T.me.title,x.lang==='en'?'Needs you':'Чекає на тебе','the section is titled');  // cyr-ok the Ukrainian title the test reads
      if(c.ms)is(T.health.cards,1,'Health shows no "Time to measure" card');
    });
    t(pre+'the More badge shows 1 and nothing on More says what — never',function(){
      is(T.me.badge,T.me.rows.reduce(function(s,r){return s+r[1]},0));
    });
    t(pre+'a tap on each item opens the place it is about',function(){
      c.me.forEach(function(k){is(x.taps[k],k==='learn'?['learn']:['crew',k],'the '+k+' row')});
      if(c.ms)is(x.taps.ms,true,'the Health card did not open the check-in');
    });
    t(pre+'the app icon is the sum of every tab',function(){
      is(x.r.icon,c.icon);
      is(TABS.reduce(function(s,k){return s+T[k].badge},0),c.icon,'the tabs');
    });
    if(x.after)t(pre+'the More badge shows 1 for measurements, which More cannot do',function(){
      is([T.health.badge,T.me.badge],[1,0],'due: Health 1, More 0');
      is(x.after.off,[0,0],'the reminder off');
      is(x.after.on,[1,0],'the reminder back on');
      is(x.after.done,[0,0],'the check-in done');
    });
    t(pre+'drew without errors',function(){is(x.errors,[])});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
