/* The tab registry — T04 of the redesign (docs/redesign/tasks.md,
   architecture.md § 2). Tab ids used to live in six places: the bar's own
   array, the chain of ifs in viewFor(), SWIPE_TABS, restoreUI()'s white list,
   the desktop's list of dashboard tabs, and the alias for friends. The
   redesign changes tabs; with six lists one of them is always forgotten.

   On this step the registry holds TODAY's tabs and nothing a person sees
   changes. The expected values below are written out by hand from the app as
   it was before the registry (main at 75474d7), not read off the registry:

     the bar, in order       train · food · strat · prog · me (icons train,
                             food, meso, prog, more; badge on me)
     a swipe moves between   train · food · prog · me (strat is a tap only)
     the desktop's columns   train, food, strat, prog, me, crew
     a start minutes later   every tab of the bar comes back as it was
                             (T05: a fresh place restores, Strategy too);
                             crew comes back as More with Friends open;
                             anything unknown opens the cold tab

   And no file but ui/tabs.js may hold a list of tab ids again. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

const BAR=[['train','Тренування'],['food','Їжа'],['strat','Стратегія'],['prog','Прогрес'],['me','Більше']];
const SWIPE=['train','food','prog','me'];
const DESK=['train','food','strat','prog','me','crew'];
/* saved tab, five minutes ago -> [TAB after start, top screen after start]; the cold tab is the gym (T05) */
const RESTORE={train:['train',null],food:['food',null],strat:['strat',null],prog:['prog',null],me:['me',null],
  crew:['me','crew'],nonsense:['train',null]};

(async function(){
  /* The classic table (the one written out above): since 14 Dec the new design is everyone's
     default, so the classic is the person's switch off — newDesignAll: never moved back on a reload. */
  const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844}},
    state:'ST.settings.newDesign=false;ST.settings.newDesignAll=1;'});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  try{
    await t('the registry is the one table: TABS and tabResolve exist',async function(){
      const ok=await pg.evaluate(function(){return typeof TABS!=='undefined'&&Array.isArray(TABS)&&typeof tabResolve==='function'&&typeof TAB_ALIAS==='object'});
      if(!ok)throw new Error('no TABS / TAB_ALIAS / tabResolve in the page');
    });
    await t('the bar draws today\'s five tabs, in order, with their names',async function(){
      const got=await pg.evaluate(function(){TAB='train';NAV=[];render();
        return [...document.querySelectorAll('#tabbar > button')].map(function(b){
          const m=(b.getAttribute('onclick')||'').match(/setTab\('(\w+)'\)/);return [m&&m[1],b.getAttribute('aria-label')]})});
      eq(got,BAR,'tab bar');
    });
    await t('each tab draws the same root as before the registry',async function(){
      const bad=await pg.evaluate(function(){
        const old={train:viewTrain,food:viewFood,strat:viewStrategy,crew:viewCrew,prog:viewProg,me:viewMe};
        /* the body map numbers its drawings (bm1, bm2 …) as it draws them */
        const n=function(h){return h.replace(/\bbm\d+\b/g,'bm#')};
        const out=[];Object.keys(old).forEach(function(k){TAB=k;NAV=[];
          if(n(viewFor(null,null))!==n(old[k]()))out.push(k)});return out});
      eq(bad,[],'tabs whose root changed');
    });
    await t('a swipe moves between the same four tabs',async function(){
      eq(await pg.evaluate(function(){return SWIPE_TABS.slice()}),SWIPE,'SWIPE_TABS');
    });
    await t('the desktop splits the same tabs into columns',async function(){
      eq(await pg.evaluate(function(){return DESK_COL_TABS.slice()}),DESK,'DESK_COL_TABS');
    });
    await t('a start minutes after leaving returns to the same tab',async function(){
      const got=await pg.evaluate(function(cases){
        const out={};
        Object.keys(cases).forEach(function(k){
          localStorage.setItem(UIKEY,JSON.stringify({v:2,tab:k,nav:[],ys:[0],logY:0,at:Date.now()-5*60000}));
          TAB='food';NAV=[];restoreUI();
          out[k]=[TAB,NAV.length?NAV[NAV.length-1].screen:null]});
        return out},RESTORE);
      eq(got,RESTORE,'restoreUI');
    });
    await t('tabResolve: a tab is itself, friends is More with Friends open, the unknown is nothing',async function(){
      const got=await pg.evaluate(function(){return [tabResolve('prog'),tabResolve('crew'),tabResolve('zzz')]});
      eq(got,[{tab:'prog',nav:[]},{tab:'me',nav:[{screen:'crew',params:{}}]},null],'tabResolve');
    });
    await t('no file but ui/tabs.js holds a list of tab ids',async function(){
      const root=path.join(__dirname,'..','public','js'), hits=[];
      const walk=function(d){fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){const f=path.join(d,e.name);
        if(e.isDirectory()){if(e.name!=='vendor')walk(f)}else if(f.endsWith('.js')&&!f.endsWith(path.join('ui','tabs.js'))){
          fs.readFileSync(f,'utf8').split('\n').forEach(function(l,i){
            /* an array literal naming two or more tab ids */
            if(/\[\s*'(train|food|strat|prog|me|crew)'\s*,\s*'(train|food|strat|prog|me|crew)'/.test(l))hits.push(path.relative(root,f)+':'+(i+1))})}})};
      walk(root);eq(hits,[],'lists of tab ids outside ui/tabs.js');
    });
    if(P.errors.length)throw new Error(P.errors[0]);
  }catch(e){console.log('FAIL '+e.message);fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
