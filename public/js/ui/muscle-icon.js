/* OVERHUMAN — the little figure beside a movement

   A list of 547 names reads as a wall of text, and the thing a lifter wants
   to know at a glance is what a movement trains. Hevy puts a drawing of the
   lift there; MacroFactor puts a picture of the food. Both are pictures
   somebody had to make, one per entry, and half this catalogue has no such
   picture available under a licence we can use.

   So the picture here is of the MUSCLE, not of the lift. Every movement
   already says what it trains, so every one of the 547 gets a figure with
   its own region lit, today, with nothing downloaded: it works offline, it
   is sharp at any size, it follows the theme, and a movement added
   tomorrow has one the moment it names a muscle.

   Why not the real body map (data/body-male.js). That file is 48 KB of
   anatomical outlines — hundreds of paths for one figure. It is the right
   picture for the exercise card, where one is drawn, and the wrong one for
   a list that draws sixty at a time on a phone. The shapes below are a
   handful of rounded boxes: the same figure the body map draws, reduced to
   what still reads at 32 pixels.

   Layer rule: this is ui/, so it may build markup. It reads the groups from
   domain/muscles.js and invents no anatomy of its own.                     */

/* The figure, drawn once: head, torso, arms, legs, in a 24x24 box. Every
   piece is a rounded box or a circle, so the whole thing is a handful of
   elements and the browser does not care how many of them are on screen. */
const MI_BODY=[
  ['c',12,3.6,2.1],                 // head
  ['r',9.1,6.2,5.8,7.4,1.6],        // torso
  ['r',5.6,6.6,2.6,6.2,1.3],        // arm, left
  ['r',15.8,6.6,2.6,6.2,1.3],       // arm, right
  ['r',9.3,13.8,2.3,7.2,1.1],       // leg, left
  ['r',12.4,13.8,2.3,7.2,1.1]       // leg, right
];
/* What each MUSCLE lights, in the same 24x24 box.

   Per muscle, not per group, and that is the whole difference between a
   picture worth drawing and a smudge. Lit by group, a squat, a leg press
   and a calf raise are one identical icon — three rows of a list that look
   the same tell a lifter nothing. Lit by muscle, the calf raise lights the
   shins, the squat the thighs, and the rows are told apart at a glance.

   Where a muscle has no shape of its own at this size it borrows the
   nearest one that reads: the rotator cuff lights the shoulder, the
   abductors the hip. Nothing here is anatomy — it is a position on a
   24-pixel figure, and the real anatomy is the body map on the card. */
const MI_LIT={
  chest:   [['r',9.3,6.6,5.4,2.8,1.2]],
  back:    [['r',9.3,7.4,5.4,4.0,1.2]],
  traps:   [['r',9.0,5.9,6.0,1.5,0.7]],
  erectors:[['r',10.4,8.4,3.2,4.6,1.0]],
  neck:    [['r',10.8,5.3,2.4,1.7,0.7]],
  neckflex:[['r',10.8,5.3,2.4,1.7,0.7]],          // the front of the neck: same place at this size
  fdelt:   [['c',6.9,7.4,1.6],['c',17.1,7.4,1.6]],
  sdelt:   [['c',6.4,7.6,1.6],['c',17.6,7.6,1.6]],
  rdelt:   [['c',7.2,8.0,1.5],['c',16.8,8.0,1.5]],
  cuff:    [['c',6.9,7.8,1.2],['c',17.1,7.8,1.2]],
  biceps:  [['r',5.6,8.2,2.6,2.6,1.1],['r',15.8,8.2,2.6,2.6,1.1]],
  triceps: [['r',5.6,9.4,2.6,2.8,1.1],['r',15.8,9.4,2.6,2.8,1.1]],
  forearm: [['r',5.6,10.6,2.6,2.2,1.0],['r',15.8,10.6,2.6,2.2,1.0]],
  abs:     [['r',9.9,10.0,4.2,3.4,1.1]],
  obliques:[['r',9.1,10.2,1.6,3.0,0.7],['r',13.3,10.2,1.6,3.0,0.7]],
  glutes:  [['r',9.2,13.4,5.6,2.3,1.1]],
  abduct:  [['r',9.2,13.4,5.6,2.3,1.1]],
  adduct:  [['r',11.2,14.0,1.6,3.6,0.7]],
  quads:   [['r',9.3,14.6,2.3,3.4,1.0],['r',12.4,14.6,2.3,3.4,1.0]],
  hams:    [['r',9.3,15.2,2.3,2.8,1.0],['r',12.4,15.2,2.3,2.8,1.0]],
  calves:  [['r',9.3,18.0,2.3,2.8,1.0],['r',12.4,18.0,2.3,2.8,1.0]],
  tibialis:[['r',9.3,18.4,2.3,2.0,0.9],['r',12.4,18.4,2.3,2.0,0.9]]
};
function miShape(s,attr){
  return s[0]==='c'
    ? '<circle cx="'+s[1]+'" cy="'+s[2]+'" r="'+s[3]+'" '+attr+'/>'
    : '<rect x="'+s[1]+'" y="'+s[2]+'" width="'+s[3]+'" height="'+s[4]+'" rx="'+s[5]+'" '+attr+'/>';
}
/* The group a movement belongs to, by the muscle it is PRIME MOVER for —
   the same rule the volume landmarks and the exercise filters use, so the
   picture agrees with the number of sets the engine counts. A movement with
   several prime movers lights the first: the figure is a hint, not a
   reading of the anatomy, and two regions lit at 32 pixels says less than
   one. */
