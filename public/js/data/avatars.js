/* OVERHUMAN — profile photos: yours to the server, friends' from it

   Your photo is still kept in the profile (ui/screen-profile.js avaLoad: a
   256 px JPEG), which is what this phone and your other phones show. The
   server copy exists only so FRIENDS can see it (worker/avatar.js): after
   every change, and once after signing in, the photo the profile holds is
   sent — or the server copy removed when the profile holds none.
   `settings.avaSent` is a short fingerprint of the photo last confirmed by
   the server, so the same photo is not sent twice.

   Friends' photos arrive by handle and version (the feed and the friends
   list carry `ava`, the upload time). Each is fetched once per version and
   kept in the device's photo store, so a feed scrolled twice does not fetch
   twice and works offline. Anything on screen with data-ava="handle:v" is
   filled in after a render; until then it shows the outline it was drawn
   with. Someone with no photo is drawn as their animal (avaAnimal).       */

/* FNV-1a over the data URL: a fingerprint, not security. */
function avaHash(s){
  let h=0x811c9dc5;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
  return h.toString(16);
}
/* 18+ content is stopped (Ivan, 15 Dec 2026; data/body-photocheck.js,
   worker/moderation.js). Before a photo goes, the phone checks it: clearly
   sexual or nude, it is not sent, and the person is told why. Then the server
   checks it again and answers: published, held for a quick review (only the
   author sees it meanwhile), or blocked. `settings.avaMod` keeps where the
   photo last sent stands — '' (shared), 'held' or 'blocked' — so the profile
   can say so on every device; a held one is asked about again on the next
   start, once. AVACHECK is the check in progress, drawn as a wait. */
/* The ready pictures by fingerprint: ours, so nothing in them needs checking (the server knows them by their own
   list, worker/avatar-ready.js). test/avatar-set.test.js holds both lists against the files. */
const AVA_READY={
  ant:'3ef133eb', bear:'6dd5bdb2', beaver:'302b48de', camel:'9b477dd1', 
  cat:'aa5fc4d0', cow:'1ae09583', crab:'8166577a', croc:'d3fcdcce', 
  donkey:'71a441d9', eagle:'5074e217', elephant:'28393dd6', fox:'4315cfc', 
  frog:'f5ecbd7e', giraffe:'61625eb0', goat:'755ac396', goose:'3e2d35c9', 
  gorilla:'e2bbfec0', gull:'ac411971', hamster:'1b88ae82', hedgehog:'a1de2b4e', 
  hippo:'c403b747', horse:'2bd3a2c', husky:'20016d9c', kangaroo:'e112cf05', 
  koala:'2aca85b6', labrador:'5b935980', lion:'147bff9f', llama:'b5b626d8', 
  meerkat:'c1e6750e', mole:'a42a518c', moose:'152b9df7', mouse:'44eaf7f', 
  octopus:'4391051f', orca:'4c396225', ostrich:'bea35977', owl:'4e1bcdf7', 
  panda:'197e6fc5', pelican:'ecf824b1', penguin:'841f5719', polarbear:'8f01cbcf', 
  rabbit:'9962f153', raccoon:'b464dac', ram:'d1214c71', rhino:'be90b2bd', 
  shark:'d664d99c', sloth:'276d2ff2', snail:'f30082cf', snake:'fef88ab1', 
  squirrel:'70854885', swan:'8d527ee8', tortoise:'e5d5ea06', trex:'c42a1e3f', 
  walrus:'f3a240a7', whale:'ee931e8d', wolf:'8e6fa01b', zebra:'da64bba6'};
function avaIsReady(src){const x=src?avaHash(src):'';return!!x&&Object.keys(AVA_READY).some(function(k){return AVA_READY[k]===x})}
/* The person's own photos, newest first (Ivan, 22 Dec: «Мої завантажені фото мають зберігатись окремим рядком…
   Повинна бути змога їх видалити»): ST.profile.avaMine, records {id: fingerprint, at, src} that travel with the
   account and leave by a tombstone. The photo in use from before this list is shown in it too; it is written down
   when another one takes its place (avaKeep). */
const AVA_MINE_MAX=12;
function avaMine(){
  const l=(Array.isArray(ST.profile.avaMine)?ST.profile.avaMine:[]).slice().sort(function(a,b){return b.at-a.at}), a=ST.profile.avatar;
  if(a&&!avaIsReady(a)&&!l.some(function(x){return x.src===a}))l.unshift({id:avaHash(a),at:0,src:a});
  return l;
}
/* Writes an own photo into the list; the caller saves. */
function avaKeep(src){
  if(!src||avaIsReady(src))return;
  const l=Array.isArray(ST.profile.avaMine)?ST.profile.avaMine:[], id=avaHash(src);
  if(!l.some(function(x){return x.id===id}))ST.profile.avaMine=l.concat({id:id,at:Date.now(),src:src});
}
/* Google's picture goes into a profile that has never had a photo (Ivan, 24 Dec: «Профіль має заповнюватись автоматично
   з входу через еппл та гугл»). Our own copy, kept like a chosen one: avaPush checks it here and on
   the server before friends see it. profile.avaIn is its fingerprint: a photo taken off never comes back by itself, on any
   phone. Nobody chose this one, so a refusal or an error is silent. */
