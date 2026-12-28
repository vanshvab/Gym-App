/* OVERHUMAN — the technique video on an exercise card

   The data and the player's address are domain/exercise-videos.js. Here is
   only the box: until it is tapped it is ours — a play button, what the video
   is and whose channel it comes from — and nothing at all is fetched from
   YouTube or Google, so opening a card costs no tracker and no network (rule
   9: the screen does not wait for a third party). The tap swaps the button
   for YouTube's privacy-enhanced player in exactly the same 16:9 box, so the
   card does not move. Offline the box says it needs the internet instead of
   opening a player that cannot load.

   The video is never downloaded or stored: the official embedded player is
   the only way it is shown (YouTube's terms).                              */
const EXVID_POSTER='https://i.ytimg.com/vi/';
function exVideoHTML(ex){
  const own=ex&&!ex.custom?exVideoOwn(ex.id):null;
  if(own&&exVideoOwnSrc(own))return exVideoOwnHTML(ex,own);
  const v=ex&&!ex.custom?exVideo(ex.id):null;
  if(!v||!exVideoUrl(v))return '';
  const off=typeof navigator!=='undefined'&&navigator.onLine===false;
  /* Our own still of the movement (EXVID_PIC) is the face of the box: the mannequin doing it, from our own server,
     under the play button, until the tap puts YouTube's player over it (Ivan, 13 Dec: with a video, the video alone). */
  const pic=exVideoPic(ex.id);
  return '<div class="exvid'+(pic?' pic':'')+'">'+
    (pic?'<img class="exvid-poster exvid-own" src="'+esc(pic)+'" alt="" decoding="async" loading="lazy">':'')+
    '<button type="button" class="exvid-play'+(off?' off':'')+'" data-id="'+esc(ex.id)+'" onclick="exVideoPlay(this)" '+
      'aria-label="'+esc(t('exvid.play',{name:exShown(ex)}))+'">'+exVideoFace(v,off)+'</button></div>';
}
function exVideoFace(v,off){
  return '<span class="exvid-ic" aria-hidden="true">'+icon(off?'warn':'play',off?22:26)+'</span>'+
    '<span class="exvid-cap"><b>'+esc(t(off?'exvid.offline':'exvid.title'))+'</b>'+
    (off?'<span>'+esc(t('exvid.offlineSub'))+'</span>':
      /* the channel and YouTube are names, the same in every language */
      '<span translate="no">'+esc(t('exvid.by',{channel:exVideoChannel(v)}))+'</span>')+'</span>';
}
function exVideoPlay(btn){
  const id=btn&&btn.dataset.id, v=exVideo(id), ex=exById(id), url=exVideoUrl(v);
  if(!v||!ex||!url)return;
  if(navigator.onLine===false){
    btn.classList.add('off');
    btn.innerHTML=exVideoFace(v,true);
    return;
  }
  /* While the player loads, the box shows the video's own first frame
     (YouTube's thumbnail), under the player in the same cell, so the box does
     not flash empty and nothing moves. Fetched only now, after the tap, like
     the player itself. */
  const box=btn.parentNode;
  const poster=document.createElement('img');
  poster.className='exvid-poster';
  poster.alt='';
  poster.decoding='async';
  poster.src=EXVID_POSTER+v.videoId+'/hqdefault.jpg';
  const f=document.createElement('iframe');
  f.className='exvid-frame';
  f.src=url;
  f.title=t('exvid.frame',{name:exShown(ex)});
  f.setAttribute('allow','autoplay; encrypted-media; picture-in-picture; fullscreen');
  f.setAttribute('allowfullscreen','');
  f.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
  btn.replaceWith(poster);
  box.appendChild(f);
}
/* true while a player is on the screen: renderBg (app.js) then leaves the
   screen alone instead of tearing the video down mid-clip */
function exVideoHolds(){
  return typeof document!=='undefined'&&!!document.querySelector('#view .exvid-frame');
}

/* Our own clip (EXVID_OWN): the box shows its first frame, our own picture from our own server, with the play button
   over it; the tap puts the clip in the same cell, muted, inline and looping, so the card does not move. Nothing is
   fetched from anyone else, so it plays offline once the files are cached. */
function exVideoOwnHTML(ex,own){
  return '<div class="exvid own">'+
    '<img class="exvid-poster" src="'+esc(exVideoOwnPoster(own))+'" alt="" decoding="async" loading="lazy">'+
    '<button type="button" class="exvid-play" data-id="'+esc(ex.id)+'" onclick="exVideoOwnPlay(this)" '+
      'aria-label="'+esc(t('exvid.play',{name:exShown(ex)}))+'"><span class="exvid-ic" aria-hidden="true">'+icon('play',26)+'</span></button></div>';
}
function exVideoOwnPlay(btn){
  const id=btn&&btn.dataset.id, own=exVideoOwn(id), ex=exById(id), src=exVideoOwnSrc(own);
  if(!own||!ex||!src)return;
  const box=btn.parentNode, f=document.createElement('video');
  f.className='exvid-frame';
  f.muted=true; f.defaultMuted=true; f.loop=true; f.autoplay=true; f.playsInline=true;
  ['muted','loop','autoplay','playsinline'].forEach(a=>f.setAttribute(a,''));
  f.poster=exVideoOwnPoster(own);
  f.title=t('exvid.frame',{name:exShown(ex)});
  f.src=src;
  btn.replaceWith(f);
  const p=f.play&&f.play(); if(p&&p.catch)p.catch(function(){});
}
