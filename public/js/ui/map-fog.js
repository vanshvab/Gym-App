/* OVERHUMAN — the fog over the map (My map, ui/screen-explored.js)

   Drawn on the phone, tile by tile, as pictures the map lays over itself: the fog once, then the ground the tracks opened
   taken out of it with a soft edge. A tile is drawn once and then only moved, so years of tracks cost nothing while the
   finger moves the map. Where a person was goes from memory to the canvas; it is sent nowhere.

   Soft edges are strokes of falling width, not a blur filter: Safari has no filter on a canvas. */
const FOG_PX=512, FOG_WAVE=1024;
/* min: the least width of both in points, so a run is still seen from far. base: the fog; puff: its lighter swirls and how strong; deep: how much of the map is covered; core/edge: how wide the
   ground opens, metres, and how far it fades beyond that; half: a wide half-light round it. */
const FOGS={
  1:{dark:{base:[22,24,31],puff:[92,99,120],k:.62},light:{base:[158,169,194],puff:[219,225,237],k:.8},deep:1,core:18,edge:40,min:[3.5,8]},
  2:{dark:{base:[9,9,12],puff:[9,9,12],k:0},light:{base:[150,157,174],puff:[150,157,174],k:0},deep:.94,core:28,edge:14,min:[4,3]},
  3:{dark:{base:[12,13,18],puff:[44,48,62],k:.55},light:{base:[132,143,171],puff:[176,186,209],k:.7},deep:1,core:22,edge:34,min:[3,6],half:260}
};
let FOG=null;                 // {rev, v, dark, lines, box}
/* Swirls that repeat without a seam: four layers of smooth noise, each half the size of the one before. */
function fogWave(f,dark){
  const key=f.v+(dark?'d':'l'); if(fogWave[key])return fogWave[key];
  const n=256, h=new Float32Array(n*n), C=f[dark?'dark':'light']; let seed=11, amp=1, all=0;
  const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  for(let g=4;g<=64;g*=2){
    const q=Float32Array.from({length:g*g},rnd), w=n/g;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const gx=x/w|0,gy=y/w|0; let fx=x/w-gx,fy=y/w-gy; fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
      const a=q[gy*g+gx],b=q[gy*g+(gx+1)%g],c=q[(gy+1)%g*g+gx],d=q[(gy+1)%g*g+(gx+1)%g];
      h[y*n+x]+=amp*(a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy);
    }
    all+=amp; amp*=.55;
  }
  const c=document.createElement('canvas'); c.width=c.height=n; const x=c.getContext('2d'), im=x.createImageData(n,n);
  for(let i=0;i<n*n;i++){
    const t=Math.max(0,Math.min(1,(h[i]/all-.3)/.4)), s=t*t*(3-2*t)*C.k;
    for(let j=0;j<3;j++)im.data[i*4+j]=C.base[j]+(C.puff[j]-C.base[j])*s;
    im.data[i*4+3]=255;
  }
  x.putImageData(im,0,0);
  return fogWave[key]=c;
}
function fogTile(z,tx,ty){
  const c=document.createElement('canvas'); c.width=c.height=FOG_PX; const x=c.getContext('2d'), F=FOG; if(!F)return c;
  const f=FOGS[F.v], n=1<<z, k=n*FOG_PX, wave=fogWave(Object.assign({v:F.v},f),F.dark), side=FOG_WAVE*FOG_PX/256;
  const px=FOG_PX/256, mpp=40075017*Math.cos(F.lat*Math.PI/180)/k, wide=m=>m/mpp;
  const fog=function(){x.save();x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(wave,-(tx*FOG_PX%side),-(ty*FOG_PX%side),side,side);x.restore()};
  fog();
  /* the tracks near this tile, as one path: crossing itself, it is still taken out once */
  const core=Math.max(wide(f.core*F.open),f.min[0]*px), edge=Math.max(wide(f.edge*F.open),f.min[1]*px), half=f.half?Math.max(wide(f.half*F.open),26*px):0, m=core+edge+half;
  const x0=(tx*FOG_PX-m)/k,x1=((tx+1)*FOG_PX+m)/k,y0=(ty*FOG_PX-m)/k,y1=((ty+1)*FOG_PX+m)/k, path=new Path2D(); let any=false;
  F.lines.forEach(function(l){
    if(l.x1<x0||l.x0>x1||l.y1<y0||l.y0>y1)return;
    const a=l.p; let X=a[0]*k-tx*FOG_PX,Y=a[1]*k-ty*FOG_PX; path.moveTo(X,Y); any=true;
    for(let i=2;i<a.length;i+=2){const u=a[i]*k-tx*FOG_PX,v=a[i+1]*k-ty*FOG_PX;if(i<a.length-2&&Math.abs(u-X)+Math.abs(v-Y)<1.5*px)continue;path.lineTo(u,v);X=u;Y=v}
  });
  const cut=function(from,to,left){           // from: the width where it begins to open; to: where only `left` of the fog remains
    const N=12, a=1-Math.pow(left,1/N);
    x.globalCompositeOperation='destination-out'; x.lineCap=x.lineJoin='round'; x.strokeStyle='rgba(0,0,0,'+a+')';
    for(let i=0;i<N;i++){const q=i/(N-1);x.lineWidth=2*(to+(from-to)*(1-q));x.stroke(path)}
    x.globalCompositeOperation='source-over';
  };
  if(any){
    if(half)cut(core+edge+half,core+edge,.42);
    cut(core+edge,core,.004);
    x.globalCompositeOperation='destination-out';x.strokeStyle='#000';x.lineWidth=2*core;x.lineCap=x.lineJoin='round';x.stroke(path);x.globalCompositeOperation='source-over';
  }
  if(f.deep<1){x.globalCompositeOperation='destination-in';x.fillStyle='rgba(0,0,0,'+f.deep+')';x.fillRect(0,0,FOG_PX,FOG_PX);x.globalCompositeOperation='source-over'}
  return c;
}
/* Is this place, and `px` points to each side of it, out of the fog at this zoom? A name stands only where it is whole. */
function fogClear(lat,lon,z,px){
  if(!FOG)return true;
  const f=FOGS[FOG.v], k=256*Math.pow(2,z), r=Math.max(f.core*FOG.open/(40075017*Math.cos(lat*Math.PI/180)/k),f.min[0])+Math.max(f.edge*FOG.open/(40075017*Math.cos(lat*Math.PI/180)/k),f.min[1])*.5, s=Math.sin(lat*Math.PI/180);
  const X=(lon+180)/360,Y=.5-Math.log((1+s)/(1-s))/(4*Math.PI);
  return[-px,0,px].every(function(d){
    const x=X+d/k, m=r/k;
    return FOG.lines.some(l=>{
      if(l.x1<x-m||l.x0>x+m||l.y1<Y-m||l.y0>Y+m)return false;
      for(let i=2;i<l.p.length;i+=2)if(exploreOff(x,Y,l.p[i-2],l.p[i-1],l.p[i],l.p[i+1])<=m)return true;
      return false;
    });
  });
}
/* What the map asks for as ohm://fog/z/x/y: a picture. */
const fogPicture=(z,x,y)=>createImageBitmap(fogTile(z,x,y));
/* open: how many times wider the ground opens (mountains, where one sees further). lines: exploreOpen(); lat: the middle of the place, for metres. A new look or new ground is a new `rev`, so the map asks again. */
function fogSet(o){
  if(FOG&&FOG.key===o.key&&FOG.v===o.v&&FOG.dark===o.dark)return FOG;
  FOG={key:o.key,v:o.v,dark:o.dark,lat:o.lat,open:o.open||1,rev:(FOG?FOG.rev:0)+1,lines:o.lines.map(function(p){
    let x0=2,x1=-1,y0=2,y1=-1; for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1])}
    return{p:p,x0:x0,x1:x1,y0:y0,y1:y1};
  })};
  return FOG;
}