function musIconKey(e){
  const pri=(e&&e.pri)||[];
  for(let i=0;i<pri.length;i++)if(MI_LIT[pri[i]])return pri[i];
  return '';
}
/* The figure for one movement. Size is the box in pixels; the caller sets
   the colour through currentColor, so it reads in both themes without
   knowing which one is on. */
function musIcon(e,size){
  const s=size||30, k=musIconKey(e);
  const body=MI_BODY.map(x=>miShape(x,'fill="currentColor" opacity="0.20"')).join('');
  const lit=(MI_LIT[k]||[]).map(x=>miShape(x,'fill="currentColor" opacity="1"')).join('');
  /* The muscle is named for a screen reader and for anyone who has images
     turned into text; the figure itself carries no meaning on its own. */
  const label=k&&typeof mn==='function'?mn(k):'';
  return '<svg class="micon" viewBox="0 0 24 24" width="'+s+'" height="'+s+'" '+
    'role="img" aria-label="'+esc(label)+'">'+body+lit+'</svg>';
}

/* The picture shown beside a movement in lists and in the logger: what it is
   done with, in colour. The grey figure above it did not read on the dark
   background and said only which muscle, which the name already says. The
   muscle is kept for a screen reader. */
/* Hevy's way: a round thumbnail of a person doing the movement, on white.
   A movement with no drawing shows what it is done with, in a round tile of
   the same size, so a list keeps one rhythm down its left edge. */
/* A movement that names no muscle is shown by what it is: its equipment field says "machine" or "other", which drew a
   weight stack for the treadmill and a medicine ball for the swim. The Tabler icon each one gets (ui/icons.js,
   EX_ICON); the rest keep their equipment's drawing. */
const EX_ART={
  s_treadmill:'treadmill', s_stationary_bike:'bike', s_assault_bike:'bike', s_elliptical:'footsteps',
  s_rowing_machine:'kayak', s_stair_climber:'stairs-up', s_ski_erg:'ski-jumping', s_jump_rope:'jump-rope', s_battle_ropes:'ripple',
  s_foam_rolling:'massage', s_swimming:'swimming', s_warm_up:'flame', s_cool_down:'snowflake',
  s_stretching:'stretching', s_mobility:'yoga', s_walk:'walk', s_running:'run',
  /* the drills that count no sets (#94). Spiderman (in a plank) and the lying toe touch have no honest Tabler glyph:
     they keep the bodyweight drawing, a body on the floor. */
  s_downward_dog:'yoga', s_high_knees:'run-sprint', s_high_knee_skips:'run-sprint', s_jumping_jack:'stretching-2'
};
/* The cardio machines and the other work that names no muscle: the mannequin doing it, its working muscles violet
   (Ivan, 22 Dec: «велотренажер і багато інших приколясів не намальовані, їх треба намалювати», then of these pictures
   «давай поки що запустимо то, що є»). Files: public/img/eq/cardio/<name>.webp and <name>-l.webp for the light theme, 192 px, which the service worker keeps
   with the equipment. The glyph of EX_ART lies under each: it shows while the picture loads and stays if it never comes. */