const avaNever=function(){return!ST.profile.avatar&&!ST.profile.avaIn&&!syncStamps()['profile.avatar']&&!avaMine().length&&!Object.keys(goneAll()).some(function(k){return k.indexOf('ava:')===0})};
async function avaArrive(named){
  const who=CL().owner; let got=false;
  if(avaNever())try{
    const r=await api('auth/photo',{method:'POST',body:{}}), a=r&&r.data?'data:image/jpeg;base64,'+r.data:'';
    if(a&&signedIn()&&CL().owner===who&&avaNever()){
      ST.profile.avatar=a;ST.profile.avaIn=avaHash(a);syncBaseReset();save();got=true;avaPush();
    }
  }catch(e){}
  if(signedIn()&&CL().owner===who&&(named||got)&&typeof profileCame==='function')profileCame(named,got);
}
/* Refused by the server's check: a photo nobody chose goes without a word. */
function avaInDrop(a){
  if(!a||ST.profile.avatar!==a||ST.profile.avaIn!==avaHash(a))return false;
  ST.profile.avatar=null;save();
  if(typeof renderBg==='function')renderBg();
  return true;
}
let AVABUSY=false, AVACHECK=false;
async function avaPush(){
  if(AVABUSY||typeof signedIn!=='function'||!signedIn())return;
  const a=ST.profile.avatar||'', h=a?avaHash(a):'';
  const held=a&&ST.settings.avaMod==='held';
  /* a ready picture still waiting from before it was known as ours is sent once more: it is shared at once */
  if((ST.settings.avaSent||'')===h&&!(held&&avaIsReady(a))){if(held)avaModAsk();return}
  AVABUSY=true;
  const done=function(mod){ST.settings.avaSent=h;ST.settings.avaMod=mod;save()};
  try{
    if(a){
      const ready=avaIsReady(a);
      AVACHECK=!ready;avaModDraw();
      const c=ready?{verdict:'skip'}:typeof photoCheck==='function'?await photoCheck(a):{verdict:'skip'};
      if(c.verdict==='block'){if(!avaInDrop(a)){done('blocked');phcRefusal()}return}
      const r=await api('avatar',{method:'POST',body:{data:a}});
      done(r&&r.mod==='held'?'held':'');
    }else{await api('avatar',{method:'DELETE',body:{}});done('')}
  }catch(e){
    /* Blocked by the server's check: the same explanation. Refused for what
       the photo is: say so once and stop asking — the same photo will be
       refused again. Offline or a limit: try later. */
    if(e&&(e.code==='photo.blocked'||e.status===400)&&avaInDrop(a)){}
    else if(e&&e.code==='photo.blocked'){done('blocked');phcRefusal()}
    else if(e&&e.status===400){done('');toast(t('body.avaRefused'),{kind:'warn'})}
  }finally{
    AVABUSY=false;AVACHECK=false;avaModDraw();
    /* another photo was chosen while this one was on its way */
    if((ST.profile.avatar||'')!==a)avaPush();
  }
}
/* A held photo: has the review happened? */
async function avaModAsk(){
  try{
    const r=await api('avatar');
    const mod=r&&r.status==='ok'?'':r&&r.status==='blocked'?'blocked':r&&r.status==='held'?'held':null;
    if(mod!=null&&mod!==ST.settings.avaMod){ST.settings.avaMod=mod;save();avaModDraw()}
  }catch(e){}
}
/* The line under the photo in the profile: checking, waiting for review, or
   not shown — nothing when it is shared. */
function avaModLine(){
  if(!ST.profile.avatar)return'';
  if(AVACHECK)return uiWait(t('body.mod.checking'),{start:1});
  const m=ST.settings.avaMod;
  if(m==='held')return'<p class="tiny muted avamodtx">'+esc(t('body.mod.held'))+'</p>';
  if(m==='blocked')return'<div class="spread avamodtx"><span class="tiny muted grow">'+esc(t('body.mod.blocked'))+'</span>'+uiBtn(t('body.mod.whyBtn'),'phcRefusal()','sm')+'</div>';
  return'';
}
/* The same under a photo just uploaded, where the end of the check is said too (screen-profile.js avaSent). */
function avaStep(){
  const say=function(ic,cls,text){return'<div class="avanow '+cls+'">'+(ic?icon(ic,18):'')+'<span>'+esc(text)+'</span></div>'};
  if(!ST.profile.avatar)return'';      // taken off while the sheet stands open
  if(AVACHECK)return uiWait(t('profile.avaChecking'),{start:1});
  const line=avaModLine(); if(line)return line;
  if(typeof signedIn!=='function'||!signedIn())return say('check','ok',t('profile.avaDone'));
  return(ST.settings.avaSent||'')===avaHash(ST.profile.avatar)?say('check','ok',t('profile.avaShared')):say('','',t('profile.avaLater'));
}
function avaModDraw(){
  if(typeof document==='undefined')return;
  const el=document.getElementById('avamod'); if(el)el.innerHTML=avaModLine();
  const s=document.getElementById('avastep'); if(s)s.innerHTML=avaStep();
}

