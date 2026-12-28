/* "Nothing has gone" — Ivan's rule, 10 Dec: everything the app has stays. A
   control may be improved, added, fixed; taking one away, or moving it to
   another screen, needs his say-so first.

   This test walks every screen and every sheet the layout lint walks (same
   list, same fixture, same frozen afternoon), collects each control and field
   that is on screen and keys it by what a person would call it — screen, role
   and accessible name — never by class, position or markup, so a redesign
   that keeps the control keeps the key.

     test/ui-inventory.baseline.json   every key ever seen. It can only grow:
                                       a key that was in the committed list is
                                       still in it (checked against git HEAD).

   Moving a control to another screen, or reordering, is allowed (Ivan, 10 Dec):
   a control counts as present when its role and name are found on ANY screen
   or sheet. Only a control that is found nowhere is gone, and that is a red
   test. Showing it differently is not this test's business (the rule in
   CLAUDE.md asks Ivan first for any change to a designed block).

   New controls are free: they are reported and `--grow` adds them.
   Control keys are read in English, on an iPhone 13, so a missing translation
   cannot hide one. `--report` prints what was found.

   A list drawn from reference data — the exercise catalogue, the countries —
   is one control, not one per entry: its rows (DATA_ROWS below) are keyed
   as the list ("screen|list|rows: exercise"), so a movement added to or
   renamed in the catalogue does not read as a control removed or added.
   The row's own key is still read, only to keep the keys committed before
   this was in place covered; it is never added to the baseline.

   Not covered, said plainly: a screen the fixture cannot open (a sheet that
   needs something the demo lifter has not got) is skipped here exactly as it
   is in the lint, and a control that appears only in a state the fixture does
   not reach is not in the list until someone puts that state in. */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const {boot}=require('./probe.js');
const {SCREENS,SHEETS,CREW_SCREENS,CREW_SHEETS,CREW_OFF,LINT_CLOCK}=require('./layout-lint.test.js');
const BASE=path.join(__dirname,'ui-inventory.baseline.json');
/* A control renamed with Ivan's yes: {from, to, allowed:"дозвіл Івана, <date>"}.
   The old key may then be absent, as long as the new one is in the app.
   A control removed with Ivan's yes: {from, removed:true, allowed:"дозвіл Івана, <date>", why:"<his words>"}. */
const RENAMES=path.join(__dirname,'ui-inventory.renames.json');
const PERMIT=/^дозвіл Івана, \d{4}-\d\d-\d\d$/;
const GROW=process.argv.includes('--grow'), REPORT=process.argv.includes('--report');

/* Rows that are entries of reference data, not controls of their own: one key per list (its role), so the data
   can change. sel is matched on the control itself; name is the list's name in the key. */
const DATA_ROWS=[
  {sel:'.exrow',name:'rows: exercise'},                         // a movement of the catalogue (exList, search, pick, swap)
  {sel:'[onclick^="locPickCountry("]',name:'rows: country'},      // the country search of Location
  {sel:'[onclick^="locPickCity("]',name:'rows: city'},            // the city search of Location (data/cities.json)
  {sel:'.rcp-card',name:'rows: recipe'},                        // a dish of the recipe catalogue (data/recipes.js)
  {sel:'.bzt',name:'rows: basic food'}                          // a food of the catalogue (data/foods.js) on Add food
];

/* Runs inside the page. Returns the keys of every visible control in a layer; a row of reference data
   (o.rows) gives its list's key, and its own key goes to `data:`-prefixed keys the caller keeps apart. */