const EX_FIG={
  s_treadmill:'treadmill', s_stationary_bike:'bike', s_assault_bike:'airbike', s_elliptical:'elliptical',
  s_rowing_machine:'row', s_stair_climber:'stairs', s_ski_erg:'skierg', s_jump_rope:'jumprope', s_battle_ropes:'ropes',
  s_swimming:'swim', s_mobility:'yoga', s_walk:'walk', s_running:'run',
  /* Ivan, 22 Dec, the flame circled among the mannequins of a session: two of these pictures, framed closer */
  s_warm_up:'warmup', s_cool_down:'stretch', s_stretching:'stretch'
};
/* Pictures that have loaded once: a redraw puts them straight in, with no frame of the glyph between. */
const EX_FIG_IN={};
function exFigIn(img,k){EX_FIG_IN[k]=1;img.parentNode.classList.add('in')}
function exFigKey(e){return e&&Object.prototype.hasOwnProperty.call(EX_FIG,e.id)?EX_FIG[e.id]:''}
function exArtKey(e){
  const k=e&&EX_ART[e.id];
  return k&&typeof EX_ICON!=='undefined'&&EX_ICON[k]?k:'';
}
/* Ivan, 15 Dec, on the exercise order sheet where most rows were photos and two the mannequin: «Всюди поки має бути
   манекен» — for now every thumbnail of a movement is the mannequin with its muscle lit, in the logger, the order
   sheet, a swap, a plan, a session, as in the lists. The photo branch below is kept, switched off here: the photos
   come back only on his word, by turning this on. The technique on the exercise card is not a thumbnail and keeps
   its video or frames. A test turns it on for a moment to keep checking that a photo and the mannequin never show
   together, so it is a let. */
let EX_THUMB_PHOTO=false;
function exPic(e,size,o){
  /* A movement known only by its name (a friend's post, an old import) is looked up by it before anything is drawn. */
  if(e&&!e.id&&e.name&&!musIconKey(e))e=exByNameFig(e);
  const s=size||30, k=musIconKey(e), label=k&&typeof mn==='function'?mn(k):'';
  /* What stands for the movement when there is no photo: its muscle on the
     mannequin, framed close; the equipment only for a movement that names no
     muscle. Ivan, on the list: every row showed the same small dumbbell and
     told him nothing. */
  const ik=k?'':exArtKey(e);
  const plate=bodyPlaceOn(o&&o.place);
  const fig=k?(plate?bplOr('thumb','<i class="exart mtfig">'+musThumb(e)+'</i>',()=>bplThumb(e)):'<i class="exart mtfig">'+musThumb(e)+'</i>'):
    /* No muscle and no picture of its own: the body, unlit — never the "other equipment" ball (Ivan, 22 Dec:
       «Там якийсь глобус стоїть. Чому там немає іконки?»). */
    !ik&&plate&&exNoFig(e)?bplOr('thumb','<i class="exart mtfig">'+musThumb(null)+'</i>',()=>bplThumb(null)):'<i class="exart">'+(ik?exIconUse(ik):eqUse(e&&e.eq&&EQ_ART[e.eq]?e.eq:'other'))+'</i>';
  const box=(cls,inner)=>'<span class="exthumb '+cls+'" role="img" aria-label="'+esc(label)+'" style="width:'+s+'px;height:'+s+'px">'+inner+'</span>';
  /* Two pictures in one tile, the page's theme shows one (.pic-dk / .pic-lt, index.html): the dark one as drawn, the
     light one cut out on the light grey tile (Ivan, 22 Dec: «фон… за цим манекеном має бути світлішим»). */
  const fk=k?'':exFigKey(e);
  if(fk){
    const pic=(cls,f)=>{const had=EX_FIG_IN[f];
      return'<img class="'+cls+'" src="/img/eq/cardio/'+f+'.webp" alt="" width="'+s+'" height="'+s+'"'+(had?' decoding="sync"':' loading="lazy" decoding="async"')+
        ' onload="exFigIn(this,\''+f+'\')" onerror="this.parentNode.classList.remove(\'in\');this.remove()">'};
    return box('ph fg'+(EX_FIG_IN[fk]||EX_FIG_IN[fk+'-l']?' in':''),fig+pic('pic-dk',fk)+pic('pic-lt',fk+'-l'));
  }
  /* A list of movements (o.fig) reads by muscle, so it shows the mannequin.
     With EX_THUMB_PHOTO on (off since 15 Dec), elsewhere — the logger, a swap,
     a session — the photo of a real person when there is one and it has loaded; the mannequin while it loads, for
     good when it cannot, and where there is no photo. */
  const ph=EX_THUMB_PHOTO&&!(o&&o.fig)&&e&&typeof EXIMG!=='undefined'&&EXIMG[e.id];
  /* One picture, never two: once the photo has arrived the mannequin is taken
     out (class "in"), not left under it — the mannequin's fade is a mask, and
     a masked element paints above a plain one, so it showed through the photo
     (Ivan, 7 Dec, the logger: "everything mixed"). The photo is also lifted
     above it while it loads. A photo that never comes leaves the mannequin. */
  if(ph)return box('ph'+(k?' mt':''),fig+'<img src="'+EXIMG_BASE+ph+'/1.jpg" alt="" loading="lazy" decoding="async" onload="this.parentNode.classList.add(\'in\')" onerror="this.remove()">');
  return box(k||(plate&&!ik&&exNoFig(e))?'mt':'eq',fig);
}
/* A movement that names no muscle and has no picture of its own (a glyph in EX_ART, a figure of its own). */
const exNoFig=e=>!exArtKey(e);
/* The muscles of a movement we hold only by name, from the matcher every import uses (data/ex-match.js). An exact
   match gives its own; from the merely similar ones, only what all of the three nearest agree on — a guess is drawn
   when it cannot be the wrong muscle, otherwise the body stays unlit. Each name is looked up once. */
