/* OVERHUMAN — the More tab's 1 has a row on More that says what it is.

   Ivan, 20 Dec: the More tab carried a red 1 and nothing on More said what it
   was. The tab's number (pulseTotal, data/pulse.js) counts the measurement
   check-in being due, and in the new design the Body tile that showed it is
   gone from More. He approved variant A: a «Needs you» section under the
   stats, one row per counted thing with its own count.

   For each kind of count — the check-in alone, friend requests, new messages,
   workout invites, all of them at once — the rows' badges add up to the
   number on the tab, and a tap on each row opens the place it is about. The
   expected totals are the counts this test sets, added by hand.

   Boots through test/probe.js. */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* What the More screen and the tab bar say, after one case is set up. */
const READ=function(c){
  if(c.signed){ST.cloud={token:'test',user:{handle:'ivan',name:'Ivan'},synced:{},email:''}}else{ST.cloud=null}
  PULSE={requests:c.req,unread:c.msg,invites:c.inv,last:null};
  if(!c.ms){ST.profile.ms=[{date:today(),waist:85}]}
  TAB='me';NAV=[];CHAT=null;closeSheet&&closeSheet();render();
  const tab=document.querySelector('nav.tabbar [data-tab="me"] .badge');
  const rows=[].slice.call(document.querySelectorAll('#app [data-need], main [data-need], [data-need]'));
  return{tab:tab?+tab.textContent.trim():0,
    rows:rows.map(function(r){const b=r.querySelector('.badge');return[r.getAttribute('data-need'),b?+b.textContent.trim():0]}),
    sec:!!rows.length&&!!rows[0].closest('.k-group')&&rows[0].closest('.k-group').querySelector('.k-sec').textContent};
};

const CASES=[
  {name:'the measurement check-in alone',signed:false,ms:1,req:0,msg:0,inv:0,want:1,kinds:['ms']},
  {name:'friend requests',signed:true,ms:0,req:2,msg:0,inv:0,want:2,kinds:['friends']},
  {name:'new messages',signed:true,ms:0,req:0,msg:3,inv:0,want:3,kinds:['chats']},
  {name:'workout invites',signed:true,ms:0,req:0,msg:0,inv:1,want:1,kinds:['invites']},
  {name:'all of them at once',signed:true,ms:1,req:2,msg:1,inv:3,want:7,kinds:['ms','friends','chats','invites']}
];

(async function(){
  const res=[];
  for(const lang of ['en','uk']){
    for(const c of CASES){
      const p=await boot({lang,seed:'lifter',clock:'2026-12-20T09:30:00'});
      if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
      must(await p.value('ndOn()'),'the new design is off, so this is not the More Ivan saw');
      if(c.ms)must(await p.value('msIsDue()&&msSet().on'),'the lifter is not due a check-in on 20 Dec, so the 1 this test is about is not there');
      const r=await p.page.evaluate(READ,c);
      /* A tap on each row: where it leads. */
      const taps={};
      for(const k of c.kinds){
        taps[k]=await p.page.evaluate(function(a){
          const c=a.c;TAB='me';NAV=[];CHAT=null;closeSheet&&closeSheet();render();
          const b=document.querySelector('[data-need="'+a.k+'"]');if(!b)return null;b.click();
          const top=NAV.length?NAV[NAV.length-1].screen:null;
          return{top:top,crew:typeof CREW==='string'?CREW:null,
            ms:!!document.querySelector('#scrim .sheetc #ms_d')};
        },{c,k});
      }
      res.push({lang,c,r,taps,errors:p.errors.slice()});
      await p.close();
    }
  }
  for(const x of res){
    const c=x.c, pre=x.lang+' · '+c.name+': ';
    t(pre+'the More tab\'s number has rows on More that add up to it',function(){
      is(x.r.tab,c.want,'the tab badge');
      is(x.r.rows.reduce(function(s,r){return s+r[1]},0),c.want,'the rows\' badges on More ('+JSON.stringify(x.r.rows)+')');
      is(x.r.rows.map(function(r){return r[0]}),c.kinds,'one row per counted thing');
      is(x.r.sec,x.lang==='en'?'Needs you':'Чекає на тебе','the section is titled');  // cyr-ok the Ukrainian title the test reads
    });
    t(pre+'a tap on each row opens the place it is about',function(){
      c.kinds.forEach(function(k){
        const g=x.taps[k];
        if(k==='ms')is(g&&g.ms,true,'the measurement row did not open the check-in');
        else is(g&&[g.top,g.crew],['crew',k],'the '+k+' row');
      });
    });
    t(pre+'drew without errors',function(){is(x.errors,[])});
  }
  /* Nothing waiting: no section at all. */
  const p=await boot({lang:'en',seed:'lifter',clock:'2026-12-20T09:30:00'});
  const r=await p.page.evaluate(READ,{signed:false,ms:0,req:0,msg:0,inv:0});
  t('nothing waiting: no badge and no «Needs you» section',function(){is([r.tab,r.rows.length,r.sec],[0,0,false])});
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
