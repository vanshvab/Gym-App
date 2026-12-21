/* OVERHUMAN — a popup is for a short answer, not for typing into.

   The rule, after the Add food sheet jumped around over the keyboard:

     · a popup never opens over another popup;
     · anything with a search is a screen of its own, never a popup;
     · a popup is for a confirmation, a choice between a few things, or an
       (i) — something you answer and leave, with no keyboard.

   The first of those is already structural rather than a matter of care:
   there is one `#scrim`, and `sheet()` replaces what is in it. A second
   popup cannot sit over the first — it becomes the first. That is checked
   below, in the browser, because "it cannot happen" is worth one assertion.

   The second is checked by looking at what every popup actually renders.

   The third is a migration, so it is a ratchet rather than a verdict: the
   popups that still hold a field are listed by name, and the list may only
   get shorter. Converting one is a one-line deletion here; adding one fails
   the build. A number alone would let a new offence hide behind a
   conversion, which is the whole reason the names are written out. */
const fs=require('fs'),path=require('path');
const UI=path.join(__dirname,'..','public','js','ui');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* Popups that still hold a field. Each is a screen waiting to happen; none
   may be added. Take a name out when it becomes a screen — never put one in
   without Ivan's rule changing. */
const STILL_TYPING=[
  'actSheet','msSheet','codeSheet','goalsSheet','newFoodSheet',
  'quickAddSheet','scanSheet','importFilesSheet','peRenameDay','peRenamePlan','peSlot',
  'bwSheet','gymSheet','importSheet','suppDetail','editNote',
  /* Not new: they lived in data/ (data/api.js), which this scan did not read
     until audit D1 moved them to ui/account.js and ui/screen-crew.js and the
     scan took in data/ as well (11 Dec). Turning them into screens changes how
     they look and work — that waits for Ivan's go-ahead. */
  'addFriendPrompt','authRequest','authSheet','editAccount','newInvite','shareInvite',
];

/* Every function whose body renders a popup, with that body. */
/* ui/ and data/ both: a popup drawn from data/ (until D1 is done) is still a popup. */
const DATA=path.join(__dirname,'..','public','js','data');
function popups(){
  const out={};
  for(const [dir,f] of [UI,DATA].flatMap(d=>fs.readdirSync(d).filter(x=>x.endsWith('.js')).map(x=>[d,x]))){
    const s=fs.readFileSync(path.join(dir,f),'utf8');
    const re=/function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/g; let m;
    while((m=re.exec(s))){
      let d=0,j=m.index+m[0].length-1;
      for(;j<s.length;j++){const c=s[j];if(c==='{')d++;else if(c==='}'){d--;if(!d)break}}
      const body=s.slice(m.index+m[0].length-1,j+1);
      if(/\bsheet\s*\(/.test(body))out[m[1]]={file:f,body:body};
    }
  }
  return out;
}

const P=popups();

t('the scan found the popups, so the rest of this file means something',function(){
  ok(Object.keys(P).length>40,'only '+Object.keys(P).length+' popup functions found — the scan is reading the wrong files');
  /* waterSheet was the canary until it became a screen (14 Dec); gymSheet certainly is one */
  ok(P.gymSheet,'gymSheet, which certainly is one, was not found');
});

t('no popup carries a search',function(){
  const bad=Object.keys(P).filter(function(n){
    return /type=\\?["']search\\?["']/.test(P[n].body);
  });
  ok(!bad.length,'a search belongs on a screen of its own, not in a popup: '+bad.join(', '));
});

t('the popups that still take typing are the ones listed, and no others',function(){
  const has=Object.keys(P).filter(function(n){
    /* the app's own number pad is typing too (kit.js uiPadField, and the food area's boxes around it) */
    return /<input|<textarea|uiPadField\(|fdPadBox\(|fdPadField\(/.test(P[n].body);
  }).sort();
  const want=STILL_TYPING.slice().sort();
  const added=has.filter(n=>want.indexOf(n)<0);
  const gone=want.filter(n=>has.indexOf(n)<0);
  ok(!added.length,'a new popup takes typing — make it a screen instead: '+added.join(', '));
  ok(!gone.length,'these popups no longer take typing; take them out of STILL_TYPING: '+gone.join(', '));
});

/* And the structural one, in a real browser. */
const {boot}=require('./probe.js');
(async function(){
  const p=await boot({lang:'uk',seed:'lifter'});
  if(!p){
    console.log('SKIP: playwright is not installed here (the static checks above still ran)');
    console.log('\n'+pass+' passed, '+fail+' failed');
    process.exit(fail?1:0);
  }
  const r=await p.page.evaluate(async function(){
    const wait=()=>new Promise(r=>setTimeout(r,120));
    TAB='me';NAV=[];render();
    gymSheet(); await wait();                      // (Settings, the first popup here until 20 Dec, is a screen now)
    const one=document.querySelectorAll('#scrim').length;
    dataSheet(); await wait();                     // a popup asked for from inside a popup
    return{one:one,two:document.querySelectorAll('#scrim').length,
      sheets:document.querySelectorAll('#scrim .sheet').length};
  });
  t('a popup asked for from inside a popup replaces it rather than stacking',function(){
    ok(r.one===1,'the first popup did not open');
    ok(r.two===1,'two popups are on screen at once: '+r.two);
    ok(r.sheets===1,'two sheets inside one scrim: '+r.sheets);
  });
  t('nothing threw',function(){ok(p.clean(),p.errors.join(' ; '))});
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
