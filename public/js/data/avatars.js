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
   filled in after a render; until then, and with no photo, it shows the
   initial it was drawn with.                                              */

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
let AVABUSY=false, AVACHECK=false;
async function avaPush(){
  if(AVABUSY||typeof signedIn!=='function'||!signedIn())return;
  const a=ST.profile.avatar||'', h=a?avaHash(a):'';
  if((ST.settings.avaSent||'')===h){if(a&&ST.settings.avaMod==='held')avaModAsk();return}
  AVABUSY=true;
  const done=function(mod){ST.settings.avaSent=h;ST.settings.avaMod=mod;save()};
  try{
    if(a){
      AVACHECK=true;avaModDraw();
      const c=typeof photoCheck==='function'?await photoCheck(a):{verdict:'skip'};
      if(c.verdict==='block'){done('blocked');phcRefusal();return}
      const r=await api('avatar',{method:'POST',body:{data:a}});
      done(r&&r.mod==='held'?'held':'');
    }else{await api('avatar',{method:'DELETE',body:{}});done('')}
  }catch(e){
    /* Blocked by the server's check: the same explanation. Refused for what
       the photo is: say so once and stop asking — the same photo will be
       refused again. Offline or a limit: try later. */
    if(e&&e.code==='photo.blocked'){done('blocked');phcRefusal()}
    else if(e&&e.status===400){done('');toast(t('body.avaRefused'),{kind:'warn'})}
  }finally{AVABUSY=false;AVACHECK=false;avaModDraw()}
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
function avaModDraw(){
  if(typeof document==='undefined')return;
  const el=document.getElementById('avamod'); if(el)el.innerHTML=avaModLine();
}

/* A friend's photo as an avatar span: the outline on their gradient now, the picture once it
   is here. */
function avaFor(handle,name,v,cls){
  return'<span class="fava '+avaTint(handle||name)+(cls?' '+cls:'')+'"'+(v?' data-ava="'+esc(handle)+':'+(+v)+'"':'')+' aria-hidden="true">'+avaBlank()+'</span>';
}
/* Someone with no photo of their own: a person's outline on one of eight
   gradients (index.html .ag0–.ag7), always the same one for the same person —
   picked from their nickname, so every device and every screen agree.
   Ivan, 20 Dec: «якщо фотографія не завантажена власна… вони повинні бути
   якимсь градієнтом. За типу значком профіля… Але в одній гамі»; of the two
   variants: «саме силует людини, а не ініціали. Так виглядає цікавіше.» */
function avaTint(seed){
  const s=String(seed||'').toLowerCase(); let h=0;
  for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;
  return'ag'+(h%8);
}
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
