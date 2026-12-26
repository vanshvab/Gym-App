/* OVERHUMAN — the sculpted figure (Ivan, 22 Dec: «Нові фігури так, вони дуже подобаються»)

   His and hers, front and back, drawn once as pictures: a matt body and, over it, every muscle of the body map in
   two strengths of violet — the target and what assists. The app only lays those pictures over each other, so no
   muscle is painted by hand here. Files per figure and theme (public/img/body):
     map-    both bodies and every muscle, cropped: the body map
     sore-   the same sheet in red, for what hurts
     front-, back-   one side from the crown to below the hips, sharper and light: for a screen that opens first
     small-  both whole bodies, small and light
     thumb-  the same muscles framed for a 34-64 px tile, one background layer each: six hundred rows share one file
     side-   the figure in profile, for the third pose of a progress photo
     part-   one ready tile per muscle group and per muscle, close up: the filter
   Where each piece lies is in data/body-figure.js, written with the pictures.

   It is the only figure in the app (Ivan, 22 Dec: «Старого ніде не має бути. Все повинно заміститися новим»). Until a
   picture has loaded its place holds a quiet one of the same size: an empty tile, or this figure's own silhouette. */

/* ---------- the files ---------- */
const BPL_VER=2, BPL_FILE={};      /* 'map-man-dark' → 1 loading, 2 here and decoded, 3 failed */
const BPL_IMG={};   /* the pictures themselves: while the app holds one, no drawing of it waits for the network again */
/* The two heaviest sheets come as AVIF too: nearer the drawing they were made from than the webp, at about 60 % of its
   size. Whoever cannot read it (Safari before 16) gets the webp. Asked once, with a picture of four pixels. */
const BPL_AVIF={map:1,sore:1};
let BPL_CAN, BPL_BACK='';
const bplCan=()=>BPL_CAN!==undefined?Promise.resolve():new Promise(function(r){
  const im=new Image(), say=v=>function(){BPL_CAN=v&&im.width===2; r()}; im.onload=say(true); im.onerror=say(false);
  im.src='data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAGGbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAACxpbG9jAAAAAEQAAAIAAQAAAAEAAAG/AAAAJQACAAAAAQAAAa4AAAARAAAAQmlpbmYAAAAAAAIAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAABppbmZlAgAAAAACAABhdjAxQWxwaGEAAAAAGmlyZWYAAAAAAAAADmF1eGwAAgABAAEAAADDaXBycAAAAJ1pcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAAA5waXhpAAAAAAEIAAAADGF2MUOBABwAAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAeaXBtYQAAAAAAAAACAAEEAQKDBAACBAEFhgcAAAA+bWRhdBIACgQYADYVMgcYACihABCgEgAKCBgANogIaDQgMhcZR4eGIYeeeeaAAACQQMkcYUiHsY5iuw=='});
let BPL_WAIT={}, BPL_N=0;   /* what waits for its file, by 'bm' + n: the number of a drawing, not a difference in it (VIEW_VOLATILE, app.js) */
/* `s` 'm' or 'f' asks for that figure (the first run shows both); without it, the profile's. */
const bplSex=s=>bodyData(s)===BODY_FEMALE?'woman':'man';
function bplTheme(){
  const t=ST.settings&&ST.settings.theme;
  if(t==='light'||t==='dark')return t;
  return typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme:light)').matches?'light':'dark';
}
const bplUrl=n=>'/img/body/'+n+'-'+BPL_VER+(BPL_CAN&&BPL_AVIF[n.split('-')[0]]?'.avif':'.webp');
function bplLoad(n){
  if(BPL_FILE[n]&&BPL_FILE[n]!==3)return;
  BPL_FILE[n]=1;
  const im=new Image(), here=function(){BPL_FILE[n]=2; BPL_IMG[n]=im; bplArrived()};
  let light=false;   /* the AVIF is being read; when it cannot be, though the phone said it can, the webp is */
  const heavy=function(){light=BPL_CAN=false; im.src=bplUrl(n)};
  /* loaded is not yet decoded; a refused decode of a loaded webp (iOS, short of memory) still draws */
  im.onload=function(){if(im.decode)im.decode().then(here,function(){light?heavy():here()}); else here()};
  im.onerror=function(){if(light){heavy(); BPL_BACK=n} else{BPL_FILE[n]=3; if(BPL_BACK===n)BPL_CAN=true; BPL_BACK=''; bplMissed()}};   /* both failed: it was the line */
  /* A screen waits: what is being fetched ahead gives the line up, and if it is this very file, its end is waited for. */
  bplCan().then(function(){
    const u=bplUrl(n), go=function(){light=/avif$/.test(u); im.src=u};
    if(BPL_AHEAD&&BPL_AHEAD.u===u)BPL_AHEAD.end.then(go); else{if(BPL_AHEAD)BPL_AHEAD.stop.abort(); go()}
  });
}
/* The picture is here, or it is asked for and its place waits. */
function bplReady(kind,s){
  if(!domReady()||typeof Image!=='function')return false;
  if(kind.indexOf('+')>0)return kind.split('+').map(k=>bplReady(k,s)).every(Boolean);
  const n=kind+'-'+bplSex(s)+'-'+bplTheme();
  if(BPL_FILE[n]===2)return true;
  bplLoad(n); return false;
}
/* `wait` stands until `kind` has loaded; then `then()` takes its place, in the same box. */
function bplOr(kind,wait,then,s){
  if(bplReady(kind,s))return then();
  if(!domReady())return wait;
  const k='bm'+(++BPL_N); BPL_WAIT[k]={kind:kind,then:then,s:s};
  return wait.replace(/^<\w+/,'$& data-bpl="'+k+'"');
}
function bplArrived(){
  let left=0;
  document.querySelectorAll('[data-bpl]').forEach(function(el){
    const w=BPL_WAIT[el.dataset.bpl]; if(!w)return;
    if(!bplReady(w.kind,w.s)){left++;return}
    el.outerHTML=w.then().replace('class="bplmap','class="bplmap bplin');   /* bplin: it came after its place was drawn */
  });
  if(!left)BPL_WAIT={};
  bplKeep();
}
/* A picture that cannot be had now: its place stops shimmering, and is asked for again on the next drawing and when
   the phone is back online. */
