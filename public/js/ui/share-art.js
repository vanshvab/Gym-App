/* OVERHUMAN — the drawings on the "fun fact" share card (Ivan, 15 Dec:
   «треба ще візуалізація, тобто намальовані слони, або авто, або літаки»).

   Our own art: flat, one colour, side on, drawn here as path data so a canvas
   (Path2D) and an svg read the same shapes. No clip-art, no brand marks — the
   car is a car, not a make. Every drawing sits in a 64 × 40 box standing on
   y = 38, so a row of them shares one ground line.

   One entry per object of SHARE_THINGS (domain/share-things.js);
   test/share-things.test.js fails on an object with no drawing.

   Layer: UI. Painting only.                                                  */
const SHARE_ART_W=64, SHARE_ART_H=40;
const SHARE_ART={
  barbell:'M2 19h60v2H2z M9 8h5v24H9z M15 11h3v18h-3z M46 11h3v18h-3z M50 8h5v24h-5z',
  plate:'M32 4a16 16 0 1 0 0.01 0z M32 9a11 11 0 1 1-0.01 0z M32 16.5a3.5 3.5 0 1 0 0.01 0z',
  labrador:'M14 18h28c2 0 3-1 4-2l2-5c1-2 2-3 4-3h3l5 3c2 1 2 3 0 4h-5l-1 3c-1 2-3 4-5 5v15h-3l-1-11H23l-2 11h-3V24l-2-2-7-5 1-2 7 4z M49 9l3 6-2 1-3-6z',
  grizzly:'M8 24c0-7 6-12 14-12 3-3 8-4 13-3 6 1 9 4 12 7h4c3 0 5 2 6 4l2 3c0 2-1 3-3 3h-5l-3 2v10h-5l-1-8H22l-2 8h-5v-9c-4-1-7-3-7-5z',
  polarbear:'M6 26c0-6 5-10 12-10h18c4-3 8-4 12-2l6 3c2 1 4 1 5 3l1 2c0 2-2 3-4 3h-6l-3 3v10h-5l-1-8H20l-2 8h-5v-9c-4-1-7-2-7-3z',
  cow:'M8 14c0-2 2-3 4-3h30c3 0 5 1 7 3l4-2h6l-1 3c2 1 3 3 3 5l-1 4h-5l-3-2v14h-4l-1-10H17l-1 10h-4V20c-2 1-3 3-3 6H7c0-4 1-7 1-12z M20 15h6v5h-6z M32 17h5v4h-5z',
  horse:'M10 18c0-4 4-6 8-6h20c2-2 3-5 5-8l4-2 1 3c2 1 4 3 5 5l3 6-2 2-5-2-3 3v4c0 2-1 3-2 4v11h-4l-1-10H19l-2 10h-4V24l-4 3-4 6-1-1 3-6 3-4c-1-1-1-2-1-4z',
  hippo:'M6 22c0-7 7-12 18-12h14c5 0 9 2 12 5h4c4 0 7 2 7 5v5c0 2-2 3-4 3h-6l-3 2v8h-6v-6H18v6h-6v-8c-4-1-6-4-6-8z',
  rhino:'M5 22c0-7 7-11 17-11h14c4 0 7 2 9 4l4-1 4-6 2 1-1 6 4 2c2 1 3 3 3 5l-2 3h-7l-3 3v10h-5v-7H19v7h-5V27c-5-1-9-2-9-5z',
  elephant:'M8 20c0-9 8-15 19-15 7 0 12 2 16 5 4-1 8 0 11 3 2 3 3 7 3 12v9c0 2 1 3 3 3l-1 2c-3 0-6-2-6-5v-8l-2 3v10h-6v-7H23v7h-6V27c-5 0-9-3-9-7z M43 12c-1 4 0 8 3 10l-2 1c-3-2-4-6-3-10z',
  humpback:'M2 24c4-4 10-6 18-6h20c6 0 12 1 16 4l4-6 3 1-2 8 3 4-3 1-4-3c-4 3-10 5-16 5H22c-5 0-9-1-12-3l-6 6-1-1 4-7c-2-1-4-2-5-3z M24 26l8 8-2 1-9-7z',
  bluewhale:'M1 23c5-3 12-5 22-5h22c6 0 10 1 13 3l3-5 2 1-1 6 2 3-2 1-3-2c-3 2-8 4-14 4H23c-8 0-15-1-20-3l-2 4H0l1-5z M34 18l3-3 2 1-2 3z',
  piano:'M4 12h40c8 0 16 4 16 10v2H4z M6 24h4v14H8l-1-2zM50 24h4v12h-2v2h-1z M28 24h4v14h-4z M10 8l20-4 1 2-20 4z',
  libertybell:'M24 8c0-3 3-5 8-5s8 2 8 5v4c0 8 3 14 8 18v3H16v-3c5-4 8-10 8-18z M31 2h2v3h-2z M30 33h4v4h-4z M28 10l2 14 1-1-2-13z',
  car:'M3 28c0-3 1-5 4-6l8-2 7-6c2-2 5-3 8-3h10c4 0 7 1 10 4l6 5c4 0 6 2 6 4v4h-5a5 5 0 0 0-10 0H22a5 5 0 0 0-10 0H3z M17 30a4 4 0 1 0 0.01 0z M47 30a4 4 0 1 0 0.01 0z M24 15l-5 5h12v-6h-3c-2 0-3 0-4 1z M34 14v6h13l-4-4c-2-1-3-2-5-2z',
  bus:'M2 9c0-2 1-3 3-3h54c2 0 3 1 3 3v24h-4a5 5 0 0 0-10 0H18a5 5 0 0 0-10 0H2z M5 10h8v9H5z M15 10h9v9h-9z M26 10h9v9h-9z M37 10h9v9h-9z M48 10h10v9H48z M13 30a4 4 0 1 0 0.01 0z M53 30a4 4 0 1 0 0.01 0z',
  locomotive:'M4 12l6-6h44l6 6v17H4z M8 30h48v2H8z M12 32a3 3 0 1 0 0.01 0z M20 32a3 3 0 1 0 0.01 0z M44 32a3 3 0 1 0 0.01 0z M52 32a3 3 0 1 0 0.01 0z M11 9l-3 4h8V9z M48 9v4h8l-3-4z M20 11h6v6h-6z M30 11h6v6h-6z M40 11h4v6h-4z M30 3h8l2 3H28z',
  helicopter:'M4 6h56v2H4z M31 8h2v5h-2z M18 22c0-6 5-10 12-10h6c6 0 10 4 10 10v2c0 3-2 5-5 5H24c-4 0-6-2-6-5z M44 18h12l4-6h2l-2 10H46z M22 33h22v2H22z M26 29h2v4h-2z M38 29h2v4h-2z',
  cessna:'M4 22c0-2 2-3 4-3h18l6-6h6l-2 6h14l6-9h4l-2 12c-1 2-2 2-4 2H12c-4 0-8-1-8-2z M24 13h22v2H24z M6 20h-3v-4h3z M18 27l-2 8h2z M14 34a2 2 0 1 0 0.01 0z M44 30l1 6h-2z M44 34a2 2 0 1 0 0.01 0z',
  b737:'M2 22c0-2 2-4 5-4h40l7-10h4l-2 12 4 2v2l-6 1c-1 0-2 0-3 1H7c-3 0-5-2-5-4z M24 24l12 0-8 9h-4l2-6z M30 26h6v3h-6z M50 20l8-1v3l-8 1z',
  b747:'M2 22c0-3 2-5 6-5h4c2-3 5-5 9-5h4c3 0 5 1 6 3h17l7-10h4l-2 13 3 2v2l-6 1-3 1H8c-4 0-6-1-6-2z M26 24h14l-10 10h-4l3-7z M30 28h5v3h-5z M38 28h5v3h-5z M50 20l8-1v3l-8 1z',
  a380:'M2 21c0-4 3-8 9-8h37l6-9h4l-1 14 3 2v3l-6 1-3 2H10c-5 0-8-2-8-5z M24 24h14l-10 11h-4l3-8z M28 28h5v3h-5z M36 28h5v3h-5z M50 20l8-1v3l-8 1z M10 17h36v1H10z M10 21h36v1H10z',
  mriya:'M2 22c0-3 3-6 8-6h40l3-8h3l2 8h2l1-6h3l-1 12-6 2H10c-5 0-8-1-8-2z M14 24h34v2H14z M17 26h5v3h-5z M25 26h5v3h-5z M33 26h5v3h-5z M41 26h5v3h-5z M18 31h28v1H18z M6 17h6v1H6z',
  curiosity:'M14 22h34v6H14z M18 14h22v8H18z M40 12h3v10h-3z M38 6h8v6h-8z M20 10l4-4 2 2-4 4z M14 29l3 3h30l3-3 2 1-4 4H16l-4-4z M16 34a3 3 0 1 0 0.01 0z M32 34a3 3 0 1 0 0.01 0z M48 34a3 3 0 1 0 0.01 0z',
  hubble:'M20 12h28v14H20z M48 13h4v12h-4z M52 11l4-3v22l-4-3z M8 4h10v8H8z M8 26h10v8H8z M12 12h2v14h-2z M22 14h2v10h-2z',
  iss:'M2 4h12v12H2z M2 24h12v12H2z M50 4h12v12H50z M50 24h12v12H50z M7 16h2v8H7z M55 16h2v8h-2z M8 19h48v2H8z M24 15h16v10H24z M28 25h8v6h-8z M18 4h6v12h-6z M40 4h6v12h-6z M18 24h6v12h-6z M40 24h6v12h-6z',
  shuttle:'M30 2c2.5 0 3.5 3 3.5 6v26h-7V8c0-3 1-6 3.5-6z M22 9l1.5-3 1.5 3v25h-3z M35 9l1.5-3 1.5 3v25h-3z M42 12c1.6 0 2.6 2 2.6 5v8l7 7v2H44.6l-1 3h-2.2l-.5-3H39V17c0-3 1.4-5 3-5z M39 24l-2-4v10l2 1z',
  saturnv:'M30 1h4l1 3h-6z M29 4h6v5h-6z M28 9h8v8h-8z M27 17h10v19H27z M25 30h2v8h-2zM37 30h2v8h-2z M27 36l-2 2h14l-2-2z',
  liberty:'M30 2h3l1 5-2 1zM27 9l2-1 4 1 2 1-1 2 3 1v5l-2 1v7l2 2v6h-14v-6l2-2v-6l-2-3 2-5 2-2 1-1z M35 11l2-7 2 1-2 7z M22 32h20v6H22z',
  eiffel:'M31 1h2v4h-2z M30 5h4l1 8h-6z M28 13h8v2h-8z M29 15h6l3 9h-12z M24 24h16v2H24z M25 26h14l8 12h-6c-2-4-5-6-9-6s-7 2-9 6h-6z',
  pisa:'M24 6l12-2 1 3-12 2z M25 9l12-2 4 30H28z M28 12l7-1 0 2-7 1z M29 18l7-1 0 2-7 1z M30 24l7-1 0 2-7 1z M31 30l7-1 0 2-7 1z',
  titanic:'M2 24h58l-4 10H8z M10 18h44v6H10z M14 13h36v5H14z M18 4h5v9h-5z M27 4h5v9h-5z M36 4h5v9h-5z M45 4h5v9h-5z M10 27h44v1H10z',
  carrier:'M1 26h62l-6 8H8z M4 22h56v4H4z M40 12h8v10h-8z M42 6h2v6h-2z M10 20l6-2 2 2-6 2z M24 20l6-2 2 2-6 2z'
};
/* The drawing of one object as a Path2D, or null where there is none. */
function shareArtPath(id){
  const d=SHARE_ART[id];
  if(!d||typeof Path2D!=='function')return null;
  try{return new Path2D(d)}catch(e){return null}
}
/* For a screen (the share sheet's notes, the contact sheet): one svg. */
function shareArtSvg(id,w){
  const d=SHARE_ART[id]; if(!d)return'';
  w=w||48;
  return'<svg viewBox="0 0 '+SHARE_ART_W+' '+SHARE_ART_H+'" width="'+w+'" height="'+Math.round(w*SHARE_ART_H/SHARE_ART_W)+
    '" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+d+'"/></svg>';
}
/* Paint `count` drawings of one object in rows inside a box, a half one at
   the end when the count is a half (2.5 elephants are two and a half). */
function sharePaintArt(c,id,count,box,col){
  const p=shareArtPath(id); if(!p||!(count>0))return;
  const whole=Math.floor(count), half=count-whole>=0.25;
  const n=whole+(half?1:0);
  const perRow=n<=5?n:Math.ceil(n/Math.ceil(n/7));
  const rows=Math.ceil(n/perRow), gap=4;
  const w=Math.min((box.w-gap*(perRow-1))/perRow, (box.h-gap*(rows-1))/rows*SHARE_ART_W/SHARE_ART_H);
  const h=w*SHARE_ART_H/SHARE_ART_W, s=w/SHARE_ART_W;
  c.save();
  c.fillStyle=col;
  for(let i=0;i<n;i++){
    const r=Math.floor(i/perRow), k=i%perRow;
    const x=box.x+k*(w+gap), y=box.y+box.h-(rows-r)*(h+gap)+gap;
    c.save();
    c.translate(x,y);
    if(half&&i===n-1){c.beginPath();c.rect(0,0,w/2,h);c.clip()}
    c.scale(s,s);
    c.fill(p,'evenodd');
    c.restore();
  }
  c.restore();
}
