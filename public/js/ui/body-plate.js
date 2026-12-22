/* OVERHUMAN — the satin figure of the body map and the exercise thumbnails.

   OFF for the map and the thumbnails until Ivan says yes to them there: BODY_PLATE_ON. The first run draws these
   figures already (Ivan, 22 Dec, on its pictures: «треба ставити це все в застосунок») and asks for them itself:
   bpfReady(sx,true), ui/screen-onboard-start.js.

   One picture per person (img/body/*.webp: front and back side by side) and the outlines of the muscles
   (data/body-plate.js). The colour is made here, once per picture: every pixel's brightness against the brightness
   around it is the relief, and the relief is painted in violet. Taking it against its own surroundings is what makes
   a muscle under dark fabric light as strongly as one on bare skin. A muscle is then the violet picture seen through
   the muscle's outline; the map is an <svg> of those, a thumbnail is one small bitmap made once per combination.

   What lights a muscle stays in domain/body-map.js (bodyGroups, the bands). */
let BODY_PLATE_ON=false;
const BPF={img:{},lit:{},base:{},thumb:{},at:{},ms:{}};
const BPF_VIOLET=[167,139,250], BPF_BAD=[255,82,82];

/* 'x,y x,y …' into a smooth closed path; mirrored for the other half of the body. Corners sharper than ~95° stay. */
function bpfPath(s){
  const L=s.split(' ').map(q=>q.split(',').map(Number)), n=L.length;
  const one=function(m){
    /* the mirror runs the other way round, or the two halves cancel out where they meet on the midline */
    const p=m?L.map(q=>[BODY_PLATE.w-1-q[0],q[1]]).reverse():L;
    const f=q=>q[0].toFixed(1).replace('.0','')+' '+q[1].toFixed(1).replace('.0','');
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2]; let d='M'+f(mid(p[n-1],p[0]));
    for(let i=0;i<n;i++){
      const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n], ux=a[0]-b[0],uy=a[1]-b[1],vx=c[0]-b[0],vy=c[1]-b[1];
      const cs=(ux*vx+uy*vy)/(Math.hypot(ux,uy)*Math.hypot(vx,vy)||1), e=mid(b,c);
      d+=cs>-0.1?'L'+f(b)+'L'+f(e):'Q'+f(b)+' '+f(e);
    }
    return d+'Z';
  };
  return one(0)+one(1);
}
/* A short address for a drawn picture. A data: URL would be written out again in every row and every muscle that shows
   it (half a megabyte thirty times over on one map). */
function bpfUrl(c){
  const b=atob(c.toDataURL('image/png').split(',')[1]), a=new Uint8Array(b.length); for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);
  return URL.createObjectURL(new Blob([a],{type:'image/png'}));
}
const bpfCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};

