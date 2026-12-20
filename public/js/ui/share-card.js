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
  if(spec.kind)return shareWorkoutCanvas(spec);   /* the workout card, below */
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

/* ============================================================
   THE WORKOUT CARD (Ivan, 15 Dec: «прикольно додати… щоб оцим готовим
   тренуванням можна було поділитися»; the designs A, C, D: «всі дизайни
   круті»). Three cards and three shapes:
     kind  photo — the workout photo, the title, three numbers, the bests;
           best  — the new best as the hero, what it beat and since when;
           fact  — today's tonnage as objects people know, drawn (share-art.js)
     fmt   story 9:16 · post 4:5 · square 1:1
   Painted from numbers (domain/share-things.js), never from the screen.
   No body weight on any of them: none of the three needs it.
   Every line goes through shareText, which keeps a note of anything that
   would cross the bottom line or the side margin — the test reads that note
   (test/share-card.test.js) on every card, shape, theme and language.
   ============================================================ */
const SHARE_FMT={story:[360,640],post:[360,450],square:[360,360]};
const SHARE_KINDS=['photo','best','fact'];
/* Every key the card reads is written out whole, so a search for it finds
   its use: an id names its key through these tables, never by gluing. */
const SHARE_KIND_KEY={photo:'share.kind.photo',best:'share.kind.best',fact:'share.kind.fact'};
const SHARE_FMT_KEY={story:'share.fmt.story',post:'share.fmt.post',square:'share.fmt.square'};
const SHARE_LEAD_KEY=['share.lead0','share.lead1','share.lead2'];
const SHARE_THING_KEY={
  barbell:'share.thing.barbell',plate:'share.thing.plate',labrador:'share.thing.labrador',
  grizzly:'share.thing.grizzly',piano:'share.thing.piano',polarbear:'share.thing.polarbear',
  cow:'share.thing.cow',helicopter:'share.thing.helicopter',cessna:'share.thing.cessna',
  curiosity:'share.thing.curiosity',libertybell:'share.thing.libertybell',horse:'share.thing.horse',
  hippo:'share.thing.hippo',car:'share.thing.car',rhino:'share.thing.rhino',
  elephant:'share.thing.elephant',hubble:'share.thing.hubble',bus:'share.thing.bus',
  humpback:'share.thing.humpback',b737:'share.thing.b737',locomotive:'share.thing.locomotive',
  bluewhale:'share.thing.bluewhale',b747:'share.thing.b747',liberty:'share.thing.liberty',
  a380:'share.thing.a380',iss:'share.thing.iss',mriya:'share.thing.mriya',
  shuttle:'share.thing.shuttle',saturnv:'share.thing.saturnv',eiffel:'share.thing.eiffel',
  pisa:'share.thing.pisa',titanic:'share.thing.titanic',carrier:'share.thing.carrier'
};
const SHARE_WHAT_KEY={
  barbell:'share.what.barbell',plate:'share.what.plate',labrador:'share.what.labrador',
  grizzly:'share.what.grizzly',piano:'share.what.piano',polarbear:'share.what.polarbear',
  cow:'share.what.cow',helicopter:'share.what.helicopter',cessna:'share.what.cessna',
  curiosity:'share.what.curiosity',libertybell:'share.what.libertybell',horse:'share.what.horse',
  hippo:'share.what.hippo',car:'share.what.car',rhino:'share.what.rhino',
  elephant:'share.what.elephant',hubble:'share.what.hubble',bus:'share.what.bus',
  humpback:'share.what.humpback',b737:'share.what.b737',locomotive:'share.what.locomotive',
  bluewhale:'share.what.bluewhale',b747:'share.what.b747',liberty:'share.what.liberty',
  a380:'share.what.a380',iss:'share.what.iss',mriya:'share.what.mriya',
  shuttle:'share.what.shuttle',saturnv:'share.what.saturnv',eiffel:'share.what.eiffel',
  pisa:'share.what.pisa',titanic:'share.what.titanic',carrier:'share.what.carrier'
};

