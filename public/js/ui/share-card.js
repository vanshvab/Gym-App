/* OVERHUMAN — the picture a person sends to somebody else.

   One function for every card in the app that is worth sharing: a month, a
   week, a record, the muscle radar. It is handed the numbers, not a screen,
   and paints them on a canvas — the app's own type and colours, at a size
   that fills a phone when it arrives in a message.

   Why painted rather than photographed: capturing the screen needs a library
   from a CDN, and this repo vendors everything (CLAUDE.md). It would also
   send whatever happened to be on screen. Painting from a spec means the
   picture holds exactly what was meant to go in it — which matters here,
   because what is NOT in it is a rule: body weight and photos never go into
   a shared picture unless the person puts them there themselves. A caller
   that hands this a weight tile is making that choice on purpose.

   The colours come from the running theme, so the picture looks like the app
   the person is holding, dark or light.

   Layer: UI. The numbers are worked out by the domain and passed in.

     shareSpec   {title, sub, tiles:[{label,value,sub}], radar, lines, foot}
     shareCanvas(spec)        -> a painted <canvas>
     shareBlob(spec)          -> Promise<Blob> (image/png)
     shareSheet(spec, name)   the popup: the picture, Share, Save
                                                                            */

/* The card is painted in these units and scaled up, so every number below
   reads as a layout, not as a pixel count. 4:5 is the ratio a phone shows
   whole in a message and in a story. */
const SHARE_W=360, SHARE_H=450, SHARE_SCALE=3;
/* No tiles beyond this: four numbers are a glance, eight are a spreadsheet. */
const SHARE_TILES=4;

const shareToken=(n,fb)=>{
  try{
    const v=getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    return v||fb;
  }catch(e){return fb}
};
function shareColors(){
  return{bg:shareToken('--bg','#08080A'),tile:shareToken('--tile','#141417'),
    fg:shareToken('--fg','#F5F5F7'),fg2:shareToken('--fg-2','#B4B4BC'),
    fg3:shareToken('--fg-3','#9A9AA3'),line:shareToken('--line','rgba(255,255,255,.07)'),
    hi:shareToken('--hi','#5C9DFF'),ok:shareToken('--ok','#4FC08D'),
    warn:shareToken('--warn','#E0B15C'),bad:shareToken('--bad','#FF6B6B')};
}
/* The app's two faces: Unbounded for the wordmark, Onest for everything
   else. Both are vendored, so they are already loaded — but a canvas draws
   with whatever is ready AT THAT MOMENT, which is why shareBlob waits for
   the fonts before painting. */
const SHARE_BRAND="700 {px}px Unbounded,system-ui,sans-serif";
const SHARE_TEXT="{w} {px}px Onest,system-ui,sans-serif";
const shareFont=(px,w)=>SHARE_TEXT.replace('{w}',w||500).replace('{px}',px);

/* Text that is too long for its box is cut with an ellipsis rather than
   drawn over the next thing. */
function shareClip(c,s,max){
  s=String(s==null?'':s);
  if(c.measureText(s).width<=max)return s;
  let out=s;
  while(out.length>1&&c.measureText(out+'…').width>max)out=out.slice(0,-1);
  return out+'…';
}
function shareRound(c,x,y,w,h,r){
  c.beginPath();
  c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
}

/* ---------- the painting ---------- */
function shareCanvas(spec){
  spec=spec||{};
  const col=shareColors();
  const cv=document.createElement('canvas');
  cv.width=SHARE_W*SHARE_SCALE; cv.height=SHARE_H*SHARE_SCALE;
  const c=cv.getContext('2d');
  c.scale(SHARE_SCALE,SHARE_SCALE);
  c.textBaseline='alphabetic';
  c.fillStyle=col.bg; c.fillRect(0,0,SHARE_W,SHARE_H);

  const pad=28;
  let y=pad+16;

  /* The wordmark, small and quiet: this is the person's result, not an
     advertisement. */
  c.fillStyle=col.fg3; c.font=SHARE_BRAND.replace('{px}',11);
  c.fillText('OVERHUMAN',pad,y);
  y+=26;

  c.fillStyle=col.fg; c.font=shareFont(26,700);
  c.fillText(shareClip(c,spec.title||'',SHARE_W-pad*2),pad,y);
  y+=spec.sub?20:12;
  if(spec.sub){
    c.fillStyle=col.fg3; c.font=shareFont(13,500);
    c.fillText(shareClip(c,spec.sub,SHARE_W-pad*2),pad,y);
    y+=16;
  }

  /* The numbers, two to a row. The value is the loudest thing on the card;
     its label and its change are quieter (rule 16). */
  const tiles=(spec.tiles||[]).slice(0,SHARE_TILES);
  if(tiles.length){
    const gap=10, tw=(SHARE_W-pad*2-gap)/2, th=72;
    tiles.forEach(function(t,i){
      const x=pad+(i%2)*(tw+gap), ty=y+Math.floor(i/2)*(th+gap);
      c.fillStyle=col.tile; shareRound(c,x,ty,tw,th,16); c.fill();
      c.fillStyle=col.fg3; c.font=shareFont(11,600);
      c.fillText(shareClip(c,t.label||'',tw-24),x+14,ty+24);
      c.fillStyle=col.fg; c.font=shareFont(26,700);
      c.fillText(shareClip(c,String(t.value==null?'—':t.value),tw-24),x+14,ty+50);
      if(t.sub){
        c.fillStyle=t.tone==='up'?col.ok:(t.tone==='down'?col.bad:col.fg3);
        c.font=shareFont(11,500);
        c.fillText(shareClip(c,t.sub,tw-24),x+14,ty+64);
      }
    });
    y+=Math.ceil(tiles.length/2)*(th+gap)+6;
  }

  /* The radar, painted here rather than copied from the screen: an svg
     drawn into a canvas loses its text, and its rings are the whole point. */
  if(spec.radar&&spec.radar.length>=3)y=shareRadar(c,col,spec.radar,y);

  /* The sentences under it — what the numbers mean. */
  (spec.lines||[]).slice(0,3).forEach(function(s){
    c.fillStyle=col.fg2; c.font=shareFont(13,500);
    c.fillText(shareClip(c,s,SHARE_W-pad*2),pad,y+14);
    y+=20;
  });

  c.fillStyle=col.fg3; c.font=shareFont(11,500);
  c.fillText(spec.foot||'overhuman.app',pad,SHARE_H-pad+4);
  return cv;
}

