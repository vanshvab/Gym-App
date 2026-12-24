/* OVERHUMAN — every screen has a way in.

   Ivan imported a Garmin archive and said he could not see his sleep
   anywhere. Nothing was broken: the archive was recognised, the nights were
   parsed correctly, the figures were written, and the card that shows
   sleep, HRV, resting heart rate, Body Battery and readiness drew perfectly
   when asked. It lives on the Activities screen.

   Hunting for it, a hand-written grep reported that screen as having no way
   in at all, and it was wrong: the link is in the training tab's list of
   further places, written as go(\'acts\') inside an onclick, and the search
   pattern could not see the escaped quotes. The lesson is in this file's
   own pattern, which matches both spellings — a check that misses a link is
   worse than no check, because it sends somebody off to fix what is not
   broken.

   The test stays because the fault it looks for is real and invisible to
   every other kind of test: a screen the router answers and nothing
   navigates to works perfectly in isolation and does not exist to anybody
   using the app.

   It reads the source rather than the running app on purpose. A link that
   only appears for a signed-in lifter with a plan and an imported archive
   is still a link; a screen with no mention anywhere is not reachable in
   any state at all, which is the fault this catches. */
const fs=require('fs'),path=require('path');

const UI=path.join(__dirname,'..','public','js');
const files=[];
(function walk(d){
  fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){
    const f=path.join(d,e.name);
    if(e.isDirectory())walk(f); else if(e.name.endsWith('.js'))files.push(f);
  });
})(UI);
const SRC={}; files.forEach(function(f){SRC[f]=fs.readFileSync(f,'utf8')});
const app=SRC[path.join(UI,'app.js')];

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* The screens the router answers. */
const routes=[];
(app.match(/cur\.screen===['"]([a-zA-Z]+)['"]/g)||[]).forEach(function(m){
  const n=/['"]([a-zA-Z]+)['"]/.exec(m)[1];
  if(routes.indexOf(n)<0)routes.push(n);
});

/* Every way the app navigates. Both spellings count: go('x') in script, and
   go(\'x\') inside an onclick written into an HTML string — missing the
   escaped one is how a hand-written grep reports screens as orphaned when
   they are not. NAV.push({screen:'x'}) counts too, and grGo('x',{id}), which writes
   the same go(...) with a record's id in it (ui/screen-gear.js). */
function linksTo(name){
  const re=new RegExp("(?:go|grGo)\\(\\\\?['\"]"+name+"\\\\?['\"]|screen:\\s*\\\\?['\"]"+name+"\\\\?['\"]");
  return files.filter(function(f){
    if(f.endsWith(path.sep+'app.js'))return false;   // the router is not a way in
    return re.test(SRC[f]);
  });
}

t('the router answers the screens this app is made of',function(){
  ok(routes.length>10,'only '+routes.length+' routes found — the scan is reading the wrong file');
  ['acts','body','exList','strategy'].forEach(function(n){
    ok(routes.indexOf(n)>=0,'route "'+n+'" is missing from the scan');
  });
});

t('every routed screen is navigated to from somewhere',function(){
  const orphans=routes.filter(function(n){return !linksTo(n).length});
  ok(!orphans.length,'nothing leads to: '+orphans.join(', ')+
    ' — routed and built, but nothing navigates there, so it does not exist to anybody using the app');
});

/* The watch's data had one door, inside the training tab's list of further
   places — not where somebody looks for last night's sleep. The classic
   design also had one in the profile; with one design for everyone (Ivan,
   15 Dec, ui-inventory.renames.json) the door is the «All activities» row of
   Analytics · Overall, the one every person sees (sleep, HRV and resting
   heart rate stand on Health itself). Named outright so that losing it says which
   screen lost a door rather than only that some screen did. */
t('the activities screen, the log of what the watch recorded, is linked from Analytics',function(){
  const sport=SRC[path.join(UI,'ui','screen-sport.js')]||'';
  ok(/go\(\\?['"]acts\\?['"]/.test(sport),
    'Analytics no longer leads to Activities: the runs, swims and rides have no shared list again');
});

t('and the scan would notice if a door were removed',function(){
  const before=linksTo('acts').length;
  ok(before>0,'the pattern cannot see the link it is meant to guard');
  ok(!linksTo('definitelyNotAScreen').length,'the pattern matches things that are not there');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