function INV(o){
  try{document.getAnimations().forEach(function(a){try{a.finish()}catch(e){}})}catch(e){}
  const out={};
  const vis=function(e){const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;
    for(let p=e;p&&p!==document;p=p.parentElement){const c=getComputedStyle(p);
      if(c.display==='none'||c.visibility==='hidden')return false}return true};
  const squash=function(t){return String(t||'').replace(/\s+/g,' ').trim()};
  const roleOf=function(e){
    const r=e.getAttribute('role');if(r)return r;
    const t=e.tagName.toLowerCase();
    if(t==='a')return 'link';
    if(t==='select')return 'select';
    if(t==='textarea')return 'textbox';
    if(t==='input'){const ty=(e.type||'text').toLowerCase();return ty==='text'||ty==='search'||ty==='number'||ty==='email'||ty==='tel'||ty==='password'||ty==='url'?'textbox':ty}
    return 'button';
  };
  const nameOf=function(e){
    let n=e.getAttribute('aria-label');
    if(!n&&e.getAttribute('aria-labelledby')){const l=document.getElementById(e.getAttribute('aria-labelledby'));if(l)n=l.textContent}
    if(!n&&e.id){const l=document.querySelector('label[for="'+e.id+'"]');if(l)n=l.textContent}
    if(!n&&(e.tagName==='INPUT'||e.tagName==='TEXTAREA'))n=e.getAttribute('placeholder')||'';
    if(!n&&e.tagName==='SELECT'){const l=e.closest('label');if(l)n=l.textContent}
    if(!n&&e.tagName!=='INPUT'&&e.tagName!=='SELECT'&&e.tagName!=='TEXTAREA'){const lines=String(e.innerText||e.textContent||'').split('\n').map(squash).filter(Boolean);n=lines[0]||''}
    if(!n)n=e.getAttribute('title');
    if(!n){const im=e.querySelector('img[alt]');if(im)n=im.getAttribute('alt')}
    n=squash(n);
    /* an icon-only control: the icon it draws, then the id, then what it calls */
    if(!n){const u=e.querySelector('use');const h=u&&(u.getAttribute('href')||u.getAttribute('xlink:href'));if(h)n='icon '+h.replace('#','')}
    if(!n&&e.id)n='#'+e.id.replace(/\d+/g,'#');
    if(!n){const oc=e.getAttribute('onclick')||'';const m=oc.match(/[A-Za-z_$][\w$]*/);if(m)n='does '+m[0]}
    /* numbers and dates move with the data, not with the design */
    return n.replace(/\d+([.,:]\d+)*/g,'#').slice(0,48);
  };
  const SEL='button,a[href],a[onclick],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=slider],[role=menuitem],[onclick]';
  [...o.root.querySelectorAll(SEL)].forEach(function(e){
    if(!vis(e))return;
    /* a clickable wrapper around real buttons is not itself a control */
    const k=o.screen+'|'+roleOf(e)+'|'+nameOf(e);
    const row=(o.rows||[]).find(function(d){return e.matches(d.sel)});
    if(row){out[o.screen+'|list|'+row.name]=1;out['data:'+k]=1;return}
    out[k]=1;
  });
  return Object.keys(out);
}

/* Draws one entry of the lint's lists the way the walk does. The session a crew or admin entry signs in with ends
   here, before the next entry, never while its own screen is still to be read (layout-lint, CREW_OFF). */
function drawEntry(pg,S,cam){
  return pg.evaluate(function(a){
    eval(a.off);
    if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
    if(SHEET)closeSheet(); document.documentElement.classList.remove('kb');
    ST.settings.lang='en'; ST.settings.newDesign=false; eval(a.cam); eval(a.go); if(!a.sheet)render();
  },{go:S.go,sheet:S.id.startsWith('sheet:'),off:CREW_OFF,cam:cam||''});
}
/* The account's row on Admin › Sync, read after an answer the previous screen asked for has come in late.
   Returns whether such an answer did arrive while the screen stood, and the screen's keys. */
