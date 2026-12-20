/* OVERHUMAN — a tab's badge counts what that tab shows, and nothing else.

   Ivan, 20 Dec: the More tab carried a red 1 and nothing on More said what it
   was («в More досі світиться одиничка… натискаючи на нього, я нічого не
   бачу»). It was the measurement check-in, which is done on Health («тільки в
   Health його можна робити»). His rule: «значок має світитися, якщо там щось
   є. І відноситься до того блоку».

   One source, tabNeeds(tab) (ui/pulse-ui.js). For every source of a count —
   the check-in due, friend requests, new messages, workout invites, all at
   once, none — and for every tab, through the running app:
     - the tab's badge is the sum of the counts that tab itself shows
       (More: its «Needs you» rows; Health: the "Time to measure" card;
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
  {name:'the measurement check-in alone',signed:false,ms:1,req:0,msg:0,inv:0,want:{health:1,me:0},me:[],icon:1},
  {name:'friend requests',signed:true,ms:0,req:2,msg:0,inv:0,want:{health:0,me:2},me:['friends'],icon:2},
  {name:'new messages',signed:true,ms:0,req:0,msg:3,inv:0,want:{health:0,me:3},me:['chats'],icon:3},
  {name:'workout invites',signed:true,ms:0,req:0,msg:0,inv:1,want:{health:0,me:1},me:['invites'],icon:1},
  {name:'all of them at once',signed:true,ms:1,req:2,msg:1,inv:3,want:{health:1,me:6},me:['friends','chats','invites'],icon:7},
  {name:'nothing waiting',signed:true,ms:0,req:0,msg:0,inv:0,want:{health:0,me:0},me:[],icon:0}
];

(async function(){
  const res=[];
  for(const lang of ['en','uk']){
    for(const c of CASES){
      const p=await boot({lang,seed:'lifter',clock:'2026-12-20T09:30:00'});
      if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
      must(await p.value('ndOn()'),'the new design is off, so this is not the app Ivan saw');
      if(c.ms)must(await p.value('msIsDue()&&msSet().on'),'the lifter is not due a check-in on 20 Dec, so the 1 this test is about is not there');
      const r=await p.page.evaluate(READ,{c,tabs:TABS});
      const taps={};
      for(const k of c.me){
        taps[k]=await p.page.evaluate(function(k){
          TAB='me';NAV=[];CHAT=null;closeSheet&&closeSheet();render();
          const b=document.querySelector('[data-need="'+k+'"]');if(!b)return null;b.click();
          return[NAV.length?NAV[NAV.length-1].screen:null,CREW];
        },k);
      }
      if(c.ms)taps.ms=await p.page.evaluate(function(){
        TAB='health';NAV=[];CHAT=null;closeSheet&&closeSheet();render();
        const b=document.querySelector('.bdue button');if(!b)return false;b.click();
        return !!document.querySelector('#scrim .sheetc #ms_d');
      });
      /* What Ivan saw, then the two ways it goes out. */
      let after=null;
      if(c.ms&&!c.signed)after=await p.page.evaluate(function(){
        const n=function(tab){const b=document.querySelector('nav.tabbar [data-tab="'+tab+'"] .badge');return b?+b.textContent.trim():0};
        closeSheet&&closeSheet();TAB='health';NAV=[];
        ST.settings.msRemind=false;save();render();const off=[n('health'),n('me')];
        ST.settings.msRemind=true;save();render();const on=[n('health'),n('me')];
        ST.profile.ms=[{date:today(),waist:85}];save();render();const done=[n('health'),n('me')];
        return{off:off,on:on,done:done};
      });
      res.push({lang,c,r,taps,after,errors:p.errors.slice()});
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
      c.me.forEach(function(k){is(x.taps[k],['crew',k],'the '+k+' row')});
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