function shareText(L,c,s,x,y,max,align){
  const s0=String(s==null?'':s);s=shareClip(c,s0,max);
  if(s!==s0)L.cut.push(s);
  const w=c.measureText(s).width, x0=align==='right'?x-w:x;
  c.textAlign='left';
  c.fillText(s,x0,y);
  if(y>L.bottom+0.5||x0<L.left-0.5||x0+w>L.right+0.5)L.over.push(s);
  return w;
}
/* A number is never cut: it takes a smaller size until it fits (down to
   six tenths of it), and if even that is too wide the card says so. */
function shareNum(L,c,s,x,y,max,align){
  s=String(s);const f=c.font, m=/(\d+(?:\.\d+)?)px/.exec(f);
  let px=m?+m[1]:16;const min=px*0.6;
  while(c.measureText(s).width>max&&px>min){px-=0.5;c.font=f.replace(/\d+(?:\.\d+)?px/,px+'px')}
  if(c.measureText(s).width>max+0.5)L.over.push('cut:'+s);
  const w=shareText(L,c,s,x,y,max+1,align);
  c.font=f;return w;
}
function shareKgText(n){return fmtNum(Math.round(+n||0))}
function shareSetText(w,r){return t('share.set',{w:fmtNum(+w||0),r:r})}
function shareStar(c,x,y,r){
  c.beginPath();
  for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5, d=i%2?r*0.45:r;
    c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)}
  c.closePath();c.fill();
}
/* A pill with a star: "New best". */
function sharePill(L,c,col,text,x,y){
  c.font=shareFont(12,600);
  const w=Math.min(c.measureText(text).width,L.right-x-34)+34;
  c.globalAlpha=.16;c.fillStyle=col.ok;shareRound(c,x,y,w,26,13);c.fill();c.globalAlpha=1;
  c.fillStyle=col.ok;shareStar(c,x+15,y+13,6);
  shareText(L,c,text,x+26,y+17.5,w-34);
  return w;
}
function shareHead(L,c,col,d,y,onPhoto){
  c.fillStyle=onPhoto?'#E8E8EE':col.fg3;
  c.font=SHARE_BRAND.replace('{px}',10.5);
  shareText(L,c,'OVERHUMAN',L.left,y,150);
  c.font=shareFont(11.5,500);
  if(d.date)shareText(L,c,fmtD(d.date),L.right,y,120,'right');
}
function shareFoot(L,c,col,d,y){
  c.fillStyle=col.fg3;c.font=shareFont(10.5,500);
  const where=[d.place,d.min?t('share.min',{n:d.min}):''].filter(Boolean).join(' · ');
  if(where)shareText(L,c,where,L.left,y,L.right-L.left-110);
  shareText(L,c,'overhuman.app',L.right,y,110,'right');
}
/* Three numbers in tiles. */
function shareTiles(L,c,col,d,y,dark){
  const gap=8, w=(L.right-L.left-gap*2)/3, h=58;
  [[t('share.vol'),shareKgText(d.vol),t('share.kg')],[t('share.sets'),String(d.sets)],[t('share.bests'),String(d.bests.length)]].forEach(function(v,i){
    const x=L.left+i*(w+gap);
    c.fillStyle=dark?'rgba(29,29,33,.78)':col.tile;shareRound(c,x,y,w,h,14);c.fill();
    c.fillStyle=dark?'#B4B4BC':col.fg3;c.font=shareFont(10,600);
    shareText(L,c,v[0].toUpperCase(),x+11,y+20,w-22);
    c.fillStyle=dark?'#F5F5F7':col.fg;c.font=shareFont(20,700);
    const vw=shareNum(L,c,v[1],x+11,y+45,w-22-(v[2]?18:0));
    if(v[2]){c.fillStyle=dark?'#B4B4BC':col.fg3;c.font=shareFont(11,600);shareText(L,c,v[2],x+13+vw,y+45,w-24-vw)}
  });
  return y+h;
}
function shareBestRows(L,c,col,d,y,n,dark){
  d.bests.slice(0,n).forEach(function(b){
    const name=exNameIn(exById(b.exId))||'';
    c.font=shareFont(13,700);c.fillStyle=dark?'#F5F5F7':col.fg;
    const sw=shareNum(L,c,shareSetText(b.w,b.reps),L.right,y+17.5,110,'right');
    sharePill(L,c,col,name,L.left,y);
    y+=32;
  });
  return y;
}
/* The picture of the photo card: the photo covers its box, in grey, so the
   card stays the app's monochrome whatever the gym's walls are. */
