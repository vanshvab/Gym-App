/* OVERHUMAN — the pictures on the "fun fact" share card (Ivan, 15 Dec:
   «треба ще візуалізація, тобто намальовані слони, або авто, або літаки»; then,
   of the drawings first made here: «Ми потім згенеруємо фото. Всі ці жахливі.
   Я завантажу пізніше»).

   One picture per object, cut to the object and transparent around it, in
   public/img/things/<id>.<ext> — put there by scripts/things-import.js, which
   also writes the list of the ones there are (data/body-things-art.js). An
   object with no picture is never offered (domain/share-things.js), so the
   card never draws a gap.

   The card is a canvas, so a picture is loaded and decoded BEFORE the card is
   drawn: shareArtLoad() first, then shareWorkoutCanvas({…, art}).

   Layer: UI. Loading and painting only.                                      */
function shareArtUrl(id){
  const ext=(typeof THINGS_ART==='object'&&THINGS_ART)?THINGS_ART[id]:null;
  return ext?'img/things/'+id+'.'+ext:null;
}
/* Decoded once per page: the same elephant is not fetched for every redraw. */
const SHARE_ART_IMG={};
function shareArtLoad(id){
  const url=shareArtUrl(id);
  if(!url)return Promise.resolve(null);
  if(!SHARE_ART_IMG[id])SHARE_ART_IMG[id]=new Promise(function(res){
    const im=new Image();
    im.onload=function(){(im.decode?im.decode():Promise.resolve()).then(function(){res(im)},function(){res(im)})};
    im.onerror=function(){delete SHARE_ART_IMG[id];res(null)};
    im.src=url;
  });
  return SHARE_ART_IMG[id];
}
/* One object, whole: the number says how many. Ivan, 22 Dec: «не обрізай їх наполовину… одного слона намалюй,
   але там 2,5 написано». It stands as large as its own outline allows: it may rise beside the words, never over
   them. Used by the share card's canvas; the numbers in it are page points. */
const SHARE_ART_ROWS=120;                 // how finely the outline is read
/* For every row of the picture, how far in from its left edge the object starts (0…1; 1 = an empty row). */
function shareArtLeft(img){
  if(img.shareLeft)return img.shareLeft;
  const N=SHARE_ART_ROWS, cv=document.createElement('canvas');cv.width=N;cv.height=N;
  const k=cv.getContext('2d',{willReadFrequently:true});k.drawImage(img,0,0,N,N);
  const d=k.getImageData(0,0,N,N).data, out=[];
  for(let r=0;r<N;r++){let x=0;while(x<N&&d[(r*N+x)*4+3]<40)x++;out.push(x/N)}
  img.shareLeft=out;return out;
}
/* The largest place for a picture (`a` = width ÷ height, `left` = its outline) in a room {x,y,w,h}, standing on
   the room's floor. `words` are the lines it must keep clear of: {y0,y1,r}, r = where the line ends. In the middle
   of the room if it can, else at its right edge. {x,y,w,h}, or null when even a small one would touch a word. */
const SHARE_ART_SIDE=12, SHARE_ART_OVER=7, SHARE_ART_LEAST=60;
function shareArtFit(a,left,room,words){
  const N=left.length, floor=room.y+room.h;
  for(let h=room.h;h>=SHARE_ART_LEAST;h-=3){
    const w=h*a, y=floor-h;
    if(w>room.w+2*SHARE_ART_OVER)continue;
    for(const x of[room.x+(room.w-w)/2,room.x+room.w+SHARE_ART_OVER-w]){
      const hit=words.some(function(o){
        for(let r=Math.max(0,Math.floor((o.y0-SHARE_ART_OVER-y)/h*N));r<N;r++){
          const ry=y+r/N*h;
          if(ry>=o.y1+SHARE_ART_OVER)return false;
          if(ry>o.y0-SHARE_ART_OVER&&left[r]<1&&x+left[r]*w<o.r+SHARE_ART_SIDE)return true;
        }
        return false;
      });
      if(!hit)return{x:x,y:y,w:w,h:h};
    }
  }
  return null;
}
/* The object on its soft shadow. */
function sharePaintArt(c,img,p){
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(0,0,0,0)');
  c.save();c.translate(p.x+p.w*.52,p.y+p.h*.965);c.scale(p.w*.46,p.h*.06);
  c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,7);c.fill();c.restore();
  c.imageSmoothingQuality='high';
  c.drawImage(img,p.x,p.y,p.w,p.h);
}
