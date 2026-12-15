/* The new design — Settings → App → "New design".

   Ivan, 10 Dec: "the prototype has to be deployed". It shipped behind a switch;
   since 14 Dec it was on for everyone, and since 15 Dec it is the only design
   («ця штука, її взагалі не повинна бути. Тут повинен бути просто один
   дизайн»): the switch is gone. This test holds these claims:

     1. One design: whatever newDesign holds, the bar is the new five.
     2. The arithmetic of the sport screens (domain/endur-stats.js) agrees with a
        sum written out here independently, on thousands of generated workouts.
     3. ON is the new structure, and it is kept: five tabs with their names, the
        three switches, the choice surviving a real reload; drawing any of it
        writes nothing to the state.
     (Until 15 Dec a fourth claim compared every block the new design moved
     with the same block in its classic place. With no classic design there is
     no old place to draw, so it went with the switch.)

   Lints for the new screens run in the shared lists (test/sweep.js ND_SCREENS:
   layout, accessibility, both language sweeps, the inventory). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}


/* ---------- 2. the sums, against an independent formula ---------- */
const JS=path.join(__dirname,'..','public','js');
const ctx={};vm.createContext(ctx);
['core/dates.js','domain/endur-stats.js'].forEach(f=>vm.runInContext(fs.readFileSync(path.join(JS,f),'utf8')+'\n;this.addDays=addDays;this.weekStart=weekStart;'+
  (f.indexOf('endur')>0?'this.actSport=actSport;this.endurSum=endurSum;this.endurWeeks=endurWeeks;this.endurAny=endurAny;':''),ctx,{filename:f}));
/* By hand, from the kinds in domain/activities.js (ACT): which tab each is shown under. */
const BY_HAND={strength:'gym',run:'run',treadmill:'run',swim:'swim',bike:'bike',spin:'bike',hike:'other',walk:'other',snowboard:'other',ski:'other',other:'other'};
const KINDS=Object.keys(BY_HAND).concat(['kayak','sup','']);       // three kinds no table names: they must land in Other
function rnd(seed){let x=seed;return()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648}}