/* The same three rings as ui/radar.js: MEV, MAV, MRV, and the shape of the
   period over them. Returns the y to carry on from. */
function shareRadar(c,col,axes,y){
  const n=axes.length, r=74, cx=SHARE_W/2, cy=y+r+18;
  const at=(i,rad)=>{const a=-Math.PI/2+i*2*Math.PI/n;
    return[cx+Math.cos(a)*rad,cy+Math.sin(a)*rad]};
  const ring=rad=>{c.beginPath();
    axes.forEach(function(_,i){const p=at(i,rad);i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])});
    c.closePath()};
  c.lineWidth=1; c.strokeStyle=col.line;
  [1,2,3].forEach(function(k){ring(r*k/3);c.stroke()});
  axes.forEach(function(_,i){const p=at(i,r);
    c.beginPath();c.moveTo(cx,cy);c.lineTo(p[0],p[1]);c.stroke()});

  c.beginPath();
  axes.forEach(function(a,i){
    const p=at(i,r*Math.min(a.pos,3.6)/3);
    i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]);
  });
  c.closePath();
  c.globalAlpha=.2; c.fillStyle=col.hi; c.fill(); c.globalAlpha=1;
  c.strokeStyle=col.hi; c.lineWidth=2; c.stroke();
  axes.forEach(function(a,i){
    const p=at(i,r*Math.min(a.pos,3.6)/3);
    c.beginPath(); c.arc(p[0],p[1],3,0,7);
    c.fillStyle=a.state==='above'?col.bad:(a.state==='none'||a.state==='below'||a.state==='low'||a.state==='slow'?col.warn:col.hi);
    c.fill();
  });
  c.font=shareFont(10,600); c.fillStyle=col.fg2;
  axes.forEach(function(a,i){
    const p=at(i,r+13), dx=p[0]-cx;
    c.textAlign=Math.abs(dx)<6?'center':(dx>0?'left':'right');
    c.fillText(shareClip(c,a.name||'',64),p[0],p[1]+4);
  });
  c.textAlign='left';
  return cy+r+26;
}

/* ---------- handing it over ----------
   The fonts are waited for: a canvas paints with what is ready when it
   paints, and a card drawn a moment too early comes out in Times. */
async function shareBlob(spec){
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready}catch(e){}
  const cv=shareCanvas(spec);
  return await new Promise(function(res){cv.toBlob(res,'image/png')});
}
const shareName=s=>('overhuman-'+String((s&&s.title)||'card').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.png');

/* The picture on screen now. A blob url holds its bytes until it is let go,
   so the one before is freed whenever another is made and when the sheet it
   lives in is closed from here. */
let SHARE_URL=null;
function shareFree(){
  if(SHARE_URL){try{URL.revokeObjectURL(SHARE_URL)}catch(e){}SHARE_URL=null}
}
function shareClose(){shareFree();closeSheet()}
/* Send it. iOS shares the file itself; a browser without that saves it. */
async function shareSend(spec){
  const blob=await shareBlob(spec), name=shareName(spec);
  const file=(typeof File==='function')?new File([blob],name,{type:'image/png'}):null;
  if(file&&navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],title:spec.title||'OVERHUMAN'});return'shared'}
    catch(e){if(e&&e.name==='AbortError')return'cancelled'}
  }
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){try{URL.revokeObjectURL(url)}catch(e){}},4000);
  return'saved';
}
let SHARE_SPEC=null;
async function shareGo(){
  if(!SHARE_SPEC)return;
  const how=await shareSend(SHARE_SPEC);
  if(how==='saved')toast(t('share.saved'));
  if(how!=='cancelled')shareClose();
}
/* The popup: the picture as it will arrive, and one button. No typing, so a
   popup is where this belongs (CLAUDE.md). */
async function shareSheet(spec){
  SHARE_SPEC=spec;
  shareFree();
  const blob=await shareBlob(spec);
  SHARE_URL=URL.createObjectURL(blob);
  const can=!!(navigator.share&&typeof File==='function');
  sheet('<h3>'+esc(t('share.title'))+'</h3>'+
    '<img class="shareimg" src="'+SHARE_URL+'" alt="'+uiAttr(spec.title||'')+'">'+
    '<p class="k-sub sharenote">'+esc(t('share.note'))+'</p>'+
    '<div class="row sharebar">'+
      uiBtn(t(can?'share.send':'share.save'),'shareGo()','primary grow')+
    '</div>');
}
