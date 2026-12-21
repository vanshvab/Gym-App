/* The new design — Settings → App → "New design".

   Ivan, 10 Dec: "the prototype has to be deployed". It shipped behind a switch;
   since 14 Dec ("Він вже має бути у всіх") it is ON for everyone and the switch
   takes a person back. This test holds four claims:

     1. OFF is the classic app. With the switch turned off the bar, the swipe and
        every tab's root are what they were; and turning it on and off again
        leaves no trace (the roots draw the same markup as before).
     2. The arithmetic of the sport screens (domain/endur-stats.js) agrees with a
        sum written out here independently, on thousands of generated workouts.
     3. ON is the new structure, and it is kept: five tabs with their names, the
        three switches, the choice surviving a real reload; drawing any of it
        writes nothing to the state.
     4. Every designed block the new design moves is the same block in its new
        place — markup, every element's box, its first margins — read with the
        same reader as test/block-moved.test.js (T03), on the same state. The
        wrapper chain is the one thing allowed to differ: the block has a new
        parent by design. The twelve-week chart is drawn without its Weight
        mode (R3, Ivan 10 Dec) and is checked for exactly that.

   Lints for the new screens run in the shared lists (test/sweep.js ND_SCREENS:
   layout, accessibility, both language sweeps, the inventory). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {boot,must}=require('./probe.js');
const {compare,READ,STATE,CLOCK}=require('./block-moved.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

/* The block-moved judge (compare) without the two things a new place changes by
   design: the wrapper chain (a new parent) and the element's TOP and BOTTOM
   margins (the space to its neighbours, which uiBlocks owns in the new design). Boxes may differ by half a pixel —
   the rounding of a box that now sits at another fractional height — no more. */