(async function(){
  await t('every kind of activity is shown under the sport written out by hand; an unknown kind under Other',async function(){
    KINDS.forEach(k=>{const want=BY_HAND[k]||'other';if(ctx.actSport(k)!==want)throw new Error(k+' → '+ctx.actSport(k)+', expected '+want)});
  });
  await t('the sums over a span equal a plain loop, on 3000 generated weeks of workouts',async function(){
    const r=rnd(20261210);
    for(let run=0;run<3000;run++){
      const base='2026-0'+(1+Math.floor(r()*9))+'-1'+Math.floor(r()*9), n=Math.floor(r()*12), list=[];
      for(let i=0;i<n;i++)list.push({type:KINDS[Math.floor(r()*KINDS.length)],date:ctx.addDays(base,Math.floor(r()*20)-6),
        dur:r()<.1?undefined:Math.round(r()*180),dist:r()<.3?undefined:Math.round(r()*800)/10,elev:r()<.5?undefined:Math.round(r()*900)});
      const sc=['bike','run','swim','other','gym'][run%5], from=base, to=ctx.addDays(base,7);
      const want={n:0,dur:0,dist:0,elev:0};
      for(const a of list){if((BY_HAND[a.type]||'other')!==sc)continue;if(a.date<from||a.date>=to)continue;
        want.n+=1;want.dur+=a.dur||0;want.dist+=a.dist||0;want.elev+=a.elev||0}
      const got=ctx.endurSum(list,sc,from,to);
      ['n','dur','dist','elev'].forEach(k=>{if(Math.abs(got[k]-want[k])>1e-9)throw new Error('run '+run+' '+sc+' '+k+': '+got[k]+' vs '+want[k])});
    }
  });
  await t('twelve weeks end with the week of the day, start on Mondays, and add up to the span they cover',async function(){
    const list=[{type:'run',date:'2026-12-07',dur:30},{type:'run',date:'2026-12-13',dur:40},{type:'run',date:'2026-12-14',dur:50},{type:'run',date:'2026-09-21',dur:20}];
    const wk=ctx.endurWeeks(list,'run',12,'2026-12-13');            // a Sunday
    eq(wk.length,12,'weeks');eq(wk[11].from,'2026-12-07','the last week starts on the Monday of the day');
    eq(wk[0].from,'2026-09-21','the first week');eq(wk[11].dur,70,'Mon 30 + Sun 40, not the next Monday');eq(wk[0].dur,20,'the first week');
    eq(ctx.endurAny([{type:'strength'}]),false,'only gym');eq(ctx.endurAny([{type:'strength'},{type:'kayak'}]),true,'anything else');
  });

  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)}
  const pg=P.page;
  const bar=()=>pg.evaluate(()=>{NAV=[];render();return [...document.querySelectorAll('#tabbar > button')].map(b=>((b.getAttribute('onclick')||'').match(/setTab\('(\w+)'\)/)||[])[1])});

  /* ---------- 1. one design ---------- */
  await t('one design: the new five whether newDesign was never set or is a stored false',async function(){
    eq(await pg.evaluate(()=>[ST.settings.newDesign,ndOn()]),[undefined,true],'setting never touched / ndOn');
    eq(await bar(),['health','train','food','prog','me'],'tab bar by default');
    await pg.evaluate(()=>{ST.settings.newDesign=false;save()});
    eq(await pg.evaluate(()=>ndOn()),true,'ndOn with a stored false');
    eq(await bar(),['health','train','food','prog','me'],'tab bar with a stored false');
    await pg.evaluate(()=>{delete ST.settings.newDesign;save()});
  });

  /* ---------- 3. on: the structure, kept, and drawing writes nothing ---------- */
  /* Ivan, 11 Dec: no names under the icons any more (Q8 reversed) - only the live tab shows its name, in its pill;
     VoiceOver hears every tab's name. */
  await t('on: Health · Sport · Food · Analytics · More, every one named for VoiceOver, only the live tab by its pill',async function(){
    eq(await bar(),['health','train','food','prog','me'],'tab bar');
    eq(await pg.evaluate(()=>{NAV=[];TAB='food';render();return[document.getElementById('tabbar').classList.contains('tcap'),
      [...document.querySelectorAll('#tabbar > button')].map(b=>b.getAttribute('aria-label')),
      [...document.querySelectorAll('#tabbar > button .tlbl')].map(e=>getComputedStyle(e).display==='none'?'':e.textContent)]}),
      [true,['Здоровʼя','Спорт','Їжа','Аналітика','Інше'],['','','Їжа','','']],'names');
    eq(await pg.evaluate(()=>SWIPE_TABS.slice()),['health','train','food','prog','me'],'swipe');
  });
  await t('on: it survives a real reload, and so does the mode of each switch',async function(){
    await pg.evaluate(()=>{viewSet('sport.scope','swim');viewSet('food.scope','strategy');viewSet('stats.scope','other')});
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);
    eq(await pg.evaluate(()=>ndOn()),true,'ndOn after reload');
    eq(await bar(),['health','train','food','prog','me'],'tab bar after reload');
    const sel=await pg.evaluate(()=>['train','food','prog'].map(k=>{TAB=k;NAV=[];render();
      const b=document.querySelector('.k-seg [aria-selected=true]');return b?(b.getAttribute('onclick')||'').match(/scopeSet\('[^']+','(\w+)'/)[1]:null}));
    eq(sel,['swim','strategy','other'],'the selected mode of Sport / Food / Analytics');
  });
  await t('on: drawing every tab and mode writes nothing to the state',async function(){
    const moved=await pg.evaluate(()=>{const snap=()=>JSON.stringify(typeof syncSnapshot==='function'?syncSnapshot():ST);
      const V=ST.settings.view, out=[];
      const draws=[['health',null,null]].concat(SPORT_SCOPES.map(v=>['train','sport.scope',v]),FOOD_SCOPES.map(v=>['food','food.scope',v]),STATS_SCOPES.map(v=>['prog','stats.scope',v]),[['me',null,null]]);
      for(const [tab,k,v] of draws){if(k)V[k]=v;const a=snap();TAB=tab;NAV=[];render();if(snap()!==a)out.push(tab+(v?':'+v:''))}
      for(const s of [{screen:'endurHist',params:{sc:'bike'}},{screen:'recPat',params:{}},{screen:'recHow',params:{}}]){const a=snap();NAV=[s];render();if(snap()!==a)out.push(s.screen)}
      NAV=[];return out});
    eq(moved,[],'drawn and changed the state');
  });
  /* Ivan, 11 Dec: the list of all activities has one home in the beta —
     Analytics · Overall → «Усі активності». Sport · Gym → Manage and the tile
     in More lost their entry (a move, not a removal: the screen is the same). */
  await t('on: the list of all activities is entered from Analytics · Overall and nowhere else',async function(){
    const found=await pg.evaluate(()=>{const V=ST.settings.view, out=[];
      const draws=[['health',null,null]].concat(SPORT_SCOPES.map(v=>['train','sport.scope',v]),FOOD_SCOPES.map(v=>['food','food.scope',v]),STATS_SCOPES.map(v=>['prog','stats.scope',v]),[['me',null,null]]);
      for(const [tab,k,v] of draws){if(k)V[k]=v;TAB=tab;NAV=[];render();
        const n=[...document.querySelectorAll('[onclick]')].filter(e=>/go\('acts'\)/.test(e.getAttribute('onclick'))).length;
        if(n)out.push(tab+(v?':'+v:'')+'×'+n)}
      NAV=[];return out});
    eq(found,['prog:all×1'],'entries to acts');
  });
  /* Ivan, 11 Dec: More · Data — «Підключення» and «Імпорт і експорт», one group.
     Every way in that the classic tile and Settings gave is reached from it, and
     More and Settings keep no second copy of those rows. */
  await t('on: More · Data gathers the connections and every import and export, with no second copy',async function(){
    const r=await pg.evaluate(()=>{const calls=sel=>[...document.querySelectorAll(sel+' [onclick]')].map(e=>e.getAttribute('onclick'));
      TAB='me';NAV=[];render();const more=calls('body');
      setSheet();const set=calls('#scrim');closeSheet();
      NAV=[{screen:'connect'}];render();const conn=calls('.k-screen');
      NAV=[{screen:'dataio'}];render();const io=calls('.k-screen');NAV=[];
      const has=(l,re)=>l.filter(x=>re.test(x)).length;
      return {group:[has(more,/connectOpen\(\)/),has(more,/go\('dataio'\)/),has(more,/dataSheet\(\)/)],
        settings:[has(set,/connectOpen\(\)/),has(set,/garminOpen\(\)/),has(set,/claudeOpen\(\)/)],
        conn:[has(conn,/garminOpen\(\)/),has(conn,/claudeOpen\(\)/)],
        io:['importFilesSheet()',"go('progImport')",'exportData()','importSheet()','wipe()'].map(f=>io.filter(x=>x===f).length),
        fns:['connectOpen','viewConnect','viewDataIo','importFilesSheet','coverageSheet','exportData','importSheet','wipe','garminOpen','claudeOpen'].filter(f=>typeof window[f]!=='function')}});
    eq(r.group,[1,1,0],'More: Connections, Import and export, no old tile');
    eq(r.settings,[1,0,0],'Settings: one row to Connections');
    eq(r.conn,[1,1],'Connections: Garmin, Claude');
    eq(r.io,[1,1,1,1,1],'Import and export: files, program, export, restore, erase');
    eq(r.fns,[],'functions that are missing');
  });
  await t('on: a mode never chosen is drawn from its default and is not written',async function(){
    const r=await pg.evaluate(()=>{delete ST.settings.view['sport.scope'];TAB='train';NAV=[];render();
      return [ST.settings.view['sport.scope']===undefined,(document.querySelector('.k-seg [aria-selected=true]').getAttribute('onclick')||'').indexOf("'gym'")>0]});
    eq(r,[true,true],'unwritten / Gym shown');
  });
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();

  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