function sharePhoto(c,img,x,y,w,h){
  const s=Math.max(w/img.width,h/img.height), iw=img.width*s, ih=img.height*s;
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  try{c.filter='grayscale(1)'}catch(e){}
  c.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
  c.restore();
}
function shareCardPhoto(L,c,col,spec,W,H,dark){
  const d=spec.data, fmt=spec.fmt, img=spec.img||null;
  const title=d.title||t('share.workout');
  if(img&&dark){
    sharePhoto(c,img,0,0,W,H);
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'rgba(8,8,10,.55)');g.addColorStop(.28,'rgba(8,8,10,.05)');
    g.addColorStop(.52,'rgba(8,8,10,.35)');g.addColorStop(.78,'rgba(8,8,10,.94)');g.addColorStop(1,'#08080A');
    c.fillStyle=g;c.fillRect(0,0,W,H);
  }
  let top=L.top;
  if(img&&!dark){
    const ph=Math.round(H*(fmt==='square'?.4:fmt==='post'?.48:.56));
    sharePhoto(c,img,0,0,W,ph);
    const g=c.createLinearGradient(0,0,0,70);g.addColorStop(0,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g;c.fillRect(0,0,W,70);
    top=ph+30;
  }
  shareHead(L,c,col,d,L.top,!!img);
  /* From the bottom up: the foot, the bests, the tiles, the title. */
  let y=L.bottom;
  const onDark=!!(img&&dark);
  /* The place and minutes are said under the title, so the foot carries only the address. */
  if(fmt==='story'||!img){shareFoot(L,c,col,{},y);y-=24}
  const rows=Math.min(d.bests.length,fmt==='story'?2:1);
  y-=rows*32;
  shareBestRows(L,c,col,d,y,rows,onDark);
  /* With no photo, the workout's big numbers fill the top of the card, so the
     tiles would say them twice and the minutes are not repeated under the name. */
  if(img){y-=8+58;shareTiles(L,c,col,d,y,onDark);y-=14}
  else y-=rows?16:0;
  c.fillStyle=onDark?'#B4B4BC':col.fg3;c.font=shareFont(13,500);
  const sub=[d.place,img&&d.min?t('share.min',{n:d.min}):''].filter(Boolean).join(' · ');
  if(sub){shareText(L,c,sub,L.left,y,L.right-L.left);y-=24}
  c.fillStyle=onDark?'#F5F5F7':col.fg;c.font=SHARE_BRAND.replace('{px}',fmt==='square'?22:28).replace('700','800');
  /* A long name takes a second line rather than an ellipsis. */
  const tl=shareWrap(c,title,L.right-L.left,2), lh=fmt==='square'?26:32;
  for(let i=tl.length-1;i>=0;i--){shareText(L,c,tl[i],L.left,y,L.right-L.left);if(i)y-=lh}
  if(img&&!dark&&y-28<top-30)L.over.push('photo-overlap');
  if(!img){const end=shareStats(L,c,col,d,fmt);if(end>y-(fmt==='square'?40:48))L.over.push('stats-overlap')}
}
/* The workout's numbers, large, at the top of a card with no photo (the
   coordinator's call, 15 Dec: not an empty two thirds). A story stacks them,
   a post or a square puts them side by side. Returns where they end. */
