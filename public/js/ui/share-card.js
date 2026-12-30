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
  if(spec.kind==='compete')return shareCompeteCanvas(spec);   /* the week card, at the end */
  if(spec.kind==='month')return shareMonthCanvas(spec);       /* the month's recap, at the end */
  if(spec.kind==='year')return shareYearCanvas(spec);         /* the year's poster, at the end */
  if(spec.kind==='sports')return shareSportsCanvas(spec);     /* the sports of a period (ui/share-sports.js) */
  if(spec.kind==='sportsfar')return shareFarCanvas(spec);     /* how far its kilometres reach (ui/share-sports.js) */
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
  if(spec&&spec.ready)await spec.ready;
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready}catch(e){}
  if(spec&&(spec.kind==='compete'||spec.kind==='month'||spec.kind==='year'))await shareCpIcon();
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
    /* A card that carries words of its own (the week card: the result and the link) sends them with the picture. */
    const o={files:[file],title:spec.title||'OVERHUMAN'};if(spec.text)o.text=spec.text;
    try{await navigator.share(o);return'shared'}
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
/* The fun fact first (Ivan, 27 Dec: «Якщо ділитися тренуванням, то завжди повинен бути цікавий факт… Ми тому
   підготовували оці всі, слони і всі картинки»), and the photo card only once there is a photo to put on it. */
const SHARE_KINDS=['fact','best','photo'];
/* Every key the card reads is written out whole, so a search for it finds
   its use: an id names its key through these tables, never by gluing. */
const SHARE_KIND_KEY={photo:'share.kind.photo',best:'share.kind.best',fact:'share.kind.fact'};
const SHARE_FMT_KEY={story:'share.fmt.story',post:'share.fmt.post',square:'share.fmt.square'};
const SHARE_LEAD_KEY=['share.lead0','share.lead1','share.lead2'];
const SHARE_THING_KEY={
  barbell:'share.thing.barbell',plate:'share.thing.plate',labrador:'share.thing.labrador',
  gorilla:'share.thing.gorilla',grizzly:'share.thing.grizzly',lion:'share.thing.lion',
  moose:'share.thing.moose',piano:'share.thing.piano',camel:'share.thing.camel',
  polarbear:'share.thing.polarbear',cow:'share.thing.cow',helicopter:'share.thing.helicopter',
  cessna:'share.thing.cessna',curiosity:'share.thing.curiosity',libertybell:'share.thing.libertybell',
  horse:'share.thing.horse',giraffe:'share.thing.giraffe',hippo:'share.thing.hippo',
  car:'share.thing.car',shark:'share.thing.shark',rhino:'share.thing.rhino',
  elephant:'share.thing.elephant',trex:'share.thing.trex',orca:'share.thing.orca',
  hubble:'share.thing.hubble',bus:'share.thing.bus',humpback:'share.thing.humpback',
  komodo:'share.thing.komodo',vasa:'share.thing.vasa',b737:'share.thing.b737',locomotive:'share.thing.locomotive',bluewhale:'share.thing.bluewhale',
  b747:'share.thing.b747',liberty:'share.thing.liberty',a380:'share.thing.a380',
  iss:'share.thing.iss',mriya:'share.thing.mriya',shuttle:'share.thing.shuttle',
  saturnv:'share.thing.saturnv',eiffel:'share.thing.eiffel',pisa:'share.thing.pisa',
  titanic:'share.thing.titanic',carrier:'share.thing.carrier',
  fridge:'share.thing.fridge',washer:'share.thing.washer',caravan:'share.thing.caravan',van:'share.thing.van',yacht:'share.thing.yacht',
  anchor:'share.thing.anchor',tractor:'share.thing.tractor',foodtruck:'share.thing.foodtruck',groomer:'share.thing.groomer',roller:'share.thing.roller',tram:'share.thing.tram',firetruck:'share.thing.firetruck',stonehenge:'share.thing.stonehenge',excavator:'share.thing.excavator',lorry:'share.thing.lorry',londoneye:'share.thing.londoneye'
};
const SHARE_WHAT_KEY={
  barbell:'share.what.barbell',plate:'share.what.plate',labrador:'share.what.labrador',
  gorilla:'share.what.gorilla',grizzly:'share.what.grizzly',lion:'share.what.lion',
  moose:'share.what.moose',piano:'share.what.piano',camel:'share.what.camel',
  polarbear:'share.what.polarbear',cow:'share.what.cow',helicopter:'share.what.helicopter',
  cessna:'share.what.cessna',curiosity:'share.what.curiosity',libertybell:'share.what.libertybell',
  horse:'share.what.horse',giraffe:'share.what.giraffe',hippo:'share.what.hippo',
  car:'share.what.car',shark:'share.what.shark',rhino:'share.what.rhino',
  elephant:'share.what.elephant',trex:'share.what.trex',orca:'share.what.orca',
  hubble:'share.what.hubble',bus:'share.what.bus',humpback:'share.what.humpback',
  komodo:'share.what.komodo',vasa:'share.what.vasa',b737:'share.what.b737',locomotive:'share.what.locomotive',bluewhale:'share.what.bluewhale',
  b747:'share.what.b747',liberty:'share.what.liberty',a380:'share.what.a380',
  iss:'share.what.iss',mriya:'share.what.mriya',shuttle:'share.what.shuttle',
  saturnv:'share.what.saturnv',eiffel:'share.what.eiffel',pisa:'share.what.pisa',
  titanic:'share.what.titanic',carrier:'share.what.carrier',
  fridge:'share.what.fridge',washer:'share.what.washer',caravan:'share.what.caravan',van:'share.what.van',yacht:'share.what.yacht',
  anchor:'share.what.anchor',tractor:'share.what.tractor',foodtruck:'share.what.foodtruck',groomer:'share.what.groomer',roller:'share.what.roller',tram:'share.what.tram',firetruck:'share.what.firetruck',stonehenge:'share.what.stonehenge',excavator:'share.what.excavator',lorry:'share.what.lorry',londoneye:'share.what.londoneye'
};