const EX_NAMEFIG={};
function exByNameFig(e){
  const n=String(e.name);
  if(!hasOwn(EX_NAMEFIG,n)){
    let r=null; const m=typeof matchExercise==='function'?matchExercise(n):null;
    if(m&&m.ex)r=m.ex;
    else if(m&&m.cands.length>1){const c=m.cands.slice(0,3), k=musIconKey(c[0]); if(k&&c.every(x=>musIconKey(x)===k))r={pri:[k],sec:[]}}
    EX_NAMEFIG[n]=r;
  }
  const r=EX_NAMEFIG[n];
  return r?{name:n,id:r.id,pri:r.pri||[],sec:r.sec||[]}:e;
}
/* ---------- the mannequin in a row ----------
   Sixty to five hundred rows each drawing the body map (hundreds of paths)
   would be megabytes of markup. So the map is put on the page once, as
   groups: each side's silhouette, each side's muscles, and each side's layers
   of every muscle. A row is a small <svg> framed on its muscle with four or
   five <use> pointing at those groups and painting them: the silhouette and
   the muscles in the thumbnail's greys, the assisting muscles in a pale
   violet, the target muscle in the body map's violet. */
const MT_FRAME={};
/* A page with a real document to put the shared drawings in. A render outside
   the browser (the flow tests' small DOM) gets the rows without them. */
const domReady=()=>typeof document!=='undefined'&&!!document.body&&typeof document.getElementById==='function'&&
  typeof document.querySelector==='function'&&typeof document.createElement==='function';
function mtSprite(){
  const fig=bodyData(), id='mtsprite-'+(fig===BODY_FEMALE?'f':'m');
  if(!domReady()||document.getElementById(id))return id;
  const old=document.querySelector('svg[id^="mtsprite-"]'); if(old)old.remove();
  const P=function(ent){const a=ent.split(',');return'<path transform="translate('+a[0]+' '+a[1]+')" d="'+a.slice(4).join(',')+'"/>'};
  let h='';
  ['f','b'].forEach(function(side){
    h+='<g id="'+id+'-s'+side+'">'+Object.keys(fig.s).filter(l=>bodySide(fig,fig.s[l])===side).map(l=>P(fig.s[l])).join('')+'</g>';
    const mine=Object.keys(fig[side]).filter(l=>bodySide(fig,fig[side][l])===side);
    h+='<g id="'+id+'-a'+side+'">'+mine.map(l=>P(fig[side][l])).join('')+'</g>';
    Object.keys(MUS).forEach(function(k){
      const ls=mine.filter(l=>bodyGroups(l).indexOf(k)>=0);
      if(ls.length)h+='<g id="'+id+'-'+k+'-'+side+'">'+ls.map(l=>P(fig[side][l])).join('')+'</g>';
    });
  });
  const d=document.createElement('div');
  d.innerHTML='<svg id="'+id+'" class="spritebox" width="0" height="0" aria-hidden="true" focusable="false"><defs>'+h+'</defs></svg>';
  document.body.appendChild(d.firstChild);
  return id;
}
/* Which side, and which half of the body: the upper half from the head to the
   hips for the trunk, shoulders, arms and neck, the lower half from the hips
   to the feet for the legs. A whole half, with room around it, so the figure
   sits inside the rounded tile and the lit muscle is read in its place on a
   body — a close crop around the muscle alone was a violet blob cut by the
   tile's corners (Ivan, 7 Dec, the adductors). Worked out once per muscle and
   figure. */
