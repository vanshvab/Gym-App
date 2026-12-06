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
let AVABUSY=false;
async function avaPush(){
  if(AVABUSY||typeof signedIn!=='function'||!signedIn())return;
  const a=ST.profile.avatar||'', h=a?avaHash(a):'';
  if((ST.settings.avaSent||'')===h)return;
  AVABUSY=true;
  try{
    if(a)await api('avatar',{method:'POST',body:{data:a}});
    else await api('avatar',{method:'DELETE',body:{}});
    ST.settings.avaSent=h;save();
  }catch(e){
    /* Refused for what the photo is: say so once and stop asking — the
       same photo will be refused again. Offline or a limit: try later. */
    if(e&&e.status===400){ST.settings.avaSent=h;save();toast(t('body.avaRefused'),{kind:'warn'})}
  }finally{AVABUSY=false}
}

/* A friend's photo as an avatar span: the initial now, the picture once it
   is here. */
function avaFor(handle,name,v,cls){
  const ini=esc(String(name||handle||'?').trim().charAt(0).toUpperCase());
  return'<span class="fava'+(cls?' '+cls:'')+'"'+(v?' data-ava="'+esc(handle)+':'+(+v)+'"':'')+' aria-hidden="true">'+ini+'</span>';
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