/* The true fact under the noun, by the picture drawn (Ivan, 28 Dec): every key written out whole. */
const SHARE_FACT_KEY={
  stonehenge:'share.fact.stonehenge',excavator:'share.fact.excavator',lorry:'share.fact.lorry',
  barbell:'share.fact.barbell',plate:'share.fact.plate',labrador:'share.fact.labrador',gorilla:'share.fact.gorilla',grizzly:'share.fact.grizzly',
  lion:'share.fact.lion',moose:'share.fact.moose',piano:'share.fact.piano',camel:'share.fact.camel',polarbear:'share.fact.polarbear',
  cow:'share.fact.cow',helicopter:'share.fact.helicopter',cessna:'share.fact.cessna',curiosity:'share.fact.curiosity',libertybell:'share.fact.libertybell',
  horse:'share.fact.horse',giraffe:'share.fact.giraffe',hippo:'share.fact.hippo',car:'share.fact.car',shark:'share.fact.shark',
  rhino:'share.fact.rhino',elephant:'share.fact.elephant',trex:'share.fact.trex',orca:'share.fact.orca',hubble:'share.fact.hubble',
  bus:'share.fact.bus',humpback:'share.fact.humpback',komodo:'share.fact.komodo',vasa:'share.fact.vasa',b737:'share.fact.b737',locomotive:'share.fact.locomotive',bluewhale:'share.fact.bluewhale',
  liberty:'share.fact.liberty',a380:'share.fact.a380',iss:'share.fact.iss',shuttle:'share.fact.shuttle',eiffel:'share.fact.eiffel',
  pisa:'share.fact.pisa',titanic:'share.fact.titanic',carrier:'share.fact.carrier',raccoonfridge:'share.fact.raccoonfridge',kangaroo:'share.fact.kangaroo',
  grizzlylog:'share.fact.grizzlylog',grizzlybag:'share.fact.grizzlybag',liondips:'share.fact.liondips',lionpadel:'share.fact.lionpadel',catpiano:'share.fact.catpiano',
  igloo:'share.fact.igloo',cowmoon:'share.fact.cowmoon',gorillaheli:'share.fact.gorillaheli',raccoonheli:'share.fact.raccoonheli',geese:'share.fact.geese',
  raccoonrover:'share.fact.raccoonrover',ram:'share.fact.ram',trojan:'share.fact.trojan',giraffecrane:'share.fact.giraffecrane',snail:'share.fact.snail',
  rhinocar:'share.fact.rhinocar',panda:'share.fact.panda',hippopool:'share.fact.hippopool',frog:'share.fact.frog',walrus:'share.fact.walrus',
  crab:'share.fact.crab',mole:'share.fact.mole',gulls:'share.fact.gulls',elephantpress:'share.fact.elephantpress',penguins:'share.fact.penguins',
  trexplank:'share.fact.trexplank',trextennis:'share.fact.trextennis',squirrel:'share.fact.squirrel',octopus:'share.fact.octopus',flamingo:'share.fact.flamingo',
  ostrich:'share.fact.ostrich',snake:'share.fact.snake',croc:'share.fact.croc',huskies:'share.fact.huskies',sloth:'share.fact.sloth',
  hamster:'share.fact.hamster',mice:'share.fact.mice',whales:'share.fact.whales'
};