function same(a,b){
  const out=[];
  /* the body map numbers its drawings as the page goes (#bm3, #bm4): the number is not the block */
  const bm=x=>x.replace(/\bbm\d+\b/g,'bm');
  if(bm(a.html)!==bm(b.html))out.push(compare({html:bm(a.html),geo:a.geo},{html:bm(b.html),geo:a.geo})[0]);
  const m=x=>{const v=x.split(' ');return v[1]+' '+v[3]};
  if(m(a.geo.margin)!==m(b.geo.margin))out.push('margins '+a.geo.margin+' -> '+b.geo.margin);
  const A=a.geo.boxes,B=b.geo.boxes;
  if(A.length!==B.length)out.push('elements '+A.length+' -> '+B.length);
  else for(let i=0;i<A.length;i++){const x=A[i].split(' '),y=B[i].split(' ');
    if(x[3]==='0'&&x[4]==='0'&&y[3]==='0'&&y[4]==='0')continue;      // an empty anchor (0 × 0) has a place, not a look
    if(x[0]!==y[0]||x.slice(1).some((v,k)=>Math.abs(+v-+y[k+1])>0.5)){out.push('box '+i+': '+A[i]+' -> '+B[i]);break}}
  return out;
}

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
  const roots=()=>pg.evaluate(()=>{const n=h=>h.replace(/\bbm\d+\b/g,'bm#');const out={};
    [['train',viewTrain],['food',viewFood],['strat',viewStrategy],['prog',viewProg],['me',viewMe]].forEach(([k,f])=>{TAB=k;NAV=[];out[k]=[n(viewFor(null,null)),n(f())]});TAB='train';return out});

  /* ---------- 1. off is the classic app ---------- */
  /* Ivan, 14 Dec: "Він вже має бути у всіх" — never touched is ON now; off is the
     person's own switch (test/new-design-everyone.test.js holds the default). */
  await t('on by default, the classic five once the person switches it off',async function(){
    eq(await pg.evaluate(()=>[ST.settings.newDesign,ndOn()]),[undefined,true],'setting never touched / ndOn');
    eq(await bar(),['health','train','food','prog','me'],'tab bar by default');
    await pg.evaluate(()=>{setNdS('0');closeSheet()});
    eq(await pg.evaluate(()=>[ST.settings.newDesign,ndOn()]),[false,false],'switched off / ndOn');
    eq(await bar(),['train','food','strat','prog','me'],'tab bar');
    eq(await pg.evaluate(()=>SWIPE_TABS.slice()),['train','food','prog','me'],'swipe');
  });
  const before=await roots();
  await t('off: each tab draws its root exactly as its screen function does',async function(){
    Object.keys(before).forEach(k=>{if(before[k][0]!==before[k][1])throw new Error(k+' differs from its screen')});
  });

  /* ---------- 3. on: the structure, kept, and drawing writes nothing ---------- */
  /* Ivan, 11 Dec: no names under the icons any more (Q8 reversed) - only the live tab shows its name, in its pill;
     VoiceOver hears every tab's name. */
  await t('on: Health · Sport · Food · Analytics · More, every one named for VoiceOver, only the live tab by its pill',async function(){
    await pg.evaluate(()=>setNdS('1'));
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
      setSheet();const set=calls('#view .setpage');NAV=[];render();   // Settings, a screen since 20 Dec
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
  await t('on: Strategy, if it was open, becomes Food on its Strategy mode — the same page',async function(){
    const r=await pg.evaluate(()=>{setNdS('0');TAB='strat';NAV=[];render();viewSet('food.scope','log');setNdS('1');closeSheet();
      return [TAB,viewOf('food.scope','')]});
    eq(r,['food','strategy'],'tab / mode');
  });
  await t('off again: the bar and every root are as before it was ever turned on',async function(){
    await pg.evaluate(()=>{setNdS('0');closeSheet()});
    eq(await bar(),['train','food','strat','prog','me'],'tab bar');
    const after=await roots();
    Object.keys(after).forEach(k=>{if(after[k][0]!==after[k][1])throw new Error(k+' does not draw its classic screen after the switch was used')});
  });
  if(P.errors.length){console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '));fail++}
  await P.close();

  /* ---------- 4. moved blocks are the same blocks ---------- */
  const B=await boot({lang:'uk',seed:'none',clock:CLOCK,page:{viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  must(B,'no browser for the block check');
  const bp=B.page;
  await bp.addScriptTag({path:path.join(__dirname,'fixture-lifter.js')});
  await bp.evaluate(function(){let x=20261207;Math.random=function(){x=(x*1103515245+12345)%2147483648;return x/2147483648};seedDemo();save()});
  await bp.addScriptTag({content:'window.__READ='+READ.toString()+
    /* readers for blocks that take an argument, or are drawn in part */
    ';window.__recTop=function(){return recoverySection(true)};window.__recPat=function(){return recNoTitle(recPatternsHtml(recoveryPeriod(RECP.mode,RECP.off)))};window.__recHow=function(){return recNoTitle(recImproveHtml(recoveryPeriod(RECP.mode,RECP.off)))};'});
  const garmin=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','garmin-format','week-bad-night.json'),'utf8'));
  await bp.evaluate('('+STATE.toString()+')('+JSON.stringify({garmin})+')');
  await bp.addStyleTag({content:'nav.tabbar,.appbar,#wbar,.wbar{visibility:hidden!important}*,*::before,*::after{transition:none!important;animation:none!important}'});
  const OLD={body:"NAV=[{screen:'body'}]",acts:"NAV=[{screen:'acts'}]",strategy:"NAV=[{screen:'strategy'}]",me:"NAV=[];TAB='me'",food:"NAV=[];TAB='food'",prog:"NAV=[];TAB='prog'"};
  const NEW={health:"NAV=[];TAB='health'",gym:"viewSet('sport.scope','gym');NAV=[];TAB='train'",all:"viewSet('stats.scope','all');NAV=[];TAB='prog'",
    sgym:"viewSet('stats.scope','gym');NAV=[];TAB='prog'",log:"viewSet('food.scope','log');NAV=[];TAB='food'",pat:"NAV=[{screen:'recPat'}]",how:"NAV=[{screen:'recHow'}]"};
  const ROWS=[['bodyWeight','body','health'],['bodyTape','body','health'],['bodyFat','body','health'],['bodyPhotos','body','health'],['bodyRemind','body','health'],
    ['.bdue','body','health'],['__recTop','acts','health'],['__recPat','acts','pat'],['__recHow','acts','how'],['cycleCard','strategy','health'],
    ['historyStrip','me','gym'],['actWeekCard','acts','all'],['triCard','acts','all'],['viewFood','food','log'],
    /* Overall is overall (Ivan, 11 Dec): the volume block of Progress, on top */
    ['#progvol','prog','all']];
  const probs=[],missing=[];let n=0;
  const draw=async(go,nd,lang,theme)=>bp.evaluate(function(a){if(SHEET)closeSheet();ST.settings.lang=a.lang;ST.settings.theme=a.theme;applyTheme();
    ST.settings.newDesign=a.nd;eval(a.go);render();window.scrollTo(0,0)},{go,nd,lang,theme});
  const read=r=>bp.evaluate(function(o){return window.__READ(o)},'.#'.indexOf(r[0].charAt(0))>=0?{sel:r[0]}:{fn:r[0]});
  for(const [dev,w,h] of [['se',375,667],['13',390,664]])for(const theme of ['dark','light'])for(const lang of ['uk','en']){
    await bp.setViewportSize({width:w,height:h});await bp.emulateMedia({colorScheme:theme});
    for(const r of ROWS){
      await draw(OLD[r[1]],false,lang,theme);await bp.waitForTimeout(150);const a=await read(r);
      await draw(NEW[r[2]],true,lang,theme);await bp.waitForTimeout(150);const b=await read(r);
      const id=r[0]+' '+dev+'-'+theme+'-'+lang;
      if(!a||a.empty||!b||b.empty){missing.push(id+(!a||a.empty?' (old place)':' (new place)'));continue}
      const d=same(a,b);
      if(d.length)probs.push(id+': '+d.join('; '));n++;
    }
    /* R3: the twelve-week chart in Analytics · Gym, without its Weight mode — and only that */
    await draw(OLD.me,false,lang,theme);const mo=await bp.evaluate(()=>[...document.querySelectorAll('.mechart .mech-seg button')].map(b=>b.getAttribute('onclick')));
    await draw(NEW.sgym,true,lang,theme);const mn=await bp.evaluate(()=>[...document.querySelectorAll('.mechart .mech-seg button')].map(b=>b.getAttribute('onclick')));
    if(JSON.stringify(mo.filter(x=>x.indexOf("'bw'")<0))!==JSON.stringify(mn)||mo.length!==mn.length+1)probs.push('meChart '+dev+'-'+theme+'-'+lang+': '+JSON.stringify(mo)+' -> '+JSON.stringify(mn));
  }
  await t('every moved block is drawn in its old place and in its new one',async function(){if(missing.length)throw new Error(missing.join('\n    '))});
  await t('every moved block is the same block in its new place: markup, boxes, margins; the twelve-week chart loses only its Weight mode (R3)',async function(){
    if(probs.length)throw new Error(probs.length+':\n    '+probs.slice(0,12).join('\n    '));
    must(n>=ROWS.length*8-missing.length,'compared only '+n);
  });
  if(B.errors.length){console.log('FAIL page errors: '+B.errors.slice(0,3).join(' | '));fail++}
  await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