function shareStats(L,c,col,d,fmt){
  const st=[[t('share.vol'),shareKgText(d.vol),t('share.kg')]];
  if(d.min)st.push([t('share.time'),fmtNum(d.min),t('share.minUnit')]);
  st.push([t('share.sets'),String(d.sets),'']);
  const W=L.right-L.left;
  let y=L.top+(fmt==='square'?36:fmt==='post'?44:64);
  if(fmt==='story'){
    st.forEach(function(v){
      c.fillStyle=col.fg3;c.font=shareFont(11,600);shareText(L,c,v[0].toUpperCase(),L.left,y,W);
      c.fillStyle=col.fg;c.font=SHARE_BRAND.replace('{px}',54).replace('700','800');
      const w=shareNum(L,c,v[1],L.left,y+58,W-60);
      if(v[2]){c.fillStyle=col.fg3;c.font=shareFont(18,600);shareText(L,c,v[2],L.left+w+8,y+58,W-w-8)}
      y+=58+30;
    });
    return y-30;
  }
  /* A post or a square: the volume on its own line, the rest side by side under it. */
  const big=fmt==='square'?38:44, px=fmt==='square'?26:30, gap=10;
  const one=function(v,x,y,cw,size){
    c.fillStyle=col.fg3;c.font=shareFont(10,600);shareText(L,c,v[0].toUpperCase(),x,y,cw);
    c.fillStyle=col.fg;c.font=SHARE_BRAND.replace('{px}',size).replace('700','800');
    const w=shareNum(L,c,v[1],x,y+size+6,cw-(v[2]?24:0));
    if(v[2]){c.fillStyle=col.fg3;c.font=shareFont(size>30?15:11,600);shareText(L,c,v[2],x+w+5,y+size+6,cw-w-5)}
  };
  one(st[0],L.left,y,W,big);
  y+=big+6+(fmt==='square'?24:32);
  const rest=st.slice(1), cw=(W-gap*(rest.length-1))/rest.length;
  rest.forEach(function(v,i){one(v,L.left+i*(cw+gap),y,cw,px)});
  return y+px+6;
}
function shareLine(c,col,pts,x,y,w,h){
  if(pts.length<2)return;
  let lo=Infinity,hi=-Infinity;pts.forEach(p=>{lo=Math.min(lo,p.w);hi=Math.max(hi,p.w)});
  if(hi-lo<1){lo-=1;hi+=1}
  const at=(p,i)=>[x+i*w/(pts.length-1),y+h-4-(p.w-lo)/(hi-lo)*(h-12)];
  c.beginPath();pts.forEach((p,i)=>{const q=at(p,i);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});
  c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();
  c.globalAlpha=.12;c.fillStyle=col.acc;c.fill();c.globalAlpha=1;
  c.beginPath();pts.forEach((p,i)=>{const q=at(p,i);i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])});
  c.strokeStyle=col.acc;c.lineWidth=2.4;c.lineJoin='round';c.stroke();
  const e=at(pts[pts.length-1],pts.length-1);
  c.beginPath();c.arc(e[0]-3,e[1],4.5,0,7);c.fillStyle=col.fg;c.fill();
}
function shareCardBest(L,c,col,spec,W,H){
  const d=spec.data, h=d.hero, fmt=spec.fmt;
  shareHead(L,c,col,d,L.top,false);
  let y=L.bottom;
  shareFoot(L,c,col,d,y);y-=24;
  if(fmt!=='square'&&h.est){c.fillStyle=col.fg2;c.font=shareFont(13,500);
    shareText(L,c,t('share.est',{kg:h.est}),L.left,y,L.right-L.left);y-=22}
  const lh=fmt==='story'?150:fmt==='post'?92:56;
  shareLine(c,col,h.line||[],L.left,y-lh,L.right-L.left,lh);
  y-=lh+18;
  c.fillStyle=col.ok;c.font=shareFont(15,700);
  shareText(L,c,t('share.gain',{kg:fmtNum(h.gain),date:fmtD(h.was.date)}),L.left,y,L.right-L.left);
  y-=16;
  c.fillStyle=col.fg;c.font=SHARE_BRAND.replace('{px}',fmt==='square'?40:54).replace('700','800');
  shareNum(L,c,shareSetText(h.w,h.reps),L.left,y,L.right-L.left);
  y-=(fmt==='square'?44:58);
  c.fillStyle=col.fg3;c.font=shareFont(12,600);
  shareText(L,c,(exNameIn(exById(h.exId))||'').toUpperCase(),L.left,y,L.right-L.left);
  y-=38;
  sharePill(L,c,col,t('lift.newBest'),L.left,y);
  if(y<L.top+14)L.over.push('best-top');
}
/* The noun for a count, as the language says it after that number: the key
   holds the whole phrase ("{n} grizzly bears"), the card draws the number
   large on its own line, so the noun line is the phrase after the number. */