const MT_LOWER={glutes:1,abduct:1,adduct:1,quads:1,hams:1,calves:1,tibialis:1};
function mtFrame(k){
  const fig=bodyData(), key=(fig===BODY_FEMALE?'f':'m')+k;
  if(MT_FRAME[key])return MT_FRAME[key];
  const w={}; w[k]=1;
  const side=miSide(fig,w), sp=bodySpan(fig,side);
  const low=!!MT_LOWER[k], y0=sp[1]+sp[3]*(low?0.40:0), y1=sp[1]+sp[3]*(low?1:0.58);
  const d=Math.max(sp[2],y1-y0)*1.1, cx=sp[0]+sp[2]/2, cy=(y0+y1)/2;
  return MT_FRAME[key]={side:side,low:low,vb:Math.round(cx-d/2)+' '+Math.round(cy-d/2)+' '+Math.round(d)+' '+Math.round(d)};
}
function musThumb(e){
  const id=mtSprite(), k=e?musIconKey(e):'', f=mtFrame(k||'chest'), side=f.side; e=e||{};
  const u=(g,paint)=>'<use href="#'+id+'-'+g+'" fill="'+paint+'"/>';
  const has=g=>!domReady()||!!document.getElementById(id+'-'+g);
  let h=u('s'+side,'var(--bm-sil)')+u('a'+side,'var(--bm-base)');
  (e.sec||[]).forEach(function(m){if(m!==k&&has(m+'-'+side))h+=u(m+'-'+side,'var(--mt-sec)')});
  (e.pri||[]).forEach(function(m){if(has(m+'-'+side))h+=u(m+'-'+side,'var(--pick)')});
  return '<svg class="'+(f.low?'lo':'up')+'" viewBox="'+f.vb+'" preserveAspectRatio="xMidYMid meet" shape-rendering="geometricPrecision" aria-hidden="true">'+h+'</svg>';
}

/* ---------- the pictures of the exercise filters ----------
   A muscle is shown the way the exercise card shows it: the real body map, one
   side of it, with that muscle lit and the rest of the body faint. That is the
   picture that tells shoulders from back from legs at a glance, which the 24 px
   figure above cannot — it is for a row of sixty, this is for eight tiles.
   `keys` are MUS keys. The side with more of them on it is the one drawn, and
   each picture is built once (the map is hundreds of paths). Paint comes from
   the tile (currentColor), so the lit muscle is the text colour in either
   theme and in a chosen tile. */
const MI_FIGS={};
/* Which side shows more of these muscles. Counted through bodyGroups(), which
   knows that one drawn layer can serve two groups (the rear deltoid shape is
   rdelt and sdelt, the glute shape glutes and abduct). */
function miSide(fig,w){
  let f=0,b=0;
  ['f','b'].forEach(function(side){
    Object.keys(fig[side]||{}).forEach(function(lid){
      if(bodySide(fig,fig[side][lid])!==side)return;
      if(bodyGroups(lid).some(g=>w[g])){if(side==='f')f++;else b++}
    });
  });
  return b>f?'b':'f';
}
function musFigure(keys,part){
  if(part&&bodyPlaceOn('filter'))return bplOr('part',musFigure(keys),()=>bplPart(part));
  const fig=bodyData(), id=(fig===BODY_FEMALE?'f':'m')+':'+keys.join(',');
  if(MI_FIGS[id])return MI_FIGS[id];
  const w={}; keys.forEach(k=>{w[k]=1});
  return MI_FIGS[id]=bodyFig(fig,miSide(fig,w),w);
}
/* The same figure framed on the muscles: for the parts of a group, where a
   biceps on a whole body 64 px tall is a few pixels and cannot be told from
   the triceps. A square around what is lit, half as wide again, never closer
   than a third of the body's height, so the arm or the leg it belongs to is
   still in the picture. */
