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
const FIX=require('fs').readdirSync(path.join(__dirname,'fixtures')).filter(f=>/\.jpe?g$/.test(f)).slice(0,2);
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
  const {AVATAR_READY}=await import(path.join(__dirname,'..','worker','avatar-ready.js'));
  t('the server knows exactly these files as ours',function(){
    is([...AVATAR_READY].sort(),NAMES.map(n=>require('crypto').createHash('sha256').update(fs.readFileSync(path.join(DIR,n+'.jpg'))).digest('hex')).sort());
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
  await p.waitForSelector('.avabig img');
  await p.click('#scrim .btn.primary');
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
  const none=await p.evaluate(()=>[...document.querySelectorAll('.avamine .avamp')].length?['row']:[]);
  t('with a photo chosen the sheet can also remove it',function(){is(n,['avaDrop()'])});
  /* ---------- the person's own photos: a row of their own, each can be deleted (Ivan, 22 Dec) ---------- */
  const mine=()=>p.evaluate(()=>[...document.querySelectorAll('.avamine .avamp')].map(b=>[b.querySelector('img').getAttribute('src').length>1000,b.getAttribute('aria-pressed')]));
  const own=async f=>{const was=await A.value('ST.profile.avatar');
    const [c]=await Promise.all([p.waitForEvent('filechooser'),p.click('#scrim .avaown')]); await c.setFiles(path.join(__dirname,'fixtures',f));
    await p.waitForFunction(w=>ST.profile.avatar!==w,was,{timeout:8000}); const now=await A.value('ST.profile.avatar');
    await p.evaluate(()=>avaTap()); await p.waitForSelector('.avamine .avamp'); return now};
  t('a ready avatar is not among your photos',function(){is(none,[])});
  const one=await own(FIX[0]), two=await own(FIX[1]);
  const two2=await mine();
  t('two uploads stand in the row, the newest first and in use',function(){is(two2,[[true,'true'],[true,'false']])});
  await p.click('.avaset button[aria-label="Raccoon in a ski helmet"]'); await p.waitForSelector('.avabig img');
  await p.waitForFunction(()=>document.querySelector('.avabig img').naturalWidth===720,null,{timeout:8000});
  const big=await p.evaluate(()=>[document.querySelector('.avabig img').offsetWidth>240/* its place on the screen, not a frame of the growing */,[...document.querySelectorAll('#scrim .btn')].map(b=>b.textContent),avaIsReady(ST.profile.avatar)]);
  t('an animal tapped is shown large, can be put on and never deleted',function(){is(big,[true,['Make profile photo'],false])});
  await p.click('#scrim .btn.primary');
  await p.waitForFunction(()=>avaIsReady(ST.profile.avatar),null,{timeout:8000});
  await p.waitForTimeout(400); await p.reload({waitUntil:'load'}); await p.waitForTimeout(700);
  await A.screen("NAV=[];go('setId')",'.avaedit .meava img'); await p.click('.avaedit .avalink'); await p.waitForSelector('.avamine .avamp');
  const after=await mine();
  t('a ready avatar put on instead loses neither, after a reload too',function(){is(after,[[true,'false'],[true,'false']])});
  await p.click('.avamine .avamp:nth-child(2)'); await p.waitForSelector('.avabig img');
  await p.waitForFunction(()=>document.querySelector('.avabig img').naturalWidth>256,null,{timeout:8000});
  const own2=await p.evaluate(()=>[[...document.querySelectorAll('#scrim .btn')].map(b=>b.textContent),document.querySelectorAll('.avamine').length]);
  const still=await A.value('avaIsReady(ST.profile.avatar)');
  t('your own photo tapped is shown large with the two choices, and nothing changes yet',function(){is(own2,[['Make profile photo','Delete'],0]);is(still,true)});
  await p.click('#scrim .btn.primary');
  const used=await A.value('ST.profile.avatar');
  t('«Make profile photo» puts an earlier photo back on',function(){is(used===one,true)});
  await p.evaluate(()=>avaTap()); await p.waitForSelector('.avamine .avamp');
  const bins=await p.evaluate(()=>document.querySelectorAll('.avamine .iconbtn').length);
  t('no bins under the photos',function(){is(bins,0)});
  await p.click('.avamine .avamp:nth-child(2)'); await p.waitForSelector('.avanow'); await p.click('#scrim .avadel'); await p.waitForSelector('.avadelrow .btn.danger');
  const asked=await A.value('ST.profile.avaMine.length');
  await p.click('.avadelrow .btn.danger'); await p.waitForFunction(()=>document.querySelectorAll('.avamine .avamp').length===1);
  const gone=await p.evaluate(o=>({avatar:ST.profile.avatar,n:ST.profile.avaMine.length,has:JSON.stringify(ST).indexOf(o.slice(-200))>=0,
    /* another device still holds both: the deleted one does not come back, the other stays */
    merged:(function(){const mk=(src,at)=>({id:avaHash(src),at:at,src:src}), other=JSON.parse(JSON.stringify(ST)); other.gone={}; other.profile.avaMine=[mk(o,1),ST.profile.avaMine[0]];
      const me=JSON.parse(JSON.stringify(ST)); return syncSweepGone(syncMerge(me,other),me,other).profile.avaMine.map(x=>x.src===o)})()}),one);
  t('Delete asks first, then the photo is gone from the row, the profile and the other device',function(){
    is(asked,2); is([gone.avatar,gone.n,gone.has,gone.merged],[null,1,false,[false]]);
  });
  const back=await p.evaluate(o=>{avaKeep(o);return ST.profile.avaMine.length+':'+(function(){const a=JSON.parse(JSON.stringify(ST)),b=JSON.parse(JSON.stringify(ST));return syncSweepGone(syncMerge(a,b),a,b)})().profile.avaMine.length},one);
  t('the same photo uploaded again after that stays',function(){is(back,'2:2')});
  const full=await p.evaluate(()=>{for(let i=0;i<20&&avaMine().length<AVA_MINE_MAX;i++)avaKeep('data:image/jpeg;base64,x'+i);const n=ST.profile.avaMine.length;avaPick();return[n,document.querySelectorAll('input[type=file]').length,ST.profile.avaMine.length]});
  t('a full row says so and drops nothing',function(){is(full,[12,0,12])});
  const verdicts=await p.evaluate(async function(){
    const o={}; for(const k in AVA_SET){const c=await photoCheck('/img/ava/'+k+'.jpg');o[k]=c.verdict} return o});
  console.log('     18+ check: '+JSON.stringify(verdicts));
  const at=path.join(__dirname,'../public/img/ava-big'), keys=await p.evaluate(()=>Object.keys(AVA_SET));
  t('every animal has its large picture, under 60 KB',function(){is(keys.filter(k=>!fs.existsSync(at+'/'+k+'.webp')||fs.statSync(at+'/'+k+'.webp').size>60000),[])});
  t('the phone\'s 18+ check blocks none of them',function(){is(Object.keys(verdicts).filter(k=>verdicts[k]==='block'),[]);is(Object.keys(verdicts).length,56)});
  t('no page errors',function(){is(A.errors,[])});
  await A.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL harness: '+(e&&e.stack||e));console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
