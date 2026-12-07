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
function exPic(e,size){
  const s=size||30, label=(e&&typeof mn==='function'&&musIconKey(e))?mn(musIconKey(e)):'';
  const ph=e&&typeof EXIMG!=='undefined'&&EXIMG[e.id];
  const src='img/eq/'+((e&&e.eq&&EQ_ICONS[e.eq])?e.eq:'other')+'.svg';
  const eqIcon='<i style="-webkit-mask-image:url('+src+');mask-image:url('+src+')"></i>';
  /* The photo lies over the equipment icon in the same cell: while it loads,
     and for good when it cannot (offline, the photo host blocked), the icon
     shows. Removing a failed photo used to leave an empty grey square beside
     the exercise's name in the logger. */
  if(ph)return '<span class="exthumb ph" role="img" aria-label="'+esc(label)+'" style="width:'+s+'px;height:'+s+'px">'+eqIcon+
    '<img src="'+EXIMG_BASE+ph+'/1.jpg" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>';
  return '<span class="exthumb eq" role="img" aria-label="'+esc(label)+'" style="width:'+s+'px;height:'+s+'px">'+eqIcon+'</span>';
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
function musFigure(keys){
  const fig=bodyData(), id=(fig===BODY_FEMALE?'f':'m')+':'+keys.join(',');
  if(MI_FIGS[id])return MI_FIGS[id];
  const w={}; keys.forEach(k=>{w[k]=1});
  return MI_FIGS[id]=bodyFig(fig,bodyBestSide(fig,w),w);
}
/* What a movement is done with, in the same drawing the list rows use, for a
   tile. One mark per piece of equipment, all in the one style. */
function eqMark(k){
  const src='img/eq/'+(EQ_ICONS[k]?k:'other')+'.svg';
  return '<i style="-webkit-mask-image:url('+src+');mask-image:url('+src+')"></i>';
}