function musFigureNear(keys,part){
  if(part&&bodyPlaceOn('filter'))return bplOr('part',musFigureNear(keys),()=>bplPart(part));
  const fig=bodyData(), id=(fig===BODY_FEMALE?'f':'m')+':near:'+keys.join(',');
  if(MI_FIGS[id])return MI_FIGS[id];
  const w={}; keys.forEach(k=>{w[k]=1});
  const side=miSide(fig,w), svg=bodyFig(fig,side,w);
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  Object.keys(fig[side]).forEach(function(lid){
    const ent=fig[side][lid]; if(bodySide(fig,ent)!==side)return;
    if(!bodyGroups(lid).some(g=>w[g]))return;
    const a=ent.split(','), x=+a[0], y=+a[1];
    x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x+(+a[2])); y1=Math.max(y1,y+(+a[3]));
  });
  if(x0>x1)return MI_FIGS[id]=svg;
  const full=bodySpan(fig,side), d=Math.max(x1-x0,y1-y0,full[3]/3)*1.5, cx=(x0+x1)/2, cy=(y0+y1)/2;
  return MI_FIGS[id]=svg.replace(/viewBox="[^"]*"/,'viewBox="'+Math.round(cx-d/2)+' '+Math.round(cy-d/2)+' '+Math.round(d)+' '+Math.round(d)+'"');
}
/* What a movement is done with, drawn the way the muscle tiles are drawn: filled
   shapes in the body map's three tones on a 64x64 grid — --bm-sil (the darkest,
   frames and holes), --bm-base (the object), --bm-hi (the part that does the
   work, lit like a trained muscle). The tones come from the tile through
   currentColor, so a chosen tile inverts exactly as a muscle tile does. */