/* Anyone's face as an avatar span. Your own is the photo in your profile. A friend's is their photo: the outline
   on their gradient now, the picture once it is here — looked up among the friends where the caller has no version
   (comments, likes). Everyone else, and a friend with no photo, is their animal (avaAnimal). */
function avaFor(handle,name,v,cls){
  const me=!!handle&&typeof signedIn==='function'&&signedIn()&&!!CL().user&&CL().user.handle===handle, own=me?ST.profile.avatar:null;
  if(!v&&!me&&handle&&typeof clAvaV==='function')v=clAvaV(handle);
  if(own)v=0;
  return'<span class="fava '+(own?'hasimg':avaTint(handle||name))+(cls?' '+cls:'')+(typeof proOf==='function'&&proOf(handle)?' has-pro':'')+'"'+(v?' data-ava="'+esc(handle)+':'+(+v)+'"':'')+' aria-hidden="true">'+
    (own?'<img src="'+own+'" alt="">':v?avaBlank():avaAnimal(handle||name))+'</span>';
}
/* The same number for the same person on every device: read from their nickname. */
function avaSeed(seed){
  const s=String(seed||'').toLowerCase(); let h=0;
  for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;
  return h;
}
/* Someone with no photo of their own gets one of the ready animals (Ivan, 23 Dec: «Старим користувачам без фото.
   Рандомно тварини не поставились. Треба поставити»). It is worked out, not stored: nobody has to open the app to
   get one, and every phone draws the same animal. A photo or an animal the person chose always wins. */
function avaAnimalOf(seed){const k=Object.keys(AVA_READY).sort();return k[avaSeed(seed)%k.length]}
function avaAnimal(seed){
  return'<img class="avaani" src="/img/ava/'+avaAnimalOf(seed)+'.jpg" alt="" width="256" height="256" onerror="this.outerHTML=avaBlank()">';
}
/* While a photo is on its way, and where the animal did not load: a person's outline on one of eight
   gradients (index.html .ag0–.ag7), always the same one for the same person —
   picked from their nickname, so every device and every screen agree.
   Ivan, 20 Dec: «якщо фотографія не завантажена власна… вони повинні бути
   якимсь градієнтом. За типу значком профіля… Але в одній гамі»; of the two
   variants: «саме силует людини, а не ініціали. Так виглядає цікавіше.» */
function avaTint(seed){return'ag'+(avaSeed(seed)%8)}
function avaBlank(){
  return'<svg class="avasil" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><circle cx="32" cy="25" r="12"/><path d="M8 66c0-14 10.7-24 24-24s24 10 24 24z"/></svg>';
}
const AVAMEM={};                       // handle → {v, url} for this session
const avaStoreKey=h=>'ava-'+h;
async function avaGet(handle,v){
  const m=AVAMEM[handle]; if(m&&m.v===v)return m.url;
  let rec=null;
  try{rec=await photoGet(avaStoreKey(handle))}catch(e){}
  if(!rec||rec.v!==v){
    try{
      const r=await api('avatar/'+encodeURIComponent(handle));
      if(!r||!r.data)return null;
      rec={v:r.v,data:r.data};
      try{await photoPut(avaStoreKey(handle),rec)}catch(e){}
    }catch(e){return null}
  }
  if(rec.v!==v)return null;
  const url='data:image/jpeg;base64,'+rec.data;
  AVAMEM[handle]={v,url};
  return url;
}
function hydrateAvas(){
  if(typeof document==='undefined')return;
  Array.prototype.forEach.call(document.querySelectorAll('[data-ava]:not([data-ava-done])'),function(el){
    el.setAttribute('data-ava-done','1');
    const p=el.getAttribute('data-ava').split(':'), h=p[0], v=+p[1];
    avaGet(h,v).then(function(url){
      if(!url||!el.isConnected)return;
      const img=document.createElement('img');img.alt='';img.src=url;
      el.textContent='';el.appendChild(img);el.classList.add('hasimg');
    });
  });
}
document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){try{avaPush()}catch(e){}},1500)});