async function lateAnswer(){
  const held=[];let hold=true;
  const P=await boot({wire:pg=>pg.route('**/api/admin/**',function(r){if(hold)held.push(r);else r.continue()}),lang:'en',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P)return null;
  const pg=P.page; await pg.addScriptTag({content:'window.__INV='+INV.toString()});
  const S=CREW_SCREENS.find(function(s){return s.id==='adm-sync'});
  await drawEntry(pg,{id:'admin signed out',go:"NAV=[{screen:'admin'}]"});      // what closing a left-over search draws
  await pg.waitForFunction(function(){return ADMC.overview&&ADMC.overview.busy});
  await drawEntry(pg,S);
  await pg.evaluate(function(){window.__bg=0;const f=window.renderBg;window.renderBg=function(){window.__bg++;return f.apply(this,arguments)}});
  hold=false;const n=held.length;await Promise.all(held.map(function(r){return r.continue()}));
  await pg.waitForFunction(function(n){return window.__bg>=n},n);
  const keys=await pg.evaluate(function(){return window.__INV({root:document.getElementById('view'),screen:'adm-sync'})});
  await P.close();
  return {n,keys};
}

async function collect(){
  const P=await boot({lang:'en',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:664},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P)return null;
  const pg=P.page; await pg.addScriptTag({content:'window.__INV='+INV.toString()});
  await pg.addScriptTag({content:'window.__OFF='+fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8')});
  const found=new Set(), data=new Set(), broken=[];
  let shell=false;
  /* The exercise list shows 60 rows and "show more" for the rest, so a movement added to the catalogue pushes
     later ones onto page two: they have not gone, but the first page alone no longer shows them. The list is
     walked once more with every page open (last, so nothing after it inherits the open pages). */
  const ALLPAGES={id:'exList',go:"window.__exn=99;NAV=[{screen:'exList'}]"};
  /* Settings signed in: the Location row is drawn only then (Ivan, 14 Dec: no location without an account).
     Last of all, so nothing after it is drawn signed in. Its layout is the lint's 'sheet:profile'. */
  const SIGNED={id:'settings signed in',go:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};NAV=[{screen:'settings'}]"};
  /* Since 15 Dec the Location row is a line of the Profile sheet (Ivan: «Це треба щоб було в налаштуванні
     профілю»), so Profile is walked signed in too. */
  const SIGNED_ID={id:'profile signed in',go:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};NAV=[{screen:'settings'},{screen:'setId'}]"};
  /* Notifications, signed in: Settings lists it only then (a screen since 20 Dec). */
  const SIGNED_NOTIF={id:'notifications signed in',go:"CL().token='t';CL().user={handle:'ivan',name:'Ivan'};NAV=[{screen:'settings'},{screen:'setNotif'}]"};
  /* The photo camera draws its shutter and its flip only with a camera that answers. A headless browser has
     none, or refuses it (CI: both buttons were "gone"), so while that screen is walked the page gets a camera that
     behaves like one, as test/body-photos.test.js gives it: a live MediaStream from a canvas. Put back after. */
  const CAMERA_ON="window.__gum0=window.__gum0||navigator.mediaDevices.getUserMedia;BPCAM_NO=false;"+
    "navigator.mediaDevices.getUserMedia=async function(){const cv=document.createElement('canvas');cv.width=640;cv.height=480;"+
    "const g=cv.getContext('2d');g.fillStyle='#456';g.fillRect(0,0,640,480);return cv.captureStream(25)};";
  const CAMERA_OFF="if(window.__gum0){navigator.mediaDevices.getUserMedia=window.__gum0;window.__gum0=null}";
  const CAMERA_SCREENS=['bpCam'];
  /* A screen whose list arrives after a fetch is read once the fetch has ended, not whenever it happens to: the
     city search drew its cities only when an earlier screen had already loaded data/cities.json. */
  const SETTLE={'search-city':'locLoad()'};
  for(const S of SCREENS.concat(SHEETS,[ALLPAGES,SIGNED,SIGNED_ID,SIGNED_NOTIF],CREW_SCREENS,CREW_SHEETS)){
    const sheet=S.id.startsWith('sheet:');
    try{
      await drawEntry(pg,S,CAMERA_SCREENS.indexOf(S.id)>=0?CAMERA_ON:CAMERA_OFF);
      if(sheet&&!(await pg.$('#scrim .sheet')))continue;      // cannot open on the fixture
      if(SETTLE[S.id])await pg.evaluate('Promise.resolve('+SETTLE[S.id]+').then(function(){})');
      await pg.waitForTimeout(sheet?140:260);
      const keys=await pg.evaluate(function(o){
        const root=document.querySelector(o.root)||document.getElementById('view');
        let k=window.__INV({root:root,screen:o.screen,rows:o.rows});
        /* what a screen docks into the app bar (segDock: its pinned switch, its pinned row) is that screen's */
        const dock=!o.sheet&&document.getElementById('barSeg');if(dock&&dock.children.length)k=k.concat(window.__INV({root:dock,screen:o.screen,rows:o.rows}));
        /* and so is its Back, which stands beside the page (#pinhost, ui/kit.js) */
        const bk=!o.sheet&&document.getElementById('pinhost');if(bk&&bk.children.length)k=k.concat(window.__INV({root:bk,screen:o.screen,rows:o.rows}));
        if(o.shell){const sh=document.querySelectorAll('nav.tabbar,#appbar,.appbar');
          sh.forEach(function(n){k=k.concat(window.__INV({root:n,screen:'shell',rows:o.rows}))})}
        return k;
      },{root:sheet?'#scrim':(S.root||'#view'),screen:S.id,shell:!shell,sheet:sheet,rows:DATA_ROWS});
      shell=true; keys.forEach(function(k){if(k.startsWith('data:'))data.add(k.slice(5));else found.add(k)});
    }catch(e){broken.push(S.id+': '+String(e.message).slice(0,80))}
    if(sheet)await pg.evaluate(function(){if(SHEET)closeSheet()});
  }
  const errors=P.errors.slice(); await P.close();
  return {found,data,broken,errors};
}

function committedBase(){
  try{return JSON.parse(cp.execSync('git show HEAD:test/ui-inventory.baseline.json',{cwd:path.join(__dirname,'..'),stdio:['ignore','pipe','ignore']}).toString())}
  catch(e){return null}                       // first commit of the file, or no git
}

/* The judgement, kept apart from the browser so it can be tested on its own. `data` are the own keys of rows of
   reference data (DATA_ROWS): they keep a key committed before the lists were keyed as one covered, and are never
   new (their list's key is). */
function judge(base,found,head,renames,data){
  const tail=function(k){return k.slice(k.indexOf('|')+1)};
  const here=new Set(found.concat(data||[]).map(tail));
  /* A removal is the same entry with "removed": true in place of "to" — Ivan's yes, dated, and the reason in his
     words ("why"). It excuses exactly that key and nothing else. */
  const okRemoval=function(r){return r&&r.removed===true&&!('to' in r)&&PERMIT.test(String(r.allowed||''))&&String(r.why||'').trim().length>0};
  const okRename=function(r){return okRemoval(r)||r&&PERMIT.test(String(r.allowed||''))&&typeof r.to==='string'&&here.has(tail(r.to))};
  const renamed=function(k){return (renames||[]).some(function(r){return r.from===k&&okRename(r)})};
  const gone=base.filter(function(k){return !here.has(tail(k))&&!renamed(k)});
  const shrunk=head?head.filter(function(k){return base.indexOf(k)<0}):[];
  const fresh=found.filter(function(k){return base.indexOf(k)<0});
  const badRenames=(renames||[]).filter(function(r){return !okRename(r)}).map(function(r){return JSON.stringify(r)});
  return {gone,shrunk,fresh,badRenames};
}

let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}

async function main(){
  /* the judge itself: it can fail */
  await t('the judge: a control found nowhere is a failure, a control moved to another screen is not',async function(){
    const base=['a|button|Save','a|button|Delete','b|button|Close'];
    const found=['a|button|Save','c|button|Delete','b|button|Close','a|button|New'];
    const r1=judge(base,found,null);
    if(r1.gone.length)throw new Error('a moved control was reported gone: '+r1.gone);
    if(r1.fresh.join()!=='c|button|Delete,a|button|New')throw new Error('new controls not reported: '+r1.fresh);
    const r2=judge(base,['a|button|Save','b|button|Close'],null);
    if(r2.gone.join()!=='a|button|Delete')throw new Error('a missing control was not caught: '+r2.gone);
    if(judge(base,['a|button|Save','a|link|Delete','b|button|Close'],null).gone.length!==1)throw new Error('a different role passed as the same control');
    if(judge(base,found,['x|button|Old']).shrunk.join()!=='x|button|Old')throw new Error('a baseline that lost a committed key was not caught');
    const ren=[{from:'a|button|Delete',to:'a|button|Remove',allowed:'дозвіл Івана, 2026-12-10'}];
    const now=['a|button|Save','a|button|Remove','b|button|Close'];
    if(judge(base,now,null,ren).gone.length)throw new Error('a rename with Ivan\'s yes was refused');
    if(judge(base,now,null,[{from:'a|button|Delete',to:'a|button|Remove',allowed:'yes'}]).gone.length!==1)throw new Error('a rename without his yes was accepted');
    if(judge(base,['a|button|Save','b|button|Close'],null,ren).gone.length!==1)throw new Error('a rename to a control that is not there was accepted');
    const rm=[{from:'a|button|Delete',removed:true,allowed:'дозвіл Івана, 2026-12-14',why:'«Прибери»'}];
    const less=['a|button|Save','b|button|Close'];
    if(judge(base,less,null,rm).gone.length)throw new Error('a removal with Ivan\'s yes was refused');
    if(judge(base,less,null,[{from:'a|button|Delete',removed:true,allowed:'yes',why:'x'}]).gone.length!==1)throw new Error('a removal without his yes was accepted');
    if(judge(base,less,null,[{from:'a|button|Delete',removed:true,allowed:'дозвіл Івана, 2026-12-14'}]).gone.length!==1)throw new Error('a removal with no reason was accepted');
    if(judge(['a|button|Delete','b|button|Close','a|button|Save'],['a|button|Save'],null,rm).gone.join()!=='b|button|Close')throw new Error('a removal excused another control');
  });
  await t('the judge: a row of reference data is its list, never a key of its own; a row key committed before still counts',async function(){
    const base=['ex|button|Ab Wheel','ex|list|rows: exercise'];
    const r=judge(base,['ex|list|rows: exercise'],null,[],['ex|button|Ab Wheel','ex|button|Zercher Squat']);
    if(r.gone.length)throw new Error('a committed row key present as data was reported gone: '+r.gone);
    if(r.fresh.length)throw new Error('a data row was offered for the baseline: '+r.fresh);
    if(judge(base,['ex|list|rows: exercise'],null,[],[]).gone.join()!=='ex|button|Ab Wheel')throw new Error('a committed row key found nowhere was not caught');
    if(judge(base,[],null,[],['ex|button|Ab Wheel']).gone.join()!=='ex|list|rows: exercise')throw new Error('a list whose rows are all gone was not caught');
  });
  await t("Admin › Sync keeps the account's row when an answer to the screen before it arrives late",async function(){
    const L=await lateAnswer();
    if(!L)return;                                            // no browser: the walk below says SKIP
    if(!L.n)throw new Error('ASSUMPTION BROKEN: nothing was asked before the screen, so no answer was late');
    if(L.keys.indexOf('adm-sync|button|#u#')<0)throw new Error('the row is gone, the screen shows: '+(L.keys.join(', ')||'no control'));
  });
  const R=await collect();
  if(!R){console.log('SKIP no browser');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)}
  const found=[...R.found].sort();
  if(REPORT)console.log(found.join('\n'));
  if(GROW){
    const old=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):[];
    const all=[...new Set(old.concat(found))].sort();
    fs.writeFileSync(BASE,JSON.stringify(all,null,1)+'\n');console.log('baseline: '+old.length+' -> '+all.length);
  }
  const base=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')):[];
  const renames=fs.existsSync(RENAMES)?JSON.parse(fs.readFileSync(RENAMES,'utf8')):[];
  const J=judge(base,found,committedBase(),renames,[...R.data]);
  await t('every rename carries Ivan\'s yes and its new name is in the app',async function(){
    if(J.badRenames.length)throw new Error(J.badRenames.join('; '));
  });
  await t('every screen and sheet opened',async function(){
    if(R.broken.length)throw new Error(R.broken.join('; '));
  });
  await t('the baseline is not empty (it would then guard nothing)',async function(){
    if(base.length<50)throw new Error('only '+base.length+' keys — run with --grow');
  });
  await t('nothing that was in the app has gone, (a move to another screen is fine)',async function(){
    if(J.gone.length)throw new Error(J.gone.length+' gone:\n    '+J.gone.join('\n    '));
  });
  await t('the baseline only grows: every key committed before is still in it',async function(){
    if(J.shrunk.length)throw new Error(J.shrunk.length+' removed from the list:\n    '+J.shrunk.join('\n    '));
  });
  if(J.fresh.length)console.log('NOTE '+J.fresh.length+' control(s) not in the baseline yet — add them with: node test/ui-inventory.test.js --grow');
  if(R.errors.length){console.log('FAIL page errors: '+R.errors.slice(0,3).join(' | '));fail++}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
}
if(require.main===module)main();
module.exports={judge,INV,DATA_ROWS};