const EQ_ART=(function(){
  const S='var(--bm-sil)', B='var(--bm-base)', H='var(--bm-hi)';
  const r=(x,y,w,h,rx,f)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+f+'"/>';
  const c=(x,y,rad,f)=>'<circle cx="'+x+'" cy="'+y+'" r="'+rad+'" fill="'+f+'"/>';
  const p=(d,f)=>'<path d="'+d+'" fill="'+f+'"/>';
  const l=(d,w,f)=>'<path d="'+d+'" fill="none" stroke="'+f+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
  /* pieces, each placed by a translate so a group can reuse them */
  const g=(x,y,s,inner)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+inner+'</g>';
  /* Wide pieces are drawn on 88x64 (W below), the rest on 64x64 and centred. */
  const ln=(x1,y1,x2,y2,w,f)=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" stroke="'+f+'" stroke-width="'+w+'" stroke-linecap="round"/>';
  const pl=(x,w,h,f)=>r(x,32-h/2,w,h,1.2,f).replace('/>',' stroke="'+S+'" stroke-width=".9"/>');
  /* An Olympic bar from the side: the long grip, a fixed collar, the plates
     from the largest on the inside to the smallest outside, a clamp, and the
     thicker sleeve standing out past them. The outer face of the last plate
     is turned a little towards you, hub and all. */
  const barSide=function(m){
    const X=x=>m?88-x:x, R=(x,y,w,h,rx,f)=>r(m?88-x-w:x,y,w,h,rx,f), P=(x,w,h,f)=>pl(m?88-x-w:x,w,h,f);
    return R(2,29.6,26,4.8,1.6,B)+R(27,26.5,3.2,11,1,S)+
      P(22,5,46,H)+P(17,5,38,H)+P(12.5,4.5,29,H)+P(9,3.5,21,H)+
      '<ellipse cx="'+X(9)+'" cy="32" rx="1.8" ry="10.5" fill="'+B+'" stroke="'+S+'" stroke-width=".9"/>'+
      R(5.4,27.4,3.4,9.2,1.2,S);
  };
  const barbell=r(28,30.9,32,2.2,1.1,B)+ln(36,31,36,33,0.6,S)+ln(52,31,52,33,0.6,S)+barSide(0)+barSide(1);
  /* A hex dumbbell from the side, a little from above: two heavy six-sided
     heads, each showing its top facet (lit), front facet and bottom facet
     (darkest) and its outer end face; a short thick handle that narrows a
     little towards the middle. Volume from flat facets, no outline. */
  const MID='color-mix(in srgb,var(--bm-hi) 62%,var(--bm-base))', END='color-mix(in srgb,var(--bm-base) 70%,var(--bm-sil))';
  const hexHead=function(x,m){
    const X=v=>m?88-v:v, poly=(pts,f)=>'<polygon points="'+pts.map(q=>X(q[0])+','+q[1]).join(' ')+'" fill="'+f+'"/>';
    return poly([[x,23],[x+20,23],[x+20,41],[x,41]],MID)+
      poly([[x+1,14],[x+19,14],[x+20,23],[x,23]],H)+
      poly([[x,41],[x+20,41],[x+19,50],[x+1,50]],B)+
      poly([[x,23],[x+1,14],[x-4,17],[x-7,23],[x-7,41],[x-4,47],[x+1,50],[x,41]],END)+
      poly([[x-7,23],[x-4,17],[x+1,14],[x,23]],MID)+poly([[x-7,41],[x,41],[x+1,50],[x-4,47]],S)+
      poly([[x+20,25],[x+22.5,26],[x+22.5,38],[x+20,39]],B);
  };
  const dumbbell=hexHead(10,0)+hexHead(10,1)+
    '<path d="M32.5 26.3Q44 28.6 55.5 26.3V37.7Q44 35.4 32.5 37.7Z" fill="'+B+'"/>'+
    '<path d="M33 27.2Q44 29.3 55 27.2" fill="none" stroke="'+H+'" stroke-width="1" opacity=".55"/>'+
    [37,40,43,46,49,52].map(x=>ln(x,29.6,x,34.4,0.7,S)).join('');
  const kettlebell=p('M32 24C42.5 24 50 31.5 50 41C50 47.5 47.3 52.5 44.5 56H19.5C16.7 52.5 14 47.5 14 41C14 31.5 21.5 24 32 24Z',H)+
    p('M18.5 32C17 15 23 8 32 8S47 15 45.5 32H39.5C40.5 19.5 37.5 14.5 32 14.5S23.5 19.5 24.5 32Z',B)+r(20,54,24,4,2,B);
  const plate=c(32,32,26,H)+c(32,32,18.5,B)+c(32,32,6.5,S)+r(29,8,6,5,2.5,B)+r(29,51,6,5,2.5,B);
  /* A selectorised stack: frame, two guide rods through every plate, the
     top plate on its cable, the pin in the third plate and those three lifted
     off the rest. */
  const plate1=(y,f)=>r(17,y,30,4.6,1,f).replace('/>',' stroke="'+S+'" stroke-width=".8"/>')+c(32,y+2.3,0.9,S);
  const stack=r(8,4,4.5,55,1.5,S)+r(51.5,4,4.5,55,1.5,S)+r(8,4,48,4,1.5,S)+r(5,56,54,4,2,S)+
    c(32,10.5,3.6,B)+c(32,10.5,1.3,S)+r(31.2,12,1.6,5,0.8,B)+
    r(20,8,1.6,48,0.8,B)+r(42.4,8,1.6,48,0.8,B)+
    r(16,16.5,32,3.5,1.2,B)+plate1(20.5,H)+plate1(25.5,H)+plate1(30.5,H)+r(44,31.6,9,2.4,1.2,H)+c(54,32.8,2,H)+
    plate1(38,B)+plate1(43,B)+plate1(48,B)+plate1(53,B).replace('height="4.6"','height="3"');
  const cable=r(42,5,9,52,3,S)+r(38,55,17,4,2,S)+c(46.5,14,6,B)+c(46.5,14,2.2,S)+l('M41 16.5L23 36',2.6,B)+
    l('M23 36L14 52M23 36L30 53',4.5,H)+c(14,53,3.6,H)+c(30,54,3.6,H)+c(23,36,3.2,B);
  const smith=r(11,5,4,52,2,S)+r(49,5,4,52,2,S)+r(7,55,50,4,2,S)+r(4,25,56,4,2,B)+
    r(4,16,6,22,2.5,H)+r(54,16,6,22,2.5,H)+r(10,21,3,12,1.5,H)+r(51,21,3,12,1.5,H)+r(15,23,3,8,1.5,B)+r(46,23,3,8,1.5,B);
  /* a push-up from the side: the lit parts are the ones that work */
  const body=r(4,53,56,3,1.5,S)+l('M8 49L27 41.5',6.5,B)+l('M27 41.5L44 34',9,H)+l('M45 34.5L46 50',6,H)+
    r(42,49,9,3.5,1.75,B)+c(52,29.5,5.2,B);
  /* A tube expander: foam grips with end caps, a strap and ring at each end,
     the tube hanging in a loose curve between them. */
  const grip=x=>r(x,9,24,9,4.5,H)+r(x,9.6,3,7.8,1.4,B)+r(x+21,9.6,3,7.8,1.4,B)+
    '<path d="M'+(x+5)+' 18L'+(x+12)+' 25L'+(x+19)+' 18" fill="none" stroke="'+S+'" stroke-width="2" stroke-linejoin="round"/>'+
    '<circle cx="'+(x+12)+'" cy="26.5" r="2.6" fill="none" stroke="'+B+'" stroke-width="1.6"/>';
  const band=l('M20 29C18 52 34 58 44 58S70 52 68 29',4,B)+l('M20 29C18 52 34 58 44 58S70 52 68 29',1,S).replace('stroke-width="1"','stroke-width="1" opacity=".5"')+
    grip(8)+grip(56);
  const ball=c(32,33,24,B)+p('M8.3 28.5H55.7A24 24 0 0 1 55.7 37.5H8.3A24 24 0 0 1 8.3 28.5Z',H)+
    l('M32 9C22 18 22 48 32 57',2.4,S)+l('M32 9C42 18 42 48 32 57',2.4,S);
  const W={barbell:1,dumbbell:1,band:1,free:1,all:1};
  const out={
    barbell, dumbbell, kettlebell, plate, machine:stack, cable, smith, bodyweight:body, own:body, band, other:ball,
    /* the groups: a group of several draws two of its own, overlapped */
    free: g(8.8,-6.5,0.8,barbell)+g(21,31,0.52,dumbbell),
    all: g(32,14,0.72,plate)+g(6,10,0.8,kettlebell)
  };
  /* Every picture on the same 88x64 field, so all tiles share one scale. */
  Object.keys(out).forEach(k=>{if(!W[k])out[k]='<g transform="translate(12 0)">'+out[k]+'</g>'});
  return out;
})();
/* The same drawings for a list: each is put on the page once, as a <symbol>,
   and a row points at it. Drawn inline, sixty rows were sixty copies of up to
   2 KB each, every one of them passed through tr() on every redraw. The
   tones still come from the row's thumbnail: custom properties reach into
   what <use> draws. */