/* The whole picture painted in one colour, its relief kept. */
function bpfLit(sx,name,rgb){
  const key=sx+name; if(BPF.lit[key])return BPF.lit[key];
  const im=BPF.img[sx], W=im.naturalWidth, H=im.naturalHeight, t0=performance.now();
  const c=bpfCanvas(W,H), x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0);
  /* what is around a pixel: the picture made 16 times smaller and stretched back (premultiplied, so the empty
     background does not darken an edge) */
  const s=bpfCanvas(Math.round(W/16),Math.round(H/16)), sc=s.getContext('2d'); sc.imageSmoothingQuality='high'; sc.drawImage(im,0,0,s.width,s.height);
  const b=bpfCanvas(W,H), bx=b.getContext('2d',{willReadFrequently:true}); bx.imageSmoothingQuality='high'; bx.drawImage(s,0,0,W,H);
  const D=x.getImageData(0,0,W,H), d=D.data, l=bx.getImageData(0,0,W,H).data;
  const lut=[]; for(let i=0;i<=200;i++)lut.push(Math.pow(i/100,0.85));
  for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const r=Math.max(48,Math.min(190,Math.round(100*d[i]/Math.max(14,l[i])))), f=lut[r], m=Math.min(1,f), h=Math.max(0,Math.min(0.55,(f-1)*0.75));
    for(let k=0;k<3;k++)d[i+k]=rgb[k]*m*(1-h)+255*h;
  }
  x.putImageData(D,0,0);
  BPF.ms[key]=performance.now()-t0;
  return BPF.lit[key]={c:c,url:bpfUrl(c)};
}
/* The person's picture is asked for once; until it is there the drawn figure stays, then the screen is redrawn. */
function bpfReady(sx,own){
  if(!(BODY_PLATE_ON||own)||!domReady())return false;
  if(BPF.at[sx]==='ok')return true;
  if(!BPF.at[sx]){
    BPF.at[sx]='wait'; const im=new Image();
    im.onload=function(){BPF.img[sx]=im;BPF.at[sx]='ok';bpfSprite(sx);if(typeof renderBg==='function')renderBg()};
    im.onerror=function(){BPF.at[sx]=''};
    im.src=BODY_PLATE[sx].src;
  }
  return false;
}
/* The outlines once per page, for every map on it to look through. */
function bpfSprite(sx){
  const id='bpf-'+sx; if(document.getElementById(id))return;
  let h=''; ['f','b'].forEach(s=>Object.keys(BODY_PLATE[sx][s]).forEach(function(l){
    h+='<clipPath id="'+id+s+'-'+l+'"><path d="'+BODY_PLATE[sx][s][l].map(bpfPath).join('')+'"/></clipPath>'}));
  const d=document.createElement('div');
  d.innerHTML='<svg id="'+id+'" class="spritebox" width="0" height="0" aria-hidden="true" focusable="false"><defs>'+h+'</defs></svg>';
  document.body.appendChild(d.firstChild);
}
/* How strongly each outline is lit: the strongest of the groups that claim it, as on the drawn figure. */
function bpfBest(l,w){
  let best=null;
  bodyGroups(l).forEach(function(g){const v=w&&w[g]; if(v===undefined||v===null)return;
    const st=bodyState(v); if(st&&(!best||+st.o>+best.o))best=st});
  return best;
}
/* Over a dark figure a faint violet is mud, not pale: the strengths are raised, their order is kept. */
const bpfO=o=>(o<0.5?0.42:Math.min(1,0.68+(o-0.55)*0.85)).toFixed(2);
function bpfFig(sx,side,w,sel,pick){
  const P=BODY_PLATE, off=side==='b'?-P.w:0, id='bpf-'+sx+side+'-';
  const pic=(src,at)=>'<image href="'+src+'" x="'+off+'" y="0" width="'+P.w*2+'" height="'+P.h+'"'+(at||'')+'/>';
  let lit='', top='';
  Object.keys(P[sx][side]).forEach(function(l){
    const gs=bodyGroups(l), best=bpfBest(l,w), on=!!sel&&gs.indexOf(sel)>=0;
    if(best)lit+='<g clip-path="url(#'+id+l+')">'+pic(bpfLit(sx,best.c?'bad':'v',best.c?BPF_BAD:BPF_VIOLET).url,' opacity="'+bpfO(+best.o)+'"')+'</g>';
    const pg=pick?gs.filter(g=>MUS[g]):[], edge=best&&best.over?'var(--bad)':on?'var(--fg)':'';
    if(pg.length||edge)top+='<path d="'+P[sx][side][l].map(bpfPath).join('')+'" fill="transparent"'+
      (pg.length?' data-g="'+(pg.indexOf(sel)>=0?sel:pg[0])+'"':'')+
      (edge?' stroke="'+edge+'" stroke-width="'+(best&&best.over?4:5)+'" stroke-linejoin="round"'+(best?'':' stroke-dasharray="10 8"'):'')+'/>';
  });
  return '<svg viewBox="-14 0 '+(P.w+28)+' '+P.h+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+
    '<svg x="0" y="0" width="'+P.w+'" height="'+P.h+'" viewBox="0 0 '+P.w+' '+P.h+'">'+pic(P[sx].src)+lit+top+'</svg></svg>';
}
/* One thumbnail: the same half of the body as before (mtFrame), 144 px (48 at three to a point), kept for every row that shows the same. */
function bpfThumb(sx,k,pri,sec){
  const low=!!MT_LOWER[k], P=BODY_PLATE, wk={}; wk[k]=1;
  const n=s=>Object.keys(P[sx][s]).filter(l=>bodyGroups(l).indexOf(k)>=0).length, side=n('b')>n('f')?'b':'f';
  const key=[sx,side,low?1:0,pri.join('+'),sec.join('+')].join('|');
  if(!BPF.thumb[key]){
    const t0=performance.now(), S=144, y0=P.h*(low?0.40:0), y1=P.h*(low?1:0.58), d=Math.max(P.w,y1-y0)*1.1, z=S/d;
    const c=bpfCanvas(S,S), x=c.getContext('2d'), off=side==='b'?-P.w:0;
    x.imageSmoothingQuality='high';
    const T=q=>q.setTransform(z,0,0,z,z*(d-P.w)/2,z*((d-(y1-y0))/2-y0));
    const half=q=>{q.beginPath();q.rect(0,0,P.w,P.h);q.clip()};
    x.save();T(x);half(x);x.drawImage(BPF.img[sx],off,0);
    /* 48 px of dark satin on a dark tile is a shadow: the same picture screened over itself lifts the greys */
    x.globalCompositeOperation='screen';x.globalAlpha=0.85;x.drawImage(BPF.img[sx],off,0);x.globalCompositeOperation='source-over';x.globalAlpha=1;
    const L=bpfLit(sx,'v',BPF_VIOLET).c;
    const put=(m,o)=>Object.keys(P[sx][side]).forEach(function(l){
      if(bodyGroups(l).indexOf(m)<0)return;
      x.save();x.clip(new Path2D(P[sx][side][l].map(bpfPath).join('')));x.globalAlpha=o;x.drawImage(L,off,0);x.restore()});
    sec.forEach(m=>{if(pri.indexOf(m)<0)put(m,0.42)}); pri.forEach(m=>put(m,1));
    x.restore();
    BPF.thumb[key]=bpfUrl(c); (BPF.ms.thumbs=BPF.ms.thumbs||[]).push(performance.now()-t0);
  }
  return '<svg class="'+(low?'lo':'up')+'" viewBox="0 0 144 144" aria-hidden="true"><image href="'+BPF.thumb[key]+'" width="144" height="144"/></svg>';
}