function shareText(L,c,s,x,y,max,align){
  const s0=String(s==null?'':s);s=shareClip(c,s0,max);
  if(s!==s0)L.cut.push(s);
  const w=c.measureText(s).width, x0=align==='right'?x-w:align==='center'?x-w/2:x;
  c.textAlign='left';
  c.fillText(s,x0,y);
  if(y>L.bottom+0.5||x0<L.left-0.5||x0+w>L.right+0.5)L.over.push(s);
  /* the week card notes the ink of every text it draws (its test holds the frame and the gaps) */
  if(L.boxes){const m=c.measureText(s);L.boxes.push({b:L.blk||'?',s:s,x0:x0-m.actualBoundingBoxLeft,y0:y-m.actualBoundingBoxAscent,x1:x0+m.actualBoundingBoxRight,y1:y+m.actualBoundingBoxDescent})}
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
/* Ivan, 22 Dec, of the layouts: the number on top and one whole object under it, as large as the room allows. */
const SHARE_FACT_PX={story:[80,72,64,56,50],post:[80,72,64,56,50],square:[56,50,44]};
/* the smallest the object may stand beside its fact, page points (the size the card test holds) */
const SHARE_FACT_ART_MIN=120;
function shareCardFact(L,c,col,spec,W,H){
  const d=spec.data, f=spec.fact, p=f.day, fmt=spec.fmt, sq=fmt==='square', max=L.right-L.left;
  const big=px=>{c.font=SHARE_BRAND.replace('{px}',px).replace('700','800')};
  const words=[], word=(y0,y1,s)=>words.push({y0:y0,y1:y1,r:L.left+c.measureText(s).width});
  shareHead(L,c,col,d,L.top,false);
  let y=L.top+(sq?30:42);
  const lead=t(SHARE_LEAD_KEY[f.lead]).toUpperCase(), done=t('share.volSets',{kg:shareKgText(d.vol),n:d.sets});
  c.fillStyle=col.acc;c.font=shareFont(12,700);
  shareText(L,c,lead,L.left,y,max);word(y-12,y+2,lead);
  y+=20;
  c.fillStyle=col.fg2;c.font=shareFont(14,500);
  shareText(L,c,done,L.left,y,max);word(y-12,y+5,done);
  /* From the bottom: foot, the extra lines (story), the arithmetic; the object stands on them. */
  let b=L.bottom;
  shareFoot(L,c,col,d,b);b-=26;
  if(fmt==='story'){
    const rows=[];
    if(d.perMin)rows.push([fmtNum(d.perMin),t('share.perMin'),t('share.perMinSub',{kg:shareKgText(d.vol),min:d.min})]);
    if(f.year)rows.push([(f.year.exact?'':'≈ ')+fmtNum(f.year.shown),shareThingName(f.year.id,f.year.shown),t('share.year')+' · '+shareKgText(f.yearKg)+' '+t('share.kg'),spec.artYear]);
    rows.reverse().forEach(function(r){
      const h=50;b-=h;
      c.fillStyle=col.tile;shareRound(c,L.left,b,max,h-8,14);c.fill();
      c.fillStyle=col.fg;big(16);
      const nw=Math.max(56,shareNum(L,c,r[0],L.left+14,b+27,96)+12), room=max-28-nw;
      c.font=shareFont(13,600);shareText(L,c,r[1],L.left+14+nw,b+20,room);const w1=c.measureText(r[1]).width;
      c.fillStyle=col.fg3;c.font=shareFont(10.5,500);shareText(L,c,r[2],L.left+14+nw,b+34,room);
      if(r[3])shareRowArt(c,r[3],room-Math.max(w1,c.measureText(r[2]).width),L.right-8,b+(h-8)/2);
    });
    b-=8;
  }
  c.fillStyle=col.fg3;c.font=shareFont(10.5,500);
  const calc=t('share.calc',{total:shareKgText(p.total),kg:shareKgText(p.kg),what:t(SHARE_WHAT_KEY[p.id])});
  const lines=shareWrap(c,calc,max,2);
  for(let i=lines.length-1;i>=0;i--){shareText(L,c,lines[i],L.left,b,max);b-=15}
  const num=(p.exact?'':'≈ ')+fmtNum(p.shown), name=shareThingName(p.id,p.shown), floor=b-6;
  /* a long name is set smaller rather than cut */
  let nf=sq?17:21;c.font=shareFont(nf,700);
  while(nf>13&&c.measureText(name).width>max)c.font=shareFont(--nf,700);
  const nameW=c.measureText(name).width, img=spec.art, fk=SHARE_FACT_KEY[p.scene||p.id], zest=p.line!=null?p.line:fk?t(fk):'';
  c.font=shareFont(sq?13:14.5,500);
  const zh=18, lay=zl=>{const zw=Math.max(0,...zl.map(x=>c.measureText(x).width));let best=null;
  /* The number steps down only where that lets the object grow by more than the number loses. */
  SHARE_FACT_PX[fmt].forEach(function(px){
    big(px);const nw=c.measureText(num).width, ny=y+px*1.02, qy=ny+(sq?25:32);
    if(nw>max)return;
    const ly=qy+(sq?18:22);
    const at=img&&shareArtFit((img.naturalWidth||img.width)/(img.naturalHeight||img.height),shareArtLeft(img),
      {x:L.left,y:L.top+16,w:max,h:floor-L.top-16},words.concat([{y0:ny-px*.78,y1:ny+px*.2,r:L.left+nw},{y0:qy-18,y1:qy+7,r:L.left+nameW}],
        zl.map((x,i)=>({y0:ly+i*zh-13,y1:ly+i*zh+4,r:L.left+zw}))));
    const score=at?at.h*Math.pow(px/80,.38):0;
    if(!best||score>best.score)best={score:score,px:px,ny:ny,qy:qy,ly:ly,at:at,zl:zl};
  });return best};
  /* The fact stays only where the object keeps its size beside it; on a small square it gives way. */
  let best=lay(zest?shareWrap(c,zest,max,2):[]);
  if(best&&best.zl.length&&(!best.at||Math.max(best.at.w,best.at.h)<SHARE_FACT_ART_MIN))best=lay([]);
  if(!best)best={px:SHARE_FACT_PX[fmt].slice(-1)[0],ny:y+50,qy:y+82,at:null,zl:[]};
  c.fillStyle=col.fg;big(best.px);shareNum(L,c,num,L.left,best.ny,max);
  c.font=shareFont(nf,700);shareText(L,c,name,L.left,best.qy,max);
  if(best.zl.length&&best.ly){c.fillStyle=col.fg2;c.font=shareFont(sq?13:14.5,500);best.zl.forEach((x,i)=>shareText(L,c,x,L.left,best.ly+i*zh,max))}
  if(!img)L.over.push('art-missing');
  else if(!best.at)L.over.push('art-no-room');
  else sharePaintArt(c,img,best.at);
  L.art=best.at;
}
/* The year's own object, small at the end of its row, in the room its words leave. */
function shareRowArt(c,img,room,right,mid){
  const iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height, k=Math.min((room-10)/iw,42/ih);
  if(iw*k<18)return;
  c.imageSmoothingQuality='high';
  c.drawImage(img,right-iw*k,mid-ih*k/2,iw*k,ih*k);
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
  cv.shareOverflow=L.over;cv.shareCut=L.cut;cv.shareArtAt=L.art||null;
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
  const pid=(d.fin&&d.fin.photo)||null, usePhoto=!!pid&&viewOf('share.photo','on')!=='off';
  /* Without a fact (no picture of an object in the app) the photo card is the one left, with the numbers. */
  const can={photo:!!pid||!fact,best:!!data.hero,fact:!!fact};
  let kind=viewOf('share.kind','fact'); if(!can[kind])kind=can.fact?'fact':'photo';
  const fmt=SHARE_FMT[viewOf('share.fmt','story')]?viewOf('share.fmt','story'):'story';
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
/* Everything the card is drawn from, decoded: the fun fact's objects and the workout's photo. The sheet and the Share
   button both wait for this one load, so a card tapped away early is not sent without its picture. If the object
   cannot be read (it is in the app, so only a broken file), the photo card is drawn. */
async function shareFinLoad(spec){
  if(spec.kind==='fact'){
    const yr=spec.fact.year, got=await Promise.all([shareArtLoad(spec.fact.day.scene||spec.fact.day.id),yr&&spec.fmt==='story'?shareArtLoad(yr.scene||yr.id):null]);
    spec.art=got[0];spec.artYear=got[1];if(!spec.art)spec.kind='photo';
  }
  spec.img=await shareFinImg(spec);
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
  /* With no photo yet, every card offers to add one: the Photo card appears once it is there. */
  if(spec.kind!=='photo'&&!spec.pid)ph='<div class="k-sec">'+esc(t('share.photo'))+'</div><div class="sharephotos">'+
    '<button type="button" class="sharepic add" onclick="shareFinPick()">'+icon('camera',20,1.7)+'<span>'+esc(t('share.photoAdd'))+'</span></button></div>';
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
  await (spec.ready=shareFinLoad(spec));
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
  /* 'image/' and '*' apart: test/strings.test.js strips block comments from their opening pair, and that pair inside a
     string would hide the rest of this file from its scan */
  inp.type='file';inp.accept='image/'+'*';inp.hidden=true;
  inp.onchange=function(){shareFinPhoto(inp);inp.remove()};
  document.body.appendChild(inp);inp.click();
}
function shareFinPhoto(inp){
  const file=inp.files&&inp.files[0], d=ST.draft; if(!file||!d)return;
  const id='w_'+d.id;
  photoShrink(file).then(b=>photoPut(id,b)).then(function(){
    if(ST.draft!==d)return;
    finSet('photo',id);viewSet('share.photo','on');viewSet('share.kind','photo');renderBg();shareFinSheet();
  }).catch(function(){toast(t('share.photoFail'),{kind:'bad'})});
}

/* ============================================================
   THE WEEK CARD (Competition → Share). Ivan, 21 Dec: «Дуже погано і не
   професійно з share» — the button sent a bare line of text. Then «Я б дав би
   людині можливість редагувати, поділитися»: keep variant B, refine the others,
   «B можна теж трошки покращити», and on the editor pictures: «Пробуй.»

   Three styles, each its own look whatever the app's theme (the person picks
   the look, so it is not the running theme):
     B  Number  — light: the week's percent large, a bar, the rank pill, the numbers
     A  Ring    — dark: the ring as the object, the brand signed at the foot
     C  Poster  — dark blue: the rank set huge, the week under it
   in the three shapes of SHARE_FMT. Only the sharer's own week is on it: the
   rank is a number, never a friend's name or picture.

     spec  {kind:'compete', style, fmt, show:{rank,sets,ses,usual,recs,dates},
            d:{pct, place, usual:'plan'|'usual', from, to, sets:[a,b], ses:[a,b], vs, recs}}
   Every text goes through shareText / shareNum, so the test reads the same
   note of anything placed past the margins (cv.shareOverflow).
   ============================================================ */
const SHARE_CP_STYLES=['B','A','C'];
const SHARE_CP_STYLE_KEY={B:'compete.sh.st.B',A:'compete.sh.st.A',C:'compete.sh.st.C'};
const SHARE_CP_ITEMS=['rank','sets','ses','usual','recs','dates'];
const SHARE_CP_LINK='overhuman.app';
/* The palette of each style. The blue is the app's own --hi, dark and light. */
const SHARE_CP_INK={
  B:{bg:'#F6F6F8',fg:'#0E0E11',fg2:'#3A3A42',fg3:'#5F5F68',line:'rgba(0,0,0,.08)',tile:'#FFFFFF',hi:'#1F62D6',hi2:'#4C8DFF',track:'rgba(0,0,0,.07)'},
  A:{bg:'#060608',fg:'#FFFFFF',fg2:'#A4A4AD',fg3:'#8A8A94',line:'rgba(255,255,255,.10)',hi:'#5C9DFF',hi2:'#8DC2FF',hi0:'#2F6BFF',soft:'#CFE2FF'},
  C:{bg:'#050507',fg:'#FFFFFF',fg2:'rgba(255,255,255,.74)',fg3:'rgba(255,255,255,.66)',line:'rgba(255,255,255,.16)',soft:'#BFD8FF',top:'#1B3FA8',mid:'#0B1640'}
};
/* Letter spacing where the canvas has it; a canvas without it draws the caps untracked. */
function shareTrack(c,px){try{c.letterSpacing=px+'px'}catch(e){}}
function shareUB(px,w){return SHARE_BRAND.replace('{px}',px).replace('700',w||'800')}
/* The OH icon, decoded once. */
let SHARE_CP_ICON=null;
function shareCpIcon(){
  if(SHARE_CP_ICON)return Promise.resolve(SHARE_CP_ICON);
  return new Promise(function(res){
    const i=new Image();i.onload=function(){SHARE_CP_ICON=i;res(i)};i.onerror=function(){res(null)};i.src='icon-180.png';
  });
}
/* A fine grain over the colour, so a gradient does not band on a phone. Seeded: the same card every time. */
function shareGrain(c,W,H,a){
  const n=document.createElement('canvas');n.width=n.height=128;
  const g=n.getContext('2d'),im=g.createImageData(128,128);let s=7;
  for(let i=0;i<im.data.length;i+=4){s=(s*16807)%2147483647;const v=s%255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}
  g.putImageData(im,0,0);
  c.save();c.globalAlpha=a;c.globalCompositeOperation='overlay';c.fillStyle=c.createPattern(n,'repeat');c.fillRect(0,0,W,H);c.restore();
}
/* The week's dates, short: «14–20 груд.», «28 Dec – 3 Jan». */
function shareCpDates(a,b){
  const da=new Date(a+'T00:00:00'), db=new Date(b+'T00:00:00');
  const dm=d=>d.toLocaleDateString(LOC(),{day:'numeric',month:'short'});
  if(da.getMonth()===db.getMonth())return da.getDate()+'–'+dm(db);
  return dm(da)+' – '+dm(db);
}
/* What the card holds, in words: the numbers of the items that are shown. */
function shareCpBits(spec){
  const d=spec.d, sh=spec.show||{};
  const on=k=>sh[k]!==false;
  const items=[];
  if(on('sets'))items.push([t('compete.sh.i.sets'),fmtNum(d.sets[0])+'/'+fmtNum(d.sets[1])]);
  if(on('ses'))items.push([t('compete.sh.i.ses'),fmtNum(d.ses[0])+'/'+fmtNum(d.ses[1])]);
  if(on('usual')&&d.vs!=null)items.push([t('compete.sh.c.usual'),uiSigned(d.vs)+'%']);
  return{items,place:d.place,rank:on('rank')&&d.place>=1&&d.place<=3,recs:on('recs')&&d.recs>0,dates:on('dates'),
    of:t(d.usual==='usual'?'compete.sh.ofUsual':'compete.sh.ofPlan'),pct:fmtNum(d.pct),
    rankTxt:t('compete.sh.rank',{n:d.place}),when:shareCpDates(d.from,d.to),recTxt:t('compete.sh.recs',{n:d.recs})};
}
function shareCpStar(c,x,y,r,fill){c.fillStyle=fill;shareStar(c,x,y,r)}
function shareCompeteCanvas(spec){
  const fmt=SHARE_FMT[spec.fmt]?spec.fmt:'post', W=SHARE_FMT[fmt][0], H=SHARE_FMT[fmt][1];
  const style=SHARE_CP_STYLES.indexOf(spec.style)>=0?spec.style:'B';
  spec.fmt=fmt;spec.style=style;
  const cv=document.createElement('canvas');
  cv.width=W*SHARE_SCALE;cv.height=H*SHARE_SCALE;
  const c=cv.getContext('2d');c.scale(SHARE_SCALE,SHARE_SCALE);c.textBaseline='alphabetic';
  const M=SHARE_CP_M;
  /* A big digit is placed by its ink, so its pen may start a few points left of the frame (its side
     bearing): the margins here are the pen's; the ink's frame is held by the test through shareBoxes. */
  const L={left:M-12,right:W-M+1,top:M,bottom:H-M+1,over:[],cut:[],boxes:[]};
  const b=shareCpBits(spec), icon=spec.icon||SHARE_CP_ICON;
  if(style==='A')shareCpRing(L,c,W,H,fmt,b,icon);
  else if(style==='C')shareCpPoster(L,c,W,H,fmt,b,icon);
  else shareCpNumber(L,c,W,H,fmt,b,icon);
  shareTrack(c,0);
  cv.shareOverflow=L.over;cv.shareCut=L.cut;cv.shareBoxes=L.boxes;cv.shareW=W;cv.shareH=H;
  return cv;
}
/* ---------- the week card's geometry ----------
   Every card is laid out from measured type, not from guessed offsets: a text is placed by
   the top of its capitals, so a block starts where its letters start. The frame is the same
   on every side — SHARE_CP_M from each edge to the ink — and every block is noted with its
   ink box (L.boxes, by block name in L.blk), so the test can hold the frame, the gaps
   between blocks, the foot at the foot and the head at the head on every card. */
const SHARE_CP_M=28;
function shareCpBox(L,x0,y0,x1,y1){if(L.boxes)L.boxes.push({b:L.blk||'?',x0:x0,y0:y0,x1:x1,y1:y1})}
/* the height of the capitals, and of what hangs under the line, in the font set now */
function shareCpCap(c){return c.measureText('H').actualBoundingBoxAscent}
function shareCpDesc(c,s){return c.measureText(s||'gjpqy').actualBoundingBoxDescent}
/* A text placed by the top of its capitals; returns its advance width and baseline. */
function shareCpT(L,c,s,x,top,max,align){
  const y=top+shareCpCap(c);
  const w=shareText(L,c,s,x,y,max,align);
  return{w:w,y:y};
}
/* A number that may take a smaller size to fit, placed by the top of its capitals at its FULL size. */
function shareCpN(L,c,s,x,top,max,align){
  const y=top+shareCpCap(c);
  const w=shareNum(L,c,s,x,y,max,align);
  return{w:w,y:y};
}
/* The head of B and C: the OH icon and the wordmark on the left, the week's dates on the right,
   all on the icon's middle line. */
function shareCpHead(L,c,W,size,ink,dates,when,dateInk,icon){
  const M=SHARE_CP_M, mid=M+size/2;
  L.blk='head';
  if(icon){c.save();shareRound(c,M,M,size,size,size*0.24);c.clip();c.drawImage(icon,M,M,size,size);c.restore()}
  shareCpBox(L,M,M,M+size,M+size);
  c.fillStyle=ink;c.font=shareUB(size*0.46,'700');
  const ww=shareCpT(L,c,'OVERHUMAN',M+size+8,mid-shareCpCap(c)/2,150).w;
  if(dates){shareTrack(c,1);c.fillStyle=dateInk;c.font=shareFont(10.5,700);
    shareCpT(L,c,when.toUpperCase(),W-M,mid-shareCpCap(c)/2,W-2*M-size-8-ww-16,'right');shareTrack(c,0)}
  return M+size;
}
/* The foot of B and C: the records on the left, the address on the right, the address's ink
   ending exactly the frame's width above the bottom edge. Returns the top of its capitals. */
function shareCpFoot(L,c,W,H,ink,recs,recTxt,recInk,star){
  const M=SHARE_CP_M;
  L.blk='foot';
  c.font=shareFont(11.5,700);
  const base=H-M-shareCpDesc(c,SHARE_CP_LINK), top=base-shareCpCap(c);
  c.fillStyle=ink;shareText(L,c,SHARE_CP_LINK,W-M,base,130,'right');
  const lw=c.measureText(SHARE_CP_LINK).width;
  if(recs){c.font=shareFont(11.5,600);
    shareCpStar(c,M+5,top+shareCpCap(c)/2,5,star);shareCpBox(L,M,top,M+10,top+10);
    c.fillStyle=recInk;shareText(L,c,recTxt,M+15,base,W-2*M-15-lw-16)}
  return top;
}
/* The pill with a star: the rank. Its box is the pill. */
function shareCpPill(L,c,x,y,h,txt,bg,fg,star){
  c.font=shareFont(h>=30?13:12,700);
  const w=Math.min(c.measureText(txt).width,L.right-x-44)+44;
  c.fillStyle=bg;shareRound(c,x,y,w,h,h/2);c.fill();shareCpBox(L,x,y,x+w,y+h);
  shareCpStar(c,x+17,y+h/2,7,star);
  c.fillStyle=fg;shareCpT(L,c,txt,x+30,y+(h-shareCpCap(c))/2,w-40);
}
/* B — Number. Ivan's favourite and the default: the week's percent large, the bar, the rank pill,
   the numbers on a white card, the records and the address at the foot. The blocks keep their
   4:5 order and spacing in every shape; the group sits in the middle of the room between head and foot. */
const SHARE_CP_B={story:{num:104,g:18,pill:30,stat:64,room:28},post:{num:92,g:14,pill:30,stat:64,room:24},square:{num:70,g:9,pill:28,stat:52,room:16}};
function shareCpNumber(L,c,W,H,fmt,b,icon){
  const k=SHARE_CP_INK.B, P=SHARE_CP_B[fmt], M=SHARE_CP_M;
  c.fillStyle=k.bg;c.fillRect(0,0,W,H);
  const g=c.createRadialGradient(W+20,-30,10,W+20,-30,W*1.1);g.addColorStop(0,'rgba(31,98,214,.16)');g.addColorStop(1,'rgba(31,98,214,0)');
  c.fillStyle=g;c.fillRect(0,0,W,H);shareGrain(c,W,H,.05);
  const top=shareCpHead(L,c,W,24,k.fg,b.dates,b.when,k.fg3,icon)+P.room;
  const bot=shareCpFoot(L,c,W,H,k.fg,b.recs,b.recTxt,k.fg2,k.hi)-P.room;
  /* the heights, measured */
  c.font=shareFont(11,800);const hLab=shareCpCap(c);
  c.font=shareUB(P.num);const hNum=shareCpCap(c);
  c.font=shareFont(16,500);const hOf=shareCpCap(c)+shareCpDesc(c,b.of);
  const parts=[['label',hLab,P.g],['pct',hNum,P.g],['of',hOf,P.g+2],['bar',8,P.g+6]];
  if(b.rank)parts.push(['rank',P.pill,P.g+8]);
  if(b.items.length)parts.push(['stats',P.stat,0]);
  parts[parts.length-1][2]=0;
  const total=parts.reduce((a,p)=>a+p[1]+p[2],0);
  let y=top+Math.max(0,(bot-top-total)/2);
  const pct=Math.min(100,Math.max(0,+String(b.pct).replace(/\D/g,'')||0));
  parts.forEach(function(p){
    L.blk=p[0];
    if(p[0]==='label'){shareTrack(c,1.8);c.fillStyle=k.hi;c.font=shareFont(11,800);shareCpT(L,c,t('compete.sh.myWeek').toUpperCase(),M,y,W-2*M);shareTrack(c,0)}
    if(p[0]==='pct'){c.fillStyle=k.fg;c.font=shareUB(P.num);
      /* the ink of the first digit on the frame's line: a big digit carries its own side bearing */
      const lb=c.measureText(b.pct).actualBoundingBoxLeft;
      c.font=shareUB(Math.round(P.num*0.43));const pw=c.measureText('%').width+1;
      c.font=shareUB(P.num);c.fillStyle=k.fg;
      const n=shareCpN(L,c,b.pct,M+lb,y,W-2*M-lb-pw-4);
      c.font=shareUB(Math.round(P.num*0.43));c.fillStyle=k.hi;shareCpT(L,c,'%',M+lb+n.w+4,y,pw+1)}
    if(p[0]==='of'){c.fillStyle=k.fg2;c.font=shareFont(16,500);shareCpT(L,c,b.of,M,y,W-2*M)}
    if(p[0]==='bar'){c.fillStyle=k.track;shareRound(c,M,y,W-2*M,8,4);c.fill();shareCpBox(L,M,y,W-M,y+8);
      const bw=Math.max(8,(W-2*M)*pct/100);
      const bg=c.createLinearGradient(M,0,M+bw,0);bg.addColorStop(0,k.hi);bg.addColorStop(1,k.hi2);
      c.fillStyle=bg;shareRound(c,M,y,bw,8,4);c.fill()}
    if(p[0]==='rank')shareCpPill(L,c,M,y,P.pill,b.rankTxt,k.fg,'#FFFFFF','#7FB0FF');
    if(p[0]==='stats'){const sh=P.stat;
      c.save();c.shadowColor='rgba(16,24,40,.10)';c.shadowBlur=18;c.shadowOffsetY=6;c.fillStyle=k.tile;shareRound(c,M,y,W-2*M,sh,16);c.fill();c.restore();
      shareCpBox(L,M,y,W-M,y+sh);
      const cw=(W-2*M)/b.items.length;
      c.font=shareUB(18);const hn=shareCpCap(c);c.font=shareFont(9,700);const hl=shareCpCap(c);
      const y0=y+(sh-hn-8-hl)/2;
      b.items.forEach(function(it,i){const x=M+i*cw;
        if(i){c.fillStyle=k.line;c.fillRect(x,y+14,1,sh-28)}
        c.fillStyle=k.fg;c.font=shareUB(18);shareCpN(L,c,it[1],x+cw/2,y0,cw-16,'center');
        shareTrack(c,1);c.fillStyle=k.fg3;c.font=shareFont(9,700);shareCpT(L,c,it[0].toUpperCase(),x+cw/2,y0+hn+8,cw-12,'center');shareTrack(c,0);
      });
    }
    y+=p[1]+p[2];
  });
  if(y>bot+P.room-8)L.over.push('B: the blocks run into the foot');
}
/* A — Ring. Tracked caps over a hairline at the head, the ring with its glow in the middle, the
   numbers in columns, then the records, and the brand signed at the foot with the address. */
const SHARE_CP_A={story:{r:118,num:20,g:26},post:{r:92,num:20,g:20},square:{r:70,num:17,g:12}};
function shareCpRing(L,c,W,H,fmt,b,icon){
  const k=SHARE_CP_INK.A, P=SHARE_CP_A[fmt], M=SHARE_CP_M, fs=18, pct=Math.min(100,Math.max(0,+String(b.pct).replace(/\D/g,'')||0));
  /* first the places, measured; then the painting */
  c.font=shareFont(10.5,700);const headLine=M+shareCpCap(c)+12;
  const fy=H-M-fs, footLine=fy-14;
  let y=footLine-P.g, recY=null, statY=null;
  c.font=shareFont(11.5,600);const hRec=shareCpCap(c);
  if(b.recs){y-=hRec;recY=y;y-=16}
  c.font=shareUB(P.num);const hn=shareCpCap(c);c.font=shareFont(9.5,700);const hl=shareCpCap(c);
  if(b.items.length){y-=1+14+hl+9+hn;statY=y;y-=P.g}
  c.font=shareFont(12,800);const hr=b.rank?shareCpCap(c)+22:0;
  const zoneT=headLine+P.g, zoneB=y;
  const r=Math.max(30,Math.min(P.r,(zoneB-zoneT-hr)/2.14)), lw=Math.max(8,r*0.13);
  const ringH=2*r+lw, y0=zoneT+Math.max(0,(zoneB-zoneT-ringH-hr)/2), cx=W/2, cy=y0+ringH/2;
  /* the ground: black, the ring's glow, a shade at the foot, the grain */
  c.fillStyle=k.bg;c.fillRect(0,0,W,H);
  let g=c.createRadialGradient(cx,cy,r*0.2,cx,cy,r*2.6);g.addColorStop(0,'rgba(64,128,255,.30)');g.addColorStop(.45,'rgba(40,80,200,.10)');g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  g=c.createLinearGradient(0,H*.7,0,H);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.5)');c.fillStyle=g;c.fillRect(0,0,W,H);
  shareGrain(c,W,H,.06);
  /* the head: label and dates on one line, the hairline under it */
  L.blk='head';
  shareTrack(c,1.6);c.font=shareFont(10.5,700);c.fillStyle=k.fg3;
  const lab=shareCpT(L,c,t('compete.sh.myWeek').toUpperCase(),M,M,W/2-M);
  if(b.dates){shareTrack(c,1);shareCpT(L,c,b.when.toUpperCase(),W-M,M,W-2*M-lab.w-16,'right')}
  shareTrack(c,0);
  c.fillStyle=k.line;c.fillRect(M,headLine,W-2*M,1);c.fillRect(M,footLine,W-2*M,1);
  /* the foot: the icon's bottom on the frame, the wordmark and the address on its middle */
  L.blk='foot';
  if(icon){c.save();shareRound(c,M,fy,fs,fs,fs*0.24);c.clip();c.drawImage(icon,M,fy,fs,fs);c.restore()}
  shareCpBox(L,M,fy,M+fs,fy+fs);
  c.fillStyle='#F5F5F7';c.font=shareUB(fs*0.46,'700');shareCpT(L,c,'OVERHUMAN',M+fs+8,fy+fs/2-shareCpCap(c)/2,150);
  c.fillStyle=k.fg3;c.font=shareFont(11,600);shareCpT(L,c,SHARE_CP_LINK,W-M,fy+fs/2-shareCpCap(c)/2,130,'right');
  if(recY!=null){L.blk='recs';c.font=shareFont(11.5,600);
    shareCpStar(c,M+5,recY+hRec/2,5,k.hi);shareCpBox(L,M,recY+hRec/2-5,M+10,recY+hRec/2+5);c.fillStyle=k.fg2;shareCpT(L,c,b.recTxt,M+15,recY,W-2*M-15)}
  if(statY!=null){L.blk='stats';
    const cw=(W-2*M)/b.items.length;c.fillStyle=k.line;c.fillRect(M,statY,W-2*M,1);shareCpBox(L,M,statY,W-M,statY+1);
    b.items.forEach(function(it,i){const x=M+i*cw;
      shareTrack(c,1.2);c.fillStyle=k.fg3;c.font=shareFont(9.5,700);shareCpT(L,c,it[0].toUpperCase(),x,statY+15,cw-10);shareTrack(c,0);
      c.fillStyle=k.fg;c.font=shareUB(P.num);shareCpN(L,c,it[1],x,statY+15+hl+9,cw-10)})}
  L.blk='ring';
  c.lineWidth=lw;c.strokeStyle='rgba(255,255,255,.07)';c.beginPath();c.arc(cx,cy,r,0,7);c.stroke();
  const a0=-Math.PI/2, a1=a0+2*Math.PI*Math.max(pct,0.5)/100;
  const cg=c.createConicGradient?c.createConicGradient(a0,cx,cy):null;
  if(cg){cg.addColorStop(0,k.hi0);cg.addColorStop(Math.max(pct,1)/100,k.hi2);cg.addColorStop(1,k.hi0)}
  c.save();c.shadowColor='rgba(92,157,255,.55)';c.shadowBlur=18;c.lineCap='round';c.strokeStyle=cg||k.hi;c.beginPath();c.arc(cx,cy,r,a0,a1);c.stroke();c.restore();
  shareCpBox(L,cx-r-lw/2,cy-r-lw/2,cx+r+lw/2,cy+r+lw/2);
  /* inside: the number with a small raised %, the words under it, centred together */
  const room=2*r-lw*2-14, np=Math.round(r*0.6);
  c.font=shareUB(np);const nw0=c.measureText(b.pct).width, hN=shareCpCap(c);
  c.font=shareUB(Math.round(np*0.42));const pw=c.measureText('%').width;
  let fz=Math.max(11,r*0.14);c.font=shareFont(fz,500);
  while(c.measureText(b.of).width>room&&fz>8.5){fz-=0.5;c.font=shareFont(fz,500)}
  const hOf=shareCpCap(c), gap=Math.max(8,r*0.12), blockH=hN+gap+hOf;
  const ny=cy-blockH/2, x0=cx-Math.min(room,nw0+pw+3)/2;
  c.fillStyle=k.fg;c.font=shareUB(np);const n=shareCpN(L,c,b.pct,x0,ny,room-pw-3);
  c.font=shareUB(Math.round(np*0.42));c.fillStyle=k.soft;shareCpT(L,c,'%',x0+n.w+3,ny,pw+2);
  c.fillStyle=k.fg2;c.font=shareFont(fz,500);shareCpT(L,c,b.of,cx,ny+hN+gap,room,'center');
  if(b.rank){L.blk='rank';shareTrack(c,1.4);c.font=shareFont(12,800);
    const s=b.rankTxt.toUpperCase(), tw=Math.min(c.measureText(s).width,W-2*M-16), ry=y0+ringH+22;
    shareCpStar(c,cx-tw/2-4,ry+shareCpCap(c)/2,6,k.hi);shareCpBox(L,cx-tw/2-10,ry+shareCpCap(c)/2-6,cx-tw/2+2,ry+shareCpCap(c)/2+6);
    c.fillStyle=k.soft;shareCpT(L,c,s,cx-tw/2+8,ry,W-2*M-16);shareTrack(c,0)}
}
/* C — Poster. The rank set huge with «among friends» beside it (under it in a story), or «My week»
   when no rank is shown; under it the percent, the bar, the numbers, the foot. Built from the foot up. */
const SHARE_CP_C={story:{big:170,among:30,pct:36,g:22},post:{big:116,among:0,pct:36,g:20},square:{big:96,among:0,pct:30,g:14}};
function shareCpPoster(L,c,W,H,fmt,b,icon){
  const k=SHARE_CP_INK.C, P=SHARE_CP_C[fmt], M=SHARE_CP_M;
  c.fillStyle=k.bg;c.fillRect(0,0,W,H);
  let g=c.createLinearGradient(0,0,W*0.9,H);g.addColorStop(0,k.top);g.addColorStop(.42,k.mid);g.addColorStop(1,k.bg);
  c.fillStyle=g;c.fillRect(0,0,W,H);
  g=c.createRadialGradient(W*0.95,-20,10,W*0.95,-20,W*0.9);g.addColorStop(0,'rgba(120,170,255,.35)');g.addColorStop(1,'rgba(120,170,255,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
  shareGrain(c,W,H,.08);
  const headB=shareCpHead(L,c,W,22,k.fg,b.dates,b.when,k.fg3,icon);
  let y=shareCpFoot(L,c,W,H,k.fg,b.recs,b.recTxt,k.fg3,k.soft)-14;
  c.fillStyle=k.line;c.fillRect(M,y,W-2*M,1);
  y-=P.g-4;
  const pct=Math.min(100,Math.max(0,+String(b.pct).replace(/\D/g,'')||0));
  if(b.items.length){L.blk='stats';
    c.font=shareUB(16);const hn=shareCpCap(c);c.font=shareFont(9,700);const hl=shareCpCap(c);
    y-=hn+7+hl;const cw=(W-2*M)/b.items.length;
    b.items.forEach(function(it,i){const x=M+i*cw;c.fillStyle=k.fg;c.font=shareUB(16);shareCpN(L,c,it[1],x,y,cw-10);
      shareTrack(c,1.1);c.fillStyle=k.fg3;c.font=shareFont(9,700);shareCpT(L,c,it[0].toUpperCase(),x,y+hn+7,cw-10);shareTrack(c,0)});
    y-=P.g}
  L.blk='bar';y-=6;
  c.fillStyle='rgba(255,255,255,.14)';shareRound(c,M,y,W-2*M,6,3);c.fill();shareCpBox(L,M,y,W-M,y+6);
  c.fillStyle=k.fg;shareRound(c,M,y,Math.max(6,(W-2*M)*pct/100),6,3);c.fill();
  y-=16;
  L.blk='pct';c.font=shareUB(P.pct);const hp=shareCpCap(c);y-=hp;
  const lb=c.measureText(b.pct+'%').actualBoundingBoxLeft;
  c.fillStyle=k.fg;const pw=shareCpN(L,c,b.pct+'%',M+lb,y,W/2).w;
  c.font=shareFont(14,500);c.fillStyle=k.fg2;
  shareText(L,c,b.of,M+lb+pw+10,y+hp,W-2*M-lb-pw-10);
  y-=P.g+4;
  /* the headline: as large as the room between the head and the percent allows */
  L.blk='headline';
  const roomTop=headB+24;
  if(b.rank){
    const no=t('compete.sh.no',{n:b.place}), among=t('compete.sh.among').split(' ');
    if(fmt==='story'){
      c.font=shareUB(P.among,'700');const ha=shareCpCap(c);
      c.fillStyle=k.soft;shareCpT(L,c,among.join(' '),M,y-ha,W-2*M);y-=ha+18;
      let big=P.big;
      const fit=()=>{c.font=shareUB(big);const m=c.measureText(no);return m.width<=W-2*M&&shareCpCap(c)<=y-roomTop};
      while(!fit()&&big>40)big-=2;
      const hb=shareCpCap(c), l2=c.measureText(no).actualBoundingBoxLeft;
      c.fillStyle=k.fg;shareCpT(L,c,no,M+l2,y-hb,W-2*M);
    }else{
      let big=P.big,aw=0,nw=0,hb=0,l2=0;
      const fit=function(){c.font=shareUB(big*0.2,'700');aw=Math.max.apply(null,among.map(w=>c.measureText(w).width));
        c.font=shareUB(big);nw=c.measureText(no).width;hb=shareCpCap(c);l2=c.measureText(no).actualBoundingBoxLeft;
        return nw+14+aw<=W-2*M&&hb<=y-roomTop};
      while(!fit()&&big>40)big-=2;
      c.fillStyle=k.fg;c.font=shareUB(big);shareCpT(L,c,no,M+l2,y-hb,nw+1);
      c.font=shareUB(big*0.2,'700');c.fillStyle=k.soft;
      const ha=shareCpCap(c), lh=ha*1.6, y1=y-ha-(among.length-1)*lh;
      among.forEach(function(w,i){shareCpT(L,c,w,M+l2+nw+14,y1+i*lh,aw+1)});
    }
  }else{
    let fs=fmt==='square'?40:52;c.font=shareUB(fs);
    while(c.measureText(t('compete.sh.myWeek')).width>W-2*M&&fs>20){fs-=2;c.font=shareUB(fs)}
    const l2=c.measureText(t('compete.sh.myWeek')).actualBoundingBoxLeft;
    c.fillStyle=k.fg;shareCpT(L,c,t('compete.sh.myWeek'),M+l2,y-shareCpCap(c),W-2*M);
  }
}

/* ============================================================
   THE MONTH CARD (Ivan, 22 Dec, the monthly recap): the calendar of the month as the story's first screen draws it,
   the number of workouts, and up to four figures under it. The caller (recapShareSpec, ui/screen-recap.js) hands over
   only what may be in the picture: weight, sleep and food are not in the spec until the person turns them on.
     spec {kind:'month', fmt, head, num, lab, first, days:[0 none | 1 other sport | 2 gym], items:[[value, name]]} */
const SHARE_MO={story:{num:92,cell:30,gap:6,item:24,top:44},post:{num:62,cell:17,gap:5,item:20,top:18},square:{num:50,cell:13,gap:4,item:17,top:12}};
function shareMonthCanvas(spec){
  const fmt=SHARE_FMT[spec.fmt]?spec.fmt:'post', W=SHARE_FMT[fmt][0], H=SHARE_FMT[fmt][1], P=SHARE_MO[fmt], M=SHARE_CP_M;
  const cv=document.createElement('canvas');cv.width=W*SHARE_SCALE;cv.height=H*SHARE_SCALE;
  const c=cv.getContext('2d');c.scale(SHARE_SCALE,SHARE_SCALE);c.textBaseline='alphabetic';
  const col=shareColors(), hue=shareToken('--acc-train','#A78BFA'), off=shareToken('--tile-2','#1E1E23');
  const L={left:M-12,right:W-M+1,top:M,bottom:H-M+1,over:[],cut:[],boxes:[]};
  c.fillStyle=col.bg;c.fillRect(0,0,W,H);
  let y=shareCpHead(L,c,W,24,col.fg,true,spec.head,col.fg2,SHARE_CP_ICON)+P.top;
  L.blk='num';c.fillStyle=col.fg;c.font=shareUB(P.num);shareTrack(c,-P.num*.04);
  y=shareCpN(L,c,spec.num,M-3,y,W-2*M,'left').y;shareTrack(c,0);
  L.blk='lab';c.font=shareFont(fmt==='story'?20:15,600);
  y=shareCpT(L,c,spec.lab,M,y+(fmt==='story'?16:11),W-2*M).y+shareCpDesc(c);
  /* the calendar: seven columns the width of the card */
  L.blk='cal';y+=fmt==='story'?26:13;
  const cw=(W-2*M+P.gap)/7, rows=Math.ceil((spec.first+spec.days.length)/7);
  spec.days.forEach((d,i)=>{const p=i+spec.first, x=M+(p%7)*cw, yy=y+Math.floor(p/7)*(P.cell+P.gap);
    shareRound(c,x,yy,cw-P.gap,P.cell,Math.min(8,P.cell*.3));c.fillStyle=d?hue:off;
    if(d===1){c.fillStyle=off;c.fill();c.globalAlpha=.3;c.fillStyle=hue}
    c.fill();c.globalAlpha=1});
  y+=rows*(P.cell+P.gap)-P.gap;shareCpBox(L,M,y-rows*(P.cell+P.gap)+P.gap,W-M,y);
  /* the figures, side by side, over the address */
  const n=spec.items.length, foot=shareCpFoot(L,c,W,H,col.fg2), iw=(W-2*M)/Math.max(n,1);
  L.blk='items';
  spec.items.forEach((it,i)=>{const x=M+i*iw, small=10.5;
    c.font=shareFont(small,500);const lh=small*1.25, lines=shareWrap(c,it[1],iw-8,3);
    const top=foot-(fmt==='story'?44:fmt==='post'?16:12)-3*lh;
    c.fillStyle=col.fg2;lines.forEach((s,k)=>shareText(L,c,s,x,top+(k+1)*lh,iw-6));
    c.fillStyle=col.fg;c.font=shareUB(P.item,'700');shareNum(L,c,it[0],x,top-3,iw-10)});
  cv.shareOverflow=L.over;cv.shareCut=L.cut;cv.shareBoxes=L.boxes;cv.shareW=W;cv.shareH=H;
  return cv;
}

/* ============================================================
   THE YEAR'S POSTER (Ivan, 22 Dec, the yearly recap): the year large, every day of it as a tile in the column of its
   month, and what the year held in lines under it. The caller (recapYPoster, ui/screen-recap-year.js) hands over only
   what may be in it, as for the month.
     spec {kind:'year', fmt, num, lab, since, days:[[1 trained | 0 not | null not yet]…], items:[[value, name]]} */
const SHARE_YR={story:{num:92,line:30,val:17,top:34},post:{num:64,line:23,val:14.5,top:12},square:{num:46,line:21,val:13,top:6}};
function shareYearCanvas(spec){
  const fmt=SHARE_FMT[spec.fmt]?spec.fmt:'post', W=SHARE_FMT[fmt][0], H=SHARE_FMT[fmt][1], P=SHARE_YR[fmt], M=SHARE_CP_M;
  const cv=document.createElement('canvas');cv.width=W*SHARE_SCALE;cv.height=H*SHARE_SCALE;
  const c=cv.getContext('2d');c.scale(SHARE_SCALE,SHARE_SCALE);c.textBaseline='alphabetic';
  const col=shareColors(), hue=shareToken('--acc-train','#A78BFA'), off=shareToken('--tile-2','#1E1E23');
  const L={left:M-12,right:W-M+1,top:M,bottom:H-M+1,over:[],cut:[],boxes:[]};
  c.fillStyle=col.bg;c.fillRect(0,0,W,H);
  let y=shareCpHead(L,c,W,24,col.fg,'','',col.fg2,SHARE_CP_ICON)+P.top;
  L.blk='num';c.fillStyle=col.fg;c.font=shareUB(P.num);shareTrack(c,-P.num*.04);
  y=shareCpN(L,c,spec.num,M-3,y,W-2*M,'left').y;shareTrack(c,0);
  L.blk='lab';c.font=shareFont(fmt==='story'?18:14,600);
  y=shareCpT(L,c,[spec.lab,spec.since].filter(Boolean).join('. ').replace(/\.$/,''),M,y+(fmt==='story'?16:12),W-2*M).y+shareCpDesc(c)+(fmt==='story'?20:11);
  /* the lines from the foot up, the days in what is left between */
  const foot=shareCpFoot(L,c,W,H,col.fg2), y1=foot-(fmt==='story'?22:10)-spec.items.length*P.line;
  L.blk='items';
  spec.items.forEach((it,i)=>{const b=y1+(i+1)*P.line-P.line*.28;
    if(i){c.fillStyle=col.line;c.fillRect(M,y1+i*P.line,W-2*M,.75)}
    c.fillStyle=col.fg;c.font=shareUB(P.val,'700');const w=shareNum(L,c,it[0],W-M,b,(W-2*M)*.5,'right');
    c.fillStyle=col.fg2;c.font=shareFont(fmt==='story'?14:12.5,500);shareText(L,c,it[1],M,b,W-2*M-(w)-10)});
  L.blk='days';
  const h=y1-y-(fmt==='story'?18:9), n=spec.days.length, g=fmt==='square'?1.4:2, cw=(W-2*M+3)/n, ch=(h+g)/31;
  spec.days.forEach((m,i)=>m.forEach((d,k)=>{if(d==null)return;shareRound(c,M+i*cw,y+k*ch,cw-3,ch-g,Math.min(3,(ch-g)*.35));c.fillStyle=d?hue:off;c.fill()}));
  shareCpBox(L,M,y,W-M,y+h);
  cv.shareOverflow=L.over;cv.shareCut=L.cut;cv.shareBoxes=L.boxes;cv.shareW=W;cv.shareH=H;
  return cv;
}