function bplMissed(){document.querySelectorAll('[data-bpl]').forEach(function(el){
  const w=BPL_WAIT[el.dataset.bpl]; if(w&&w.kind.split('+').some(k=>BPL_FILE[k+'-'+bplSex(w.s)+'-'+bplTheme()]===3))el.classList.add('off')})}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('online',function(){
  document.querySelectorAll('[data-bpl]').forEach(function(el){const w=BPL_WAIT[el.dataset.bpl]; if(w){el.classList.remove('off');bplReady(w.kind,w.s)}})});
const bplStill=cls=>'<i class="bpl bplstill '+cls+'"></i>';   /* a tile that waits */

/* The person's own figure is fetched before it is asked for: when the app has stood open for two seconds, one file
   after another, what the most screens show first, the other theme last. On a weak line a sheet takes seconds (Ivan,
   22 Dec, 5G with two bars: «довантажувалося через… секунд 5 чи 10»), and a gym with no signal opens every screen with
   it. The service worker keeps what is fetched here in a store of its own (sw.js). Only the files: they are decoded
   when a screen draws them. Not in the first run, and not on a slow line or for a phone that
   asks to save data (Safari tells neither). */
const BPL_KINDS=['thumb','map','part','sore','small','side'];
let BPL_KEPT='', BPL_AHEAD=null;   /* what is being fetched ahead now: {u, stop, end} */
async function bplKeep(){
  const sex=bplSex(), sw=navigator.serviceWorker, net=navigator.connection||{};
  if(BPL_KEPT===sex||typeof caches==='undefined'||!sw||net.saveData||/2g|3g/.test(net.effectiveType||'')||
    (typeof onboardStep==='function'&&onboardStep()))return;
  await sw.ready; await bplCan(); if(!sw.controller)return;
  BPL_KEPT=sex;
  const th=bplTheme(), busy=()=>Object.keys(BPL_FILE).some(k=>BPL_FILE[k]===1), rest=ms=>new Promise(r=>setTimeout(r,ms));
  for(const o of[th,th==='dark'?'light':'dark'])for(const k of BPL_KINDS){
    const u=bplUrl(k+'-'+sex+'-'+o);
    for(let n=0;n<4&&!await caches.match(u);n++){
      while(busy())await rest(300);
      let done; const a=BPL_AHEAD={u:u,stop:new AbortController(),end:new Promise(r=>done=r)};
      try{const r=await fetch(u,{priority:'low',signal:a.stop.signal}); await r.blob(); if(!r.ok)n=4}
      catch(e){if(!a.stop.signal.aborted){BPL_KEPT='';return}}   /* no signal: again after the next picture */
      finally{BPL_AHEAD=null; done()}
    }
  }
  /* the pictures of an earlier number are nobody's any more */
  try{const st=await caches.open('overhuman-pics'); for(const r of await st.keys())if(r.url.indexOf('-'+BPL_VER+'.')<0)await st.delete(r)}catch(e){}
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('load',function(){setTimeout(function(){bplKeep()},2000)});

/* ---------- a tile: the figure framed on what a movement trains ---------- */
/* e: {pri, sec} in MUS keys. No muscle known: the body alone, unlit. */
function bplThumb(e){
  const k=musIconKey(e)||'', fr=BPL_TILE.f[k]||'up', at=[];
  const put=function(g){const i=BPL_TILE.i[fr+' '+g]; if(i!==undefined&&at.indexOf(i)<0)at.push(i)};
  const pri=(e&&e.pri)||[], sec=(e&&e.sec)||[];
  put('base'); sec.forEach(m=>{if(pri.indexOf(m)<0)put(m+'-s')}); pri.slice().reverse().forEach(m=>put(m+'-m'));
  const C=BPL_TILE.cols, R=BPL_TILE.rows;
  at.reverse();                                   /* the first background is the top one */
  return'<i class="exart bpl bpl-t '+bplSex()+'" style="background-image:'+at.map(()=>'var(--bpl)').join(',')+
    ';background-position:'+at.map(i=>(i%C/(C-1)*100).toFixed(3)+'% '+(Math.floor(i/C)/(R-1)*100).toFixed(3)+'%').join(',')+';background-size:'+C*100+'% '+R*100+'%"></i>';
}
/* ---------- a filter tile: one group, or one muscle, close up ---------- */
function bplPart(key){
  const i=BPL_PART.i[key]; if(i===undefined)return'';
  const C=BPL_PART.cols, R=BPL_PART.rows;
  return'<i class="bpl bpl-p '+bplSex()+'" style="background-image:var(--bpl);background-position:'+
    (i%C/(C-1)*100).toFixed(3)+'% '+(Math.floor(i/C)/(R-1)*100).toFixed(3)+'%;background-size:'+C*100+'% '+R*100+'%"></i>';
}

/* ---------- the body map ---------- */
/* The weights of the body map, and only ever the figure's own pictures laid over each other: its light, fibres and
   shadows stay in every shade (Ivan, 22 Dec, of flat paint: «Жахлива замальовка»; of light that went white: «світло на
   м'язах… не природнє»). A lit muscle is the graphite's own light in violet, never lighter than violet, and strength is
   told by how much violet: a volume band is a share of the target's picture, a muscle that only helped is the assisting
   one. What hurts is the same relief in the app's red. test/body-figure.test.js measures all of it. */
const BPL_BAND={sec:['map','-s',.72],low:['map','-m',.62],mev:['map','-m',.82],mav:['map','-m',1],over:['map','-m',1],
  hurt:['sore','-m',1],near:['sore','-m',.42]};
const bplLay=v=>typeof v==='number'?['map',v<0.3?'-s':'-m',1]:BPL_BAND[v];
/* The files a set of weights needs, joined for bplOr. */
function bplKind(w){
  const k=[]; Object.keys(w||{}).forEach(function(g){const l=bplLay(w[g]); if(l&&bodyState(w[g])&&k.indexOf(l[0])<0)k.push(l[0])});
  return k.join('+')||'map';
}
const bplBox=r=>'x="'+r[2]+'" y="'+r[3]+'" width="'+r[4]+'" height="'+r[5]+'"';
/* A piece is its part of the sheet, in its box on the body: an ordinary picture inside the figure's own svg. It was a
   fill (<pattern>) kept once on the page. WebKit does not repaint a shape when the picture in its fill arrives, so a
   strip of the page painted a moment too early stayed empty for good: on Ivan's iPhone (22 Dec) both bodies stood cut
   straight across at the knee. The size is said twice, since a rule such as `.bmfig svg` would otherwise stretch the
   piece. */
function bplPiece(file,sex,k,o){
  const M=BPL_LITE[file]||BPL_MAP, r=M[sex].p[k]; if(!r)return'';
  return'<svg data-k="'+k+'" '+bplBox(r)+' style="width:'+r[4]+'px;height:'+r[5]+'px" viewBox="'+[r[0],r[1],r[4]*M.z,r[5]*M.z].join(' ')+'" preserveAspectRatio="none"'+(o<1?' opacity="'+o+'"':'')+'>'+
    '<image href="'+bplUrl(file+'-'+sex+'-'+bplTheme())+'" width="'+(M[sex].w||M.w)+'" height="'+M[sex].h+'"/></svg>';
}
/* how: 'still' — the silhouette that stands while the pictures load, with the same taps; 'lite' or 'small' — from the
   light sheets (bplBody). */
function bplFig(side,w,s,how,frame){
  const still=how==='still', lite=bplLite(side,how), sex=bplSex(s), P=BPL_PATH[sex+(side==='b'?'-back':'-front')], sd=side==='b'?'back ':'front ', kind=bplKind(w).split('+')[0];
  const piece=(file,k,o)=>bplPiece(file,sex,sd+k,o);
  const shape=(g,attr)=>P[g]?'<path transform="scale(.5)" d="'+P[g]+'" '+attr+'/>':'';
  /* One picture per drawn shape: where two muscles share it, the stronger one. */
  const best={};
  Object.keys(w||{}).forEach(function(g){
    const st=P[g]&&bodyState(w[g]), k=g==='sdelt'?(side==='b'?'rdelt':'fdelt'):g==='neckflex'?'neck':g;
    if(st&&(!best[k]||+st.o>+best[k].st.o))best[k]={g:g,v:w[g],st:st};
  });
  let h=still?shape('body','class="bplsil"'):piece(lite||kind,'base',1), top='';
  if(!still)Object.keys(best).map(k=>best[k]).sort((a,b)=>a.st.o-b.st.o).forEach(function(r){
    const l=bplLay(r.v);
    /* the assisting shade is the target's at half strength, so a light sheet does without its pictures */
    h+=lite?piece(lite,r.g+'-m',l[2]*(l[1]==='-s'?.5:1)):piece(l[0],r.g+l[1],l[2]);
    if(r.st.over)top+=shape(r.g,'class="bplover"');
  });
  h+=top;
  if(BODYPICK)Object.keys(P).forEach(g=>{if(MUS[g]&&!(BODY_SHARED[g]))h+=shape(g,'class="bplhit" data-g="'+g+'"')});
  if(SELG)h+=shape(SELG,'class="bplsel'+(w&&w[SELG]?'':' off')+'"');
  return'<svg class="bplmap'+(still?' bplstill':'')+'" viewBox="'+(frame?frame.box:'322 44 380 944')+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+(frame&&frame.wrap?frame.wrap(h):h)+'</svg>';
}
const bplLite=(side,how)=>how==='lite'?(side==='b'?'back':'front'):how==='small'?'small':'';
/* The figure, or its silhouette of the same size until its pictures are here. cls: one more class, for where it stands.
   how: 'lite' — one side down to below the hips from a sheet of about 100 KB, for a figure shown large;
   'small' — both whole bodies from one such sheet. Violet only: volume bands and pain need the full sheets.
   near: [left, top, width] on the body, the square of it to show close up, held also when the pictures arrive later. */
function bplBody(side,w,s,cls,how,near){
  const c=h=>{if(cls)h=h.replace('class="bplmap','class="bplmap '+cls);
    return near?h.replace('viewBox="322 44 380 944"','viewBox="'+near[0]+' '+near[1]+' '+near[2]+' '+near[2]+'"'):h};
  return bplOr(bplLite(side,how)||bplKind(w),c(bplFig(side,w,s,'still')),()=>c(bplFig(side,w,s,how)),s);
}
/* The outline a person stands into for a progress photo: the figure's own silhouette and nothing in it. */
function bplOutline(side){
  /* From the crown to the soles, so they stand on the guide's two lines. */
  const P=side==='s'&&BPL_SIDE[bplSex()], y=P?[P.b[1],P.b[3]]:bplSex()==='woman'?[51,934]:[68,918];
  const d=P?P.d:BPL_PATH[bplSex()+(side==='b'?'-back':'-front')].body;
  return'<svg viewBox="342 '+y[0]+' 340 '+y[1]+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path class="bplout" transform="scale(.5)" d="'+
    d+'"/></svg>';
}
/* The side pose, facing right (Ivan, 15 Dec): the same figure in profile, one picture, in the box of the other two. */
function bplSide(cls){
  const sex=bplSex(), S=BPL_SIDE[sex], svg=(c,h)=>'<svg class="bplmap '+cls+c+'" viewBox="322 44 380 944" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+h+'</svg>';
  return bplOr('side',svg(' bplstill','<path transform="scale(.5)" d="'+S.d+'" class="bplsil"/>'),
    ()=>svg('','<image href="'+bplUrl('side-'+sex+'-'+bplTheme())+'" '+bplBox([0,0].concat(S.b))+'/>'));
}
/* Muscles drawn with a neighbour's shape: a tap on it opens the neighbour, as on the side it is drawn on. */
const BODY_SHARED={sdelt:1,neckflex:1};