function shareThingName(id,n){
  const s=t(SHARE_THING_KEY[id],{n:n}), k=fmtNum(n);
  return s.indexOf(k)===0?s.slice(k.length).trim():s;
}
function shareCardFact(L,c,col,spec,W,H){
  const d=spec.data, f=spec.fact, p=f.day, fmt=spec.fmt;
  shareHead(L,c,col,d,L.top,false);
  let y=L.top+(fmt==='square'?30:44);
  c.fillStyle=col.acc;c.font=shareFont(12,700);
  shareText(L,c,t(SHARE_LEAD_KEY[f.lead]).toUpperCase(),L.left,y,L.right-L.left);
  y+=20;
  c.fillStyle=col.fg2;c.font=shareFont(14,500);
  shareText(L,c,t('share.volSets',{kg:shareKgText(d.vol),n:d.sets}),L.left,y,L.right-L.left);
  /* From the bottom: foot, the extra lines (story), the arithmetic, the
     noun, the number — and the drawings fill what is left between. */
  let b=L.bottom;
  shareFoot(L,c,col,d,b);b-=26;
  if(fmt==='story'){
    const rows=[];
    if(d.perMin)rows.push([fmtNum(d.perMin),t('share.perMin'),t('share.perMinSub',{kg:shareKgText(d.vol),min:d.min})]);
    if(f.year)rows.push(['≈ '+fmtNum(f.year.shown),shareThingName(f.year.id,f.year.shown),t('share.year')+' · '+shareKgText(f.yearKg)+' '+t('share.kg')]);
    rows.reverse().forEach(function(r){
      const h=50;b-=h;
      c.fillStyle=col.tile;shareRound(c,L.left,b,L.right-L.left,h-8,14);c.fill();
      c.fillStyle=col.fg;c.font=SHARE_BRAND.replace('{px}',16).replace('700','800');
      const nw=Math.max(56,shareNum(L,c,r[0],L.left+14,b+27,96)+12);
      c.font=shareFont(13,600);shareText(L,c,r[1],L.left+14+nw,b+20,L.right-L.left-28-nw);
      c.fillStyle=col.fg3;c.font=shareFont(10.5,500);shareText(L,c,r[2],L.left+14+nw,b+34,L.right-L.left-28-nw);
    });
    b-=8;
  }
  c.fillStyle=col.fg3;c.font=shareFont(10.5,500);
  const calc=t('share.calc',{total:shareKgText(p.total),kg:shareKgText(p.kg),what:t(SHARE_WHAT_KEY[p.id])});
  const lines=shareWrap(c,calc,L.right-L.left,2);
  for(let i=lines.length-1;i>=0;i--){shareText(L,c,lines[i],L.left,b,L.right-L.left);b-=15}
  b-=6;
  c.fillStyle=col.fg;c.font=shareFont(fmt==='square'?17:21,700);
  shareText(L,c,shareThingName(p.id,p.shown),L.left,b,L.right-L.left);
  b-=(fmt==='square'?26:32);
  c.font=SHARE_BRAND.replace('{px}',fmt==='square'?44:64).replace('700','800');
  shareNum(L,c,(p.exact?'':'≈ ')+fmtNum(p.shown),L.left,b,L.right-L.left);
  b-=(fmt==='square'?50:70);
  /* The drawings: as many as the count, in rows, between the volume line and the number. */
  const box={x:L.left,y:y+16,w:L.right-L.left,h:b-(y+16)};
  if(box.h<24)L.over.push('art-no-room');
  else if(spec.art)sharePaintArt(c,spec.art,p.shown,box);
  else L.over.push('art-missing');
}
/* Fine print may take two lines; past that it is cut. */
function shareWrap(c,s,max,n){
  const words=String(s).split(' '), out=[];let cur='';
  words.forEach(function(w){const nx=cur?cur+' '+w:w;
    if(c.measureText(nx).width<=max||!cur)cur=nx;else{out.push(cur);cur=w}});
  if(cur)out.push(cur);
  if(out.length>n){const keep=out.slice(0,n);keep[n-1]=shareClip(c,out.slice(n-1).join(' '),max);return keep}
  return out;
}
function shareWorkoutCanvas(spec){
  const fmt=SHARE_FMT[spec.fmt]?spec.fmt:'story', W=SHARE_FMT[fmt][0], H=SHARE_FMT[fmt][1];
  spec.fmt=fmt;
  const col=shareColors();
  col.acc=shareToken('--acc-train',col.hi);
  const dark=shareDark();
  const cv=document.createElement('canvas');
  cv.width=W*SHARE_SCALE;cv.height=H*SHARE_SCALE;
  const c=cv.getContext('2d');
  c.scale(SHARE_SCALE,SHARE_SCALE);
  c.textBaseline='alphabetic';
  c.fillStyle=col.bg;c.fillRect(0,0,W,H);
  const pad=fmt==='square'?22:26;
  const L={left:pad,right:W-pad,top:fmt==='story'?46:pad+14,bottom:H-(fmt==='story'?30:20),over:[],cut:[]};
  if(spec.kind==='best'&&spec.data.hero)shareCardBest(L,c,col,spec,W,H);
  else if(spec.kind==='fact'&&spec.fact)shareCardFact(L,c,col,spec,W,H);
  else shareCardPhoto(L,c,col,spec,W,H,dark);
  cv.shareOverflow=L.over;cv.shareCut=L.cut;
  cv.shareW=W;cv.shareH=H;
  return cv;
}
/* The theme the app is drawn in now: the token, not the system setting. */
function shareDark(){
  const bg=shareToken('--bg','#08080A').replace('#','');
  if(bg.length<6)return true;
  const r=parseInt(bg.slice(0,2),16),g=parseInt(bg.slice(2,4),16),b=parseInt(bg.slice(4,6),16);
  return(r*299+g*587+b*114)/1000<128;
}