function eqSprite(){
  if(!domReady()||document.getElementById('eqsprite'))return;
  const d=document.createElement('div');
  d.innerHTML='<svg id="eqsprite" width="0" height="0" aria-hidden="true" focusable="false">'+
    Object.keys(EQ_ART).map(k=>'<symbol id="eqs-'+k+'" viewBox="0 0 88 64">'+EQ_ART[k]+'</symbol>').join('')+'</svg>';
  document.body.appendChild(d.firstChild);
}
function eqUse(k){
  eqSprite();
  return '<svg viewBox="0 0 88 64" aria-hidden="true"><use href="#eqs-'+(EQ_ART[k]?k:'other')+'"/></svg>';
}
/* One piece of equipment, or an equipment group (EQ_GROUPS key), as a tile
   picture. A key with no drawing gets the "other" one. */
function eqArt(k){
  return '<svg viewBox="0 0 88 64" aria-hidden="true">'+(EQ_ART[k]||EQ_ART.other)+'</svg>';
}

/* A station (domain/stations.js) as a picture: a thing of the gym in satin graphite with one violet part (Ivan, 22 Dec,
   of all 69: «Да, публікуємо всі»). Two files, one per theme (.pic-dk / .pic-lt, index.html): public/img/eq/gym/<id>.webp
   and <id>-l.webp, 160 px, cut out, kept by the service worker with the rest of /img/eq/. The name stands beside it, so
   it says nothing to a screen reader; one that does not arrive takes its tile away. */
function stationPic(id){
  return'<span class="stpic">'+['','-l'].map(x=>'<img class="pic-'+(x?'lt':'dk')+'" src="/img/eq/gym/'+id+x+'.webp" alt="" width="44" height="44" loading="lazy" decoding="async" onerror="this.parentNode.remove()">').join('')+'</span>';
}
/* The equipment filter's tiles: the class or the group as one station that stands for it. A loose plate and a push-up for "no
   equipment" are pictures of their own (Ivan, 22 Dec: «Підтверджую»); so are the mat, chair, towel and backpack of a home,
   which no station names yet. */
const EQ_STATION={all:'rack',free:'fixedbar',barbell:'barbell',dumbbell:'dumbbell',kettlebell:'kettlebell',
  machine:'chestpress',cable:'cable',smith:'smith',band:'bands',other:'medball',plate:'plate',own:'bodyweight',bodyweight:'bodyweight'};
const eqFilterPic=k=>EQ_STATION[k]?stationPic(EQ_STATION[k]):eqArt(k);
