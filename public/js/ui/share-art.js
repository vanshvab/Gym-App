/* OVERHUMAN — the pictures on the "fun fact" share card (Ivan, 15 Dec:
   «треба ще візуалізація, тобто намальовані слони, або авто, або літаки»; then,
   of the drawings first made here: «Ми потім згенеруємо фото. Всі ці жахливі.
   Я завантажу пізніше»).

   One square picture per object, transparent around it, in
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
/* Paint `count` of one picture in rows inside a box, a half one at the end
   when the count is a half (2.5 elephants are two and a half). */
function sharePaintArt(c,img,count,box){
  if(!img||!(count>0))return;
  const whole=Math.floor(count), half=count-whole>=0.25;
  const n=whole+(half?1:0);
  const perRow=n<=5?n:Math.ceil(n/Math.ceil(n/7));
  const rows=Math.ceil(n/perRow), gap=4;
  const s=Math.min((box.w-gap*(perRow-1))/perRow,(box.h-gap*(rows-1))/rows);
  for(let i=0;i<n;i++){
    const r=Math.floor(i/perRow), k=i%perRow;
    const x=box.x+k*(s+gap), y=box.y+box.h-(rows-r)*(s+gap)+gap;
    c.save();
    if(half&&i===n-1){c.beginPath();c.rect(x,y,s/2,s);c.clip()}
    c.drawImage(img,x,y,s,s);
    c.restore();
  }
}