/* ---------- the row on the finish screen and its sheet ---------- */
/* The workout as it will be saved: the ticked sets, the date it will carry. */
function shareDraftSess(){
  const d=ST.draft; if(!d)return null;
  const s=draftDone(), f=d.fin||{};
  if(f.date&&/^\d{4}-\d\d-\d\d$/.test(f.date))s.date=f.date;
  if(!s.date)s.date=today();
  return s;
}
function shareFinRow(){
  return'<div class="sharefin">'+uiList([uiRow({label:t('share.row'),sub:t('share.rowSub'),
    pic:icon('share',20,1.8),onclick:'shareFinSheet()',attr:'id="sharefinrow"'})])+'</div>';
}
/* What the sheet would paint now, with the choices it was left on. */
function shareFinSpec(){
  const d=ST.draft, sess=shareDraftSess(); if(!d||!sess)return null;
  const data=shareWorkout(sess,sessionMinutes(d,Date.now()));
  const fact=shareFact(sess);
  const can={photo:true,best:!!data.hero,fact:!!fact};
  let kind=viewOf('share.kind','photo'); if(!can[kind])kind='photo';
  const fmt=SHARE_FMT[viewOf('share.fmt','story')]?viewOf('share.fmt','story'):'story';
  const pid=(d.fin&&d.fin.photo)||null, usePhoto=!!pid&&viewOf('share.photo','on')!=='off';
  return{kind,fmt,data,fact,can,pid,usePhoto,title:data.title||t('share.workout')};
}
async function shareFinImg(spec){
  if(spec.kind!=='photo'||!spec.usePhoto||!spec.pid)return null;
  try{
    const b=await photoGet(spec.pid); if(!b)return null;
    if(typeof createImageBitmap==='function')return await createImageBitmap(b);
  }catch(e){}
  return null;
}
/* The sheet opens at once, the picture's place already at the shape it will
   arrive in, and the picture goes in when it is drawn. A chip tapped again
   before then draws anew; only the newest drawing is put in. */
