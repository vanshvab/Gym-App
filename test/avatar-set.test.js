/* OVERHUMAN — the ready avatars (Ivan, 22 Dec): fifty-six animals behind the profile photo.

   WHAT THIS CHECKS, in the running app on the real tap path
     - every avatar in the list is a real square 256 px JPEG the server's own check accepts;
     - the phone's 18+ check lets every one of them through, so none is refused to friends;
     - Settings → Profile → the photo link shows fifty-six named buttons and "your own photo";
     - tapping one makes it the profile photo, byte for byte, and it is still there after a reload;
     - with a photo chosen the sheet also offers to remove it. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const NAMES='ant bear beaver camel cat cow crab croc donkey eagle elephant fox frog giraffe goat goose gorilla gull hamster hedgehog hippo horse husky kangaroo koala labrador lion llama meerkat mole moose mouse octopus orca ostrich owl panda pelican penguin polarbear rabbit raccoon ram rhino shark sloth snail snake squirrel swan tortoise trex walrus whale wolf zebra'.split(' ');
const DIR=path.join(__dirname,'..','public','img','ava');

(async function(){
  const W=await import(path.join(__dirname,'..','worker','avatar.js'));
  t('fifty-six files, each a 256 px square the server accepts',function(){
    is(fs.readdirSync(DIR).sort(),NAMES.map(n=>n+'.jpg'));
    for(const n of NAMES){
      const b=fs.readFileSync(path.join(DIR,n+'.jpg'));
      is(W.jpegSize(new Uint8Array(b)),{h:256,w:256},n);
      is(W.avatarCheck(b.toString('base64')).error||'','',n);
    }
  });
  const A=await boot({lang:'en',seed:'none'});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const p=A.page;
  await A.screen("NAV=[];go('setId')",'.avaedit .avalink');
  await p.click('.avaedit .avalink');
  await p.waitForSelector('.avaset button');
  const first=await p.evaluate(()=>({names:[...document.querySelectorAll('.avaset button')].map(b=>b.getAttribute('aria-label')),menu:[...document.querySelectorAll('#scrim .avaown')].map(b=>b.textContent.trim())}));
  t('fifty-six buttons, each with its own name, and your own photo first',function(){
    is(new Set(first.names).size,56); is(first.names.filter(n=>!n||/^profile\./.test(n)),[]); is(first.menu,['Upload your photo']);
  });
  await p.click('.avaset button[aria-label="Lion with a mouthguard"]');
  await p.waitForFunction(()=>!!ST.profile.avatar,null,{timeout:8000});
  const lion='data:image/jpeg;base64,'+fs.readFileSync(path.join(DIR,'lion.jpg')).toString('base64');
  const got=await A.value('ST.profile.avatar');
  t('the lion is the profile photo, byte for byte',function(){is(got===lion,true)});
  await p.waitForFunction(()=>{const i=document.querySelector('.avaedit .meava img');return i&&i.naturalWidth===256},null,{timeout:8000});
  await p.waitForTimeout(400);
  await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
  const kept=await A.value('ST.profile.avatar');
  t('and it is still there after a reload',function(){is(kept===lion,true)});
  await A.screen("NAV=[];go('setId')",'.avaedit .meava img');
  await p.click('.avaedit .avalink'); await p.waitForSelector('.avaset button');
  const n=await p.evaluate(()=>[...document.querySelectorAll('#scrim .btn.danger')].map(b=>b.getAttribute('onclick')));
  t('with a photo chosen the sheet can also remove it',function(){is(n,['avaDrop()'])});
  const verdicts=await p.evaluate(async function(){
    const o={}; for(const k in AVA_SET){const c=await photoCheck('/img/ava/'+k+'.jpg');o[k]=c.verdict} return o});
  console.log('     18+ check: '+JSON.stringify(verdicts));
  t('the phone\'s 18+ check blocks none of them',function(){is(Object.keys(verdicts).filter(k=>verdicts[k]==='block'),[]);is(Object.keys(verdicts).length,56)});
  t('no page errors',function(){is(A.errors,[])});
  await A.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