let SHARE_FIN_N=0;
async function shareFinSheet(){
  const spec=shareFinSpec(); if(!spec)return;
  const n=++SHARE_FIN_N;
  SHARE_SPEC=spec;
  const kinds=SHARE_KINDS.filter(k=>spec.can[k]).map(k=>[k,t(SHARE_KIND_KEY[k])]);
  const fmts=Object.keys(SHARE_FMT).map(k=>[k,t(SHARE_FMT_KEY[k])]);
  let ph='';
  if(spec.kind==='photo'){
    ph='<div class="k-sec">'+esc(t('share.photo'))+'</div><div class="sharephotos">'+
      (spec.pid?'<button type="button" class="sharepic" aria-pressed="'+spec.usePhoto+'" aria-label="'+uiAttr(t('share.photoOn'))+'" onclick="shareFinPhotoUse(\'on\')"><img data-photo="'+uiAttr(spec.pid)+'" alt=""></button>':'')+
      '<button type="button" class="sharepic add" onclick="shareFinPick()">'+icon('camera',20,1.7)+'<span>'+esc(t('share.photoAdd'))+'</span></button>'+
      (spec.pid?'<button type="button" class="sharepic none" aria-pressed="'+(!spec.usePhoto)+'" onclick="shareFinPhotoUse(\'off\')"><span>'+esc(t('share.photoNone'))+'</span></button>':'')+
      '</div>';
  }
  sheet('<h3>'+esc(t('share.title'))+'</h3>'+
    '<div class="sharefinbox '+spec.fmt+'" id="sharefinbox">'+uiWait(t('share.drawing'))+'</div>'+
    '<div class="k-sec">'+esc(t('share.card'))+'</div>'+uiChips(kinds,spec.kind,'shareFinKind')+
    '<div class="k-sec">'+esc(t('share.format'))+'</div>'+uiChips(fmts,spec.fmt,'shareFinFmt')+
    ph+
    '<p class="k-sub sharenote">'+esc(t('share.noteWorkout'))+'</p>'+
    '<div class="row sharebar">'+uiBtn(t(navigator.share&&typeof File==='function'?'share.send':'share.save'),'shareGo()','primary grow')+'</div>');
  if(typeof hydratePhotos==='function')hydratePhotos();
  /* The fun fact's picture is decoded before the card is drawn; if it cannot
     be read (it is in the app, so only a broken file), the photo card is drawn. */
  if(spec.kind==='fact'){spec.art=await shareArtLoad(spec.fact.day.id);if(!spec.art)spec.kind='photo'}
  spec.img=await shareFinImg(spec);
  const blob=await shareBlob(spec);
  if(n!==SHARE_FIN_N)return;
  const box=document.getElementById('sharefinbox'); if(!box)return;
  shareFree();
  SHARE_URL=URL.createObjectURL(blob);
  box.innerHTML='<img class="shareimg sharefinimg '+spec.fmt+'" src="'+SHARE_URL+'" alt="'+uiAttr(t('share.alt'))+'">';
}
function shareFinKind(k){viewSet('share.kind',k);shareFinSheet()}
function shareFinFmt(k){viewSet('share.fmt',k);shareFinSheet()}
function shareFinPhotoUse(v){viewSet('share.photo',v);shareFinSheet()}
/* A photo added from the sheet is the workout's photo, the same one the
   finish screen shows (finSet), kept on this phone like that one. */
/* The photo picker is opened from the tap itself (iOS allows it only there),
   so the popup holds no field of its own. */
function shareFinPick(){
  const inp=document.createElement('input');
  inp.type='file';inp.accept='image/*';inp.hidden=true;
  inp.onchange=function(){shareFinPhoto(inp);inp.remove()};
  document.body.appendChild(inp);inp.click();
}
function shareFinPhoto(inp){
  const file=inp.files&&inp.files[0], d=ST.draft; if(!file||!d)return;
  const id='w_'+d.id;
  photoShrink(file).then(b=>photoPut(id,b)).then(function(){
    if(ST.draft!==d)return;
    finSet('photo',id);viewSet('share.photo','on');renderBg();shareFinSheet();
  }).catch(function(){toast(t('share.photoFail'),{kind:'bad'})});
}
